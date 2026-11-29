const CACHE_NAME = "mancha-puzzle-v12";
const CACHE_PREFIX = "mancha-puzzle-";
const PRECACHE = [
  "/",
  "/qa",
  "/data/content-manifest.json",
  "/data/puzzle-contract.json",
  "/data/story-canon.json",
  "/data/event-contract.json",
  "/data/game-asset-ledger.json",
  "/data/release-gate.json",
  "/data/prd-acceptance-matrix.json",
  "/data/offline-pack.json",
  "/assets/sh001-first-v03.png",
  "/assets/sh003-first-v02.png",
  "/assets/sh003-first-v03.png",
  "/assets/sh003-last-v03.png",
  "/assets/sh005-action-v03.png",
  "/assets/sh005-first-v03.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
  }
  return response;
}

async function navigationFallback(request) {
  const pathname = new URL(request.url).pathname;
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(pathname, response.clone());
    }
    return response;
  } catch {
    return (await caches.match(pathname)) || caches.match("/");
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Development modules and Vite's HMR client must always come from the dev
  // server. Caching them can mix module generations and break the HMR socket.
  const isDevelopmentRequest = (
    url.pathname.startsWith("/@")
    || url.pathname.startsWith("/app/")
    || url.pathname.startsWith("/node_modules/")
    || url.pathname.startsWith("/__")
    || url.pathname.includes("/.vinext/")
    || url.pathname.endsWith(".map")
    || url.searchParams.has("t")
  );
  if (isDevelopmentRequest) return;

  if (request.mode === "navigate") {
    event.respondWith(navigationFallback(request));
    return;
  }

  const isPuzzleAsset = (
    url.pathname.startsWith("/data/")
    || (url.pathname.startsWith("/assets/") && !url.pathname.endsWith(".mp4"))
  );
  const isAppAsset = (
    ["script", "style", "font", "worker"].includes(request.destination)
    && (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/_vinext/"))
  );
  if (isPuzzleAsset || isAppAsset) event.respondWith(cacheFirst(request));
});
