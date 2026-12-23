/* 日和町 Service Worker：頁面優先用網路、斷線改用快取；靜態資源優先用快取。使用者資料不經過這裡。 */
const VERSION = "v1";
const PAGES = `hiyori-pages-${VERSION}`;
const STATIC = `hiyori-static-${VERSION}`;
const ROUTES = ["/", "/town", "/tasks", "/calendar", "/inventory", "/review", "/people", "/settings", "/offline"];
const MAX_STATIC = 400;

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const pages = await caches.open(PAGES);
    const found = new Set();
    await Promise.all(ROUTES.map(async (route) => {
      const res = await fetch(route, { cache: "reload" });
      if (!res.ok) throw new Error(`無法預存 ${route}`);
      const html = await res.clone().text();
      await pages.put(route, res);
      for (const m of html.matchAll(/["'(\\]((?:\/_next\/static|\/icons|\/assets)\/[^"'()\\\s<>]+)/g)) found.add(m[1]);
      for (const m of html.matchAll(/"static\/(chunks|css)\/[^"\\]+/g)) found.add(`/_next/${m[0].slice(1)}`);
    }));
    const store = await caches.open(STATIC);
    // 圖片清單在程式碼裡，掃過已下載的程式碼把素材也預存起來
    const scripts = [...found].filter((u) => u.split("?")[0].endsWith(".js"));
    await Promise.all(scripts.map(async (u) => {
      try { const text = await (await fetch(u)).text(); for (const m of text.matchAll(/\/assets\/[\w./-]+\.(?:webp|png|jpe?g)/g)) found.add(m[0]); } catch { /* 之後用到時再快取 */ }
    }));
    await Promise.allSettled([...found].map((u) => store.add(u)));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith("hiyori-") && key !== PAGES && key !== STATIC) await caches.delete(key);
    await self.clients.claim();
  })());
});

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);

async function page(request) {
  const url = new URL(request.url);
  const cache = await caches.open(PAGES);
  try {
    const res = await withTimeout(fetch(request), 6000);
    if (res.ok && !res.redirected && ROUTES.includes(url.pathname)) await cache.put(url.pathname, res.clone());
    return res;
  } catch {
    return (await cache.match(url.pathname)) ?? (await cache.match("/offline")) ?? Response.error();
  }
}

async function asset(request) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(request);
  const immutable = new URL(request.url).pathname.startsWith("/_next/static/");
  if (hit && immutable) return hit;
  const fresh = fetch(request).then(async (res) => {
    if (res.ok) {
      await cache.put(request, res.clone());
      const keys = await cache.keys();
      if (keys.length > MAX_STATIC) await Promise.all(keys.slice(0, keys.length - MAX_STATIC).map((k) => cache.delete(k)));
    }
    return res;
  });
  if (hit) { fresh.catch(() => {}); return hit; }
  return fresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // 其他網域（Supabase）與寫入請求一律不攔截、不快取
  if (request.method !== "GET" || url.origin !== location.origin) return;
  if (request.mode === "navigate") event.respondWith(page(request));
  else if (/^\/(_next\/static|assets|icons)\//.test(url.pathname) || url.pathname === "/manifest.webmanifest") event.respondWith(asset(request));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (list[0]) await list[0].focus(); else await self.clients.openWindow("/");
  })());
});
