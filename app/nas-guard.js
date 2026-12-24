'use strict';
// NAS(네트워크 폴더)는 읽기만 허용: 자비스가 띄우는 AI 의 쓰기·명령 실행에서 네트워크 경로를 차단하는 안전장치
const fs = require('fs'), path = require('path');
const { execSync } = require('child_process');

let letters = null; // 네트워크에 연결된 드라이브 문자
function netLetters() {
  if (letters) return letters;
  letters = [];
  if (process.platform === 'win32') {
    try { for (const m of execSync('net use', { windowsHide: true, timeout: 5000 }).toString('latin1').matchAll(/\b([A-Z]):\s+\\\\/g)) letters.push(m[1]); } catch {}
  }
  return letters;
}
const UNC_PATH = /^\s*["']?(\\\\|\/\/)(?![?.][\\/])/;            // 파일 경로가 \\서버\... 형태
const NAS_TEXT = /(\\{2,}|(?<!:)\/\/)nas\b/i;                      // 글 속의 \\NAS, //NAS
const UNC_TEXT = /(^|[\s"'=(])\\\\[\w가-힣.-]+\\/;                 // 명령 속의 \\서버\
// 드라이브는 "T:\\" 처럼 경로 모양일 때만. 코드 속 { x: 1, w: 4 } 같은 좌표를 드라이브로 오해하지 않게 함
const onNetDrive = s => netLetters().some(d => new RegExp('(^|[^A-Za-z])' + d + ':[\\\\/]', 'i').test(s));
// 명령에서는 "cd T:" 처럼 대문자 드라이브만 적은 것도 차단
const bareNetDrive = s => netLetters().some(d => new RegExp('(^|[\\s"\'=])' + d + ':($|[\\s"\';&|])').test(s));
const isNetPath = p => UNC_PATH.test(p) || NAS_TEXT.test(p) || onNetDrive(p.slice(0, 3));

function reason(tool, input) {
  const i = input || {};
  if (/^(Bash|PowerShell)$/.test(tool)) {
    const c = String(i.command || '');
    return NAS_TEXT.test(c) || UNC_TEXT.test(c) || onNetDrive(c) || bareNetDrive(c) || netLetters().some(d => new RegExp('(^|[;&|]\\s*)(cd|pushd|chdir|sl|set-location)\\s+(/d\\s+)?["\']?' + d + ':', 'i').test(c)) ? '명령에 네트워크(NAS) 경로가 있습니다.' : '';
  }
  const p = String(i.file_path || i.notebook_path || '');
  if (isNetPath(p)) return '네트워크(NAS) 폴더에는 저장·수정할 수 없습니다.';
  if (/\.(js|mjs|cjs|ps1|bat|cmd|vbs|py|sh)$/i.test(p)) {
    const t = [i.content, i.new_string, i.new_source, ...(i.edits || []).map(e => e.new_string)].join('\n');
    if (NAS_TEXT.test(t) || UNC_TEXT.test(t) || onNetDrive(t)) return '네트워크(NAS) 경로를 쓰는 프로그램은 만들 수 없습니다.';
  }
  return '';
}

// 이 PC에서만 읽지 않을 지침 파일: <저장폴더>/.claude/settings.local.json 의 claudeMdExcludes (하위 폴더에서 일하는 사무실 직원에게도 전달)
function extra(home) {
  try {
    const x = JSON.parse(fs.readFileSync(path.join(home, '.claude', 'settings.local.json'), 'utf8')).claudeMdExcludes;
    return Array.isArray(x) ? { claudeMdExcludes: x.filter(v => typeof v === 'string') } : {};
  } catch { return {}; }
}
// claude 실행 때 덧붙일 인자
function args(home) {
  const f = path.join(home, '.jarvis', 'nas-guard.json');
  const cmd = `"${process.execPath.replace(/\\/g, '/')}" "${__filename.replace(/\\/g, '/')}"`;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({ ...extra(home), hooks: { PreToolUse: [{ matcher: 'Write|Edit|MultiEdit|NotebookEdit|Bash|PowerShell', hooks: [{ type: 'command', command: cmd }] }] } }));
  return ['--settings', process.platform === 'win32' ? `"${f}"` : f];
}
module.exports = { args, reason, isNetPath };

if (require.main === module) {
  let s = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', d => { s += d; }).on('end', () => {
    let why;
    try { const o = JSON.parse(s); why = reason(o.tool_name, o.tool_input); } catch { why = '안전 확인에 실패했습니다.'; }
    if (why) { process.stderr.write('[자비스 NAS 보호] ' + why + ' NAS 자료는 읽기만 할 수 있습니다.'); process.exit(2); }
  });
}
