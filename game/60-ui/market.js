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

// ---- Copper speculation chart ----
// The panel is re-rendered wholesale every 8s by the market tick, which wipes
// every listener and any hover the player was mid-way through. Chart view state
// therefore lives out here, keyed by namespace, and is re-applied after each
// render. It is deliberately NOT on G: it is view state, not game state, and
// has no business in the save payload.
const HYPE_RANGES = [
  ["3m", "3M", 3 * 60 * 1000],
  ["8m", "8M", 8 * 60 * 1000],
  ["all", "ALL", Infinity],
];
// A gap wider than this means the tick stopped — a backgrounded tab or a
// reload. Drawing straight through it would invent a price move that never
// happened, so the line breaks instead.
const HYPE_GAP_MS = HYPE_TICK_MS * 3;
const HYPE_VIEW_W = 320;
const HYPE_VIEW_H = 120;
const HYPE_CAUSE_LABELS = {
  press: "PRESS RELEASE",
  ir: "IR FIRM",
  trump: "TRUMP LIE",
  reward: "BUYER PAYOUT",
};
const HYPE_CAUSE_COLORS = {
  press: "#00c97d",
  ir: "#9b7fd4",
  trump: "#ff4444",
  reward: "var(--mint)",
};
const hypeView = {};
function hypeViewState(ns) {
  if (!hypeView[ns]) hypeView[ns] = { range: "3m", hoverT: null, drawn: false };
  return hypeView[ns];
}

// Pure geometry: samples in, plot coordinates out. Kept free of DOM so the
// scaling, gap-splitting, and axis maths are all directly testable.
function hypeChartGeometry(samples, rangeKey, now = Date.now()) {
  const span = (HYPE_RANGES.find((r) => r[0] === rangeKey) ||
    HYPE_RANGES[0])[2];
  const clean = (Array.isArray(samples) ? samples : []).filter(
    (s) => s && Number.isFinite(s.t) && Number.isFinite(s.v),
  );
  const windowed =
    span === Infinity ? clean : clean.filter((s) => now - s.t <= span);
  // One point cannot describe a line, and an empty window would collapse the
  // time domain to zero width. Fall back to the whole series.
  const pts = windowed.length >= 2 ? windowed : clean;
  if (!pts.length) {
    return {
      points: [],
      segments: [],
      markers: [],
      gridlines: [],
      timeLabels: [],
      empty: true,
    };
  }
  const t0 = pts.length > 1 ? pts[0].t : pts[0].t - HYPE_TICK_MS;
  const t1 = Math.max(now, pts[pts.length - 1].t);
  const tSpan = Math.max(1, t1 - t0);

  // Keep the historical 1.95 floor so a calm market still reads as calm rather
  // than being stretched to fill the plot, then pad so the line never touches
  // the frame.
  const values = pts.map((s) => s.v);
  const rawMin = Math.min(0.75, ...values);
  const rawMax = Math.max(1.95, ...values, HYPE_BASELINE);
  const pad = (rawMax - rawMin) * 0.08;
  const vMin = Math.max(0, rawMin - pad);
  const vMax = rawMax + pad;
  const vSpan = Math.max(0.0001, vMax - vMin);

  const x = (t) => ((t - t0) / tSpan) * HYPE_VIEW_W;
  const y = (v) => HYPE_VIEW_H - ((v - vMin) / vSpan) * HYPE_VIEW_H;

  const points = pts.map((s) => ({
    t: s.t,
    v: s.v,
    cause: s.cause || null,
    x: x(s.t),
    y: y(s.v),
  }));

  // Break the polyline wherever the market went quiet.
  const segments = [];
  let run = [points[0]];
  for (let i = 1; i < points.length; i++) {
    if (points[i].t - points[i - 1].t > HYPE_GAP_MS) {
      segments.push(run);
      run = [];
    }
    run.push(points[i]);
  }
  if (run.length) segments.push(run);

  const gridlines = hypeGridValues(vMin, vMax).map((v) => ({
    v,
    y: y(v),
    baseline: Math.abs(v - HYPE_BASELINE) < 0.0001,
  }));

  const timeLabels = [];
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const t = t0 + (tSpan * i) / steps;
    timeLabels.push({
      t,
      x: x(t),
      label: hypeAgoLabel(now - t, true),
    });
  }

  return {
    points,
    segments,
    markers: points.filter((p) => p.cause),
    gridlines,
    timeLabels,
    domain: { t0, t1, vMin, vMax },
    empty: false,
    baselineY: y(HYPE_BASELINE),
  };
}

// Round gridline values so labels read 1.20x / 1.80x rather than 1.3719x.
function hypeGridValues(vMin, vMax) {
  const raw = (vMax - vMin) / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || raw;
  const out = [];
  for (let v = Math.ceil(vMin / step) * step; v <= vMax; v += step) {
    out.push(Number(v.toFixed(4)));
  }
  // The mean-reversion target is the single most useful reference on the
  // chart, so it always gets a line even when the rounding skips past it.
  if (HYPE_BASELINE > vMin && HYPE_BASELINE < vMax) {
    if (!out.some((v) => Math.abs(v - HYPE_BASELINE) < step * 0.35))
      out.push(HYPE_BASELINE);
    else
      for (let i = 0; i < out.length; i++)
        if (Math.abs(out[i] - HYPE_BASELINE) < step * 0.35)
          out[i] = HYPE_BASELINE;
  }
  return out.sort((a, b) => a - b);
}

function hypeAgoLabel(ms, terse = false) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 5) return "now";
  if (s < 60) return terse ? `-${s}s` : `${s}s ago`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (terse) return `-${m}m`;
  return rem ? `${m}m ${rem}s ago` : `${m}m ago`;
}

function hypeLineColor(v) {
  return v > 1.25 ? "var(--accent)" : v > 1 ? "var(--mint)" : "#b87333";
}

function hypeChartHtml(ns) {
  const view = hypeViewState(ns);
  const geo = hypeChartGeometry(G.hypeSamples, view.range);
  const rangeBtns = HYPE_RANGES.map(
    ([key, label]) =>
      `<button type="button" class="hype-range-btn${view.range === key ? " on" : ""}" data-hype-range="${key}" aria-pressed="${view.range === key}">${label}</button>`,
  ).join("");

  if (geo.empty) {
    return `<div class="hype-chart" data-hype-chart="${ns}">
          <div class="hype-chart-head"><div class="hype-chart-title">COPPER PRICE</div><div class="hype-range">${rangeBtns}</div></div>
          <div class="hype-chart-empty">WAITING FOR THE FIRST TICK…</div>
        </div>`;
  }

  const last = geo.points[geo.points.length - 1];
  const first = geo.points[0];
  const color = hypeLineColor(last.v);
  const dir = last.v >= first.v ? "up" : "down";
  const pct = ((last.v / Math.max(0.0001, first.v) - 1) * 100).toFixed(1);
  const rangeLabel = (HYPE_RANGES.find((r) => r[0] === view.range) ||
    HYPE_RANGES[0])[1];
  const gradId = `hype-fill-${ns}`;

  const lines = geo.segments
    .filter((seg) => seg.length > 1)
    .map(
      (seg) =>
        `<polyline class="hype-line" points="${seg.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ")}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" />`,
    )
    .join("");

  // Area fill follows each segment independently so a quiet gap leaves a real
  // hole rather than a filled block under nothing.
  const areas = geo.segments
    .filter((seg) => seg.length > 1)
    .map(
      (seg) =>
        `<path class="hype-area" d="M${seg[0].x.toFixed(2)},${HYPE_VIEW_H} ${seg.map((p) => `L${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ")} L${seg[seg.length - 1].x.toFixed(2)},${HYPE_VIEW_H} Z" fill="url(#${gradId})" />`,
    )
    .join("");

  const grid = geo.gridlines
    .map(
      (g) =>
        `<line class="hype-grid${g.baseline ? " baseline" : ""}" x1="0" y1="${g.y.toFixed(2)}" x2="${HYPE_VIEW_W}" y2="${g.y.toFixed(2)}" vector-effect="non-scaling-stroke" />`,
    )
    .join("");

  // Only the dashed drop-line belongs in the stretched space; the diamond
  // itself is drawn in the square overlay below so it stays a diamond.
  const markerRules = geo.markers
    .map(
      (m) =>
        `<line class="hype-marker-rule" data-cause="${m.cause}" x1="${m.x.toFixed(2)}" y1="${m.y.toFixed(2)}" x2="${m.x.toFixed(2)}" y2="${HYPE_VIEW_H}" stroke="${HYPE_CAUSE_COLORS[m.cause]}" stroke-width="1" stroke-dasharray="2 2" vector-effect="non-scaling-stroke" opacity="0.55" />`,
    )
    .join("");

  const valueLabels = geo.gridlines
    .map(
      (g) =>
        `<span class="hype-axis-v${g.baseline ? " baseline" : ""}" style="top:${((g.y / HYPE_VIEW_H) * 100).toFixed(2)}%;">${g.v.toFixed(2)}x</span>`,
    )
    .join("");

  const timeLabels = geo.timeLabels
    .map(
      (l) =>
        `<span class="hype-axis-t" style="left:${((l.x / HYPE_VIEW_W) * 100).toFixed(2)}%;">${escapeHtml(l.label)}</span>`,
    )
    .join("");

  const causesShown = [...new Set(geo.markers.map((m) => m.cause))];
  const legend = causesShown.length
    ? `<div class="hype-legend">${causesShown
        .map(
          (c) =>
            `<span><i style="background:${HYPE_CAUSE_COLORS[c]};"></i>${escapeHtml(HYPE_CAUSE_LABELS[c])}</span>`,
        )
        .join("")}</div>`
    : "";

  // Announce a summary rather than the raw series: a screen reader gets the
  // value, the direction, and the window in one read. No aria-live — the panel
  // re-renders every 8s and would natter endlessly.
  const summary = `Copper hype ${last.v.toFixed(2)}x, ${dir} ${Math.abs(pct)}% over the last ${rangeLabel}.`;

  return `<div class="hype-chart" data-hype-chart="${ns}">
          <div class="hype-chart-head">
            <div class="hype-chart-title">COPPER PRICE <b class="${dir}">${pct >= 0 ? "+" : ""}${pct}%</b></div>
            <div class="hype-range">${rangeBtns}</div>
          </div>
          <div class="hype-chart-body">
            <div class="hype-axis-values">${valueLabels}</div>
            <div class="hype-plot" data-hype-plot role="img" aria-label="${escapeHtml(summary)}">
              <svg viewBox="0 0 ${HYPE_VIEW_W} ${HYPE_VIEW_H}" preserveAspectRatio="none" focusable="false" aria-hidden="true">
                <defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${color}" stop-opacity="0.42" /><stop offset="100%" stop-color="${color}" stop-opacity="0.02" /></linearGradient></defs>
                ${grid}${areas}${lines}${markerRules}
                <g class="hype-cursor" hidden><line y1="0" y2="${HYPE_VIEW_H}" stroke="#f4e4bc" stroke-width="1" stroke-dasharray="3 2" vector-effect="non-scaling-stroke" /></g>
              </svg>
              <!-- Round marks live in their own square-scaled overlay: the plot
                   above stretches to fill the panel, which would squash a
                   circle into an ellipse and a diamond into a lozenge. -->
              <div class="hype-marks">
                ${geo.markers
                  .map(
                    (m) =>
                      `<i class="hype-marker" data-cause="${m.cause}" style="left:${((m.x / HYPE_VIEW_W) * 100).toFixed(3)}%;top:${((m.y / HYPE_VIEW_H) * 100).toFixed(3)}%;background:${HYPE_CAUSE_COLORS[m.cause]};" title="${escapeHtml(HYPE_CAUSE_LABELS[m.cause])} — ${m.v.toFixed(2)}x, ${escapeHtml(hypeAgoLabel(Date.now() - m.t))}"></i>`,
                  )
                  .join("")}
                <i class="hype-cursor-dot" hidden></i>
                <i class="hype-last" style="left:${((last.x / HYPE_VIEW_W) * 100).toFixed(3)}%;top:${((last.y / HYPE_VIEW_H) * 100).toFixed(3)}%;background:${color};"></i>
              </div>
              <div class="hype-tooltip" hidden></div>
            </div>
          </div>
          <div class="hype-axis-times">${timeLabels}</div>
          ${legend}
        </div>`;
}

// Pointer scrubbing. Re-attached on every render like every other listener in
// this codebase, and the hovered timestamp is restored from view state so an
// 8s tick mid-hover doesn't yank the tooltip out from under the pointer.
function wireHypeChart(root, ns) {
  const chart = root.querySelector(`[data-hype-chart="${ns}"]`);
  if (!chart) return;
  const view = hypeViewState(ns);

  chart.querySelectorAll("[data-hype-range]").forEach((btn) =>
    btn.addEventListener("click", () => {
      view.range = btn.dataset.hypeRange;
      view.hoverT = null;
      view.drawn = false;
      rerenderMarketPanels();
    }),
  );

  const plot = chart.querySelector("[data-hype-plot]");
  if (!plot) return;
  const geo = hypeChartGeometry(G.hypeSamples, view.range);
  if (geo.empty) return;

  const move = (clientX) => {
    const r = plot.getBoundingClientRect();
    if (!r.width) return;
    const ratio = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    const targetX = ratio * HYPE_VIEW_W;
    let best = geo.points[0];
    for (const p of geo.points)
      if (Math.abs(p.x - targetX) < Math.abs(best.x - targetX)) best = p;
    view.hoverT = best.t;
    paintHypeCursor(chart, geo, best);
  };

  plot.addEventListener("pointermove", (e) => move(e.clientX));
  plot.addEventListener("pointerdown", (e) => move(e.clientX));
  plot.addEventListener("pointerleave", () => {
    view.hoverT = null;
    paintHypeCursor(chart, geo, null);
  });

  if (view.hoverT != null) {
    const held = geo.points.reduce(
      (a, p) =>
        Math.abs(p.t - view.hoverT) < Math.abs(a.t - view.hoverT) ? p : a,
      geo.points[0],
    );
    paintHypeCursor(chart, geo, held);
  }
  if (!view.drawn) {
    view.drawn = true;
    if (!G.settings.reduceMotion) chart.classList.add("hype-draw");
  }
}

function paintHypeCursor(chart, geo, point) {
  const cursor = chart.querySelector(".hype-cursor");
  const dot = chart.querySelector(".hype-cursor-dot");
  const tip = chart.querySelector(".hype-tooltip");
  if (!cursor || !tip) return;
  if (!point) {
    cursor.setAttribute("hidden", "");
    if (dot) dot.setAttribute("hidden", "");
    tip.setAttribute("hidden", "");
    return;
  }
  cursor.removeAttribute("hidden");
  const line = cursor.querySelector("line");
  line.setAttribute("x1", point.x.toFixed(2));
  line.setAttribute("x2", point.x.toFixed(2));
  if (dot) {
    dot.removeAttribute("hidden");
    dot.style.left = `${((point.x / HYPE_VIEW_W) * 100).toFixed(3)}%`;
    dot.style.top = `${((point.y / HYPE_VIEW_H) * 100).toFixed(3)}%`;
  }

  tip.removeAttribute("hidden");
  tip.innerHTML = `<b>${point.v.toFixed(2)}x</b><span>${escapeHtml(hypeAgoLabel(Date.now() - point.t))}</span>${point.cause ? `<i style="color:${HYPE_CAUSE_COLORS[point.cause]};">${escapeHtml(HYPE_CAUSE_LABELS[point.cause])}</i>` : ""}`;
  // Keep the tooltip inside the plot: flip it to the left of the cursor once
  // the reading would otherwise run off the right edge.
  const ratio = point.x / HYPE_VIEW_W;
  tip.style.left = `${(ratio * 100).toFixed(2)}%`;
  tip.classList.toggle("flip", ratio > 0.62);
}

// The market panel is mounted on two screens at once. Whichever is live needs
// to redraw when chart view state changes, and only renderShop/renderMarket
// know how to rebuild their own host.
function rerenderMarketPanels() {
  if (gsm.is("market")) renderMarket();
  else if (gsm.is("shop")) renderShop();
}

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
  wireHypeChart(root, ns);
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
        ${hypeChartHtml(ns)}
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
