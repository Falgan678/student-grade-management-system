/**
 * 学生成绩管理系统 - 全栈版前端核心
 * 数据全部通过 API 获取
 */
(function () {
    'use strict';

    const THEME_KEY = 'sms_theme';

    // 全局状态
    const state = {
        user: null,
        config: { subjects: [], levels: [] },
        // 成绩 Tab
        scores: [], scoresTotal: 0,
        currentPage: 1, pageSize: 10,
        search: '', filterClass: '', filterLevel: '',
        sortBy: 'total_score', sortDir: 'desc',
        editingScore: null,
        // 学籍 Tab
        students: [],
        stuSearch: '', stuFilterClass: '',
        editingStudent: null,
        currentAttachments: [],     // 附件草稿（编辑中）
        // 班级列表（缓存）
        allClasses: [],
        // 用于 Picker 的全部学生缓存
        pickerStudents: [],
        deleteTarget: null,
    };

    /* ============ 工具 ============ */
    const $ = (id) => document.getElementById(id);
    function escapeHtml(str) {
        if (str == null) return '';
        return String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    }
    function debounce(fn, delay = 300) {
        let timer;
        return function (...args) { clearTimeout(timer); timer = setTimeout(() => fn.apply(this, args), delay); };
    }
    function getInitial(name) { return name ? name.charAt(0).toUpperCase() : '?'; }
    function round1(n) { return Math.round(n * 10) / 10; }
    function formatTime(ts) {
        if (!ts) return '-';
        const d = new Date(Number(ts));
        const pad = (n) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
    function formatSize(bytes) {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / 1024 / 1024).toFixed(1) + ' MB';
    }

    function getFileType(file) {
        const t = file.type || file.mimeType || '';
        const name = (file.name || file.fileName || '').toLowerCase();
        if (t.startsWith('image/')) return { kind: 'image', icon: 'IMG' };
        if (t.startsWith('video/')) return { kind: 'video', icon: 'VID' };
        if (t.startsWith('audio/')) return { kind: 'audio', icon: 'AUD' };
        if (t === 'application/pdf' || name.endsWith('.pdf')) return { kind: 'pdf', icon: 'PDF' };
        if (/\.(doc|docx)$/i.test(name)) return { kind: 'doc', icon: 'DOC' };
        if (/\.(xls|xlsx)$/i.test(name)) return { kind: 'doc', icon: 'XLS' };
        if (/\.(ppt|pptx)$/i.test(name)) return { kind: 'doc', icon: 'PPT' };
        if (/\.(txt|md|json|xml|csv)$/i.test(name) || t.startsWith('text/')) return { kind: 'doc', icon: 'TXT' };
        return { kind: 'other', icon: 'FILE' };
    }

    /* ============ Toast ============ */
    const ICONS = {
        success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
        error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
        warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>',
        info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
    };
    function toast(message, type = 'info', duration = 2500) {
        const el = document.createElement('div');
        el.className = `toast toast-${type}`;
        el.innerHTML = `<div class="toast-icon">${ICONS[type] || ICONS.info}</div><div class="toast-content">${escapeHtml(message)}</div>`;
        $('toastContainer').appendChild(el);
        setTimeout(() => { el.classList.add('fade-out'); setTimeout(() => el.remove(), 300); }, duration);
    }

    function setBtnLoading(btn, loading) {
        btn.disabled = loading;
        const t = btn.querySelector('.btn-text');
        const l = btn.querySelector('.btn-loading');
        if (t) t.style.display = loading ? 'none' : 'inline';
        if (l) l.style.display = loading ? 'inline-flex' : 'none';
    }

    function showLoading(show = true) { $('globalLoading').classList.toggle('show', show); }

    /* ============ 弹窗 ============ */
    function openModal(modal) { modal.classList.add('active'); document.body.style.overflow = 'hidden'; }
    function closeModal(modal) { modal.classList.remove('active'); document.body.style.overflow = ''; }
    function closeAllModals() {
        document.querySelectorAll('.modal').forEach(m => m.classList.remove('active'));
        document.body.style.overflow = '';
    }

    function clearFormErrors(form) {
        form.querySelectorAll('.error-tip').forEach(el => el.textContent = '');
        form.querySelectorAll('input.error, select.error').forEach(el => el.classList.remove('error'));
    }
    function showFormError(form, field, msg) {
        const tip = form.querySelector(`[data-error="${field}"]`);
        const input = form.querySelector(`[name="${field}"]`);
        if (tip) tip.textContent = msg;
        if (input) input.classList.add('error');
    }

    /* ============ 主题 ============ */
    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem(THEME_KEY, theme);
    }
    function toggleTheme() {
        const cur = document.documentElement.getAttribute('data-theme') || 'light';
        applyTheme(cur === 'light' ? 'dark' : 'light');
    }

    /* ============ 角色相关 ============ */
    function applyRoleVisibility(role) {
        document.body.classList.remove('role-hide-student', 'role-hide-teacher');
        if (role === 'student') document.body.classList.add('role-hide-student');
        else if (role === 'teacher') document.body.classList.add('role-hide-teacher');
    }

    function getLevelByRate(rate, hasData = true) {
        if (!hasData) return null;
        const levels = state.config.levels || [];
        for (const lv of levels) {
            const min = Number(lv.min) || 0;
            const max = lv.max != null ? Number(lv.max) : 100;
            if (rate >= min && rate <= max) return lv;
        }
        return levels[levels.length - 1] || null;
    }

    function computeScoreStatsFromForm(formData) {
        const subjects = state.config.subjects || [];
        let total = 0, maxTotal = 0, count = 0;
        const subjectScores = {};
        for (const s of subjects) {
            const v = formData[s.key];
            if (v == null || v === '') continue;
            const n = Number(v);
            if (Number.isNaN(n)) continue;
            subjectScores[s.key] = n;
            total += n;
            maxTotal += s.maxScore;
            count++;
        }
        const avg = count > 0 ? round1(total / count) : 0;
        const rate = maxTotal > 0 ? round1(total / maxTotal * 100) : 0;
        const level = getLevelByRate(rate, count > 0);
        return { subjectScores, total: round1(total), avg, rate, count, level };
    }

    /* ============ Tab 切换 ============ */
    async function switchTab(name) {
        document.querySelectorAll('.nav-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === name));
        document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === 'tab-' + name));
        // 各 Tab 加载
        if (name === 'dashboard' && window.Dashboard) Dashboard.load();
        if (name === 'scores') await loadScoresPage();
        if (name === 'students') await loadStudentsPage();
        if (name === 'users' && window.UsersPage) UsersPage.load();
        if (name === 'logs' && window.LogsPage) LogsPage.load();
        if (name === 'settings') renderConfigEditors();
    }

    /* ============ 配置加载 ============ */
    async function loadConfig() {
        try {
            state.config = await API.get('/configs');
        } catch (e) { toast('配置加载失败: ' + e.message, 'error'); }
    }

    async function saveConfig() {
        const subjects = [];
        $('subjectsList').querySelectorAll('.subject-item').forEach(item => {
            const name = item.querySelector('.subj-name').value.trim();
            const maxScore = Number(item.querySelector('.subj-max').value) || 100;
            const idx = Number(item.dataset.idx);
            const old = state.config.subjects[idx];
            if (!name) return;
            subjects.push({ key: old ? old.key : ('subj_' + Date.now() + Math.random().toString(36).slice(2,5)), name, maxScore });
        });
        const levels = [];
        $('levelsList').querySelectorAll('.level-item').forEach(item => {
            const name = item.querySelector('.lv-name').value.trim();
            const min = Number(item.querySelector('.lv-min').value);
            const max = Number(item.querySelector('.lv-max').value);
            const color = item.querySelector('.lv-color').value;
            if (!name || Number.isNaN(min) || Number.isNaN(max)) return;
            levels.push({ name, min: Math.min(min, max), max: Math.max(min, max), color });
        });
        if (!subjects.length || !levels.length) { toast('至少需要一门学科和一个等级', 'warning'); return; }
        try {
            showLoading(true);
            state.config = await API.put('/configs', { subjects, levels });
            toast('配置已保存', 'success');
            renderScoreInputs();
        } catch (e) { toast('保存失败: ' + e.message, 'error'); }
        finally { showLoading(false); }
    }

    function renderConfigEditors() {
        $('subjectsList').innerHTML = state.config.subjects.map((s, idx) => `
            <div class="subject-item" data-idx="${idx}">
                <input type="text" class="subj-name" value="${escapeHtml(s.name)}" placeholder="学科名称" />
                <input type="number" class="subj-max" value="${s.maxScore}" min="1" max="1000" placeholder="满分" />
                <button type="button" class="btn-remove" data-action="remove-subj" title="删除"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6"/></svg></button>
            </div>
        `).join('');

        const sorted = [...state.config.levels].sort((a, b) => (b.min || 0) - (a.min || 0));
        $('levelsList').innerHTML = sorted.map(lv => {
            const realIdx = state.config.levels.indexOf(lv);
            return `<div class="level-item" data-idx="${realIdx}">
                <input type="text" class="lv-name" value="${escapeHtml(lv.name)}" placeholder="等级名称" />
                <input type="number" class="lv-min" value="${lv.min}" min="0" max="100" step="0.1" placeholder="最低分" />
                <input type="number" class="lv-max" value="${lv.max != null ? lv.max : 100}" min="0" max="100" step="0.1" placeholder="最高分" />
                <input type="color" class="lv-color level-color-input" value="${escapeHtml(lv.color)}" />
                <button type="button" class="btn-remove" data-action="remove-level"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6"/></svg></button>
            </div>`;
        }).join('');
    }

    /* ============ 班级列表 ============ */
    async function loadClasses() {
        try {
            state.allClasses = await API.get('/students/classes');
            const opts = '<option value="">全部班级</option>' +
                state.allClasses.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
            $('filterClass').innerHTML = opts;
            $('filterClass').value = state.filterClass;
            $('stuFilterClass').innerHTML = opts;
            $('stuFilterClass').value = state.stuFilterClass;
        } catch (e) { /* 静默 */ }
    }

    function renderLevelFilter() {
        const levels = [...state.config.levels].sort((a, b) => (b.min || 0) - (a.min || 0));
        $('filterLevel').innerHTML = '<option value="">全部等级</option>' +
            levels.map(lv => `<option value="${escapeHtml(lv.name)}">${escapeHtml(lv.name)}（${lv.min}-${lv.max}%）</option>`).join('');
        $('filterLevel').value = state.filterLevel;
    }

    function renderSortByOptions() {
        const opts = [
            '<option value="total_score">按总分排序</option>',
            '<option value="avg_score">按平均分排序</option>',
            '<option value="score_rate">按得分率排序</option>',
            ...state.config.subjects.map(s => `<option value="${s.key}">按${escapeHtml(s.name)}排序</option>`)
        ];
        $('sortBy').innerHTML = opts.join('');
        $('sortBy').value = state.sortBy;
        $('sortDir').classList.toggle('sort-asc', state.sortDir === 'asc');
        $('sortDirText').textContent = state.sortDir === 'asc' ? '升序' : '降序';
    }

    function renderScoreInputs() {
        $('subjectInputsArea').innerHTML = state.config.subjects.map(s => `
            <div class="form-group">
                <label>${escapeHtml(s.name)} <span class="subject-max-tip">（满分${s.maxScore}）</span></label>
                <input type="number" name="${escapeHtml(s.key)}" min="0" max="${s.maxScore}" step="0.5" placeholder="0-${s.maxScore}" />
            </div>
        `).join('');
    }

    /* ============ 成绩列表加载与渲染 ============ */
    async function loadScoresPage() {
        try {
            const params = {
                keyword: state.search, className: state.filterClass, levelName: state.filterLevel,
                sortBy: state.sortBy, sortDir: state.sortDir,
                page: state.currentPage, pageSize: state.pageSize
            };
            const data = await API.get('/scores', params);
            state.scores = data.rows;
            state.scoresTotal = data.total;
            renderScoresTable();
        } catch (e) { toast('加载失败: ' + e.message, 'error'); }
    }

    function renderScoresTable() {
        const subjects = state.config.subjects;
        const sortIcon = '<svg class="sort-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 15 12 9 18 15"/></svg>';
        const buildTh = (key, label) => {
            const sorted = state.sortBy === key;
            const cls = ['sortable'];
            if (sorted) { cls.push('sorted'); cls.push(state.sortDir === 'asc' ? 'sorted-asc' : 'sorted-desc'); }
            return `<th class="${cls.join(' ')}" data-sort="${key}">${label}${sortIcon}</th>`;
        };
        const isStaff = state.user && state.user.role !== 'student';
        const headers = [
            '<th>学号</th>', '<th>姓名</th>', '<th>班级</th>',
            ...subjects.map(s => buildTh(s.key, escapeHtml(s.name) + `<br><span style="font-weight:normal;font-size:11px;color:var(--text-tertiary)">满分${s.maxScore}</span>`)),
            buildTh('total_score', '总分'),
            buildTh('avg_score', '平均分'),
            buildTh('score_rate', '得分率'),
            '<th>等级</th>',
        ];
        if (isStaff) headers.push('<th class="th-actions">操作</th>');
        $('scoresThead').innerHTML = `<tr>${headers.join('')}</tr>`;

        const tbody = $('scoresTbody');
        if (state.scoresTotal === 0) {
            tbody.innerHTML = '';
            $('stateEmpty').style.display = 'block';
            $('pagination').style.display = 'none';
        } else {
            $('stateEmpty').style.display = 'none';
            $('pagination').style.display = 'flex';
            tbody.innerHTML = state.scores.map(r => {
                const subjectCells = subjects.map(s => {
                    const v = r.subjectScores[s.key];
                    if (v == null) return '<td><span class="score-empty">—</span></td>';
                    const n = Number(v);
                    const cls = (n / s.maxScore) * 100 < 60 ? 'score-fail' : 'score-pass';
                    return `<td><span class="score-cell ${cls}">${n}</span></td>`;
                }).join('');
                const avaCls = r.gender === '男' ? 'avatar-male' : 'avatar-female';
                const lvObj = state.config.levels.find(l => l.name === r.level);
                const lvHtml = lvObj
                    ? `<span class="level-badge" style="background:${escapeHtml(lvObj.color)}">${escapeHtml(r.level)}</span>`
                    : '<span class="score-empty">—</span>';
                const actions = isStaff ? `<td class="actions-cell"><span class="action-btns">
                    <button class="action-btn action-btn-edit" data-action="edit-score" data-id="${r.id}" title="编辑"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
                    <button class="action-btn action-btn-delete" data-action="del-score" data-id="${r.id}" title="删除"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6"/></svg></button>
                </span></td>` : '';
                return `<tr data-id="${r.id}">
                    <td><span class="student-no">${escapeHtml(r.studentNo)}</span></td>
                    <td><span class="student-name"><span class="avatar ${avaCls}">${escapeHtml(getInitial(r.studentName))}</span>${escapeHtml(r.studentName)}</span></td>
                    <td><span class="tag tag-class">${escapeHtml(r.className)}</span></td>
                    ${subjectCells}
                    <td><span class="score-cell score-total">${r.total}</span></td>
                    <td><span class="score-cell">${r.avg}</span></td>
                    <td><span class="score-cell">${r.rate}%</span></td>
                    <td>${lvHtml}</td>
                    ${actions}
                </tr>`;
            }).join('');
        }
        renderPagination();
    }

    function renderPagination() {
        const total = state.scoresTotal;
        const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
        $('totalCount').textContent = total;
        $('currentPage').textContent = state.currentPage;
        $('totalPages').textContent = totalPages;
        $('firstPage').disabled = state.currentPage === 1;
        $('prevPage').disabled = state.currentPage === 1;
        $('nextPage').disabled = state.currentPage === totalPages;
        $('lastPage').disabled = state.currentPage === totalPages;

        const pages = [], cur = state.currentPage, w = 1;
        if (totalPages <= 7) { for (let i = 1; i <= totalPages; i++) pages.push(i); }
        else {
            pages.push(1);
            if (cur - w > 2) pages.push('...');
            for (let i = Math.max(2, cur - w); i <= Math.min(totalPages - 1, cur + w); i++) pages.push(i);
            if (cur + w < totalPages - 1) pages.push('...');
            pages.push(totalPages);
        }
        $('pageNumbers').innerHTML = pages.map(p => p === '...'
            ? '<span class="page-ellipsis">...</span>'
            : `<button class="page-number ${p === cur ? 'active' : ''}" data-page="${p}">${p}</button>`
        ).join('');
    }

    /* ============ 学籍列表 ============ */
    async function loadStudentsPage() {
        try {
            const params = {
                keyword: state.stuSearch, className: state.stuFilterClass,
                page: 1, pageSize: 200,
            };
            const data = await API.get('/students', params);
            state.students = data.rows;
            renderStudentsTable();
        } catch (e) { toast('加载失败: ' + e.message, 'error'); }
    }

    function renderStudentsTable() {
        const tbody = $('studentsTbody');
        if (!state.students.length) {
            tbody.innerHTML = '';
            $('stuStateEmpty').style.display = 'block';
            return;
        }
        $('stuStateEmpty').style.display = 'none';
        tbody.innerHTML = state.students.map(s => {
            const tagCls = s.gender === '男' ? 'tag-male' : 'tag-female';
            const avaCls = s.gender === '男' ? 'avatar-male' : 'avatar-female';
            const idCardMasked = s.id_card ? (s.id_card.slice(0, 6) + '********' + s.id_card.slice(14)) : '-';
            const attCount = s.attachment_count || 0;
            const attHtml = attCount > 0
                ? `<span class="attachment-count" data-action="view-attachments" data-no="${escapeHtml(s.student_no)}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
                    ${attCount} 个附件
                  </span>`
                : '<span class="attachment-empty">无附件</span>';
            return `<tr data-no="${escapeHtml(s.student_no)}">
                <td><span class="student-no">${escapeHtml(s.student_no)}</span></td>
                <td><span class="student-name"><span class="avatar ${avaCls}">${escapeHtml(getInitial(s.name))}</span>${escapeHtml(s.name)}</span></td>
                <td><span class="tag ${tagCls}">${escapeHtml(s.gender)}</span></td>
                <td>${escapeHtml(s.age || '-')}</td>
                <td><span class="tag tag-class">${escapeHtml(s.class_name)}</span></td>
                <td>${escapeHtml(s.major || '-')}</td>
                <td><span class="id-card">${escapeHtml(idCardMasked)}</span></td>
                <td>${escapeHtml(s.phone || '-')}</td>
                <td>${attHtml}</td>
                <td class="actions-cell"><span class="action-btns">
                    <button class="action-btn action-btn-edit" data-action="edit-stu" data-no="${escapeHtml(s.student_no)}" title="编辑"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
                    <button class="action-btn action-btn-delete" data-action="del-stu" data-no="${escapeHtml(s.student_no)}" title="删除"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6"/></svg></button>
                </span></td>
            </tr>`;
        }).join('');
    }

    /* 暴露给后续模块 */
    window.__SMS__ = {
        $, state, escapeHtml, debounce, getInitial, round1, formatTime, formatSize,
        getFileType, toast, setBtnLoading, showLoading,
        openModal, closeModal, closeAllModals,
        clearFormErrors, showFormError,
        applyTheme, toggleTheme, applyRoleVisibility,
        getLevelByRate, computeScoreStatsFromForm,
        switchTab, loadConfig, saveConfig,
        renderLevelFilter, renderSortByOptions, renderScoreInputs, renderConfigEditors,
        loadClasses, loadScoresPage, renderScoresTable,
        loadStudentsPage, renderStudentsTable,
    };
})();
