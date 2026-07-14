/*
 * Raymond's Penny Quest — service worker.
 *
 * Strategy:
 *  - Precache the core app shell at install so the game boots offline.
 *  - Navigations: network-first, fall back to the cached shell (offline / flaky net).
 *  - Same-origin code (JS/CSS): network-first, cache only as an offline fallback.
 *    These must match the HTML that references them, so a stale copy is a bug, not
 *    a speedup — serving cache-first here means players run the previous deploy.
 *  - Same-origin static assets (images, fonts, audio, JSON): stale-while-revalidate.
 *    Content, not code — a one-load-old image is fine, and this keeps boot fast.
 *  - Cross-origin (Google Fonts): cache-first, cached opaquely on first success.
 *
 * Bump CACHE_VERSION on any release so old caches are cleared on activate.
 * Note: /sw.js and /index.html must be served no-cache at the edge (see _headers),
 * or the browser can keep handing back this very file's old version for ~24h.
 */
const CACHE_VERSION = "pq-v4";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

// Core files the game needs to boot. Engine modules and other assets are cached
// lazily on first request (see stale-while-revalidate below), so this list only
// needs the guaranteed-critical shell.
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./game.js",
  "./manifest.webmanifest",
  "./Koz_Engine_Lib/Core/koz-engine.global.js",
  "./assets/images/ui-icons.css",
  "./assets/images/ui-icons.png",
  "./favicon.svg",
  "./favicon.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/maskable-512.png",
  "./puzzle/game.html",
  "./pattern.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      // Add individually so one 404 doesn't abort the whole install.
      await Promise.all(
        SHELL_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: "reload" })).catch((err) => {
            console.warn("[sw] shell precache miss:", url, err);
          })
        )
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== SHELL_CACHE && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

// Allow the page to trigger an immediate update swap.
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

const FONT_HOSTS = new Set(["fonts.googleapis.com", "fonts.gstatic.com"]);

// Code must stay in lockstep with the HTML that loads it; assets need not.
const isCodeAsset = (pathname) => /\.(?:js|mjs|css)$/i.test(pathname);

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/")) return;

  // Navigations: network-first so new deploys show up, cached shell offline.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          const cache = await caches.open(SHELL_CACHE);
          cache.put(request, fresh.clone());
          return fresh;
        } catch (err) {
          const cached =
            (await caches.match(request)) ||
            (await caches.match("./index.html")) ||
            (await caches.match("./"));
          if (cached) return cached;
          throw err;
        }
      })()
    );
    return;
  }

  // Google Fonts: cache-first (fonts are versioned/immutable).
  if (FONT_HOSTS.has(url.hostname)) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        try {
          const resp = await fetch(request);
          const cache = await caches.open(RUNTIME_CACHE);
          cache.put(request, resp.clone());
          return resp;
        } catch (err) {
          return cached || Response.error();
        }
      })()
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Same-origin code: network-first. The cache is an offline fallback only, never
  // the fast path — a stale game.js against a fresh index.html is a broken game.
  if (isCodeAsset(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(RUNTIME_CACHE);
        try {
          const fresh = await fetch(request);
          if (fresh && fresh.ok) cache.put(request, fresh.clone());
          return fresh;
        } catch (err) {
          const cached = await cache.match(request);
          if (cached) return cached;
          throw err;
        }
      })()
    );
    return;
  }

  // Same-origin static assets: stale-while-revalidate.
  event.respondWith(
    (async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      const cached = await cache.match(request);
      const network = fetch(request)
        .then((resp) => {
          if (resp && resp.ok) cache.put(request, resp.clone());
          return resp;
        })
        .catch(() => null);
      return cached || (await network) || Response.error();
    })()
  );
});
