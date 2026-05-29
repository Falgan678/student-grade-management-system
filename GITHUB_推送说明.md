# 🚀 一键推送到 GitHub 使用说明

> 本目录下的 `push-to-github.ps1` 会自动完成：**初始化 Git → 生成 .gitignore → 提交代码 → 创建 GitHub 仓库 → 推送到 main 分支**。

---

## 📁 涉及文件

| 文件 | 作用 |
|------|------|
| `.gitignore` | 排除 `node_modules`、`.env`、数据库、日志、上传文件等 |
| `github-config.json` | 配置 GitHub Token、用户名、仓库名（**已加入 .gitignore，不会被提交**） |
| `push-to-github.ps1` | PowerShell 主脚本（核心逻辑） |
| `push-to-github.bat` | 一键启动器（双击即可运行，自动绕过执行策略） |

---

## 1️⃣ 准备 GitHub Personal Access Token (PAT)

1. 打开：https://github.com/settings/tokens
2. 选择 **Generate new token**：
   - **Classic Token**：勾选 `repo` 权限即可（最简单）
   - **Fine-grained Token**：选择 *All repositories* 或 *Only select repositories*，权限：
     - Repository permissions → **Contents: Read and write**
     - Repository permissions → **Administration: Read and write**（用于创建仓库）
3. 复制生成的 token（形如 `ghp_xxxxxxxxxxxx`），仅显示一次。

---

## 2️⃣ 编辑配置文件

打开 `github-config.json`，填写：

```json
{
  "github_token": "ghp_你的TOKEN",
  "github_username": "你的GitHub用户名",
  "repo_name": "student-grade-management-system",
  "repo_description": "🎓 全栈学生成绩管理系统",
  "private": false,
  "default_branch": "main",
  "commit_message": "chore: initial commit - 学生成绩管理系统全栈版"
}
```

> ⚠️ `github-config.json` 已被 `.gitignore` 排除，**不会被提交到仓库**，token 安全。

---

## 3️⃣ 运行脚本

### 方式 A：双击启动（推荐）
直接双击 `push-to-github.bat`。

### 方式 B：PowerShell 命令行
```powershell
cd "c:\Users\v_falgan\Desktop\AI搜索\学生成绩管理系统-终极版2"
powershell -ExecutionPolicy Bypass -File .\push-to-github.ps1
```

### 方式 C：强制覆盖远程（谨慎）
仅当远程已有冲突历史、且你确认要覆盖时使用：
```powershell
.\push-to-github.ps1 -Force
```
内部使用 `--force-with-lease`，比 `--force` 更安全。

---

## 4️⃣ 脚本执行流程

```
[1/7] 检查 Git 环境
[2/7] 读取配置文件并校验
[3/7] 检查 .gitignore（必要时自动生成）
[4/7] 初始化本地仓库（已存在则跳过）
[5/7] git add -A + commit（无变更则跳过）
[6/7] 通过 GitHub API 校验 token + 检查/创建远程仓库（已存在则跳过创建）
[7/7] 配置 remote origin + 推送到 main 分支
      ↳ 推送完成后立即清除 .git/config 中的 token，保护凭证
```

---

## 5️⃣ 错误处理与防护机制

| 场景 | 行为 |
|------|------|
| 未安装 Git | 提示并退出 |
| 配置文件缺失/未填写 | 列出缺失字段并退出 |
| Token 无效 | 调用 `/user` 提前验证，明确报错 |
| 配置用户名与 token 账号不一致 | 自动以 token 账号为准 |
| 仓库已存在 | 跳过创建，直接推送（不重复创建） |
| 本地无变更 | 跳过 commit，仍尝试推送（确保 main 上线） |
| remote 已存在 | 使用 `set-url` 更新而非报错 |
| 推送冲突 | 默认**不强制覆盖**，提示先 `pull --rebase` |
| Token 落入 `.git/config` | 推送完成后立即重置为不含 token 的公开 URL |

---

## 6️⃣ 常见问题

**Q: 报错 "remote origin already exists"？**
A: 脚本会自动 `set-url`，不会出现此错误。如确实出现，运行 `git remote remove origin` 后重试。

**Q: 推送被拒绝（non-fast-forward）？**
A: 远程已有内容，先执行 `git pull --rebase origin main`，再重新运行脚本。

**Q: 想换一个仓库名重新推送？**
A: 修改 `github-config.json` 的 `repo_name`，删除 `.git/config` 中的 origin（或运行 `git remote remove origin`），再次运行脚本即可。

**Q: 配置文件被误提交了怎么办？**
A: 立即在 GitHub 上 [revoke 这个 token](https://github.com/settings/tokens)，然后：
```bash
git rm --cached github-config.json
git commit -m "remove leaked config"
git push
```

---

## 7️⃣ 安全提示

- ✅ `github-config.json` 已加入 `.gitignore`
- ✅ `.git/config` 中的 origin URL 在推送后会被自动清理为不含 token 的版本
- ✅ Token 仅存在于本地配置文件和单次推送的临时 URL 中
- ❌ 切勿将 token 直接写入脚本或提交到任何公开位置
- ❌ 切勿在公共终端 / 共享电脑上保留 `github-config.json`

---

> 完成后访问：`https://github.com/<你的用户名>/<仓库名>` 即可看到代码已成功推送 🎉
