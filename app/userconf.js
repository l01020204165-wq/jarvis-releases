'use strict';
// 사용자 설정(이름·내 메일 주소). 데이터 폴더의 .jarvis/user.json 에 저장되어 프로그램을 고치거나 바꿔도 유지됩니다.
// 화면 파일(public)의 __EDEN_USER__ 표시는 화면을 보낼 때 이름으로 바뀝니다.
const fs = require('fs');
const os = require('os');
const path = require('path');

const HOME = path.resolve(process.env.JARVIS_HOME || path.join(os.homedir(), 'JARVIS'));
const FILE = path.join(HOME, '.jarvis', 'user.json');

// 이름은 화면·지침 글에 그대로 들어가므로 글자·숫자·공백·. _ - 만 남김
function cleanName(s) {
  return String(s || '').replace(/[^0-9A-Za-z\uac00-\ud7a3\u3131-\u318e ._-]/g, '').trim().replace(/\s*님$/, '').slice(0, 20).trim();
}
function cleanMail(s) {
  const t = String(s || '').trim();
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(t) ? t : '';
}
function read() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8').replace(/^\uFEFF/, '')) || {}; } catch { return {}; }
}
const saved = read();
// user.json 이 없는 예전 설치본은 지침 파일(CLAUDE.md)에 적힌 이름·메일을 그대로 씀
function fromGuide(re) {
  try { return (re.exec(fs.readFileSync(path.join(HOME, 'CLAUDE.md'), 'utf8')) || [])[1] || ''; } catch { return ''; }
}
const name = cleanName(saved.name) || cleanName(fromGuide(/사용자를 이름 "([^"\n]+)"으로/)) || '사용자';
const email = cleanMail(saved.email !== undefined ? saved.email : fromGuide(/받는 사람이 "나"이면 반드시 (\S+@\S+) 로/));

function save(n, m) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify({ name: cleanName(n), email: cleanMail(m) }, null, 2) + '\n');
}
const sub = text => String(text).split('__EDEN_USER__').join(name);
const identityLine = n => '- 사용자를 이름 "' + n + '"으로, "' + n + '님"이라고 부릅니다. ("주인님"이라고 부르지 않습니다.)';
const mailLine = m => m
  ? '- "나에게 메일 보내줘", "내 메일로 보내" 처럼 받는 사람이 "나"이면 반드시 ' + m + ' 로 보낸다. 주소를 되묻지 않는다.'
  : '- "나에게 메일 보내줘" 처럼 받는 사람이 "나"인데 메일 주소를 모르면 한 번 물어본다.';

module.exports = { HOME, FILE, name, email, read, save, cleanName, cleanMail, sub, identityLine, mailLine };
