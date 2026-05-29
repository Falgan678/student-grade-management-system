/**
 * 操作日志：记录所有写操作 + 异常
 */
const db = require('../db');

const stmtInsert = db.prepare(`
    INSERT INTO operation_logs
    (user_id, username, role, action, target_type, target_id, detail, ip, user_agent, status, error_message)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

function logOperation({
    user, action, targetType, targetId, detail,
    ip, userAgent, status = 'success', errorMessage = null
}) {
    try {
        stmtInsert.run(
            user?.id || null,
            user?.username || null,
            user?.role || null,
            action,
            targetType || null,
            targetId != null ? String(targetId) : null,
            detail ? JSON.stringify(detail) : null,
            ip || null,
            userAgent || null,
            status,
            errorMessage
        );
    } catch (e) {
        console.error('[Log Error]', e.message);
    }
}

// 中间件：将 req.logOperation 注入
function loggerMiddleware(req, res, next) {
    req.logOperation = (info) => logOperation({
        user: req.user,
        ip: req.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress,
        userAgent: req.headers['user-agent'],
        ...info
    });
    next();
}

// 查询日志
function queryLogs({ userId, action, status, startTime, endTime, limit = 100, offset = 0 } = {}) {
    let sql = 'SELECT * FROM operation_logs WHERE 1=1';
    const params = [];
    if (userId) { sql += ' AND user_id = ?'; params.push(userId); }
    if (action) { sql += ' AND action = ?'; params.push(action); }
    if (status) { sql += ' AND status = ?'; params.push(status); }
    if (startTime) { sql += ' AND created_at >= ?'; params.push(startTime); }
    if (endTime) { sql += ' AND created_at <= ?'; params.push(endTime); }
    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const rows = db.prepare(sql).all(...params);
    const totalSql = sql.replace('SELECT * FROM operation_logs', 'SELECT COUNT(*) as cnt FROM operation_logs')
                         .replace(/ORDER BY[\s\S]*/, '');
    const total = db.prepare(totalSql).get(...params.slice(0, params.length - 2)).cnt;
    return { rows, total };
}

module.exports = { logOperation, loggerMiddleware, queryLogs };
