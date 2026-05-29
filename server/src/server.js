/**
 * Express 服务入口
 */
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const path = require('path');
const fs = require('fs');

const { loggerMiddleware } = require('./utils/logger');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimit');

const authRouter = require('./routes/auth');
const usersRouter = require('./routes/users');
const studentsRouter = require('./routes/students');
const scoresRouter = require('./routes/scores');
const configsRouter = require('./routes/configs');
const analyticsRouter = require('./routes/analytics');
const attachmentsRouter = require('./routes/attachments');
const logsRouter = require('./routes/logs');

const app = express();
app.set('trust proxy', 1);

// 安全
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

// 压缩
app.use(compression());

// CORS
const corsOrigin = process.env.CORS_ORIGIN || '*';
app.use(cors({
    origin: corsOrigin === '*' ? true : corsOrigin.split(','),
    credentials: true,
}));

// JSON
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// 操作日志中间件
app.use(loggerMiddleware);

// API 限流
app.use('/api', apiLimiter);

// ============ 路由 ============
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/students', studentsRouter);
app.use('/api/scores', scoresRouter);
app.use('/api/configs', configsRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/attachments', attachmentsRouter);
app.use('/api/logs', logsRouter);

// 健康检查
app.get('/api/health', (req, res) => {
    res.json({ code: 0, message: 'ok', data: { time: Date.now(), uptime: process.uptime() } });
});

// 静态前端（部署时把 client 目录放在 ../client 下）
const clientDir = path.resolve(__dirname, '../../client');
if (fs.existsSync(clientDir)) {
    app.use(express.static(clientDir, { maxAge: '1d', index: 'index.html' }));
    app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) return next();
        const indexFile = path.join(clientDir, 'index.html');
        if (fs.existsSync(indexFile)) return res.sendFile(indexFile);
        next();
    });
}

// 404 & 错误处理
app.use(notFoundHandler);
app.use(errorHandler);

const PORT = Number(process.env.PORT) || 8080;
const server = app.listen(PORT, '0.0.0.0', () => {
    console.log('');
    console.log('╔══════════════════════════════════════════════╗');
    console.log('║  📚 学生成绩管理系统 - 服务已启动              ║');
    console.log('╠══════════════════════════════════════════════╣');
    console.log(`║  端口:    ${String(PORT).padEnd(35)}║`);
    console.log(`║  环境:    ${String(process.env.NODE_ENV || 'development').padEnd(35)}║`);
    console.log(`║  健康检查: http://localhost:${PORT}/api/health${' '.repeat(Math.max(0, 7 - String(PORT).length))}║`);
    console.log('╚══════════════════════════════════════════════╝');
    console.log('');
});

// 优雅关闭
process.on('SIGTERM', () => { console.log('SIGTERM 收到，关闭中...'); server.close(() => process.exit(0)); });
process.on('SIGINT', () => { console.log('SIGINT 收到，关闭中...'); server.close(() => process.exit(0)); });

// 未捕获异常
process.on('uncaughtException', (err) => {
    console.error('[uncaughtException]', err);
});
process.on('unhandledRejection', (reason) => {
    console.error('[unhandledRejection]', reason);
});
