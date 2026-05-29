# -*- coding: utf-8 -*-
"""学生成绩管理系统 - 运维手册 PDF 生成（紧凑版）"""
import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, PageBreak, Table, TableStyle
)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.cidfonts import UnicodeCIDFont

pdfmetrics.registerFont(UnicodeCIDFont('STSong-Light'))
CN = 'STSong-Light'

# 样式
S = lambda **k: ParagraphStyle('s', **({'fontName':CN}|k))
title  = S(fontSize=26, leading=34, alignment=TA_CENTER, textColor=colors.HexColor('#1e293b'), spaceAfter=10)
sub    = S(fontSize=12, leading=18, alignment=TA_CENTER, textColor=colors.HexColor('#64748b'), spaceAfter=20)
h1     = S(fontSize=20, leading=26, textColor=colors.HexColor('#6366f1'), spaceBefore=18, spaceAfter=10, keepWithNext=True)
h2     = S(fontSize=15, leading=22, textColor=colors.HexColor('#1e293b'), spaceBefore=14, spaceAfter=6, keepWithNext=True)
h3     = S(fontSize=12, leading=18, textColor=colors.HexColor('#334155'), spaceBefore=10, spaceAfter=4, keepWithNext=True)
body   = S(fontSize=10, leading=16, alignment=TA_JUSTIFY, textColor=colors.HexColor('#1e293b'), spaceAfter=4)
note   = S(fontSize=9.5, leading=15, textColor=colors.HexColor('#475569'), backColor=colors.HexColor('#f1f5f9'),
           borderPadding=8, borderColor=colors.HexColor('#cbd5e1'), borderWidth=0.5, spaceBefore=4, spaceAfter=8)
warn   = S(fontSize=9.5, leading=15, textColor=colors.HexColor('#78350f'), backColor=colors.HexColor('#fef3c7'),
           borderPadding=8, borderColor=colors.HexColor('#f59e0b'), borderWidth=0.5, spaceBefore=4, spaceAfter=8)
danger = S(fontSize=9.5, leading=15, textColor=colors.HexColor('#7f1d1d'), backColor=colors.HexColor('#fee2e2'),
           borderPadding=8, borderColor=colors.HexColor('#ef4444'), borderWidth=0.5, spaceBefore=4, spaceAfter=8)
code_s = S(fontName='Courier', fontSize=8.5, leading=12, textColor=colors.HexColor('#0f172a'),
           backColor=colors.HexColor('#f8fafc'), borderPadding=8, borderColor=colors.HexColor('#cbd5e1'),
           borderWidth=0.5, spaceBefore=4, spaceAfter=8)

def P(t, st=body): return Paragraph(t, st)
def H1(t): return P(t, h1)
def H2(t): return P(t, h2)
def H3(t): return P(t, h3)
def NOTE(t): return P('<b>【提示】</b> '+t, note)
def WARN(t): return P('<b>【警告】</b> '+t, warn)
def DANGER(t): return P('<b>【危险】</b> '+t, danger)
def CODE(t):
    safe = t.replace('&','&amp;').replace('<','&lt;').replace('>','&gt;').replace('\n','<br/>')
    return Paragraph(f'<font face="Courier" size="8.5">{safe}</font>', code_s)

def TBL(data, widths=None, header_color='#6366f1'):
    n = len(data[0])
    if widths is None:
        widths = [17*cm/n]*n
    t = Table(data, colWidths=widths, repeatRows=1)
    t.setStyle(TableStyle([
        ('FONT',(0,0),(-1,-1),CN,9),
        ('BACKGROUND',(0,0),(-1,0),colors.HexColor(header_color)),
        ('TEXTCOLOR',(0,0),(-1,0),colors.white),
        ('FONTSIZE',(0,0),(-1,0),10),
        ('ALIGN',(0,0),(-1,0),'CENTER'),
        ('ALIGN',(0,1),(-1,-1),'LEFT'),
        ('VALIGN',(0,0),(-1,-1),'MIDDLE'),
        ('TOPPADDING',(0,0),(-1,-1),6),
        ('BOTTOMPADDING',(0,0),(-1,-1),6),
        ('LEFTPADDING',(0,0),(-1,-1),8),
        ('RIGHTPADDING',(0,0),(-1,-1),8),
        ('GRID',(0,0),(-1,-1),0.5,colors.HexColor('#cbd5e1')),
        ('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#f8fafc')]),
    ]))
    return t

def hf(canvas, doc):
    canvas.saveState()
    canvas.setFont(CN,8); canvas.setFillColor(colors.HexColor('#94a3b8'))
    canvas.drawString(2*cm, A4[1]-1.2*cm, '学生成绩管理系统 · 运维手册')
    canvas.drawRightString(A4[0]-2*cm, A4[1]-1.2*cm, 'v1.0 · 全栈版')
    canvas.line(2*cm, A4[1]-1.4*cm, A4[0]-2*cm, A4[1]-1.4*cm)
    canvas.line(2*cm, 1.6*cm, A4[0]-2*cm, 1.6*cm)
    canvas.drawString(2*cm, 1.1*cm, '腾讯云轻量服务器部署版')
    canvas.drawCentredString(A4[0]/2, 1.1*cm, f'第 {doc.page} 页')
    canvas.drawRightString(A4[0]-2*cm, 1.1*cm, 'gradehub.site')
    canvas.restoreState()

story = []

# ===== 封面 =====
story += [Spacer(1,4*cm), P('学生成绩管理系统', title), P('运维手册', title), Spacer(1,0.3*cm),
          P('Operation &amp; Maintenance Manual', sub), Spacer(1,1.2*cm)]
cover = [['项目名称','学生成绩管理系统（全栈版）'],
         ['版本号','v1.0'],
         ['部署环境','腾讯云轻量应用服务器 · CentOS 7.6'],
         ['服务器 IP','119.91.112.109'],
         ['公网地址','http://gradehub.site/login.html'],
         ['域名','gradehub.site ✅ 已启用'],
         ['技术栈','Node.js 16 + Express + SQLite + JWT'],
         ['进程管理','PM2（守护进程 + 开机自启）'],
         ['文档生成','2026-05-15']]
ct = Table(cover, colWidths=[4*cm,12*cm])
ct.setStyle(TableStyle([
    ('FONT',(0,0),(-1,-1),CN,10),
    ('BACKGROUND',(0,0),(0,-1),colors.HexColor('#f1f5f9')),
    ('TEXTCOLOR',(0,0),(0,-1),colors.HexColor('#475569')),
    ('ALIGN',(0,0),(0,-1),'RIGHT'),
    ('TOPPADDING',(0,0),(-1,-1),8),('BOTTOMPADDING',(0,0),(-1,-1),8),
    ('LEFTPADDING',(0,0),(-1,-1),12),('RIGHTPADDING',(0,0),(-1,-1),12),
    ('LINEBELOW',(0,0),(-1,-2),0.5,colors.HexColor('#e2e8f0')),
    ('BOX',(0,0),(-1,-1),0.8,colors.HexColor('#cbd5e1')),
]))
story += [ct, Spacer(1,2*cm),
          P('<para alignment="center"><font color="#94a3b8" size="9">本手册涵盖系统架构、运维命令、故障排查、备份恢复、安全加固等核心运维场景。</font></para>'),
          PageBreak()]

# ===== 目录 =====
story += [H1('目录'), Spacer(1,0.4*cm)]
toc = [
    ('一、系统概览','3'),('  1.1 架构图','3'),('  1.2 技术栈与端口','4'),('  1.3 角色与账号','4'),
    ('二、日常运维','5'),('  2.1 登录服务器','5'),('  2.2 PM2 命令速查','5'),('  2.3 服务状态查看','6'),
    ('三、故障排查','7'),('  3.1 网站打不开','7'),('  3.2 服务进程异常','8'),('  3.3 数据库错误','8'),('  3.4 性能问题','9'),
    ('四、数据备份与恢复','10'),('  4.1 手动备份','10'),('  4.2 自动备份配置','10'),('  4.3 数据恢复','11'),
    ('五、升级与发布','12'),('  5.1 代码更新流程','12'),('  5.2 数据库迁移','12'),('  5.3 回滚预案','13'),
    ('六、安全加固','14'),('  6.1 安全检查清单','14'),('  6.2 密码与密钥','14'),('  6.3 防火墙与端口','15'),
    ('七、监控与日志','16'),('  7.1 监控指标','16'),('  7.2 日志位置','16'),('  7.3 告警建议','17'),
    ('八、备案与 HTTPS','18'),('  8.1 域名备案','18'),('  8.2 Nginx 反向代理','18'),('  8.3 SSL 证书','19'),
    ('附录 A：常用命令速查','20'),('附录 B：默认账号与初始数据','21'),('附录 C：紧急情况处理','22'),
]
toc_data = [[P(item, S(fontSize=11,leading=20)), P(f'<para alignment="right">{pg}</para>', S(fontSize=11,leading=20))] for item,pg in toc]
toc_t = Table(toc_data, colWidths=[14.5*cm,1.5*cm])
toc_t.setStyle(TableStyle([('TOPPADDING',(0,0),(-1,-1),2),('BOTTOMPADDING',(0,0),(-1,-1),2),
                           ('LINEBELOW',(0,0),(-1,-1),0.3,colors.HexColor('#e2e8f0'))]))
story += [toc_t, PageBreak()]

# ===== 一、系统概览 =====
story += [H1('一、系统概览'), H2('1.1 架构图'),
          P('系统采用前后端分离架构，前端为静态资源由 Express 直接托管，所有数据通过 RESTful API 与后端交互；'
            '后端使用 SQLite 嵌入式数据库存储数据，附件存储于服务器本地 uploads 目录。')]

arch = """┌──────────────────────────────────────────────────────┐
│             用户浏览器 (Chrome / Edge / Safari)      │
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
│  │    └─ Node.js 16.20.2 (Express)                │  │
│  │       ├─ JWT 鉴权 / 限流 / LRU 缓存            │  │
│  │       └─ 操作日志中间件                        │  │
│  └────────────────────────────────────────────────┘  │
│         ┌─────────────┼──────────────┐                │
│         ▼             ▼              ▼                │
│   ┌─────────┐  ┌────────────┐  ┌──────────┐          │
│   │ SQLite  │  │ uploads/   │  │ PM2 日志 │          │
│   │ WAL+索引│  │ 附件文件   │  │ 操作日志 │          │
│   └─────────┘  └────────────┘  └──────────┘          │
└──────────────────────────────────────────────────────┘"""
story += [CODE(arch),
          NOTE('所有服务都跑在<b>同一台服务器</b>（119.91.112.109）的 8080 端口上。前端静态资源由 Express 提供，无需单独部署 Nginx。备案后建议加 Nginx 反向代理 + HTTPS。'),
          PageBreak()]

# 1.2
story += [H2('1.2 技术栈与端口')]
stack = [['层级','技术','版本','说明'],
         ['前端','HTML5 + CSS3 + JS','原生','无构建工具'],
         ['前端','Chart.js','4.4.0','仪表盘图表'],
         ['前端','SheetJS (xlsx)','0.18.5','Excel 导入导出'],
         ['后端','Node.js','16.20.2','运行时'],
         ['后端','Express','4.x','Web 框架'],
         ['后端','better-sqlite3','8.5.0','SQLite 驱动'],
         ['后端','jsonwebtoken','9.x','JWT 鉴权'],
         ['后端','bcryptjs','2.x','密码哈希'],
         ['后端','multer','1.x','附件上传'],
         ['后端','helmet','7.1','HTTP 头安全'],
         ['数据库','SQLite','3.x','WAL + 17 索引'],
         ['进程管理','PM2','最新','守护进程']]
story += [TBL(stack, [2*cm,5*cm,2.5*cm,6.5*cm])]

# 1.3
story += [H2('1.3 角色与账号')]
acc = [['角色','默认账号','初始密码','可见模块'],
       ['管理员','admin','admin123','全部模块（含用户/日志/设置）'],
       ['教师','teacher','teacher123','仪表盘 / 成绩 / 学籍'],
       ['学生','stu20240001 ~ stu20240010','student123','仪表盘 / 成绩（仅自己）']]
story += [TBL(acc, [2*cm,4*cm,3*cm,7*cm]),
          DANGER('<b>首次登录后必须修改 admin 默认密码！</b><br/>修改方式：登录后右上角用户菜单 → 修改密码。'),
          PageBreak()]

# ===== 二、日常运维 =====
story += [H1('二、日常运维'), H2('2.1 登录服务器'),
          P('登录服务器有 3 种方式，按推荐顺序：'),
          H3('方式 1：腾讯云 OrcaTerm 网页终端（推荐）'),
          P('腾讯云控制台 → 实例详情 → 顶部「登录」按钮 → 自动以 root 登入。不需要密码，且即使 SSH 异常也能登入修复。'),
          H3('方式 2：本地 SSH 命令行'),
          CODE('ssh root@119.91.112.109\n# 输入密码后进入'),
          H3('方式 3：SSH 密钥免密（一次配置永久）'),
          CODE('# 1) 本地生成密钥\nssh-keygen -t ed25519 -f ~/.ssh/sms_deploy_key -N ""\n\n'
               '# 2) 公钥添加到服务器\ncat ~/.ssh/sms_deploy_key.pub | ssh root@119.91.112.109 \\\n'
               '  "mkdir -p ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"\n\n'
               '# 3) 之后免密登录\nssh -i ~/.ssh/sms_deploy_key root@119.91.112.109'),
          WARN('SSH 密钥登录失败？检查 /etc/ssh/sshd_config 是否有 <b>PermitRootLogin yes</b> 和 <b>PubkeyAuthentication yes</b>，且 <b>/root</b> 权限为 700。修改后 systemctl reload sshd。')]

# 2.2
story += [H2('2.2 PM2 命令速查')]
pm2 = [['命令','作用'],
       ['pm2 status','查看所有进程状态'],
       ['pm2 logs sms','实时查看日志（Ctrl+C 退出）'],
       ['pm2 logs sms --lines 100','查看最近 100 行日志'],
       ['pm2 logs sms --err','只看错误日志'],
       ['pm2 restart sms','重启服务（零停机）'],
       ['pm2 stop sms','停止服务'],
       ['pm2 start sms','启动已停止的服务'],
       ['pm2 monit','可视化监控（CPU、内存、日志）'],
       ['pm2 save','保存进程列表（用于开机自启）'],
       ['pm2 reload sms','热重载（生产推荐）'],
       ['pm2 describe sms','查看详细配置']]
story += [TBL(pm2, [6.5*cm,10.5*cm])]

# 2.3
story += [H2('2.3 服务状态查看'),
          P('快速判断系统是否健康，建议每周做一次：'),
          CODE('# 1. 检查 PM2 进程\npm2 status\n\n'
               '# 2. API 健康检查\ncurl http://localhost:8080/api/health\n\n'
               '# 3. 端口监听\nss -tlnp | grep 8080\n\n'
               '# 4. 磁盘使用\ndf -h /opt\n\n'
               '# 5. 内存\nfree -m\n\n'
               '# 6. 数据库大小\ndu -h /opt/student-management-fullstack/server/data/sms.db'),
          PageBreak()]

# ===== 三、故障排查 =====
story += [H1('三、故障排查'), P('本章按"症状 → 原因 → 解决"组织，每个场景独立闭环。'),
          H2('3.1 网站打不开')]
trouble = [['症状','可能原因','排查命令','解决办法'],
           ['浏览器超时','云防火墙未放行','telnet 119.91.112.109 8080','控制台 → 防火墙 → 放行 8080'],
           ['浏览器超时','系统防火墙未放行','firewall-cmd --list-ports','firewall-cmd --add-port=8080/tcp --permanent'],
           ['连接被拒','PM2 进程挂了','pm2 status','pm2 restart sms'],
           ['502/504','后端崩溃中','pm2 logs sms --err','看错误并修复'],
           ['500 错误','数据库锁/损坏','sqlite3 sms.db "PRAGMA integrity_check"','从备份恢复'],
           ['页面白屏','前端资源缺失','ls /opt/.../client/','检查 index.html 是否存在'],
           ['登录失败','JWT_SECRET 改了','查看 .env','统一 JWT_SECRET 后重启']]
story += [TBL(trouble, [3*cm,3.5*cm,5*cm,5.5*cm]),
          H3('一键诊断脚本'),
          CODE('#!/bin/bash\n'
               'echo "=== PM2 ===" && pm2 status\n'
               'echo "=== 端口 ===" && ss -tlnp | grep 8080\n'
               'echo "=== 健康 ===" && curl -s http://localhost:8080/api/health\n'
               'echo "=== 防火墙 ===" && firewall-cmd --list-ports\n'
               'echo "=== 错误 ===" && pm2 logs sms --err --lines 20 --nostream\n'
               'echo "=== 磁盘 ===" && df -h /opt\n'
               'echo "=== 内存 ===" && free -m'),
          PageBreak()]

# 3.2
story += [H2('3.2 服务进程异常'),
          H3('场景 A：进程频繁重启'),
          P('PM2 status 中 ↺ 数字快速增长，说明程序持续崩溃。'),
          CODE('pm2 logs sms --err --lines 100\n\n'
               '# 常见错误及处理：\n'
               '# - "EADDRINUSE" → 端口被占用：ss -tlnp | grep 8080 找到并 kill\n'
               '# - "SQLITE_BUSY" → 数据库被锁：pm2 stop && rm sms.db-shm sms.db-wal && pm2 start\n'
               '# - "Cannot find module" → 依赖丢失：npm install --production\n'
               '# - "Out of memory" → 内存不足：升级服务器规格'),
          H3('场景 B：进程是 stopped 状态'),
          CODE('pm2 start sms\n# 如果失败：\npm2 delete sms\ncd /opt/student-management-fullstack/server\npm2 start src/server.js --name sms\npm2 save'),
          H3('场景 C：服务器重启后服务未启动'),
          CODE('# 检查 PM2 开机自启\nsystemctl status pm2-root\n\n# 未配置时：\npm2 startup systemd -u root --hp /root\n# 复制输出的 sudo 命令再执行一次\npm2 save')]

# 3.3
story += [H2('3.3 数据库错误')]
dberr = [['错误信息','原因','解决办法'],
         ['SQLITE_BUSY','并发写冲突','WAL 已配置，重试。频繁出现说明事务过长'],
         ['SQLITE_LOCKED','WAL 文件残留','停服后删除 *-shm/*-wal 再启动'],
         ['SQLITE_CORRUPT','数据库损坏','从备份恢复（见 4.3）'],
         ['no such table','初始化未跑','npm run init-db'],
         ['UNIQUE constraint','主键冲突','检查导入数据是否有重复学号'],
         ['NOT NULL','必填项缺失','检查表单或 API 请求体'],
         ['database disk full','磁盘满','df -h，清理日志后重启']]
story += [TBL(dberr, [4.5*cm,4.5*cm,8*cm]),
          H3('数据库完整性检查'),
          CODE('cd /opt/student-management-fullstack/server\nsqlite3 data/sms.db "PRAGMA integrity_check;"\n# 期望返回：ok'),
          PageBreak()]

# 3.4
story += [H2('3.4 性能问题'),
          H3('问题：API 响应变慢'),
          CODE('# 1. 看慢查询\npm2 logs sms | grep -E "[0-9]{4,}ms"\n\n'
               '# 2. 数据库大小\ndu -h /opt/.../data/sms.db\n\n'
               '# 3. 数据量大时定期 VACUUM\nsqlite3 data/sms.db "VACUUM; ANALYZE;"'),
          H3('问题：内存占用持续增长'),
          CODE('pm2 monit\nps -p $(pgrep -f sms) -o pid,vsz,rss,%mem,cmd\n\n# 超过 800MB 自动重启\npm2 restart sms --max-memory-restart 800M\npm2 save'),
          H3('问题：磁盘空间不足'),
          CODE('# 排查大文件\ndu -sh /opt/* | sort -h | tail -10\n\n'
               '# 清理 PM2 日志\npm2 flush\n\n'
               '# 清理旧备份\nfind /opt/sms-backups -name "*.gz" -mtime +60 -delete'),
          PageBreak()]

# ===== 四、数据备份与恢复 =====
story += [H1('四、数据备份与恢复'),
          DANGER('<b>数据备份是最重要的运维工作！</b>SQLite 一旦磁盘损坏或误操作，没有备份就等于数据永久丢失。建议至少：①每日自动备份 ②每月手动验证恢复 ③异地存档。'),
          H2('4.1 手动备份'),
          H3('方法 1：sqlite3 在线热备（推荐）'),
          CODE('cd /opt/student-management-fullstack/server\nBACKUP=/opt/sms-backups/sms_$(date +%Y%m%d_%H%M%S).db\nmkdir -p /opt/sms-backups\nsqlite3 data/sms.db ".backup \'$BACKUP\'"\ngzip -9 $BACKUP\nls -lh ${BACKUP}.gz'),
          P('<b>优点：</b>事务安全，热备时无需停服。'),
          H3('方法 2：直接复制文件'),
          CODE('cp data/sms.db /opt/sms-backups/sms_$(date +%Y%m%d_%H%M%S).db'),
          H3('方法 3：完整备份（含附件）'),
          CODE('cd /opt\ntar -czf sms-full-$(date +%Y%m%d).tar.gz student-management-fullstack/server/data/'),
          H2('4.2 自动备份配置'),
          P('系统提供 scripts/backup-db.sh 脚本，每日热备 + 压缩 + 自动清理 30 天前旧备份。'),
          H3('步骤 1：上传脚本（首次配置）'),
          CODE('mkdir -p /opt/student-management-fullstack/server/scripts\n# 把本地 backup-db.sh 上传到此目录\nchmod +x scripts/backup-db.sh\nyum install -y sqlite'),
          H3('步骤 2：测试运行'),
          CODE('bash /opt/student-management-fullstack/server/scripts/backup-db.sh\nls -lh /opt/sms-backups/'),
          H3('步骤 3：cron 定时任务（每日 3 点）'),
          CODE('crontab -e\n# 添加：\n0 3 * * * /bin/bash /opt/student-management-fullstack/server/scripts/backup-db.sh\n\ncrontab -l\nsystemctl status crond'),
          PageBreak()]

# 4.3
story += [H2('4.3 数据恢复'),
          WARN('恢复操作会<b>覆盖</b>当前数据库！务必先做安全备份再恢复。推荐使用 scripts/restore-db.sh，会自动备份当前数据库以便回滚。'),
          H3('方法 1：使用恢复脚本（推荐）'),
          CODE('cd /opt/student-management-fullstack/server/scripts\n\n# 列出可用备份\nbash restore-db.sh\n\n# 恢复指定备份\nbash restore-db.sh sms_20260514_030000.db.gz\n\n# 输入 yes 确认。脚本会自动：\n# 1) 停 PM2 → 2) 备份当前 → 3) 解压恢复\n# 4) 完整性检查 → 5) 重启 PM2'),
          H3('方法 2：手动恢复'),
          CODE('# 1. 停服务\npm2 stop sms\n\n# 2. 安全备份\ncp data/sms.db data/sms.db.before-$(date +%s)\n\n# 3. 解压\ngunzip -c /opt/sms-backups/sms_xxx.db.gz > data/sms.db.tmp\n\n# 4. 完整性检查\nsqlite3 data/sms.db.tmp "PRAGMA integrity_check;"\n\n# 5. 替换\nmv data/sms.db.tmp data/sms.db\nrm -f data/sms.db-wal data/sms.db-shm\n\n# 6. 启动\npm2 start sms'),
          H3('恢复后验证'),
          P('1. 浏览器登录 admin 账号<br/>2. 检查仪表盘统计数据<br/>3. 检查学生数量<br/>4. 检查最近成绩'),
          PageBreak()]

# ===== 五、升级与发布 =====
story += [H1('五、升级与发布'),
          H2('5.1 代码更新流程'),
          H3('方式 1：scp 上传 + 重启'),
          CODE('# 本地打包\ncd C:\\Users\\v_falgan\\Desktop\\AI搜索\nCompress-Archive -Path student-management-fullstack -DestinationPath sms-update.zip\n\n# 上传\nscp sms-update.zip root@119.91.112.109:/tmp/\n\n# 服务器：备份后替换\nssh root@119.91.112.109\ncd /opt\ncp -r student-management-fullstack student-management-fullstack.bak.$(date +%s)\nunzip -o /tmp/sms-update.zip -d /opt/\ncd student-management-fullstack/server\nnpm install --production  # 仅依赖变化时\npm2 restart sms\n\ncurl http://localhost:8080/api/health'),
          H3('方式 2：单文件热修复（小改动）'),
          P('前端 JS/CSS/HTML 修改后 Ctrl+F5 即可生效；后端 JS 修改后必须 pm2 restart sms。'),
          H2('5.2 数据库迁移'),
          P('当业务字段变更时（如新增成绩字段），需要做数据库迁移。'),
          CODE('# 1. 必须先备份！\nsqlite3 data/sms.db ".backup \'/opt/sms-backups/before-migrate-$(date +%s).db\'"\n\n# 2. 迁移 SQL（示例：加 email 字段）\nsqlite3 data/sms.db "ALTER TABLE students ADD COLUMN email TEXT;"\n\n# 3. 验证\nsqlite3 data/sms.db ".schema students"\n\n# 4. 重启\npm2 restart sms'),
          H2('5.3 回滚预案'),
          CODE('# 代码回滚\ncd /opt\nmv student-management-fullstack student-management-fullstack.bad\nmv student-management-fullstack.bak.<时间戳> student-management-fullstack\npm2 restart sms\n\n# 数据库回滚\nbash scripts/restore-db.sh sms_xxx.db.gz'),
          PageBreak()]

# ===== 六、安全加固 =====
story += [H1('六、安全加固'), H2('6.1 安全检查清单')]
sec = [['项目','当前','建议'],
       ['admin 默认密码已修改','⚠️ 待确认','首次登录立即改'],
       ['JWT_SECRET 强随机','✅ 64 位 hex','保持秘密'],
       ['服务器 root 密码强度','⚠️ 需检查','至少 16 位强密码'],
       ['SSH 密钥免密 + 禁用密码','⚠️ 待配置','PasswordAuthentication no'],
       ['防火墙最小化','✅ 仅 22/8080','不要开多余端口'],
       ['HTTPS 启用','❌ 暂未','备案后立即配 SSL'],
       ['操作日志开启','✅ 自动','定期审查异常'],
       ['限流机制开启','✅ 三级','已配置'],
       ['数据库定期备份','⚠️ 待 cron','每日凌晨自动'],
       ['敏感文件权限','✅ .env 600','不要 chmod 644'],
       ['依赖漏洞扫描','⚠️ 未做','定期 npm audit']]
story += [TBL(sec, [5.5*cm,4*cm,7.5*cm]),
          H2('6.2 密码与密钥'),
          H3('修改服务器 root 密码'),
          CODE('# 方式 1：腾讯云控制台 → 实例 → 重置密码（最稳）\n# 方式 2：SSH 进服务器后\npasswd'),
          H3('禁用 SSH 密码登录（仅密钥）'),
          CODE('# 仅在密钥已确认能用之后做！\nsed -i "s|^#*PasswordAuthentication.*|PasswordAuthentication no|" /etc/ssh/sshd_config\nsystemctl reload sshd'),
          H3('更换 JWT_SECRET'),
          CODE('cd /opt/student-management-fullstack/server\nNEW=$(openssl rand -hex 32)\nsed -i "s|^JWT_SECRET=.*|JWT_SECRET=$NEW|" .env\npm2 restart sms\n# 之前所有 token 立即失效'),
          PageBreak()]

# 6.3
story += [H2('6.3 防火墙与端口'),
          H3('查看当前规则'),
          CODE('firewall-cmd --list-all\nss -tlnp'),
          H3('添加/删除规则'),
          CODE('# 添加（永久）\nfirewall-cmd --permanent --add-port=443/tcp\nfirewall-cmd --reload\n\n# 删除\nfirewall-cmd --permanent --remove-port=8080/tcp\nfirewall-cmd --reload'),
          NOTE('腾讯云轻量服务器有<b>两层防火墙</b>：①云控制台安全组 ②本机 firewalld。两层都要放行才能从公网访问。')]

# ===== 七、监控与日志 =====
story += [H1('七、监控与日志'), H2('7.1 监控指标')]
mon = [['指标','正常范围','查看命令','异常处理'],
       ['CPU','< 70%','top / pm2 monit','看哪个进程吃 CPU'],
       ['内存可用','> 200MB','free -m','重启或加内存'],
       ['磁盘','< 80%','df -h','清理日志和旧备份'],
       ['Node 进程','< 500MB','pm2 monit','过高时重启'],
       ['进程重启','不应频繁','pm2 status','看 err 日志'],
       ['API P95','< 500ms','日志中找 ms','加索引/优化查询'],
       ['DB 大小','正常增长','du -h sms.db','过大时 VACUUM'],
       ['登录失败','< 5/小时','/api/logs/anomalies','可能在被爆破']]
story += [TBL(mon, [3.5*cm,3*cm,4.5*cm,6*cm]),
          H2('7.2 日志位置')]
logs = [['类型','路径','说明'],
        ['PM2 输出','~/.pm2/logs/sms-out.log','console.log 输出'],
        ['PM2 错误','~/.pm2/logs/sms-error.log','崩溃堆栈'],
        ['操作日志','data/sms.db (operation_logs 表)','所有写操作'],
        ['SSH 登录','/var/log/secure','登录成功/失败'],
        ['系统日志','/var/log/messages','系统事件'],
        ['cron','/var/log/cron','定时任务']]
story += [TBL(logs, [3*cm,6*cm,8*cm]),
          H3('日志查看技巧'),
          CODE('# 实时跟踪\ntail -f ~/.pm2/logs/sms-out.log\n\n# 过滤错误\ngrep -i "error\\|fail" ~/.pm2/logs/sms-error.log | tail -50\n\n# 操作日志\nsqlite3 data/sms.db "SELECT * FROM operation_logs ORDER BY id DESC LIMIT 20;"\n\n# 异常登录\nsqlite3 data/sms.db "SELECT ip, COUNT(*) FROM operation_logs WHERE action=\'login_fail\' AND created_at > datetime(\'now\',\'-1 day\') GROUP BY ip ORDER BY 2 DESC;"'),
          PageBreak()]

# 7.3
story += [H2('7.3 告警建议'),
          H3('方案 1：腾讯云监控（最简单）'),
          P('腾讯云控制台 → 云监控 → 告警策略：<br/>'
            '• CPU 使用率 &gt; 80% 持续 5 分钟<br/>'
            '• 内存使用率 &gt; 85%<br/>'
            '• 磁盘使用率 &gt; 90%<br/>'
            '• 公网出带宽 &gt; 2.5Mbps（你的带宽是 3Mbps）<br/>'
            '通知：短信 / 邮件 / 微信。'),
          H3('方案 2：自建脚本告警'),
          CODE('#!/bin/bash\n# /opt/scripts/health-check.sh\n'
               'if ! curl -fsS --max-time 5 http://localhost:8080/api/health > /dev/null; then\n'
               '  curl -X POST "https://oapi.dingtalk.com/robot/send?access_token=XXX" \\\n'
               '    -H "Content-Type: application/json" \\\n'
               '    -d \'{"msgtype":"text","text":{"content":"⚠️ SMS 服务异常！"}}\'\n'
               '  pm2 restart sms\nfi\n\n# crontab\n* * * * * /bin/bash /opt/scripts/health-check.sh')]

# ===== 八、备案与 HTTPS =====
story += [H1('八、备案与 HTTPS'),
          H2('8.1 域名备案流程'),
          P('域名 xlhuzhu.cn 注册商是腾讯云，可直接在控制台办理 ICP 备案：'),
          CODE('腾讯云控制台 → 备案 → 备案管理 → 申请新备案\n\n准备资料：\n  - 个人：身份证、域名证书、负责人手机/邮箱\n  - 企业：营业执照、法人身份证、域名证书\n\n审核流程：\n  腾讯云初审 (1-3 天) → 工信部审核 (3-20 天)\n  总周期：约 7-20 个工作日\n\n审核期间：\n  ✅ 网站可正常运行（IP 直连）\n  ❌ 不能用域名直接访问（域名会被拦截）'),
          H2('8.2 Nginx 反向代理'),
          P('备案后建议加 Nginx 反向代理（80/443 → 8080）。'),
          CODE('# 安装\nyum install -y epel-release && yum install -y nginx\n\n# 配置\ncat > /etc/nginx/conf.d/sms.conf << EOF\nserver {\n    listen 80;\n    server_name xlhuzhu.cn www.xlhuzhu.cn;\n    location / {\n        proxy_pass http://127.0.0.1:8080;\n        proxy_set_header Host $host;\n        proxy_set_header X-Real-IP $remote_addr;\n        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n        proxy_set_header X-Forwarded-Proto $scheme;\n    }\n    client_max_body_size 20M;\n}\nEOF\n\n# 启动\nsystemctl enable nginx && systemctl start nginx\nfirewall-cmd --permanent --add-port=80/tcp && firewall-cmd --reload\n# 腾讯云控制台 → 防火墙 → 添加 80/TCP'),
          PageBreak()]

# 8.3
story += [H2('8.3 申请免费 SSL 证书'),
          H3('方法 1：腾讯云免费证书（推荐）'),
          CODE('腾讯云控制台 → SSL 证书 → 申请免费证书\n  - 域名：xlhuzhu.cn\n  - 类型：免费 DV (TrustAsia)\n  - 验证：DNS 自动验证（一键完成）\n\n签发后下载 Nginx 版本 (.crt 和 .key)，上传到服务器。'),
          H3('方法 2：Let\'s Encrypt'),
          CODE('yum install -y certbot python2-certbot-nginx\ncertbot --nginx -d xlhuzhu.cn -d www.xlhuzhu.cn\n\n# 自动续期（90 天有效）\necho "0 2 * * 1 certbot renew --quiet" >> /etc/crontab'),
          H3('Nginx 启用 HTTPS'),
          CODE('server {\n    listen 443 ssl http2;\n    server_name xlhuzhu.cn;\n    ssl_certificate     /etc/nginx/ssl/xlhuzhu.cn.crt;\n    ssl_certificate_key /etc/nginx/ssl/xlhuzhu.cn.key;\n    ssl_protocols TLSv1.2 TLSv1.3;\n    location / { proxy_pass http://127.0.0.1:8080; }\n}\n\n# HTTP 强制跳转 HTTPS\nserver {\n    listen 80;\n    server_name xlhuzhu.cn;\n    return 301 https://$host$request_uri;\n}'),
          PageBreak()]

# ===== 附录 A =====
story += [H1('附录 A：常用命令速查')]
cmds = [['场景','命令'],
        ['服务状态','pm2 status'],
        ['重启服务','pm2 restart sms'],
        ['看实时日志','pm2 logs sms'],
        ['健康检查','curl http://localhost:8080/api/health'],
        ['手动备份','bash scripts/backup-db.sh'],
        ['列出备份','ls -lh /opt/sms-backups/'],
        ['CPU/内存','top  /  free -m'],
        ['磁盘','df -h'],
        ['端口占用','ss -tlnp | grep 8080'],
        ['防火墙','firewall-cmd --list-all'],
        ['登录尝试','tail -50 /var/log/secure | grep sshd'],
        ['进数据库','sqlite3 /opt/.../data/sms.db'],
        ['学生数','sqlite3 sms.db "SELECT COUNT(*) FROM students;"'],
        ['操作日志','sqlite3 sms.db "SELECT * FROM operation_logs ORDER BY id DESC LIMIT 10;"'],
        ['重载 Nginx','nginx -t && systemctl reload nginx'],
        ['SSL 有效期','openssl x509 -enddate -noout -in /etc/nginx/ssl/xxx.crt'],
        ['公网 IP','curl ifconfig.me'],
        ['同步时间','ntpdate -u pool.ntp.org'],
        ['关机','shutdown -h now（谨慎）'],
        ['重启','reboot（谨慎）']]
story += [TBL(cmds, [6*cm,11*cm]), PageBreak()]

# ===== 附录 B =====
story += [H1('附录 B：默认账号与初始数据'), H2('B.1 系统账号')]
acc2 = [['用户名','密码','角色','realname'],
        ['admin','admin123','admin','系统管理员'],
        ['teacher','teacher123','teacher','教师账号'],
        ['stu20240001','student123','student','关联学号 20240001'],
        ['stu20240002','student123','student','关联学号 20240002'],
        ['...','...','...','至 stu20240010']]
story += [TBL(acc2, [4*cm,3*cm,3*cm,7*cm]),
          H2('B.2 初始数据规模')]
init = [['表','记录数','说明'],
        ['users','13','admin/teacher + 10 学生 + 1 admin'],
        ['students','56','6 班级，男女混合，含身份证号'],
        ['scores','56','2024 春季期中考试，9 门学科'],
        ['subjects','9','语数英 150 + 理化生政史地 100'],
        ['levels','5','90/80/70/60/0 五级评定'],
        ['operation_logs','动态','所有写操作自动记录'],
        ['attachments','0','按需上传']]
story += [TBL(init, [4*cm,3*cm,10*cm]),
          H2('B.3 数据库索引')]
idx = [['索引','表','列','用途'],
       ['idx_users_username','users','username','登录查询'],
       ['idx_students_no','students','student_no','按学号查找'],
       ['idx_students_class','students','class_name','班级筛选'],
       ['idx_students_idcard','students','id_card','身份证查询'],
       ['idx_scores_student','scores','student_no','按学生查成绩'],
       ['idx_scores_total','scores','total_score','总分排序'],
       ['idx_logs_user_time','operation_logs','user_id, created_at','按用户查日志'],
       ['idx_logs_action','operation_logs','action','按操作类型筛选'],
       ['idx_attachments_stu','attachments','student_id','附件关联'],
       ['（其余 8 个）','','','覆盖排序、筛选、关联场景']]
story += [TBL(idx, [4.5*cm,3*cm,4*cm,5.5*cm]), PageBreak()]

# ===== 附录 C =====
story += [H1('附录 C：紧急情况处理流程'),
          H2('C.1 紧急情况分级')]
emerg = [['级别','描述','响应时限','示例'],
         ['P0 致命','完全不可用 / 数据丢失','立即处理','服务器宕机、数据库损坏'],
         ['P1 严重','核心功能不可用','1 小时内','无法登录、无法录入'],
         ['P2 一般','部分功能受影响','24 小时内','导出失败、附件无法上传'],
         ['P3 轻微','体验问题','一周内','界面错位、提示文案']]
story += [TBL(emerg, [2*cm,5*cm,3*cm,7*cm]),
          H2('C.2 P0/P1 应急 SOP'),
          H3('第 1 步（5 分钟内）：止损'),
          CODE('# A. 服务挂了 → 立即重启\npm2 restart sms\n\n# B. 数据库损坏 → 立即从备份恢复\nbash scripts/restore-db.sh <最近备份>\n\n# C. 被攻击 → 临时关端口\nfirewall-cmd --remove-port=8080/tcp\n\n# D. 服务器宕机 → 控制台重启实例'),
          H3('第 2 步（15 分钟内）：诊断'),
          CODE('pm2 logs sms --err --lines 100 > /tmp/incident-$(date +%s).log\nfree -m >> /tmp/incident-*.log\ndf -h >> /tmp/incident-*.log\nsqlite3 data/sms.db "PRAGMA integrity_check;" >> /tmp/incident-*.log\npm2 describe sms'),
          H3('第 3 步（1 小时内）：根因分析与修复'),
          P('常见根因：<br/>1. 代码 bug → 回滚<br/>2. 数据脏 → 从备份恢复<br/>3. 资源耗尽 → 升级服务器<br/>4. 被攻击 → 加 IP 黑名单 + WAF'),
          H3('第 4 步（事后）：复盘'),
          P('记录事件时间线、根因、修复过程、预防措施，更新本运维手册。'),
          H2('C.3 关键资源清单')]
res = [['资源','位置','备注'],
       ['服务器 SSH','root@119.91.112.109','密码已重置'],
       ['代码目录','/opt/student-management-fullstack/','生产代码'],
       ['数据库','/opt/.../server/data/sms.db','SQLite 单文件'],
       ['附件','/opt/.../server/data/uploads/','用户上传'],
       ['备份','/opt/sms-backups/','每日自动'],
       ['PM2 日志','~/.pm2/logs/','sms-out / sms-error'],
       ['腾讯云控制台','console.cloud.tencent.com/lighthouse','管理服务器'],
       ['域名管理','console.cloud.tencent.com/domain','DNSPod'],
       ['备案','console.cloud.tencent.com/beian','ICP 备案']]
story += [TBL(res, [3.5*cm,7.5*cm,6*cm]), PageBreak()]

# ===== 末页 =====
story += [Spacer(1,5*cm),
          P('<para alignment="center"><b><font size="18" color="#6366f1">感谢您的阅读</font></b></para>'),
          Spacer(1,0.6*cm),
          P('<para alignment="center"><font size="11" color="#64748b">'
            '本手册涵盖系统部署后绝大多数运维场景。<br/>建议打印归档，并在服务器上保留一份电子版（PDF）。<br/><br/>'
            '<b>祝你的成绩管理系统稳定运行！</b><br/><br/>— 文档结束 —</font></para>')]

# 生成
output_path = r'C:\Users\v_falgan\Desktop\AI搜索\学生成绩管理系统-运维手册.pdf'
doc = SimpleDocTemplate(output_path, pagesize=A4,
    leftMargin=2*cm, rightMargin=2*cm, topMargin=2*cm, bottomMargin=2.2*cm,
    title='学生成绩管理系统 - 运维手册', author='系统运维')
doc.build(story, onFirstPage=hf, onLaterPages=hf)
print('OK:', output_path)
print('Size:', round(os.path.getsize(output_path)/1024, 1), 'KB')
