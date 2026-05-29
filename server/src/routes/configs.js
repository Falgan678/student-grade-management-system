/**
 * 系统配置（学科 / 等级）
 * 教师可读、管理员可写
 */
const express = require('express');
const db = require('../db');
const { ok, fail, safeJson } = require('../utils/helpers');
const { authRequired, requireRole } = require('../middleware/auth');
const cache = require('../utils/cache');

const router = express.Router();
router.use(authRequired);

router.get('/', (req, res, next) => {
    try {
        const cached = cache.getCachedConfig();
        if (cached) return res.json(ok(cached, { cached: true }));
        const row = db.prepare('SELECT value FROM configs WHERE key = ?').get('system');
        const cfg = row ? safeJson(row.value, {}) : {};
        cache.cacheConfig(cfg);
        res.json(ok(cfg));
    } catch (e) { next(e); }
});

router.put('/', requireRole('admin'), (req, res, next) => {
    try {
        const cfg = req.body || {};
        if (!Array.isArray(cfg.subjects) || !cfg.subjects.length) throw fail('至少需要一门学科', 1, 400);
        if (!Array.isArray(cfg.levels) || !cfg.levels.length) throw fail('至少需要一个等级', 1, 400);
        // 数据规整
        cfg.subjects = cfg.subjects.map(s => ({
            key: String(s.key || ''),
            name: String(s.name || '').trim(),
            maxScore: Math.max(1, Math.min(1000, Number(s.maxScore) || 100))
        })).filter(s => s.key && s.name);
        cfg.levels = cfg.levels.map(l => ({
            name: String(l.name || '').trim(),
            min: Math.max(0, Math.min(100, Number(l.min) || 0)),
            max: Math.max(0, Math.min(100, l.max != null ? Number(l.max) : 100)),
            color: String(l.color || '#6366f1')
        })).filter(l => l.name);

        db.prepare(`
            INSERT INTO configs (key, value, updated_at) VALUES ('system', ?, ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
        `).run(JSON.stringify(cfg), Date.now());

        cache.invalidateConfig();
        cache.invalidateScores();
        cache.invalidateStats();
        req.logOperation({ action: 'update_config', detail: { subjects: cfg.subjects.length, levels: cfg.levels.length } });
        res.json(ok(cfg));
    } catch (e) { next(e); }
});

module.exports = router;
