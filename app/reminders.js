const EDEN_USER = require('./userconf').name;
// 알림·타이머: 말로 "10분 뒤에 알려줘" 하면 저장해 두었다가 시간이 되면 화면에 띄움
// (AI 를 거치지 않으므로 즉시, 무료로 동작. 서버를 껐다 켜도 남아 있음)
const fs = require('fs');
const path = require('path');

const HNUM = { '한': 1, '두': 2, '세': 3, '네': 4, '다섯': 5, '여섯': 6, '일곱': 7, '여덟': 8, '아홉': 9, '열': 10 };
const TRIG = /(알려\s*줘|알려\s*줄래|알려\s*주세요|알림|알람|리마인드|깨워|타이머|말해\s*줘|불러\s*줘)/;
const pad = n => String(n).padStart(2, '0');

function fmt(ms) {
  const d = new Date(ms), now = new Date();
  const day = d.toDateString() === now.toDateString() ? '' : (d.toDateString() === new Date(now.getTime() + 864e5).toDateString() ? '내일 ' : (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ');
  const h = d.getHours(), ap = h < 12 ? '오전' : '오후', h12 = h % 12 === 0 ? 12 : h % 12;
  return day + ap + ' ' + h12 + '시' + (d.getMinutes() ? ' ' + d.getMinutes() + '분' : '');
}

// 말에서 시각을 찾는다. 못 찾으면 null.
function parse(text, now = new Date()) {
  const t = String(text || '').trim();
  if (!TRIG.test(t)) return null;
  let at = null, used = '';
  let m;
  // 1) 상대 시간: 10분 뒤 / 한 시간 후 / 1시간 30분 뒤
  m = /((?:\d+|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*시간)?\s*(?:(\d+)\s*분)?\s*(?:반\s*)?(뒤|후)/.exec(t);
  if (m && (m[1] || m[2])) {
    const hs = m[1] ? (HNUM[m[1].replace(/\s*시간/, '').trim()] || Number(m[1].replace(/\D/g, ''))) : 0;
    const mi = m[2] ? Number(m[2]) : 0;
    const ms = ((hs * 60) + mi) * 60000;
    if (ms > 0) { at = now.getTime() + ms; used = m[0]; }
  }
  // 2) 타이머: 5분 타이머 / 타이머 5분
  if (at === null) {
    m = /(\d+)\s*(분|초|시간)\s*(?:짜리\s*)?타이머|타이머\s*(?:를\s*)?(\d+)\s*(분|초|시간)/.exec(t);
    if (m) {
      const n = Number(m[1] || m[3]), u = m[2] || m[4];
      at = now.getTime() + n * (u === '초' ? 1000 : u === '시간' ? 3600000 : 60000); used = m[0];
    }
  }
  // 3) 절대 시각: (오늘|내일|모레) (오전|오후|아침|저녁|밤) 9시 (30분|반)
  if (at === null) {
    m = /(오늘|내일|모레)?\s*(오전|오후|아침|점심|저녁|밤|새벽)?\s*(\d{1,2})\s*시\s*(?:(\d{1,2})\s*분|(반))?\s*(에|까지|쯤)?/.exec(t);
    if (m && m[3] !== undefined && (m[6] || /(알림|알람|깨워|리마인드)/.test(t))) {
      let h = Number(m[3]); const mi = m[5] ? 30 : (m[4] ? Number(m[4]) : 0);
      const ap = m[2] || '';
      if (h > 24 || mi > 59) return null;
      const base = new Date(now); base.setSeconds(0, 0);
      if (m[1] === '내일') base.setDate(base.getDate() + 1);
      else if (m[1] === '모레') base.setDate(base.getDate() + 2);
      const mk = hh => { const d = new Date(base); d.setHours(hh, mi, 0, 0); return d; };
      let cand;
      if (/오후|저녁|밤/.test(ap)) cand = mk(h < 12 ? h + 12 : h);
      else if (/오전|아침|새벽/.test(ap)) cand = mk(h === 12 ? 0 : h);
      else if (/점심/.test(ap)) cand = mk(h < 11 ? h + 12 : h);
      else if (h >= 13) cand = mk(h);
      else {
        const a = mk(h === 12 ? 12 : h), b = mk(h < 12 ? h + 12 : h);
        if (m[1]) cand = (h >= 7 && h <= 11) ? a : b;               // '내일 9시' → 오전, '내일 3시' → 오후
        else cand = a > now ? a : (b > now ? b : (() => { const d = new Date(a); d.setDate(d.getDate() + 1); return d; })());
      }
      if (cand <= now && !m[1]) cand.setDate(cand.getDate() + 1);
      at = cand.getTime(); used = m[0];
    }
  }
  if (at === null) return null;
  let what = t.replace(used, ' ').replace(TRIG, ' ')
    .replace(/(오늘|내일|모레)/g, ' ').replace(/(에|좀|해서|하고|해\s*줘|해줘)\s*$/g, ' ')
    .replace(/\s+/g, ' ').replace(/^(에|을|를|이|가|도|라고|라는)\s+/, '').trim();
  what = what.replace(/^(에|을|를)\s+/, '').replace(/(을|를|이|가|좀|해줘|해\s*줘)$/, '').replace(/(으)?라고$/, x => x === '으라고' ? '으세요' : '세요').trim();
  return { at, what: what.slice(0, 80) || '알림' };
}

module.exports = function (home) {
  const FILE = path.join(home, '.jarvis', 'reminders.json');
  let list = [];
  const load = () => { try { list = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { list = []; } };
  const save = () => { try { fs.writeFileSync(FILE, JSON.stringify(list.slice(-200), null, 1)); } catch {} };
  load();

  function add(at, what) {
    const r = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at, what, fired: false, ack: false };
    list.push(r); save(); return r;
  }
  function tick() {
    const now = Date.now(); let ch = false;
    for (const r of list) if (!r.fired && r.at <= now) { r.fired = true; r.firedAt = now; ch = true; }
    // 오래된 확인 완료 항목 정리
    const keep = list.filter(r => !(r.ack && now - (r.firedAt || r.at) > 864e5));
    if (keep.length !== list.length) { list = keep; ch = true; }
    if (ch) save();
  }
  setInterval(tick, 5000); tick();
  const upcoming = () => list.filter(r => !r.fired).sort((a, b) => a.at - b.at);
  const due = () => list.filter(r => r.fired && !r.ack);

  // 채팅 말 처리. 알림 관련이면 답할 문장을, 아니면 null
  function chat(text) {
    const t = String(text || '');
    if (/(알림|알람|타이머).*(취소|지워|삭제|끄|꺼)/.test(t) || /(취소|삭제).*(알림|알람|타이머)/.test(t)) {
      const n = upcoming().length; list = list.filter(r => r.fired); save();
      return n ? `예약된 알림 ${n}개를 모두 취소했습니다, ${EDEN_USER}님.` : '취소할 알림이 없습니다, ' + EDEN_USER + '님.';
    }
    if (/(알림|알람|타이머).*(목록|뭐|있어|보여|확인|리스트)/.test(t) || /(목록|리스트).*(알림|알람|타이머)/.test(t)) {
      const u = upcoming();
      return u.length ? '예약된 알림입니다. ' + u.slice(0, 8).map(r => fmt(r.at) + ' ' + r.what).join(', ') + '.' : '예약된 알림이 없습니다, ' + EDEN_USER + '님.';
    }
    const p = parse(t);
    if (!p) return null;
    if (p.at - Date.now() < 5000) return null;
    const r = add(p.at, p.what);
    return `네, ${EDEN_USER}님. ${fmt(r.at)}에 "${r.what}" 알려드리겠습니다.`;
  }

  async function api(req, res, url, json, readBody) {
    if (req.method === 'GET' && url === '/api/reminders') {
      return json(res, 200, { upcoming: upcoming().slice(0, 10).map(r => ({ id: r.id, at: r.at, what: r.what, label: fmt(r.at) })), due: due().map(r => ({ id: r.id, at: r.at, what: r.what })) }), true;
    }
    if (req.method === 'POST' && url === '/api/reminders/ack') {
      let b; try { b = await readBody(req); } catch { return json(res, 400, { error: 'bad' }), true; }
      for (const r of list) if (r.id === b.id) r.ack = true; save();
      return json(res, 200, { ok: true }), true;
    }
    return false;
  }
  return { chat, api, parse, fmt };
};
module.exports.parse = parse;
