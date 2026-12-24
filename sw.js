'use strict';
importScripts('js/version.js');

const PREFIX = 'klausurenkiller-';           // andere Apps unter derselben Adresse nicht anrühren
const CACHE = PREFIX + self.APP_VERSION;
const FILES = [
  './', 'manifest.webmanifest',
  'css/app.css', 'css/fonts.css', 'js/app.js', 'js/art.js', 'js/cloud.js', 'js/core.js', 'js/exam.js', 'js/plan.js', 'js/settings.js', 'js/state.js',
  'js/store.js', 'js/sync.js', 'js/theme.js', 'js/version.js', 'js/views.js', 'img/crayon-dunkel.svg', 'img/crayon-hell.svg', 'img/swash-dunkel.svg',
  'img/swash-hell.svg', 'img/under-dunkel.svg', 'img/under-hell.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
  'icons/apple-touch-icon.png', 'fonts/figtree-latin-400-normal.woff2', 'fonts/figtree-latin-600-italic.woff2',
  'fonts/figtree-latin-600-normal.woff2', 'fonts/figtree-latin-800-normal.woff2', 'fonts/figtree-latin-ext-400-normal.woff2',
  'fonts/figtree-latin-ext-600-italic.woff2', 'fonts/figtree-latin-ext-600-normal.woff2', 'fonts/figtree-latin-ext-800-normal.woff2',
  'fonts/kaushan-script-latin-400-normal.woff2', 'fonts/kaushan-script-latin-ext-400-normal.woff2', 'fonts/patrick-hand-latin-400-normal.woff2',
  'fonts/patrick-hand-latin-ext-400-normal.woff2',
];

self.addEventListener('install', e => {
  // Am Browser-Zwischenspeicher vorbei laden, sonst mischen sich alte und neue Dateien.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))));
});

// Erst wenn der Nutzer „Aktualisieren“ antippt, übernimmt die neue Version.
self.addEventListener('message', e => { if (e.data === 'update') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? self.registration.scope : e.request;
  e.respondWith(caches.open(CACHE).then(c => c.match(key, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
