/**
 * 简易内存缓存（LRU + TTL）
 * 用于缓存高频查询：系统配置、统计数据等
 */
class LRUCache {
    constructor(maxSize = 500, defaultTTL = 60000) {
        this.maxSize = maxSize;
        this.defaultTTL = defaultTTL;
        this.cache = new Map();
        this.stats = { hits: 0, misses: 0 };
    }

    get(key) {
        const item = this.cache.get(key);
        if (!item) { this.stats.misses++; return null; }
        if (item.expireAt < Date.now()) {
            this.cache.delete(key);
            this.stats.misses++;
            return null;
        }
        // LRU：移到末尾
        this.cache.delete(key);
        this.cache.set(key, item);
        this.stats.hits++;
        return item.value;
    }

    set(key, value, ttl = this.defaultTTL) {
        if (this.cache.size >= this.maxSize) {
            // 删除最早的
            const firstKey = this.cache.keys().next().value;
            this.cache.delete(firstKey);
        }
        this.cache.set(key, { value, expireAt: Date.now() + ttl });
    }

    delete(key) { this.cache.delete(key); }

    // 按前缀清除（如 stats:* 失效所有统计缓存）
    invalidate(prefix) {
        for (const key of this.cache.keys()) {
            if (key.startsWith(prefix)) this.cache.delete(key);
        }
    }

    clear() { this.cache.clear(); }

    getStats() {
        const total = this.stats.hits + this.stats.misses;
        return {
            ...this.stats,
            size: this.cache.size,
            hitRate: total ? (this.stats.hits / total * 100).toFixed(1) + '%' : '0%'
        };
    }
}

// 全局缓存实例
const cache = new LRUCache(500, 60000);

// 不同业务的便捷方法
module.exports = {
    cache,
    // 系统配置缓存（5 分钟）
    cacheConfig: (cfg) => cache.set('system:config', cfg, 5 * 60 * 1000),
    getCachedConfig: () => cache.get('system:config'),
    invalidateConfig: () => cache.delete('system:config'),

    // 统计数据缓存（30 秒）
    cacheStats: (key, data) => cache.set(`stats:${key}`, data, 30 * 1000),
    getCachedStats: (key) => cache.get(`stats:${key}`),
    invalidateStats: () => cache.invalidate('stats:'),

    // 学生列表缓存（按 query hash）
    cacheStudents: (key, data) => cache.set(`students:${key}`, data, 60 * 1000),
    getCachedStudents: (key) => cache.get(`students:${key}`),
    invalidateStudents: () => cache.invalidate('students:'),

    // 成绩缓存
    cacheScores: (key, data) => cache.set(`scores:${key}`, data, 30 * 1000),
    getCachedScores: (key) => cache.get(`scores:${key}`),
    invalidateScores: () => cache.invalidate('scores:'),
};
