// Bushveld offline support: always fetch the newest game when online, fall back to the cached copy offline.
const CACHE = 'bushveld-v4';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/core.js', 'js/i18n.js', 'js/engine.js', 'js/art.js', 'js/sound.js', 'js/ui.js',
  'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Network first for the game's own files (updates show up at once), cache first for fonts.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const ours = url.origin === location.origin;
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!ours && !fonts) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = () => c.match(e.request, { ignoreSearch: ours });
    if (fonts) {
      const h = await hit();
      return h || fetch(e.request).then((r) => { if (r && (r.ok || r.type === 'opaque')) c.put(e.request, r.clone()); return r; });
    }
    try {
      const r = await fetch(e.request, { cache: 'no-cache' });
      if (r && r.ok) c.put(e.request, r.clone());
      return r;
    } catch (err) {
      return (await hit()) || Response.error();
    }
  }));
});
