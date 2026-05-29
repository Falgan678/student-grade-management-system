/**
 * 全局错误处理 + 异常追踪
 */
const { logOperation } = require('../utils/logger');

function errorHandler(err, req, res, next) {
    const status = err.status || 500;
    const code = err.code || (status === 500 ? -1 : 1);
    const message = err.message || '服务器内部错误';

    if (status >= 500) {
        console.error('[ERROR]', req.method, req.originalUrl, err);
    }

    // 异常行为追踪：写入操作日志
    try {
        logOperation({
            user: req.user,
            action: `${req.method} ${req.path}`,
            ip: req.ip || req.headers['x-forwarded-for'],
            userAgent: req.headers['user-agent'],
            status: 'failure',
            errorMessage: message,
        });
    } catch (e) {}

    res.status(status).json({ code, message });
}

function notFoundHandler(req, res) {
    res.status(404).json({ code: 404, message: 'API 不存在' });
}

module.exports = { errorHandler, notFoundHandler };
