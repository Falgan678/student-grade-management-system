@echo off
chcp 65001 >nul
setlocal

echo.
echo ================================================
echo  GitHub Auto Push Launcher
echo ================================================
echo.

cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -InputFormat None -OutputFormat Text -Command "[Console]::OutputEncoding=[System.Text.Encoding]::UTF8; & '.\push-to-github.ps1' %*"

if errorlevel 1 (
    echo.
    echo [FAIL] Script execution failed. See logs above.
    pause
    exit /b 1
)

echo.
pause
endlocal
