/**
 * 通用工具
 */
const crypto = require('crypto');

function ok(data = null, extra = {}) {
    return { code: 0, message: 'ok', data, ...extra };
}

function fail(message, code = 1, status = 400) {
    const err = new Error(message);
    err.code = code;
    err.status = status;
    return err;
}

function md5(str) {
    return crypto.createHash('md5').update(String(str)).digest('hex');
}

function uuid() {
    return crypto.randomBytes(8).toString('hex') + Date.now().toString(36);
}

// 身份证 18 位校验
function validateIdCard(id) {
    if (!id) return true;
    id = String(id).toUpperCase();
    if (!/^\d{17}[\dX]$/.test(id)) return false;
    const factors = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
    const checkChars = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];
    let sum = 0;
    for (let i = 0; i < 17; i++) sum += parseInt(id[i]) * factors[i];
    return checkChars[sum % 11] === id[17];
}

function safeJson(str, fallback = null) {
    try { return JSON.parse(str); } catch (e) { return fallback; }
}

// 计算成绩派生数据
function computeScoreStats(subjectScores, configSubjects, configLevels) {
    let total = 0, maxTotal = 0, count = 0;
    for (const s of configSubjects) {
        const v = subjectScores[s.key];
        if (v == null || v === '') continue;
        const n = Number(v);
        if (Number.isNaN(n)) continue;
        total += n;
        maxTotal += s.maxScore;
        count++;
    }
    const avg = count > 0 ? Math.round(total / count * 10) / 10 : 0;
    const rate = maxTotal > 0 ? Math.round(total / maxTotal * 1000) / 10 : 0;
    let level = null;
    if (count > 0) {
        for (const lv of configLevels) {
            if (rate >= lv.min && rate <= lv.max) { level = lv.name; break; }
        }
        if (!level) {
            const sorted = [...configLevels].sort((a, b) => (a.min || 0) - (b.min || 0));
            level = sorted[0]?.name || null;
        }
    }
    return {
        total: Math.round(total * 10) / 10,
        avg, rate,
        level
    };
}

module.exports = { ok, fail, md5, uuid, validateIdCard, safeJson, computeScoreStats };
