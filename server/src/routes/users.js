/**
 * 用户管理（仅管理员）：增删改查 + 重置密码
 */
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { ok, fail } = require('../utils/helpers');
const { authRequired, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(authRequired);

// 列表
router.get('/', requireRole('admin'), (req, res, next) => {
    try {
        const role = req.query.role;
        const keyword = (req.query.keyword || '').trim();
        let sql = 'SELECT id, username, real_name, role, student_no, is_active, created_at, last_login_at FROM users WHERE 1=1';
        const params = [];
        if (role) { sql += ' AND role = ?'; params.push(role); }
        if (keyword) { sql += ' AND (username LIKE ? OR real_name LIKE ?)'; params.push(`%${keyword}%`, `%${keyword}%`); }
        sql += ' ORDER BY id DESC';
        const rows = db.prepare(sql).all(...params);
        res.json(ok({ rows, total: rows.length }));
    } catch (e) { next(e); }
});

// 创建
router.post('/', requireRole('admin'), (req, res, next) => {
    try {
        const { username, password, realName, role, studentNo } = req.body || {};
        if (!username || !password || !role) throw fail('用户名、密码、角色不能为空', 1, 400);
        if (!['admin', 'teacher', 'student'].includes(role)) throw fail('角色非法', 1, 400);
        if (password.length < 6) throw fail('密码至少 6 位', 1, 400);
        if (role === 'student' && !studentNo) throw fail('学生角色必须关联学号', 1, 400);

        const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
        if (exists) throw fail('用户名已存在', 1, 400);

        if (studentNo) {
            const stu = db.prepare('SELECT id FROM students WHERE student_no = ?').get(studentNo);
            if (!stu) throw fail('学号在学籍中不存在', 1, 400);
        }

        const hash = bcrypt.hashSync(password, 10);
        const result = db.prepare(`
            INSERT INTO users (username, password_hash, real_name, role, student_no)
            VALUES (?, ?, ?, ?, ?)
        `).run(username, hash, realName || null, role, studentNo || null);

        req.logOperation({ action: 'create_user', targetType: 'user', targetId: result.lastInsertRowid, detail: { username, role } });
        res.json(ok({ id: result.lastInsertRowid }));
    } catch (e) { next(e); }
});

// 更新
router.put('/:id', requireRole('admin'), (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const { realName, role, studentNo, isActive } = req.body || {};
        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
        if (!user) throw fail('用户不存在', 1, 404);

        const updates = [];
        const params = [];
        if (realName !== undefined) { updates.push('real_name = ?'); params.push(realName); }
        if (role !== undefined) {
            if (!['admin', 'teacher', 'student'].includes(role)) throw fail('角色非法', 1, 400);
            updates.push('role = ?'); params.push(role);
        }
        if (studentNo !== undefined) { updates.push('student_no = ?'); params.push(studentNo || null); }
        if (isActive !== undefined) { updates.push('is_active = ?'); params.push(isActive ? 1 : 0); }
        if (!updates.length) return res.json(ok());

        params.push(id);
        db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);

        req.logOperation({ action: 'update_user', targetType: 'user', targetId: id, detail: req.body });
        res.json(ok());
    } catch (e) { next(e); }
});

// 重置密码
router.post('/:id/reset-password', requireRole('admin'), (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const { newPassword } = req.body || {};
        if (!newPassword || newPassword.length < 6) throw fail('新密码至少 6 位', 1, 400);
        const user = db.prepare('SELECT id FROM users WHERE id = ?').get(id);
        if (!user) throw fail('用户不存在', 1, 404);
        const hash = bcrypt.hashSync(newPassword, 10);
        db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, id);
        req.logOperation({ action: 'reset_password', targetType: 'user', targetId: id });
        res.json(ok());
    } catch (e) { next(e); }
});

// 删除
router.delete('/:id', requireRole('admin'), (req, res, next) => {
    try {
        const id = Number(req.params.id);
        if (id === req.user.id) throw fail('不能删除自己', 1, 400);
        const user = db.prepare('SELECT username FROM users WHERE id = ?').get(id);
        if (!user) throw fail('用户不存在', 1, 404);
        db.prepare('DELETE FROM users WHERE id = ?').run(id);
        req.logOperation({ action: 'delete_user', targetType: 'user', targetId: id, detail: { username: user.username } });
        res.json(ok());
    } catch (e) { next(e); }
});

module.exports = router;
