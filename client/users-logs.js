/**
 * 用户管理 + 操作日志（仅管理员）
 */
(function () {
    'use strict';

    const SMS = window.__SMS__;
    const { $, state, escapeHtml, debounce, formatTime, getInitial, toast, openModal, closeModal, setBtnLoading, clearFormErrors, showFormError } = SMS;

    /* ============ 用户管理 ============ */
    const UsersPage = {
        users: [],
        editingUser: null,
        keyword: '', role: '',

        async load() {
            try {
                const data = await API.get('/users', { keyword: this.keyword, role: this.role });
                this.users = data.rows;
                this.render();
            } catch (e) { toast(e.message, 'error'); }
        },
        render() {
            const tbody = $('usersTbody');
            if (!this.users.length) {
                tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--text-tertiary);padding:40px">暂无用户</td></tr>';
                return;
            }
            const roleNames = { admin: '管理员', teacher: '教师', student: '学生' };
            tbody.innerHTML = this.users.map(u => {
                return `<tr data-id="${u.id}">
                    <td>${u.id}</td>
                    <td><strong>${escapeHtml(u.username)}</strong></td>
                    <td>${escapeHtml(u.real_name || '-')}</td>
                    <td><span class="role-tag role-tag-${u.role}">${escapeHtml(roleNames[u.role] || u.role)}</span></td>
                    <td>${u.student_no ? `<span class="student-no">${escapeHtml(u.student_no)}</span>` : '-'}</td>
                    <td>${u.is_active ? '<span class="status-active">● 启用</span>' : '<span class="status-inactive">● 禁用</span>'}</td>
                    <td style="font-size:12px;color:var(--text-tertiary)">${escapeHtml(formatTime(u.last_login_at))}</td>
                    <td style="font-size:12px;color:var(--text-tertiary)">${escapeHtml(formatTime(u.created_at))}</td>
                    <td class="actions-cell"><span class="action-btns">
                        <button class="action-btn action-btn-edit" data-action="edit-user" data-id="${u.id}" title="编辑"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
                        <button class="action-btn action-btn-view" data-action="reset-pwd" data-id="${u.id}" title="重置密码"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 2v6h-6"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M3 22v-6h6"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/></svg></button>
                        <button class="action-btn action-btn-delete" data-action="del-user" data-id="${u.id}" title="删除"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6"/></svg></button>
                    </span></td>
                </tr>`;
            }).join('');
        },
        openAdd() {
            this.editingUser = null;
            const form = $('userForm');
            form.reset();
            clearFormErrors(form);
            $('userModalTitle').textContent = '新增账号';
            $('userId').value = '';
            $('userPassword').placeholder = '至少 6 位';
            $('pwdRequired').style.display = 'inline';
            $('userPassword').required = true;
            $('userRoleSelect').disabled = false;
            $('studentNoField').style.display = 'none';
            openModal($('userModal'));
        },
        openEdit(id) {
            const u = this.users.find(x => x.id === id);
            if (!u) return;
            this.editingUser = u;
            const form = $('userForm');
            form.reset();
            clearFormErrors(form);
            $('userModalTitle').textContent = '编辑账号';
            $('userId').value = u.id;
            form.username.value = u.username;
            form.username.disabled = true;
            form.realName.value = u.real_name || '';
            form.role.value = u.role;
            form.studentNo.value = u.student_no || '';
            $('userPassword').placeholder = '不填表示不修改密码';
            $('pwdRequired').style.display = 'none';
            $('userPassword').required = false;
            $('studentNoField').style.display = u.role === 'student' ? '' : 'none';
            openModal($('userModal'));
        },
        async submit() {
            const form = $('userForm');
            const fd = new FormData(form);
            const data = {
                username: (fd.get('username') || '').trim(),
                password: fd.get('password') || '',
                realName: (fd.get('realName') || '').trim(),
                role: fd.get('role'),
                studentNo: (fd.get('studentNo') || '').trim() || null,
            };
            clearFormErrors(form);
            if (!this.editingUser && data.password.length < 6) {
                showFormError(form, 'password', '密码至少 6 位'); return;
            }
            if (data.role === 'student' && !data.studentNo) {
                showFormError(form, 'studentNo', '学生角色必须关联学号'); return;
            }
            const btn = $('btnUserSubmit');
            setBtnLoading(btn, true);
            try {
                if (this.editingUser) {
                    await API.put('/users/' + this.editingUser.id, {
                        realName: data.realName, role: data.role, studentNo: data.studentNo
                    });
                    if (data.password) {
                        await API.post('/users/' + this.editingUser.id + '/reset-password', { newPassword: data.password });
                    }
                    toast('更新成功', 'success');
                } else {
                    await API.post('/users', data);
                    toast('新增成功', 'success');
                }
                form.username.disabled = false;
                closeModal($('userModal'));
                this.load();
            } catch (e) { toast(e.message, 'error'); }
            finally { setBtnLoading(btn, false); }
        },
        async del(id) {
            try { await API.del('/users/' + id); toast('已删除', 'success'); this.load(); }
            catch (e) { toast(e.message, 'error'); }
        },
        async resetPwd(id) {
            const newPwd = prompt('请输入新密码（至少 6 位）');
            if (!newPwd) return;
            if (newPwd.length < 6) { toast('密码至少 6 位', 'warning'); return; }
            try { await API.post('/users/' + id + '/reset-password', { newPassword: newPwd }); toast('密码已重置', 'success'); }
            catch (e) { toast(e.message, 'error'); }
        }
    };

    /* ============ 操作日志 ============ */
    const LogsPage = {
        keyword: '', status: '', action: '',
        page: 1, pageSize: 50, total: 0,

        async load() {
            try {
                const data = await API.get('/logs', {
                    keyword: this.keyword, status: this.status, action: this.action,
                    page: this.page, pageSize: this.pageSize
                });
                this.total = data.total;
                this.render(data.rows);
                $('logsTotal').textContent = data.total;
                $('logsCurrentPage').textContent = this.page;
                $('logsPrev').disabled = this.page === 1;
                $('logsNext').disabled = this.page * this.pageSize >= this.total;

                // 填充 action 过滤项
                if (!$('logFilterAction').dataset.loaded) {
                    const actions = Array.from(new Set(data.rows.map(r => r.action).filter(Boolean)));
                    $('logFilterAction').innerHTML = '<option value="">全部操作</option>' +
                        actions.map(a => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join('');
                    $('logFilterAction').dataset.loaded = '1';
                }
            } catch (e) { toast(e.message, 'error'); }
        },
        render(rows) {
            const roleNames = { admin: '管理员', teacher: '教师', student: '学生' };
            const tbody = $('logsTbody');
            if (!rows.length) {
                tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--text-tertiary);padding:40px">暂无日志</td></tr>';
                return;
            }
            tbody.innerHTML = rows.map(r => {
                let detailObj = null;
                try { detailObj = r.detail ? JSON.parse(r.detail) : null; } catch (e) {}
                const detailStr = detailObj ? JSON.stringify(detailObj) : (r.error_message || '');
                return `<tr>
                    <td style="font-size:12px;color:var(--text-tertiary)">${escapeHtml(formatTime(r.created_at))}</td>
                    <td>${escapeHtml(r.username || '-')}</td>
                    <td>${r.role ? `<span class="role-tag role-tag-${r.role}">${escapeHtml(roleNames[r.role] || r.role)}</span>` : '-'}</td>
                    <td><span class="log-action">${escapeHtml(r.action)}</span></td>
                    <td>${escapeHtml((r.target_type || '') + (r.target_id ? ' #' + r.target_id : '')) || '-'}</td>
                    <td style="font-family:monospace;font-size:12px">${escapeHtml(r.ip || '-')}</td>
                    <td>${r.status === 'success' ? '<span class="log-status-success">✓ 成功</span>' : '<span class="log-status-failure">✗ 失败</span>'}</td>
                    <td><span class="log-detail" title="${escapeHtml(detailStr)}">${escapeHtml(detailStr.slice(0, 80))}</span></td>
                </tr>`;
            }).join('');
        },
        async loadAnomalies() {
            try {
                SMS.showLoading(true);
                const data = await API.get('/logs/anomalies');
                const body = $('anomaliesBody');
                body.innerHTML = `
                    <div class="form-section">
                        <div class="form-section-title">🔥 登录失败 IP 排行（最近 7 天）</div>
                        ${data.loginFails.length ? `<table class="data-table"><thead><tr><th>IP</th><th>失败次数</th><th>最近一次</th></tr></thead><tbody>${
                            data.loginFails.map(r => `<tr><td style="font-family:monospace">${escapeHtml(r.ip || '-')}</td><td><strong style="color:var(--danger)">${r.cnt}</strong></td><td style="font-size:12px;color:var(--text-tertiary)">${escapeHtml(formatTime(r.lastTime))}</td></tr>`).join('')
                        }</tbody></table>` : '<p style="color:var(--text-tertiary);padding:12px">最近 7 天没有登录失败记录 ✅</p>'}
                    </div>
                    <div class="form-section">
                        <div class="form-section-title">⚠️ 高频错误用户</div>
                        ${data.errorUsers.length ? `<table class="data-table"><thead><tr><th>用户名</th><th>错误次数</th></tr></thead><tbody>${
                            data.errorUsers.map(r => `<tr><td><strong>${escapeHtml(r.username)}</strong></td><td>${r.cnt}</td></tr>`).join('')
                        }</tbody></table>` : '<p style="color:var(--text-tertiary);padding:12px">没有高频错误 ✅</p>'}
                    </div>
                    <div class="form-section">
                        <div class="form-section-title">📊 每日趋势</div>
                        ${data.trend.length ? `<table class="data-table data-table-compact"><thead><tr><th>日期</th><th style="color:var(--success)">成功</th><th style="color:var(--danger)">失败</th></tr></thead><tbody>${
                            data.trend.map(r => `<tr><td>${escapeHtml(r.day)}</td><td><strong style="color:var(--success)">${r.successCnt}</strong></td><td><strong style="color:var(--danger)">${r.failCnt}</strong></td></tr>`).join('')
                        }</tbody></table>` : '<p style="color:var(--text-tertiary);padding:12px">暂无数据</p>'}
                    </div>
                `;
                openModal($('anomaliesModal'));
            } catch (e) { toast(e.message, 'error'); }
            finally { SMS.showLoading(false); }
        }
    };

    /* ============ 事件绑定 ============ */
    function bind() {
        // 用户管理
        $('userSearchInput').addEventListener('input', debounce(e => { UsersPage.keyword = e.target.value; UsersPage.load(); }, 300));
        $('userFilterRole').addEventListener('change', e => { UsersPage.role = e.target.value; UsersPage.load(); });
        $('btnAddUser').addEventListener('click', () => UsersPage.openAdd());
        $('btnUserSubmit').addEventListener('click', () => UsersPage.submit());
        $('userForm').addEventListener('submit', e => { e.preventDefault(); UsersPage.submit(); });
        $('userRoleSelect').addEventListener('change', (e) => {
            $('studentNoField').style.display = e.target.value === 'student' ? '' : 'none';
        });
        $('usersTbody').addEventListener('click', e => {
            const btn = e.target.closest('[data-action]');
            if (!btn) return;
            const id = Number(btn.dataset.id);
            if (btn.dataset.action === 'edit-user') UsersPage.openEdit(id);
            else if (btn.dataset.action === 'reset-pwd') UsersPage.resetPwd(id);
            else if (btn.dataset.action === 'del-user') {
                state.deleteTarget = { type: 'user', id };
                $('confirmTitle').textContent = '删除用户';
                $('confirmMessage').textContent = '确定要删除该用户账号吗？此操作不可撤销。';
                openModal($('confirmModal'));
            }
        });

        // 日志
        $('logSearchInput').addEventListener('input', debounce(e => { LogsPage.keyword = e.target.value; LogsPage.page = 1; LogsPage.load(); }, 300));
        $('logFilterStatus').addEventListener('change', e => { LogsPage.status = e.target.value; LogsPage.page = 1; LogsPage.load(); });
        $('logFilterAction').addEventListener('change', e => { LogsPage.action = e.target.value; LogsPage.page = 1; LogsPage.load(); });
        $('logsPrev').addEventListener('click', () => { if (LogsPage.page > 1) { LogsPage.page--; LogsPage.load(); } });
        $('logsNext').addEventListener('click', () => { if (LogsPage.page * LogsPage.pageSize < LogsPage.total) { LogsPage.page++; LogsPage.load(); } });
        $('btnViewAnomalies').addEventListener('click', () => LogsPage.loadAnomalies());
    }

    // 暴露 + 等 DOM 加载完
    window.UsersPage = UsersPage;
    window.LogsPage = LogsPage;
    document.addEventListener('DOMContentLoaded', () => {
        // 延迟绑定，确保元素都存在
        setTimeout(bind, 100);
    });
})();
