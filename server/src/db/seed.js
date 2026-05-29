/**
 * 示例数据种子：56 名高中学生 + 期中成绩 + 教师/学生账号
 * 运行：npm run seed
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./index');
const { computeScoreStats, safeJson } = require('../utils/helpers');

console.log('🌱 开始注入示例数据...');

// ===== 中文姓氏名字库 =====
const SURNAMES = '王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔'.split('');
const NAMES_M = ['浩然','明轩','子轩','宇轩','梓轩','一鸣','志强','建国','文博','睿杰','俊杰','嘉伟','子涵','天宇','晨曦','博文','思远','旭东','子墨','皓宇','哲瀚','梓豪','俊豪','弘毅','立诚','若虚','锦程'];
const NAMES_F = ['雨彤','梓涵','欣怡','思琪','婉清','静怡','雅琪','若曦','雨萱','子怡','梦瑶','可心','晓彤','静雯','雅静','嘉怡','清雅','诗涵','婉宁','梓萱','茹雪','思雨','怡然','悦欣','文静','心怡','慧敏'];
const HOMETOWNS = ['北京市', '上海市', '广州市', '深圳市', '杭州市', '南京市', '成都市', '武汉市', '西安市', '苏州市'];

function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function genIdCard(birthYear) {
    const region = '110105';
    const m = String(rand(1, 12)).padStart(2, '0');
    const d = String(rand(1, 28)).padStart(2, '0');
    const seq = String(rand(1000, 9999));
    const id17 = region + birthYear + m + d + seq;
    const factors = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
    const checks = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];
    let sum = 0;
    for (let i = 0; i < 17; i++) sum += parseInt(id17[i]) * factors[i];
    return id17 + checks[sum % 11];
}
function genPhone() {
    const prefixes = ['138', '139', '136', '150', '158', '186', '188', '187'];
    return prefixes[rand(0, prefixes.length - 1)] + String(rand(0, 99999999)).padStart(8, '0');
}
function genName(gender, used) {
    for (let i = 0; i < 50; i++) {
        const s = SURNAMES[rand(0, SURNAMES.length - 1)];
        const pool = gender === '男' ? NAMES_M : NAMES_F;
        const n = s + pool[rand(0, pool.length - 1)];
        if (!used.has(n)) { used.add(n); return n; }
    }
    return SURNAMES[0] + (used.size + 1);
}
function genScore(maxScore, level = 'normal') {
    let f;
    if (level === 'top') f = 0.78 + Math.random() * 0.22;
    else if (level === 'weak') f = 0.40 + Math.random() * 0.30;
    else f = 0.55 + Math.random() * 0.40;
    return Math.round(maxScore * f);
}

// 读取系统配置
const cfgRow = db.prepare('SELECT value FROM configs WHERE key = ?').get('system');
const config = cfgRow ? safeJson(cfgRow.value, {}) : { subjects: [], levels: [] };
const subjects = config.subjects;
const levels = config.levels;

// 清空旧数据（保留 users 中的 admin）
db.exec('DELETE FROM scores');
db.exec('DELETE FROM attachments');
db.exec('DELETE FROM students');
db.exec(`DELETE FROM users WHERE role IN ('teacher', 'student')`);

const classes = ['高三(1)班', '高三(2)班', '高三(3)班', '高三(4)班', '高三(5)班', '高三(6)班'];
const majorByClass = (cls) => parseInt(cls.match(/\((\d+)\)/)[1]) <= 3 ? '理科' : '文科';

const insertStudent = db.prepare(`
    INSERT INTO students (student_no, name, gender, age, class_name, major, enroll_year, hometown, id_card, phone, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
const insertScore = db.prepare(`
    INSERT INTO scores (student_no, exam_name, exam_date, subject_scores, total_score, avg_score, score_rate, level_name, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
const insertUser = db.prepare(`
    INSERT INTO users (username, password_hash, real_name, role, student_no)
    VALUES (?, ?, ?, ?, ?)
`);

const now = Date.now();
const used = new Set();
const studentNos = [];

const tx = db.transaction(() => {
    for (let i = 1; i <= 56; i++) {
        const studentNo = '2024' + String(i).padStart(4, '0');
        const cls = classes[(i - 1) % 6];
        const gender = Math.random() < 0.52 ? '男' : '女';
        const name = genName(gender, used);
        const major = majorByClass(cls);
        const age = rand(17, 18);
        const birthYear = String(2026 - age);
        const r = Math.random();
        const lvl = r < 0.3 ? 'top' : (r < 0.8 ? 'normal' : 'weak');

        insertStudent.run(
            studentNo, name, gender, age, cls, major,
            rand(2021, 2022),
            HOMETOWNS[rand(0, HOMETOWNS.length - 1)],
            genIdCard(birthYear), genPhone(),
            now, now
        );
        studentNos.push({ studentNo, name });

        // 成绩
        const subjectScores = {};
        for (const s of subjects) {
            if (s.key === 'chinese' || s.key === 'math' || s.key === 'english') {
                subjectScores[s.key] = genScore(s.maxScore, lvl);
            } else if (major === '理科' && ['physics', 'chemistry', 'biology'].includes(s.key)) {
                subjectScores[s.key] = genScore(s.maxScore, lvl);
            } else if (major === '文科' && ['politics', 'history', 'geography'].includes(s.key)) {
                subjectScores[s.key] = genScore(s.maxScore, lvl);
            }
        }
        const stats = computeScoreStats(subjectScores, subjects, levels);
        insertScore.run(
            studentNo, '2024 春季期中考试', '2024-04-15',
            JSON.stringify(subjectScores),
            stats.total, stats.avg, stats.rate, stats.level,
            now, now
        );
    }

    // 教师账号
    const tHash = bcrypt.hashSync('teacher123', 10);
    insertUser.run('teacher', tHash, '王老师', 'teacher', null);

    // 部分学生账号（前 10 名）
    for (let i = 0; i < 10; i++) {
        const sn = studentNos[i];
        const username = 'stu' + sn.studentNo;
        const sHash = bcrypt.hashSync('student123', 10);
        insertUser.run(username, sHash, sn.name, 'student', sn.studentNo);
    }
});

tx();

console.log('✅ 示例数据注入完成');
console.log('');
console.log('🔐 测试账号:');
console.log('   管理员: admin / admin123');
console.log('   教师:   teacher / teacher123');
console.log('   学生:   stu20240001 / student123 (其余 stu20240002 ~ stu20240010)');
console.log('');
console.log(`📊 数据统计:`);
console.log(`   学生:  56 名`);
console.log(`   成绩:  56 条`);
console.log(`   班级:  ${classes.length} 个`);
