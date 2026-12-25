// Код и тексты всегда свежие (сначала сеть), тяжелые файлы из кэша (модель, голос, картинки, 3D).
const V = 'bp-v9.50';
// файлы с закрепленной версией (модель позы, MediaPipe, three.js, 3D-модель) живут в отдельном кэше и не скачиваются заново при каждом релизе
const HV = 'bp-heavy-1';
const FIXED = /\/(models|vendor)\/|body3d\.bin|cdn\.jsdelivr\.net/;
const HEAVY = /\/(models|voice|img|vendor)\/|\/data\/moves\/(model|skin|hair|brow|eye|lash)\.|body3d\.bin|cdn\.jsdelivr\.net|fonts\.(gstatic|googleapis)\.com/;
// первая установка встает сразу; обновление ждет кнопки «Обновить» в приложении
self.addEventListener('install', e => { if (!self.registration.active) self.skipWaiting(); });
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V && x !== HV).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || e.request.url.includes('/api/')) return;
  // видео упражнений (video/) браузер грузит сам: Range-ответы 206 нельзя положить в Cache API
  if (e.request.url.includes('/video/')) return;
  // чужие адреса (вход Google, Telegram) браузер грузит сам, мимо кэша
  if (!e.request.url.startsWith(self.location.origin) && !HEAVY.test(e.request.url)) return;
  const heavy = HEAVY.test(e.request.url) && !e.request.url.includes('index.json'); // список фраз всегда свежий
  e.respondWith(caches.open(heavy && FIXED.test(e.request.url) ? HV : V).then(async c => {
    if (heavy) { const hit = await c.match(e.request); if (hit) return hit;
      const r = await fetch(e.request); if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }
    try { const r = await fetch(e.request, { cache: 'no-cache' }); if (r.ok) c.put(e.request, r.clone()); return r; }
    catch (err) { const hit = await c.match(e.request); if (hit) return hit; throw err; }
  }));
});
