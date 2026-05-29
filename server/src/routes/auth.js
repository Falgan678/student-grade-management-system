/**
 * 认证路由：登录、登出、修改密码、当前用户信息
 */
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { ok, fail } = require('../utils/helpers');
const { signToken, authRequired } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimit');

const router = express.Router();

// 登录
router.post('/login', loginLimiter, (req, res, next) => {
    try {
        const { username, password } = req.body || {};
        if (!username || !password) throw fail('请输入用户名和密码', 1, 400);

        const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
        if (!user) {
            req.logOperation({ action: 'login', detail: { username }, status: 'failure', errorMessage: '用户不存在' });
            throw fail('用户名或密码错误', 1, 401);
        }
        if (!user.is_active) {
            req.logOperation({ action: 'login', detail: { username }, status: 'failure', errorMessage: '账号已禁用' });
            throw fail('账号已被禁用，请联系管理员', 1, 403);
        }
        const valid = bcrypt.compareSync(password, user.password_hash);
        if (!valid) {
            req.logOperation({ action: 'login', detail: { username }, status: 'failure', errorMessage: '密码错误' });
            throw fail('用户名或密码错误', 1, 401);
        }

        const payload = {
            id: user.id,
            username: user.username,
            role: user.role,
            studentNo: user.student_no,
            realName: user.real_name,
        };
        const token = signToken(payload);

        db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(Date.now(), user.id);

        req.user = payload;
        req.logOperation({ action: 'login', detail: { username } });

        res.json(ok({ token, user: payload }));
    } catch (e) { next(e); }
});

// 当前用户信息
router.get('/me', authRequired, (req, res) => {
    res.json(ok(req.user));
});

// 修改密码
router.post('/change-password', authRequired, (req, res, next) => {
    try {
        const { oldPassword, newPassword } = req.body || {};
        if (!oldPassword || !newPassword) throw fail('请填写原密码和新密码', 1, 400);
        if (newPassword.length < 6) throw fail('新密码至少 6 位', 1, 400);

        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
        if (!user) throw fail('用户不存在', 1, 404);
        if (!bcrypt.compareSync(oldPassword, user.password_hash)) throw fail('原密码错误', 1, 400);

        const hash = bcrypt.hashSync(newPassword, 10);
        db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, req.user.id);

        req.logOperation({ action: 'change_password', targetType: 'user', targetId: req.user.id });
        res.json(ok());
    } catch (e) { next(e); }
});

// 登出（前端清除 token 即可，此处仅记录日志）
router.post('/logout', authRequired, (req, res) => {
    req.logOperation({ action: 'logout' });
    res.json(ok());
});

module.exports = router;
