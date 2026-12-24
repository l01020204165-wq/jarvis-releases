const EDEN_USER = require('./userconf').name;
// 3단계: PC 손발 — 말로 프로그램/폴더 열기, 파일 찾기, 화면 보기, 클립보드 읽기
// 원칙: AI 를 거치지 않는 정해진 동작만. 프로그램은 허용 목록만, 파일은 허용 확장자만 열기,
//       삭제·전송·설치·결제 같은 위험한 동작은 만들지 않음. 네트워크 드라이브(NAS)는 건드리지 않음.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFile } = require('child_process');

const IS_WIN = process.platform === 'win32';
const eul = w => { const c = w.charCodeAt(w.length - 1); return (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0) ? w + '을' : w + '를'; };
const pad = n => String(n).padStart(2, '0');

// 말 → 실행 (이름은 고정 목록, 사용자 입력이 명령에 들어가지 않음)
const APPS = [
  [/계산기/, 'calc.exe', '계산기'], [/메모장/, 'notepad.exe', '메모장'], [/그림판/, 'mspaint.exe', '그림판'],
  [/엑셀|excel/i, 'excel.exe', '엑셀'], [/워드|word/i, 'winword.exe', '워드'], [/파워\s*포인트|ppt|powerpoint/i, 'powerpnt.exe', '파워포인트'],
  [/크롬|chrome/i, 'chrome.exe', '크롬'], [/엣지|edge/i, 'msedge.exe', '엣지'], [/탐색기/, 'explorer.exe', '탐색기'],
  [/캡처\s*도구|캡쳐\s*도구|스니핑/, 'snippingtool.exe', '캡처 도구'], [/아웃룩|outlook/i, 'outlook.exe', '아웃룩'],
  [/팀즈|teams/i, 'ms-teams.exe', '팀즈'], [/작업\s*관리자/, 'taskmgr.exe', '작업 관리자'],
];
const OPENABLE = new Set(['.xlsx', '.xls', '.xlsm', '.csv', '.pptx', '.ppt', '.docx', '.doc', '.hwp', '.hwpx', '.pdf', '.txt', '.md',
  '.png', '.jpg', '.jpeg', '.gif', '.bmp', '.webp', '.json', '.dwg', '.dxf']);
const SKIP_DIR = /^(node_modules|\.git|AppData|\$RECYCLE\.BIN|System Volume Information|\.backup|\.jarvis|도구)$/i;

module.exports = function (home) {
  const roots = () => {
    const h = os.homedir(), r = [];
    const add = p => { try { if (p && !p.startsWith('\\\\') && fs.existsSync(p) && !r.includes(p)) r.push(p); } catch {} };
    for (const d of ['Desktop', 'Documents', 'Downloads']) add(path.join(h, d));
    try { for (const d of fs.readdirSync(path.join(h, 'OneDrive'))) { if (/바탕 화면|Desktop|문서|Documents/.test(d)) add(path.join(h, 'OneDrive', d)); } } catch {}
    add(path.join(h, 'OneDrive')); add(home);
    return r;
  };
  const FOLDERS = () => ([
    [/다운로드/, path.join(os.homedir(), 'Downloads'), '다운로드'], [/바탕\s*화면/, roots().find(x => /바탕 화면|Desktop/.test(x)) || path.join(os.homedir(), 'Desktop'), '바탕 화면'],
    [/(내\s*)?문서/, path.join(os.homedir(), 'Documents'), '문서'], [/사무실\s*(자료|문서|서랍)|기억\s*서랍/, path.join(home, '사무실'), '사무실 자료'],
    [/받은\s*파일/, path.join(home, '받은파일'), '받은 파일'], [/카메라\s*(보관|사진)/, path.join(home, '카메라보관'), '카메라 보관'],
    [/(?:(?:^|\s)이든|자비스)\s*폴더/, home, '이든 폴더'],
  ]);

  function launch(cmd, args) {
    try { const c = spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: false, shell: false }); c.on('error', () => {}); c.unref(); return true; } catch { return false; }
  }
  function startApp(exe) {
    if (!IS_WIN) return false;
    return launch('cmd.exe', ['/c', 'start', '', exe]);
  }
  function openPath(p) {
    if (!IS_WIN) return false;
    return launch('explorer.exe', [p]);
  }
  function openFile(p) { // 파일 열기: cmd start (확장자 허용 목록만 통과한 경로)
    if (!IS_WIN) return false;
    return launch('cmd.exe', ['/c', 'start', '', p]);
  }

  // ----- 파일 찾기 -----
  const lastFound = new Map(); // id -> 경로 (화면에서 id 로만 열 수 있음)
  function search(words, ms = 5000) {
    const t0 = Date.now(), out = [], seen = new Set();
    const ok = n => words.every(w => n.toLowerCase().includes(w));
    const walk = (dir, depth) => {
      if (out.length >= 60 || Date.now() - t0 > ms || depth > 5) return;
      let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const e of ents) {
        if (Date.now() - t0 > ms) return;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) { if (!SKIP_DIR.test(e.name)) walk(p, depth + 1); }
        else if (e.isFile() && OPENABLE.has(path.extname(e.name).toLowerCase()) && ok(e.name) && !seen.has(p)) {
          seen.add(p); try { out.push({ p, name: e.name, m: fs.statSync(p).mtimeMs }); } catch {}
        }
      }
    };
    for (const r of roots()) walk(r, 0);
    out.sort((a, b) => b.m - a.m);
    return out.slice(0, 8);
  }
  const STOP = /(파일|문서|자료|찾아|찾아줘|검색|검색해|줘|좀|어디|있어|있나|내|나의|에서|관련|이라는|라는|이름|들어간|들어있는|해줘|해\s*줘|주세요|보여|열어|저장한|만든|엑셀|워드|ppt|pdf|한글)/gi;

  // ----- 화면 캡처 / 클립보드 (PowerShell) -----
  function ps(script, ms = 15000) {
    return new Promise(res => {
      if (!IS_WIN) return res({ ok: false, out: '' });
      execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { timeout: ms, windowsHide: true, maxBuffer: 4e6, encoding: 'utf8' },
        (err, stdout) => res({ ok: !err, out: String(stdout || '') }));
    });
  }
  async function screenshot() {
    const d = new Date();
    const dir = path.join(home, '받은파일', `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}_화면캡처.png`);
    const esc = file.replace(/'/g, "''");
    const r = await ps(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.SystemInformation]::VirtualScreen; ` +
      `$bmp=New-Object System.Drawing.Bitmap $b.Width,$b.Height; $g=[System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($b.Left,$b.Top,0,0,$bmp.Size); ` +
      `$w=[Math]::Min(1600,$b.Width); $h=[int]($b.Height*$w/$b.Width); $s=New-Object System.Drawing.Bitmap $w,$h; $g2=[System.Drawing.Graphics]::FromImage($s); ` +
      `$g2.InterpolationMode='HighQualityBicubic'; $g2.DrawImage($bmp,0,0,$w,$h); $s.Save('${esc}',[System.Drawing.Imaging.ImageFormat]::Png); $g2.Dispose();$g.Dispose();$s.Dispose();$bmp.Dispose()`);
    if (!r.ok || !fs.existsSync(file)) return null;
    return path.relative(home, file).split(path.sep).join('/');
  }
  async function clipboard() {
    const r = await ps('Get-Clipboard -Raw');
    return r.ok ? r.out.replace(/\r\n/g, '\n').trim().slice(0, 6000) : '';
  }

  // ----- 채팅 가로채기 -----
  // 반환: null(해당 없음) | {reply, items?} | {screenshot:true} | {clip:'내용'}
  async function chat(text) {
    const t = String(text || '').trim();
    if (!t || t.length > 120 && !/클립보드/.test(t)) return null;
    if (!IS_WIN) return null;
    const make = /(만들|작성|정리해|변환|수정|보내|메일|삭제|지워|설치|결제)/;
    // 1) 화면 보기
    if (/(지금|내|이|현재|pc|컴퓨터)\s*(화면|스크린)/i.test(t) && /(봐|보고|캡처|캡쳐|분석|설명|읽어|뭐)/.test(t) && !/(사무실|(?:^|\s)이든|자비스)\s*화면/.test(t) && !/(전환|띄워|이동)/.test(t)) return { screenshot: true };
    // 2) 클립보드
    if (/클립\s*보드/.test(t) && /(요약|번역|정리|읽어|알려|뭐|분석|설명)/.test(t)) { const c = await clipboard(); return c ? { clip: c } : { reply: '클립보드가 비어 있습니다, ' + EDEN_USER + '님.' }; }
    if (make.test(t)) return null;
    // 3) 파일 찾기
    if (/(찾아|검색)/.test(t) && /(파일|문서|자료|엑셀|워드|ppt|pdf|한글|점검표|보고서|회의록|도면)/i.test(t)) {
      const words = t.replace(STOP, ' ').replace(/[^0-9A-Za-z가-힣._ -]/g, ' ').split(/\s+/).map(w => w.toLowerCase()).filter(w => w.length >= 1);
      if (!words.length) return { reply: '어떤 이름의 파일을 찾을까요, ' + EDEN_USER + '님? 파일 이름 일부를 말씀해 주세요.' };
      const found = search(words);
      lastFound.clear();
      const items = found.map((f, i) => { const id = 'f' + Date.now().toString(36) + i; lastFound.set(id, f.p); return { id, name: f.name, folder: path.dirname(f.p).replace(os.homedir(), '~'), date: new Date(f.m).toLocaleDateString('ko-KR') }; });
      return { reply: items.length ? `"${words.join(' ')}" 관련 파일 ${items.length}개를 찾았습니다, ${EDEN_USER}님. 열 파일을 눌러 주세요.` : `"${words.join(' ')}" 이(가) 들어간 파일을 찾지 못했습니다, ${EDEN_USER}님. (문서·다운로드·바탕화면·OneDrive 를 찾았습니다)`, items };
    }
    // 4) 폴더 열기
    if (/(열어|띄워|보여|켜)/.test(t) && /폴더/.test(t)) {
      for (const [re, p, nm] of FOLDERS()) if (re.test(t)) { try { fs.mkdirSync(p, { recursive: true }); } catch {} return openPath(p) ? { reply: `${nm} 폴더를 열었습니다, ${EDEN_USER}님.` } : { reply: '폴더를 열지 못했습니다.' }; }
    }
    // 5) 프로그램 열기
    if (/(열어|켜|켜줘|실행|띄워)/.test(t) && !/(사무실|화면|자비스)/.test(t)) {
      for (const [re, exe, nm] of APPS) if (re.test(t)) return startApp(exe) ? { reply: `${eul(nm)} 실행했습니다, ${EDEN_USER}님.` } : { reply: `${eul(nm)} 실행하지 못했습니다.` };
    }
    return null;
  }

  async function api(req, res, url, json, readBody) {
    if (req.method === 'POST' && url === '/api/pc/open') {
      let b; try { b = await readBody(req); } catch { return json(res, 400, { error: 'bad' }), true; }
      const p = lastFound.get(String(b.id || ''));
      if (!p || !OPENABLE.has(path.extname(p).toLowerCase()) || !fs.existsSync(p)) return json(res, 404, { error: '다시 찾아 주세요.' }), true;
      return json(res, 200, { ok: openFile(p) }), true;
    }
    if (req.method === 'POST' && url === '/api/pc/reveal') {
      let b; try { b = await readBody(req); } catch { return json(res, 400, { error: 'bad' }), true; }
      const p = lastFound.get(String(b.id || '')); if (!p || !fs.existsSync(p)) return json(res, 404, { error: '다시 찾아 주세요.' }), true;
      return json(res, 200, { ok: launch('explorer.exe', ['/select,' + p]) }), true;
    }
    return false;
  }
  return { chat, api, screenshot, search, clipboard, roots };
};
