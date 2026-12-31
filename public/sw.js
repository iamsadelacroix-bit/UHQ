const CACHE = "lifehq-shell-v4";
const SHELL = ["/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-192.png", "/icons/icon-maskable-512.png", "/icons/apple-touch-icon.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "CLEAR_PRIVATE") {
    event.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((key) => caches.delete(key)))));
  }
});

function isPrivate(url) {
  return url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/");
}

function isCacheable(url, request) {
  if (request.mode === "navigate") return false;
  return url.pathname.startsWith("/icons/")
    || url.pathname.startsWith("/_next/static/")
    || url.pathname.startsWith("/fonts/")
    || url.pathname === "/manifest.webmanifest";
}

async function networkFirst(request, cacheable) {
  try {
    const response = await fetch(request, { cache: "no-store" });
    if (cacheable && response.ok) {
      const copy = response.clone();
      const cache = await caches.open(CACHE);
      await cache.put(request, copy);
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) return cached;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isPrivate(url)) {
    event.respondWith(fetch(request, { cache: "no-store" }));
    return;
  }
  event.respondWith(networkFirst(request, isCacheable(url, request)));
});

self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : { title: "Life HQ", body: "Your briefing is ready." };
  event.waitUntil(self.registration.showNotification(data.title || "Life HQ", { body: data.body || "Your briefing is ready.", icon: "/icons/icon-192.png" }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/briefings"));
});
