@echo off
rem JARVIS background runner (restarts after an update)
cd /d "%~dp0"
set JARVIS_RUNNER=1
:loop
node server.js
if %errorlevel%==75 goto loop
