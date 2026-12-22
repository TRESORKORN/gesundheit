/* Bei JEDER Änderung an der App diese Nummer erhöhen,
   sonst zeigen die iPhones weiter die alte Version. */
const VERSION = 1;

const CACHE = 'gesundheit-v' + VERSION;
const DATEIEN = [
  './', './index.html', './style.css', './data.js', './logik.js', './app.js', './manifest.json',
  './icons/apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(x => x.startsWith('gesundheit-') && x !== CACHE).map(x => caches.delete(x))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE)
    .then(c => c.match(e.request, { ignoreSearch: true })
      .then(r => r || (e.request.mode === 'navigate' ? c.match('./index.html') : null)))
    .then(r => r || fetch(e.request)));
});
