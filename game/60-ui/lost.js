  // ---- LOSS screen ----
  screensCtl.registerScreen("lost", {
    validStates: ["lost"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `<div class="table-bg" style="padding:1rem;min-height:70vh;color:#f4e4bc;display:flex;align-items:center;justify-content:center;"><div id="lost-body" class="pixel-border" style="max-width:35rem;width:100%;background:#2a1a0f;padding:1rem;text-align:center;"></div></div>`;
      return s;
    },
    show() { renderLost(); },
  });

  function renderLost() {
    const scr = screensCtl.screens.lost; if (!scr || !scr.container) return;
    const difficulty = difficultyDef();
    scr.container.el.querySelector("#lost-body").innerHTML = `
      <div style="display:flex;justify-content:center;">${pixelIcon("raymond", 5)}</div>
      <div style="font-family:'Press Start 2P';font-size:0.875rem;margin:0.625rem 0;color:#ff4444;">GAME OVER · ${escapeHtml(difficulty.name)}</div>
      <div style="font-family:'VT323';font-size:1.35rem;line-height:1.3;max-width:25rem;margin:0 auto;">
        ${escapeHtml(difficulty.lossMessage)}<br><br>
        ${escapeHtml(difficulty.lossLesson)}<br><br>
        Final debt: <b style="color:#ff6b6b;">${fmt$(G.debt)}</b>
      </div>
      <div style="margin-top:0.875rem;">
        <button id="lost-start-over" style="background:var(--accent);color:white;">START OVER</button>
    </div>`;
    paintIcons(scr.container.el);
    scr.container.el.querySelector("#lost-start-over").addEventListener("click", () => {
      transitionWithCurtains(startOverAfterLoss);
    });
  }
