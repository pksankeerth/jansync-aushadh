const CACHE_NAME = "jansync-aushadh-v1";
const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/favicon.svg"
];

// Install Service Worker and cache app shell
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// Activate and remove stale caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch with Network-first strategy for static assets and Cache-fallback
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Bypass chrome extension or non-http requests
  if (!url.protocol.startsWith("http")) return;

  // Never intercept API requests or backend port 5000 calls (prevents "Failed to fetch")
  if (
    url.pathname.startsWith("/api") ||
    url.port === "5000" ||
    url.origin !== self.location.origin
  ) {
    return;
  }

  // Only handle GET requests for same-origin static assets
  if (event.request.method !== "GET") return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        // Clone and cache valid responses
        if (
          networkResponse &&
          networkResponse.status === 200 &&
          event.request.method === "GET"
        ) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        // Return cached resource if network is offline
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          if (event.request.headers.get("accept")?.includes("text/html")) {
            return caches.match("/index.html");
          }
          return new Response("Network offline", {
            status: 503,
            statusText: "Service Unavailable",
            headers: new Headers({ "Content-Type": "text/plain" })
          });
        });
      })
  );
});
