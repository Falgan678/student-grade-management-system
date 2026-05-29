/**
 * 操作日志查询（仅管理员）
 */
const express = require('express');
const db = require('../db');
const { ok } = require('../utils/helpers');
const { authRequired, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired, requireRole('admin'));

router.get('/', (req, res, next) => {
    try {
        const {
            userId, action, status, keyword = '',
            startTime, endTime,
            page = 1, pageSize = 50
        } = req.query;
        const limit = Math.min(500, Math.max(1, Number(pageSize)));
        const offset = (Math.max(1, Number(page)) - 1) * limit;

        let where = ' WHERE 1=1';
        const params = [];
        if (userId) { where += ' AND user_id = ?'; params.push(Number(userId)); }
        if (action) { where += ' AND action = ?'; params.push(action); }
        if (status) { where += ' AND status = ?'; params.push(status); }
        if (startTime) { where += ' AND created_at >= ?'; params.push(Number(startTime)); }
        if (endTime) { where += ' AND created_at <= ?'; params.push(Number(endTime)); }
        if (keyword) {
            where += ' AND (username LIKE ? OR detail LIKE ? OR error_message LIKE ?)';
            const kw = `%${keyword}%`;
            params.push(kw, kw, kw);
        }

        const total = db.prepare(`SELECT COUNT(*) as cnt FROM operation_logs ${where}`).get(...params).cnt;
        const rows = db.prepare(`SELECT * FROM operation_logs ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
                       .all(...params, limit, offset);
        res.json(ok({ rows, total, page: Number(page), pageSize: limit }));
    } catch (e) { next(e); }
});

// 异常追踪：最近 7 天失败操作汇总
router.get('/anomalies', (req, res, next) => {
    try {
        const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
        // 登录失败 IP 排行（防爆破）
        const loginFails = db.prepare(`
            SELECT ip, COUNT(*) as cnt, MAX(created_at) as lastTime
            FROM operation_logs
            WHERE status = 'failure' AND action = 'login' AND created_at > ?
            GROUP BY ip ORDER BY cnt DESC LIMIT 20
        `).all(sevenDaysAgo);
        // 高频错误用户
        const errorUsers = db.prepare(`
            SELECT username, COUNT(*) as cnt
            FROM operation_logs
            WHERE status = 'failure' AND created_at > ? AND username IS NOT NULL
            GROUP BY username ORDER BY cnt DESC LIMIT 20
        `).all(sevenDaysAgo);
        // 总体趋势
        const trend = db.prepare(`
            SELECT
              strftime('%Y-%m-%d', datetime(created_at/1000, 'unixepoch')) as day,
              SUM(CASE WHEN status='success' THEN 1 ELSE 0 END) as successCnt,
              SUM(CASE WHEN status='failure' THEN 1 ELSE 0 END) as failCnt
            FROM operation_logs
            WHERE created_at > ?
            GROUP BY day ORDER BY day
        `).all(sevenDaysAgo);
        res.json(ok({ loginFails, errorUsers, trend }));
    } catch (e) { next(e); }
});

// 清理旧日志（管理员手动）
router.delete('/before/:days', (req, res, next) => {
    try {
        const days = Math.max(1, Number(req.params.days) || 30);
        const before = Date.now() - days * 24 * 60 * 60 * 1000;
        const result = db.prepare('DELETE FROM operation_logs WHERE created_at < ?').run(before);
        req.logOperation({ action: 'clean_logs', detail: { days, deleted: result.changes } });
        res.json(ok({ deleted: result.changes }));
    } catch (e) { next(e); }
});

module.exports = router;
