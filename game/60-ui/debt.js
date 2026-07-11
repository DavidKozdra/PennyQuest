  // ---- DEBT screen ----
  screensCtl.registerScreen("debt", {
    validStates: ["debt"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `<div class="table-bg" style="padding:1rem;min-height:70vh;color:#f4e4bc;"><div id="debt-body" class="pixel-border" style="max-width:35rem;margin:0 auto;background:#2a1a0f;padding:1rem;"></div></div>`;
      return s;
    },
    show() { renderDebt(); },
  });

  function renderDebt() {
    const scr = screensCtl.screens.debt; if (!scr || !scr.container) return;
    scr.container.el.querySelector("#debt-body").innerHTML = `
      <div style="font-family:'Press Start 2P';font-size:0.875rem;margin-bottom:0.625rem;">RAYMOND'S LEDGER</div>
      <div style="height:1.125rem;background:#000;border:0.1875rem solid #000;margin-bottom:0.75rem;">
        <div style="height:100%;width:${(G.day / DAYS_PER_WEEK) * 100}%;background:${G.day >= DAYS_PER_WEEK ? "#ff4444" : "var(--mint)"};transition:width 300ms;"></div>
      </div>
      <div style="font-family:'VT323';font-size:1.25rem;line-height:1.35;">
        Week <b>${G.week}</b> — Day <b>${G.day} / ${DAYS_PER_WEEK}</b> • Energy left: <b>${G.energy}/${currentEnergyMax()}${icon("energy")}</b><br>
        Earned this week: <b>${fmt$(G.weekStats.earned)}</b> (${G.weekStats.opened} pennies, ${G.weekStats.rolls} rolls)<br>
        Raymond's goal is <b>${fmt$(weeklyRent())}</b> when the week ends.<br>
        Current cash: <b>${fmt$(G.cash)}</b><br>
        ${G.debt > 0 ? `<span style="color:#ff6b6b;">Debt owed: ${fmt$(G.debt)} — debt streak ${G.debtWeeks}/2.</span><br>` : ""}
        Red Pennies: <b style="color:#ff6b6b;">${icon("redpenny2")} ${G.redPennies}</b> — current value boost <b>${redPennyValueMult().toFixed(2)}x</b>, kept through resets.
      </div>
      <div style="margin-top:0.75rem;display:flex;gap:0.5rem;flex-wrap:wrap;">
        <button id="btn-end-day-2" style="background:var(--accent);color:white;">END DAY ${icon("moon")}</button>
        ${G.debt > 0 ? `<button id="btn-pay-debt" ${G.cash <= 0 ? "disabled" : ""} style="background:#f4e4bc;color:#1a0f08;">PAY ${fmt$(Math.min(G.cash, G.debt))} DEBT WITH CASH</button>` : ``}
        ${G.debt > 0 ? `<button id="btn-bailout" ${G.redPennies < bailOutCost() ? "disabled" : ""} style="background:#1a0f08;color:#ff6b6b;">TRADE ${icon("redpenny2")} ${bailOutCost()} TO CLEAR DEBT</button>` : ``}
        <button id="btn-reset-run" ${G.debt > 0 ? "disabled" : ""} style="background:#ff4444;color:white;">RESET RUN ${icon("redpenny2")} (+${redPenniesOnReset()})</button>
        <button id="btn-debt-back">BACK TO TABLE</button>
      </div>
      <div style="margin-top:0.875rem;font-family:'VT323';font-size:1rem;opacity:.7;">“Reset means you walk away with the red ones. Everything else stays on my table.” — Raymond</div>`;
    scr.container.el.querySelector("#btn-end-day-2").addEventListener("click", endDay);
    scr.container.el.querySelector("#btn-reset-run").addEventListener("click", resetRun);
    scr.container.el.querySelector("#btn-debt-back").addEventListener("click", () => gsm.setState("counter"));
    const pd = scr.container.el.querySelector("#btn-pay-debt"); if (pd) pd.addEventListener("click", payDebtWithCash);
    const bo = scr.container.el.querySelector("#btn-bailout"); if (bo) bo.addEventListener("click", bailOut);
  }

