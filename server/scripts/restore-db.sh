#!/bin/bash
# ============================================
# 学生成绩管理系统 - 数据库恢复脚本
# 用法：bash restore-db.sh <备份文件名>
#   示例：bash restore-db.sh sms_20260515_030000.db.gz
#   不带参数：列出所有可用备份
# ============================================

set -e

APP_DIR="/opt/student-management-fullstack/server"
DB_FILE="$APP_DIR/data/sms.db"
BACKUP_DIR="/opt/sms-backups"

GREEN='\033[0;32m'; RED='\033[0;31m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; NC='\033[0m'

# === 列出可用备份 ===
list_backups() {
    echo -e "${CYAN}📋 可用的数据库备份（按时间倒序）：${NC}"
    echo ""
    if [ -d "$BACKUP_DIR" ]; then
        find "$BACKUP_DIR" -maxdepth 1 -name "sms_*.db.gz" -printf "%T+\t%p\t%s\n" 2>/dev/null \
            | sort -r \
            | awk -F'\t' '{
                cmd = "du -h \""$2"\" | cut -f1"
                cmd | getline size; close(cmd)
                cmd = "basename \""$2"\""
                cmd | getline fname; close(cmd)
                printf "  %-32s  %s\n", fname, size
            }'
    fi
    echo ""
    echo -e "${YELLOW}用法：${NC} bash $0 <备份文件名>"
    echo "示例：bash $0 sms_20260515_030000.db.gz"
}

# === 无参数：列出备份 ===
if [ -z "$1" ]; then
    list_backups
    exit 0
fi

BACKUP_NAME="$1"
BACKUP_PATH="$BACKUP_DIR/$BACKUP_NAME"

# 兼容传完整路径
if [ ! -f "$BACKUP_PATH" ] && [ -f "$BACKUP_NAME" ]; then
    BACKUP_PATH="$BACKUP_NAME"
fi

if [ ! -f "$BACKUP_PATH" ]; then
    echo -e "${RED}❌ 备份文件不存在: $BACKUP_PATH${NC}"
    echo ""
    list_backups
    exit 1
fi

# === 二次确认 ===
echo -e "${YELLOW}⚠️  警告：恢复操作会覆盖当前数据库！${NC}"
echo ""
echo "  当前数据库: $DB_FILE"
[ -f "$DB_FILE" ] && echo "  当前大小  : $(du -h "$DB_FILE" | cut -f1)"
echo "  恢复来源  : $BACKUP_PATH"
echo "  备份大小  : $(du -h "$BACKUP_PATH" | cut -f1)"
echo ""
read -p "确认恢复？(yes/N): " confirm
if [ "$confirm" != "yes" ]; then
    echo "已取消"
    exit 0
fi

# === 1. 停止 PM2 服务（防止恢复期间被写入）===
echo ""
echo "🛑 停止服务..."
pm2 stop sms 2>/dev/null || echo "  (sms 进程不在线，跳过)"

# === 2. 备份当前数据库（万一恢复失败可回滚）===
if [ -f "$DB_FILE" ]; then
    SAFETY_BACKUP="$DB_FILE.before-restore-$(date +%Y%m%d_%H%M%S)"
    cp "$DB_FILE" "$SAFETY_BACKUP"
    echo "💾 当前数据库已临时备份: $SAFETY_BACKUP"
fi

# === 3. 解压并恢复 ===
echo "📥 解压备份..."
TEMP_DB="/tmp/sms-restore-$$.db"
gunzip -c "$BACKUP_PATH" > "$TEMP_DB"

# === 4. 校验完整性 ===
if command -v sqlite3 &> /dev/null; then
    echo "🔍 校验数据库完整性..."
    INTEGRITY=$(sqlite3 "$TEMP_DB" "PRAGMA integrity_check;" | head -1)
    if [ "$INTEGRITY" != "ok" ]; then
        echo -e "${RED}❌ 备份文件损坏: $INTEGRITY${NC}"
        rm -f "$TEMP_DB"
        pm2 start sms 2>/dev/null
        exit 1
    fi
    echo -e "${GREEN}  ✅ 完整性检查通过${NC}"
fi

# === 5. 替换 ===
mv "$TEMP_DB" "$DB_FILE"
# 清理 WAL/SHM（恢复后旧的会过期）
rm -f "${DB_FILE}-wal" "${DB_FILE}-shm"

# === 6. 重启服务 ===
echo "🚀 重启服务..."
pm2 start sms 2>/dev/null || pm2 restart sms

sleep 2
pm2 status

echo ""
echo -e "${GREEN}✅ 恢复完成！${NC}"
echo ""
echo "如需回滚到恢复前状态，可执行："
echo "  cp $SAFETY_BACKUP $DB_FILE && pm2 restart sms"
