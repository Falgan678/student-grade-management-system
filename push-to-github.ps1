<#
.SYNOPSIS
    Auto initialize a Git repo and push to GitHub.

.DESCRIPTION
    Steps:
      1. Check environment (git, config, token)
      2. Initialize local Git repository (skip if exists)
      3. Verify / create .gitignore
      4. Commit all code (skip if no changes)
      5. Verify / create remote repo via GitHub REST API
      6. Configure remote (update URL if exists)
      7. Push to main branch (no force by default)
#>

[CmdletBinding()]
param(
    [string]$ConfigPath,
    [switch]$Force
)

$ErrorActionPreference = "Stop"

# Resolve script root reliably (PSScriptRoot can be empty in some launch modes)
$ScriptRoot = $PSScriptRoot
if ([string]::IsNullOrWhiteSpace($ScriptRoot)) {
    if ($MyInvocation.MyCommand.Path) {
        $ScriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
    } else {
        $ScriptRoot = (Get-Location).Path
    }
}
if ([string]::IsNullOrWhiteSpace($ConfigPath)) {
    $ConfigPath = Join-Path $ScriptRoot "github-config.json"
}

# Force UTF-8 output to avoid mojibake on Windows PowerShell 5.1
try {
    [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
    $OutputEncoding = [System.Text.Encoding]::UTF8
} catch {}

function Write-Step {
    param([string]$Msg)
    Write-Host ""
    Write-Host "==> $Msg" -ForegroundColor Cyan
}
function Write-Ok    { param([string]$Msg) Write-Host "    [OK] $Msg" -ForegroundColor Green }
function Write-Warn2 { param([string]$Msg) Write-Host "    [!]  $Msg" -ForegroundColor Yellow }
function Write-Err2  { param([string]$Msg) Write-Host "    [X]  $Msg" -ForegroundColor Red }

function Invoke-Git {
    param([Parameter(Mandatory=$true)][string[]]$GitArgs)
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = "git"
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError  = $true
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow  = $true
    $psi.WorkingDirectory = (Get-Location).Path
    $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8
    $psi.StandardErrorEncoding  = [System.Text.Encoding]::UTF8
    $psi.Arguments = ($GitArgs | ForEach-Object {
        if ($_ -match '\s') { '"' + ($_ -replace '"','\"') + '"' } else { $_ }
    }) -join ' '
    $p = [System.Diagnostics.Process]::Start($psi)
    $stdout = $p.StandardOutput.ReadToEnd()
    $stderr = $p.StandardError.ReadToEnd()
    $p.WaitForExit()
    return [pscustomobject]@{
        ExitCode = $p.ExitCode
        StdOut   = $stdout.Trim()
        StdErr   = $stderr.Trim()
    }
}

# ----------------------------------------------------------
# Step 0
# ----------------------------------------------------------
Set-Location -Path $ScriptRoot
Write-Host ""
Write-Host "================================================================" -ForegroundColor Magenta
Write-Host "       GitHub Auto Push Script" -ForegroundColor Magenta
Write-Host "================================================================" -ForegroundColor Magenta
Write-Host ("Workdir: " + $ScriptRoot) -ForegroundColor Gray

# ----------------------------------------------------------
# Step 1: Check git
# ----------------------------------------------------------
Write-Step "1/7 Check Git"
$gitVer = Invoke-Git @("--version")
if ($gitVer.ExitCode -ne 0) {
    Write-Err2 "Git not found. Install: https://git-scm.com/download/win"
    exit 1
}
Write-Ok $gitVer.StdOut

# ----------------------------------------------------------
# Step 2: Read config
# ----------------------------------------------------------
Write-Step "2/7 Read config"
if (-not (Test-Path $ConfigPath)) {
    Write-Err2 "Config not found: $ConfigPath"
    exit 1
}
try {
    $cfg = Get-Content -Raw -Path $ConfigPath -Encoding UTF8 | ConvertFrom-Json
} catch {
    Write-Err2 "Config parse failed: $($_.Exception.Message)"
    exit 1
}

$token       = $cfg.github_token
$username    = $cfg.github_username
$repoName    = $cfg.repo_name
$repoDesc    = $cfg.repo_description
$isPrivate   = [bool]$cfg.private
$branch      = if ([string]::IsNullOrWhiteSpace($cfg.default_branch)) { "main" } else { $cfg.default_branch }
$commitMsg   = if ([string]::IsNullOrWhiteSpace($cfg.commit_message))  { "chore: initial commit" } else { $cfg.commit_message }

$missing = @()
if ([string]::IsNullOrWhiteSpace($token) -or $token -like "*YOUR_PERSONAL_ACCESS_TOKEN*") { $missing += "github_token" }
if ([string]::IsNullOrWhiteSpace($username) -or $username -like "*YOUR_GITHUB_USERNAME*") { $missing += "github_username" }
if ([string]::IsNullOrWhiteSpace($repoName)) { $missing += "repo_name" }
if ($missing.Count -gt 0) {
    Write-Err2 ("Missing config: " + ($missing -join ', '))
    Write-Err2 "Please edit $ConfigPath and retry."
    exit 1
}
Write-Ok ("user=" + $username + "  repo=" + $repoName + "  branch=" + $branch + "  private=" + $isPrivate)

# ----------------------------------------------------------
# Step 3: .gitignore
# ----------------------------------------------------------
Write-Step "3/7 Check .gitignore"
$gitignorePath = Join-Path $ScriptRoot ".gitignore"
if (-not (Test-Path $gitignorePath)) {
    Write-Warn2 ".gitignore not found, write defaults"
    $defaultIgnore = @(
        "node_modules/",
        ".env",
        ".env.*",
        "!.env.example",
        "*.log",
        "*.sqlite",
        "*.db",
        "uploads/",
        "dist/",
        "build/",
        ".DS_Store",
        "Thumbs.db",
        "__pycache__/",
        "*.zip",
        "github-config.json"
    ) -join "`r`n"
    Set-Content -Path $gitignorePath -Value $defaultIgnore -Encoding UTF8
    Write-Ok "Default .gitignore created"
} else {
    Write-Ok ".gitignore exists"
}

$ignoreContent = Get-Content -Raw -Path $gitignorePath
if ($ignoreContent -notmatch "github-config\.json") {
    Add-Content -Path $gitignorePath -Value "`r`ngithub-config.json"
    Write-Warn2 "Appended github-config.json to .gitignore (avoid token leak)"
}

# ----------------------------------------------------------
# Step 4: Init repo
# ----------------------------------------------------------
Write-Step "4/7 Init local repo"
$insideRepo = (Invoke-Git @("rev-parse","--is-inside-work-tree")).ExitCode -eq 0
if (-not $insideRepo) {
    $r = Invoke-Git @("init","-b",$branch)
    if ($r.ExitCode -ne 0) {
        $null = Invoke-Git @("init")
        $null = Invoke-Git @("checkout","-b",$branch)
    }
    Write-Ok ("git init done, branch=" + $branch)
} else {
    Write-Ok "Already a git repo"
    $current = (Invoke-Git @("rev-parse","--abbrev-ref","HEAD")).StdOut
    if ($current -ne $branch) {
        $sw = Invoke-Git @("checkout","-B",$branch)
        if ($sw.ExitCode -eq 0) { Write-Ok ("Switched to branch " + $branch) }
        else { Write-Warn2 ("Switch branch failed: " + $sw.StdErr) }
    }
}

$userName  = (Invoke-Git @("config","user.name")).StdOut
$userEmail = (Invoke-Git @("config","user.email")).StdOut
if ([string]::IsNullOrWhiteSpace($userName)) {
    $null = Invoke-Git @("config","user.name",$username)
    Write-Warn2 ("user.name not set, using " + $username)
}
if ([string]::IsNullOrWhiteSpace($userEmail)) {
    $null = Invoke-Git @("config","user.email",($username + "@users.noreply.github.com"))
    Write-Warn2 "user.email not set, using noreply email"
}

# ----------------------------------------------------------
# Step 5: add + commit
# ----------------------------------------------------------
Write-Step "5/7 Stage & commit"
$null = Invoke-Git @("add","-A")
$status = Invoke-Git @("status","--porcelain")
$hasHead = (Invoke-Git @("rev-parse","--verify","HEAD")).ExitCode -eq 0

if (-not $hasHead) {
    $c = Invoke-Git @("commit","-m",$commitMsg)
    if ($c.ExitCode -ne 0) {
        Write-Err2 ("First commit failed: " + $c.StdErr)
        exit 1
    }
    Write-Ok ("First commit: " + $commitMsg)
} elseif ([string]::IsNullOrWhiteSpace($status.StdOut)) {
    Write-Ok "No changes, skip commit"
} else {
    $c = Invoke-Git @("commit","-m",$commitMsg)
    if ($c.ExitCode -ne 0) {
        Write-Warn2 ("commit non-zero: " + $c.StdErr)
    } else {
        Write-Ok "Committed new changes"
    }
}

# ----------------------------------------------------------
# Step 6: GitHub API
# ----------------------------------------------------------
Write-Step "6/7 Verify / create remote repo"
$apiHeaders = @{
    "Authorization" = "Bearer $token"
    "Accept"        = "application/vnd.github+json"
    "User-Agent"    = "PowerShell-AutoPush"
    "X-GitHub-Api-Version" = "2022-11-28"
}

try {
    $me = Invoke-RestMethod -Uri "https://api.github.com/user" -Headers $apiHeaders -Method Get
    Write-Ok ("Token OK, login=" + $me.login)
    if ($me.login -ne $username) {
        Write-Warn2 ("config username (" + $username + ") differs from token owner (" + $me.login + "), use token owner")
        $username = $me.login
    }
} catch {
    Write-Err2 ("Token verify failed: " + $_.Exception.Message)
    Write-Err2 "Check github_token in github-config.json (need 'repo' scope)."
    exit 1
}

$repoExists = $false
try {
    $repoInfo = Invoke-RestMethod -Uri ("https://api.github.com/repos/" + $username + "/" + $repoName) -Headers $apiHeaders -Method Get
    $repoExists = $true
    Write-Ok ("Repo exists: " + $repoInfo.html_url)
} catch {
    if ($_.Exception.Response.StatusCode.value__ -eq 404) {
        $repoExists = $false
    } else {
        Write-Err2 ("Query repo failed: " + $_.Exception.Message)
        exit 1
    }
}

if (-not $repoExists) {
    $body = @{
        name        = $repoName
        description = $repoDesc
        private     = $isPrivate
        auto_init   = $false
    } | ConvertTo-Json -Depth 5

    try {
        $created = Invoke-RestMethod -Uri "https://api.github.com/user/repos" `
            -Headers $apiHeaders -Method Post -Body $body -ContentType "application/json"
        Write-Ok ("Repo created: " + $created.html_url)
    } catch {
        Write-Err2 ("Create repo failed: " + $_.Exception.Message)
        try {
            $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
            Write-Err2 ("Response: " + $reader.ReadToEnd())
        } catch {}
        exit 1
    }
}

# ----------------------------------------------------------
# Step 7: remote + push
# ----------------------------------------------------------
Write-Step "7/7 Configure remote and push"
$remoteUrlPublic = "https://github.com/" + $username + "/" + $repoName + ".git"
$remoteUrlAuth   = "https://" + $username + ":" + $token + "@github.com/" + $username + "/" + $repoName + ".git"

$existingRemote = (Invoke-Git @("remote","get-url","origin")).StdOut
if ([string]::IsNullOrWhiteSpace($existingRemote)) {
    $null = Invoke-Git @("remote","add","origin",$remoteUrlAuth)
    Write-Ok "Added remote origin"
} else {
    $null = Invoke-Git @("remote","set-url","origin",$remoteUrlAuth)
    Write-Ok "Updated remote origin"
}

$pushArgs = @("push","-u","origin",$branch)
if ($Force) {
    Write-Warn2 "Force mode: using --force-with-lease"
    $pushArgs = @("push","-u","--force-with-lease","origin",$branch)
}

$pushResult = Invoke-Git $pushArgs

# Reset remote to clean URL (remove token)
$null = Invoke-Git @("remote","set-url","origin",$remoteUrlPublic)

if ($pushResult.ExitCode -ne 0) {
    Write-Err2 "Push failed:"
    if ($pushResult.StdOut) { Write-Host $pushResult.StdOut -ForegroundColor Gray }
    if ($pushResult.StdErr) { Write-Host $pushResult.StdErr -ForegroundColor Gray }
    Write-Host ""
    Write-Warn2 "Common causes:"
    Write-Warn2 "  - Remote has commits ahead: run 'git pull --rebase origin $branch' then retry, or use -Force"
    Write-Warn2 "  - Token lacks 'repo' scope (classic) or 'Contents: Read and write' (fine-grained)"
    Write-Warn2 "  - Network / proxy issue"
    exit 1
}

Write-Host ""
Write-Host "================================================================" -ForegroundColor Green
Write-Host "  PUSH SUCCESS!" -ForegroundColor Green
Write-Host ("  Repo:   https://github.com/" + $username + "/" + $repoName) -ForegroundColor Green
Write-Host ("  Branch: " + $branch) -ForegroundColor Green
Write-Host "================================================================" -ForegroundColor Green
Write-Host ""
