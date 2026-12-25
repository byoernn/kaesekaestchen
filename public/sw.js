// Service Worker: Offline-Betrieb. Cache-first für eigene Dateien, Version im Namen.
const CACHE = 'kk-v0.14.1';
const FILES = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest', 'icon.svg', 'grain.svg',
  'fonts/patrick-hand-latin.woff2', 'fonts/patrick-hand-latin-ext.woff2',
  'src/ui/app.js', 'src/ui/board.js', 'src/ui/store.js', 'src/ui/sound.js', 'src/ui/icons.js', 'src/ui/demo.js', 'src/ui/daily.js', 'src/ui/names.js', 'src/ui/progress.js', 'src/ui/savefile.js', 'src/ui/sync.js',
  'src/rules/rules.js', 'src/rules/shape.js', 'src/rules/topology.js', 'src/shapes/shapes.js',
  'src/i18n/i18n.js', 'src/i18n/de.json', 'src/i18n/en.json',
  'src/version.js', 'src/plugin/index.js', 'src/ai/ai.js', 'src/ai/chains.js', 'src/ai/parity.js', 'src/ai/deep.js', 'src/ai/exact.js',
  'vendor/truegames-core/client/index.js', 'vendor/truegames-core/client/local-room.js', 'vendor/truegames-core/client/ai.js',
  'vendor/truegames-core/client/ai-worker.js', 'vendor/truegames-core/client/emitter.js', 'vendor/truegames-core/client/remote-room.js', 'vendor/truegames-core/client/auth.js', 'vendor/truegames-core/client/diag.js', 'vendor/truegames-core/client/files.js',
  'vendor/truegames-core/shared/engine.js', 'vendor/truegames-core/shared/rng.js', 'vendor/truegames-core/shared/names.js', 'vendor/truegames-core/shared/protocol.js', 'vendor/truegames-core/shared/crypto.js', 'vendor/truegames-core/shared/diag.js',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
