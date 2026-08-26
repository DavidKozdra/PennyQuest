// 2D sprite: procedurally drawn penny-roll-cracking sprite sheet
// -------------------------------------------------------------------------
const SPR = { fw: 64, fh: 44, frames: 12 };
// Per-pack sprite palettes + wrapper decoration. Every pack gets its own
// procedurally drawn sheet with the same 12-frame timeline:
// 0-3 idle wobble, 4-6 crack, 7-11 halves fly apart + coins spill.
const PACK_SPRITES = {
  standard: {
    paper: "#f4e4bc",
    shade: "#c9a86a",
    hi: "#fffbe8",
    band: "#b87333",
    ink: "#1a0f08",
    coin: "#e8a75d",
    coinD: "#8d4a1f",
    coinHi: "#ffd9a0",
    spark: "#fff2a8",
    deco: "none",
  },
  lucky: {
    paper: "#c9a86a",
    shade: "#8d5a2b",
    hi: "#e8c07a",
    band: "#1a0f08",
    ink: "#1a0f08",
    coin: "#e8a75d",
    coinD: "#8d4a1f",
    coinHi: "#ffd9a0",
    spark: "#ffd700",
    deco: "star",
  },
  premium: {
    paper: "#4b0082",
    shade: "#2e004f",
    hi: "#c77dff",
    band: "#ffd700",
    ink: "#12001f",
    coin: "#e8a75d",
    coinD: "#8d4a1f",
    coinHi: "#fff2a8",
    spark: "#c77dff",
    deco: "gem",
  },
  certified: {
    paper: "#005f46",
    shade: "#003d2c",
    hi: "#00ff9d",
    band: "#f4e4bc",
    ink: "#001a12",
    coin: "#e8a75d",
    coinD: "#8d4a1f",
    coinHi: "#bfffe4",
    spark: "#00ff9d",
    deco: "slab",
  },
  lawsuit: {
    paper: "#561515",
    shade: "#280808",
    hi: "#ffcf4a",
    band: "#f4e4bc",
    ink: "#190303",
    coin: "#b87333",
    coinD: "#5a2414",
    coinHi: "#ffe6a3",
    spark: "#ffcf4a",
    deco: "slab",
  },
  estate: {
    paper: "#3d2f1f",
    shade: "#21170d",
    hi: "#d6b26a",
    band: "#8d5a2b",
    ink: "#050302",
    coin: "#d59b54",
    coinD: "#75491f",
    coinHi: "#ffe0a3",
    spark: "#d6b26a",
    deco: "star",
  },
  bankbox: {
    paper: "#1f4c5c",
    shade: "#12303a",
    hi: "#8bd3e6",
    band: "#f4e4bc",
    ink: "#041217",
    coin: "#e8a75d",
    coinD: "#8d4a1f",
    coinHi: "#dff8ff",
    spark: "#8bd3e6",
    deco: "slab",
  },
  mold: {
    paper: "#273f21",
    shade: "#172713",
    hi: "#9bc46b",
    band: "#2a1a0f",
    ink: "#050805",
    coin: "#b87945",
    coinD: "#5a3a1a",
    coinHi: "#d7e99a",
    spark: "#9bc46b",
    deco: "foil",
  },
  auction: {
    paper: "#512c63",
    shade: "#2b1738",
    hi: "#ffd166",
    band: "#00ff9d",
    ink: "#13051b",
    coin: "#e8a75d",
    coinD: "#8d4a1f",
    coinHi: "#fff2a8",
    spark: "#ffd166",
    deco: "gem",
  },
  red: {
    paper: "#7a1010",
    shade: "#4a0808",
    hi: "#ff6b6b",
    band: "#1a0f08",
    ink: "#1a0505",
    coin: "#ff6b6b",
    coinD: "#7a1010",
    coinHi: "#ffc0c0",
    spark: "#ff6b6b",
    deco: "foil",
  },
};

function buildRollSheet(packKey) {
  const P = PACK_SPRITES[packKey] || PACK_SPRITES.standard;
  const sheet = document.createElement("canvas");
  sheet.width = SPR.fw * SPR.frames;
  sheet.height = SPR.fh;
  const c = sheet.getContext("2d");
  const px = (f, x, y, w, h, col) => {
    c.fillStyle = col;
    c.fillRect(
      f * SPR.fw + Math.round(x),
      Math.round(y),
      Math.round(w),
      Math.round(h),
    );
  };

  function drawDeco(f, x, y, w, flip) {
    const cx = x + Math.floor(w / 2);
    if (P.deco === "star") {
      // gold star stamp: plus + corners
      px(f, cx - 1, y + 3, 3, 1, P.spark);
      px(f, cx, y + 2, 1, 3, P.spark);
      px(f, cx - 2, y + 6, 5, 1, P.spark);
      px(f, cx, y + 5, 1, 3, P.spark);
    } else if (P.deco === "gem") {
      // diamond gem on the wrapper
      px(f, cx, y + 3, 1, 1, "#ffffff");
      px(f, cx - 1, y + 4, 3, 1, P.hi);
      px(f, cx - 2, y + 5, 5, 1, P.band);
      px(f, cx - 1, y + 6, 3, 1, P.hi);
      px(f, cx, y + 7, 1, 1, "#ffffff");
    } else if (P.deco === "slab") {
      // certified slab window with a coin inside
      px(f, x + 3, y + 2, w - 6, 9, "#ffffff");
      px(f, x + 4, y + 3, w - 8, 7, "#e8f8f0");
      px(f, cx - 2, y + 4, 4, 4, P.coin);
      px(f, cx - 1, y + 5, 2, 2, P.coinHi);
    } else if (P.deco === "foil") {
      // shiny foil streaks
      px(f, x + (flip ? 3 : w - 7), y + 1, 1, 12, P.hi);
      px(f, x + (flip ? 6 : w - 10), y + 2, 1, 10, "#ffb3b3");
    }
  }

  function drawHalf(f, x, y, w, flip) {
    // one wrapper half: tube with crimped end + band stripe
    px(f, x, y, w, 14, P.paper);
    px(f, x, y + 10, w, 4, P.shade);
    px(f, x, y - 1, w, 2, P.hi);
    px(f, x + (flip ? w - 3 : 0), y - 2, 3, 18, P.shade); // crimp
    px(f, x + (flip ? w - 5 : 2), y - 1, 2, 16, P.ink); // crimp line
    px(f, x + (flip ? 4 : w - 9), y + 2, 5, 10, P.band); // band
    drawDeco(f, x, y, w, flip);
    px(f, x, y - 2, w, 1, P.ink);
    px(f, x, y + 14, w, 1, P.ink); // outline
    px(f, x - 1, y - 2, 1, 17, P.ink);
    px(f, x + w, y - 2, 1, 17, P.ink);
  }
  function drawPenny(f, x, y, r) {
    px(f, x - r, y - r + 1, r * 2, r * 2 - 2, P.coinD);
    px(f, x - r + 1, y - r, r * 2 - 2, r * 2, P.coinD);
    px(f, x - r + 1, y - r + 1, r * 2 - 2, r * 2 - 2, P.coin);
    px(f, x - r + 2, y - r + 2, 2, 2, P.coinHi);
  }

  const cy = 18;
  for (let f = 0; f < SPR.frames; f++) {
    // ground shadow
    px(f, 10, cy + 16, 44, 3, "rgba(0,0,0,0.35)");
    if (f <= 3) {
      // idle wobble (lucky bounces harder; certified sits rigid)
      const wob =
        P.deco === "star"
          ? [0, -2, 0, 2]
          : P.deco === "slab"
            ? [0, 0, -1, 0]
            : [0, -1, 0, 1];
      const dy = wob[f];
      drawHalf(f, 9, cy + dy, 23, false);
      drawHalf(f, 32, cy + dy, 23, true);
      px(f, 31, cy - 2 + dy, 2, 17, P.paper); // seam still closed
      if (P.deco === "star" && f % 2 === 1) {
        px(f, 6, cy - 6, 2, 2, P.spark);
        px(f, 56, cy - 4, 2, 2, P.spark);
      }
      if (P.deco === "gem" && f % 2 === 0) px(f, 31, cy - 6, 2, 2, "#ffffff");
      if (P.deco === "foil") px(f, f * 4 + 12, cy - 5, 2, 2, P.spark);
    } else if (f <= 6) {
      // crack grows down the middle
      const k = f - 3; // 1..3
      const shake = f % 2 === 0 ? 1 : -1;
      drawHalf(f, 9 + shake, cy, 23, false);
      drawHalf(f, 32 + shake, cy, 23, true);
      for (let yy = 0; yy < 16; yy++) {
        const zig = yy % 4 < 2 ? 0 : 1;
        px(f, 31 + zig + shake, cy - 2 + yy, k, 1, P.ink);
      }
      if (k >= 2) px(f, 30 + shake, cy + 4, 4, 2, P.spark);
    } else {
      // halves fly apart, coins spill
      const k = f - 7; // 0..4
      const gap = 4 + k * 5;
      drawHalf(f, 9 - gap, cy - k, 22, false);
      drawHalf(f, 33 + gap, cy - k, 22, true);
      drawPenny(f, 32, cy + 4 + k * 3, 4);
      drawPenny(f, 26 - k * 2, cy + 6 + k * 2, 3);
      drawPenny(f, 38 + k * 2, cy + 7 + k * 2, 3);
      if (k >= 1) drawPenny(f, 32 - k * 3, cy + 2 + k * 4, 2);
      if (k >= 2) drawPenny(f, 34 + k * 3, cy + k * 4, 2);
      // sparks
      px(f, 20 - k * 2, cy - 4 - k, 2, 2, P.spark);
      px(f, 44 + k * 2, cy - 6 - k, 2, 2, P.spark);
      px(f, 32, cy - 8 - k * 2, 2, 2, P.spark);
    }
  }
  return sheet;
}
const rollSheets = {};
function getRollSheet(packKey) {
  const key = PACK_SPRITES[packKey] ? packKey : "standard";
  if (!rollSheets[key]) rollSheets[key] = buildRollSheet(key);
  return rollSheets[key];
}

const BOOT_LOADING_LINES = [
  "RICH THANKS TO RAYMOND",
  "HE KNOWS EVERYTHING",
  "REDSHIT SINKING SHIP OF LIES",
  "FOLEY IS A GOD",
  "BULL STUFF MARKETING LLC SAYS COPPER IS THE BEST BUY",
  "RAYMOND CHECKS THE WRAPPER TWICE",
  "COPPER FUTURES ARE NOT READY FOR THIS",
  "PENNY TRUTH LOADING",
  "THE TABLE KNOWS",
];

// Sprite players ticked from the master rAF loop
const spritePlayers = new Set();
function playSprite(canvas, opts) {
  const o = Object.assign(
    {
      from: 0,
      to: SPR.frames - 1,
      fps: 12,
      loop: false,
      onFrame: null,
      onDone: null,
      sheet: null,
    },
    opts,
  );
  const sheet = o.sheet || getRollSheet("standard");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const player = {
    frame: o.from,
    acc: 0,
    done: false,
    stop() {
      spritePlayers.delete(player);
    },
    tick(dt) {
      this.acc += dt;
      const frameMs = 1000 / o.fps;
      while (this.acc >= frameMs && !this.done) {
        this.acc -= frameMs;
        this.frame++;
        if (this.frame > o.to) {
          if (o.loop) this.frame = o.from;
          else {
            this.frame = o.to;
            this.done = true;
          }
        }
        if (o.onFrame) o.onFrame(this.frame);
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(
        sheet,
        this.frame * SPR.fw,
        0,
        SPR.fw,
        SPR.fh,
        0,
        0,
        canvas.width,
        canvas.height,
      );
      if (this.done) {
        this.stop();
        if (o.onDone) {
          const cb = o.onDone;
          o.onDone = null;
          cb();
        }
      }
    },
  };
  spritePlayers.add(player);
  return player;
}

// -------------------------------------------------------------------------
// Juice helpers (from demo.html)
// -------------------------------------------------------------------------
