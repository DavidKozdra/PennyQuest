#!/usr/bin/env node
/*
 * Bundle the installed Koz Engine package into PennyQuest's browser contract.
 * --check performs the same deterministic build in memory and only compares it
 * with the tracked artifact.
 */
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");

const ROOT = path.resolve(__dirname, "..");
const ENTRY = path.join(ROOT, "game", "engine-browser-entry.js");
const OUTPUT = path.join(ROOT, "koz-engine.js");
const checkOnly = process.argv.includes("--check");

function buildSource() {
  const result = esbuild.buildSync({
    entryPoints: [ENTRY],
    bundle: true,
    platform: "browser",
    format: "iife",
    target: ["es2020"],
    legalComments: "none",
    charset: "utf8",
    write: false,
    logLevel: "warning",
  });
  return result.outputFiles[0].text;
}

try {
  const source = buildSource();
  const current = fs.existsSync(OUTPUT)
    ? fs.readFileSync(OUTPUT, "utf8")
    : null;
  if (checkOnly) {
    if (current !== source) {
      console.error("engine browser bundle is stale: run npm run build:engine");
      process.exitCode = 1;
    } else {
      console.log("engine browser bundle is current.");
    }
  } else {
    if (current !== source) fs.writeFileSync(OUTPUT, source);
    console.log(
      "built koz-engine.js from koz-engine-lib and host compatibility modules.",
    );
  }
} catch (error) {
  console.error(`build-engine: ${error.message}`);
  process.exitCode = 1;
}
