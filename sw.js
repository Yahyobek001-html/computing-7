const CACHE = "computing7-v1";

const ASSETS = [
  "./",
  "index.html",
  "style.css",
  "app.js",
  "icon.svg",
  "manifest.json",
  "data/index.json",
  "data/os.json",
  "data/utility.json",
  "data/fde.json",
  "data/design.json",
  "data/industry40.json",
  "data/ml.json",
  "data/translators.json",
  "data/storage.json",
  "data/sound.json",
  "data/logic.json",
  "data/scalability.json",
  "data/security.json",
  "data/topologies.json",
  "data/parity.json",
  "data/protocols.json",
  "data/models.json",
  "data/spreadsheets.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(request).then((hit) => hit || (request.mode === "navigate" ? caches.match("index.html") : undefined))
      )
  );
});
