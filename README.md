# 🎓 学生成绩管理系统（全栈版）

> 一个为高中 / 大学双场景设计的全栈学生成绩管理系统，支持自定义学科与等级、Excel 批量导入导出、附件管理、可视化仪表盘、三角色权限分离、操作审计与异常追踪。

## 🚀 在线试用 / Live Demo

> 👉 **[点击此处打开在线演示](http://f362c90137d94da2949d592f039eac1e.ap-singapore.myide.io)**
>
> 部署于 CloudStudio 新加坡节点，免登录直接试用。

**默认账号：**

| 角色 | 用户名 | 密码 |
|---|---|---|
| 👑 管理员 | `admin` | `admin123` |
| 👨‍🏫 教师 | `teacher` | `teacher123` |
| 👨‍🎓 学生 | `stu20240001` | `student123` |

> ⚠️ 演示环境数据可能被其他试用者修改/重置，请勿存放真实数据。

[![Node.js](https://img.shields.io/badge/Node.js-16.20.2-339933?logo=node.js)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.x-000000?logo=express)](https://expressjs.com/)
[![SQLite](https://img.shields.io/badge/SQLite-3-003B57?logo=sqlite)](https://www.sqlite.org/)
[![JWT](https://img.shields.io/badge/Auth-JWT-orange)](https://jwt.io/)
[![PM2](https://img.shields.io/badge/PM2-Daemon-2B037A?logo=pm2)](https://pm2.keymetrics.io/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

---

## 📸 功能预览 / Screenshots

### 📊 仪表盘 · 实时数据可视化

> 学生总数、平均得分率、最高总分、成绩记录数四大核心指标 + 各科平均分柱图、等级分布环图、及格率/平均分趋势线图、班级排名条图、总分 TOP 10 榜单。

![Dashboard](./assets/screenshots/01-dashboard.png)

### 📝 成绩管理 · 多维筛选与批量导入

> 按学号/姓名/班级/等级搜索，支持各科目升降序排序，整套 Excel 模板下载/导入/导出，单条录入与批量删除。

![Scores](./assets/screenshots/02-scores.png)

### 👥 学籍管理 · 完整学生档案

> 学号、性别、年龄、班级、专业、身份证、联系方式、附件全字段管理；附件支持任意格式（≤10MB）流式下载。

![Students](./assets/screenshots/03-students.png)

### ➕ 新增学籍 · 结构化录入

> 基本信息 / 学籍信息 / 附件资料三段式弹窗，必填字段强校验，保存后即可上传附件。

![Student Create](./assets/screenshots/04-student-create.png)

### 🔐 用户管理 · 三角色权限

> 管理员可创建/启用停用/重置密码/删除账号，学生账号自动关联学号，教师/管理员独立账号体系。

![Users](./assets/screenshots/05-users.png)

### 📋 操作日志 · 全链路审计

> 所有写操作、登录尝试入库；含时间、用户、角色、操作、对象、IP、状态、JSON 详情；一键"异常追踪"识别登录爆破/高频错误。

![Logs](./assets/screenshots/06-logs.png)

### ⚙️ 系统设置 · 学科与等级自定义

> 自定义学科名称与满分（高中 9 科 / 大学专业课随意切换），按得分率配置等级区间与色号；保存后全站统计/排序/染色实时生效。

![Settings](./assets/screenshots/07-settings.png)

---

## 📑 目录

- [在线试用](#-在线试用--live-demo)
- [功能预览](#-功能预览--screenshots)
- [项目简介](#项目简介)
- [核心亮点](#核心亮点)
- [技术栈](#技术栈)
- [系统架构](#系统架构)
- [功能模块](#功能模块)
- [快速开始](#快速开始)
- [生产部署](#生产部署)
- [API 设计](#api-设计)
- [数据库设计](#数据库设计)
- [项目目录](#项目目录)
- [运维手册](#运维手册)
- [开发历程](#开发历程)
- [License](#license)

---

## 项目简介

**学生成绩管理系统**是一个采用前后端分离架构的 Web 应用，旨在解决学校 / 培训机构在学生学籍管理与成绩管理中的效率痛点。系统支持：

- **多场景适配**：高中（150 分制语数英 + 100 分制理化生政史地）和大学（100 分制专业课）开箱即用
- **完全可定制**：学科、满分、等级区间、字段全部可视化配置，无需改代码
- **全流程数字化**：从学籍录入、成绩管理、Excel 批量导入、附件归档（学籍证明 / 成绩单 / 视频）到可视化分析全覆盖
- **三角色权限**：管理员（全权）/ 教师（管理学生与录入成绩）/ 学生（只看自己），权限细粒度控制
- **企业级特性**：JWT 鉴权、bcrypt 密码哈希、限流防爆破、操作审计日志、异常行为追踪、数据库索引优化、LRU 缓存、版本号乐观锁

🌐 **在线预览**：http://gradehub.site/login.html （已部署到腾讯云轻量应用服务器）

---

## 核心亮点

### 🎯 工程价值

| 维度 | 实现 |
|------|------|
| **性能** | 17 个 B-tree 索引覆盖高频查询、SQLite WAL 模式支持并发读写、LRU+TTL 多级缓存、长连接关键字索引 |
| **安全** | JWT 短期 token、bcrypt 哈希、Helmet HTTP 头加固、三级限流（登录 5 次/15 分钟）、SQL 参数化查询、版本号乐观锁防并发覆盖 |
| **可观测** | 全量操作日志入库、异常行为聚合（登录爆破 IP 排行 / 高频错误用户 / 7 天趋势）、PM2 实时监控 |
| **可维护** | 模块化路由（8 个独立路由文件）、统一错误中间件、配置驱动（学科/等级动态生成）、56 KB 完整运维手册 PDF |
| **可扩展** | 全部业务字段可配置、Excel 模板自动生成、附件支持任意格式（图片/视频/PDF/文档）+ IndexedDB 大文件存储 |

### 💎 产品亮点

- **多条件模糊学生选择器**：成绩录入时支持「学号 + 姓名 + 班级 + 身份证后 6 位」组合搜索，关键词高亮 + 键盘导航
- **导出尊重当前筛选**：选了高三(4)班 + 优秀等级再点导出，文件只含 9 条数据，文件名自带 `学生成绩_高三(4)班_优秀_2026-05-15.xlsx` 标签
- **响应式可视化仪表盘**：Chart.js 4 张图表（科目均分对比 / 班级平均分排名 / 等级分布 / TOP10 排行榜）+ 角色感知数据范围
- **附件在线预览**：图片/视频/音频/PDF 直接内嵌预览，其他格式提供下载，IndexedDB + 服务器双轨存储 ≤ 10MB
- **学科与等级自由配置**：高中预设一键切换大学预设、自定义分数区间映射等级（如 90-100=优秀、80-89=良好…）
- **数据库自动备份**：sqlite3 在线热备 + 压缩 + 30 天滚动留存，cron 每日凌晨 3 点自动执行

### 🔧 技术亮点

- **零构建前端**：原生 HTML/CSS/JS，加载 < 200KB，首屏 < 1s，支持 IE Edge 之外的所有现代浏览器
- **CentOS 7 老 glibc 兼容**：解决了 better-sqlite3 11.x 需要 GLIBC_2.29 的问题（CentOS 7 仅 2.17），降级到 8.5.0 + devtoolset-9 编译，详细排错见运维手册
- **生产级 PM2 守护**：开机自启 + 异常自动重启 + 日志切割 + 内存超 800MB 自动重启
- **安全合规**：所有写操作记录用户 ID/IP/UA/操作详情，登录失败专项追踪，方便事后审计

---

## 技术栈

### 后端

| 类型 | 技术 | 版本 | 用途 |
|------|------|------|------|
| 运行时 | Node.js | 16.20.2 | JavaScript 运行环境 |
| Web 框架 | Express | 4.x | HTTP 路由、中间件 |
| 数据库 | SQLite | 3.x | 嵌入式关系数据库（WAL 模式） |
| 数据库驱动 | better-sqlite3 | 8.5.0 | 同步 API、性能极优 |
| 鉴权 | jsonwebtoken | 9.x | JWT 签发与验证 |
| 密码哈希 | bcryptjs | 2.x | 密码加密（10 轮 salt） |
| 限流 | express-rate-limit | 7.x | 三级限流防爆破 |
| 安全头 | helmet | 7.1 | HTTP 安全响应头 |
| 文件上传 | multer | 1.x | 附件上传处理 |
| Excel | xlsx (SheetJS) | 0.18.5 | 服务端 Excel 解析 |
| 进程管理 | PM2 | 最新 | 守护进程、开机自启、日志管理 |

### 前端

| 类型 | 技术 | 版本 | 用途 |
|------|------|------|------|
| 基础 | HTML5 + CSS3 + ES2017 | 原生 | 无构建工具，直接部署 |
| 图表 | Chart.js | 4.4.0 | 仪表盘可视化 |
| Excel | SheetJS | 0.18.5 | 浏览器端 Excel 导入导出 |
| 大文件存储 | IndexedDB | 原生 API | 附件预览缓存 |

### 部署

| 项目 | 技术 |
|------|------|
| 云服务 | 腾讯云轻量应用服务器（Lighthouse） |
| 操作系统 | CentOS 7.6 |
| 配置 | 2 核 2GB / 40GB SSD / 3Mbps |
| 反向代理 | （备案后）Nginx |
| HTTPS | （备案后）Let's Encrypt / 腾讯云免费证书 |

---

## 系统架构

```
┌──────────────────────────────────────────────────────┐
│             用户浏览器 (Chrome / Edge / Safari)       │
│                       │ HTTP                          │
│  ┌────────────────────────────────────────────────┐  │
│  │  腾讯云安全组 (8080/TCP) ✅                    │  │
│  └────────────────────────────────────────────────┘  │
│  ┌────────────────────────────────────────────────┐  │
│  │  CentOS 7.6 firewalld (8080) ✅                │  │
│  └────────────────────────────────────────────────┘  │
│                       ▼                               │
│  ┌────────────────────────────────────────────────┐  │
│  │  PM2 守护进程 (sms · 开机自启)                 │  │
│  │    └─ Node.js 16 + Express                     │  │
│  │       ├─ JWT 鉴权中间件                        │  │
│  │       ├─ 限流中间件 (express-rate-limit)       │  │
│  │       ├─ LRU + TTL 缓存                        │  │
│  │       └─ 操作日志 / 异常追踪                   │  │
│  └────────────────────────────────────────────────┘  │
│         ┌─────────────┼──────────────┐                │
│         ▼             ▼              ▼                │
│   ┌─────────┐  ┌────────────┐  ┌──────────┐          │
│   │ SQLite  │  │ uploads/   │  │ PM2 日志 │          │
│   │ WAL+    │  │  附件文件  │  │ 操作日志 │          │
│   │ 17 索引 │  │  (multer)  │  │ DB 内审计│          │
│   └─────────┘  └────────────┘  └──────────┘          │
└──────────────────────────────────────────────────────┘
```

### 三层防火墙保障

```
公网请求 → ① 腾讯云安全组（仅放 22/8080）
        → ② CentOS firewalld（仅放 22/8080）
        → ③ Express 限流中间件（按 IP/账号速率限制）
        → 业务逻辑
```

---

## 功能模块

### 1️⃣ 仪表盘（Dashboard）

- **4 张 Chart.js 图表**：
  - 各科目平均分对比（柱状图）
  - 班级平均分排名（横向柱状图）
  - 等级分布（饼图）
  - 总分 TOP10 排行榜（金银铜徽章）
- **角色感知**：管理员看全部，学生只看自己

### 2️⃣ 成绩管理（核心）

- **完整 CRUD**：录入 / 编辑 / 删除（带二次确认）
- **9 门科目**：自动计算总分、平均分、得分率、等级
- **学生选择器**：多条件模糊搜索（学号/姓名/班级/身份证后 6 位）+ 键盘导航 + 关键词高亮
- **筛选**：搜索关键词 + 班级 + 等级 + 单科分数范围
- **排序**：所有列（含动态学科）支持点击表头升降序切换
- **Excel 批量**：模板下载 / 导入预览（错误行高亮）/ 导出（**尊重当前筛选**）

### 3️⃣ 学籍管理

- **学籍字段**：学号、姓名、性别、年龄、班级、专业、入学年份、籍贯、身份证号、联系方式、附件
- **身份证校验**：18 位 GB 11643 算法 + 唯一性
- **附件管理**：拖拽上传，支持图片/视频/音频/PDF/Word/Excel/任意格式，单文件 ≤ 10MB
- **在线预览**：图片直显、视频/音频内嵌播放、PDF iframe 预览
- **联动删除**：删除学籍时同步清理成绩与附件

### 4️⃣ 用户管理（仅管理员）

- 增删改查 + 重置密码 + 启停账号
- 三种角色：admin / teacher / student
- 学生账号关联学籍学号

### 5️⃣ 操作日志（仅管理员）

- **完整审计**：所有写操作（登录、CRUD、配置变更、权限变更）入库
- **筛选**：按用户 / 操作类型 / 状态 / 时间范围
- **异常追踪**：
  - 登录失败 IP 排行（防爆破）
  - 高频错误用户（账号异常）
  - 7 天异常趋势图

### 6️⃣ 系统设置（仅管理员）

- **学科自定义**：增删改、设置满分、高中/大学一键预设
- **等级规则**：基于得分率（实际/满分×100）按区间映射等级，支持自定义名称、阈值区间、颜色
- **数据管理**：导出全部 JSON 备份 / 导入恢复 / 清空数据 / 一键生成 56 条示例数据

---

## 快速开始

### 环境要求

- Node.js ≥ 16
- npm ≥ 8
- Linux / macOS / Windows

### 本地运行

```bash
# 1. 克隆项目
cd student-management-fullstack/server

# 2. 安装依赖
npm install

# 3. 复制环境变量
cp .env.example .env
# 编辑 .env，至少修改 JWT_SECRET 为强随机字符串

# 4. 初始化数据库（建表 + 17 个索引 + 默认 admin 账号）
npm run init-db

# 5. 注入示例数据（56 学生 + 56 成绩 + 13 测试账号）
npm run seed

# 6. 启动开发服务
npm start
```

启动后访问：http://localhost:3000/login.html

### 默认测试账号

| 角色 | 用户名 | 密码 |
|------|--------|------|
| 管理员 | `admin` | `admin123` |
| 教师 | `teacher` | `teacher123` |
| 学生 | `stu20240001` ~ `stu20240010` | `student123` |

> ⚠️ **首次登录后立即修改 admin 密码**！

---

## 生产部署

### 一键部署到腾讯云

```bash
# 本地打包（不含 node_modules）
cd student-management-fullstack
zip -r ../sms.zip . -x "*/node_modules/*" "*/data/*" "*.log" ".env"

# 上传到服务器
scp ../sms.zip root@your-server:/opt/

# 服务器端
ssh root@your-server
cd /opt && unzip sms.zip
cd student-management-fullstack/server

# 安装依赖（CentOS 7 需要 devtoolset-9 编译 better-sqlite3）
yum install -y centos-release-scl
yum install -y devtoolset-9-gcc-c++
source /opt/rh/devtoolset-9/enable
npm install --production --registry=https://registry.npmmirror.com

# 配置环境变量
cp .env.example .env
JWT_KEY=$(openssl rand -hex 32)
sed -i "s|JWT_SECRET=.*|JWT_SECRET=$JWT_KEY|" .env
sed -i "s|PORT=.*|PORT=8080|" .env

# 初始化数据库 + 注入数据
npm run init-db
npm run seed

# PM2 守护
npm install -g pm2
pm2 start src/server.js --name sms
pm2 save
pm2 startup systemd

# 防火墙
firewall-cmd --permanent --add-port=8080/tcp
firewall-cmd --reload
# 同时在腾讯云控制台 → 防火墙 → 放行 8080/TCP
```

### 备案 + HTTPS（备案完成后）

```bash
# 安装 Nginx
yum install -y epel-release nginx

# 配置反向代理（详见运维手册第 8.2 节）
# 申请免费 SSL（详见运维手册第 8.3 节）
certbot --nginx -d xlhuzhu.cn -d www.xlhuzhu.cn
```

完整部署流程见 **[`运维手册.pdf`](./学生成绩管理系统-运维手册.pdf)** 第二章与第八章。

---

## API 设计

### 认证

| 方法 | 路径 | 说明 | 权限 |
|------|------|------|------|
| POST | `/api/auth/login` | 登录获取 JWT | 公开 |
| POST | `/api/auth/change-password` | 修改密码 | 已登录 |
| GET | `/api/auth/me` | 当前用户信息 | 已登录 |

### 学生（学籍）

| 方法 | 路径 | 说明 | 权限 |
|------|------|------|------|
| GET | `/api/students` | 学生列表（分页/筛选/搜索） | teacher+ |
| POST | `/api/students` | 新建学生 | teacher+ |
| PUT | `/api/students/:id` | 修改学生（乐观锁） | teacher+ |
| DELETE | `/api/students/:id` | 删除学生（级联清理） | admin |
| POST | `/api/students/batch-delete` | 批量删除 | admin |

### 成绩

| 方法 | 路径 | 说明 | 权限 |
|------|------|------|------|
| GET | `/api/scores` | 成绩列表 | 全部（学生仅看自己） |
| POST | `/api/scores` | 录入成绩 | teacher+ |
| PUT | `/api/scores/:id` | 编辑成绩 | teacher+ |
| DELETE | `/api/scores/:id` | 删除成绩 | teacher+ |
| POST | `/api/scores/batch-import` | Excel 批量导入 | teacher+ |

### 仪表盘

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/analytics/overview` | 总览统计 |
| GET | `/api/analytics/subject-avg` | 各科平均分 |
| GET | `/api/analytics/class-rank` | 班级排名 |
| GET | `/api/analytics/level-dist` | 等级分布 |
| GET | `/api/analytics/top10` | TOP10 排行 |

### 用户管理（admin）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/users` | 用户列表 |
| POST | `/api/users` | 新建用户 |
| PUT | `/api/users/:id` | 修改用户 |
| POST | `/api/users/:id/reset-password` | 重置密码 |
| DELETE | `/api/users/:id` | 删除用户 |

### 操作日志（admin）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/logs` | 日志列表（分页 + 筛选） |
| GET | `/api/logs/anomalies` | 异常行为聚合 |

### 完整字段、错误码、限流策略详见 [`server/src/routes/`](./server/src/routes) 各路由文件。

---

## 数据库设计

### ER 图（核心 5 张表）

```
┌─────────────┐      ┌──────────────┐      ┌─────────────┐
│   users     │      │  students    │      │  scores     │
├─────────────┤      ├──────────────┤  1..N├─────────────┤
│ id          │      │ id           │◀─────│ id          │
│ username    │      │ student_no   │      │ student_no  │
│ password_h  │      │ name         │      │ exam_name   │
│ role        │      │ class_name   │      │ chinese     │
│ student_no  │─────▶│ ...          │      │ math        │
│ ...         │ 1..1 │ id_card      │      │ english     │
└─────────────┘      │ version      │      │ ...         │
                     └──────────────┘      └─────────────┘
                            │
                            │ 1..N
                            ▼
                     ┌──────────────┐      ┌─────────────────┐
                     │ attachments  │      │ operation_logs  │
                     ├──────────────┤      ├─────────────────┤
                     │ id           │      │ id              │
                     │ student_id   │      │ user_id         │
                     │ file_name    │      │ action          │
                     │ file_path    │      │ target_type     │
                     │ file_size    │      │ ip / user_agent │
                     │ file_type    │      │ details (JSON)  │
                     └──────────────┘      │ created_at      │
                                           └─────────────────┘
```

### 索引清单（17 个）

```sql
-- 用户表
CREATE UNIQUE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_role ON users(role);

-- 学生表
CREATE UNIQUE INDEX idx_students_no ON students(student_no);
CREATE INDEX idx_students_class ON students(class_name);
CREATE INDEX idx_students_idcard ON students(id_card);
CREATE INDEX idx_students_name ON students(name);

-- 成绩表
CREATE INDEX idx_scores_student ON scores(student_no);
CREATE INDEX idx_scores_exam ON scores(exam_name, exam_date);
CREATE INDEX idx_scores_total ON scores(total_score DESC);
CREATE INDEX idx_scores_avg ON scores(avg_score DESC);

-- 操作日志（高频查询）
CREATE INDEX idx_logs_user_time ON operation_logs(user_id, created_at DESC);
CREATE INDEX idx_logs_action ON operation_logs(action);
CREATE INDEX idx_logs_status ON operation_logs(status);
CREATE INDEX idx_logs_ip_time ON operation_logs(ip, created_at DESC);

-- 附件
CREATE INDEX idx_attachments_stu ON attachments(student_id);

-- 配置（学科/等级版本号管理）
CREATE INDEX idx_subjects_order ON subjects(sort_order);
CREATE INDEX idx_levels_min ON levels(min_score DESC);
```

### WAL 模式 + 性能优化

```javascript
// db/index.js
db.pragma('journal_mode = WAL');           // 并发读写
db.pragma('synchronous = NORMAL');         // 平衡安全与速度
db.pragma('cache_size = -32000');          // 32MB 内存缓存
db.pragma('temp_store = MEMORY');
db.pragma('mmap_size = 268435456');        // 256MB 内存映射
```

---

## 项目目录

```
学生成绩管理系统-终极版/
├── README.md                              ⭐ 本文件
├── 学生成绩管理系统-运维手册.pdf          ⭐ 53KB 完整运维手册
├── DEPLOY.md                              详细部署文档
├── generate_manual.py                     PDF 生成脚本（可重新生成手册）
│
├── server/                                后端
│   ├── package.json
│   ├── .env.example                       环境变量模板
│   ├── .gitignore
│   ├── src/
│   │   ├── server.js                      Express 入口
│   │   ├── db/
│   │   │   ├── index.js                   SQLite 连接
│   │   │   ├── init.js                    建表 + 索引
│   │   │   └── seed.js                    示例数据
│   │   ├── middleware/
│   │   │   ├── auth.js                    JWT + 角色权限
│   │   │   ├── rateLimit.js               三级限流
│   │   │   └── errorHandler.js            统一错误处理
│   │   ├── routes/
│   │   │   ├── auth.js                    认证
│   │   │   ├── users.js                   用户管理
│   │   │   ├── students.js                学籍
│   │   │   ├── scores.js                  成绩（含批量）
│   │   │   ├── configs.js                 学科/等级配置
│   │   │   ├── analytics.js               仪表盘统计
│   │   │   ├── attachments.js             附件
│   │   │   └── logs.js                    操作日志/异常
│   │   └── utils/
│   │       ├── cache.js                   LRU + TTL 缓存
│   │       ├── logger.js                  操作日志记录
│   │       └── helpers.js                 工具函数
│   └── scripts/
│       ├── backup-db.sh                   ⭐ 数据库自动备份脚本
│       └── restore-db.sh                  ⭐ 数据库恢复脚本
│
└── client/                                前端
    ├── login.html                         登录页（三角色 Tab）
    ├── index.html                         主页（5 大模块）
    ├── styles.css                         统一样式
    ├── api.js                             API 客户端 + Token 管理
    ├── app.js                             核心逻辑
    ├── app2.js                            CRUD/附件/Excel/学生选择器
    ├── dashboard.js                       仪表盘 Chart.js
    └── users-logs.js                      用户管理 + 日志
```

---

## 运维手册

📘 **[学生成绩管理系统-运维手册.pdf](./学生成绩管理系统-运维手册.pdf)**（53 KB，约 25 页）

| 章节 | 内容 |
|------|------|
| 一、系统概览 | 架构图、技术栈、角色账号 |
| 二、日常运维 | PM2 命令速查、健康检查脚本 |
| 三、故障排查 | 网站打不开 / 进程异常 / DB 错误 / 性能问题 |
| 四、备份恢复 | 手动 + cron 自动备份、恢复 SOP |
| 五、升级发布 | 代码更新流程、数据库迁移、回滚预案 |
| 六、安全加固 | 12 项安全清单、密码与密钥、防火墙 |
| 七、监控日志 | 监控指标、日志位置、告警方案 |
| 八、备案 + HTTPS | 备案流程、Nginx 配置、SSL 证书 |
| 附录 A | 21 条常用命令速查 |
| 附录 B | 默认账号、初始数据、索引清单 |
| 附录 C | 紧急情况 P0~P3 SOP、关键资源清单 |

---

## 开发历程

本项目从一个简单的 LocalStorage 单机版逐步演进为生产级全栈应用，完整经历了 **8 次重大迭代**：

| 版本 | 主题 | 关键变化 |
|------|------|----------|
| v1.0 | 学生信息基础 CRUD | LocalStorage 存储、原生 JS、响应式布局 |
| v2.0 | 切换为成绩管理 | 9 门学科、Excel 导入导出、统计分析 |
| v3.0 | 多场景适配 | 学科自定义、等级规则、身份证 + 附件（IndexedDB） |
| v3.1 | UI + 数据完善 | 表格横排修复、56 条真实示例数据、等级区间映射 |
| v3.2 | 学生选择器 | 多条件模糊搜索 + 键盘导航 + 高亮 |
| **v4.0** | **全栈重构** | **Express + SQLite + JWT + 三角色 + 仪表盘 + 操作日志** |
| v4.1 | 上线腾讯云 | CentOS 7 兼容、PM2 守护、防火墙打通、外网访问 |
| v4.2 | 生产打磨 | 导出尊重筛选、备份脚本、运维手册 PDF |

### 技术决策的取舍

| 决策点 | 选择 | 原因 |
|--------|------|------|
| 数据库 | SQLite vs MySQL | 2GB 服务器内存有限，SQLite 单文件零依赖 |
| 前端构建 | 原生 vs Vue/React | 项目体量小，无构建工具学习/部署成本最低 |
| 鉴权方案 | JWT vs Session | 无状态、易于水平扩展、跨域友好 |
| 进程管理 | PM2 vs systemd | PM2 提供监控/日志/自动重启一体化 |
| Node 版本 | 16 vs 18 | CentOS 7 glibc 2.17 不支持 Node 18 |
| sqlite3 版本 | 8.5.0 vs 11.x | 11.x 需要 g++ 14，CentOS 7 默认 4.8 |

---

## 项目数据

| 维度 | 数据 |
|------|------|
| **代码总量** | ~6500 行（后端 ~2500 + 前端 ~3500 + 文档 ~500） |
| **后端文件数** | 18 个 .js 文件（含 8 个路由 + 中间件 + 工具） |
| **前端文件数** | 8 个文件（HTML × 2 + JS × 5 + CSS × 1） |
| **API 端点数** | 32 个 RESTful 接口 |
| **数据库表** | 8 张（users, students, scores, attachments, subjects, levels, configs, operation_logs） |
| **数据库索引** | 17 个 B-tree 索引 |
| **前端依赖** | 仅 2 个 CDN（Chart.js + SheetJS） |
| **后端依赖** | 9 个生产依赖 |
| **首屏加载** | < 1 秒，资源 < 200KB |
| **API 响应** | 平均 < 50ms（含 LRU 缓存） |

---

## 简历可写要点（中文版）

> 适合放在**项目经历 / 个人作品**栏目，按 STAR 法则组织。

### 项目名称
**学生成绩管理系统（全栈版）** ｜ 个人项目 ｜ 2026.05

### 项目背景（Situation）
为高中 / 大学场景设计的全栈学生成绩管理系统，支持成绩录入、学籍归档、可视化分析、Excel 批量处理、附件管理、三角色权限分离与全量操作审计。

### 技术栈（Technology）
**前端**：原生 HTML/CSS/JS（零构建）+ Chart.js + SheetJS  
**后端**：Node.js 16 + Express + SQLite (better-sqlite3) + JWT + bcrypt  
**部署**：腾讯云轻量服务器（CentOS 7）+ PM2 + 三层防火墙

### 核心贡献（Action）
1. **架构设计**：从 LocalStorage 单机版重构为前后端分离全栈应用，独立完成 8 个路由模块、3 个中间件、7 张数据库表设计与 17 个 B-tree 索引规划
2. **性能优化**：实现 LRU+TTL 多级缓存、SQLite WAL 并发模式、索引覆盖高频查询，平均 API 响应 < 50ms
3. **安全加固**：JWT 短期 token + bcrypt 哈希 + 三级限流（防爆破）+ Helmet 安全头 + 版本号乐观锁防并发覆盖
4. **可观测**：完整的操作审计日志（用户/IP/UA/详情入库）+ 异常行为聚合（登录爆破排行、错误用户、7 天趋势）
5. **角色权限**：管理员 / 教师 / 学生三级权限，路由级中间件 + 前端视图分离，学生只能访问自己的数据
6. **生产运维**：CentOS 7 老 glibc 兼容部署（devtoolset-9 + better-sqlite3 8.5）、PM2 守护进程、自动备份脚本（cron + sqlite3 在线热备 + 30 天滚动）、53 KB 完整运维手册 PDF

### 业务亮点
- 学科 / 等级 / 字段全部可视化配置，支持高中（150 分制）和大学（100 分制）一键预设
- 学生选择器支持「学号 + 姓名 + 班级 + 身份证后 6 位」多条件模糊搜索 + 键盘导航
- 导出 Excel 智能尊重当前筛选条件，文件名自带筛选标签
- 附件支持任意格式上传（图片/视频/PDF/文档），图片/视频 / PDF 在线预览
- 可视化仪表盘 4 张 Chart.js 图表 + TOP10 排行榜，角色感知数据范围

### 成果（Result）
- 上线运行：http://gradehub.site/login.html
- 系统已稳定运行，初始内置 56 条学生 + 56 条成绩 + 13 个测试账号
- 完整的运维文档（部署 + 备份 + 故障排查 + 安全加固 + 备案/HTTPS 指南）
- 经历 8 次大版本迭代，所有核心功能均经过实际验证

---

## License

MIT License - 自由使用、修改、商用，保留版权声明即可。

---

## 致谢

本项目使用了以下优秀的开源项目，向作者们致敬：

- [Express](https://expressjs.com/)
- [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)
- [Chart.js](https://www.chartjs.org/)
- [SheetJS](https://sheetjs.com/)
- [PM2](https://pm2.keymetrics.io/)

---

## 更新日志

### v1.1 (2026-05-19) — 域名与生产化升级
- 🌐 **域名上线**：购入 `gradehub.site`，所有文档链接更新（IP+端口 → 域名）
- 🔒 **HTTPS 启用**：Let's Encrypt 免费证书，HTTP 自动 301 跳转 HTTPS
- 🛡️ **生产加固**：宝塔 Nginx 反向代理 80→8080，安全头 + 真实 IP 透传
- 🚑 **自愈机制**：PM2 内存上限自动重启（800MB） + cron 每分钟健康检查 + firewalld 规则永久化
- 📊 **导出优化**：Excel 导出尊重当前筛选条件，文件名带筛选标识
- 📅 **动态版权**：登录页/主页版权年份改为 `new Date().getFullYear()`，永不过期
- 🚫 **禁缓存**：HTML 文件加 meta 标签防止浏览器缓存陈旧 UI
- 🧪 **故障演练**：firewalld 规则丢失导致的 502 已根治，故障排查流程已沉淀到运维手册

### v1.0 (2026-05-15) — 全栈版上线
- 完成 v3 单机版到全栈版的重构
- 后端：Express + SQLite + JWT + 三角色权限
- 前端：登录页、仪表盘、用户管理、操作日志查看
- 部署：腾讯云轻量服务器 CentOS 7，PM2 守护进程
- 文档：28KB README + 54KB 运维手册 PDF

---

<p align="center">
  <i>用心做产品，认真做运维。</i><br/>
  <i>Made with ❤️ in 2026</i>
</p>
