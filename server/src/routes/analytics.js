/**
 * 统计分析（含可视化数据接口）
 * 缓存 30 秒
 */
const express = require('express');
const db = require('../db');
const { ok, safeJson } = require('../utils/helpers');
const { authRequired } = require('../middleware/auth');
const cache = require('../utils/cache');

const router = express.Router();
router.use(authRequired);

function getConfig() {
    const cached = cache.getCachedConfig();
    if (cached) return cached;
    const row = db.prepare('SELECT value FROM configs WHERE key = ?').get('system');
    const cfg = row ? safeJson(row.value, {}) : { subjects: [], levels: [] };
    cache.cacheConfig(cfg);
    return cfg;
}

// 仪表盘综合数据
router.get('/dashboard', (req, res, next) => {
    try {
        const cached = cache.getCachedStats('dashboard:' + req.user.role + ':' + (req.user.studentNo || ''));
        if (cached) return res.json(ok(cached, { cached: true }));

        const config = getConfig();
        const subjects = config.subjects || [];
        const levels = config.levels || [];

        // 学生角色：只看自己
        const isStudent = req.user.role === 'student';
        const stuFilter = isStudent ? ' WHERE student_no = ?' : '';
        const params = isStudent ? [req.user.studentNo] : [];

        // 基础统计
        const baseStats = db.prepare(`
            SELECT
              COUNT(DISTINCT student_no) as student_count,
              COUNT(*) as score_count,
              AVG(score_rate) as avg_rate,
              MAX(total_score) as max_total,
              MIN(score_rate) as min_rate
            FROM scores ${stuFilter}
        `).get(...params);

        // 总学生数（仅管理员/教师）
        const totalStudents = isStudent ? 1 : db.prepare('SELECT COUNT(*) as cnt FROM students').get().cnt;

        // 等级分布
        const levelDist = db.prepare(`
            SELECT level_name, COUNT(*) as cnt FROM scores ${stuFilter}
            ${isStudent ? 'AND' : 'WHERE'} level_name IS NOT NULL GROUP BY level_name
        `).all(...params);

        // 班级排名（按平均得分率）
        let classRank = [];
        if (!isStudent) {
            classRank = db.prepare(`
                SELECT st.class_name as className, AVG(sc.score_rate) as avgRate, COUNT(sc.id) as scoreCount
                FROM scores sc INNER JOIN students st ON sc.student_no = st.student_no
                GROUP BY st.class_name ORDER BY avgRate DESC
            `).all().map(r => ({ ...r, avgRate: Math.round(r.avgRate * 10) / 10 }));
        }

        // 各科平均分
        const subjectAvg = [];
        const scoresJsonRows = db.prepare(`SELECT subject_scores FROM scores ${stuFilter}`).all(...params);
        for (const s of subjects) {
            let sum = 0, cnt = 0;
            for (const row of scoresJsonRows) {
                const sc = safeJson(row.subject_scores, {});
                if (sc[s.key] != null) { sum += Number(sc[s.key]); cnt++; }
            }
            subjectAvg.push({
                name: s.name, key: s.key, maxScore: s.maxScore,
                avg: cnt ? Math.round(sum / cnt * 10) / 10 : 0,
                count: cnt
            });
        }

        // 及格率趋势（按 exam_name 聚合）
        let passRateTrend = [];
        if (!isStudent) {
            passRateTrend = db.prepare(`
                SELECT exam_name as examName,
                       AVG(CASE WHEN score_rate >= 60 THEN 1 ELSE 0 END) * 100 as passRate,
                       AVG(score_rate) as avgRate,
                       COUNT(*) as count
                FROM scores
                GROUP BY exam_name
                ORDER BY MIN(exam_date) ASC, MIN(created_at) ASC
                LIMIT 12
            `).all().map(r => ({
                ...r,
                passRate: Math.round(r.passRate * 10) / 10,
                avgRate: Math.round(r.avgRate * 10) / 10
            }));
        }

        // 总分 TOP10
        const top10 = db.prepare(`
            SELECT sc.id, sc.student_no as studentNo, st.name, st.class_name as className,
                   sc.total_score as total, sc.score_rate as rate, sc.level_name as level
            FROM scores sc INNER JOIN students st ON sc.student_no = st.student_no
            ${isStudent ? 'WHERE sc.student_no = ?' : ''}
            ORDER BY sc.total_score DESC LIMIT 10
        `).all(...params);

        // 性别分布（仅非学生）
        let genderDist = null;
        if (!isStudent) {
            genderDist = db.prepare('SELECT gender, COUNT(*) as cnt FROM students GROUP BY gender').all();
        }

        const result = {
            base: {
                totalStudents,
                scoreCount: baseStats.score_count || 0,
                avgRate: baseStats.avg_rate ? Math.round(baseStats.avg_rate * 10) / 10 : 0,
                maxTotal: baseStats.max_total || 0,
            },
            levelDistribution: levels.map(lv => {
                const found = levelDist.find(l => l.level_name === lv.name);
                return { name: lv.name, color: lv.color, min: lv.min, max: lv.max, count: found ? found.cnt : 0 };
            }),
            classRank,
            subjectAvg,
            passRateTrend,
            top10,
            genderDist,
        };

        cache.cacheStats('dashboard:' + req.user.role + ':' + (req.user.studentNo || ''), result);
        res.json(ok(result));
    } catch (e) { next(e); }
});

// 缓存命中率（监控）
router.get('/cache-stats', authRequired, (req, res) => {
    res.json(ok(cache.cache.getStats()));
});

module.exports = router;
