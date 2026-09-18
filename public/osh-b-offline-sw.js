const CACHE_NAME = "osh-b-mobile-offline-v1";
const PRECACHE_URLS = [
  "/osh-b-offline.html",
  "/osh-b-offline.webmanifest",
  "/apple-touch-icon.png",
  "/pwa-icon-192.png",
  "/pwa-icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith("osh-b-mobile-offline-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === "navigate") {
    if (url.pathname === "/osh-b-offline.html") {
      event.respondWith(
        caches.match("/osh-b-offline.html").then(
          (cached) => cached || fetch(event.request),
        ),
      );
    } else {
      event.respondWith(
        fetch(event.request).catch(() => caches.match("/osh-b-offline.html")),
      );
    }
    return;
  }

  event.respondWith(
    caches.match(event.request).then(
      (cached) => cached || fetch(event.request),
    ),
  );
});
