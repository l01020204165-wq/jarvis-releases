// 자동 백업: 저장 폴더(JARVIS)의 자료를 하루 한 번 'JARVIS\백업\날짜' 로 복사 (최근 7일치 보관)
// 암호·접속 키('.'으로 시작하는 폴더), 카메라 사진, 문서 제작 도구는 백업하지 않음
const fs = require('fs');
const path = require('path');
const fsp = fs.promises;

module.exports = function createBackup({ HOME, json }) {
  const ROOT = path.join(HOME, '백업');
  const KEEP = 7;
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  const SKIP = new Set(['백업', 'node_modules', '카메라보관']); // 카메라 사진은 자체 보관 기한이 있어 제외
  let running = null, lastError = '';

  const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const list = () => { try { return fs.readdirSync(ROOT).filter(n => DAY.test(n)).sort().reverse(); } catch { return []; } };

  async function copyDir(from, to, rel, failed) {
    await fsp.mkdir(to, { recursive: true });
    for (const e of await fsp.readdir(from, { withFileTypes: true })) {
      if (SKIP.has(e.name) || e.name.startsWith('.') || e.name.startsWith('~$')) continue;   // '.'으로 시작: 암호·접속 키 등
      const r = rel ? rel + '/' + e.name : e.name;
      if (r === '사무실/도구') continue;
      const src = path.join(from, e.name), dst = path.join(to, e.name);
      try {
        if (e.isDirectory()) await copyDir(src, dst, r, failed);
        else if (e.isFile()) await fsp.copyFile(src, dst);   // 바로 가기(링크)는 따라가지 않음
      } catch { failed.push(r); }
    }
  }

  // 일부를 복사하지 못한 백업에는 표시 파일을 남겨, 다시 시도하고 오류를 계속 보여줌
  const MARK = '.불완전';
  const partial = name => fs.existsSync(path.join(ROOT, name, MARK));
  const failText = (n, first) => `파일 ${n}개를 복사하지 못했습니다 (예: ${first})`;

  async function fillMissing(from, to) {
    await fsp.mkdir(to, { recursive: true });
    for (const e of await fsp.readdir(from, { withFileTypes: true })) {
      const src = path.join(from, e.name), dst = path.join(to, e.name);
      if (e.isDirectory()) await fillMissing(src, dst);
      else if (!fs.existsSync(dst)) await fsp.copyFile(src, dst);
    }
  }

  async function make() {
    const name = today(), tmp = path.join(ROOT, '.만드는중'), dst = path.join(ROOT, name), old = dst + '.이전';
    const failed = [];
    // 지난번에 바꾸다 멈췄으면 예전 백업부터 제자리로
    if (!fs.existsSync(dst) && fs.existsSync(old)) await fsp.rename(old, dst);
    await fsp.rm(tmp, { recursive: true, force: true });
    await copyDir(HOME, tmp, '', failed);
    if (failed.length) {
      lastError = failText(failed.length, failed[0]);
      // 온전한 오늘 백업이 이미 있으면 그대로 둠
      if (fs.existsSync(dst) && !partial(name)) { await fsp.rm(tmp, { recursive: true, force: true }); return name; }
      // 앞선 시도에서는 복사됐던 파일이 이번에 실패해도 잃지 않도록, 없는 파일은 가져옴
      if (partial(name)) await fillMissing(dst, tmp);
      await fsp.writeFile(path.join(tmp, MARK), lastError);
    }
    await fsp.rm(old, { recursive: true, force: true });
    if (fs.existsSync(dst)) await fsp.rename(dst, old);
    try { await fsp.rename(tmp, dst); }
    catch (e) { if (fs.existsSync(old)) await fsp.rename(old, dst); throw e; }
    await fsp.rm(old, { recursive: true, force: true });
    if (!failed.length) lastError = '';
    // 온전한 백업과 불완전한 백업은 따로 7개씩 셈 (불완전한 것이 온전한 것을 밀어내지 않게)
    const all = list();
    for (const n of [...all.filter(d => !partial(d)).slice(KEEP), ...all.filter(partial).slice(KEEP)]) await fsp.rm(path.join(ROOT, n), { recursive: true, force: true });
    return name;
  }

  function run() {
    if (!running) running = make().catch(e => { lastError = '백업하지 못했습니다: ' + (e.code || e.message); return null; }).finally(() => { running = null; });
    return running;
  }
  const status = () => {
    const days = list();
    let error = lastError;
    if (!error && days[0] && partial(days[0])) { try { error = fs.readFileSync(path.join(ROOT, days[0], MARK), 'utf8'); } catch {} }
    return { dir: ROOT, last: days[0] || null, count: days.length, running: !!running, error };
  };

  function start() {
    const tick = () => { if (list()[0] !== today() || partial(today())) run(); };
    setTimeout(tick, 15000).unref();
    setInterval(tick, 60 * 60 * 1000).unref();
  }

  async function api(req, res, url) {
    if (url !== '/api/backup') return false;
    if (req.method === 'POST') await run();
    json(res, 200, status());
    return true;
  }

  return { start, api, run, status };
};
