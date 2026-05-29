/**
 * 成绩管理
 * 权限：admin / teacher 增删改查；student 只查自己
 * 优化：subject_scores JSON 字段、total_score 冗余索引、缓存
 */
const express = require('express');
const db = require('../db');
const { ok, fail, computeScoreStats, safeJson, md5 } = require('../utils/helpers');
const { authRequired, requireRole } = require('../middleware/auth');
const { writeLimiter } = require('../middleware/rateLimit');
const cache = require('../utils/cache');

const router = express.Router();
router.use(authRequired);

function getSystemConfig() {
    const cached = cache.getCachedConfig();
    if (cached) return cached;
    const row = db.prepare('SELECT value FROM configs WHERE key = ?').get('system');
    const cfg = row ? safeJson(row.value, {}) : {};
    cache.cacheConfig(cfg);
    return cfg;
}

// 列表（含学生信息 join）
router.get('/', (req, res, next) => {
    try {
        const {
            keyword = '', className = '', levelName = '',
            sortBy = 'total_score', sortDir = 'desc',
            page = 1, pageSize = 20
        } = req.query;

        const limit = Math.min(200, Math.max(1, Number(pageSize)));
        const offset = (Math.max(1, Number(page)) - 1) * limit;

        const cacheKey = md5(JSON.stringify({ keyword, className, levelName, sortBy, sortDir, page, pageSize, role: req.user.role, sn: req.user.studentNo }));
        const cached = cache.getCachedScores(cacheKey);
        if (cached) return res.json(ok(cached, { cached: true }));

        let sql = `
            SELECT sc.*, st.name as student_name, st.gender, st.class_name, st.major
            FROM scores sc
            INNER JOIN students st ON sc.student_no = st.student_no
            WHERE 1=1
        `;
        const params = [];
        if (className) { sql += ' AND st.class_name = ?'; params.push(className); }
        if (levelName) { sql += ' AND sc.level_name = ?'; params.push(levelName); }
        if (keyword) {
            sql += ' AND (sc.student_no LIKE ? OR st.name LIKE ?)';
            const kw = `%${keyword}%`;
            params.push(kw, kw);
        }
        if (req.user.role === 'student' && req.user.studentNo) {
            sql += ' AND sc.student_no = ?';
            params.push(req.user.studentNo);
        }

        // 排序（支持 total / avg / rate / 单科）
        const config = getSystemConfig();
        const subjectKeys = (config.subjects || []).map(s => s.key);
        let orderBy;
        if (sortBy === 'total_score' || sortBy === 'avg_score' || sortBy === 'score_rate') {
            orderBy = sortBy;
        } else if (subjectKeys.includes(sortBy)) {
            // 用 JSON 提取（SQLite json_extract）
            orderBy = `CAST(json_extract(sc.subject_scores, '$.${sortBy}') AS REAL)`;
        } else {
            orderBy = 'total_score';
        }
        const dir = sortDir === 'asc' ? 'ASC' : 'DESC';

        const countSql = `SELECT COUNT(*) as cnt FROM scores sc INNER JOIN students st ON sc.student_no = st.student_no WHERE 1=1` +
                         sql.split('WHERE 1=1')[1].split('ORDER BY')[0];
        const total = db.prepare(countSql).get(...params).cnt;

        sql += ` ORDER BY ${orderBy} ${dir} LIMIT ? OFFSET ?`;
        params.push(limit, offset);
        const rows = db.prepare(sql).all(...params).map(r => ({
            id: r.id,
            studentNo: r.student_no,
            studentName: r.student_name,
            gender: r.gender,
            className: r.class_name,
            major: r.major,
            examName: r.exam_name,
            examDate: r.exam_date,
            subjectScores: safeJson(r.subject_scores, {}),
            total: r.total_score,
            avg: r.avg_score,
            rate: r.score_rate,
            level: r.level_name,
            version: r.version,
            updatedAt: r.updated_at,
        }));

        const result = { rows, total, page: Number(page), pageSize: limit };
        cache.cacheScores(cacheKey, result);
        res.json(ok(result));
    } catch (e) { next(e); }
});

// 单条详情
router.get('/:id', (req, res, next) => {
    try {
        const row = db.prepare(`
            SELECT sc.*, st.name as student_name, st.class_name FROM scores sc
            INNER JOIN students st ON sc.student_no = st.student_no
            WHERE sc.id = ?
        `).get(req.params.id);
        if (!row) throw fail('成绩不存在', 1, 404);
        if (req.user.role === 'student' && req.user.studentNo !== row.student_no) {
            throw fail('您只能查看自己的成绩', 1, 403);
        }
        row.subject_scores = safeJson(row.subject_scores, {});
        res.json(ok(row));
    } catch (e) { next(e); }
});

function buildScoreRow(d, config) {
    const subjects = config.subjects || [];
    const levels = config.levels || [];
    const subjectScores = {};
    for (const s of subjects) {
        const v = d[s.key] != null ? d[s.key] : (d.subjectScores ? d.subjectScores[s.key] : null);
        if (v != null && v !== '') {
            const n = Number(v);
            if (Number.isNaN(n) || n < 0 || n > s.maxScore) {
                throw fail(`${s.name} 成绩需在 0~${s.maxScore} 之间`, 1, 400);
            }
            subjectScores[s.key] = n;
        }
    }
    if (Object.keys(subjectScores).length === 0) throw fail('请至少填写一门科目成绩', 1, 400);
    const stats = computeScoreStats(subjectScores, subjects, levels);
    return { subjectScores, ...stats };
}

// 创建
router.post('/', requireRole('admin', 'teacher'), writeLimiter, (req, res, next) => {
    try {
        const d = req.body || {};
        if (!d.studentNo || !d.examName) throw fail('学生和考试名称不能为空', 1, 400);
        const stu = db.prepare('SELECT id FROM students WHERE student_no = ?').get(d.studentNo);
        if (!stu) throw fail('学生不存在', 1, 400);

        const config = getSystemConfig();
        const { subjectScores, total, avg, rate, level } = buildScoreRow(d, config);
        const now = Date.now();

        const result = db.prepare(`
            INSERT INTO scores (student_no, exam_name, exam_date, subject_scores, total_score, avg_score, score_rate, level_name, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(d.studentNo, d.examName, d.examDate || null, JSON.stringify(subjectScores), total, avg, rate, level, now, now);

        cache.invalidateScores();
        cache.invalidateStats();
        req.logOperation({ action: 'create_score', targetType: 'score', targetId: result.lastInsertRowid, detail: { studentNo: d.studentNo, examName: d.examName } });
        res.json(ok({ id: result.lastInsertRowid }));
    } catch (e) { next(e); }
});

// 更新（乐观锁）
router.put('/:id', requireRole('admin', 'teacher'), writeLimiter, (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const d = req.body || {};
        const sc = db.prepare('SELECT * FROM scores WHERE id = ?').get(id);
        if (!sc) throw fail('成绩不存在', 1, 404);
        if (d.version != null && Number(d.version) !== sc.version) {
            throw fail('数据已被他人修改，请刷新后重试', 1, 409);
        }
        const config = getSystemConfig();
        const { subjectScores, total, avg, rate, level } = buildScoreRow(d, config);

        const updated = db.prepare(`
            UPDATE scores SET
              student_no = ?, exam_name = ?, exam_date = ?,
              subject_scores = ?, total_score = ?, avg_score = ?, score_rate = ?, level_name = ?,
              updated_at = ?, version = version + 1
            WHERE id = ? AND version = ?
        `).run(
            d.studentNo || sc.student_no, d.examName || sc.exam_name, d.examDate || sc.exam_date,
            JSON.stringify(subjectScores), total, avg, rate, level,
            Date.now(), id, sc.version
        );
        if (updated.changes === 0) throw fail('更新失败，数据可能已被他人修改', 1, 409);

        cache.invalidateScores();
        cache.invalidateStats();
        req.logOperation({ action: 'update_score', targetType: 'score', targetId: id });
        res.json(ok());
    } catch (e) { next(e); }
});

// 删除
router.delete('/:id', requireRole('admin', 'teacher'), writeLimiter, (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const sc = db.prepare('SELECT student_no FROM scores WHERE id = ?').get(id);
        if (!sc) throw fail('成绩不存在', 1, 404);
        db.prepare('DELETE FROM scores WHERE id = ?').run(id);
        cache.invalidateScores();
        cache.invalidateStats();
        req.logOperation({ action: 'delete_score', targetType: 'score', targetId: id, detail: { studentNo: sc.student_no } });
        res.json(ok());
    } catch (e) { next(e); }
});

// 批量删除
router.post('/batch-delete', requireRole('admin', 'teacher'), writeLimiter, (req, res, next) => {
    try {
        const { ids } = req.body || {};
        if (!Array.isArray(ids) || !ids.length) throw fail('请选择要删除的成绩', 1, 400);
        const transaction = db.transaction(() => {
            const stmt = db.prepare('DELETE FROM scores WHERE id = ?');
            for (const id of ids) stmt.run(id);
        });
        transaction();
        cache.invalidateScores();
        cache.invalidateStats();
        req.logOperation({ action: 'batch_delete_scores', detail: { count: ids.length } });
        res.json(ok({ deleted: ids.length }));
    } catch (e) { next(e); }
});

// 批量导入（前端 Excel 解析后调用）
router.post('/batch-import', requireRole('admin', 'teacher'), writeLimiter, (req, res, next) => {
    try {
        const { items } = req.body || {};
        if (!Array.isArray(items) || !items.length) throw fail('请提供导入数据', 1, 400);
        const config = getSystemConfig();
        let successCount = 0, newStudentCount = 0, failures = [];

        // 单事务批量插入
        const transaction = db.transaction(() => {
            const stmtStuExist = db.prepare('SELECT id FROM students WHERE student_no = ?');
            const stmtInsStu = db.prepare(`
                INSERT INTO students (student_no, name, gender, age, class_name, created_at, updated_at)
                VALUES (?, ?, '男', 18, ?, ?, ?)
            `);
            const stmtUpdStu = db.prepare(`
                UPDATE students SET name = ?, class_name = ?, updated_at = ? WHERE student_no = ?
            `);
            const stmtInsScore = db.prepare(`
                INSERT INTO scores (student_no, exam_name, exam_date, subject_scores, total_score, avg_score, score_rate, level_name, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `);
            const now = Date.now();
            items.forEach((it, idx) => {
                try {
                    if (!it.studentNo || !it.name || !it.className) {
                        failures.push({ row: idx + 1, error: '必填字段缺失' });
                        return;
                    }
                    const exist = stmtStuExist.get(it.studentNo);
                    if (!exist) {
                        stmtInsStu.run(it.studentNo, it.name, it.className, now, now);
                        newStudentCount++;
                    } else {
                        stmtUpdStu.run(it.name, it.className, now, it.studentNo);
                    }
                    const { subjectScores, total, avg, rate, level } = buildScoreRow(it, config);
                    stmtInsScore.run(it.studentNo, it.examName || '导入考试', it.examDate || null,
                        JSON.stringify(subjectScores), total, avg, rate, level, now, now);
                    successCount++;
                } catch (e) {
                    failures.push({ row: idx + 1, error: e.message });
                }
            });
        });
        transaction();

        cache.invalidateStudents();
        cache.invalidateScores();
        cache.invalidateStats();
        req.logOperation({ action: 'batch_import_scores', detail: { successCount, newStudentCount, failureCount: failures.length } });
        res.json(ok({ successCount, newStudentCount, failureCount: failures.length, failures }));
    } catch (e) { next(e); }
});

module.exports = router;
