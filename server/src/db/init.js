/**
 * 数据库初始化：建表 + 索引 + 默认管理员
 * 运行：npm run init-db
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./index');

console.log('🗄️  开始初始化数据库...');

// ============ 用户表（含角色） ============
db.exec(`
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    real_name TEXT,
    role TEXT NOT NULL CHECK (role IN ('admin', 'teacher', 'student')),
    student_no TEXT,                       -- 角色为 student 时关联学号
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000),
    last_login_at INTEGER,
    FOREIGN KEY (student_no) REFERENCES students(student_no) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_student_no ON users(student_no);
`);

// ============ 学籍表 ============
db.exec(`
CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_no TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    gender TEXT NOT NULL CHECK (gender IN ('男', '女')),
    age INTEGER,
    class_name TEXT NOT NULL,
    major TEXT,
    enroll_year INTEGER,
    hometown TEXT,
    address TEXT,
    id_card TEXT UNIQUE,
    phone TEXT,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000),
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000),
    version INTEGER NOT NULL DEFAULT 1     -- 乐观锁版本号
);
-- 高频查询索引
CREATE INDEX IF NOT EXISTS idx_students_class ON students(class_name);
CREATE INDEX IF NOT EXISTS idx_students_name ON students(name);
CREATE INDEX IF NOT EXISTS idx_students_id_card ON students(id_card);
CREATE INDEX IF NOT EXISTS idx_students_class_name ON students(class_name, name);
`);

// ============ 成绩表（动态科目以 JSON 存储） ============
db.exec(`
CREATE TABLE IF NOT EXISTS scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_no TEXT NOT NULL,
    exam_name TEXT NOT NULL,
    exam_date TEXT,
    subject_scores TEXT NOT NULL DEFAULT '{}',     -- JSON: { "math": 95, "chinese": 88, ... }
    total_score REAL NOT NULL DEFAULT 0,           -- 冗余字段：加速排序
    avg_score REAL NOT NULL DEFAULT 0,
    score_rate REAL NOT NULL DEFAULT 0,            -- 得分率 (0-100)
    level_name TEXT,                               -- 冗余：评级结果
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000),
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000),
    version INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (student_no) REFERENCES students(student_no) ON DELETE CASCADE
);
-- 高频查询索引（按学号、班级、考试、得分率排序）
CREATE INDEX IF NOT EXISTS idx_scores_student ON scores(student_no);
CREATE INDEX IF NOT EXISTS idx_scores_exam ON scores(exam_name);
CREATE INDEX IF NOT EXISTS idx_scores_total ON scores(total_score DESC);
CREATE INDEX IF NOT EXISTS idx_scores_rate ON scores(score_rate DESC);
CREATE INDEX IF NOT EXISTS idx_scores_level ON scores(level_name);
CREATE INDEX IF NOT EXISTS idx_scores_student_exam ON scores(student_no, exam_name);
`);

// ============ 系统配置表 ============
db.exec(`
CREATE TABLE IF NOT EXISTS configs (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
`);

// ============ 附件元数据表 ============
db.exec(`
CREATE TABLE IF NOT EXISTS attachments (
    id TEXT PRIMARY KEY,                   -- UUID
    student_no TEXT NOT NULL,
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL,               -- 相对路径
    file_size INTEGER NOT NULL,
    mime_type TEXT,
    uploaded_by INTEGER,
    uploaded_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000),
    FOREIGN KEY (student_no) REFERENCES students(student_no) ON DELETE CASCADE,
    FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_attachments_student ON attachments(student_no);
`);

// ============ 操作日志表 ============
db.exec(`
CREATE TABLE IF NOT EXISTS operation_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    username TEXT,
    role TEXT,
    action TEXT NOT NULL,                  -- login / create_student / update_score / delete / ...
    target_type TEXT,                      -- student / score / config / ...
    target_id TEXT,
    detail TEXT,                           -- JSON 详情
    ip TEXT,
    user_agent TEXT,
    status TEXT NOT NULL DEFAULT 'success',-- success / failure
    error_message TEXT,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now') * 1000)
);
CREATE INDEX IF NOT EXISTS idx_logs_user ON operation_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_logs_action ON operation_logs(action);
CREATE INDEX IF NOT EXISTS idx_logs_created ON operation_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_logs_status ON operation_logs(status);
`);

// ============ 默认管理员 ============
const adminExists = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
if (!adminExists) {
    const defaultPwd = 'admin123';
    const hash = bcrypt.hashSync(defaultPwd, 10);
    db.prepare(`
        INSERT INTO users (username, password_hash, real_name, role)
        VALUES (?, ?, ?, ?)
    `).run('admin', hash, '系统管理员', 'admin');
    console.log('✅ 已创建默认管理员账号');
    console.log(`   用户名: admin`);
    console.log(`   密码:   ${defaultPwd}`);
    console.log(`   ⚠️  请首次登录后立即修改密码！`);
}

// ============ 默认配置 ============
const defaultConfig = {
    subjects: [
        { key: 'chinese', name: '语文', maxScore: 150 },
        { key: 'math', name: '数学', maxScore: 150 },
        { key: 'english', name: '英语', maxScore: 150 },
        { key: 'physics', name: '物理', maxScore: 100 },
        { key: 'chemistry', name: '化学', maxScore: 100 },
        { key: 'biology', name: '生物', maxScore: 100 },
        { key: 'politics', name: '政治', maxScore: 100 },
        { key: 'history', name: '历史', maxScore: 100 },
        { key: 'geography', name: '地理', maxScore: 100 },
    ],
    levels: [
        { name: '优秀', min: 90, max: 100, color: '#10b981' },
        { name: '良好', min: 80, max: 89.99, color: '#3b82f6' },
        { name: '中等', min: 70, max: 79.99, color: '#8b5cf6' },
        { name: '及格', min: 60, max: 69.99, color: '#f59e0b' },
        { name: '不及格', min: 0, max: 59.99, color: '#ef4444' },
    ],
    mode: 'highschool',
};

const cfgExists = db.prepare('SELECT key FROM configs WHERE key = ?').get('system');
if (!cfgExists) {
    db.prepare('INSERT INTO configs (key, value) VALUES (?, ?)')
      .run('system', JSON.stringify(defaultConfig));
    console.log('✅ 已写入默认系统配置');
}

console.log('✅ 数据库初始化完成');
console.log(`   数据库路径: ${process.env.DB_PATH || './data/sms.db'}`);
console.log('');
console.log('📊 索引列表:');
const indexes = db.prepare("SELECT name, tbl_name FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%'").all();
indexes.forEach(idx => console.log(`   - ${idx.tbl_name}.${idx.name}`));
