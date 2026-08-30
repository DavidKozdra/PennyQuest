// ---- SHOP screen ----
// Second element is the i18n key stem; the contract test still pins the ids.
const SHOP_TABS = [
  ["upgrades", "TOOLS"],
  ["supplies", "SUPPLIES"],
  ["gumball", "GUMBALL"],
  ["red", "RED CORNER"],
  ["comfort", "COMFORT"],
  ["market", "MARKET"],
];
const shopTabLabel = (key) => t(`shop.tab.${key}`);
let shopTab = "upgrades";
let gumballRollPending = false;
function goToSupplyUpgrade(key) {
  const targetKey = SUPPLY_UPGRADE_DEFS[key] ? key : "koontzCups";
  play("pop");
  treeCategory = "supplies";
  gsm.setState("run");
  requestAnimationFrame(() => {
    renderTree();
    const target = document.querySelector(
      `[data-run-supply-key="${targetKey}"]`,
    );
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
  show() {
    renderShop();
  },
});

function gumballOutcomeTitle(outcome) {
  const key = ["item", "bundle", "dollar", "nothing"].includes(outcome)
    ? outcome
    : "nothing";
  return t(`gumball.title.${key}`);
}

function gumballOutcomeVisual(result, compact = false) {
  const outcome =
    typeof result === "string" ? result : result && result.outcome;
  if (outcome === "dollar") {
    return `<span class="mini-dollar gumball-dollar-visual ${compact ? "compact" : ""}" role="img" aria-label="Dollar">$1</span>`;
  }
  const iconKey =
    outcome === "item" &&
    result &&
    result.itemKind === "charm" &&
    CHARM_DEFS[result.itemType]
      ? CHARM_DEFS[result.itemType].icon
      : outcome === "bundle"
        ? "pack"
        : outcome === "item"
          ? "penny"
          : "sleep";
  return `<span class="gumball-icon-visual ${compact ? "compact" : ""}">${icon(iconKey, compact ? "" : "spr-lg")}</span>`;
}

function gumballOutcomeHint(outcome) {
  if (outcome === "dollar") return t("gumball.hint.dollar");
  if (outcome === "bundle")
    return t("gumball.hint.bundle", { n: GUMBALL_PACK_BUNDLE_SIZE });
  if (outcome === "item") return t("gumball.hint.item");
  return t("gumball.hint.nothing");
}
function gumballResultEffect(result) {
  if (result && result.itemKind === "charm" && CHARM_DEFS[result.itemType])
    return charmDesc(result.itemType);
  if (result && result.itemKind === "dollar" && DOLLAR_DEFS[result.itemType])
    return dollarDesc(result.itemType);
  return gumballOutcomeHint(result && result.outcome);
}

function renderShop() {
  const scr = screensCtl.screens.shop;
  if (!scr || !scr.container) return;
  const body = scr.container.el.querySelector("#shop-body");
  const upgradeRows = upgradeRegistry
    .entries()
    .map(([key, def]) => {
      const lvl = G.upgrades[key];
      const cost = upgradeCost(lvl);
      return `
        <div class="pixel-border" style="background:#1a0f08;color:#f4e4bc;padding:0.625rem;display:flex;gap:0.625rem;align-items:center;">
          ${pixelIcon(def.icon, 2.25, "flex-shrink:0;")}
          <div style="flex:1;">
            <div style="font-family:'Press Start 2P';font-size:0.625rem;">${escapeHtml(t(`tool.${key}.name`))} [${escapeHtml(t("shop.lvl"))} ${lvl}]</div>
            <div style="font-family:'VT323';font-size:1rem;opacity:.85;margin-top:0.25rem;">${escapeHtml(t(`tool.${key}.desc`))}</div>
          </div>
          <button data-upg="${key}" ${G.cash < cost ? "disabled" : ""} style="min-width:6rem;background:var(--mint);color:#1a0f08;">${fmt$(cost)}</button>
        </div>`;
    })
    .join("");
  const printerCount = Math.max(0, G.printers || 0);
  const printerTune = Math.max(0, G.printerTune || 0);
  const printerLocked = G.week < 2;
  const nextPrinterCost = printerCost(printerCount);
  const nextTuneCost = printerTuneCost(printerTune);
  const buyDisabled = printerLocked || G.cash < nextPrinterCost;
  const tuneDisabled =
    printerLocked || printerCount <= 0 || G.cash < nextTuneCost;
  const perPrinter = printerPenniesPerPrinter(printerTune);
  const perPrinterNext = printerPenniesPerPrinter(printerTune + 1);
  const printerRow = `
      <div class="pixel-border" style="background:#1a0f08;color:#f4e4bc;padding:0.625rem;display:flex;gap:0.625rem;align-items:center;">
        <div style="line-height:1;min-width:2.25rem;text-align:center;">${icon("printer", "spr-lg")}</div>
        <div style="flex:1;">
          <div style="font-family:'Press Start 2P';font-size:0.625rem;">${escapeHtml(t("shop.pennyPrinters", { n: printerCount }))}</div>
          <div style="font-family:'VT323';font-size:1rem;opacity:.85;margin-top:0.25rem;">${escapeHtml(printerCount > 0 ? t("shop.penniesPerDay", { n: printerPenniesPerDay() }) : t("shop.buyFirstPrinter"))} · ${escapeHtml(t("shop.raymondPaysEach", { cents: PRINTER_PENNY_VALUE }))}</div>
        </div>
        <button id="shop-printer" ${buyDisabled ? "disabled" : ""} style="min-width:7rem;background:#8d5a2b;color:white;">${escapeHtml(printerLocked ? t("shop.week2") : t("shop.buyFor", { price: fmt$(nextPrinterCost) }))}</button>
      </div>
      <div class="pixel-border" style="background:#1a0f08;color:#f4e4bc;padding:0.625rem;display:flex;gap:0.625rem;align-items:center;">
        <div style="line-height:1;min-width:2.25rem;text-align:center;">${icon("pipe", "spr-lg")}</div>
        <div style="flex:1;">
          <div style="font-family:'Press Start 2P';font-size:0.625rem;">${escapeHtml(t("shop.printerTuning"))} [${escapeHtml(t("shop.lvl"))} ${printerTune}]</div>
          <div style="font-family:'VT323';font-size:1rem;opacity:.85;margin-top:0.25rem;">${escapeHtml(t("shop.tuningDesc", { per: perPrinter, next: perPrinterNext }))}${printerCount <= 0 ? escapeHtml(" " + t("shop.buyPrinterFirst")) : ""}</div>
        </div>
        <button id="shop-printer-tune" ${tuneDisabled ? "disabled" : ""} style="min-width:7rem;background:#5a3a7a;color:white;">${escapeHtml(printerLocked ? t("shop.week2") : t("shop.tuneFor", { price: fmt$(nextTuneCost) }))}</button>
      </div>`;
  const beddingRows = BEDDING_UPGRADES.map((item) => {
    const owned = G.beddingLevel >= item.level;
    const locked = G.week < item.unlockWeek;
    const disabled = owned || locked || G.cash < item.cost;
    const label = owned
      ? t("shop.owned")
      : locked
        ? t("shop.week", { n: item.unlockWeek })
        : fmt$(item.cost);
    return `
        <div class="pixel-border" style="background:#1a0f08;color:#f4e4bc;padding:0.625rem;display:flex;gap:0.625rem;align-items:center;">
          <div style="line-height:1;min-width:2.25rem;text-align:center;">${icon(item.level === 1 ? "bed" : "house", "spr-lg")}</div>
          <div style="flex:1;">
            <div style="font-family:'Press Start 2P';font-size:0.625rem;">${escapeHtml(t(`bedding.${item.level}.name`))}</div>
            <div style="font-family:'VT323';font-size:1rem;opacity:.85;margin-top:0.25rem;">${t(`bedding.${item.level}.desc`, { energy: `${item.energyMax}${icon("energy")}` })}</div>
          </div>
          <button data-bedding="${item.level}" ${disabled ? "disabled" : ""} style="min-width:6rem;background:${owned ? "#555" : "var(--mint)"};color:#1a0f08;">${escapeHtml(label)}</button>
        </div>`;
  }).join("");
  const tabNav = SHOP_TABS.map(
    ([key]) => `
      <button data-shop-tab="${key}" class="${shopTab === key ? "active" : ""}" style="width:100%;text-align:left;background:${shopTab === key ? "var(--accent)" : "#1a0f08"};color:#f4e4bc;">${escapeHtml(shopTabLabel(key))}</button>
    `,
  ).join("");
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
    ? `<button id="shop-glizzy" ${G.cash < glizzyCost() || glizzyUsed >= glizzyLimit ? "disabled" : ""} style="background:#ffb347;color:#1a0f08;">${escapeHtml(t("shop.glizzy"))} — ${fmt$(glizzyCost())} · +${glizzyEnergy()}${icon("energy")} ${escapeHtml(t("shop.today"))} · ${escapeHtml(t("shop.left", { have: glizzyLimit - glizzyUsed, max: glizzyLimit }))}</button>`
    : `<button data-go-run-supplies="grizlyGrill" class="shop-unlock-pulse">${icon("drink")} ${escapeHtml(t("shop.unlockGrill"))}</button>`;
  const shopSupplyRows = Object.keys(SUPPLY_UPGRADE_DEFS)
    .map((key) => {
      const def = SUPPLY_UPGRADE_DEFS[key];
      const level = supplyUpgradeLevel(key);
      const owned = def.max && level >= def.max;
      const unlocked = supplyUpgradeUnlocked(key);
      const cost = supplyUpgradeCost(key);
      const lockedText = t("shop.requires", {
        req: treeRequirementText(
          def,
          SUPPLY_UPGRADE_DEFS,
          t("shop.thisBranch"),
        ),
      });
      const action = !unlocked
        ? `<button data-go-run-supplies="${key}" class="shop-unlock-pulse">${escapeHtml(t("shop.unlock"))}</button>`
        : `<button data-shop-supply-upgrade="${key}" ${owned || G.cash < cost ? "disabled" : ""}>${escapeHtml(owned ? t("shop.owned") : fmt$(cost))}</button>`;
      return `<article class="shop-supply-card ${unlocked ? "" : "locked"}"><span>${escapeHtml(t(`supply.${key}.tag`))}</span><div><b>${escapeHtml(t(`supply.${key}.name`))}${level ? ` [${level}]` : ""}</b><p>${escapeHtml(unlocked ? t(`supply.${key}.desc`) : lockedText)}</p></div>${action}</article>`;
    })
    .join("");
  const suppliesPanel = `
      <div style="display:grid;gap:0.5rem;">
        <div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">${icon("pack")} ${t("shop.rollsOnCounter")}</div>
        <div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">${icon("drink")} ${escapeHtml(t("shop.cupsToday"))} <b>${cupUsed}/${cupLimit}</b>${supplyUpgradeLevel("koontzCups") || supplyUpgradeLevel("chenCup") ? ` · ${escapeHtml(t("shop.drinkEnergy", { mult: cupEnergyMult().toFixed(2) }))}` : ` · ${escapeHtml(t("shop.startWith"))} <button data-go-run-supplies="koontzCups" class="shop-inline-unlock">${escapeHtml(t("supply.koontzCups.name"))}</button>`}</div>
        <button id="shop-half-drink" ${G.cash < halfCost || G.energy >= currentEnergyMax() || cupCapped ? "disabled" : ""} style="background:var(--mint);color:#1a0f08;">${escapeHtml(t("shop.halfDrink"))} — ${fmt$(halfCost)} · +${halfEnergy}${icon("energy")} ${escapeHtml(t("shop.today"))}</button>
        ${
          fullDrinkAvailable()
            ? `<button id="shop-full-drink" ${G.cash < fullCost || G.energy >= currentEnergyMax() || cupCapped ? "disabled" : ""} style="background:#00c97d;color:#1a0f08;">${escapeHtml(t("shop.fullDrink"))} — ${fmt$(fullCost)} · +${fullEnergy}${icon("energy")}</button>`
            : `<div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">${icon("drink")} ${t("shop.fullDrinkUnlocks")}</div>`
        }
        ${cupCapped ? `<button data-go-run-supplies="refillBottoms" class="shop-unlock-pulse">${escapeHtml(t("shop.cupCapHit"))}</button>` : ``}
        ${glizzyButton}
        <div class="shop-supply-grid">${shopSupplyRows}</div>
      </div>`;
  const redPackCurrency = packCurrency("red");
  const redPackBuyCost = packCost("red");
  const redPackBuyLabel =
    redPackCurrency === "red"
      ? `${icon("redpenny2")} ${redPackBuyCost}`
      : fmt$(redPackBuyCost);
  const redPackUnlocked = packUnlocked("red");
  const redPackPurchaseBlocked = packBuyingLocked() || !redPackUnlocked;
  const redPackDisabled =
    redPackPurchaseBlocked ||
    !redPackAvailable() ||
    (redPackCurrency === "red"
      ? G.redPennies < redPackBuyCost
      : G.cash < redPackBuyCost);
  const redPanel = `
      <div style="display:grid;gap:0.5rem;">
        <button id="shop-red-pack" ${redPackDisabled ? "disabled" : ""} style="background:#7a1010;color:white;">${packBuyingLocked() ? escapeHtml(t("shop.packBuyingLocked")) : !redPackUnlocked ? `${escapeHtml(t("pack.red.name"))} — ${escapeHtml(packLockLabel("red"))}` : `${escapeHtml(t("pack.red.name"))} — ${redPackBuyLabel} · ${escapeHtml(redPackLimitLabel())}${redPackAvailable() ? "" : ` · ${escapeHtml(redPackCooldownLabel())}`}`}</button>
        ${
          G.redPackDaily
            ? `<div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">${icon("redpenny2")} ${escapeHtml(t("shop.dailyRedOwned"))}</div>`
            : `<button id="shop-red-daily-cash" ${redPackPurchaseBlocked || G.cash < RED_PACK_DAILY_CASH_COST ? "disabled" : ""} style="background:#f4e4bc;color:#1a0f08;">${escapeHtml(t("shop.dailyRedAccess"))} — ${fmt$(RED_PACK_DAILY_CASH_COST)}</button>
             <button id="shop-red-daily-red" ${redPackPurchaseBlocked || G.redPennies < RED_PACK_DAILY_RED_COST ? "disabled" : ""} style="background:#7a1010;color:white;">${escapeHtml(t("shop.dailyRedAccess"))} — ${icon("redpenny2")} ${RED_PACK_DAILY_RED_COST}</button>`
        }
        <button id="shop-red-recharge" ${G.redPennies < RED_RECHARGE_COST || G.energy >= currentEnergyMax() ? "disabled" : ""} style="background:#cc3322;color:white;">${escapeHtml(t("shop.fullRecharge"))} — ${icon("redpenny2")} ${RED_RECHARGE_COST} · ${escapeHtml(t("shop.energyBackTo"))} ${currentEnergyMax()}${icon("energy")}</button>
        ${G.debt > 0 ? `<button id="shop-pay-debt" ${G.cash <= 0 ? "disabled" : ""} style="background:#f4e4bc;color:#1a0f08;">${escapeHtml(t("debt.payWithCash", { amount: fmt$(Math.min(G.cash, G.debt)) }))}</button>` : ``}
        ${G.debt > 0 ? `<button id="shop-red-bailout" ${G.redPennies < bailOutCost() ? "disabled" : ""} style="background:#1a0f08;color:#ff6b6b;">${escapeHtml(t("shop.clearDebt", { amount: fmt$(G.debt) }))} — ${icon("redpenny2")} ${bailOutCost()} · ${escapeHtml(t("shop.forgivesHalf"))}</button>` : ``}
      </div>`;
  const comfortPanel = `
      <div style="display:grid;gap:0.625rem;">
        <div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">${icon("energy")} ${escapeHtml(t("shop.maxEnergy"))} <b>${currentEnergyMax()}${icon("energy")}</b></div>
        ${beddingRows}
      </div>`;
  const gumball = gumballOdds();
  const gumballHistory = normalizeGumballHistory(G.gumballHistory);
  const gumballLastResult = normalizeGumballHistory([G.gumballLastResult])[0];
  const gumballPanel = `
      <section class="gumball-panel">
        <div class="gumball-machine pixel-border" aria-label="Raymond's mastery point gumball machine">
          <div class="gumball-machine-visual" id="gumball-machine-visual" role="img" aria-label="Animated gumball machine"></div>
          <div class="gumball-base"><b>${escapeHtml(t("gumball.raymonds"))}</b><span>${escapeHtml(t("gumball.itemMachine"))}</span><div class="gumball-knob">↻</div><small>5 MP</small></div>
        </div>
        <div class="gumball-copy">
          <div class="gumball-head"><div><span>${escapeHtml(t("gumball.shopRoll"))}</span><h2>${escapeHtml(t("gumball.machine"))}</h2></div><strong>${G.packMasteryPoints} MP</strong></div>
          <p>${escapeHtml(t("gumball.blurb", { n: GUMBALL_PACK_BUNDLE_SIZE }))}</p>
          <div class="gumball-odds">
            <div><b>${Math.round(gumball.item * 100)}%</b><span>${escapeHtml(t("gumball.charmItem"))}</span></div>
            <div><b>${Math.round(gumball.bundle * 100)}%</b><span>${escapeHtml(t("gumball.title.bundle"))}</span></div>
            <div><b>${Math.round(gumball.dollar * 100)}%</b><span>${escapeHtml(t("gumball.dollar"))}<small>${Math.round(DOLLAR_GUMBALL_RARITY_ODDS.COMMON * 100)}% COMMON · ${Math.round(DOLLAR_GUMBALL_RARITY_ODDS.RARE * 100)}% RARE · ${Math.round(DOLLAR_GUMBALL_RARITY_ODDS["GOD LEVEL"] * 100)}% GOD</small></span></div>
            <div><b>${Math.round(gumball.nothing * 100)}%</b><span>${escapeHtml(t("gumball.nothing"))}</span></div>
          </div>
          <button id="shop-gumball-roll" ${G.packMasteryPoints < GUMBALL_COST_MP || gumballRollPending ? "disabled" : ""}>${escapeHtml(t("gumball.roll"))} · ${GUMBALL_COST_MP} MP</button>
          ${
            gumballLastResult
              ? `<article class="gumball-result ${gumballLastResult.outcome}" aria-live="polite">
            <div class="gumball-result-visual">${gumballOutcomeVisual(gumballLastResult)}</div>
            <div><span>${escapeHtml(t("gumball.lastDrop"))} · ${escapeHtml(gumballOutcomeTitle(gumballLastResult.outcome))}</span><b>${escapeHtml(gumballLastResult.label)}</b><small>${escapeHtml(gumballResultEffect(gumballLastResult))}</small></div>
          </article>`
              : ""
          }
        </div>
        <div class="gumball-ledger pixel-border"><span>${escapeHtml(t("gumball.recentDrops", { n: G.gumballRolls }))}</span>${gumballHistory.map((entry) => `<div class="gumball-ledger-row ${entry.outcome}">${gumballOutcomeVisual(entry, true)}<div><b>${escapeHtml(gumballOutcomeTitle(entry.outcome))}</b><span>${escapeHtml(entry.label)}</span></div><small>W${entry.week}D${entry.day}</small></div>`).join("") || `<p>${escapeHtml(t("gumball.noRolls"))}</p>`}</div>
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
  const activeLabel = shopTabLabel(
    (SHOP_TABS.find(([key]) => key === shopTab) || SHOP_TABS[0])[0],
  );
  body.innerHTML = `
      <div style="display:grid;grid-template-columns:minmax(8.75rem,12rem) minmax(0,1fr);gap:0.875rem;align-items:start;">
        <div class="paper-bg pixel-border" style="padding:0.75rem;">
          <div style="text-align:center;">${pixelIcon("raymond", 3.5)}</div>
          <div style="font-family:'Press Start 2P';font-size:0.625rem;text-align:center;color:#1a0f08;margin-bottom:0.625rem;">${escapeHtml(t("shop.deals"))}</div>
          <div style="display:grid;gap:0.375rem;">${tabNav}</div>
        </div>
        <div class="paper-bg pixel-border" style="padding:0.875rem;min-width:0;">
          <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;flex-wrap:wrap;">
            <div style="font-family:'Press Start 2P';font-size:0.75rem;color:#1a0f08;">${escapeHtml(activeLabel)}</div>
            <div style="font-family:'VT323';font-size:1.125rem;color:#5a2a0f;font-style:italic;">"${escapeHtml(currentQuote())}"</div>
          </div>
          <div style="margin-top:0.875rem;">${panelByTab[shopTab] || panelByTab.supplies}</div>
        </div>
      </div>`;
  body.querySelectorAll("[data-shop-tab]").forEach((b) =>
    b.addEventListener("click", () => {
      shopTab = b.dataset.shopTab;
      play("pop");
      renderShop();
    }),
  );
  const hd = body.querySelector("#shop-half-drink");
  if (hd) hd.addEventListener("click", () => buyDrink(false));
  const fd = body.querySelector("#shop-full-drink");
  if (fd) fd.addEventListener("click", () => buyDrink(true));
  const gz = body.querySelector("#shop-glizzy");
  if (gz) gz.addEventListener("click", buyGlizzy);
  const gb = body.querySelector("#shop-gumball-roll");
  if (gb)
    gb.addEventListener("click", () => {
      if (gumballRollPending) return;
      const machine = body.querySelector("#gumball-machine-visual");
      const reduceMotion =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let finished = false;
      let fallbackTimer = 0;
      const finishRoll = () => {
        if (finished) return;
        finished = true;
        if (fallbackTimer) window.clearTimeout(fallbackTimer);
        gumballRollPending = false;
        if (!rollGumball() && gsm.is("shop")) renderShop();
      };

      gumballRollPending = true;
      gb.disabled = true;
      gb.setAttribute("aria-busy", "true");
      if (!machine || reduceMotion) {
        finishRoll();
        return;
      }

      machine.addEventListener("animationend", finishRoll, { once: true });
      machine.classList.add("gumball-machine-visual--spin");
      // Background-image animation events are reliable in browsers, while this
      // guard still completes a pull if a stylesheet or animation is interrupted.
      fallbackTimer = window.setTimeout(finishRoll, 900);
    });
  body
    .querySelectorAll("[data-go-run-supplies]")
    .forEach((b) =>
      b.addEventListener("click", () =>
        goToSupplyUpgrade(b.dataset.goRunSupplies),
      ),
    );
  body
    .querySelectorAll("[data-shop-supply-upgrade]")
    .forEach((b) =>
      b.addEventListener("click", () =>
        buySupplyUpgrade(b.dataset.shopSupplyUpgrade),
      ),
    );
  const pr = body.querySelector("#shop-printer");
  if (pr) pr.addEventListener("click", buyPrinter);
  const pt = body.querySelector("#shop-printer-tune");
  if (pt) pt.addEventListener("click", buyPrinterTune);
  const rp = body.querySelector("#shop-red-pack");
  if (rp)
    rp.addEventListener("click", () => {
      buyPack("red");
      renderShop();
    });
  const rdc = body.querySelector("#shop-red-daily-cash");
  if (rdc) rdc.addEventListener("click", () => buyRedPackDailyAccess("cash"));
  const rdr = body.querySelector("#shop-red-daily-red");
  if (rdr) rdr.addEventListener("click", () => buyRedPackDailyAccess("red"));
  const rr = body.querySelector("#shop-red-recharge");
  if (rr) rr.addEventListener("click", buyRecharge);
  wireMarketingActions(body, "shop");
  const pd = body.querySelector("#shop-pay-debt");
  if (pd) pd.addEventListener("click", payDebtWithCash);
  const bo = body.querySelector("#shop-red-bailout");
  if (bo) bo.addEventListener("click", bailOut);
  body
    .querySelectorAll("[data-bedding]")
    .forEach((b) =>
      b.addEventListener("click", () => buyBedding(Number(b.dataset.bedding))),
    );
  body
    .querySelectorAll("[data-upg]")
    .forEach((b) =>
      b.addEventListener("click", () => buyUpgrade(b.dataset.upg)),
    );
  paintIcons(body);
}
