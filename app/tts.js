// 이든 전용 목소리(TTS): PC 안에서 Supertonic 으로 wav 를 만들어 각 기기에 보냄 (글은 밖으로 나가지 않음)
// - 전용 파이썬 환경(~/.eden-tts/venv)과 받아 둔 모델이 있을 때만 사용, 없으면 화면은 기기 기본 음성으로 읽음
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

module.exports = function ({ home, readBody, json }) {
  const DIR = path.join(home, 'tmp-tts');
  const WORKER = path.join(__dirname, 'tts_worker.py');
  const PY = process.env.JARVIS_TTS_PY ||
    path.join(os.homedir(), '.eden-tts', 'venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
  const MODEL = path.join(os.homedir(), '.cache', 'supertonic3', 'onnx', 'vector_estimator.onnx');
  const installed = () => { try { return [PY, WORKER, MODEL].every(f => fs.existsSync(f)); } catch { return false; } };

  let proc = null, ready = false, fatal = '', buf = '', seq = 0, lastUse = 0, queued = 0;
  const waiting = new Map();
  let readyWaiters = [];
  let chain = Promise.resolve();

  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
  try { fs.mkdirSync(DIR, { recursive: true }); } catch {}

  function childEnv() {               // 키·토큰이 들어 있을 수 있는 환경 변수는 넘기지 않음
    const keep = ['PATH', 'Path', 'SystemRoot', 'TEMP', 'TMP', 'USERPROFILE', 'HOME', 'LOCALAPPDATA', 'APPDATA', 'COMSPEC', 'PATHEXT', 'WINDIR', 'JARVIS_TTS_VOICE'];
    const e = { PYTHONIOENCODING: 'utf-8', HF_HUB_OFFLINE: '1', PYTHONUNBUFFERED: '1' };
    for (const k of keep) if (process.env[k] !== undefined) e[k] = process.env[k];
    return e;
  }
  function settle(msg) {
    for (const [, w] of waiting) w({ error: msg });
    waiting.clear(); readyWaiters.forEach(f => f(false)); readyWaiters = [];
  }
  function fail(msg) { fatal = msg; setTimeout(() => { fatal = ''; }, 5 * 60000).unref(); }   // 일시적 오류일 수 있어 5분 뒤 다시 시도
  function start() {
    if (proc || fatal) return;
    const p = spawn(PY, ['-u', WORKER], { windowsHide: true, env: childEnv(), stdio: ['pipe', 'pipe', 'ignore'] });
    proc = p; ready = false; buf = '';
    p.stdin.on('error', () => {});
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', d => {
      if (proc !== p) return;
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        let m; try { m = JSON.parse(line); } catch { continue; }
        if (m.ready) { ready = true; readyWaiters.forEach(f => f(true)); readyWaiters = []; }
        else if (m.fatal) { fail(m.fatal); settle(m.fatal); }
        else if (m.id && waiting.has(m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); w(m); }
      }
    });
    const gone = () => { if (proc !== p) return; proc = null; ready = false; settle('목소리 일꾼이 멈췄습니다.'); };
    p.on('exit', gone);
    p.on('error', () => { fail('목소리 일꾼을 시작하지 못했습니다.'); gone(); });
  }
  function stop() { const p = proc; if (!p) return; proc = null; ready = false; settle('목소리 일꾼을 다시 시작합니다.'); try { p.kill(); } catch {} }
  setInterval(() => { if (proc && !waiting.size && Date.now() - lastUse > 20 * 60000) stop(); }, 60000).unref();   // 20분 안 쓰면 메모리 반납

  function waitReady(ms) {
    if (ready) return Promise.resolve(true);
    if (fatal) return Promise.resolve(false);
    return new Promise(res => { const t = setTimeout(() => res(false), ms); readyWaiters.push(v => { clearTimeout(t); res(v); }); });
  }
  async function synth(text, file) {
    lastUse = Date.now();
    start();
    if (!(await waitReady(60000))) { stop(); return { error: '목소리 준비가 늦어지고 있습니다.' }; }   // 멈춘 일꾼은 버리고 다음에 새로 띄움
    const id = ++seq;
    return new Promise(resolve => {
      const t = setTimeout(() => { waiting.delete(id); stop(); resolve({ error: '목소리 만들기가 너무 오래 걸렸습니다.' }); }, 30000);
      waiting.set(id, m => { clearTimeout(t); resolve(m); });
      try { proc.stdin.write(JSON.stringify({ id, text, path: file }) + '\n'); }
      catch { clearTimeout(t); waiting.delete(id); resolve({ error: '목소리 일꾼에게 전달하지 못했습니다.' }); }
    });
  }

  async function api(req, res, url) {
    if (url === '/api/tts/status' && req.method === 'GET') {
      const ok = installed() && !fatal;
      json(res, 200, { available: ok });
      if (ok) { lastUse = Date.now(); start(); }   // 화면을 열 때 미리 데워 둠
      return true;
    }
    if (url === '/api/tts' && req.method === 'POST') {
      const body = await readBody(req);
      const text = String((body && body.text) || '').trim().slice(0, 300);
      if (!text) { json(res, 400, { error: '읽을 글이 없습니다.' }); return true; }
      if (!installed() || fatal) { json(res, 503, { error: '이 PC에서는 이든 목소리를 쓸 수 없습니다.' }); return true; }
      if (queued >= 8) { json(res, 429, { error: '잠시 후 다시 시도해 주세요.' }); return true; }
      queued++;
      const file = path.join(DIR, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.wav`);
      const job = chain.then(async () => {
        try {
          if (res.destroyed) return;              // 그만 듣기를 누른 요청은 만들지 않음
          const m = await synth(text, file);
          if (m.error) return json(res, 502, { error: '목소리를 만들지 못했습니다.' });
          const wav = fs.readFileSync(file);
          res.writeHead(200, { 'content-type': 'audio/wav', 'content-length': wav.length, 'cache-control': 'no-store' });
          res.end(wav);
        } catch { if (!res.headersSent) json(res, 500, { error: '목소리를 만드는 중 문제가 생겼습니다.' }); }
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
