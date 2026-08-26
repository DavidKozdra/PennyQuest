// -------------------------------------------------------------------------
// Animation loop and global keyboard shortcuts
// -------------------------------------------------------------------------
let lastT = performance.now();
const spriteTickBuf = [];
function loop(t) {
  const dt = Math.min(100, t - lastT);
  lastT = t;
  fx.update(dt);
  drawFx();
  // Tick sprite players via a reused snapshot buffer — players self-remove
  // during tick(), so we can't iterate the live Set, but we also don't want
  // to allocate a fresh array every frame when it's usually empty.
  if (spritePlayers.size) {
    spriteTickBuf.length = 0;
    for (const p of spritePlayers) spriteTickBuf.push(p);
    for (let i = 0; i < spriteTickBuf.length; i++) spriteTickBuf[i].tick(dt);
  }
  tw.update(dt / 1000);
  processAutoCharm(Date.now());
  requestAnimationFrame(loop);
}

// -------------------------------------------------------------------------
// Keyboard: Space/Enter = keep or advance dialogue, A = collect all
// -------------------------------------------------------------------------
addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (e.code === "Space" || e.code === "Enter") {
    if (gsm.is("intro")) {
      e.preventDefault();
      if (!tw.getSnapshot().isFullyTyped) tw.advance();
      else if (tw.current && tw.current.choices.length) tw.choose(0);
      else tw.advance();
    } else if (gsm.is("open") && G.openRoll && G.openRoll.phase === "reveal") {
      e.preventDefault();
      keepCurrent();
    }
  } else if (e.code === "KeyA" && gsm.is("open")) {
    collectAllAndContinue();
  }
});
