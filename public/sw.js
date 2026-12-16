const CACHE_NAME = "falcao-burguer-v1";
const STATIC_ASSET_PATHS = [
  "manifest.json",
  "logo.png",
  "icon-192.png",
  "icon-512.png",
];

function getBaseAssets() {
  const baseScope =
    self.registration && self.registration.scope
      ? self.registration.scope
      : `${self.location.origin}/`;
  return STATIC_ASSET_PATHS.map((asset) => new URL(asset, baseScope).toString());
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(getBaseAssets()))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Nunca fazer cache de rotas dinâmicas de API
  if (url.pathname.includes("/api/")) return;

  // Network-first com fallback de cache para ativos estáticos e navegação
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && url.origin === self.location.origin) {
          const cloned = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, cloned));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});
