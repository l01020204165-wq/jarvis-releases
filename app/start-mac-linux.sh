#!/usr/bin/env bash
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "[오류] Node.js가 없습니다. README.md 1단계를 확인하세요."; exit 1; }
command -v claude >/dev/null || { echo "[오류] Claude Code가 없습니다. README.md 2단계를 확인하세요."; exit 1; }
export JARVIS_RUNNER=1
while :; do node server.js; [ $? -eq 75 ] || break; done
