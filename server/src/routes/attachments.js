/**
 * 附件上传 / 下载 / 删除
 */
const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const db = require('../db');
const { ok, fail, uuid } = require('../utils/helpers');
const { authRequired, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.resolve(__dirname, '../../data/uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MAX_FILE_SIZE = Number(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024;

// Multer 存储：按学生分目录
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const studentNo = req.params.studentNo;
        const dir = path.join(UPLOAD_DIR, studentNo);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: function (req, file, cb) {
        const id = uuid();
        // 保留原扩展名
        const ext = path.extname(file.originalname);
        cb(null, id + ext);
    }
});
const upload = multer({ storage, limits: { fileSize: MAX_FILE_SIZE } });

// 解决中文文件名乱码
function fixName(name) {
    try { return Buffer.from(name, 'latin1').toString('utf8'); }
    catch (e) { return name; }
}

// 上传
router.post('/:studentNo', requireRole('admin', 'teacher'), upload.single('file'), (req, res, next) => {
    try {
        const studentNo = req.params.studentNo;
        const stu = db.prepare('SELECT id FROM students WHERE student_no = ?').get(studentNo);
        if (!stu) throw fail('学生不存在', 1, 404);
        if (!req.file) throw fail('未收到文件', 1, 400);

        const id = path.parse(req.file.filename).name; // 上面 uuid 部分
        const fileName = fixName(req.file.originalname);
        const relPath = path.join(studentNo, req.file.filename);

        db.prepare(`
            INSERT INTO attachments (id, student_no, file_name, file_path, file_size, mime_type, uploaded_by, uploaded_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(id, studentNo, fileName, relPath, req.file.size, req.file.mimetype, req.user.id, Date.now());

        req.logOperation({ action: 'upload_attachment', targetType: 'attachment', targetId: id, detail: { studentNo, fileName, size: req.file.size } });
        res.json(ok({ id, fileName, size: req.file.size, mimeType: req.file.mimetype, uploadedAt: Date.now() }));
    } catch (e) { next(e); }
});

// 列表
router.get('/:studentNo', (req, res, next) => {
    try {
        const studentNo = req.params.studentNo;
        if (req.user.role === 'student' && req.user.studentNo !== studentNo) {
            throw fail('您只能查看自己的附件', 1, 403);
        }
        const rows = db.prepare(`
            SELECT id, file_name as fileName, file_size as fileSize, mime_type as mimeType, uploaded_at as uploadedAt
            FROM attachments WHERE student_no = ? ORDER BY uploaded_at DESC
        `).all(studentNo);
        res.json(ok(rows));
    } catch (e) { next(e); }
});

// 下载 / 预览
router.get('/file/:id', (req, res, next) => {
    try {
        const att = db.prepare('SELECT * FROM attachments WHERE id = ?').get(req.params.id);
        if (!att) throw fail('附件不存在', 1, 404);
        if (req.user.role === 'student' && req.user.studentNo !== att.student_no) {
            throw fail('您只能查看自己的附件', 1, 403);
        }
        const absPath = path.join(UPLOAD_DIR, att.file_path);
        if (!fs.existsSync(absPath)) throw fail('文件已丢失', 1, 404);

        const inline = req.query.inline === '1';
        const dispo = inline ? 'inline' : 'attachment';
        res.setHeader('Content-Type', att.mime_type || 'application/octet-stream');
        res.setHeader('Content-Disposition', `${dispo}; filename*=UTF-8''${encodeURIComponent(att.file_name)}`);
        fs.createReadStream(absPath).pipe(res);
    } catch (e) { next(e); }
});

// 删除
router.delete('/:id', requireRole('admin', 'teacher'), (req, res, next) => {
    try {
        const att = db.prepare('SELECT * FROM attachments WHERE id = ?').get(req.params.id);
        if (!att) throw fail('附件不存在', 1, 404);
        const absPath = path.join(UPLOAD_DIR, att.file_path);
        try { if (fs.existsSync(absPath)) fs.unlinkSync(absPath); } catch (e) {}
        db.prepare('DELETE FROM attachments WHERE id = ?').run(att.id);
        req.logOperation({ action: 'delete_attachment', targetType: 'attachment', targetId: att.id, detail: { fileName: att.file_name } });
        res.json(ok());
    } catch (e) { next(e); }
});

module.exports = router;
