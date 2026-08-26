#!/usr/bin/env node
/*
 * Static translation check for game/10-config/i18n.js.
 *
 * Runs without booting the game (no jsdom, no jest) so the pre-commit hook can
 * reject an incomplete locale in well under a second. The jsdom suite in
 * tests/i18n.test.js still covers the runtime side — that a language switch
 * repaints, that identity names stay English, and that no screen renders
 * untranslated copy. This file only answers one question: does every locale
 * define exactly the keys English defines?
 *
 * Exits non-zero (and names the offending keys) when a locale drifts.
 */
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const SOURCE = path.join(ROOT, "game", "10-config", "i18n.js");

// The module is a fragment of a larger IIFE (it opens no scope of its own), so
// it cannot be require()d. Wrap it in a function that closes over a stub `G`
// and hand back the two tables it declares.
function loadTables() {
  const source = fs.readFileSync(SOURCE, "utf8");
  const factory = new Function(
    "G",
    `${source}\n; return { LOCALES, STRINGS };`,
  );
  return factory({ settings: { language: "en" } });
}

function main() {
  const { LOCALES, STRINGS } = loadTables();
  const english = new Set(Object.keys(STRINGS.en));
  const problems = [];

  for (const code of Object.keys(LOCALES)) {
    if (!STRINGS[code]) {
      problems.push(
        `locale "${code}" is listed in LOCALES but has no STRINGS block`,
      );
      continue;
    }
    const keys = new Set(Object.keys(STRINGS[code]));
    const missing = [...english].filter((key) => !keys.has(key));
    const extra = [...keys].filter((key) => !english.has(key));

    // A missing key silently falls back to English, so a half-translated locale
    // ships looking finished. An extra key is dead weight left by a rename.
    if (missing.length)
      problems.push(
        `locale "${code}" is missing ${missing.length} key(s):\n    ${missing.join("\n    ")}`,
      );
    if (extra.length)
      problems.push(
        `locale "${code}" has ${extra.length} key(s) not in en:\n    ${extra.join("\n    ")}`,
      );
  }

  if (problems.length) {
    console.error("check-i18n: translation tables are out of sync.\n");
    for (const problem of problems) console.error(`  ${problem}\n`);
    console.error(
      "Add the missing keys to game/10-config/i18n.js, then re-run.",
    );
    process.exitCode = 1;
    return;
  }

  const locales = Object.keys(LOCALES).length;
  console.log(
    `check-i18n: ${english.size} keys × ${locales} locales all present.`,
  );
}

try {
  main();
} catch (error) {
  console.error(`check-i18n: ${error.message}`);
  process.exitCode = 1;
}
