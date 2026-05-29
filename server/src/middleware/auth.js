/**
 * JWT 鉴权中间件 + 角色权限
 */
const jwt = require('jsonwebtoken');
const { fail } = require('../utils/helpers');

const JWT_SECRET = process.env.JWT_SECRET || 'change-me-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

function signToken(payload) {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

function verifyToken(token) {
    return jwt.verify(token, JWT_SECRET);
}

// 鉴权中间件
function authRequired(req, res, next) {
    const header = req.headers['authorization'] || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return next(fail('请先登录', 401, 401));
    try {
        const payload = verifyToken(token);
        req.user = payload;        // { id, username, role, studentNo, realName }
        next();
    } catch (e) {
        next(fail('登录已失效，请重新登录', 401, 401));
    }
}

// 角色权限：传入允许的角色列表
function requireRole(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user) return next(fail('请先登录', 401, 401));
        if (!allowedRoles.includes(req.user.role)) {
            return next(fail('权限不足', 403, 403));
        }
        next();
    };
}

// 学生只能访问自己的数据
function requireSelfOrStaff(getStudentNo) {
    return (req, res, next) => {
        if (!req.user) return next(fail('请先登录', 401, 401));
        if (req.user.role === 'admin' || req.user.role === 'teacher') return next();
        if (req.user.role === 'student') {
            const targetNo = getStudentNo(req);
            if (targetNo && targetNo === req.user.studentNo) return next();
            return next(fail('您只能查看自己的成绩', 403, 403));
        }
        next(fail('权限不足', 403, 403));
    };
}

module.exports = { signToken, verifyToken, authRequired, requireRole, requireSelfOrStaff };
