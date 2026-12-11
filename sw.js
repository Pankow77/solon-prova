/* Cache dei file del sito. Non legge e non scrive il registro né la memoria del browser. */
const CACHE = 'solon-beta-c3';
const FILES = [
  "./",
  "./index.html",
  "./.nojekyll",
  "./assets/finale/finale-seq-01.png",
  "./assets/finale/finale-seq-02.png",
  "./assets/finale/finale-seq-03.png",
  "./assets/finale/finale-seq-04.png",
  "./assets/fonts/EBGaramond-Regular.ttf",
  "./assets/fonts/IBMPlexMono-Bold.ttf",
  "./assets/fonts/IBMPlexMono-Regular.ttf",
  "./assets/fonts/LICENZE.txt",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-maskable-512.png",
  "./assets/innesti/LEGGIMI.txt",
  "./assets/innesti/camera.png",
  "./assets/innesti/meret.png",
  "./assets/innesti/sigillo.png",
  "./assets/lastre/clio7-terminal-frame.png",
  "./assets/lastre/corridor-plate-noring.png",
  "./assets/lastre/splash-title-green.png",
  "./assets/lastre/splash-title-red.png",
  "./assets/rilettura/crt-rilettura-lastra.png",
  "./assets/rilettura/falena-fosfori.png",
  "./assets/video/falena.mp4",
  "./config/banned.it.json",
  "./config/commonWords.it.json",
  "./config/italianLexicon.it.json",
  "./config/noiGlue.it.json",
  "./config/personFlex.it.json",
  "./config/presentation.json",
  "./config/rules.json",
  "./config/switches.json",
  "./config/ui.replay.it.json",
  "./core/camera.js",
  "./core/countdown.js",
  "./core/curves.js",
  "./core/harm.js",
  "./core/keyPhrase.js",
  "./core/load.js",
  "./core/lumen.js",
  "./core/names.js",
  "./core/state.js",
  "./core/text.js",
  "./core/transcript.js",
  "./core/turn.js",
  "./echoes/ghost.js",
  "./echoes/meret.js",
  "./echoes/noi.js",
  "./echoes/slots.js",
  "./manifest.json",
  "./safety_external/SAFETY_SCREEN_EXTERNAL.config.js",
  "./safety_external/SAFETY_SCREEN_EXTERNAL.detect.js",
  "./safety_external/SAFETY_SCREEN_EXTERNAL.screen.js",
  "./ui/app.js",
  "./ui/boot.js",
  "./ui/game.css",
  "./ui/innesti.js",
  "./ui/limite.js",
  "./ui/replay.js",
  "./ui/sigil.js",
  "./ui/storage.js",
  "./ui/theme.css",
  "./ui/vault.js",
  "./ui/version.js",
  "./ui/view.js",
  "./voice/addressee.js",
  "./voice/filter.js",
  "./voice/offline.js",
  "./voice/sanitize.js",
  "./voice/stateBlock.js",
  "./voice/systemPrompt.it.md",
  "./voice/systemPrompt.js",
  "./world/lines.it.json",
  "./world/rooms.js",
  "./world/scenes.it.json"
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)),
  )));
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Prima la rete (versione aggiornata), poi la cache se si e' offline.
  event.respondWith(fetch(request, { cache: 'no-cache' }).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(request, copy));
    }
    return response;
  }).catch(() => caches.match(request, { ignoreSearch: true })));
});
