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
 * Node builtins only — no dependencies.
 */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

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

console.log(`build-dist: staged ${countFiles(DIST)} files into dist/`);
