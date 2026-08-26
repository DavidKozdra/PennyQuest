// ---- MARKET screen ----
screensCtl.registerScreen("market", {
  validStates: ["market"],
  create() {
    const s = makeScreen(screensRoot);
    s.el.innerHTML = `<div class="table-bg" style="padding:0.875rem;min-height:70vh;"><div id="market-body" style="max-width:56.25rem;margin:0 auto;"></div></div>`;
    return s;
  },
  show() {
    renderMarket();
  },
});

// Shared marketing controls: rendered on both the MARKET screen and the
// shop's MARKET tab. `ns` namespaces the ids so both can be mounted at once.
function marketingActionsHtml(ns) {
  const prCost = pressReleaseCost();
  const trCost = trumpCost();
  const irCost = irFirmCost();
  const trumpUnlocked = G.week >= TRUMP_UNLOCK_WEEK;
  const irUnlocked = G.week >= IR_FIRM_UNLOCK_WEEK;
  const risky = G.pressReleasesThisWeek >= PRESS_RELEASE_RISK_AFTER;
  const supplyUnlocked = packMasteryUpgradeHas("hideSupply");
  const marketBetUnlocked = packMasteryUpgradeHas("marketSetPrice");
  return `
      <div style="display:grid;gap:0.5rem;">
        <button id="${ns}-press-release" ${G.cash < prCost ? "disabled" : ""} style="background:#005f46;color:#f4e4bc;">BULL STUFF MARKETING LLC — PRESS RELEASE ${fmt$(prCost)}</button>
        <div style="font-family:'VT323';font-size:1rem;opacity:.78;">
          ${G.pressReleasesThisWeek} bought this week — price resets to ${fmt$(PRESS_RELEASE_COST)} on Monday.
          ${risky ? `<b style="color:#a33;">The market is suspicious now: this one could dip copper 5% instead of pumping it.</b>` : `Usually bullish; sometimes the market shrugs.`}
          ${G.marketPulse > 0 ? ` <b>${G.marketPulse}</b> boosted market ticks queued.` : ""}
        </div>

        ${
          irUnlocked
            ? `
          <button id="${ns}-ir-firm" ${G.cash < irCost ? "disabled" : ""} style="background:#3a2b5f;color:#f4e4bc;">HIGHER INVESTOR RELATIONS FIRM ${fmt$(irCost)}</button>
          <div style="font-family:'VT323';font-size:1rem;opacity:.78;">Slick suits, big promises. Can add up to <b>+20%</b> hype — or take <b>-200%</b> of it and leave copper in the gutter. Averages out around +15%. ${G.irFirmsThisWeek} hired this week.</div>
        `
            : `<div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">${icon("briefcase")} Higher investor relations firm unlocks <b>week ${IR_FIRM_UNLOCK_WEEK}</b></div>`
        }

        ${
          trumpUnlocked
            ? `
          <button id="${ns}-trump" ${G.cash < trCost ? "disabled" : ""} style="background:#7a1010;color:#f4e4bc;">HAVE TRUMP LIE ABOUT COPPER ${fmt$(trCost)}</button>
          <div style="font-family:'VT323';font-size:1rem;opacity:.78;">He has never seen a penny. He will say it is the greatest penny. ${G.trumpsThisWeek} bought this week — price resets Monday.</div>
        `
            : `<div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">🇺🇸 Trump unlocks <b>week ${TRUMP_UNLOCK_WEEK}</b></div>`
        }

        ${
          supplyUnlocked
            ? `
          <button id="${ns}-toggle-supply" ${!G.marketSupplyHidden && hideSupplyCost() <= 0 ? "disabled" : ""} style="background:${G.marketSupplyHidden ? "#5a2a0f" : "#1a0f08"};color:#f4e4bc;">${G.marketSupplyHidden ? "SHOW SUPPLY — FREE" : `HIDE SUPPLY ${fmt$(hideSupplyCost())}`}</button>
          <div style="font-family:'VT323';font-size:1rem;opacity:.78;">${G.marketSupplyHidden ? "Supply is hidden. Market activity bonus: " + Math.round(marketActivityBonus() * 100) + "%" : `Costs 50% of your current cash (${fmt$(hideSupplyCost())}); gain 1% activity per 5,000 pennies opened — currently <b>${Math.round(hiddenSupplyActivityPreview() * 100)}%</b>.`}</div>
        `
            : ``
        }

        ${
          marketBetUnlocked
            ? `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(8rem,1fr));gap:0.5rem;">
            <button id="${ns}-market-up" style="background:#00c97d;color:#1a0f08;">BET UP</button>
            <button id="${ns}-market-down" style="background:#7a1010;color:#f4e4bc;">BET DOWN</button>
          </div>
          <div style="font-family:'VT323';font-size:1rem;opacity:.78;">${marketBetActive() ? `Current bet: <b>${G.marketDirectionBet.direction.toUpperCase()}</b>` : "Set a direction before the day ends. Correct calls pay 15% extra."}</div>
        `
            : ``
        }
      </div>`;
}

function wireMarketingActions(root, ns) {
  if (!root) return;
  const pr = root.querySelector(`#${ns}-press-release`);
  if (pr) pr.addEventListener("click", publishPressRelease);
  const ir = root.querySelector(`#${ns}-ir-firm`);
  if (ir) ir.addEventListener("click", hireIrFirm);
  const tr = root.querySelector(`#${ns}-trump`);
  if (tr) tr.addEventListener("click", buyTrumpLie);
  const ts = root.querySelector(`#${ns}-toggle-supply`);
  if (ts) ts.addEventListener("click", toggleMarketSupply);
  const mu = root.querySelector(`#${ns}-market-up`);
  if (mu) mu.addEventListener("click", () => setMarketDirectionBet("up"));
  const md = root.querySelector(`#${ns}-market-down`);
  if (md) md.addEventListener("click", () => setMarketDirectionBet("down"));
}

function marketChangeSummary(
  current = G.hype,
  baseline = G.marketWeekStartHype,
  week = G.week,
) {
  const start = Math.max(0.0001, Number(baseline) || 1);
  const pct = ((Number(current) || 0) / start - 1) * 100;
  return {
    pct,
    direction: pct < 0 ? "down" : "up",
    text: `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`,
    label: week === 1 ? "SINCE START" : "SINCE LAST WEEK",
  };
}

function marketPanelHtml(ns) {
  const best = G.collection.find((p) => p.value === G.bestFind);
  const hypeChartMax = Math.max(1.95, ...G.hypeHistory, G.hype);
  const season = currentSeason();
  const change = marketChangeSummary();
  return `
      <div class="pixel-border" style="background:#f4e4bc;color:#1a0f08;padding:0.875rem;">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.625rem;align-items:center;">
          <div style="font-family:'Press Start 2P';font-size:0.75rem;">COPPER SPECULATION MARKET</div>
          <div class="market-summary-chips">
            <div class="chip" style="background:#1a0f08;color:${G.hype > 1.2 ? "#00ff9d" : G.hype < 0.95 ? "#ff4444" : "#f4e4bc"};">HYPE: ${G.hype.toFixed(2)}x</div>
            <div class="chip market-change ${change.direction}">${change.text} <small>${change.label}</small></div>
          </div>
        </div>
        <div class="pixel-border" style="background:#fff;padding:0.625rem;margin-top:0.75rem;">
          <div style="font-family:'Press Start 2P';font-size:0.5625rem;">THIS WEEK: ${season.name}</div>
          <div style="font-family:'VT323';font-size:1.125rem;margin-top:0.25rem;">${season.desc}</div>
        </div>
        <div style="margin-top:0.75rem;height:7.5rem;background:#1a0f08;border:0.25rem solid #000;display:flex;align-items:flex-end;gap:0.125rem;padding:0.375rem;overflow:hidden;">
          ${G.hypeHistory.map((h) => `<div style="flex:1;background:${h > 1.25 ? "var(--accent)" : h > 1 ? "var(--mint)" : "#b87333"};height:${Math.min(100, (h / hypeChartMax) * 100)}%;min-height:0.25rem;border-top:0.125rem solid rgba(255,255,255,.25);"></div>`).join("")}
        </div>
        <div style="font-family:'VT323';font-size:1.125rem;margin-top:0.625rem;">Pennies still come from banks at face value, but copper hype decides what Raymond can flip them for. Hype drifts every 8 seconds toward ${HYPE_BASELINE.toFixed(2)}x, so a paid spike bleeds off slowly. There is no ceiling. Raymond says: <i>"${escapeHtml(currentQuote())}"</i></div>
        <div style="margin-top:0.75rem;">${marketingActionsHtml(ns)}</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(10rem,1fr));gap:0.5rem;margin-top:0.75rem;">
          <div class="pixel-border" style="background:#fff;padding:0.5rem;"><div style="font-family:'Press Start 2P';font-size:0.5rem;">MARKET DEMAND</div><div style="font-family:'VT323';font-size:1.25rem;">0.85x — 1.55x + key bonus</div></div>
          <div class="pixel-border" style="background:#fff;padding:0.5rem;"><div style="font-family:'Press Start 2P';font-size:0.5rem;">RAYMOND'S QUOTA</div><div style="font-family:'VT323';font-size:1.25rem;">${fmt$(weeklyRent())} due this week.</div></div>
          <div class="pixel-border" style="background:#fff;padding:0.5rem;"><div style="font-family:'Press Start 2P';font-size:0.5rem;">BEST FIND</div><div style="font-family:'VT323';font-size:1.25rem;">${fmt$(G.bestFind)} — ${best ? escapeHtml(best.year) : "—"}</div></div>
        </div>
      </div>`;
}

function renderMarket() {
  const scr = screensCtl.screens.market;
  if (!scr || !scr.container) return;
  scr.container.el.querySelector("#market-body").innerHTML =
    marketPanelHtml("market");
  wireMarketingActions(scr.container.el, "market");
  paintIcons(scr.container.el);
}
