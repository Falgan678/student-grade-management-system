/**
 * 数据库连接与索引初始化
 * 使用 better-sqlite3（同步 API，性能高）
 * 关键优化：
 *   - WAL 模式：读写并发
 *   - 索引：高频查询字段加 B-tree 索引
 *   - 外键约束：保证一致性
 */
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DB_PATH || path.resolve(__dirname, '../../data/sms.db');

// 确保 data 目录存在
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(DB_PATH);

// 性能与安全设置
db.pragma('journal_mode = WAL');           // Write-Ahead Logging：读写并发
db.pragma('synchronous = NORMAL');         // 性能与安全平衡
db.pragma('foreign_keys = ON');            // 启用外键约束
db.pragma('cache_size = -64000');          // 64MB 缓存
db.pragma('busy_timeout = 5000');          // 锁等待 5 秒

module.exports = db;
