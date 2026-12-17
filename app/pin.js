// 자비스 실행 시 4자리 암호(PIN) 확인
// - 암호는 이 설치 폴더의 pin.json 에 해시로만 저장 (자비스 AI가 읽는 JARVIS 폴더 밖)
// - 서버를 다시 켜면(PC 재부팅 포함) 다시 입력해야 함
// - 암호 설정/변경:  node pin.js set     암호 끄기:  node pin.js off
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const FILE = path.join(__dirname, 'pin.json');
const MAX_FAILS = 5, LOCK_MS = 5 * 60 * 1000;

function load() { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return null; } }
function hash(pin, salt) { return crypto.scryptSync(String(pin), salt, 32).toString('hex'); }

const tokens = new Set();
let fails = 0, lockUntil = 0;

function tokenOf(req) {
  const m = /(?:^|;\s*)jarvis_pin=([^;]+)/.exec(req.headers.cookie || '');
  return m ? m[1] : '';
}
function readJson(req) {
  return new Promise(res => {
    let s = '';
    req.on('data', c => { s += c; if (s.length > 1000) req.destroy(); });
    req.on('end', () => { try { res(JSON.parse(s)); } catch { res({}); } });
    req.on('error', () => res({}));
  });
}
function send(res, code, obj, headers = {}) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
  res.end(JSON.stringify(obj));
}

const PAGE = `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>J.A.R.V.I.S. 본인 확인</title>
<style>
body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#0b1220;color:#cfe8ff;font-family:system-ui,'Malgun Gothic',sans-serif}
.box{text-align:center}h1{font-weight:300;letter-spacing:.3em;margin:0 0 8px}p{opacity:.7;margin:0 0 24px}
input{font-size:32px;letter-spacing:.6em;text-align:center;width:180px;padding:10px 0 10px .6em;background:#111b2e;color:#fff;border:1px solid #2b6cb0;border-radius:10px;outline:none}
button{display:block;margin:18px auto 0;font-size:16px;padding:10px 36px;background:#2b6cb0;color:#fff;border:0;border-radius:8px;cursor:pointer}
#err{color:#ff8a8a;min-height:1.4em;margin-top:14px}
</style></head><body><form class="box" id="f">
<h1>J.A.R.V.I.S.</h1><p>본인 확인을 위해 4자리 암호를 입력해 주십시오.</p>
<input id="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" autofocus>
<button>확인</button><div id="err"></div></form>
<script>
const f=document.getElementById('f'),pin=document.getElementById('pin'),err=document.getElementById('err');
pin.addEventListener('input',()=>{pin.value=pin.value.replace(/\\D/g,'');if(pin.value.length===4)f.requestSubmit();});
f.addEventListener('submit',async e=>{e.preventDefault();
 const r=await fetch('/api/pin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({pin:pin.value})});
 const j=await r.json().catch(()=>({}));
 if(r.ok){location.replace('/');}else{err.textContent=j.error||'확인 실패';pin.value='';pin.focus();}});
</script></body></html>`;

// 요청을 직접 처리했으면 true, 원래 서버 로직으로 넘기면 false
async function handle(req, res, url) {
  const cfg = load();
  if (!cfg) return false;                              // 암호 미설정 → 기존과 동일
  if (req.method === 'POST' && url === '/api/pin') {
    if (lockUntil > Date.now()) return send(res, 429, { error: '여러 번 틀려 5분간 잠겼습니다.' }), true;
    const body = await readJson(req);
    const p = String(body.pin || '');
    const a = Buffer.from(hash(p, cfg.salt), 'hex'), b = Buffer.from(cfg.hash, 'hex');
    if (/^\d{4}$/.test(p) && a.length === b.length && crypto.timingSafeEqual(a, b)) {
      fails = 0;
      const t = crypto.randomBytes(24).toString('hex');
      tokens.add(t);
      send(res, 200, { ok: true }, { 'set-cookie': `jarvis_pin=${t}; Path=/; HttpOnly; SameSite=Strict` });
      return true;
    }
    if (++fails >= MAX_FAILS) { fails = 0; lockUntil = Date.now() + LOCK_MS; }
    send(res, 401, { error: '암호가 맞지 않습니다.' });
    return true;
  }
  if (tokens.has(tokenOf(req))) return false;          // 이미 확인됨
  if (req.headers['x-jarvis-key'] || url === '/api/siri') return false; // Siri 단축어는 화면이 없으므로 기존 확인 절차(Tailscale/접속 키)만 사용
  if (req.method === 'GET' && (url === '/' || url === '/index.html')) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    res.end(PAGE);
    return true;
  }
  // 실행기(launcher.vbs)가 "켜져 있는지" 확인하는 요청: 내용 없이 켜짐 신호만 돌려줌
  if (req.method === 'GET' && url === '/api/info') { send(res, 200, { locked: true }); return true; }
  if (url.startsWith('/api/')) {
    send(res, 423, { error: '본인 확인이 필요합니다. 화면을 새로고침(F5)해 암호를 입력해 주십시오.' });
    return true;
  }
  return false;                                        // 아이콘 등 정적 파일
}

module.exports = { handle };

// ---------- 명령줄: 암호 설정/해제 ----------
if (require.main === module) {
  const cmd = process.argv[2];
  if (cmd === 'off') {
    try { fs.unlinkSync(FILE); } catch {}
    console.log('암호 확인을 껐습니다. 자비스를 다시 켜면 반영됩니다.');
  } else {
    const rl = require('readline').createInterface({ input: process.stdin, output: process.stdout });
    rl.question('새 4자리 암호(숫자): ', a => {
      rl.question('한 번 더 입력: ', b => {
        rl.close();
        if (!/^\d{4}$/.test(a) || a !== b) { console.log('[오류] 숫자 4자리가 아니거나 두 번 입력이 다릅니다.'); process.exit(1); }
        const salt = crypto.randomBytes(16).toString('hex');
        fs.writeFileSync(FILE, JSON.stringify({ salt, hash: hash(a, salt) }));
        console.log('암호를 설정했습니다. 자비스를 다시 켜면 반영됩니다.');
      });
    });
  }
}
