/**
 * 学生（学籍）管理
 * 权限：admin / teacher 可读写；student 只读自己
 */
const express = require('express');
const db = require('../db');
const { ok, fail, validateIdCard, md5 } = require('../utils/helpers');
const { authRequired, requireRole } = require('../middleware/auth');
const { writeLimiter } = require('../middleware/rateLimit');
const cache = require('../utils/cache');

const router = express.Router();
router.use(authRequired);

// 学生角色只能看自己
function filterByRole(req, sql, params) {
    if (req.user.role === 'student' && req.user.studentNo) {
        sql += ' AND student_no = ?';
        params.push(req.user.studentNo);
    }
    return sql;
}

// 列表：分页 + 筛选 + 搜索
router.get('/', (req, res, next) => {
    try {
        const { keyword = '', className = '', page = 1, pageSize = 20, sortBy = 'id', sortDir = 'desc' } = req.query;
        const limit = Math.min(200, Math.max(1, Number(pageSize)));
        const offset = (Math.max(1, Number(page)) - 1) * limit;

        // 缓存键
        const cacheKey = md5(JSON.stringify({ keyword, className, page, pageSize, sortBy, sortDir, role: req.user.role, sn: req.user.studentNo }));
        const cached = cache.getCachedStudents(cacheKey);
        if (cached) return res.json(ok(cached, { cached: true }));

        let sql = 'SELECT * FROM students WHERE 1=1';
        const params = [];
        if (className) { sql += ' AND class_name = ?'; params.push(className); }
        if (keyword) {
            sql += ' AND (student_no LIKE ? OR name LIKE ? OR id_card LIKE ? OR major LIKE ? OR phone LIKE ?)';
            const kw = `%${keyword}%`;
            params.push(kw, kw, kw, kw, kw);
        }
        sql = filterByRole(req, sql, params);

        // 排序白名单（防 SQL 注入）
        const sortable = ['id', 'student_no', 'name', 'age', 'class_name', 'enroll_year', 'created_at'];
        const sortCol = sortable.includes(sortBy) ? sortBy : 'id';
        const dir = sortDir === 'asc' ? 'ASC' : 'DESC';

        const countSql = sql.replace('SELECT *', 'SELECT COUNT(*) as cnt');
        const total = db.prepare(countSql).get(...params).cnt;

        sql += ` ORDER BY ${sortCol} ${dir} LIMIT ? OFFSET ?`;
        params.push(limit, offset);
        const rows = db.prepare(sql).all(...params);

        // 附件计数
        const attCountStmt = db.prepare('SELECT COUNT(*) as cnt FROM attachments WHERE student_no = ?');
        rows.forEach(r => { r.attachment_count = attCountStmt.get(r.student_no).cnt; });

        const result = { rows, total, page: Number(page), pageSize: limit };
        cache.cacheStudents(cacheKey, result);
        res.json(ok(result));
    } catch (e) { next(e); }
});

// 班级列表（用于筛选下拉）
router.get('/classes', (req, res, next) => {
    try {
        let sql = 'SELECT DISTINCT class_name FROM students WHERE 1=1';
        const params = [];
        sql = filterByRole(req, sql, params);
        sql += ' ORDER BY class_name';
        const rows = db.prepare(sql).all(...params).map(r => r.class_name);
        res.json(ok(rows));
    } catch (e) { next(e); }
});

// 详情
router.get('/:studentNo', (req, res, next) => {
    try {
        const stu = db.prepare('SELECT * FROM students WHERE student_no = ?').get(req.params.studentNo);
        if (!stu) throw fail('学生不存在', 1, 404);
        if (req.user.role === 'student' && req.user.studentNo !== stu.student_no) {
            throw fail('您只能查看自己的信息', 1, 403);
        }
        const attachments = db.prepare('SELECT id, file_name, file_size, mime_type, uploaded_at FROM attachments WHERE student_no = ?').all(stu.student_no);
        stu.attachments = attachments;
        res.json(ok(stu));
    } catch (e) { next(e); }
});

// 校验数据
function validateStudent(data, oldStudentNo = null) {
    if (!data.studentNo || !/^[A-Za-z0-9]{3,20}$/.test(data.studentNo.trim())) throw fail('学号需为3-20位字母或数字', 1, 400);
    if (!data.name || data.name.length < 2 || data.name.length > 20) throw fail('姓名长度应为2-20个字符', 1, 400);
    if (!['男', '女'].includes(data.gender)) throw fail('性别非法', 1, 400);
    if (data.age && (data.age < 5 || data.age > 100)) throw fail('年龄应在5-100之间', 1, 400);
    if (!data.className) throw fail('班级不能为空', 1, 400);
    if (data.idCard && !validateIdCard(data.idCard)) throw fail('身份证号格式不正确', 1, 400);
    if (data.phone && !/^1[3-9]\d{9}$/.test(data.phone)) throw fail('请输入有效的11位手机号', 1, 400);

    // 唯一性
    if (oldStudentNo !== data.studentNo) {
        const exist = db.prepare('SELECT id FROM students WHERE student_no = ?').get(data.studentNo);
        if (exist) throw fail('该学号已存在', 1, 400);
    }
    if (data.idCard) {
        const sql = oldStudentNo
            ? 'SELECT id FROM students WHERE id_card = ? AND student_no != ?'
            : 'SELECT id FROM students WHERE id_card = ?';
        const exist = oldStudentNo
            ? db.prepare(sql).get(data.idCard, oldStudentNo)
            : db.prepare(sql).get(data.idCard);
        if (exist) throw fail('该身份证号已存在', 1, 400);
    }
}

// 创建
router.post('/', requireRole('admin', 'teacher'), writeLimiter, (req, res, next) => {
    try {
        const d = req.body || {};
        validateStudent(d);
        const now = Date.now();
        const result = db.prepare(`
            INSERT INTO students (student_no, name, gender, age, class_name, major, enroll_year, hometown, address, id_card, phone, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            d.studentNo.trim(), d.name.trim(), d.gender, d.age || null,
            d.className.trim(), d.major || null, d.enrollYear || null,
            d.hometown || null, d.address || null,
            d.idCard ? d.idCard.toUpperCase() : null, d.phone || null,
            now, now
        );
        cache.invalidateStudents();
        cache.invalidateStats();
        req.logOperation({ action: 'create_student', targetType: 'student', targetId: d.studentNo, detail: { name: d.name } });
        res.json(ok({ id: result.lastInsertRowid }));
    } catch (e) { next(e); }
});

// 更新（带乐观锁）
router.put('/:studentNo', requireRole('admin', 'teacher'), writeLimiter, (req, res, next) => {
    try {
        const oldNo = req.params.studentNo;
        const d = req.body || {};
        const stu = db.prepare('SELECT * FROM students WHERE student_no = ?').get(oldNo);
        if (!stu) throw fail('学生不存在', 1, 404);

        // 乐观锁
        if (d.version != null && Number(d.version) !== stu.version) {
            throw fail('数据已被他人修改，请刷新后重试', 1, 409);
        }
        validateStudent(d, oldNo);

        const transaction = db.transaction(() => {
            // 学号变更时同步 scores/users/attachments
            if (d.studentNo !== oldNo) {
                db.prepare('UPDATE scores SET student_no = ? WHERE student_no = ?').run(d.studentNo, oldNo);
                db.prepare('UPDATE users SET student_no = ? WHERE student_no = ?').run(d.studentNo, oldNo);
                db.prepare('UPDATE attachments SET student_no = ? WHERE student_no = ?').run(d.studentNo, oldNo);
            }
            db.prepare(`
                UPDATE students SET
                  student_no = ?, name = ?, gender = ?, age = ?, class_name = ?,
                  major = ?, enroll_year = ?, hometown = ?, address = ?, id_card = ?, phone = ?,
                  updated_at = ?, version = version + 1
                WHERE student_no = ? AND version = ?
            `).run(
                d.studentNo, d.name, d.gender, d.age || null,
                d.className, d.major || null, d.enrollYear || null,
                d.hometown || null, d.address || null,
                d.idCard ? d.idCard.toUpperCase() : null, d.phone || null,
                Date.now(),
                oldNo, stu.version
            );
        });
        transaction();
        cache.invalidateStudents();
        cache.invalidateScores();
        cache.invalidateStats();
        req.logOperation({ action: 'update_student', targetType: 'student', targetId: d.studentNo });
        res.json(ok());
    } catch (e) { next(e); }
});

// 删除
router.delete('/:studentNo', requireRole('admin', 'teacher'), writeLimiter, (req, res, next) => {
    try {
        const studentNo = req.params.studentNo;
        const stu = db.prepare('SELECT name FROM students WHERE student_no = ?').get(studentNo);
        if (!stu) throw fail('学生不存在', 1, 404);
        // ON DELETE CASCADE 会自动清理 scores / attachments
        db.prepare('DELETE FROM students WHERE student_no = ?').run(studentNo);
        cache.invalidateStudents();
        cache.invalidateScores();
        cache.invalidateStats();
        req.logOperation({ action: 'delete_student', targetType: 'student', targetId: studentNo, detail: { name: stu.name } });
        res.json(ok());
    } catch (e) { next(e); }
});

// 批量删除
router.post('/batch-delete', requireRole('admin', 'teacher'), writeLimiter, (req, res, next) => {
    try {
        const { studentNos } = req.body || {};
        if (!Array.isArray(studentNos) || !studentNos.length) throw fail('请选择要删除的学生', 1, 400);
        const transaction = db.transaction(() => {
            const stmt = db.prepare('DELETE FROM students WHERE student_no = ?');
            for (const no of studentNos) stmt.run(no);
        });
        transaction();
        cache.invalidateStudents();
        cache.invalidateScores();
        cache.invalidateStats();
        req.logOperation({ action: 'batch_delete_students', detail: { count: studentNos.length, studentNos } });
        res.json(ok({ deleted: studentNos.length }));
    } catch (e) { next(e); }
});

module.exports = router;
