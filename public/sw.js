const CACHE = "lifehq-shell-v5";
const SHELL = ["/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-192.png", "/icons/icon-maskable-512.png", "/icons/apple-touch-icon.png"];
const HOME = "/today";
// Page shells only. They hold no personal data; the account's data is never cached here.
const PAGES = [
  HOME, "/planner", "/planner/week", "/planner/month", "/planner/quarter", "/planner/year",
  "/wellness", "/wellness/meals", "/wellness/history",
  "/money", "/money/budget", "/money/bills", "/money/savings", "/money/debt", "/money/transactions", "/money/alerts",
  "/tasks", "/home", "/appointments", "/beauty", "/vision", "/misc", "/coach", "/insights",
  "/briefings", "/inbox", "/career", "/documents", "/design", "/settings", "/more",
];
const PAGE_WAIT = 6000;
const MAX_ASSETS = 500;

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
  if (event.data?.type === "KEEP_PAGES") event.waitUntil(keepPages());
});

function isPage(url) {
  return PAGES.includes(url.pathname) || url.pathname.startsWith("/hub/") || url.pathname.startsWith("/inbox/");
}

function assetsIn(html) {
  return [...new Set(html.match(/\/_next\/static\/[^"'\\\s)<>]+/g) ?? [])];
}

async function keepAssets(cache, html) {
  await Promise.all(assetsIn(html).map(async (path) => {
    if (await cache.match(path)) return;
    const response = await fetch(path).catch(() => null);
    if (response?.ok) await cache.put(path, response);
  }));
}

let keeping = null;
function keepPages() {
  keeping ??= savePages().finally(() => { keeping = null; });
  return keeping;
}

async function savePages() {
  const cache = await caches.open(CACHE);
  const fresh = await fetch(HOME, { cache: "no-store" }).catch(() => null);
  if (!fresh?.ok || fresh.redirected) return;
  const html = await fresh.clone().text();
  const saved = await cache.match("/__build");
  const build = assetsIn(html).sort().join("|");
  const complete = saved && (await saved.text()) === build;
  await cache.put(HOME, fresh);
  await keepAssets(cache, html);
  if (complete) return;
  let missed = false;
  for (const path of PAGES.slice(1)) {
    const response = await fetch(path, { cache: "no-store" }).catch(() => null);
    if (!response?.ok || response.redirected) {
      missed = true;
      continue;
    }
    const text = await response.clone().text();
    await cache.put(path, response);
    await keepAssets(cache, text);
  }
  if (!missed) await cache.put("/__build", new Response(build));
  const assets = (await cache.keys()).filter((request) => new URL(request.url).pathname.startsWith("/_next/static/"));
  await Promise.all(assets.slice(0, Math.max(0, assets.length - MAX_ASSETS)).map((request) => cache.delete(request)));
}

/** A fresh page when there is signal; the saved page when there isn't, or when signal is too weak to load. */
async function openPage(request, url) {
  const cache = await caches.open(CACHE);
  const network = fetch(request).then(async (response) => {
    if (response.ok && !response.redirected && isPage(url)) await cache.put(url.pathname, response.clone());
    return response;
  });
  const saved = async () => (isPage(url) || url.pathname === "/") ? (await cache.match(url.pathname)) ?? (await cache.match(HOME)) : undefined;
  try {
    const slow = new Promise((resolve) => setTimeout(resolve, PAGE_WAIT, null));
    const first = await Promise.race([network, slow]);
    if (first) return first;
    return (await saved()) ?? (await network);
  } catch (error) {
    const page = await saved();
    if (page) return page;
    throw error;
  }
}

function isPrivate(url) {
  return url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/");
}

function isCacheable(url, request) {
  if (request.mode === "navigate") return false;
  return url.pathname.startsWith("/icons/")
    || url.pathname.startsWith("/vision/")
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

/** Built files have unique names and never change, so a kept copy is always right. */
async function builtFile(request) {
  const kept = await caches.match(request);
  if (kept?.headers.get("cache-control")?.includes("immutable")) return kept;
  return networkFirst(request, true);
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
  if (request.mode === "navigate") {
    event.respondWith(openPage(request, url));
    return;
  }
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(builtFile(request));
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
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
    const open = windows[0];
    return open ? open.focus().then((client) => client.navigate("/briefings")).catch(() => self.clients.openWindow("/briefings")) : self.clients.openWindow("/briefings");
  }));
});
