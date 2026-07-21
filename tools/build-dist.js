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
const esbuild = require("esbuild");

const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

// Large first-party scripts, minified in place after staging. Everything
// else in INCLUDE ships as-is.
const MINIFY = [
  "game.js",
  "Koz_Engine_Lib/Core/koz-engine.global.js",
];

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

console.log(`build-dist: staged ${countFiles(DIST)} files into dist/`);
console.log(`build-dist: minified ${MINIFY.length} scripts, saved ${(savedBytes / 1024).toFixed(1)} KiB`);
