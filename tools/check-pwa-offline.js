#!/usr/bin/env node
/*
 * Browser-level offline PWA regression gate.
 *
 * Serves the production bundle, installs its service worker in Chromium,
 * verifies the generated Koz Engine browser bundle is cached, disconnects the
 * browser, and proves the game can still reload and reach the counter.
 */
"use strict";

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const HOST = "127.0.0.1";
const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};

function fail(message) {
  throw new Error(`check-pwa-offline: ${message}`);
}

function resolveAsset(requestUrl) {
  const pathname = decodeURIComponent(
    new URL(requestUrl, `http://${HOST}`).pathname,
  );
  const relativePath =
    pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const assetPath = path.resolve(DIST, relativePath);
  if (assetPath !== DIST && !assetPath.startsWith(`${DIST}${path.sep}`))
    return null;
  return assetPath;
}

function startServer() {
  if (!fs.existsSync(path.join(DIST, "index.html"))) {
    fail("dist/ is missing; run npm run build first");
  }

  const server = http.createServer((request, response) => {
    const assetPath = resolveAsset(request.url || "/");
    if (
      !assetPath ||
      !fs.existsSync(assetPath) ||
      !fs.statSync(assetPath).isFile()
    ) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }

    const headers = {
      "Cache-Control": assetPath.endsWith(`${path.sep}sw.js`)
        ? "no-cache"
        : "public, max-age=0",
      "Content-Type":
        MIME_TYPES[path.extname(assetPath).toLowerCase()] ||
        "application/octet-stream",
    };
    response.writeHead(200, headers);
    if (request.method === "HEAD") response.end();
    else fs.createReadStream(assetPath).pipe(response);
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, HOST, () => resolve(server));
  });
}

async function closeServer(server) {
  if (!server) return;
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

async function run() {
  let server;
  let browser;
  try {
    server = await startServer();
    const address = server.address();
    if (!address || typeof address === "string")
      fail("local server did not expose a TCP port");
    const baseUrl = `http://${HOST}:${address.port}`;

    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ serviceWorkers: "allow" });
    const page = await context.newPage();
    const pageErrors = [];
    const failedRequests = [];
    page.on("pageerror", (error) => pageErrors.push(String(error)));
    page.on("requestfailed", (request) => failedRequests.push(request.url()));

    await page.goto(`${baseUrl}/?source=pwa-check`, {
      waitUntil: "load",
      timeout: 60_000,
    });
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.waitForFunction(
      () => navigator.serviceWorker.controller !== null,
      null,
      { timeout: 60_000 },
    );

    const installed = await page.evaluate(async () => {
      const keys = await caches.keys();
      const appCacheName = keys.find((key) => key.endsWith("-app"));
      if (!appCacheName)
        return { keys, appCacheName: null, entries: 0, hasEngineBundle: false };
      const cache = await caches.open(appCacheName);
      const requests = await cache.keys();
      return {
        keys,
        appCacheName,
        entries: requests.length,
        hasEngineBundle: requests.some(
          (request) => new URL(request.url).pathname === "/koz-engine.js",
        ),
      };
    });
    if (!installed.appCacheName || installed.entries < 1) {
      fail(
        `service worker did not populate its app cache (${JSON.stringify(installed)})`,
      );
    }
    if (!installed.hasEngineBundle)
      fail("service worker did not cache koz-engine.js");

    pageErrors.length = 0;
    failedRequests.length = 0;
    await page.evaluate(() => performance.clearResourceTimings());
    await context.setOffline(true);
    await page.reload({ waitUntil: "load", timeout: 30_000 });

    if ((await page.evaluate(() => document.body.dataset.state)) !== "menu") {
      fail("offline reload did not reach the main menu");
    }

    await page.locator("#menu-continue").click();
    await page.waitForTimeout(900);
    if ((await page.evaluate(() => document.body.dataset.state)) === "intro") {
      await page.locator("#intro-skip").click();
      await page.waitForTimeout(200);
      const difficulty = page.locator('[data-difficulty="meh"]');
      if (await difficulty.count()) await difficulty.click();
    }
    await page.waitForFunction(
      () =>
        document.body.dataset.state === "counter" &&
        Boolean(document.querySelector("#btn-crack")),
      null,
      { timeout: 10_000 },
    );

    const failedCriticalRequests = failedRequests.filter((requestUrl) => {
      const pathname = new URL(requestUrl).pathname;
      return (
        pathname === "/game.js" ||
        pathname === "/koz-engine.js" ||
        pathname === "/style.css" ||
        pathname === "/index.html"
      );
    });
    if (pageErrors.length)
      fail(`offline page errors: ${pageErrors.join(" | ")}`);
    if (failedCriticalRequests.length) {
      fail(
        `offline critical requests failed: ${failedCriticalRequests.join(", ")}`,
      );
    }

    console.log(
      `check-pwa-offline: passed (${installed.entries} cached assets; ` +
        `koz-engine.js cached; offline gameplay reached counter)`,
    );
  } finally {
    if (browser) await browser.close();
    await closeServer(server);
  }
}

run().catch((error) => {
  console.error(error && error.stack ? error.stack : error);
  process.exitCode = 1;
});
