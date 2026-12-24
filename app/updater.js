'use strict';
// J.A.R.V.I.S. 자동 업데이트
// - version.json 의 updateUrl(manifest.json)을 확인해 새 버전이 있으면 알려 줌
// - 사용자가 [업데이트]를 누르면 바뀐 파일만 내려받아 SHA-256으로 검증한 뒤 교체
// - 교체 전 파일은 .backup/<이전버전>/ 에 보관, 내 기록·메모(JARVIS 폴더)는 건드리지 않음
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const APP_DIR = __dirname;
const VERSION_FILE = path.join(APP_DIR, 'version.json');
// 실행 중인 배치 파일은 고치면 위험하므로 업데이트 대상에서 제외
const PINNED = new Set(['run.cmd', 'start-windows.bat', 'start-windows-tablet.bat', 'start-mac-linux.sh', 'start-mac-linux-tablet.sh']);
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;

function readVersion() {
  try { return JSON.parse(fs.readFileSync(VERSION_FILE, 'utf8')); } catch { return { version: '0.0.0' }; }
}
function cmpVer(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d; }
  return 0;
}
function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
function safeRel(rel) {
  if (typeof rel !== 'string' || !rel || rel.length > 200) return null;
  if (rel.startsWith('/') || rel.includes('\\') || rel.split('/').some(p => !p || p === '..' || p.startsWith('.'))) return null;
  const abs = path.resolve(APP_DIR, rel);
  if (!abs.startsWith(APP_DIR + path.sep)) return null;
  return abs;
}
async function getBuf(url) {
  const bust = (url.includes('?') ? '&' : '?') + '_=' + Date.now();   // GitHub 캐시(최대 5분)가 옛 파일을 주는 문제 방지
  const r = await fetch(url + bust, { cache: 'no-store', headers: { 'user-agent': 'jarvis-updater' } });
  if (r.status === 404) throw new Error('아직 올라온 업데이트가 없습니다');
  if (!r.ok) throw new Error(`서버 응답 ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

const state = { current: readVersion().version, latest: null, notes: [], available: false, checkedAt: null, error: null, manifest: null, manifestUrl: null };

async function check() {
  const v = readVersion();
  state.current = v.version;
  const url = process.env.JARVIS_UPDATE_URL || v.updateUrl;
  if (!url) { state.error = '업데이트 주소가 설정되지 않았습니다.'; return status(); }
  try {
    const m = JSON.parse((await getBuf(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now())).toString('utf8'));
    if (!m || !m.version || !m.files || typeof m.files !== 'object') throw new Error('업데이트 정보 형식이 올바르지 않습니다.');
    state.manifest = m; state.manifestUrl = url;
    state.latest = m.version; state.notes = Array.isArray(m.notes) ? m.notes.slice(0, 20).map(String) : [];
    state.available = cmpVer(m.version, v.version) > 0;
    state.error = null;
  } catch (e) {
    state.error = /아직 올라온/.test(e.message) ? '현재 최신 버전입니다. (' + e.message + ')' : '업데이트 확인 실패: ' + e.message;
  }
  state.checkedAt = new Date().toISOString();
  return status();
}
function status() {
  const { manifest, manifestUrl, ...pub } = state; return pub;
}

async function apply() {
  if (!state.manifest || !state.available) await check();
  if (!state.available) throw new Error(state.error || '이미 최신 버전입니다.');
  const m = state.manifest;
  const base = new URL(m.base || 'app/', state.manifestUrl).toString();
  const old = readVersion();
  // 1) 바뀐 파일만 내려받아 검증 (아직 아무것도 덮어쓰지 않음)
  const todo = [];
  for (const [rel, hash] of Object.entries(m.files)) {
    if (PINNED.has(rel)) continue;
    const abs = safeRel(rel);
    if (!abs || !/^[0-9a-f]{64}$/.test(String(hash))) throw new Error('잘못된 파일 목록: ' + rel);
    if (fs.existsSync(abs) && sha256(fs.readFileSync(abs)) === hash) continue;
    const buf = await getBuf(base + rel.split('/').map(encodeURIComponent).join('/'));
    if (sha256(buf) !== hash) throw new Error('파일 검증 실패(손상됨): ' + rel);
    todo.push([rel, abs, buf]);
  }
  // 2) 기존 파일 백업 후 교체
  const backup = path.join(APP_DIR, '.backup', String(old.version));
  for (const [rel, abs, buf] of todo) {
    if (fs.existsSync(abs)) {
      const b = path.join(backup, rel);
      fs.mkdirSync(path.dirname(b), { recursive: true });
      fs.copyFileSync(abs, b);
    }
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    const tmp = abs + '.updating';
    fs.writeFileSync(tmp, buf);
    fs.renameSync(tmp, abs);
  }
  // 3) 버전 기록 (업데이트 주소는 새 매니페스트가 지정하면 따름)
  fs.writeFileSync(VERSION_FILE, JSON.stringify({ version: m.version, updateUrl: m.updateUrl || old.updateUrl }, null, 2) + '\n');
  state.current = m.version; state.available = false;
  return { from: old.version, to: m.version, changed: todo.map(t => t[0]) };
}

function startAutoCheck(log) {
  const run = () => check().then(s => { if (s.available) log(`  새 버전 ${s.latest} 이(가) 있습니다. 앱의 [업데이트] 버튼을 누르세요.`); }).catch(() => {});
  setTimeout(run, 5000).unref();
  setInterval(run, CHECK_EVERY_MS).unref();
}

module.exports = { check, apply, status, startAutoCheck, readVersion, cmpVer, sha256, PINNED };
