#!/usr/bin/env node
"use strict";

// tools/build-icon-atlas.js — rasterize data/iconSprites.js into a sprite sheet.
//
//   node tools/build-icon-atlas.js
//
// Emits three files into assets/images/:
//   ui-icons.png   the sheet: one row of 16x16 frames, RGBA
//   ui-icons.json  AtlasManager-shaped atlas (koz-engine-lib/Assets/atlasHelper)
//   ui-icons.css   generated .spr / .spr-<key> rules the game actually uses
//
// The PNG is encoded by hand (zlib deflate + CRC32), which is a few dozen lines
// for a truecolor sheet and avoids pulling in an image library.
//
// Output is deterministic: same input bytes in, same output bytes out. The
// deflate level is pinned and no timestamps are written.

const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const { ICON_SPRITES } = require("../data/iconSprites.js");

const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "assets", "images");
const PNG_NAME = "ui-icons.png";

// ---------------------------------------------------------------------------
// PNG encoding
// ---------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++)
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

/**
 * Encode RGBA pixels as a truecolor-with-alpha PNG.
 * @param {number} width
 * @param {number} height
 * @param {Buffer} rgba - width*height*4 bytes
 */
function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; // deflate
  ihdr[11] = 0; // adaptive filtering
  ihdr[12] = 0; // no interlace

  // Filter type 0 (None) per scanline. The sheet is tiny and mostly flat, so
  // fancier filters buy nothing and would only risk nondeterminism.
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Rasterize
// ---------------------------------------------------------------------------

function parseHex(hex) {
  const s = hex.replace("#", "");
  if (s.length !== 6) throw new Error(`Expected #rrggbb, got "${hex}"`);
  return [
    parseInt(s.slice(0, 2), 16),
    parseInt(s.slice(2, 4), 16),
    parseInt(s.slice(4, 6), 16),
  ];
}

function build() {
  const { meta, order, frames } = ICON_SPRITES;
  const fw = meta.frameWidth;
  const fh = meta.frameHeight;

  // `order` is the contract: it fixes each frame's x offset. Validate both
  // directions so a typo or a forgotten entry fails the build loudly rather
  // than silently shifting every atlas coordinate.
  const declared = Object.keys(frames);
  const missing = order.filter((k) => !frames[k]);
  const orphaned = declared.filter((k) => !order.includes(k));
  if (missing.length)
    throw new Error(`order lists unknown frames: ${missing.join(", ")}`);
  if (orphaned.length)
    throw new Error(`frames not in order: ${orphaned.join(", ")}`);

  const width = fw * order.length;
  const height = fh;
  const rgba = Buffer.alloc(width * height * 4); // zero = transparent

  const atlas = {
    meta: { frameWidth: fw, frameHeight: fh, image: PNG_NAME },
    frames: {},
  };

  order.forEach((key, index) => {
    const def = frames[key];
    const ox = index * fw;
    atlas.frames[key] = { x: ox, y: 0 };

    if (def.rows.length !== fh) {
      throw new Error(`"${key}" has ${def.rows.length} rows, expected ${fh}`);
    }

    def.rows.forEach((row, y) => {
      if (row.length !== fw) {
        throw new Error(
          `"${key}" row ${y} is ${row.length} wide, expected ${fw}`,
        );
      }
      for (let x = 0; x < fw; x++) {
        const ch = row[x];
        if (ch === ".") continue; // transparent
        const hex = def.pal[ch];
        if (!hex)
          throw new Error(`"${key}" row ${y}: no palette entry for "${ch}"`);
        const [r, g, b] = parseHex(hex);
        const o = (y * width + ox + x) * 4;
        rgba[o] = r;
        rgba[o + 1] = g;
        rgba[o + 2] = b;
        rgba[o + 3] = 255;
      }
    });
  });

  return { width, height, rgba, atlas, fw, count: order.length, order };
}

// ---------------------------------------------------------------------------
// CSS
// ---------------------------------------------------------------------------

function buildCss({ count, order }) {
  // Sizing is in `rem`, not `em`. The frames are 16px, and the root font-size is
  // `min(16px * --ui-scale, 100vw/66)` — so 1rem = 32px on desktop and a sprite
  // drawn at 1rem is an exact 2x upscale, which `pixelated` keeps square. Using
  // `em` instead would inherit a chip's 0.5625rem and land on a fractional
  // 1.125x, which visibly smears the 1px outlines.
  //
  // Frame k sits at background-position-x = -k * (icon width). Because the sheet
  // is scaled to `count` icon-widths, both stay in the same unit.
  // --spr-i is the frame index. Consumers that render the sheet at a size other
  // than 1rem (the menu penny rain) multiply it by their own frame size instead
  // of restating a rem offset that only holds for one scale.
  const rules = order
    .map(
      (key, i) =>
        `.spr-${key} { --spr-i: ${i}; background-position: ${i === 0 ? "0" : `-${i}rem`} 0; }`,
    )
    .join("\n");

  const lgRules = order
    .map(
      (key, i) =>
        `.spr-lg.spr-${key} { background-position: ${i === 0 ? "0" : `-${i * 3}rem`} 0; }`,
    )
    .join("\n");

  return `/* assets/images/ui-icons.css — GENERATED by tools/build-icon-atlas.js. Do not edit. */
/* Regenerate with: node tools/build-icon-atlas.js */

/* Frame count published for consumers that scale the sheet to a size other
   than 1rem (the main-menu penny rain). Keeping it here means adding an icon
   cannot leave a hardcoded atlas width behind to break them. */
:root {
  --spr-atlas-w: ${count};
}

.spr {
  display: inline-block;
  width: 1rem;
  height: 1rem;
  vertical-align: -0.2rem;
  background-image: url("ui-icons.png");
  background-size: calc(var(--spr-atlas-w) * 1rem) 1rem;
  background-repeat: no-repeat;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  flex-shrink: 0;
}

/* Chips and toasts are flex rows with their own gap; drop the inline baseline
   nudge so the icon centres on the text instead. */
.chip .spr,
.toast .spr {
  vertical-align: 0;
}

/* Hero-sized icons (tutorial slides, the too-tired panel, shop rows). 3x. */
.spr-lg {
  width: 3rem;
  height: 3rem;
  vertical-align: middle;
  background-size: calc(var(--spr-atlas-w) * 3rem) 3rem;
}

${rules}

${lgRules}
`;
}

// ---------------------------------------------------------------------------

function main() {
  const sheet = build();
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const png = encodePng(sheet.width, sheet.height, sheet.rgba);
  fs.writeFileSync(path.join(OUT_DIR, PNG_NAME), png);
  fs.writeFileSync(
    path.join(OUT_DIR, "ui-icons.json"),
    JSON.stringify(sheet.atlas, null, 2) + "\n",
  );
  fs.writeFileSync(path.join(OUT_DIR, "ui-icons.css"), buildCss(sheet));

  const rel = path.relative(ROOT, OUT_DIR);
  console.log(
    `[icon-atlas] ${sheet.count} frames -> ${sheet.width}x${sheet.height}`,
  );
  console.log(`[icon-atlas] ${rel}/${PNG_NAME}  (${png.length} bytes)`);
  console.log(`[icon-atlas] ${rel}/ui-icons.json`);
  console.log(`[icon-atlas] ${rel}/ui-icons.css`);
}

if (require.main === module) main();

module.exports = { build, encodePng, buildCss };
