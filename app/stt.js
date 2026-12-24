// PC 음성 인식(STT): 폰·노트북이 녹음한 짧은 소리를 PC 안에서 글자로 바꿈 (소리는 밖으로 나가지 않음, 처리 뒤 바로 삭제)
// - 브라우저 기본 음성 인식(특히 아이폰)이 자주 못 알아듣는 문제를 피하기 위한 방법
// - 이미 PC에 설치된 faster-whisper 와 받아 둔 모델만 사용 (새로 내려받지 않음, 사용료 없음, API 키 없음)
// - 쓸 수 없으면 status.available=false 가 되고, 화면은 예전 방식(브라우저 음성 인식)으로 돌아감
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFile } = require('child_process');

module.exports = function ({ home, readRaw, json }) {
  const DIR = path.join(home, 'tmp-stt');
  const WORKER = path.join(__dirname, 'stt_worker.py');
  const IS_WIN = process.platform === 'win32';
  const cands = [
    process.env.JARVIS_STT_PY,
    path.join(os.homedir(), 'OpenUltron', '.venv', IS_WIN ? 'Scripts/python.exe' : 'bin/python'),
  ].filter(Boolean);
  const PY = cands.find(p => { try { return fs.existsSync(p); } catch { return false; } }) || '';

  let proc = null, ready = false, fatal = '', device = '', buf = '', seq = 0, lastUse = 0, importOK = null, importP = null;
  const waiting = new Map();
  let readyWaiters = [];
  let chain = Promise.resolve(), queued = 0;

  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
  try { fs.mkdirSync(DIR, { recursive: true }); } catch {}

  function checkImport() {            // faster_whisper 가 실제로 불러와지는지 한 번만 확인
    if (importOK === true) return Promise.resolve(true);
    if (!PY || !fs.existsSync(WORKER)) return Promise.resolve(false);
    if (importP) return importP;
    importP = new Promise(res => {
      execFile(PY, ['-c', 'import faster_whisper'], { timeout: 90000, windowsHide: true, env: childEnv() }, err => { importOK = !err; importP = null; res(importOK); });
    });
    return importP;
  }
  function childEnv() {               // 키·토큰이 들어 있을 수 있는 환경 변수는 넘기지 않음
    const keep = ['PATH', 'Path', 'SystemRoot', 'TEMP', 'TMP', 'USERPROFILE', 'HOME', 'LOCALAPPDATA', 'APPDATA', 'COMSPEC', 'PATHEXT', 'WINDIR', 'JARVIS_STT_MODEL'];
    const e = { PYTHONIOENCODING: 'utf-8', HF_HUB_OFFLINE: '1', PYTHONUNBUFFERED: '1' };
    for (const k of keep) if (process.env[k] !== undefined) e[k] = process.env[k];
    return e;
  }
  function start() {
    if (proc || fatal) return;
    proc = spawn(PY, ['-u', WORKER], { windowsHide: true, env: childEnv(), stdio: ['pipe', 'pipe', 'ignore'] });
    ready = false; buf = '';
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', d => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line) continue;
        let m; try { m = JSON.parse(line); } catch { continue; }
        if (m.ready) { ready = true; device = m.device || ''; readyWaiters.forEach(f => f(true)); readyWaiters = []; }
        else if (m.fatal) { fatal = m.fatal; readyWaiters.forEach(f => f(false)); readyWaiters = []; }
        else if (m.id && waiting.has(m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); w(m); }
      }
    });
    proc.on('exit', () => {
      proc = null; ready = false;
      for (const [, w] of waiting) w({ error: '음성 인식 일꾼이 멈췄습니다.' });
      waiting.clear(); readyWaiters.forEach(f => f(false)); readyWaiters = [];
    });
    proc.on('error', () => { fatal = fatal || '음성 인식 일꾼을 시작하지 못했습니다.'; });
  }
  setInterval(() => {                 // 20분 안 쓰면 메모리 반납
    if (proc && Date.now() - lastUse > 20 * 60000) { try { proc.kill(); } catch {} }
  }, 60000).unref();

  function waitReady(ms) {
    if (ready) return Promise.resolve(true);
    if (fatal) return Promise.resolve(false);
    return new Promise(res => { const t = setTimeout(() => res(false), ms); readyWaiters.push(v => { clearTimeout(t); res(v); }); });
  }
  const HALLUC = /(시청해 주셔서|구독과 좋아요|MBC 뉴스|자막 제공|이든, 일정, 메일)/;
  function transcribe(file) {
    return new Promise(async resolve => {
      lastUse = Date.now();
      start();
      if (!(await waitReady(120000))) return resolve({ error: '음성 인식 준비가 늦어지고 있습니다.' });
      const id = ++seq;
      const t = setTimeout(() => { waiting.delete(id); resolve({ error: '인식 시간이 너무 오래 걸렸습니다.' }); }, 40000);
      waiting.set(id, m => { clearTimeout(t); resolve(m); });
      try { proc.stdin.write(JSON.stringify({ id, path: file }) + '\n'); }
      catch { clearTimeout(t); waiting.delete(id); resolve({ error: '음성 인식 일꾼에게 전달하지 못했습니다.' }); }
    });
  }

  async function api(req, res, url) {
    if (url === '/api/stt/status' && req.method === 'GET') {
      const ok = !!PY && fs.existsSync(WORKER) && !fatal && (await checkImport());
      json(res, 200, { available: ok, ready, device, hint: ok && !ready ? '첫 사용 때 모델을 여는 데 10~30초 걸립니다.' : '' });
      if (ok && !proc) start();       // 화면을 열 때 미리 데워 둠
      return true;
    }
    if (url === '/api/stt' && req.method === 'POST') {
      let body; try { body = await readRaw(req); } catch { json(res, 413, { error: '소리가 너무 깁니다.' }); return true; }
      if (body.length < 1200) { json(res, 200, { text: '' }); return true; }
      if (body.length > 8 * 1024 * 1024) { json(res, 413, { error: '소리가 너무 깁니다.' }); return true; }
      if (!(await checkImport()) || fatal) { json(res, 503, { error: '이 PC에서는 음성 인식을 쓸 수 없습니다.' }); return true; }
      if (queued >= 3) { json(res, 429, { error: '잠시 후 다시 말씀해 주세요.' }); return true; }
      const q = new URL(req.url, 'http://x').searchParams;
      const ext = (/^(webm|mp4|m4a|wav|ogg|caf)$/.test(q.get('ext') || '') ? q.get('ext') : 'webm');
      const file = path.join(DIR, `${Date.now()}-${seq}.${ext}`);
      queued++;
      const job = chain.then(async () => {
        try {
          fs.writeFileSync(file, body);
          const m = await transcribe(file);
          if (m.error) return json(res, 502, { error: '음성 인식에 실패했습니다.' });
          let text = String(m.text || '').trim();
          if (HALLUC.test(text) || text.length > 400) text = '';
          json(res, 200, { text });
        } catch (e) { json(res, 500, { error: '음성 인식 중 문제가 생겼습니다.' }); }
        finally { queued--; try { fs.rmSync(file, { force: true }); } catch {} }
      });
      chain = job.catch(() => {});
      await job;
      return true;
    }
    return false;
  }
  return { api };
};
