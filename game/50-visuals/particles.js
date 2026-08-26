// -------------------------------------------------------------------------
// FX canvas: engine particle pool rendered as chunky pixels
// -------------------------------------------------------------------------
const fxCanvas = document.getElementById("fx");
const fxCtx = fxCanvas.getContext("2d");
const fx = new ParticleSystemCore({ poolSize: 512 });
function sizeFx() {
  fxCanvas.width = innerWidth;
  fxCanvas.height = innerHeight;
}
sizeFx();
addEventListener("resize", sizeFx);

function burstAt(x, y, opts) {
  if (G.settings.reduceParticles) return;
  const o = opts || {};
  fx.spawnBurst(x, y, {
    count: o.count || 20,
    speed: o.speed || 140,
    life: o.life || 700,
    size: o.size || 5,
    color: o.color || "#00ff9d",
    gravity: o.gravity != null ? o.gravity : 260,
    drag: 0.97,
    tag: o.glyph
      ? { glyph: String(o.glyph), outline: o.outline || "#1a0f08" }
      : null,
  });
}
function burstAtEl(el, opts) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  burstAt(r.left + r.width / 2, r.top + r.height / 2, opts);
}
let lastPointer = { x: innerWidth / 2, y: innerHeight / 2 };
document.addEventListener("pointerdown", (e) => {
  lastPointer = { x: e.clientX, y: e.clientY };
});
function moneyBurst() {
  burstAt(lastPointer.x, lastPointer.y, {
    count: 15,
    color: "#00ff9d",
    speed: 160,
    size: 12,
    glyph: "$",
  });
  burstAt(lastPointer.x, lastPointer.y, {
    count: 9,
    color: "#ffd700",
    speed: 110,
    size: 10,
    glyph: "¢",
  });
}

function copperExplosion(el) {
  const r = el
    ? el.getBoundingClientRect()
    : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
  const cx = r.left + r.width / 2,
    cy = r.top + r.height / 2;
  burstAt(cx, cy, {
    count: 24,
    color: "#e8a75d",
    speed: 180,
    size: 12,
    glyph: "¢",
  });
  burstAt(cx, cy, {
    count: 12,
    color: "#ff6b35",
    speed: 120,
    size: 15,
    glyph: "¢",
  });
  burstAt(cx, cy, {
    count: 8,
    color: "#00ff9d",
    speed: 220,
    size: 13,
    glyph: "$",
  });
}

let fxHadParticles = false;
function drawFx() {
  if (!fx.activeCount()) {
    // Only pay for a full-canvas clear on the frame that empties it; once the
    // canvas is blank, skip the clear entirely so idle frames do no work.
    if (fxHadParticles) {
      fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
      fxHadParticles = false;
    }
    return;
  }
  fxHadParticles = true;
  fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
  // forEachActive iterates only live particles and allocates nothing, so the
  // render loop stays GC-free at 60fps even after a big burst grows the pool.
  fx.forEachActive((p) => {
    fxCtx.globalAlpha = p.alpha;
    fxCtx.fillStyle = p.color;
    const s = Math.max(2, Math.round(p.size));
    if (p.tag && p.tag.glyph) {
      fxCtx.font = `${s}px "Press Start 2P", monospace`;
      fxCtx.textAlign = "center";
      fxCtx.textBaseline = "middle";
      fxCtx.lineWidth = Math.max(2, Math.round(s * 0.16));
      fxCtx.strokeStyle = p.tag.outline;
      fxCtx.strokeText(p.tag.glyph, Math.round(p.x), Math.round(p.y));
      fxCtx.fillText(p.tag.glyph, Math.round(p.x), Math.round(p.y));
    } else {
      fxCtx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
    }
  });
  fxCtx.globalAlpha = 1;
}

// -------------------------------------------------------------------------
// Pixel icon library: hand-mapped sprites replacing emoji in chrome UI.
// Draw with <canvas data-icon="key"> + paintIcons(root).
