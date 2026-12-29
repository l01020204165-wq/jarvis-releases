// 앱 화면만 저장해 두고, 대화(/api)는 항상 PC 자비스로 직접 보냄
const CACHE = 'jarvis-v5';
const SHELL = ['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];
// 암호 입력 화면(no-store)과 오류 응답은 저장하지 않음
const keep = r => r.ok && !/no-store/.test(r.headers.get('cache-control') || '');
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(p => fetch(p, { cache: 'no-cache' }).then(r => keep(r) && c.put(p, r)).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then(r => {
    if (keep(r)){ const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('/'))));
});
