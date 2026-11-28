@echo off
chcp 65001 >nul
title J.A.R.V.I.S. (PC + 태블릿)
cd /d "%~dp0"
where node >nul 2>nul || (echo [오류] Node.js가 설치되어 있지 않습니다. README.md 1단계를 확인하세요. & pause & exit /b 1)
where claude >nul 2>nul || (echo [오류] Claude Code가 설치되어 있지 않습니다. README.md 2단계를 확인하세요. & pause & exit /b 1)
set JARVIS_LAN=1
set JARVIS_RUNNER=1
:loop
node server.js
if %errorlevel%==75 goto loop
pause
