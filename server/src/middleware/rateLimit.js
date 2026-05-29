/**
 * 限流中间件：通用 + 登录加强
 */
const rateLimit = require('express-rate-limit');

const WINDOW = Number(process.env.RATE_LIMIT_WINDOW_MS) || 60000;
const MAX = Number(process.env.RATE_LIMIT_MAX) || 120;
const LOGIN_MAX = Number(process.env.LOGIN_RATE_LIMIT_MAX) || 5;

// 通用 API 限流：每个 IP 每分钟 120 次
const apiLimiter = rateLimit({
    windowMs: WINDOW,
    max: MAX,
    standardHeaders: true,
    legacyHeaders: false,
    message: { code: 429, message: '请求过于频繁，请稍后再试' },
});

// 登录限流：每个 IP 每分钟 5 次（防爆破）
const loginLimiter = rateLimit({
    windowMs: WINDOW,
    max: LOGIN_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,  // 登录成功不计数
    message: { code: 429, message: '登录尝试过于频繁，请 1 分钟后再试' },
});

// 写操作限流：稍宽松
const writeLimiter = rateLimit({
    windowMs: WINDOW,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { code: 429, message: '操作过于频繁，请稍后再试' },
});

module.exports = { apiLimiter, loginLimiter, writeLimiter };
