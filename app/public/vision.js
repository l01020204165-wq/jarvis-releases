// J.A.R.V.I.S. 눈 — 노트북 웹캠으로 모션·자리 감지, 손에 든 물건 인식 (모두 이 기기 안에서 처리, 영상은 밖으로 안 나감)
// - 모션 감지: 화면 차이(가벼움, AI 비용 없음)
// - 사람·물건 인식: COCO-SSD(80종) 모델을 브라우저에서 실행 (/vendor/ 에 같이 들어 있음)
// - 사진은 '손에 든 물건이 2.5초 이상 안정적으로 보일 때'만 한 장 포착해서 알려 줌
(function () {
  const KO = { person:'사람', bicycle:'자전거', car:'자동차', motorcycle:'오토바이', airplane:'비행기', bus:'버스', train:'기차', truck:'트럭', boat:'배', 'traffic light':'신호등', 'fire hydrant':'소화전', 'stop sign':'정지 표지판', 'parking meter':'주차 미터기', bench:'벤치', bird:'새', cat:'고양이', dog:'강아지', horse:'말', sheep:'양', cow:'소', elephant:'코끼리', bear:'곰', zebra:'얼룩말', giraffe:'기린', backpack:'배낭', umbrella:'우산', handbag:'핸드백', tie:'넥타이', suitcase:'여행가방', frisbee:'원반', skis:'스키', snowboard:'스노보드', 'sports ball':'공', kite:'연', 'baseball bat':'야구 방망이', 'baseball glove':'야구 글러브', skateboard:'스케이트보드', surfboard:'서핑보드', 'tennis racket':'테니스 라켓', bottle:'병', 'wine glass':'유리잔', cup:'컵', fork:'포크', knife:'칼', spoon:'숟가락', bowl:'그릇', banana:'바나나', apple:'사과', sandwich:'샌드위치', orange:'오렌지', broccoli:'브로콜리', carrot:'당근', 'hot dog':'핫도그', pizza:'피자', donut:'도넛', cake:'케이크', chair:'의자', couch:'소파', 'potted plant':'화분', bed:'침대', 'dining table':'식탁', toilet:'변기', tv:'TV', laptop:'노트북', mouse:'마우스', remote:'리모컨', keyboard:'키보드', 'cell phone':'휴대폰', microwave:'전자레인지', oven:'오븐', toaster:'토스터', sink:'싱크대', refrigerator:'냉장고', book:'책', clock:'시계', vase:'꽃병', scissors:'가위', 'teddy bear':'곰인형', 'hair drier':'헤어드라이어', toothbrush:'칫솔' };
  // 손에 들 만한 것만 (책상·가구처럼 늘 있는 것은 제외)
  const HANDHELD = new Set(['bottle', 'cup', 'wine glass', 'fork', 'knife', 'spoon', 'bowl', 'banana', 'apple', 'sandwich', 'orange', 'donut', 'cake', 'book', 'cell phone', 'remote', 'scissors', 'toothbrush', 'hair drier', 'umbrella', 'handbag', 'backpack', 'tie', 'sports ball', 'vase', 'teddy bear', 'clock', 'suitcase', 'frisbee']);

  const S = { stream: null, video: null, cv: null, cx: null, prev: null, motion: 0, lastMotionAt: 0, model: null, loading: null, timer: null, det: null,
    present: false, gen: 0, starting: null, lastPersonAt: 0, awaySince: 0, track: {}, cool: {}, on: {}, running: false, lastDetectAt: 0, snapsToday: 0, fps: 0 };
  const emit = (ev, data) => { (S.on[ev] || []).forEach(f => { try { f(data); } catch {} }); };

  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('불러오기 실패: ' + src)); document.head.appendChild(s); });
  }
  // 일꾼에서 인식 (화면이 멈추지 않음). 안 되는 기기는 아래의 화면 쪽 방식으로 대신함
  function workerModel() {
    return new Promise((res, rej) => {
      if (!window.Worker || !window.OffscreenCanvas) return rej(new Error('no worker'));
      const w = new Worker('/vision-worker.js'), wait = new Map(); let seq = 0, up = false;
      const die = why => { clearTimeout(boot); w.terminate(); S.noWorker = true; wait.forEach(p => p.rej(new Error(why))); wait.clear();
        if (!up) rej(new Error(why)); else { S.model = null; loadModel().catch(e => emit('error', e)); } };
      const boot = setTimeout(() => die('worker timeout'), 30000);
      w.onerror = () => die('worker error');
      w.onmessage = e => {
        const m = e.data;
        if (m.fail) return die(m.fail);
        if (m.ready) { up = true; clearTimeout(boot); return res({ worker: true, detect(image) {
          return new Promise((ok, no) => { const id = ++seq, t = setTimeout(() => die('detect timeout'), 15000);
            wait.set(id, { res: o => { clearTimeout(t); ok(o); }, rej: x => { clearTimeout(t); no(x); } });
            w.postMessage({ id, image }, [image.data.buffer]); });
        } }); }
        const p = wait.get(m.id); if (!p) return; wait.delete(m.id);
        if (m.error) { p.rej(new Error(m.error)); die(m.error); } else p.res(m.objs);
      };
    });
  }
  async function loadModel() {
    if (S.model) return S.model;
    if (S.loading) return S.loading;
    S.loading = (async () => {
      if (!S.noWorker) { try { S.model = await workerModel(); return S.model; } catch { S.noWorker = true; } }
      if (!window.tf) await loadScript('/vendor/tf.min.js');
      if (!window.cocoSsd) await loadScript('/vendor/coco-ssd.min.js');
      try { await window.tf.setBackend('webgl'); } catch { try { await window.tf.setBackend('cpu'); } catch {} }
      const model = await window.cocoSsd.load({ modelUrl: '/vendor/cocossd/model.json' });
      // 첫 인식은 준비 작업 때문에 화면이 잠깐 멈추므로, 카메라 화면이 나오기 전에 빈 그림으로 미리 한 번 돌려 둠
      try { const c = document.createElement('canvas'); c.width = 640; c.height = 360; await model.detect(c, 1); } catch {}
      S.model = model;
      return S.model;
    })();
    try { return await S.loading; } finally { S.loading = null; }
  }

  function grab(maxW, quality) { // 지금 화면 한 장 → JPEG Blob
    const v = S.video; if (!v || !v.videoWidth) return Promise.resolve(null);
    const w = Math.min(maxW || 960, v.videoWidth), h = Math.round(v.videoHeight * w / v.videoWidth);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(v, 0, 0, w, h);
    return new Promise(r => c.toBlob(b => r(b), 'image/jpeg', quality || .85));
  }
  function crop(box, margin) { // 물건 주변을 잘라낸 JPEG
    const v = S.video; if (!v || !v.videoWidth) return Promise.resolve(null);
    const [x, y, w, h] = box, m = margin || .25;
    const sx = Math.max(0, x - w * m), sy = Math.max(0, y - h * m), sw = Math.min(v.videoWidth - sx, w * (1 + 2 * m)), sh = Math.min(v.videoHeight - sy, h * (1 + 2 * m));
    const c = document.createElement('canvas'); const sc = Math.min(1, 640 / Math.max(sw, sh)); c.width = Math.round(sw * sc); c.height = Math.round(sh * sc);
    c.getContext('2d').drawImage(v, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return new Promise(r => c.toBlob(b => r(b), 'image/jpeg', .88));
  }

  function motionStep() { // 160x120 회색 화면 차이로 움직임 정도(0~1) 계산
    const v = S.video; if (!v || !v.videoWidth) return;
    S.cx.drawImage(v, 0, 0, 160, 120);
    const d = S.cx.getImageData(0, 0, 160, 120).data, g = new Uint8Array(160 * 120);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) g[j] = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10;
    if (S.prev) { let n = 0; for (let j = 0; j < g.length; j++) if (Math.abs(g[j] - S.prev[j]) > 25) n++; S.motion = n / g.length; }
    S.prev = g;
    if (S.motion > 0.012) { S.lastMotionAt = Date.now(); emit('motion', S.motion); }
  }

  function detInput() { // 인식에는 폭 640 이하로 줄인 그림을 씀 (화면은 선명하게, 계산은 가볍게)
    const v = S.video, w = Math.min(640, v.videoWidth);
    if (w === v.videoWidth && !S.model.worker) return [v, 1];
    const c = S.dc || (S.dc = document.createElement('canvas')), h = Math.round(v.videoHeight * w / v.videoWidth);
    if (c.width !== w) c.width = w;
    if (c.height !== h) c.height = h;
    const g = c.getContext('2d', { willReadFrequently: !!S.model.worker }); g.drawImage(v, 0, 0, w, h);
    return [S.model.worker ? g.getImageData(0, 0, w, h) : c, v.videoWidth / w];
  }
  async function detectStep() {
    const now = Date.now();
    const recentMotion = now - S.lastMotionAt < 4000;
    // 움직임이 있으면 1.2초마다, 없으면 6초마다 사람/물건 확인 (배터리 절약)
    if (S.busyDet || now - S.lastDetectAt < (S.fast ? 700 : recentMotion ? 1200 : 6000)) return;
    if (!S.model || !S.video || !S.video.videoWidth) return;
    S.busyDet = true; S.lastDetectAt = now;
    const gen = S.gen;
    try {
      const [input, k] = detInput();
      const objs = (await S.model.detect(input, 12)).map(o => ({ class: o.class, score: o.score, bbox: o.bbox.map(n => n * k) }));
      if (gen !== S.gen) return;   // 계산하는 사이 카메라를 껐거나 다시 켰으면 버림
      S.det = objs; handleDetections(objs, now);
    } catch (e) { emit('error', e); }
    finally { S.busyDet = false; }
  }

  function handleDetections(objs, now) {
    const persons = objs.filter(o => o.class === 'person' && o.score > 0.5);
    if (persons.length) {
      S.lastPersonAt = now;
      if (!S.present) { const away = S.awaySince ? now - S.awaySince : 0; S.present = true; S.awaySince = 0; emit('arrive', { awayMs: away }); }
    } else if (S.present && now - S.lastPersonAt > 3 * 60000) {
      S.present = false; S.awaySince = S.lastPersonAt; emit('leave', {});
    }
    // 손에 든 물건: 사람 상자 안(조금 넓혀서)에 있는 '들 만한 물건'이 연속으로 보이면 포착
    const seen = new Set();
    if (persons.length) {
      const P = persons[0].bbox, pad = 0.12;
      const px0 = P[0] - P[2] * pad, py0 = P[1] - P[3] * pad, px1 = P[0] + P[2] * (1 + pad), py1 = P[1] + P[3] * (1 + pad);
      for (const o of objs) {
        if (!HANDHELD.has(o.class) || o.score < 0.55) continue;
        const cx = o.bbox[0] + o.bbox[2] / 2, cy = o.bbox[1] + o.bbox[3] / 2;
        if (cx < px0 || cx > px1 || cy < py0 || cy > py1) continue;
        if (o.bbox[2] * o.bbox[3] > S.video.videoWidth * S.video.videoHeight * 0.4) continue;
        seen.add(o.class);
        const t = S.track[o.class] || (S.track[o.class] = { first: now, n: 0, last: now });
        t.n++; t.last = now; t.box = o.bbox; t.score = o.score;
        if (t.n >= 3 && now - t.first >= 2500 && (!S.cool[o.class] || now - S.cool[o.class] > 120000)) {
          S.cool[o.class] = now; delete S.track[o.class];
          emit('object', { cls: o.class, label: KO[o.class] || o.class, score: o.score, box: o.bbox.slice() });
        }
      }
    }
    for (const k of Object.keys(S.track)) if (!seen.has(k) && now - S.track[k].last > 3000) delete S.track[k];
  }

  function loop() {
    if (!S.running) return;
    try { motionStep(); detectStep(); } catch {}
    S.timer = setTimeout(loop, 250);
  }

  window.JVision = {
    get on() { return S.running; }, get opening() { return !!S.starting; }, get present() { return S.present; }, get motion() { return S.motion; }, get modelReady() { return !!S.model; },
    onEvent(ev, fn) { (S.on[ev] = S.on[ev] || []).push(fn); },
    start() {
      if (S.running) return Promise.resolve(true);
      if (S.starting) return S.starting;   // 켜는 중에 또 눌러도 카메라는 한 번만 엶
      const p = this._open(++S.gen).finally(() => { if (S.starting === p) S.starting = null; });
      return (S.starting = p);
    },
    async _open(gen) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('이 브라우저는 카메라를 지원하지 않습니다.');
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false });
      const drop = () => { stream.getTracks().forEach(t => t.stop()); if (S.pendingStream === stream) S.pendingStream = null; };
      if (gen !== S.gen) { drop(); return false; }   // 켜지기 전에 끄기를 누른 경우
      S.pendingStream = stream;                      // 화면 재생을 기다리는 동안에도 stop() 이 바로 끌 수 있게 기억
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = stream;
      try { await v.play(); } catch (e) { drop(); throw e; }
      if (gen !== S.gen) { drop(); return false; }
      S.pendingStream = null; S.stream = stream; S.video = v; S.cv = document.createElement('canvas'); S.cv.width = 160; S.cv.height = 120; S.cx = S.cv.getContext('2d', { willReadFrequently: true });
      S.prev = null; S.running = true; S.present = false; S.lastMotionAt = 0; S.track = {};
      emit('state', { on: true });
      loop();
      loadModel().then(() => emit('model', {})).catch(e => emit('error', e));
      return true;
    },
    stop() {
      S.gen++; S.starting = null; S.running = false; clearTimeout(S.timer);
      try { S.stream && S.stream.getTracks().forEach(t => t.stop()); } catch {}
      try { S.pendingStream && S.pendingStream.getTracks().forEach(t => t.stop()); } catch {}
      S.pendingStream = null; S.stream = null; S.video = null; S.present = false; S.det = null;
      emit('state', { on: false });
    },
    snapshot: grab, crop, preload: loadModel,
    preview() { return S.video; },
    lastDetections() { return S.det || []; }, lastDetectAt() { return S.lastDetectAt || 0; },
    setFast(on) { S.fast = !!on; },
    KO,
    _test: { emit, handle: handleDetections, state: S },
  };
})();
