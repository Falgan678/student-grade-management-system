/**
 * 学生成绩管理系统 - 业务模块（API 版）
 */
(function () {
    'use strict';

    const SMS = window.__SMS__;
    const {
        $, state, escapeHtml, debounce, getInitial, round1, formatTime, formatSize, getFileType,
        toast, setBtnLoading, showLoading,
        openModal, closeModal, closeAllModals,
        clearFormErrors, showFormError,
        toggleTheme, applyRoleVisibility, applyTheme,
        computeScoreStatsFromForm,
        switchTab, loadConfig,
        renderLevelFilter, renderSortByOptions, renderScoreInputs,
        loadClasses, loadScoresPage, renderScoresTable,
        loadStudentsPage,
    } = SMS;

    /* ============ 学籍 CRUD ============ */
    async function openAddStudentModal() {
        state.editingStudent = null;
        state.currentAttachments = [];
        clearFormErrors($('studentForm'));
        $('studentForm').reset();
        $('studentId').value = '';
        $('studentModalTitle').textContent = '新增学籍';
        $('studentForm').querySelector('input[name="gender"][value="男"]').checked = true;
        // 新增时不允许上传附件（需要先有学号）
        $('uploadArea').style.display = 'none';
        renderAttachmentsList([]);
        openModal($('studentModal'));
    }

    async function openEditStudentModal(studentNo) {
        try {
            showLoading(true);
            const stu = await API.get('/students/' + encodeURIComponent(studentNo));
            state.editingStudent = stu;
            state.currentAttachments = stu.attachments || [];
            clearFormErrors($('studentForm'));
            $('studentModalTitle').textContent = '编辑学籍';
            const form = $('studentForm');
            form.studentNo.value = stu.student_no;
            form.name.value = stu.name;
            form.age.value = stu.age || '';
            form.className.value = stu.class_name;
            form.major.value = stu.major || '';
            form.enrollYear.value = stu.enroll_year || '';
            form.hometown.value = stu.hometown || '';
            form.address.value = stu.address || '';
            form.idCard.value = stu.id_card || '';
            form.phone.value = stu.phone || '';
            const radio = form.querySelector(`input[name="gender"][value="${stu.gender}"]`);
            if (radio) radio.checked = true;
            $('uploadArea').style.display = 'block';
            renderAttachmentsList(state.currentAttachments);
            openModal($('studentModal'));
        } catch (e) { toast('加载失败: ' + e.message, 'error'); }
        finally { showLoading(false); }
    }

    async function handleStudentSubmit() {
        const form = $('studentForm');
        const fd = new FormData(form);
        const data = {
            studentNo: (fd.get('studentNo') || '').trim(),
            name: (fd.get('name') || '').trim(),
            gender: fd.get('gender') || '男',
            age: fd.get('age') ? Number(fd.get('age')) : null,
            className: (fd.get('className') || '').trim(),
            major: (fd.get('major') || '').trim() || null,
            enrollYear: fd.get('enrollYear') ? Number(fd.get('enrollYear')) : null,
            hometown: (fd.get('hometown') || '').trim() || null,
            address: (fd.get('address') || '').trim() || null,
            idCard: (fd.get('idCard') || '').trim().toUpperCase() || null,
            phone: (fd.get('phone') || '').trim() || null,
        };
        const btn = $('btnStudentSubmit');
        clearFormErrors(form);
        setBtnLoading(btn, true);
        try {
            if (state.editingStudent) {
                data.version = state.editingStudent.version;
                await API.put('/students/' + encodeURIComponent(state.editingStudent.student_no), data);
                toast('更新成功', 'success');
            } else {
                await API.post('/students', data);
                toast('新增成功', 'success');
            }
            closeModal($('studentModal'));
            await loadClasses();
            await loadStudentsPage();
        } catch (e) {
            toast(e.message || '保存失败', 'error');
        } finally { setBtnLoading(btn, false); }
    }

    async function handleDeleteStudent(studentNo) {
        try {
            await API.del('/students/' + encodeURIComponent(studentNo));
            toast('已删除', 'success');
            await loadClasses();
            await loadStudentsPage();
            await loadScoresPage();
        } catch (e) { toast(e.message, 'error'); }
    }

    /* ============ 附件 ============ */
    function renderAttachmentsList(list) {
        const el = $('attachmentsList');
        if (!list.length) { el.innerHTML = '<p style="color:var(--text-tertiary);font-size:13px;padding:8px 0">暂无附件</p>'; return; }
        el.innerHTML = list.map(a => {
            const ft = getFileType({ name: a.fileName || a.file_name, mimeType: a.mimeType || a.mime_type });
            const name = a.fileName || a.file_name;
            const size = a.fileSize || a.file_size || a.size;
            const time = formatTime(a.uploadedAt || a.uploaded_at);
            return `<div class="attachment-item" data-att-id="${escapeHtml(a.id)}">
                <div class="attachment-icon att-icon-${ft.kind}">${ft.icon}</div>
                <div class="attachment-info">
                    <div class="attachment-name">${escapeHtml(name)}</div>
                    <div class="attachment-meta">${formatSize(size)} · ${escapeHtml(time)}</div>
                </div>
                <div class="attachment-actions">
                    <button type="button" class="action-btn action-btn-view" data-att-action="preview" data-id="${escapeHtml(a.id)}" title="预览"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg></button>
                    <button type="button" class="action-btn action-btn-view" data-att-action="download" data-id="${escapeHtml(a.id)}" title="下载"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></button>
                    <button type="button" class="action-btn action-btn-delete" data-att-action="remove" data-id="${escapeHtml(a.id)}" title="删除"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6"/></svg></button>
                </div>
            </div>`;
        }).join('');
    }

    async function handleFileUpload(files) {
        if (!state.editingStudent) { toast('请先保存学籍后再上传附件', 'warning'); return; }
        const studentNo = state.editingStudent.student_no;
        for (const file of files) {
            if (file.size > 10 * 1024 * 1024) { toast(`「${file.name}」超过 10MB`, 'error'); continue; }
            const fd = new FormData();
            fd.append('file', file);
            try {
                const result = await API.upload('/attachments/' + encodeURIComponent(studentNo), fd);
                state.currentAttachments.push(result);
                toast(`「${file.name}」上传成功`, 'success', 1500);
            } catch (e) { toast(`上传「${file.name}」失败: ${e.message}`, 'error'); }
        }
        renderAttachmentsList(state.currentAttachments);
    }

    async function previewAttachment(id) {
        const url = API.base + '/attachments/file/' + encodeURIComponent(id) + '?inline=1';
        // 直接用带 token 的 fetch，结果作为 blob 显示
        try {
            showLoading(true);
            const res = await fetch(url, { headers: { Authorization: 'Bearer ' + API.getToken() } });
            if (!res.ok) throw new Error('下载失败');
            const blob = await res.blob();
            const blobUrl = URL.createObjectURL(blob);
            const att = state.currentAttachments.find(a => a.id === id);
            const name = att ? (att.fileName || att.file_name) : 'file';
            const mime = blob.type || (att && (att.mimeType || att.mime_type)) || '';
            $('previewModalTitle').textContent = name;
            const body = $('previewModalBody');
            if (mime.startsWith('image/')) {
                body.innerHTML = `<div class="preview-content"><img src="${blobUrl}" /></div>`;
            } else if (mime.startsWith('video/')) {
                body.innerHTML = `<div class="preview-content"><video src="${blobUrl}" controls autoplay></video></div>`;
            } else if (mime.startsWith('audio/')) {
                body.innerHTML = `<div class="preview-content"><audio src="${blobUrl}" controls autoplay style="width:100%"></audio></div>`;
            } else if (mime === 'application/pdf') {
                body.innerHTML = `<div class="preview-content"><iframe src="${blobUrl}" style="width:100%;height:70vh;border:1px solid var(--border)"></iframe></div>`;
            } else {
                body.innerHTML = `<div class="preview-fallback" style="padding:40px"><p>${escapeHtml(name)}</p><p style="margin:12px 0;color:var(--text-tertiary)">该格式无法在线预览</p><a href="${blobUrl}" download="${escapeHtml(name)}" class="btn btn-primary" style="display:inline-flex">下载文件</a></div>`;
            }
            openModal($('previewModal'));
        } catch (e) { toast(e.message, 'error'); }
        finally { showLoading(false); }
    }

    async function downloadAttachment(id) {
        try {
            const url = API.base + '/attachments/file/' + encodeURIComponent(id);
            const res = await fetch(url, { headers: { Authorization: 'Bearer ' + API.getToken() } });
            if (!res.ok) throw new Error('下载失败');
            const blob = await res.blob();
            const att = state.currentAttachments.find(a => a.id === id);
            const name = att ? (att.fileName || att.file_name) : 'file';
            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = blobUrl; a.download = name;
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
        } catch (e) { toast(e.message, 'error'); }
    }

    async function removeAttachment(id) {
        try {
            await API.del('/attachments/' + encodeURIComponent(id));
            state.currentAttachments = state.currentAttachments.filter(a => a.id !== id);
            renderAttachmentsList(state.currentAttachments);
            toast('已删除附件', 'success', 1500);
        } catch (e) { toast(e.message, 'error'); }
    }

    async function viewStudentAttachments(studentNo) {
        try {
            showLoading(true);
            const list = await API.get('/attachments/' + encodeURIComponent(studentNo));
            const stu = state.students.find(s => s.student_no === studentNo);
            $('previewModalTitle').textContent = `${stu ? stu.name : studentNo} 的附件（${list.length}）`;
            const body = $('previewModalBody');
            body.style.textAlign = 'left';
            body.innerHTML = `<div class="attachments-list">${list.map(a => {
                const ft = getFileType({ name: a.fileName, mimeType: a.mimeType });
                return `<div class="attachment-item">
                    <div class="attachment-icon att-icon-${ft.kind}">${ft.icon}</div>
                    <div class="attachment-info">
                        <div class="attachment-name">${escapeHtml(a.fileName)}</div>
                        <div class="attachment-meta">${formatSize(a.fileSize)} · ${escapeHtml(formatTime(a.uploadedAt))}</div>
                    </div>
                    <div class="attachment-actions">
                        <button type="button" class="action-btn action-btn-view" data-att-action="preview" data-id="${escapeHtml(a.id)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg></button>
                        <button type="button" class="action-btn action-btn-view" data-att-action="download" data-id="${escapeHtml(a.id)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></button>
                    </div>
                </div>`;
            }).join('')}</div>`;
            // 把临时附件信息存入 currentAttachments，便于预览/下载找到
            state.currentAttachments = list;
            openModal($('previewModal'));
        } catch (e) { toast(e.message, 'error'); }
        finally { showLoading(false); }
    }

    /* ============ 成绩 CRUD ============ */
    async function openAddScoreModal() {
        state.editingScore = null;
        clearFormErrors($('scoreForm'));
        $('scoreForm').reset();
        $('scoreId').value = '';
        $('scoreVersion').value = '';
        $('scoreModalTitle').textContent = '录入成绩';
        $('scoreForm').examDate.value = new Date().toISOString().slice(0, 10);
        StudentPicker.clear();
        await StudentPicker.loadStudents();
        updateScorePreview();
        openModal($('scoreModal'));
    }
    async function openEditScoreModal(id) {
        try {
            showLoading(true);
            const sc = await API.get('/scores/' + id);
            state.editingScore = sc;
            clearFormErrors($('scoreForm'));
            $('scoreModalTitle').textContent = '编辑成绩';
            $('scoreId').value = sc.id;
            $('scoreVersion').value = sc.version;
            const form = $('scoreForm');
            form.examName.value = sc.exam_name || '';
            form.examDate.value = sc.exam_date || '';
            const subjectScores = sc.subject_scores || {};
            state.config.subjects.forEach(s => {
                if (form[s.key]) form[s.key].value = subjectScores[s.key] != null ? subjectScores[s.key] : '';
            });
            await StudentPicker.loadStudents();
            StudentPicker.setValue(sc.student_no);
            updateScorePreview();
            openModal($('scoreModal'));
        } catch (e) { toast(e.message, 'error'); }
        finally { showLoading(false); }
    }

    function getScoreFormData() {
        const form = $('scoreForm');
        const fd = new FormData(form);
        const data = {
            studentNo: fd.get('studentNo') || '',
            examName: (fd.get('examName') || '').trim(),
            examDate: fd.get('examDate') || '',
        };
        state.config.subjects.forEach(s => {
            const v = fd.get(s.key);
            data[s.key] = (v == null || v === '') ? null : Number(v);
        });
        return data;
    }
    function updateScorePreview() {
        const data = getScoreFormData();
        const stats = computeScoreStatsFromForm(data);
        $('previewCount').textContent = stats.count;
        $('previewTotal').textContent = stats.total;
        $('previewRate').textContent = stats.rate + '%';
        const lvEl = $('previewLevel');
        if (stats.level) {
            lvEl.textContent = stats.level.name;
            lvEl.style.color = stats.level.color;
        } else { lvEl.textContent = '-'; lvEl.style.color = ''; }
    }

    async function handleScoreSubmit() {
        const data = getScoreFormData();
        const btn = $('btnScoreSubmit');
        if (!data.studentNo) { showFormError($('scoreForm'), 'studentNo', '请选择学生'); return; }
        if (!data.examName) { showFormError($('scoreForm'), 'examName', '请填写考试名称'); return; }
        setBtnLoading(btn, true);
        try {
            if (state.editingScore) {
                data.version = state.editingScore.version;
                await API.put('/scores/' + state.editingScore.id, data);
                toast('更新成功', 'success');
            } else {
                await API.post('/scores', data);
                toast('录入成功', 'success');
            }
            closeModal($('scoreModal'));
            await loadScoresPage();
            await loadClasses();
        } catch (e) { toast(e.message, 'error'); }
        finally { setBtnLoading(btn, false); }
    }

    async function handleDeleteScore(id) {
        try {
            await API.del('/scores/' + id);
            toast('已删除', 'success');
            await loadScoresPage();
        } catch (e) { toast(e.message, 'error'); }
    }

    /* ============ 学生选择器 ============ */
    const StudentPicker = {
        activeIndex: -1,
        filteredList: [],
        selectedNo: '',

        async loadStudents() {
            // 一次拉取较多学生供 picker 使用
            try {
                const data = await API.get('/students', { page: 1, pageSize: 500 });
                state.pickerStudents = data.rows;
            } catch (e) { state.pickerStudents = []; }
        },

        init() {
            const picker = $('studentPicker');
            const input = $('pickerInput');
            const clearBtn = $('pickerClear');
            const control = $('pickerControl');

            control.addEventListener('click', (e) => {
                if (e.target.closest('.picker-clear')) return;
                input.focus();
                this.open();
            });
            input.addEventListener('focus', () => this.open());
            input.addEventListener('input', () => {
                clearBtn.style.display = input.value ? 'inline-flex' : 'none';
                this.activeIndex = -1;
                this.render();
            });
            input.addEventListener('keydown', (e) => this.handleKeydown(e));
            clearBtn.addEventListener('click', (e) => { e.stopPropagation(); this.clear(); input.focus(); });
            $('pickerList').addEventListener('mousedown', (e) => {
                const item = e.target.closest('.picker-item');
                if (!item) return;
                e.preventDefault();
                this.select(item.dataset.no);
            });
            document.addEventListener('mousedown', (e) => {
                if (!picker.contains(e.target)) this.close();
            });
        },
        setValue(studentNo) {
            this.selectedNo = studentNo || '';
            $('scoreStudentSelect').value = this.selectedNo;
            const stu = state.pickerStudents.find(s => s.student_no === studentNo);
            const input = $('pickerInput');
            if (stu) {
                input.value = `${stu.student_no} - ${stu.name}（${stu.class_name}）`;
                $('pickerClear').style.display = 'inline-flex';
            }
            this.close();
        },
        clear() {
            this.selectedNo = '';
            $('scoreStudentSelect').value = '';
            $('pickerInput').value = '';
            $('pickerClear').style.display = 'none';
            this.activeIndex = -1;
            this.render();
        },
        open() {
            $('studentPicker').classList.add('active');
            this.render();
        },
        close() {
            $('studentPicker').classList.remove('active');
            const input = $('pickerInput');
            if (this.selectedNo) {
                const stu = state.pickerStudents.find(s => s.student_no === this.selectedNo);
                if (stu) input.value = `${stu.student_no} - ${stu.name}（${stu.class_name}）`;
            }
        },
        filter(keyword) {
            const kw = (keyword || '').trim().toLowerCase();
            if (!kw) return state.pickerStudents;
            const tokens = kw.split(/\s+/).filter(Boolean);
            return state.pickerStudents.filter(s => {
                const idTail = (s.id_card || '').slice(-6).toLowerCase();
                const fields = [s.student_no, s.name, s.class_name, s.major || '', idTail, s.phone || ''];
                const combined = fields.map(v => String(v || '').toLowerCase()).join(' ');
                return tokens.every(tk => combined.includes(tk));
            });
        },
        highlight(text, keyword) {
            if (!keyword || !text) return escapeHtml(text);
            const tokens = keyword.split(/\s+/).filter(Boolean);
            let result = escapeHtml(text);
            tokens.forEach(tk => {
                if (!tk) return;
                const safe = tk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                result = result.replace(new RegExp(`(${safe})`, 'gi'), '<span class="picker-highlight">$1</span>');
            });
            return result;
        },
        render() {
            const input = $('pickerInput');
            const display = this.selectedNo
                ? (() => { const s = state.pickerStudents.find(x => x.student_no === this.selectedNo); return s ? `${s.student_no} - ${s.name}（${s.class_name}）` : ''; })()
                : '';
            const keyword = input.value === display ? '' : input.value;
            const list = this.filter(keyword);
            this.filteredList = list;
            $('pickerTotal').textContent = list.length;
            const listEl = $('pickerList');
            if (!list.length) {
                listEl.innerHTML = '<div class="picker-empty">未找到匹配的学生</div>';
                return;
            }
            const hl = (txt) => this.highlight(txt, keyword);
            listEl.innerHTML = list.slice(0, 100).map((s, idx) => {
                const avaCls = s.gender === '男' ? 'avatar-male' : 'avatar-female';
                const idTail = s.id_card ? s.id_card.slice(-6) : '';
                const isSelected = s.student_no === this.selectedNo;
                const isActive = idx === this.activeIndex;
                return `<div class="picker-item ${isSelected ? 'selected' : ''} ${isActive ? 'active' : ''}" data-no="${escapeHtml(s.student_no)}" data-idx="${idx}">
                    <span class="avatar ${avaCls}">${escapeHtml(getInitial(s.name))}</span>
                    <div class="picker-main">
                        <div class="picker-name-row">
                            <span>${hl(s.name)}</span>
                            <span class="picker-id-tag">${hl(s.student_no)}</span>
                        </div>
                        <div class="picker-meta-row">
                            <span class="picker-meta-item">${hl(s.class_name)}</span>
                            ${s.major ? `<span class="meta-sep">·</span><span class="picker-meta-item">${hl(s.major)}</span>` : ''}
                            ${idTail ? `<span class="meta-sep">·</span><span class="picker-meta-item">证号 ****${hl(idTail)}</span>` : ''}
                        </div>
                    </div>
                    <div class="picker-right">
                        <span class="tag ${s.gender === '男' ? 'tag-male' : 'tag-female'}">${escapeHtml(s.gender)}</span>
                        <svg class="picker-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
                    </div>
                </div>`;
            }).join('');
        },
        select(studentNo) { this.setValue(studentNo); },
        handleKeydown(e) {
            const picker = $('studentPicker');
            if (!picker.classList.contains('active')) {
                if (e.key === 'ArrowDown' || e.key === 'Enter') { e.preventDefault(); this.open(); return; }
            }
            const len = this.filteredList.length;
            if (e.key === 'ArrowDown') { e.preventDefault(); if (len) { this.activeIndex = (this.activeIndex + 1) % len; this.render(); } }
            else if (e.key === 'ArrowUp') { e.preventDefault(); if (len) { this.activeIndex = (this.activeIndex - 1 + len) % len; this.render(); } }
            else if (e.key === 'Enter') { e.preventDefault(); if (this.activeIndex >= 0) this.select(this.filteredList[this.activeIndex].student_no); else if (len === 1) this.select(this.filteredList[0].student_no); }
            else if (e.key === 'Escape') { this.close(); }
        }
    };

    /* ============ Excel 导入导出 ============ */
    function buildHeaders() {
        return ['学号', '姓名', '班级', '考试名称', '考试日期'].concat(state.config.subjects.map(s => s.name));
    }
    function downloadTemplate() {
        const headers = buildHeaders();
        const subjects = state.config.subjects;
        const data = [headers];
        const tipRow = ['', '', '', '', '满分→'].concat(subjects.map(s => s.maxScore));
        data.push(tipRow);
        for (let i = 0; i < 2; i++) {
            const row = [`2024000${i+1}`, ['张明','李娜'][i], '示例班级', '导入考试', '2024-04-15'];
            subjects.forEach(s => row.push(Math.round(s.maxScore * (0.7 + Math.random() * 0.25))));
            data.push(row);
        }
        const ws = XLSX.utils.aoa_to_sheet(data);
        ws['!cols'] = headers.map(h => ({ wch: Math.max(10, h.length * 2 + 4) }));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, '成绩导入模板');
        XLSX.writeFile(wb, `成绩导入模板_${new Date().toISOString().slice(0,10)}.xlsx`);
        toast('模板下载完成', 'success');
    }
    async function exportScores() {
        try {
            showLoading(true);
            // 沿用当前页面的筛选 + 排序条件（班级/搜索/等级），仅扩大 pageSize 拉全集
            const data = await API.get('/scores', {
                keyword: state.search || '',
                className: state.filterClass || '',
                levelName: state.filterLevel || '',
                sortBy: state.sortBy || 'total_score',
                sortDir: state.sortDir || 'desc',
                page: 1,
                pageSize: 10000,
            });
            if (!data.rows.length) { toast('当前筛选条件下暂无数据可导出', 'warning'); return; }
            const headers = buildHeaders();
            const subjects = state.config.subjects;
            const rows = [headers];
            data.rows.forEach(r => {
                rows.push([
                    r.studentNo, r.studentName, r.className,
                    r.examName, r.examDate || '',
                    ...subjects.map(s => r.subjectScores[s.key] != null ? r.subjectScores[s.key] : '')
                ]);
            });
            const ws = XLSX.utils.aoa_to_sheet(rows);
            ws['!cols'] = headers.map(h => ({ wch: Math.max(10, h.length * 2 + 4) }));
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, '成绩数据');
            // 文件名带上筛选标识，便于辨认
            const tag = [state.filterClass, state.filterLevel, state.search].filter(Boolean).join('_').replace(/[\\/:*?"<>|]/g, '');
            const dateStr = new Date().toISOString().slice(0, 10);
            const fileName = tag ? `学生成绩_${tag}_${dateStr}.xlsx` : `学生成绩_${dateStr}.xlsx`;
            XLSX.writeFile(wb, fileName);
            const filterDesc = [
                state.filterClass && `班级=${state.filterClass}`,
                state.filterLevel && `等级=${state.filterLevel}`,
                state.search && `关键词=${state.search}`,
            ].filter(Boolean).join('，');
            toast(`已导出 ${data.rows.length} 条${filterDesc ? `（${filterDesc}）` : ''}`, 'success');
        } catch (e) { toast(e.message, 'error'); }
        finally { showLoading(false); }
    }

    let importPending = null;
    function handleFileImport(file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const wb = XLSX.read(e.target.result, { type: 'array' });
                const ws = wb.Sheets[wb.SheetNames[0]];
                const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
                if (rows.length < 2) { toast('Excel 文件无有效数据', 'error'); return; }
                const headers = rows[0].map(h => String(h).trim());
                const required = ['学号', '姓名', '班级'];
                for (const h of required) {
                    if (!headers.includes(h)) { toast(`表头缺少必需列：${h}`, 'error'); return; }
                }
                const headerMap = { '学号': 'studentNo', '姓名': 'name', '班级': 'className', '考试名称': 'examName', '考试日期': 'examDate' };
                state.config.subjects.forEach(s => { headerMap[s.name] = s.key; });

                const dataRows = rows.slice(1).filter(r => {
                    if (r.every(c => c === '' || c == null)) return false;
                    const fifth = String(r[4] || '').trim();
                    if (fifth.includes('满分')) return false;
                    return true;
                });

                const items = dataRows.map((row) => {
                    const obj = {};
                    headers.forEach((h, i) => {
                        const key = headerMap[h];
                        if (key) obj[key] = row[i];
                    });
                    if (obj.examDate && typeof obj.examDate === 'number') {
                        const dt = XLSX.SSF.parse_date_code(obj.examDate);
                        if (dt) obj.examDate = `${dt.y}-${String(dt.m).padStart(2,'0')}-${String(dt.d).padStart(2,'0')}`;
                    }
                    obj.studentNo = String(obj.studentNo || '').trim();
                    obj.name = String(obj.name || '').trim();
                    obj.className = String(obj.className || '').trim();
                    return obj;
                });

                importPending = items;
                showImportPreview(items);
            } catch (e) { toast('解析失败: ' + e.message, 'error'); }
        };
        reader.readAsArrayBuffer(file);
    }
    function showImportPreview(items) {
        $('importSummary').innerHTML = `
            <div><strong>总行数：</strong>${items.length}</div>
            <div style="color:var(--text-tertiary);font-size:12px;margin-left:auto">不存在的学籍将自动创建，所有有效行将提交服务器校验导入</div>
        `;
        const headers = ['行号', '学号', '姓名', '班级', '考试名称', ...state.config.subjects.map(s => s.name)];
        $('importThead').innerHTML = `<tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr>`;
        $('importTbody').innerHTML = items.slice(0, 100).map((d, i) => {
            const subjCells = state.config.subjects.map(s => `<td>${d[s.key] === '' || d[s.key] == null ? '—' : escapeHtml(d[s.key])}</td>`).join('');
            return `<tr>
                <td>${i + 2}</td>
                <td>${escapeHtml(d.studentNo)}</td>
                <td>${escapeHtml(d.name)}</td>
                <td>${escapeHtml(d.className)}</td>
                <td>${escapeHtml(d.examName || '')}</td>
                ${subjCells}
            </tr>`;
        }).join('') + (items.length > 100 ? `<tr><td colspan="${headers.length}" style="text-align:center;color:var(--text-tertiary)">...仅显示前 100 行，确认后将全部导入</td></tr>` : '');
        openModal($('importModal'));
    }
    async function confirmImport() {
        if (!importPending) return;
        const btn = $('btnImportConfirm');
        setBtnLoading(btn, true);
        try {
            const result = await API.post('/scores/batch-import', { items: importPending });
            toast(`导入完成：成功 ${result.successCount} 条，新增学生 ${result.newStudentCount} 名${result.failureCount ? '，失败 ' + result.failureCount + ' 条' : ''}`, result.failureCount ? 'warning' : 'success', 4000);
            if (result.failureCount && result.failures.length) {
                console.warn('[导入失败明细]', result.failures);
            }
            importPending = null;
            closeModal($('importModal'));
            await loadClasses();
            await loadScoresPage();
        } catch (e) { toast(e.message, 'error'); }
        finally { setBtnLoading(btn, false); }
    }

    /* ============ 修改密码 ============ */
    async function handleChangePwd() {
        const form = $('changePwdForm');
        const fd = new FormData(form);
        const data = {
            oldPassword: fd.get('oldPassword'),
            newPassword: fd.get('newPassword'),
        };
        if (data.newPassword.length < 6) { toast('新密码至少 6 位', 'warning'); return; }
        const btn = $('btnChangePwdSubmit');
        setBtnLoading(btn, true);
        try {
            await API.post('/auth/change-password', data);
            toast('密码修改成功，请重新登录', 'success');
            setTimeout(() => { API.clearToken(); location.href = 'login.html'; }, 1500);
        } catch (e) { toast(e.message, 'error'); }
        finally { setBtnLoading(btn, false); }
    }

    /* ============ 事件绑定 ============ */
    function bindEvents() {
        // Tab
        document.querySelectorAll('.nav-tab').forEach(t => {
            t.addEventListener('click', () => switchTab(t.dataset.tab));
        });
        $('themeToggle').addEventListener('click', toggleTheme);

        // 用户菜单
        $('userInfo').addEventListener('click', (e) => {
            e.stopPropagation();
            $('userDropdown').classList.toggle('show');
        });
        document.addEventListener('click', () => $('userDropdown').classList.remove('show'));
        $('btnChangePwd').addEventListener('click', () => {
            $('changePwdForm').reset();
            openModal($('changePwdModal'));
        });
        $('btnChangePwdSubmit').addEventListener('click', handleChangePwd);
        $('btnLogout').addEventListener('click', async () => {
            try { await API.post('/auth/logout'); } catch (e) {}
            API.clearToken();
            location.href = 'login.html';
        });

        // 成绩 Tab
        $('searchInput').addEventListener('input', debounce(e => {
            state.search = e.target.value;
            $('searchClear').style.display = state.search ? 'block' : 'none';
            state.currentPage = 1;
            loadScoresPage();
        }, 300));
        $('searchClear').addEventListener('click', () => {
            $('searchInput').value = ''; state.search = '';
            $('searchClear').style.display = 'none';
            state.currentPage = 1; loadScoresPage();
        });
        $('filterClass').addEventListener('change', e => { state.filterClass = e.target.value; state.currentPage = 1; loadScoresPage(); });
        $('filterLevel').addEventListener('change', e => { state.filterLevel = e.target.value; state.currentPage = 1; loadScoresPage(); });
        $('sortBy').addEventListener('change', e => { state.sortBy = e.target.value; loadScoresPage(); });
        $('sortDir').addEventListener('click', () => {
            state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
            $('sortDir').classList.toggle('sort-asc', state.sortDir === 'asc');
            $('sortDirText').textContent = state.sortDir === 'asc' ? '升序' : '降序';
            loadScoresPage();
        });
        $('btnReset').addEventListener('click', () => {
            $('searchInput').value = ''; $('searchClear').style.display = 'none';
            state.search = ''; state.filterClass = ''; state.filterLevel = '';
            state.sortBy = 'total_score'; state.sortDir = 'desc';
            $('filterClass').value = ''; $('filterLevel').value = ''; $('sortBy').value = 'total_score';
            $('sortDir').classList.remove('sort-asc'); $('sortDirText').textContent = '降序';
            state.currentPage = 1; loadScoresPage();
            toast('已重置', 'info', 1500);
        });
        $('scoresThead').addEventListener('click', e => {
            const th = e.target.closest('.sortable');
            if (!th) return;
            const key = th.dataset.sort;
            if (state.sortBy === key) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
            else { state.sortBy = key; state.sortDir = 'desc'; }
            $('sortBy').value = key;
            $('sortDir').classList.toggle('sort-asc', state.sortDir === 'asc');
            $('sortDirText').textContent = state.sortDir === 'asc' ? '升序' : '降序';
            loadScoresPage();
        });
        $('btnAddScore').addEventListener('click', openAddScoreModal);
        $('btnScoreSubmit').addEventListener('click', handleScoreSubmit);
        $('scoreForm').addEventListener('input', updateScorePreview);
        $('scoreForm').addEventListener('submit', e => { e.preventDefault(); handleScoreSubmit(); });
        $('scoresTbody').addEventListener('click', e => {
            const btn = e.target.closest('[data-action]');
            if (!btn) return;
            const id = Number(btn.dataset.id);
            if (btn.dataset.action === 'edit-score') openEditScoreModal(id);
            else if (btn.dataset.action === 'del-score') {
                state.deleteTarget = { type: 'score', id };
                $('confirmTitle').textContent = '删除成绩';
                $('confirmMessage').textContent = '确定要删除此条成绩吗？此操作不可撤销。';
                openModal($('confirmModal'));
            }
        });
        // 分页
        $('pageSize').addEventListener('change', e => { state.pageSize = Number(e.target.value); state.currentPage = 1; loadScoresPage(); });
        $('firstPage').addEventListener('click', () => { state.currentPage = 1; loadScoresPage(); });
        $('prevPage').addEventListener('click', () => { state.currentPage--; loadScoresPage(); });
        $('nextPage').addEventListener('click', () => { state.currentPage++; loadScoresPage(); });
        $('lastPage').addEventListener('click', () => { state.currentPage = Math.ceil(state.scoresTotal / state.pageSize); loadScoresPage(); });
        $('pageNumbers').addEventListener('click', e => {
            const b = e.target.closest('.page-number');
            if (!b) return;
            state.currentPage = Number(b.dataset.page); loadScoresPage();
        });

        // Excel
        $('btnTemplate').addEventListener('click', downloadTemplate);
        $('btnExport').addEventListener('click', exportScores);
        $('btnImport').addEventListener('click', () => $('fileInput').click());
        $('fileInput').addEventListener('change', e => {
            if (e.target.files[0]) handleFileImport(e.target.files[0]);
            e.target.value = '';
        });
        $('btnImportConfirm').addEventListener('click', confirmImport);

        // 学籍
        $('stuSearchInput').addEventListener('input', debounce(e => { state.stuSearch = e.target.value; loadStudentsPage(); }, 300));
        $('stuFilterClass').addEventListener('change', e => { state.stuFilterClass = e.target.value; loadStudentsPage(); });
        $('btnAddStudent').addEventListener('click', openAddStudentModal);
        $('btnStudentSubmit').addEventListener('click', handleStudentSubmit);
        $('studentForm').addEventListener('submit', e => { e.preventDefault(); handleStudentSubmit(); });
        $('studentsTbody').addEventListener('click', e => {
            const btn = e.target.closest('[data-action]');
            if (!btn) return;
            const no = btn.dataset.no;
            if (btn.dataset.action === 'edit-stu') openEditStudentModal(no);
            else if (btn.dataset.action === 'del-stu') {
                state.deleteTarget = { type: 'student', no };
                const stu = state.students.find(s => s.student_no === no);
                $('confirmTitle').textContent = '删除学籍';
                $('confirmMessage').innerHTML = `确定要删除学生 <strong>${escapeHtml(stu ? stu.name : '')}</strong> 吗？<br>此操作将<strong style="color:var(--danger)">同时删除其所有成绩与附件</strong>。`;
                openModal($('confirmModal'));
            } else if (btn.dataset.action === 'view-attachments') {
                viewStudentAttachments(no);
            }
        });

        // 附件上传区
        const uploadArea = $('uploadArea');
        uploadArea.addEventListener('click', () => $('attachmentInput').click());
        uploadArea.addEventListener('dragover', e => { e.preventDefault(); uploadArea.classList.add('dragover'); });
        uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('dragover'));
        uploadArea.addEventListener('drop', e => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            handleFileUpload(Array.from(e.dataTransfer.files));
        });
        $('attachmentInput').addEventListener('change', e => {
            handleFileUpload(Array.from(e.target.files));
            e.target.value = '';
        });
        $('attachmentsList').addEventListener('click', e => {
            const btn = e.target.closest('[data-att-action]');
            if (!btn) return;
            const id = btn.dataset.id;
            const action = btn.dataset.attAction;
            if (action === 'preview') previewAttachment(id);
            else if (action === 'download') downloadAttachment(id);
            else if (action === 'remove') removeAttachment(id);
        });
        $('previewModalBody').addEventListener('click', e => {
            const btn = e.target.closest('[data-att-action]');
            if (!btn) return;
            const id = btn.dataset.id;
            if (btn.dataset.attAction === 'preview') previewAttachment(id);
            else if (btn.dataset.attAction === 'download') downloadAttachment(id);
        });

        // 设置
        $('btnAddSubject').addEventListener('click', () => {
            state.config.subjects.push({ key: 'subj_' + Date.now() + Math.random().toString(36).slice(2,5), name: '新科目', maxScore: 100 });
            SMS.renderConfigEditors();
        });
        $('btnAddLevel').addEventListener('click', () => {
            state.config.levels.push({ name: '新等级', min: 0, max: 100, color: '#6366f1' });
            SMS.renderConfigEditors();
        });
        $('subjectsList').addEventListener('click', e => {
            const btn = e.target.closest('[data-action="remove-subj"]');
            if (!btn) return;
            const idx = Number(btn.closest('.subject-item').dataset.idx);
            if (state.config.subjects.length <= 1) { toast('至少保留一门学科', 'warning'); return; }
            state.config.subjects.splice(idx, 1);
            SMS.renderConfigEditors();
        });
        $('levelsList').addEventListener('click', e => {
            const btn = e.target.closest('[data-action="remove-level"]');
            if (!btn) return;
            const idx = Number(btn.closest('.level-item').dataset.idx);
            if (state.config.levels.length <= 1) { toast('至少保留一个等级', 'warning'); return; }
            state.config.levels.splice(idx, 1);
            SMS.renderConfigEditors();
        });
        $('btnSaveConfig').addEventListener('click', SMS.saveConfig);

        // 确认
        $('btnConfirm').addEventListener('click', async () => {
            if (!state.deleteTarget) return;
            const t = state.deleteTarget;
            if (t.type === 'score') await handleDeleteScore(t.id);
            else if (t.type === 'student') await handleDeleteStudent(t.no);
            else if (t.type === 'user') await window.UsersPage.del(t.id);
            state.deleteTarget = null;
            closeModal($('confirmModal'));
        });

        // 弹窗关闭
        document.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', closeAllModals));
        document.querySelectorAll('.modal-overlay').forEach(el => el.addEventListener('click', closeAllModals));
        document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAllModals(); });

        // 学生选择器
        StudentPicker.init();
    }

    /* ============ 初始化 ============ */
    async function init() {
        // 主题
        applyTheme(localStorage.getItem('sms_theme') || 'light');

        // 鉴权
        if (!API.getToken()) { location.href = 'login.html'; return; }
        const user = API.getUser();
        if (!user) { location.href = 'login.html'; return; }
        state.user = user;

        // 用户头像
        $('userName').textContent = user.realName || user.username;
        $('userAvatar').textContent = (user.realName || user.username).charAt(0).toUpperCase();
        $('userAvatar').classList.add(user.role === 'student' ? 'avatar-female' : 'avatar-male');
        const roleEl = $('userRole');
        const roleMap = { admin: '管理员', teacher: '教师', student: '学生' };
        roleEl.textContent = roleMap[user.role] || user.role;
        roleEl.className = 'user-info-role role-' + user.role;

        applyRoleVisibility(user.role);

        // 加载配置 + 班级
        await loadConfig();
        renderLevelFilter();
        renderSortByOptions();
        renderScoreInputs();
        await loadClasses();

        // 默认打开仪表盘
        bindEvents();
        await switchTab('dashboard');
    }

    document.addEventListener('DOMContentLoaded', init);
    // 暴露给其他模块
    window.StudentPicker = StudentPicker;
})();
