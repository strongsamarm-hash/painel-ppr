// Mude VERSAO a cada atualização publicada (e também em app.js).
const VERSAO = "ppr-pwa-1.3.1";
const ARQUIVOS = ["./", "app.css", "app.js", "manifest.webmanifest", "icone-moeda-192.png", "icone-moeda-512.png",
  "fontes/barlow-latin-400-normal.woff2", "fontes/barlow-latin-600-normal.woff2",
  "fontes/barlow-condensed-latin-600-normal.woff2", "fontes/barlow-condensed-latin-700-normal.woff2"];

self.addEventListener("install", e => e.waitUntil(
  caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: "reload" }))))));

// Apaga só os caches deste app: o endereço github.io é dividido com outros apps da mesma conta.
self.addEventListener("activate", e => e.waitUntil(
  caches.keys()
    .then(k => Promise.all(k.filter(x => x.startsWith("ppr-pwa-") && x !== VERSAO).map(x => caches.delete(x))))
    .then(() => self.clients.claim())));

self.addEventListener("message", e => { if (e.data === "troca") self.skipWaiting(); });

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || !r.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(VERSAO).then(async c =>
    (await c.match(r.mode === "navigate" ? "./" : r, { ignoreSearch: true })) || fetch(r)));
});
