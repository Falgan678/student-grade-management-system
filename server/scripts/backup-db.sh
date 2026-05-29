#!/bin/bash
# ============================================
# 学生成绩管理系统 - 数据库自动备份脚本
# 功能：备份 SQLite 数据库 + 上传附件目录
# 策略：每日凌晨执行，保留最近 30 天
# ============================================

set -e

# === 配置 ===
APP_DIR="/opt/student-management-fullstack/server"
DB_FILE="$APP_DIR/data/sms.db"
UPLOAD_DIR="$APP_DIR/data/uploads"
BACKUP_DIR="/opt/sms-backups"
RETENTION_DAYS=30  # 保留天数
LOG_FILE="$BACKUP_DIR/backup.log"

# === 颜色（仅在终端输出时使用）===
if [ -t 1 ]; then
    GREEN='\033[0;32m'; RED='\033[0;31m'; YELLOW='\033[1;33m'; NC='\033[0m'
else
    GREEN=''; RED=''; YELLOW=''; NC=''
fi

# === 时间戳 ===
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
DATE_HUMAN=$(date "+%Y-%m-%d %H:%M:%S")

# === 准备目录 ===
mkdir -p "$BACKUP_DIR"
exec >> "$LOG_FILE" 2>&1
echo ""
echo "========================================"
echo "[$DATE_HUMAN] 开始备份"
echo "========================================"

# === 检查源文件 ===
if [ ! -f "$DB_FILE" ]; then
    echo -e "${RED}❌ 数据库文件不存在: $DB_FILE${NC}"
    exit 1
fi

DB_SIZE=$(du -h "$DB_FILE" | cut -f1)
echo "📦 数据库大小: $DB_SIZE"

# === 1. 安全备份数据库（使用 SQLite 在线备份命令，避免锁文件冲突）===
DB_BACKUP="$BACKUP_DIR/sms_${TIMESTAMP}.db"

if command -v sqlite3 &> /dev/null; then
    # 优先用 sqlite3 .backup 命令（事务安全，可在线热备）
    sqlite3 "$DB_FILE" ".backup '$DB_BACKUP'"
    echo "✅ 数据库已通过 sqlite3 .backup 命令备份"
else
    # 降级方案：直接复制（WAL 模式下也是安全的，但建议装 sqlite3）
    cp "$DB_FILE" "$DB_BACKUP"
    # 同时备份 WAL 和 SHM 文件以保证一致性
    [ -f "${DB_FILE}-wal" ] && cp "${DB_FILE}-wal" "${DB_BACKUP}-wal"
    [ -f "${DB_FILE}-shm" ] && cp "${DB_FILE}-shm" "${DB_BACKUP}-shm"
    echo "⚠️  使用文件复制备份（建议安装 sqlite3：yum install -y sqlite）"
fi

# === 2. 压缩 ===
gzip -9 "$DB_BACKUP"
DB_BACKUP_GZ="${DB_BACKUP}.gz"
GZ_SIZE=$(du -h "$DB_BACKUP_GZ" | cut -f1)
echo "✅ 数据库备份已压缩: $(basename "$DB_BACKUP_GZ") ($GZ_SIZE)"

# === 3. 备份上传附件（如果存在）===
if [ -d "$UPLOAD_DIR" ] && [ "$(ls -A "$UPLOAD_DIR" 2>/dev/null)" ]; then
    UPLOAD_BACKUP="$BACKUP_DIR/uploads_${TIMESTAMP}.tar.gz"
    tar -czf "$UPLOAD_BACKUP" -C "$APP_DIR/data" uploads 2>/dev/null
    UP_SIZE=$(du -h "$UPLOAD_BACKUP" | cut -f1)
    echo "✅ 附件目录已备份: $(basename "$UPLOAD_BACKUP") ($UP_SIZE)"
else
    echo "ℹ️  附件目录为空，跳过"
fi

# === 4. 清理过期备份 ===
DELETED=$(find "$BACKUP_DIR" -maxdepth 1 \( -name "sms_*.db.gz" -o -name "uploads_*.tar.gz" \) -mtime +$RETENTION_DAYS -print -delete | wc -l)
if [ "$DELETED" -gt 0 ]; then
    echo "🗑️  清理 $DELETED 个超过 $RETENTION_DAYS 天的旧备份"
fi

# === 5. 统计 ===
TOTAL_FILES=$(find "$BACKUP_DIR" -maxdepth 1 \( -name "sms_*.db.gz" -o -name "uploads_*.tar.gz" \) | wc -l)
TOTAL_SIZE=$(du -sh "$BACKUP_DIR" | cut -f1)
echo "📊 当前备份目录：$TOTAL_FILES 个文件 / 总大小 $TOTAL_SIZE"
echo -e "${GREEN}✅ 备份完成${NC}"
echo ""
