#!/usr/bin/env node
/*
 * Stage the shippable static bundle into ./dist for Cloudflare deploy.
 *
 * The game serves from the repo root with relative paths, but the root also
 * holds dev-only weight we must NOT publish: node_modules, the unused content
 * editor/pipeline (data/, editor/, tools/), tests, docs. Rather than rely on
 * ignore-file semantics, we copy an explicit allowlist into dist/ so the deploy
 * is deterministic — what's in dist/ is exactly what ships, nothing else.
 *
 * Usage: node tools/build-dist.js   (run before `wrangler deploy`)
 */
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const esbuild = require("esbuild");

const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const DIST_ONLY_FILES = new Set(["sw.js", "_headers"]);
const DEV_ONLY_EXTENSIONS = new Set([".ase"]);

// Large first-party scripts, minified in place after staging. Everything
// else in INCLUDE ships as-is.
const MINIFY = [
  "game.js",
  "Koz_Engine_Lib/Core/koz-engine.global.js",
];

// The game asks the Koz browser bridge for exactly these modules (index.html's
// window.KOZ_MODULES). Embed their source into the production bridge so offline
// startup does not depend on twelve separate synchronous XHR/cache lookups.
// The individual files still ship for source use and backwards compatibility.
const KOZ_EMBED_MODULES = {
  "World.seededRng": "Koz_Engine_Lib/World/seededRng.js",
  "Core.gameStateManager": "Koz_Engine_Lib/Core/gameStateManager.js",
  "Core.uiScreenController": "Koz_Engine_Lib/Core/uiScreenController.js",
  "SaveLoad.storageDrivers": "Koz_Engine_Lib/SaveLoad/storageDrivers.js",
  "SaveLoad.saveApi": "Koz_Engine_Lib/SaveLoad/saveApi.js",
  "Economy.stagedAcquisition": "Koz_Engine_Lib/Economy/stagedAcquisition.js",
  "Card.cardSchema": "Koz_Engine_Lib/Card/cardSchema.js",
  "Card.collectionModel": "Koz_Engine_Lib/Card/collectionModel.js",
  "Items.itemFactory": "Koz_Engine_Lib/Items/itemFactory.js",
  "VisualFX.particleSystemCore": "Koz_Engine_Lib/VisualFX/particleSystemCore.js",
  "UI.typewriterDialogue": "Koz_Engine_Lib/UI/typewriterDialogue.js",
  "Audio.soundRegistry": "Koz_Engine_Lib/Audio/soundRegistry.js",
};

// Exactly what the running game loads (see index.html + game.js). Files are
// copied as-is; directories are copied recursively.
const INCLUDE = [
  "index.html",
  "game.js",
  "style.css",
  "sw.js",
  // Edge cache rules — without this, Cloudflare can serve a stale sw.js for ~24h
  // and players stay pinned to the previous deploy. See _headers.
  "_headers",
  "manifest.webmanifest",
  "favicon.ico",
  "favicon.png",
  "favicon.svg",
  "pattern.png",
  "puzzle",
  "Koz_Engine_Lib",
  "assets",
];

function rmrf(target) {
  fs.rmSync(target, { recursive: true, force: true });
}

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    if (DEV_ONLY_EXTENSIONS.has(path.extname(src).toLowerCase())) return;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function countFiles(dir) {
  let n = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    n += entry.isDirectory() ? countFiles(p) : 1;
  }
  return n;
}

function collectRelativeFiles(dir, base = dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const absolutePath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectRelativeFiles(absolutePath, base));
    } else {
      files.push(path.relative(base, absolutePath).split(path.sep).join("/"));
    }
  }
  return files;
}

function embedKozModules() {
  const indexSource = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
  const selectionMatch = indexSource.match(/window\.KOZ_MODULES\s*=\s*\[([\s\S]*?)\];/);
  if (!selectionMatch) {
    throw new Error("build-dist: index.html is missing window.KOZ_MODULES");
  }
  const requested = [...selectionMatch[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]).sort();
  const configured = Object.keys(KOZ_EMBED_MODULES).sort();
  if (JSON.stringify(requested) !== JSON.stringify(configured)) {
    throw new Error(
      `build-dist: KOZ_EMBED_MODULES must match index.html (requested: ${requested.join(", ")})`
    );
  }

  const embedded = {};
  for (const modulePath of Object.values(KOZ_EMBED_MODULES)) {
    const sourcePath = path.join(DIST, modulePath);
    if (!fs.existsSync(sourcePath)) {
      throw new Error(`build-dist: cannot embed missing Koz module: ${modulePath}`);
    }
    embedded[modulePath] = fs.readFileSync(sourcePath, "utf8");
  }

  const bridgePath = path.join(DIST, "Koz_Engine_Lib/Core/koz-engine.global.js");
  const bridgeSource = fs.readFileSync(bridgePath, "utf8");
  const banner = `globalThis.KOZ_EMBEDDED_MODULES=${JSON.stringify(embedded)};\n`;
  fs.writeFileSync(bridgePath, banner + bridgeSource);
  return Object.keys(embedded).length;
}

function finalizeOfflineBuild() {
  const swPath = path.join(DIST, "sw.js");
  let swSource = fs.readFileSync(swPath, "utf8");
  const manifestMatch = swSource.match(
    /const PRECACHE_ASSETS = (\[[\s\S]*?\]); \/\/ @build-precache-assets/
  );
  if (!manifestMatch) {
    throw new Error("build-dist: sw.js is missing its precache manifest marker");
  }

  // The production manifest is generated from the bundle itself. Any new file
  // that is staged for deployment automatically becomes available offline.
  // sw.js is the controller rather than app content, while _headers is consumed
  // by the host and is not a browser-readable asset.
  const localAssets = collectRelativeFiles(DIST)
    .filter((asset) => !DIST_ONLY_FILES.has(asset))
    .sort();
  const precacheAssets = ["./", ...localAssets.map((asset) => `./${asset}`)];
  swSource = swSource.replace(
    manifestMatch[1],
    JSON.stringify(precacheAssets, null, 2)
  );

  // Any changed offline asset produces a changed sw.js, so browsers install a
  // fresh, internally consistent cache without relying on a manual version bump.
  const hash = crypto.createHash("sha256");
  for (const asset of localAssets) {
    hash.update(asset);
    hash.update("\0");
    hash.update(fs.readFileSync(path.join(DIST, asset)));
    hash.update("\0");
  }
  const cacheVersion = `pq-${hash.digest("hex").slice(0, 12)}`;
  const versionPattern =
    /const CACHE_VERSION = "pq-dev-v6"; \/\/ @build-cache-version/;
  if (!versionPattern.test(swSource)) {
    throw new Error("build-dist: sw.js is missing its cache-version marker");
  }
  swSource = swSource.replace(
    versionPattern,
    `const CACHE_VERSION = "${cacheVersion}"; // @build-cache-version`
  );
  fs.writeFileSync(swPath, swSource);
  return { cacheVersion, precacheCount: precacheAssets.length };
}

rmrf(DIST);
fs.mkdirSync(DIST, { recursive: true });

let missing = [];
for (const item of INCLUDE) {
  const src = path.join(ROOT, item);
  if (!fs.existsSync(src)) { missing.push(item); continue; }
  copyRecursive(src, path.join(DIST, item));
}

if (missing.length) {
  console.error("build-dist: MISSING expected files:", missing.join(", "));
  process.exit(1);
}

const embeddedKozCount = embedKozModules();

let savedBytes = 0;
for (const item of MINIFY) {
  const target = path.join(DIST, item);
  const before = fs.statSync(target).size;
  const result = esbuild.buildSync({
    entryPoints: [target],
    minify: true,
    write: false,
    logLevel: "warning",
  });
  fs.writeFileSync(target, result.outputFiles[0].contents);
  savedBytes += before - fs.statSync(target).size;
}

const offlineBuild = finalizeOfflineBuild();

console.log(`build-dist: staged ${countFiles(DIST)} files into dist/`);
console.log(`build-dist: minified ${MINIFY.length} scripts, saved ${(savedBytes / 1024).toFixed(1)} KiB`);
console.log(`build-dist: embedded ${embeddedKozCount} Koz modules for network-free startup`);
console.log(
  `build-dist: ${offlineBuild.cacheVersion} precaches ${offlineBuild.precacheCount} offline assets`
);
