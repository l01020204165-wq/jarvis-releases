const EDEN_USER = require('./userconf').name;
// 울트론에서 가져온 기능 3가지 (v3.9.0)
//  1) 바로 명령: 시간·날짜, 음량, 음악 재생/멈춤/다음곡, 화면 잠금 — AI 를 거치지 않고 0.1초대로 실행
//  2) 비밀 가리기: API 키·카드번호·주민번호·인증번호는 AI 에 보내기 전에 [가려짐]으로 바꿈
//  3) 내 PC 모델 대신 답하기: 클로드가 안 될 때(인터넷 끊김·사용량 초과 등) 내 PC 의 Ollama 모델이 짧게 대신 답함
//     (정확도가 낮아서 안내 문구를 붙이고, 도구·파일 작업은 하지 않음. Ollama 가 없으면 아무 일도 안 함)
const { execFile } = require('child_process');

const IS_WIN = process.platform === 'win32';
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];

// ----- 1) 바로 명령 -----
// 키 누르기(키보드의 음량·미디어 키와 같은 것). 사용자 입력은 명령에 들어가지 않고 고정 숫자만 씀.
const VK = { up: 0xAF, down: 0xAE, mute: 0xAD, play: 0xB3, next: 0xB0, prev: 0xB1 };
function pressKey(vk, times = 1) {
  return new Promise(resolve => {
    if (!IS_WIN) return resolve(false);
    const n = Math.max(1, Math.min(25, times | 0));
    const script = `Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte b, byte s, uint f, UIntPtr e);' -Name K -Namespace W; ` +
      `1..${n} | ForEach-Object { [W.K]::keybd_event(${vk | 0},0,0,[UIntPtr]::Zero); [W.K]::keybd_event(${vk | 0},0,2,[UIntPtr]::Zero) }`;
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
      { timeout: 10000, windowsHide: true }, err => resolve(!err));
  });
}
function lockScreen() {
  return new Promise(resolve => {
    if (!IS_WIN) return resolve(false);
    execFile('rundll32.exe', ['user32.dll,LockWorkStation'], { timeout: 5000, windowsHide: true }, err => resolve(!err));
  });
}

// 반환: null(해당 없음) | { reply }
async function chat(text) {
  const t = String(text || '').trim().replace(/^(?:이든|자비스)(?:아|야)?[,\s]*/, '');
  if (!t || t.length > 30) return null; // 짧은 명령만. 긴 문장은 AI 가 처리
  const now = new Date();
  const core = t.replace(/[?？!.~\s]+$/g, '').replace(/\s+/g, '');
  if (/^(지금)?(몇시|시간)(야|이야|예요|에요|입니까|니|인가요|뭐야|알려줘|좀알려줘)?$/.test(core)) {
    const h = now.getHours(), m = now.getMinutes();
    return { reply: `지금은 ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시 ${m}분입니다, ${EDEN_USER}님.` };
  }
  if (/^(오늘|지금)(날짜|며칠|몇일|무슨요일|요일)(이)?(야|예요|에요|뭐야|알려줘|좀알려줘)?$/.test(core)) {
    return { reply: `오늘은 ${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일 ${DAYS[now.getDay()]}요일입니다, ${EDEN_USER}님.` };
  }
  if (!IS_WIN) return null;
  // 음량: "소리 키워", "볼륨 많이 줄여", "음소거"
  if (/^(소리|볼륨|음량)\s*(을|를)?\s*(좀\s*|많이\s*)*(키워|올려|높여|크게)(\s*해)?(\s*줘)?$/.test(t)) {
    const ok = await pressKey(VK.up, /많이/.test(t) ? 10 : 5); return { reply: ok ? '소리를 키웠습니다, ' + EDEN_USER + '님.' : '소리를 바꾸지 못했습니다.' };
  }
  if (/^(소리|볼륨|음량)\s*(을|를)?\s*(좀\s*|많이\s*)*(줄여|내려|낮춰|작게)(\s*해)?(\s*줘)?$/.test(t)) {
    const ok = await pressKey(VK.down, /많이/.test(t) ? 10 : 5); return { reply: ok ? '소리를 줄였습니다, ' + EDEN_USER + '님.' : '소리를 바꾸지 못했습니다.' };
  }
  if (/^(음소거|소리\s*(꺼|끄|죽여)|무음)(\s*(해|시켜))?(\s*줘)?$/.test(t) || /^음소거\s*(해제|풀어)(\s*줘)?$/.test(t)) {
    const ok = await pressKey(VK.mute); return { reply: ok ? '음소거 키를 눌렀습니다, ' + EDEN_USER + '님. (이미 음소거 상태였다면 해제됩니다.)' : '음소거를 바꾸지 못했습니다.' };
  }
  // 음악·영상 재생 키
  if (/^(음악|노래|영상|재생)\s*(을|를)?\s*(재생|멈춰|정지|일시\s*정지|일시정지|시작)(해)?(\s*줘)?$/.test(t) || /^(재생|일시\s*정지|일시정지)(\s*해)?(\s*줘)?$/.test(t)) {
    const ok = await pressKey(VK.play); return { reply: ok ? '재생/일시정지 키를 눌렀습니다, ' + EDEN_USER + '님. (이미 멈춰 있었다면 재생됩니다.)' : '키를 누르지 못했습니다.' };
  }
  if (/^다음\s*(곡|노래|영상)(\s*(으로|틀어|재생))?(\s*해)?(\s*줘)?$/.test(t)) {
    const ok = await pressKey(VK.next); return { reply: ok ? '다음 곡으로 넘겼습니다, ' + EDEN_USER + '님.' : '키를 누르지 못했습니다.' };
  }
  if (/^(이전|앞)\s*(곡|노래|영상)(\s*(으로|틀어|재생))?(\s*해)?(\s*줘)?$/.test(t)) {
    const ok = await pressKey(VK.prev); return { reply: ok ? '이전 곡으로 돌렸습니다, ' + EDEN_USER + '님.' : '키를 누르지 못했습니다.' };
  }
  // 화면 잠금 (풀 때는 윈도우 암호가 필요하므로 정확한 말만 받음)
  if (/^(pc|컴퓨터|화면|pc\s*화면|컴퓨터\s*화면)\s*(을|를)?\s*(잠가|잠궈)(\s*해)?(\s*줘)?$/i.test(t)) {
    const ok = await lockScreen(); return { reply: ok ? '화면을 잠갔습니다, ' + EDEN_USER + '님. 풀 때는 윈도우 암호가 필요합니다.' : '화면을 잠그지 못했습니다.' };
  }
  return null;
}

// ----- 2) 비밀 가리기 -----
function luhn(digits) {
  let sum = 0, alt = false;
  for (let i = digits.length - 1; i >= 0; i--) { let d = digits.charCodeAt(i) - 48; if (alt) { d *= 2; if (d > 9) d -= 9; } sum += d; alt = !alt; }
  return sum % 10 === 0;
}
const SECRET_RULES = [
  [/\bsk-ant-[A-Za-z0-9_-]{16,}/g, 'API 키'], [/\bsk-(?:proj-)?[A-Za-z0-9_-]{24,}/g, 'API 키'],
  [/\bnvapi-[A-Za-z0-9_-]{16,}/g, 'API 키'], [/\bAIza[0-9A-Za-z_-]{30,}/g, 'API 키'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}/g, '토큰'], [/\bxox[abprs]-[A-Za-z0-9-]{10,}/g, '토큰'], [/\bAKIA[0-9A-Z]{16}\b/g, 'AWS 키'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, '개인키'],
  [/\b\d{6}[-\s]?[1-4]\d{6}\b/g, '주민등록번호'],
  [/((?:인증\s*번호|인증\s*코드|OTP|일회용\s*(?:비밀)?번호|보안\s*코드|verification code)\s*(?:는|은|:|=|이|가)?\s*)(\d{4,8})\b/gi, '인증번호', 2],
  [/((?:비밀번호|패스워드|암호|password|passwd|pwd)\s*(?:는|은|:|=|이|가)\s*)(\S{4,64})/gi, '비밀번호', 2],
];
// 반환: { text, n, kinds }
function scrub(input) {
  let s = String(input == null ? '' : input), n = 0; const kinds = new Set();
  for (const [re, kind, grp] of SECRET_RULES) {
    s = s.replace(re, (...a) => {
      n++; kinds.add(kind);
      return grp ? a[1] + `[가려짐:${kind}]` : `[가려짐:${kind}]`;
    });
  }
  s = s.replace(/(?<![\d])(?:\d[ -]?){12,18}\d(?![\d])/g, m => {
    const d = m.replace(/[ -]/g, '');
    if (d.length >= 13 && d.length <= 19 && luhn(d)) { n++; kinds.add('카드번호'); return '[가려짐:카드번호]'; }
    return m;
  });
  return { text: s, n, kinds: [...kinds] };
}

// ----- 3) 내 PC 모델이 대신 답하기 -----
// 내 PC 안(루프백)의 주소만 허용: 다른 곳으로 지정돼 있으면 사용하지 않음
let OLLAMA = 'http://127.0.0.1:11434';
try {
  const u = new URL(process.env.JARVIS_OLLAMA_URL || OLLAMA);
  if (u.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname)) OLLAMA = u.origin; else OLLAMA = null;
} catch { OLLAMA = null; }
const LOCAL_FLAG = process.env.JARVIS_LOCAL_FALLBACK !== '0';
async function localModel() {
  if (process.env.JARVIS_LOCAL_MODEL) return process.env.JARVIS_LOCAL_MODEL;
  try {
    const r = await fetch(OLLAMA + '/api/tags', { signal: AbortSignal.timeout(2000), redirect: 'error' });
    const j = await r.json();
    const names = (j.models || []).map(m => m.name);
    return names.find(n => !/embed|vision|llava/i.test(n)) || null;
  } catch { return null; }
}
// 반환: null(못 함) | { text, model }
async function localAnswer(userText) {
  if (!LOCAL_FLAG || !OLLAMA) return null;
  const q = String(userText || '').trim();
  if (!q) return null;
  const model = await localModel(); if (!model) return null;
  try {
    const r = await fetch(OLLAMA + '/api/chat', {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(120000), redirect: 'error',
      body: JSON.stringify({
        model, stream: false, think: false, options: { temperature: 0.3, num_predict: 400 },
        messages: [
          { role: 'system', content: '너는 사무직 직원 ' + EDEN_USER + '님을 돕는 비서 이든이다. 반드시 한국어 존댓말로 3문장 이내로 짧게 답한다. 날씨·숫자·날짜·최신 정보처럼 확실하지 않은 것은 지어내지 말고 "확인할 수 없습니다"라고 말한다.' },
          { role: 'user', content: q.slice(0, 4000) },
        ],
      }),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const text = String(j.message && j.message.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    return text ? { text, model } : null;
  } catch { return null; }
}

module.exports = { chat, scrub, localAnswer };
