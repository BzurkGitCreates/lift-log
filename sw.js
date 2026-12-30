// Lets the app open without signal. Tries the network briefly, then uses the saved copy.
const CACHE = 'lift-log-v1';
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'logic.js', 'program.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('lift-log-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const network = fetch(e.request, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await (await caches.open(CACHE)).put(e.request, r.clone());
    return r;
  });
  network.catch(() => {});
  const slow = new Promise((_, no) => setTimeout(() => no(new Error('slow')), 2500));
  e.respondWith(Promise.race([network, slow]).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || network));
});
