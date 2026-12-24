// AI 사무실 3D 장면 (Three.js)
// 2D 장면이 돌리는 직원 행동 엔진(window.officeCore.P)의 좌표·자세를 읽어서 3D로 그립니다.
// 우주 정거장 안의 사무실: 큰 전망창(별·지구·달·우주선), 책상 위 홀로그램 현황판, 걸어 다니는 직원들.
import * as THREE from '/three.module.min.js';

const FONT = '"Malgun Gothic","Apple SD Gothic Neo",sans-serif';
const X = x => (x - 700) * 0.02, Z = y => (y - 165) * 0.04;      // 2D 좌표 → 3D 좌표
const rnd = (a, b) => a + Math.random() * (b - a);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.canvas = c;
  return t;
}
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function wrap(g, text, maxW) {
  const out = []; let line = '';
  for (const ch of String(text)) { if (g.measureText(line + ch).width > maxW && line) { out.push(line); line = ch; } else line += ch; }
  if (line) out.push(line); return out;
}

export function start(host, core) {
  const P = core.P;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  host.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab';

  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0802);
  const camera = new THREE.PerspectiveCamera(42, 2, 0.1, 400);
  const still = (() => { try { return JSON.parse(localStorage.getItem('jarvis.calm')) === true; } catch { return false; } })();

  // ---------- 조명 ----------
  scene.add(new THREE.HemisphereLight(0xf4dbaa, 0x2f260d, 0.75));
  const sun = new THREE.DirectionalLight(0xfbf3e3, 0.9); sun.position.set(-8, 14, 12); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 12, bottom: -8, near: 1, far: 50 }); sun.shadow.bias = -0.0004;
  scene.add(sun);
  for (const [x, c] of [[-9, 0xe49125], [-3, 0xeec777], [3, 0xe49125], [9, 0xeec777]]) { const l = new THREE.PointLight(c, 18, 16, 1.6); l.position.set(x, 5.4, 5); scene.add(l); }

  const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .55, metalness: .15 }, o));
  const glow = (color, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
  function box(w, h, d, m, x, y, z, parent = scene, shadow = true) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = shadow; parent.add(o); return o; }

  // ---------- 바닥 (격자 + 빛나는 통로) ----------
  const floorTex = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#322610'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(228,145,37,.28)'; g.lineWidth = 2;
    for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.04)'; for (let i = 0; i < 40; i++) g.fillRect(((i * 97) % 16) * 64, ((i * 53) % 8) * 64, 64, 64);
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 16), new THREE.MeshStandardMaterial({ map: floorTex, roughness: .32, metalness: .55 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 8); floor.receiveShadow = true; scene.add(floor);
  for (const z of [4.6, 9.2]) box(30, .015, .06, glow(0xe49125, 1.2), 0, .012, z, scene, false);

  // ---------- 벽 / 전망창 ----------
  const wallM = mat(0x4b3a1b, { roughness: .7, metalness: .35 });
  const WH = 9;
  box(34, 2.2, .5, wallM, 0, 1.1, -.25);                        // 아래 벽
  box(34, WH - 5.6, .5, wallM, 0, 5.6 + (WH - 5.6) / 2, -.25);     // 위 벽
  box(6.0, 3.4, .5, wallM, -14, 3.9, -.25);                     // 왼쪽 (창 밖)
  box(15.6, 3.4, .5, wallM, 9.7, 3.9, -.25);                    // 오른쪽
  for (const x of [-10.5, -6.5, -2.5, 1.5]) box(.28, 3.5, .3, mat(0x806434, { metalness: .6 }), x, 3.9, -.05);   // 창틀
  box(12.4, .2, .4, mat(0x806434, { metalness: .6 }), -4.5, 2.25, -.05);
  box(12.4, .2, .4, mat(0x806434, { metalness: .6 }), -4.5, 5.6, -.05);
  box(34, .1, .08, glow(0xe49125, 1.3), 0, 2.2, .2, scene, false);   // 벽 빛띠
  for (let x = -16; x <= 16; x += 3.5) { box(.05, WH, .02, glow(0x9d7735, .6), x, WH / 2, .01, scene, false); }
      const sideM = mat(0x3b2d13, { roughness: .8 });
  box(.3, WH, 16, sideM, -17.1, WH / 2, 8); box(.3, WH, 16, sideM, 17.1, WH / 2, 8);

  // 창 밖: 별, 지구, 달, 우주선
  // ---------- 창밖: 이든 메인 화면의 구슬 (붉은 입자 구 + 번개 + 붉은 먼지) ----------
  const starGeo = new THREE.BufferGeometry(), sp = [], sc = [];
  for (let i = 0; i < 1600; i++) {
    const r = 180, a = Math.random() * Math.PI * 2, b = (Math.random() - .5) * 1.4;
    sp.push(Math.cos(a) * Math.cos(b) * r * 1.2, 20 + Math.sin(b) * r * .8, -60 - Math.abs(Math.sin(a)) * r);
    const t = Math.random(); sc.push(1, .25 + t * .35, .2 + t * .3);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); starGeo.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 1.3, vertexColors: true, sizeAttenuation: false, fog: false, transparent: true, opacity: .7 })); scene.add(stars);
  const shell = (n, rad) => { const p = new Float32Array(n * 3); for (let k = 0; k < n; k++) { const y = 1 - 2 * (k + .5) / n, r = Math.sqrt(1 - y * y), a = k * 2.399963, j = (.86 + Math.random() * .24) * rad; p[k * 3] = Math.cos(a) * r * j; p[k * 3 + 1] = y * j; p[k * 3 + 2] = Math.sin(a) * r * j; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return g; };
  const orbMat = (size, op) => new THREE.PointsMaterial({ color: 0xff3b30, size, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const earth = new THREE.Group(); earth.position.set(-12, -3.8, -50); scene.add(earth);
  const skyOuter = new THREE.Points(shell(12000, 4.4), orbMat(.09, .5)), skyInner = new THREE.Points(shell(5000, 2.7), orbMat(.08, .4));
  earth.add(skyOuter, skyInner);
  const glowTex = canvasTex(128, 128, (g, w, h) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  const atmo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff2a20, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  atmo.scale.set(26, 26, 1); atmo.position.copy(earth.position); atmo.position.z -= 2; scene.add(atmo);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(.3, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff5a48, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, fog: false }));
  moon.position.set(0, -1.5, -48); scene.add(moon);
  const ship = new THREE.Group();   // 가로질러 날아가는 불똥
  { const sp2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd0c0, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); sp2.scale.set(1.3, 1.3, 1); ship.add(sp2); }
  ship.position.set(-30, -2, -34); scene.add(ship);
  const boltGeo = new THREE.BufferGeometry(); boltGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * 7 * 2 * 3), 3));
  const bolts = new THREE.LineSegments(boltGeo, new THREE.LineBasicMaterial({ color: 0xffe8e0, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); bolts.frustumCulled = false; earth.add(bolts);
  let boltAt = 0;
  function newBolts() { const a = boltGeo.attributes.position.array; let o = 0; for (let b = 0; b < 2; b++) { let x = 0, y = 0, z = 0, ang = Math.random() * 6.28; for (let i = 0; i < 7; i++) { a[o++] = x; a[o++] = y; a[o++] = z; ang += (Math.random() - .5) * 1.5; x += Math.cos(ang) * .55; y += Math.sin(ang) * .55; z += (Math.random() - .5) * .4; a[o++] = x; a[o++] = y; a[o++] = z; } } boltGeo.attributes.position.needsUpdate = true; }
  newBolts();
  function animSky(t, dt) {
    const busy = P.some(p => p.mode === 'run'), c = busy ? 0xff9a3c : 0xff3b30;
    earth.rotation.y += dt * (busy ? .0006 : .00022); earth.rotation.x = Math.sin(t / 3000) * .15; skyInner.rotation.y -= dt * (busy ? .0009 : .0003);
    earth.scale.setScalar(1 + Math.sin(t / (busy ? 200 : 900)) * (busy ? .04 : .02));
    skyOuter.material.color.setHex(c); skyInner.material.color.setHex(c); atmo.material.color.setHex(busy ? 0xff8a2a : 0xff2a20); atmo.material.opacity = busy ? .6 : .45;
    if (t - boltAt > (busy ? 90 : 260)) { boltAt = t; newBolts(); }
    stars.rotation.y = Math.sin(t / 60000) * .02; moon.position.y = -1.5 + Math.sin(t / 2500) * .6; ship.position.x = -34 + ((t / 55) % 90);
  }
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 3.4), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: .05, depthWrite: false }));
  glass.position.set(-4.5, 3.9, -.02); scene.add(glass);

  // ---------- 간판 / 현황판 ----------
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.1), new THREE.MeshBasicMaterial({ map: canvasTex(512, 96, (g, w, h) => { g.clearRect(0, 0, w, h); g.shadowColor = '#e49125'; g.shadowBlur = 18; g.fillStyle = '#f6dbb7'; g.font = '700 44px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ORBITAL OFFICE', w / 2, h / 2); }), transparent: true }));
  sign.position.set(11, 7.7, .15); scene.add(sign);
  const boardTex = canvasTex(512, 320, () => {});
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.25), new THREE.MeshBasicMaterial({ map: boardTex })); board.position.set(3, 6.9, .12); scene.add(board);
  box(3.9, 2.55, .1, mat(0x806434, { metalness: .6 }), 3, 6.9, .06);
  let boardKey = '';
  function drawBoard() {
    const k = core.counts(); const key = JSON.stringify(k); if (key === boardKey) return; boardKey = key;
    const g = boardTex.userData.canvas.getContext('2d'); g.fillStyle = '#f8f2e8'; g.fillRect(0, 0, 512, 320);
    g.fillStyle = '#5a441d'; g.font = '700 38px ' + FONT; g.textAlign = 'center'; g.fillText('업무 현황', 256, 56);
    [['작업 중', k.work, '#d98200'], ['보고 대기', k.rep, '#9c6313'], ['승인됨', k.ok, '#0a8f5d']].forEach(([n, v, col], i) => { g.fillStyle = '#6a5b3f'; g.font = '34px ' + FONT; g.textAlign = 'left'; g.fillText(n, 60, 130 + i * 70); g.fillStyle = col; g.font = '700 42px ' + FONT; g.textAlign = 'right'; g.fillText(v + '건', 452, 130 + i * 70); });
    boardTex.needsUpdate = true;
  }
  // 시계
  const clockTex = canvasTex(256, 256, () => {}); const clock = new THREE.Mesh(new THREE.CircleGeometry(.8, 40), new THREE.MeshBasicMaterial({ map: clockTex })); clock.position.set(6.8, 6.9, .12); scene.add(clock);
  function drawClock() {
    const g = clockTex.userData.canvas.getContext('2d'), d = new Date(); g.clearRect(0, 0, 256, 256);
    g.fillStyle = '#806434'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.fillStyle = '#f8f2e8'; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.fill();
    const hand = (a, l, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(a * 6.2832) * l, 128 - Math.cos(a * 6.2832) * l); g.stroke(); };
    hand((d.getHours() % 12 + d.getMinutes() / 60) / 12, 56, 10, '#3e321b'); hand(d.getMinutes() / 60, 86, 7, '#3e321b'); hand(d.getSeconds() / 60, 94, 3, '#ff4d5e'); clockTex.needsUpdate = true;
  }

  // ---------- 소품 ----------
  function plant(x, z, s = 1) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(.38, .3, .55, 16), mat(0xd9825b)); pot.position.y = .28; pot.castShadow = true; g.add(pot);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, l = new THREE.Mesh(new THREE.ConeGeometry(.12, 1 + (i % 3) * .25, 6), mat(i % 2 ? 0x2fae74 : 0x48d08f)); l.position.set(Math.cos(a) * .3, 1, Math.sin(a) * .3); l.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); l.castShadow = true; g.add(l); }
    scene.add(g); return g;
  }
  plant(X(1356), Z(436), 1.3); plant(X(60), Z(446), 1.2); plant(X(1372), Z(200), 1); plant(X(460), Z(194), .9);
  // 커피 머신 / 프린터 / 서랍장
  { const g = new THREE.Group(); g.position.set(X(72), 0, 1.1); scene.add(g);
    box(2.2, 1.4, 1.2, mat(0x67532e), 0, .7, 0, g); box(1.0, 1.1, .9, mat(0x382f1d), 0, 1.95, 0, g); box(.2, .2, .05, glow(0x28ffaa, 1.4), .25, 2.25, .46, g, false); box(.3, .28, .3, mat(0xffffff), 0, 1.6, .5, g); }
  { const g = new THREE.Group(); g.position.set(X(1085), 0, 1.4); scene.add(g);
    box(2.0, .9, 1.1, mat(0x67532e), 0, .45, 0, g); box(1.9, .7, 1.0, mat(0xded7ca), 0, 1.25, 0, g); box(.14, .14, .05, glow(0x28ffaa, 1.4), .8, 1.3, .52, g, false); }
  for (let i = 0; i < 3; i++) { const g = new THREE.Group(); g.position.set(X(1190) + i * 1.25 + .6, 0, .75); scene.add(g);
    box(1.15, 3.3, 1.0, mat(0x856b3d), 0, 1.65, 0, g); for (let q = 0; q < 4; q++) { box(.95, .7, .04, mat(0xa78954), 0, .5 + q * .78, .52, g, false); box(.3, .08, .05, mat(0xfaecd4), 0, .5 + q * .78, .55, g, false); } }
  // 벤치, 원탁
  { const g = new THREE.Group(); g.position.set(X(252), 0, Z(438)); scene.add(g); box(4, .5, 1.1, mat(0xbaa65b), 0, .5, 0, g); box(4, .8, .2, mat(0x8e7c3c), 0, .95, -.45, g); box(.15, .3, 1, mat(0x403a26), -1.8, .15, 0, g); box(.15, .3, 1, mat(0x403a26), 1.8, .15, 0, g); }
  { const g = new THREE.Group(); g.position.set(X(1080), 0, Z(456)); scene.add(g);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, .1, 32), mat(0xc99a6b)); top.position.y = 1.05; top.castShadow = top.receiveShadow = true; g.add(top);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.14, .2, 1.05, 12), mat(0x806434)); leg.position.y = .52; g.add(leg);
    box(.5, .02, .4, mat(0xffffff), -.4, 1.12, 0, g, false); box(.2, .2, .2, mat(0xff9f5a), .6, 1.2, .1, g); }

  // 보고함 (__EDEN_USER__님 책상)
  const reportBadge = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(64, 64, () => {}), depthTest: false })); reportBadge.scale.set(.8, .8, 1); scene.add(reportBadge);
  const papers = new THREE.Group(); scene.add(papers);
  { const g = new THREE.Group(); g.position.set(X(700), 0, Z(440)); scene.add(g);
    box(5.2, 1.0, 1.6, mat(0x5c461e), 0, .5, 0, g); box(5.5, .14, 1.8, mat(0x7a4b2e), 0, 1.05, 0, g);
    box(5.2, .05, .02, glow(0xe49125, 1.2), 0, .55, .81, g, false);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(3.4, .5), new THREE.MeshBasicMaterial({ map: canvasTex(512, 76, (c, w, h) => { c.fillStyle = '#f8e3c6'; c.font = '700 40px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('__EDEN_USER__님 보고함', w / 2, h / 2); }), transparent: true })); label.position.set(0, .55, .83); g.add(label);
    papers.position.set(X(700) + 1.6, 1.12, Z(440)); }
  let paperN = -1;
  function drawPapers() {
    const n = Math.min(8, core.counts().rep); if (n === paperN) return; paperN = n;
    papers.clear(); for (let k = 0; k < n; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.9, .04, .65), mat(k % 2 ? 0xf0e9de : 0xffffff)); m.position.set((k % 2) * .03, k * .05, 0); m.rotation.y = (k % 3 - 1) * .08; m.castShadow = true; papers.add(m); }
    const c = reportBadge.material.map.userData.canvas.getContext('2d'); c.clearRect(0, 0, 64, 64);
    if (n) { c.fillStyle = '#ff5a6e'; c.beginPath(); c.arc(32, 32, 28, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '700 34px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(core.counts().rep), 32, 34); }
    reportBadge.material.map.needsUpdate = true; reportBadge.visible = n > 0;
    reportBadge.position.set(X(700) + 1.6, 1.9 + n * .05, Z(440));
  }

  // ---------- 책상 + 홀로그램 ----------
  const desks = P.map((p, i) => {
    const g = new THREE.Group(); g.position.set(X(p.hx), 0, 6.6); scene.add(g);
    box(3.0, .12, 1.5, mat(0xc99a6b, { roughness: .5 }), 0, 1.02, 0, g);
    box(2.8, 1.0, 1.3, mat(0x614b25, { metalness: .4 }), 0, .5, .02, g);
    box(2.8, .05, .02, glow(new THREE.Color(p.shirt), 1.5), 0, .9, .68, g, false);
    const led = box(.12, .12, .03, glow(0x28ffaa, 1.5), -1.2, .55, .68, g, false);
    box(.9, .55, .05, mat(0x2b2213), .6, 1.65, -.1, g); box(.1, .3, .1, mat(0x2b2213), .6, 1.2, -.1, g);
    const scr = box(.8, .45, .02, new THREE.MeshBasicMaterial({ color: 0x4e3710 }), .6, 1.65, -.14, g, false);
    box(1.0, .03, .35, mat(0xede8de), -.5, 1.1, .1, g, false);
    // 의자
    const ch = new THREE.Group(); ch.position.set(0, 0, -1.3); g.add(ch);
    box(.9, .1, .9, mat(0x52482f), 0, .62, 0, ch); box(.9, .9, .1, mat(0x52482f), 0, 1.15, -.45, ch); box(.1, .6, .1, mat(0x221e13), 0, .3, 0, ch);
    // 홀로그램 현황판
    const tex = canvasTex(512, 288, () => {});
    const holo = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.9), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    holo.position.set(X(p.hx), 3.7, 3.2); scene.add(holo);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.55, .6, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(p.shirt), transparent: true, opacity: .6, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(X(p.hx), .03, Z(p.y)); scene.add(ring);
    return { g, led, scr, tex, holo, ring, key: '' };
  });
  function drawHolo(p, d, t) {
    const run = p.mode === 'run', bad = p.mode === 'error';
    const msg = (run ? (p.msg || '작업 중') : bad ? '문제가 생겼습니다' : '대기 중').slice(0, 40);
    const key = p.mode + '|' + msg + '|' + (run ? Math.floor(t / 200) : 0); if (key === d.key) return; d.key = key;
    const g = d.tex.userData.canvas.getContext('2d'), col = bad ? '#ff5a6e' : run ? '#ffb84d' : '#e49125';
    g.clearRect(0, 0, 512, 288); g.fillStyle = 'rgba(44,31,5,.55)'; rrect(g, 6, 6, 500, 276, 22); g.fill();
    g.strokeStyle = col; g.lineWidth = 4; rrect(g, 6, 6, 500, 276, 22); g.stroke();
    g.fillStyle = col; g.font = '700 44px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(p.name, 30, 52);
    g.font = '600 26px ' + FONT; g.textAlign = 'right'; g.fillText(bad ? 'ERROR' : run ? 'WORKING' : 'STANDBY', 484, 52);
    g.fillStyle = '#fcf2e4'; g.font = '500 30px ' + FONT; g.textAlign = 'left'; wrap(g, msg, 450).slice(0, 2).forEach((l, i) => g.fillText(l, 30, 124 + i * 42));
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(30, 230, 452, 10);
    if (run) { const x = (t / 6) % 452; g.fillStyle = col; g.fillRect(30 + Math.min(x, 352), 230, 100, 10); } else { g.fillStyle = col; g.fillRect(30, 230, bad ? 452 : 90, 10); }
    d.tex.needsUpdate = true;
  }

  // ---------- 직원 ----------
  const skin = 0xffd9bd;
  function label(text, w, h, fs, bg) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(w, h, (g) => { g.clearRect(0, 0, w, h); if (bg) { g.fillStyle = bg; rrect(g, 2, 2, w - 4, h - 4, h / 2.4); g.fill(); } g.fillStyle = '#fcf3e4'; g.font = '600 ' + fs + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2); }), depthTest: false, transparent: true }));
    s.renderOrder = 10; return s;
  }
  const auraTex = canvasTex(128, 128, (g, w, h) => { const r = g.createRadialGradient(64, 64, 2, 64, 64, 62); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(.25, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  function makeOrb(hex, idx) {
    const col = new THREE.Color(hex), group = new THREE.Group();
    const N = 520, pos = new Float32Array(N * 3), base = new Float32Array(N * 3);
    for (let k = 0; k < N; k++) { const y = 1 - 2 * (k + .5) / N, r = Math.sqrt(1 - y * y), a = k * 2.399963, j = .82 + Math.random() * .3; base[k * 3] = Math.cos(a) * r * j; base[k * 3 + 1] = y * j; base[k * 3 + 2] = Math.sin(a) * r * j; }
    pos.set(base);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: col.clone().lerp(new THREE.Color(0xffffff), .05), size: .05, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
    pts.scale.setScalar(.46); group.add(pts);
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: auraTex, color: 0xfff4e0, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false })); core.scale.setScalar(.7); group.add(core);
    const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: auraTex, color: col, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false })); aura.scale.setScalar(4.2); group.add(aura);
    const M = 36, mp = new Float32Array(M * 3), mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    const motes = new THREE.Points(mg, new THREE.PointsMaterial({ color: col.clone().lerp(new THREE.Color(0xffffff), .5), size: .045, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false })); motes.frustumCulled = false; group.add(motes);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(.7, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); group.add(hit);   // 클릭 판정 전용(보이지 않음)
    return { group, pts, core, aura, motes, mp, M, base, col, N, geo, idx };
  }
  function animOrb(o, p, t) {
    const r = o.orb, run = p.mode === 'run', err = p.mode === 'error';
    r.pts.rotation.y = still ? r.idx : t / (run ? 380 : 1600) + r.idx * 1.3; r.pts.rotation.x = still ? 0 : Math.sin(t / 2600 + r.idx) * .25;
    const pul = still ? 1 : 1 + Math.sin(t / (run ? 150 : 650) + r.idx * 1.7) * (run ? .14 : .06);
    r.aura.scale.setScalar((run ? 5 : 4.2) * pul); r.aura.material.opacity = run ? .95 : .8; r.core.scale.setScalar(.7 * pul);
    const c0 = err ? new THREE.Color(0xff5a6e) : r.col; r.aura.material.color.copy(c0); r.pts.material.color.copy(c0).lerp(new THREE.Color(0xffffff), .05);
    if (run && !still) { const a = r.geo.attributes.position.array, b = r.base; for (let k = 0; k < r.N * 3; k++) a[k] = b[k] + (Math.random() - .5) * .09; r.geo.attributes.position.needsUpdate = true; }
    else if (r.jit) { r.geo.attributes.position.array.set(r.base); r.geo.attributes.position.needsUpdate = true; }
    r.jit = run && !still;
    if (!still) for (let k = 0; k < r.M; k++) { const u = (t / 2400 + k / r.M + r.idx * .17) % 1, ang = u * 6.5 + k * 2.1, rad = .5 + u * .35; r.mp[k * 3] = Math.sin(ang) * rad; r.mp[k * 3 + 1] = -.3 + u * 1.5; r.mp[k * 3 + 2] = Math.cos(ang) * rad; }
    if (!still) r.motes.geometry.attributes.position.needsUpdate = true;
  }
  const people = P.map((p, i) => {
    const root = new THREE.Group(); scene.add(root);
    const body = new THREE.Group(); root.add(body);
    const shirt = mat(new THREE.Color(p.shirt), { roughness: .6, emissive: new THREE.Color(p.shirt), emissiveIntensity: .12 });
    const legs = [-1, 1].map(k => { const l = new THREE.Group(); l.position.set(k * .14, .86, 0); const m = new THREE.Mesh(new THREE.CapsuleGeometry(.11, .6, 4, 8), mat(0x4a402a)); m.position.y = -.42; m.castShadow = true; l.add(m); const sh = new THREE.Mesh(new THREE.BoxGeometry(.2, .1, .32), mat(0xf5f1eb)); sh.position.set(0, -.84, .06); l.add(sh); body.add(l); return l; });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.25, .46, 6, 14), shirt); torso.scale.set(1.1, 1, .8); torso.position.y = 1.32; torso.castShadow = true; body.add(torso);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(.56, .06, .4), mat(0x241d0f)); belt.position.y = .98; body.add(belt);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(.1, .08, .02), glow(0xe49125, 1.6)); badge.position.set(.14, 1.45, .21); body.add(badge);
    const arms = [-1, 1].map(k => { const a = new THREE.Group(); a.position.set(k * .36, 1.58, 0); const m = new THREE.Mesh(new THREE.CapsuleGeometry(.075, .44, 4, 8), shirt); m.position.y = -.3; m.castShadow = true; a.add(m); const h = new THREE.Mesh(new THREE.SphereGeometry(.085, 10, 8), mat(skin)); h.position.y = -.62; a.add(h); body.add(a); return a; });
    const head = new THREE.Group(); head.position.y = 1.98; body.add(head);
    const face = new THREE.Mesh(new THREE.SphereGeometry(.24, 24, 18), mat(skin, { roughness: .7 })); face.castShadow = true; head.add(face);
    const hairM = mat(new THREE.Color(p.hair), { roughness: .8 });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.265, 24, 14, 0, 6.2832, 0, p.style === 'bob' ? 2.2 : 1.75), hairM); cap.position.y = .01; cap.rotation.x = -.15; head.add(cap);
    if (p.style === 'bun') { const b = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 10), hairM); b.position.set(0, .3, -.1); head.add(b); }
    if (p.style === 'pony') { const b = new THREE.Mesh(new THREE.CapsuleGeometry(.07, .3, 4, 8), hairM); b.position.set(0, .0, -.3); b.rotation.x = .5; head.add(b); }
    const eyes = [-1, 1].map(k => { const e = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 6), mat(0x1a1a24)); e.position.set(k * .09, .02, .225); head.add(e); return e; });
    if (p.glasses) for (const k of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.06, .008, 6, 16), mat(0x5b4f39, { metalness: .6 })); r.position.set(k * .09, .02, .235); head.add(r); }
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(.34, 24, 18), new THREE.MeshBasicMaterial({ color: 0xf4d7aa, transparent: true, opacity: .07, depthWrite: false })); head.add(helmet);
    const paper = new THREE.Group(); paper.position.set(0, 1.3, .46); paper.visible = false; body.add(paper);
    for (let k = 0; k < 3; k++) { const sh = new THREE.Mesh(new THREE.BoxGeometry(.5, .04, .36), mat(0xffffff)); sh.position.set(0, k * .03, 0); sh.rotation.x = .9; paper.add(sh); }
    const nm = label(p.name, 256, 56, 30, 'rgba(44,31,5,.7)'); nm.scale.set(1.3, .29, 1); nm.position.y = 2.65; root.add(nm);
    const bub = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(512, 160, () => {}), depthTest: false, transparent: true })); bub.renderOrder = 11; bub.position.y = 3.35; bub.visible = false; root.add(bub);
    // 사람 모습은 숨기고(클릭 판정용으로만 남김), 구슬 입자 + 아우라로 표현
    [...legs, ...arms, head, belt, badge].forEach(o => { o.visible = false; }); torso.visible = false;
    const orb = makeOrb(p.shirt, i); orb.group.position.y = 1.75; body.add(orb.group);
    root.userData.pid = i;
    return { root, body, legs, arms, head, torso, paper, eyes, bub, bubKey: '', yaw: 0, lx: X(p.x), lz: Z(p.y), ph: 0, orb };
  });
  function drawBubble(p, o) {
    let s = p.sayT > 0 ? p.say : p.mode === 'run' ? (p.msg || '작업 중') : p.mode === 'error' ? '문제가 생겼습니다' : '';
    if (s && s.length > 34) s = s.slice(0, 33) + '…';
    if (s === o.bubKey) return; o.bubKey = s; o.bub.visible = !!s; if (!s) return;
    const c = o.bub.material.map.userData.canvas, g = c.getContext('2d'); g.clearRect(0, 0, 512, 160); g.font = '600 34px ' + FONT;
    const lines = wrap(g, s, 400).slice(0, 2), w = Math.max(...lines.map(l => g.measureText(l).width)) + 44, h = lines.length * 46 + 26, x = (512 - w) / 2, y = 8;
    g.fillStyle = p.mode === 'error' ? '#ffdfe3' : p.mode === 'run' && !(p.sayT > 0) ? '#ffe9c4' : '#fcf3e4'; rrect(g, x, y, w, h, 22); g.fill();
    g.beginPath(); g.moveTo(256 - 14, y + h - 2); g.lineTo(256 + 14, y + h - 2); g.lineTo(256, y + h + 18); g.fill();
    g.fillStyle = '#3e2f16'; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => g.fillText(l, 256, y + 36 + i * 46));
    o.bub.material.map.needsUpdate = true; o.bub.scale.set(w / 150, 1.0 * 160 / 150 * .95, 1);
  }
  const lerpAng = (a, b, k) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; };
  function animate(p, o, t, dt) {
    const tx = X(p.x), tz = Z(p.y), vx = tx - o.lx, vz = tz - o.lz; o.lx = tx; o.lz = tz;
    o.root.position.set(tx, 0, tz);
    // 방향
    let yaw = o.yaw;
    if (p.moving && Math.hypot(vx, vz) > .0004) yaw = Math.atan2(vx, vz);
    else if (p.back) yaw = Math.PI;
    else if (p.dir) yaw = p.dir * Math.PI / 2;
    else yaw = 0;
    o.yaw = lerpAng(o.yaw, yaw, Math.min(1, dt * 0.012));
    o.root.rotation.y = o.yaw;
    const sit = p.sit === 'desk' ? .22 : p.sit === 'bench' ? .3 : 0;
    const sw = p.moving ? Math.sin(p.ph * 1.1) : 0;
    o.body.position.y = sit ? -sit : p.moving ? Math.abs(Math.cos(p.ph * 1.1)) * .05 : 0;
    o.body.rotation.x = 0;
    const [aL, aR] = o.arms, [lL, lR] = o.legs;
    lL.rotation.x = sit ? -1.5 : sw * .7; lR.rotation.x = sit ? -1.5 : -sw * .7;
    let L = 0, R = 0, LZ = 0, RZ = 0;
    if (p.carry) { L = R = -1.25; }
    else if (p.moving) { L = -sw * .7; R = sw * .7; }
    else switch (p.pose) {
      case 'type': L = -1.25 + Math.sin(t / 70 + p.i) * .07; R = -1.25 - Math.sin(t / 70 + p.i) * .07; break;
      case 'coffee': L = -.1; R = Math.sin(t / 1300 + p.i) > .35 ? -2.5 : -1.3; break;
      case 'write': L = -.1; R = -2.5 + Math.sin(t / 160) * .15; RZ = -.1; break;
      case 'press': L = -1.6 + Math.sin(t / 240) * .15; R = -1.6 - Math.sin(t / 240) * .15; break;
      case 'water': L = -.1; R = -1.1; break;
      case 'talk': L = -.2; R = -1.0 + Math.sin(t / 220) * .35; break;
      case 'give': L = R = -1.3; break;
      case 'worry': L = R = -2.9; LZ = .25; RZ = -.25; break;
      case 'look': L = R = -.1; break;
      default: L = R = 0;
    }
    aL.rotation.x = L; aR.rotation.x = R; aL.rotation.z = LZ; aR.rotation.z = RZ;
    o.paper.visible = !!p.carry; o.paper.position.y = 1.3 + (sit ? -sit : 0);
    o.head.rotation.x = p.pose === 'look' ? -.15 : (p.pose === 'type' && !p.moving ? .12 : 0); o.head.rotation.y = p.pose === 'talk' ? Math.sin(t / 700 + p.i) * .3 : 0;
    const blink = p.blink < 0; o.eyes.forEach(e => e.scale.y = blink ? .15 : 1);
    o.root.children[o.root.children.length - 2].position.y = 2.65 - sit;
    o.bub.position.y = 3.35 - sit;
    animOrb(o, p, t);
  }

  // ---------- 카메라 (끌어서 돌리기 / 휠 확대) ----------
  const cam = { yaw: 0, pitch: .3, r: 24, ty: 1.6, tz: 6.5, tx: 0, last: 0, zoomed: false };
  let drag = null, moved = 0;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; moved = 0; el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing'; });
  el.addEventListener('pointermove', e => {
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY }; moved += Math.abs(dx) + Math.abs(dy); cam.yaw = Math.max(-1.0, Math.min(1.0, cam.yaw - dx * .004)); cam.pitch = Math.max(.08, Math.min(1.1, cam.pitch + dy * .004)); cam.last = performance.now(); }
    else el.style.cursor = pick(e) !== null ? 'pointer' : 'grab';
  });
  el.addEventListener('pointerup', e => { el.style.cursor = 'grab'; if (drag && moved < 6) { const i = pick(e); if (i !== null) core.poke(P[i]); } drag = null; });
  el.addEventListener('wheel', e => { e.preventDefault(); cam.r = Math.max(7, Math.min(44, cam.r + e.deltaY * .012)); cam.zoomed = true; cam.last = performance.now(); }, { passive: false });
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  function pick(e) {
    const r = el.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(people.map(o => o.body), true)[0]; if (!hit) return null;
    let o = hit.object; while (o && !people.some(q => q.body === o)) o = o.parent; return o ? people.findIndex(q => q.body === o) : null;
  }

  // ---------- 프레임 ----------
  let raf = 0, stopped = false, tPrev = 0, slow = 0;
  function resize() { const w = host.clientWidth || 800, h = host.clientHeight || 400; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (!cam.zoomed) { const hf = 2 * Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect); cam.r = Math.max(13, Math.min(42, Math.max(14.6 / Math.tan(hf / 2), 8.6 / Math.tan(camera.fov * Math.PI / 360)))); } }
  const ro = new ResizeObserver(resize); ro.observe(host); resize();
  function frame(t) {
    if (stopped) return; raf = requestAnimationFrame(frame);
    if (!host.clientWidth || document.hidden) return;
    const dt = Math.min(60, t - (tPrev || t)); tPrev = t;
    const sway = still || performance.now() - cam.last < 6000 ? 0 : Math.sin(t / 5200) * .09;
    const yaw = cam.yaw + sway, cr = Math.cos(cam.pitch) * cam.r;
    camera.position.set(cam.tx + Math.sin(yaw) * cr, cam.ty + Math.sin(cam.pitch) * cam.r, cam.tz + Math.cos(yaw) * cr);
    camera.lookAt(cam.tx, cam.ty + .6, cam.tz);
    if (!still) animSky(t, dt);
    P.forEach((p, i) => animate(p, people[i], t, dt));
    P.forEach((p, i) => {
      const d = desks[i], run = p.mode === 'run', bad = p.mode === 'error';
      d.led.material.color.set(bad ? 0xff5a6e : run ? (Math.sin(t / 180) > 0 ? 0xffb84d : 0x7a5520) : 0x28ffaa);
      d.scr.material.color.set(bad ? 0x6a1020 : run ? (Math.sin(t / 120) > 0 ? 0xffc766 : 0xc8903a) : 0x4e3710);
      d.ring.material.opacity = run ? .55 + Math.sin(t / 200) * .25 : .25; d.ring.scale.setScalar(run ? 1 + Math.sin(t / 300) * .08 : 1);
      d.holo.position.y = 3.7 + (still ? 0 : Math.sin(t / 900 + i) * .06);
      d.holo.lookAt(camera.position.x * .3 + d.holo.position.x * .7, d.holo.position.y, camera.position.z);
      drawHolo(p, d, t); drawBubble(p, people[i]);
    });
    if ((slow -= dt) < 0) { slow = 400; drawBoard(); drawClock(); drawPapers(); }
    reportBadge.position.y = 1.95 + paperN * .05 + (still ? 0 : Math.abs(Math.sin(t / 420)) * .12);
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);
  return {
    stop() { stopped = true; cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); renderer.domElement.remove(); },
    resetCamera() { cam.yaw = 0; cam.pitch = .3; cam.zoomed = false; cam.last = 0; resize(); },
  };
}
