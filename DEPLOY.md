# 学生成绩管理系统 - 全栈版部署文档

> 适用环境：腾讯云轻量应用服务器 CentOS 7.6 / 2核 2GB

---

## 📋 系统架构

```
浏览器 (用户)
    ↓ HTTPS/HTTP
Nginx (反向代理 + 静态资源 + Gzip)
    ↓ http://127.0.0.1:8080
Node.js (Express API + JWT)
    ↓
SQLite (含索引、WAL、外键)
本地文件系统 (附件)
```

**技术栈**：Node.js 18 + Express 4 + SQLite + JWT + bcryptjs + Nginx

---

## 🎯 核心功能

| 模块 | 说明 |
|------|------|
| **多角色登录** | admin（管理员）/ teacher（教师）/ student（学生） |
| **数据库索引** | 学号、班级、姓名、得分率、考试名等 10+ 索引 |
| **乐观锁** | scores/students 表 version 字段，并发冲突自动检测 |
| **事务串行化** | better-sqlite3 同步事务，WAL 模式读写并发 |
| **内存缓存** | LRU + TTL（系统配置 5min、统计 30s、列表 60s） |
| **接口限流** | 通用 120 次/分钟、登录 5 次/分钟、写操作 60 次/分钟 |
| **操作日志** | 所有写操作 + 失败操作入库，含 IP/UA |
| **异常追踪** | `/api/logs/anomalies` 显示登录爆破/高频错误 |
| **批量导入** | Excel → 单事务批量插入，自动创建学籍 |
| **可视化仪表盘** | 等级分布/班级排名/各科平均/及格率趋势/TOP10 |
| **附件上传** | 任意格式，存本地文件系统，支持流式下载 |
| **响应式前端** | 复用 v3 前端 UI，改造为 API 调用 |

---

## 一、本地开发（可选）

```bash
cd server
npm install
cp .env.example .env
npm run init-db     # 创建表 + 索引 + admin 账号
npm run seed        # 注入 56 条示例数据
npm run dev         # 启动开发服务（nodemon 热重载）
```

打开 `http://localhost:8080/api/health` 看到 `{"code":0,...}` 即成功。

---

## 二、服务器部署（CentOS 7.6）

### 步骤 1: 通过 SSH 连接服务器

腾讯云控制台 → 轻量应用服务器 → 实例 → **登录**（OrcaTerm / Workbench）  
或本地终端：

```bash
ssh root@119.91.112.109
```

### 步骤 2: 安装 Node.js 18（CentOS 7 默认源版本过老）

```bash
# 安装 nvm（Node 版本管理器，避免污染系统）
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
source ~/.bashrc

# 安装 Node 18 LTS
nvm install 18
nvm alias default 18
node -v   # 应显示 v18.x.x
npm -v
```

> 如果 `curl` 报错（CentOS 7 SSL 老版本），改用国内镜像：
> ```bash
> curl -o- https://gitee.com/mirrors/nvm/raw/v0.39.7/install.sh | bash
> ```

### 步骤 3: 配置 npm 国内镜像（加速依赖安装）

```bash
npm config set registry https://registry.npmmirror.com
```

### 步骤 4: 上传代码

**方式 A：scp 上传（Windows PowerShell）**

在本地 Windows 命令行：

```powershell
cd C:\Users\v_falgan\Desktop\AI搜索
scp -r student-management-fullstack root@119.91.112.109:/opt/
```

**方式 B：用 Git（推荐）**

把代码先 push 到 Gitee/GitHub，再在服务器上：

```bash
cd /opt
git clone <你的仓库地址> student-management-fullstack
```

**方式 C：腾讯云控制台直接拖拽上传**

控制台 → 文件管理 → 拖拽 `student-management-fullstack` 目录到 `/opt/`

### 步骤 5: 安装依赖

```bash
cd /opt/student-management-fullstack/server
npm install --production
```

> better-sqlite3 是原生模块，需要 C++ 编译环境。如果安装失败：
> ```bash
> yum groupinstall "Development Tools" -y
> yum install python3 -y
> npm install --production
> ```

### 步骤 6: 配置环境变量

```bash
cd /opt/student-management-fullstack/server
cp .env.example .env
vi .env
```

**必须修改**：

```ini
PORT=8080
NODE_ENV=production
JWT_SECRET=改成你自己的32位以上随机字符串-比如 openssl rand -hex 32 生成
DB_PATH=./data/sms.db
UPLOAD_DIR=./data/uploads
CORS_ORIGIN=*
```

生成 JWT_SECRET：

```bash
openssl rand -hex 32
```

### 步骤 7: 初始化数据库

```bash
cd /opt/student-management-fullstack/server
npm run init-db     # 建表+索引+默认管理员
npm run seed        # 注入示例数据（可跳过）
```

输出会显示：
- 默认管理员: `admin / admin123`
- 教师: `teacher / teacher123`
- 学生: `stu20240001 / student123`

### 步骤 8: 拷贝前端到 client 目录

前端代码会在下次交付时附带。当前先放占位：

```bash
mkdir -p /opt/student-management-fullstack/client
echo '<h1>前端待部署</h1>' > /opt/student-management-fullstack/client/index.html
```

### 步骤 9: 启动服务（PM2 守护进程）

```bash
npm install -g pm2

cd /opt/student-management-fullstack/server
pm2 start src/server.js --name sms
pm2 save
pm2 startup       # 跟着提示执行一条 sudo 命令以开机自启
```

查看运行状态：

```bash
pm2 status
pm2 logs sms      # 看实时日志
pm2 monit         # 监控
```

### 步骤 10: 开放防火墙端口

**腾讯云轻量应用服务器**：
1. 控制台 → 选择实例 → **防火墙**
2. 添加规则：协议 TCP，端口 `8080`（或 `80`），来源 `0.0.0.0/0`

**服务器内 firewalld**（CentOS 7）：

```bash
firewall-cmd --permanent --add-port=8080/tcp
firewall-cmd --permanent --add-port=80/tcp
firewall-cmd --reload
```

### 步骤 11: 测试访问

浏览器打开：

```
http://gradehub.site/api/health
```

应返回 `{"code":0,"message":"ok",...}` 即部署成功！

---

## 三、Nginx 反向代理（推荐）

让用户用普通端口访问 + 启用 Gzip + 限流。

### 安装 Nginx

```bash
yum install -y nginx
systemctl enable nginx
systemctl start nginx
```

### 配置

```bash
vi /etc/nginx/conf.d/sms.conf
```

粘贴：

```nginx
# /etc/nginx/conf.d/sms.conf
limit_req_zone $binary_remote_addr zone=apilimit:10m rate=10r/s;

server {
    listen 80;
    server_name 119.91.112.109 xlhuzhu.cn;   # 备案后填域名

    # 前端静态资源
    root /opt/student-management-fullstack/client;
    index index.html;

    # Gzip
    gzip on;
    gzip_types text/plain text/css application/json application/javascript application/xml;
    gzip_min_length 1024;

    # 前端 SPA 兜底
    location / {
        try_files $uri $uri/ /index.html;
    }

    # API 反向代理 + 限流
    location /api/ {
        limit_req zone=apilimit burst=20 nodelay;
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        client_max_body_size 20m;
    }
}
```

检测配置 + 重启：

```bash
nginx -t
systemctl reload nginx
```

> **重要**：境内服务器开放 80 端口必须先备案域名 `xlhuzhu.cn`。备案完成前可以用 IP + 8080 端口访问。

---

## 四、HTTPS（备案后）

```bash
yum install -y certbot python3-certbot-nginx
certbot --nginx -d xlhuzhu.cn
# 按提示输入邮箱、同意条款
# Certbot 会自动改 Nginx 配置加 SSL
```

证书 90 天自动续期：

```bash
echo "0 3 * * * certbot renew --quiet" | crontab -
```

---

## 五、备份与恢复

### 数据库备份

```bash
# 在线热备份（不停服）
sqlite3 /opt/student-management-fullstack/server/data/sms.db ".backup '/root/sms-backup-$(date +%Y%m%d).db'"

# 附件备份
tar -czf /root/uploads-$(date +%Y%m%d).tar.gz /opt/student-management-fullstack/server/data/uploads
```

### 定时备份脚本

```bash
vi /root/backup-sms.sh
```

```bash
#!/bin/bash
DATE=$(date +%Y%m%d)
mkdir -p /root/sms-backups
sqlite3 /opt/student-management-fullstack/server/data/sms.db ".backup '/root/sms-backups/sms-$DATE.db'"
tar -czf /root/sms-backups/uploads-$DATE.tar.gz /opt/student-management-fullstack/server/data/uploads
# 保留 7 天
find /root/sms-backups -name "*.db" -mtime +7 -delete
find /root/sms-backups -name "*.tar.gz" -mtime +7 -delete
```

```bash
chmod +x /root/backup-sms.sh
echo "0 2 * * * /root/backup-sms.sh" | crontab -
```

---

## 六、常用运维命令

```bash
# 查看服务状态
pm2 status
pm2 logs sms --lines 100

# 重启
pm2 restart sms

# 查看资源占用
pm2 monit

# 查看 Nginx 访问日志
tail -f /var/log/nginx/access.log
tail -f /var/log/nginx/error.log

# 查看 SQLite 大小
ls -lh /opt/student-management-fullstack/server/data/sms.db*

# 验证索引存在
sqlite3 /opt/student-management-fullstack/server/data/sms.db ".indexes"

# 查询缓存命中率（需登录后调用）
curl -H "Authorization: Bearer YOUR_TOKEN" http://localhost:8080/api/analytics/cache-stats
```

---

## 七、API 速查

```
POST   /api/auth/login                    登录
GET    /api/auth/me                        当前用户
POST   /api/auth/change-password           改密码

GET    /api/students?keyword=&className=&page=1   学生列表
GET    /api/students/:studentNo             学生详情
POST   /api/students                        新增（admin/teacher）
PUT    /api/students/:studentNo             更新（带乐观锁 version）
DELETE /api/students/:studentNo             删除
POST   /api/students/batch-delete           批量删除

GET    /api/scores?sortBy=total_score&sortDir=desc  成绩列表
POST   /api/scores                          录入
PUT    /api/scores/:id                      更新
POST   /api/scores/batch-import             批量导入

GET    /api/configs                         读取配置
PUT    /api/configs                         保存配置（仅 admin）

GET    /api/analytics/dashboard             仪表盘
GET    /api/analytics/cache-stats           缓存命中率

POST   /api/attachments/:studentNo          上传附件
GET    /api/attachments/:studentNo          列表
GET    /api/attachments/file/:id?inline=1   下载/预览
DELETE /api/attachments/:id                 删除

GET    /api/users                           用户列表（admin）
POST   /api/users                           创建用户（admin）
GET    /api/logs                            操作日志（admin）
GET    /api/logs/anomalies                  异常行为追踪（admin）
```

---

## 八、性能与安全说明

### 数据库索引（已自动创建）

| 表 | 索引 | 作用 |
|---|---|---|
| students | idx_students_class | 班级筛选 |
| students | idx_students_name | 姓名搜索 |
| students | idx_students_id_card | 身份证查询 |
| scores | idx_scores_student | 按学号关联 |
| scores | idx_scores_total | 按总分排序 |
| scores | idx_scores_rate | 按得分率排序 |
| scores | idx_scores_level | 按等级筛选 |
| operation_logs | idx_logs_created | 日志按时间排序 |

### 缓存策略

| 缓存键 | TTL | 失效时机 |
|--------|-----|---------|
| `system:config` | 5 分钟 | 修改学科/等级配置时 |
| `stats:dashboard:*` | 30 秒 | 增删改成绩/学生时 |
| `students:*` | 60 秒 | 增删改学生时 |
| `scores:*` | 30 秒 | 增删改成绩时 |

### 限流配置

| 路径 | 频率 |
|------|------|
| `/api/*` 通用 | 120 次/分钟/IP |
| `/api/auth/login` | 5 次/分钟/IP（成功不计） |
| 所有写操作 | 60 次/分钟/IP |

### 并发安全

- **WAL 模式**：读不阻塞写、写不阻塞读
- **乐观锁**：scores/students 表 `version` 字段，并发修改返回 409
- **事务**：批量导入/删除单事务，原子性保证

---

## 九、备案进度参考

1. 腾讯云控制台 → 备案 → 开始备案
2. 选择主体（个人 / 单位）
3. 上传证件 + 拍摄人脸核验
4. 等待初审（1-3 天）
5. 工信部短信验证
6. 等待管局审核（10-20 天，江西等地最快 3-5 天）
7. 备案成功后域名可指向 80/443 端口

备案期间用 `http://gradehub.site` 访问完全没问题。

---

## ❓ 常见问题

**Q：8080 端口访问不通？**  
A：检查 ① 腾讯云控制台防火墙 ② 服务器 firewalld ③ PM2 是否运行 `pm2 status`

**Q：better-sqlite3 编译失败？**  
A：`yum groupinstall "Development Tools" && yum install python3` 后重新 `npm install`

**Q：忘记 admin 密码？**  
A：进入服务器执行：
```bash
sqlite3 /opt/student-management-fullstack/server/data/sms.db
> UPDATE users SET password_hash = '$2a$10$YourBcryptHash' WHERE username = 'admin';
```
或者删除 `data/sms.db` 重新 `npm run init-db`（会丢数据）。
