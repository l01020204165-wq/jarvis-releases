@echo off
rem JARVIS: stop and remove app icons (records and memos are kept)
wscript "%~dp0launcher.vbs" /stop
wscript "%~dp0launcher.vbs" /uninstall
