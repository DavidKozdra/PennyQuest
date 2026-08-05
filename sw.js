/*
 * Raymond's Penny Quest — offline-first service worker.
 *
 * Every file required by gameplay is downloaded before this worker installs.
 * Once installed, same-origin reads are cache-first, so starting and playing
 * the game never depend on network availability. A new production build gets
 * a content-derived cache version (in tools/build-dist.js), keeping each
 * release atomic: HTML, code, engine modules, fonts, images, and music always
 * move to the new version together.
 */
const CACHE_VERSION = "pq-dev-v6"; // @build-cache-version
const APP_CACHE = `${CACHE_VERSION}-app`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;
const APP_SHELL_PATHS = new Set(["/", "/index.html", "/game.js", "/style.css"]);
const DEVELOPMENT_BUILD = CACHE_VERSION.startsWith("pq-dev-");

// This source list supports local HTTP testing. build-dist.js replaces it with
// every file in the staged production bundle, so new shipped assets are added
// to the production offline cache automatically.
const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./game.js",
  "./manifest.webmanifest",
  "./favicon.ico",
  "./favicon.png",
  "./favicon.svg",
  "./pattern.png",
  "./puzzle/game.html",
  "./Koz_Engine_Lib/Core/koz-engine.global.js",
  "./Koz_Engine_Lib/World/seededRng.js",
  "./Koz_Engine_Lib/Core/gameStateManager.js",
  "./Koz_Engine_Lib/Core/uiScreenController.js",
  "./Koz_Engine_Lib/SaveLoad/storageDrivers.js",
  "./Koz_Engine_Lib/SaveLoad/saveApi.js",
  "./Koz_Engine_Lib/Economy/stagedAcquisition.js",
  "./Koz_Engine_Lib/Card/cardSchema.js",
  "./Koz_Engine_Lib/Card/collectionModel.js",
  "./Koz_Engine_Lib/Items/itemFactory.js",
  "./Koz_Engine_Lib/VisualFX/particleSystemCore.js",
  "./Koz_Engine_Lib/UI/typewriterDialogue.js",
  "./Koz_Engine_Lib/Audio/soundRegistry.js",
  "./assets/images/ui-icons.css",
  "./assets/images/ui-icons.png",
  "./assets/fonts/press-start-2p.ttf",
  "./assets/fonts/vt323.ttf",
  "./assets/audio/PennyRainMainTheme.mp3",
  "./assets/audio/Raymonds_Theme.mp3",
  "./assets/audio/RedChip_Is_A_BAD_COMPANY.mp3",
  "./assets/audio/laughing_rain.mp3",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/maskable-192.png",
  "./assets/icons/maskable-512.png"
]; // @build-precache-assets

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(APP_CACHE);
      // Intentionally all-or-nothing: an incomplete cache must never become the
      // active offline build.
      await cache.addAll(
        PRECACHE_ASSETS.map((url) => new Request(url, { cache: "reload" }))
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
          .filter((key) => key !== APP_CACHE && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

function parseRangeHeader(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header || "");
  if (!match) return null;

  let start;
  let end;
  if (match[1] === "") {
    const suffixLength = Number(match[2]);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) return null;
    start = Math.max(0, size - suffixLength);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === "" ? size - 1 : Number(match[2]);
  }

  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= size || end < start) {
    return null;
  }
  return { start, end: Math.min(end, size - 1) };
}

async function cachedResponse(request, response) {
  const rangeHeader = request.headers.get("range");
  if (!rangeHeader || response.status !== 200) return response;

  const bytes = await response.arrayBuffer();
  const range = parseRangeHeader(rangeHeader, bytes.byteLength);
  if (!range) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${bytes.byteLength}` },
    });
  }

  const headers = new Headers(response.headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Content-Length", String(range.end - range.start + 1));
  headers.set("Content-Range", `bytes ${range.start}-${range.end}/${bytes.byteLength}`);
  return new Response(bytes.slice(range.start, range.end + 1), {
    status: 206,
    statusText: "Partial Content",
    headers,
  });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  event.respondWith(
    (async () => {
      // Development uses the source worker directly, where CACHE_VERSION stays
      // stable between `build:game` runs. Check the small app shell first so a
      // changed game.js cannot remain trapped behind an otherwise valid cache.
      // The cached copy still keeps the app usable offline.
      if (DEVELOPMENT_BUILD && APP_SHELL_PATHS.has(url.pathname)) {
        try {
          const fresh = await fetch(request, { cache: "no-store" });
          if (fresh && fresh.ok && fresh.status === 200) {
            const cache = await caches.open(APP_CACHE);
            await cache.put(request, fresh.clone());
            return fresh;
          }
        } catch (_error) {}
      }

      // Ignore query strings for static files and PWA start_url parameters.
      const cached = await caches.match(request, { ignoreSearch: true });
      if (cached) return cachedResponse(request, cached);

      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok && fresh.status === 200) {
          const cache = await caches.open(RUNTIME_CACHE);
          await cache.put(request, fresh.clone());
        }
        return fresh;
      } catch (error) {
        if (request.mode === "navigate") {
          const shell = await caches.match("./index.html");
          if (shell) return shell;
        }
        throw error;
      }
    })()
  );
});
