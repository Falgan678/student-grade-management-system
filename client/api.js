/**
 * 统一 API 客户端
 * - 自动附加 JWT
 * - 401 自动跳转登录
 * - 统一错误处理
 */
const API_BASE = (() => {
    // 同源部署时为空，开发时可指定 http://localhost:3000/api
    const meta = document.querySelector('meta[name="api-base"]');
    if (meta) return meta.content;
    return '/api';
})();

const TOKEN_KEY = 'sms_token';
const USER_KEY = 'sms_user';

const API = {
    base: API_BASE,

    getToken() { return localStorage.getItem(TOKEN_KEY); },
    setToken(t) { localStorage.setItem(TOKEN_KEY, t); },
    clearToken() { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY); },

    getUser() {
        try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); }
        catch (e) { return null; }
    },
    setUser(u) { localStorage.setItem(USER_KEY, JSON.stringify(u)); },

    async request(path, options = {}) {
        const url = path.startsWith('http') ? path : (this.base + path);
        const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
        const token = this.getToken();
        if (token) headers['Authorization'] = 'Bearer ' + token;
        // FormData 不要设置 Content-Type，浏览器会自动加 boundary
        if (options.body instanceof FormData) delete headers['Content-Type'];

        try {
            const res = await fetch(url, {
                method: options.method || 'GET',
                headers,
                body: options.body instanceof FormData ? options.body
                    : (options.body != null ? JSON.stringify(options.body) : undefined),
                credentials: 'same-origin',
            });

            // 401 自动跳登录
            if (res.status === 401) {
                this.clearToken();
                if (!location.pathname.endsWith('login.html')) {
                    location.href = 'login.html';
                }
                throw new Error('登录已失效');
            }

            // 限流
            if (res.status === 429) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.message || '请求过于频繁');
            }

            // 文件流（下载/预览）
            const contentType = res.headers.get('content-type') || '';
            if (!contentType.includes('application/json')) {
                if (!res.ok) throw new Error('请求失败 ' + res.status);
                return res;
            }

            const data = await res.json();
            if (data.code !== 0) {
                throw new Error(data.message || '请求失败');
            }
            return data.data;
        } catch (e) {
            if (e.message && e.message !== '登录已失效') console.error('[API]', path, e.message);
            throw e;
        }
    },

    get(path, params) {
        if (params) {
            const q = new URLSearchParams();
            Object.entries(params).forEach(([k, v]) => {
                if (v !== '' && v != null) q.append(k, v);
            });
            const qs = q.toString();
            if (qs) path += (path.includes('?') ? '&' : '?') + qs;
        }
        return this.request(path);
    },
    post(path, body) { return this.request(path, { method: 'POST', body }); },
    put(path, body) { return this.request(path, { method: 'PUT', body }); },
    del(path) { return this.request(path, { method: 'DELETE' }); },

    // 文件上传（FormData）
    upload(path, formData) {
        return this.request(path, { method: 'POST', body: formData });
    },

    // 文件下载（直接 a 标签触发）
    downloadUrl(path) {
        const token = this.getToken();
        const url = this.base + path;
        // 同源部署可直接返回 URL；token 通过 query 传不安全，用 fetch + blob
        return url + (path.includes('?') ? '&' : '?') + '_t=' + Date.now();
    },

    async fetchBlob(path) {
        const res = await this.request(path);
        if (res instanceof Response) return await res.blob();
        return null;
    },
};
