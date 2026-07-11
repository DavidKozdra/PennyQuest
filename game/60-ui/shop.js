  // ---- SHOP screen ----
  const SHOP_TABS = [
    ["upgrades", "TOOLS"],
    ["supplies", "SUPPLIES"],
    ["gumball", "GUMBALL"],
    ["red", "RED CORNER"],
    ["comfort", "COMFORT"],
    ["market", "MARKET"],
  ];
  let shopTab = "upgrades";
  function goToSupplyUpgrade(key) {
    const targetKey = SUPPLY_UPGRADE_DEFS[key] ? key : "koontzCups";
    play("pop");
    treeCategory = "supplies";
    gsm.setState("run");
    requestAnimationFrame(() => {
      renderTree();
      const target = document.querySelector(`[data-run-supply-key="${targetKey}"]`);
      if (!target) return;
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.classList.remove("run-supply-focus");
      void target.offsetWidth;
      target.classList.add("run-supply-focus");
      const button = target.querySelector("button");
      if (button && !button.disabled) button.focus({ preventScroll: true });
    });
  }
  screensCtl.registerScreen("shop", {
    validStates: ["shop"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `<div class="table-bg" style="padding:1rem;min-height:70vh;"><div id="shop-body" style="max-width:61.25rem;margin:0 auto;"></div></div>`;
      return s;
    },
    show() { renderShop(); },
  });

  function gumballOutcomeTitle(outcome) {
    return ({ item: "CHARM DROP", bundle: "FREE PACK BUNDLE", dollar: "DOLLAR DROP", nothing: "EMPTY DROP" })[outcome] || "EMPTY DROP";
  }

  function gumballOutcomeVisual(outcome, compact = false) {
    if (outcome === "dollar") {
      return `<span class="mini-dollar gumball-dollar-visual ${compact ? "compact" : ""}" role="img" aria-label="Dollar">$1</span>`;
    }
    const iconKey = outcome === "bundle" ? "pack" : outcome === "item" ? "penny" : "sleep";
    return `<span class="gumball-icon-visual ${compact ? "compact" : ""}">${icon(iconKey, compact ? "" : "spr-lg")}</span>`;
  }

  function gumballOutcomeHint(outcome) {
    if (outcome === "dollar") return "Placed in the first open wallet slot.";
    if (outcome === "bundle") return `${GUMBALL_PACK_BUNDLE_SIZE} unlocked cash packs added to your counter.`;
    if (outcome === "item") return "Charm effects are active as soon as you own it.";
    return "The machine kept the mastery points.";
  }

  function renderShop() {
    const scr = screensCtl.screens.shop; if (!scr || !scr.container) return;
    const body = scr.container.el.querySelector("#shop-body");
    const upgradeRows = upgradeRegistry.entries().map(([key, def]) => {
      const lvl = G.upgrades[key];
      const cost = upgradeCost(lvl);
      return `
        <div class="pixel-border" style="background:#1a0f08;color:#f4e4bc;padding:0.625rem;display:flex;gap:0.625rem;align-items:center;">
          ${pixelIcon(def.icon, 2.25, "flex-shrink:0;")}
          <div style="flex:1;">
            <div style="font-family:'Press Start 2P';font-size:0.625rem;">${def.name} [lvl ${lvl}]</div>
            <div style="font-family:'VT323';font-size:1rem;opacity:.85;margin-top:0.25rem;">${def.desc}</div>
          </div>
          <button data-upg="${key}" ${G.cash < cost ? "disabled" : ""} style="min-width:6rem;background:var(--mint);color:#1a0f08;">${fmt$(cost)}</button>
        </div>`;
    }).join("");
    const printerCount = Math.max(0, G.printers || 0);
    const printerTune = Math.max(0, G.printerTune || 0);
    const printerLocked = G.week < 2;
    const nextPrinterCost = printerCost(printerCount);
    const nextTuneCost = printerTuneCost(printerTune);
    const buyDisabled = printerLocked || G.cash < nextPrinterCost;
    const tuneDisabled = printerLocked || printerCount <= 0 || G.cash < nextTuneCost;
    const perPrinter = printerPenniesPerPrinter(printerTune);
    const perPrinterNext = printerPenniesPerPrinter(printerTune + 1);
    const printerRow = `
      <div class="pixel-border" style="background:#1a0f08;color:#f4e4bc;padding:0.625rem;display:flex;gap:0.625rem;align-items:center;">
        <div style="line-height:1;min-width:2.25rem;text-align:center;">${icon("printer", "spr-lg")}</div>
        <div style="flex:1;">
          <div style="font-family:'Press Start 2P';font-size:0.625rem;">Penny Printers ×${printerCount}</div>
          <div style="font-family:'VT323';font-size:1rem;opacity:.85;margin-top:0.25rem;">${printerCount > 0 ? `${printerPenniesPerDay()} pennies/day` : "Buy your first printer."} · Raymond pays ${PRINTER_PENNY_VALUE}¢ each.</div>
        </div>
        <button id="shop-printer" ${buyDisabled ? "disabled" : ""} style="min-width:7rem;background:#8d5a2b;color:white;">${printerLocked ? "WEEK 2" : `BUY ${fmt$(nextPrinterCost)}`}</button>
      </div>
      <div class="pixel-border" style="background:#1a0f08;color:#f4e4bc;padding:0.625rem;display:flex;gap:0.625rem;align-items:center;">
        <div style="line-height:1;min-width:2.25rem;text-align:center;">${icon("pipe", "spr-lg")}</div>
        <div style="flex:1;">
          <div style="font-family:'Press Start 2P';font-size:0.625rem;">Printer Tuning [lvl ${printerTune}]</div>
          <div style="font-family:'VT323';font-size:1rem;opacity:.85;margin-top:0.25rem;">${perPrinter} pennies per printer per night. Next level: ${perPrinterNext}.${printerCount <= 0 ? " Buy a printer first." : ""}</div>
        </div>
        <button id="shop-printer-tune" ${tuneDisabled ? "disabled" : ""} style="min-width:7rem;background:#5a3a7a;color:white;">${printerLocked ? "WEEK 2" : `TUNE ${fmt$(nextTuneCost)}`}</button>
      </div>`;
    const beddingRows = BEDDING_UPGRADES.map((item) => {
      const owned = G.beddingLevel >= item.level;
      const locked = G.week < item.unlockWeek;
      const disabled = owned || locked || G.cash < item.cost;
      const label = owned ? "OWNED" : locked ? `WEEK ${item.unlockWeek}` : fmt$(item.cost);
      return `
        <div class="pixel-border" style="background:#1a0f08;color:#f4e4bc;padding:0.625rem;display:flex;gap:0.625rem;align-items:center;">
          <div style="line-height:1;min-width:2.25rem;text-align:center;">${icon(item.level === 1 ? "bed" : "house", "spr-lg")}</div>
          <div style="flex:1;">
            <div style="font-family:'Press Start 2P';font-size:0.625rem;">${item.name}</div>
            <div style="font-family:'VT323';font-size:1rem;opacity:.85;margin-top:0.25rem;">${item.desc}</div>
          </div>
          <button data-bedding="${item.level}" ${disabled ? "disabled" : ""} style="min-width:6rem;background:${owned ? "#555" : "var(--mint)"};color:#1a0f08;">${label}</button>
        </div>`;
    }).join("");
    const tabNav = SHOP_TABS.map(([key, label]) => `
      <button data-shop-tab="${key}" class="${shopTab === key ? "active" : ""}" style="width:100%;text-align:left;background:${shopTab === key ? "var(--accent)" : "#1a0f08"};color:#f4e4bc;">${label}</button>
    `).join("");
    const cupLimit = dailyCupLimit();
    const cupUsed = normalizeSupplyUses(G.supplyUses).cups;
    const cupCapped = cupUsed >= cupLimit;
    const halfCost = drinkCost(HALF_DRINK);
    const fullCost = drinkCost(FULL_DRINK);
    const halfEnergy = drinkEnergy(HALF_DRINK);
    const fullEnergy = drinkEnergy(FULL_DRINK);
    const glizzyUnlocked = supplyUpgradeLevel("grizlyGrill") > 0;
    const glizzyUsed = normalizeSupplyUses(G.supplyUses).glizzies;
    const glizzyLimit = dailyGlizzyLimit();
    const glizzyButton = glizzyUnlocked
      ? `<button id="shop-glizzy" ${G.cash < glizzyCost() || glizzyUsed >= glizzyLimit ? "disabled" : ""} style="background:#ffb347;color:#1a0f08;">GRIZLY GLIZZY — ${fmt$(glizzyCost())} · +${glizzyEnergy()}${icon("energy")} today · ${glizzyLimit - glizzyUsed}/${glizzyLimit} left</button>`
      : `<button data-go-run-supplies="grizlyGrill" class="shop-unlock-pulse">${icon("drink")} Unlock Grizly Glizzes Grill</button>`;
    const shopSupplyRows = Object.keys(SUPPLY_UPGRADE_DEFS).map((key) => {
      const def = SUPPLY_UPGRADE_DEFS[key];
      const level = supplyUpgradeLevel(key);
      const owned = def.max && level >= def.max;
      const unlocked = supplyUpgradeUnlocked(key);
      const cost = supplyUpgradeCost(key);
      const lockedText = `Requires ${treeRequirementText(def, SUPPLY_UPGRADE_DEFS, "this branch")}`;
      const action = !unlocked
        ? `<button data-go-run-supplies="${key}" class="shop-unlock-pulse">UNLOCK</button>`
        : `<button data-shop-supply-upgrade="${key}" ${owned || G.cash < cost ? "disabled" : ""}>${owned ? "OWNED" : fmt$(cost)}</button>`;
      return `<article class="shop-supply-card ${unlocked ? "" : "locked"}"><span>${escapeHtml(def.tag)}</span><div><b>${escapeHtml(def.name)}${level ? ` [${level}]` : ""}</b><p>${escapeHtml(unlocked ? def.desc : lockedText)}</p></div>${action}</article>`;
    }).join("");
    const suppliesPanel = `
      <div style="display:grid;gap:0.5rem;">
        <div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">${icon("pack")} Bank rolls live on the <b>COUNTER</b> now — flip through them at Raymond's table.</div>
        <div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">${icon("drink")} Cups today: <b>${cupUsed}/${cupLimit}</b>${supplyUpgradeLevel("koontzCups") || supplyUpgradeLevel("chenCup") ? ` · drink energy ×${cupEnergyMult().toFixed(2)}` : ` · start with <button data-go-run-supplies="koontzCups" class="shop-inline-unlock">KOONTZ CUPS</button>`}</div>
        <button id="shop-half-drink" ${G.cash < halfCost || G.energy >= currentEnergyMax() || cupCapped ? "disabled" : ""} style="background:var(--mint);color:#1a0f08;">HALF AN ENERGY DRINK — ${fmt$(halfCost)} · +${halfEnergy}${icon("energy")} today</button>
        ${fullDrinkAvailable()
          ? `<button id="shop-full-drink" ${G.cash < fullCost || G.energy >= currentEnergyMax() || cupCapped ? "disabled" : ""} style="background:#00c97d;color:#1a0f08;">FULL ENERGY DRINK — ${fmt$(fullCost)} · +${fullEnergy}${icon("energy")}</button>`
          : `<div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">${icon("drink")} Full energy drink unlocks <b>Day 3</b></div>`}
        ${cupCapped ? `<button data-go-run-supplies="refillBottoms" class="shop-unlock-pulse">Daily cup cap hit — unlock refill upgrades</button>` : ``}
        ${glizzyButton}
        <div class="shop-supply-grid">${shopSupplyRows}</div>
      </div>`;
    const redPackCurrency = packCurrency("red");
    const redPackBuyCost = packCost("red");
    const redPackBuyLabel = redPackCurrency === "red" ? `${icon("redpenny2")} ${redPackBuyCost}` : fmt$(redPackBuyCost);
    const redPackDisabled = packBuyingLocked() || !redPackAvailable() || (redPackCurrency === "red" ? G.redPennies < redPackBuyCost : G.cash < redPackBuyCost);
    const redPanel = `
      <div style="display:grid;gap:0.5rem;">
        <button id="shop-red-pack" ${redPackDisabled ? "disabled" : ""} style="background:#7a1010;color:white;">${packBuyingLocked() ? "PACK BUYING LOCKED — NEVER WORK AGAIN" : `RED PACK — ${redPackBuyLabel} · ${redPackLimitLabel()}${redPackAvailable() ? "" : ` · ${redPackCooldownLabel()}`}`}</button>
        ${G.redPackDaily
          ? `<div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">${icon("redpenny2")} Daily Red Pack access owned.</div>`
          : `<button id="shop-red-daily-cash" ${G.cash < RED_PACK_DAILY_CASH_COST ? "disabled" : ""} style="background:#f4e4bc;color:#1a0f08;">DAILY RED PACK ACCESS — ${fmt$(RED_PACK_DAILY_CASH_COST)}</button>
             <button id="shop-red-daily-red" ${G.redPennies < RED_PACK_DAILY_RED_COST ? "disabled" : ""} style="background:#7a1010;color:white;">DAILY RED PACK ACCESS — ${icon("redpenny2")} ${RED_PACK_DAILY_RED_COST}</button>`}
        <button id="shop-red-recharge" ${G.redPennies < RED_RECHARGE_COST || G.energy >= currentEnergyMax() ? "disabled" : ""} style="background:#cc3322;color:white;">FULL RECHARGE — ${icon("redpenny2")} ${RED_RECHARGE_COST} · energy back to ${currentEnergyMax()}${icon("energy")}</button>
        ${G.debt > 0 ? `<button id="shop-pay-debt" ${G.cash <= 0 ? "disabled" : ""} style="background:#f4e4bc;color:#1a0f08;">PAY ${fmt$(Math.min(G.cash, G.debt))} DEBT WITH CASH</button>` : ``}
        ${G.debt > 0 ? `<button id="shop-red-bailout" ${G.redPennies < bailOutCost() ? "disabled" : ""} style="background:#1a0f08;color:#ff6b6b;">CLEAR ${fmt$(G.debt)} DEBT — ${icon("redpenny2")} ${bailOutCost()} · Raymond forgives half</button>` : ``}
      </div>`;
    const comfortPanel = `
      <div style="display:grid;gap:0.625rem;">
        <div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">${icon("energy")} Max energy: <b>${currentEnergyMax()}${icon("energy")}</b></div>
        ${beddingRows}
      </div>`;
    const gumball = gumballOdds();
    const gumballHistory = normalizeGumballHistory(G.gumballHistory);
    const gumballLastResult = normalizeGumballHistory([G.gumballLastResult])[0];
    const gumballPanel = `
      <section class="gumball-panel">
        <div class="gumball-machine pixel-border" aria-label="Raymond's mastery point gumball machine">
          <div class="gumball-globe"><i></i><i></i><i></i><i></i><i></i><i></i><span>MP</span></div>
          <div class="gumball-base"><b>RAYMOND'S</b><span>ITEM MACHINE</span><div class="gumball-knob">↻</div><small>5 MP</small></div>
        </div>
        <div class="gumball-copy">
          <div class="gumball-head"><div><span>SHOP ROLL</span><h2>GUMBALL MACHINE</h2></div><strong>${G.packMasteryPoints} MP</strong></div>
          <p>Spend 5 mastery points for one roll. Dollars auto-fill the first open wallet slot; free bundles contain ${GUMBALL_PACK_BUNDLE_SIZE} unlocked cash packs.</p>
          <div class="gumball-odds">
            <div><b>${Math.round(gumball.item * 100)}%</b><span>CHARM ITEM</span></div>
            <div><b>${Math.round(gumball.bundle * 100)}%</b><span>FREE PACK BUNDLE</span></div>
            <div><b>${Math.round(gumball.dollar * 100)}%</b><span>DOLLAR</span></div>
            <div><b>${Math.round(gumball.nothing * 100)}%</b><span>NOTHING</span></div>
          </div>
          <button id="shop-gumball-roll" ${G.packMasteryPoints < GUMBALL_COST_MP ? "disabled" : ""}>ROLL THE MACHINE · ${GUMBALL_COST_MP} MP</button>
          ${gumballLastResult ? `<article class="gumball-result ${gumballLastResult.outcome}" aria-live="polite">
            <div class="gumball-result-visual">${gumballOutcomeVisual(gumballLastResult.outcome)}</div>
            <div><span>LAST DROP · ${gumballOutcomeTitle(gumballLastResult.outcome)}</span><b>${escapeHtml(gumballLastResult.label)}</b><small>${gumballOutcomeHint(gumballLastResult.outcome)}</small></div>
          </article>` : ""}
        </div>
        <div class="gumball-ledger pixel-border"><span>RECENT DROPS · ${G.gumballRolls} TOTAL</span>${gumballHistory.map((entry) => `<div class="gumball-ledger-row ${entry.outcome}">${gumballOutcomeVisual(entry.outcome, true)}<div><b>${gumballOutcomeTitle(entry.outcome)}</b><span>${escapeHtml(entry.label)}</span></div><small>W${entry.week}D${entry.day}</small></div>`).join("") || `<p>No rolls yet.</p>`}</div>
      </section>`;
    const marketPanel = marketPanelHtml("shop");
    const panelByTab = {
      supplies: suppliesPanel,
      gumball: gumballPanel,
      red: redPanel,
      upgrades: `<div style="display:grid;gap:0.625rem;">${printerRow}${upgradeRows}</div>`,
      comfort: comfortPanel,
      market: marketPanel,
    };
    const activeLabel = (SHOP_TABS.find(([key]) => key === shopTab) || SHOP_TABS[0])[1];
    body.innerHTML = `
      <div style="display:grid;grid-template-columns:minmax(8.75rem,12rem) minmax(0,1fr);gap:0.875rem;align-items:start;">
        <div class="paper-bg pixel-border" style="padding:0.75rem;">
          <div style="text-align:center;">${pixelIcon("raymond", 3.5)}</div>
          <div style="font-family:'Press Start 2P';font-size:0.625rem;text-align:center;color:#1a0f08;margin-bottom:0.625rem;">RAYMOND'S DEALS</div>
          <div style="display:grid;gap:0.375rem;">${tabNav}</div>
        </div>
        <div class="paper-bg pixel-border" style="padding:0.875rem;min-width:0;">
          <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;flex-wrap:wrap;">
            <div style="font-family:'Press Start 2P';font-size:0.75rem;color:#1a0f08;">${activeLabel}</div>
            <div style="font-family:'VT323';font-size:1.125rem;color:#5a2a0f;font-style:italic;">"${G.quote}"</div>
          </div>
          <div style="margin-top:0.875rem;">${panelByTab[shopTab] || panelByTab.supplies}</div>
        </div>
      </div>`;
    body.querySelectorAll("[data-shop-tab]").forEach((b) => b.addEventListener("click", () => { shopTab = b.dataset.shopTab; play("pop"); renderShop(); }));
    const hd = body.querySelector("#shop-half-drink"); if (hd) hd.addEventListener("click", () => buyDrink(false));
    const fd = body.querySelector("#shop-full-drink"); if (fd) fd.addEventListener("click", () => buyDrink(true));
    const gz = body.querySelector("#shop-glizzy"); if (gz) gz.addEventListener("click", buyGlizzy);
    const gb = body.querySelector("#shop-gumball-roll"); if (gb) gb.addEventListener("click", () => rollGumball());
    body.querySelectorAll("[data-go-run-supplies]").forEach((b) => b.addEventListener("click", () => goToSupplyUpgrade(b.dataset.goRunSupplies)));
    body.querySelectorAll("[data-shop-supply-upgrade]").forEach((b) => b.addEventListener("click", () => buySupplyUpgrade(b.dataset.shopSupplyUpgrade)));
    const pr = body.querySelector("#shop-printer"); if (pr) pr.addEventListener("click", buyPrinter);
    const pt = body.querySelector("#shop-printer-tune"); if (pt) pt.addEventListener("click", buyPrinterTune);
    const rp = body.querySelector("#shop-red-pack"); if (rp) rp.addEventListener("click", () => { buyPack("red"); renderShop(); });
    const rdc = body.querySelector("#shop-red-daily-cash"); if (rdc) rdc.addEventListener("click", () => buyRedPackDailyAccess("cash"));
    const rdr = body.querySelector("#shop-red-daily-red"); if (rdr) rdr.addEventListener("click", () => buyRedPackDailyAccess("red"));
    const rr = body.querySelector("#shop-red-recharge"); if (rr) rr.addEventListener("click", buyRecharge);
    wireMarketingActions(body, "shop");
    const pd = body.querySelector("#shop-pay-debt"); if (pd) pd.addEventListener("click", payDebtWithCash);
    const bo = body.querySelector("#shop-red-bailout"); if (bo) bo.addEventListener("click", bailOut);
    body.querySelectorAll("[data-bedding]").forEach((b) => b.addEventListener("click", () => buyBedding(Number(b.dataset.bedding))));
    body.querySelectorAll("[data-upg]").forEach((b) => b.addEventListener("click", () => buyUpgrade(b.dataset.upg)));
    paintIcons(body);
  }
