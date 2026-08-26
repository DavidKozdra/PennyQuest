// Industry rules live here so pricing, unlock checks, and passive output use
// the same formulas in the UI, day cycle, and save migration paths.
function normalizeIndustryUpgrades(value) {
  const source = value && typeof value === "object" ? value : {};
  return Object.fromEntries(
    Object.keys(INDUSTRY_UPGRADE_DEFS).map((key) => {
      const def = INDUSTRY_UPGRADE_DEFS[key];
      const level = Math.max(0, Math.floor(Number(source[key]) || 0));
      return [key, def.max ? Math.min(def.max, level) : level];
    }),
  );
}
function industryUpgradeLevel(key) {
  return Math.max(
    0,
    Math.floor(Number(G.industryUpgrades && G.industryUpgrades[key]) || 0),
  );
}
function industryUpgradeHas(key) {
  return industryUpgradeLevel(key) > 0;
}
function industryUpgradeUnlocked(key) {
  const def = INDUSTRY_UPGRADE_DEFS[key];
  return !!G.crewUnlocked && treeRequirementsMet(def, industryUpgradeLevel);
}
// Endless systems eventually outrun JavaScript's exact integer range. Keep
// their public costs and payouts finite so an imported/high-level save cannot
// leak Infinity into cash, pipes, disabled-button checks, or JSON saves.
function cappedEconomyInteger(...factors) {
  let result = 1;
  for (const factor of factors) {
    const value = Number(factor);
    if (!(value > 0)) return 0;
    if (!Number.isFinite(value) || result > Number.MAX_SAFE_INTEGER / value)
      return Number.MAX_SAFE_INTEGER;
    result *= value;
  }
  return Math.min(Number.MAX_SAFE_INTEGER, Math.round(result));
}
function industryUpgradeCost(key) {
  const def = INDUSTRY_UPGRADE_DEFS[key];
  if (!def) return 0;
  // Stacking nodes get steadily pricier; one-shot nodes stay at list price.
  return def.max
    ? def.cost
    : cappedEconomyInteger(def.cost, Math.pow(1.8, industryUpgradeLevel(key)));
}
function buyIndustryUpgrade(key) {
  const def = INDUSTRY_UPGRADE_DEFS[key];
  if (!def) return;
  G.industryUpgrades = normalizeIndustryUpgrades(G.industryUpgrades);
  const level = industryUpgradeLevel(key);
  if ((def.max && level >= def.max) || !industryUpgradeUnlocked(key)) return;
  const cost = industryUpgradeCost(key);
  if (G.packMasteryPoints < cost) return;
  G.packMasteryPoints -= cost;
  G.industryUpgrades[key] = level + 1;
  play("buy");
  toast(`${def.name} ${def.max ? "unlocked" : `stack ${level + 1}`}.`);
  scheduleSave();
  refreshAll();
}

// ---- Industry effects ----
function printerOutputMult() {
  return 1 + industryUpgradeLevel("printerGuy") * 0.4;
}
function industryOutputMult() {
  return 1 + industryUpgradeLevel("industrialist") * 0.2;
}
function monkeyLuckMarkChance() {
  return Math.min(1, industryUpgradeLevel("monkeyLuck") * 0.05);
}
function monkeyLuckWorkerValueMult() {
  return 1 + industryUpgradeLevel("monkeyLuck") * 0.05;
}
function workerPackCost(key) {
  const base = packCost(key);
  const discount = Math.min(0.9, industryUpgradeLevel("monkeyLuck") * 0.15);
  const hungryCrew = Math.max(1, runTermTotal("crewCost", 1));
  const charmDiscount = hasCharm("bananaCharm")
    ? BANANA_CHARM_COST_DISCOUNT
    : 0;
  // Crew buys wholesale before its earned discounts are applied. This keeps
  // monkey budgets from burning at the same rate as hand-opened packs while
  // preserving Monkey Luck and Banana Charm as meaningful upgrades.
  return Math.max(
    1,
    Math.round(
      base *
        (1 - WORKER_PACK_DISCOUNT) *
        (1 - discount) *
        (1 - charmDiscount) *
        hungryCrew,
    ),
  );
}
// Bananas raise the ceiling. Super Energy Man converts energy you would have
// wasted over your own cap into a standing crew bonus, capped at +200% so a
// long overflow streak can't run away.
function workerMaxEnergy() {
  const banana = 1 + industryUpgradeLevel("bananas") * 0.5;
  const surplus = industryUpgradeHas("superEnergyMan")
    ? 1 + Math.min(2, Math.max(0, Number(G.energyOverflow) || 0) * 0.02)
    : 1;
  return Math.max(1, Math.round(WORKER_MAX_ENERGY * banana * surplus));
}

// Endless printer scaling. `count` is how many printers you own, `tune` is
// how well each one runs.
function printerCost(count) {
  return cappedEconomyInteger(
    PRINTER_COST,
    Math.pow(PRINTER_COST_RATIO, Math.max(0, count)),
    hasWalletDollar("printedDollar") ? 0.8 : 1,
  );
}
function printerTuneCost(tune) {
  return cappedEconomyInteger(
    PRINTER_TUNE_COST,
    Math.pow(PRINTER_TUNE_RATIO, Math.max(0, tune)),
    hasWalletDollar("printedDollar") ? 0.8 : 1,
  );
}
function printerPenniesPerPrinter(tune = G.printerTune) {
  const t = Math.max(0, Math.floor(tune || 0));
  return cappedEconomyInteger(
    PRINTER_PENNIES_PER_DAY,
    Math.pow(PRINTER_TUNE_OUTPUT, t),
    printerOutputMult(),
    hasWalletDollar("printedDollar") ? 1.2 : 1,
  );
}
function printerPenniesPerDay(count = G.printers, tune = G.printerTune) {
  const c = Math.max(0, Math.floor(count || 0));
  return cappedEconomyInteger(c, printerPenniesPerPrinter(tune));
}
function factoryUnlocked() {
  return G.lifetimeEarned >= FACTORY_UNLOCK_EARNED || G.factories > 0;
}
function mineUnlocked() {
  return G.factories >= MINE_UNLOCK_FACTORIES || G.mines > 0;
}
function factoryCost(count = G.factories) {
  return cappedEconomyInteger(
    FACTORY_COST,
    Math.pow(FACTORY_COST_RATIO, Math.max(0, count || 0)),
  );
}
function factoryUpgradeCost(level = G.factoryLevel) {
  return cappedEconomyInteger(
    FACTORY_UPGRADE_COST,
    Math.pow(FACTORY_UPGRADE_RATIO, Math.max(0, level || 0)),
  );
}
function factoryDailyIncome(count = G.factories, level = G.factoryLevel) {
  return cappedEconomyInteger(
    Math.max(0, count || 0),
    FACTORY_BASE_OUTPUT,
    Math.pow(FACTORY_UPGRADE_OUTPUT, Math.max(0, level || 0)),
    industryOutputMult(),
  );
}
function mineCost(count = G.mines) {
  return cappedEconomyInteger(
    MINE_PIPE_COST,
    Math.pow(MINE_PIPE_RATIO, Math.max(0, count || 0)),
  );
}
function mineUpgradeCost(level = G.mineLevel) {
  return cappedEconomyInteger(
    MINE_UPGRADE_PIPE_COST,
    Math.pow(MINE_UPGRADE_RATIO, Math.max(0, level || 0)),
  );
}
function mineDailyPipes(count = G.mines, level = G.mineLevel) {
  return cappedEconomyInteger(
    Math.max(0, count || 0),
    MINE_BASE_PIPES,
    Math.pow(MINE_UPGRADE_OUTPUT, Math.max(0, level || 0)),
    industryOutputMult(),
  );
}

// Marketing costs escalate with how many you have already bought THIS week.
function pressReleaseCost(bought = G.pressReleasesThisWeek) {
  const firstActionDiscount =
    packMasteryUpgradeHas("irFriends") && !marketActionDiscountUsedToday()
      ? 0.5
      : 1;
  const purchaseDiscount = packMasteryUpgradeHas("kuntsButton") ? 0.5 : 1;
  return cappedEconomyInteger(
    PRESS_RELEASE_COST,
    Math.pow(PRESS_RELEASE_RATIO, Math.max(0, bought || 0)),
    firstActionDiscount,
    purchaseDiscount,
    hasWalletDollar("trumpDollar") ? 0.7 : 1,
  );
}
function trumpCost(bought = G.trumpsThisWeek) {
  const firstActionDiscount =
    packMasteryUpgradeHas("irFriends") && !marketActionDiscountUsedToday()
      ? 0.5
      : 1;
  return cappedEconomyInteger(
    TRUMP_COST,
    Math.pow(TRUMP_RATIO, Math.max(0, bought || 0)),
    firstActionDiscount,
    hasWalletDollar("trumpDollar") ? 0.7 : 1,
  );
}
function irFirmCost(bought = G.irFirmsThisWeek) {
  const firstActionDiscount =
    packMasteryUpgradeHas("irFriends") && !marketActionDiscountUsedToday()
      ? 0.5
      : 1;
  return cappedEconomyInteger(
    IR_FIRM_COST,
    Math.pow(IR_FIRM_RATIO, Math.max(0, bought || 0)),
    firstActionDiscount,
    hasWalletDollar("trumpDollar") ? 0.7 : 1,
  );
}
function marketActionDiscountUsedToday() {
  const last = G.marketActionDiscountLast || { week: 0, day: 0 };
  return last.week === G.week && last.day === G.day;
}
function markMarketActionDiscountUsed() {
  G.marketActionDiscountLast = { week: G.week, day: G.day };
}
function marketActivityBonus() {
  if (!packMasteryUpgradeHas("hideSupply") || !G.marketSupplyHidden) return 0;
  return hiddenSupplyActivityPreview();
}
// The activity bonus hiding supply *would* grant, ignoring whether it is hidden
// right now — lets the button advertise what you are buying before you buy it.
function hiddenSupplyActivityPreview() {
  return Math.floor(Math.max(0, G.totalOpened) / 5000) * 0.01;
}
function hideSupplyCost() {
  return Math.floor(Math.max(0, G.cash) * 0.5);
}
function marketBetActive() {
  return (
    G.marketDirectionBet &&
    G.marketDirectionBet.week === G.week &&
    G.marketDirectionBet.day === G.day
  );
}
function toggleMarketSupply() {
  if (!packMasteryUpgradeHas("hideSupply")) return;
  if (!G.marketSupplyHidden) {
    const hiddenCost = hideSupplyCost();
    G.cash -= hiddenCost;
    toast(`Genius Move hid supply for ${fmt$(hiddenCost)}.`);
  }
  G.marketSupplyHidden = !G.marketSupplyHidden;
  if (!G.marketSupplyHidden) toast("Supply is visible again.");
  scheduleSave();
  refreshAll();
}
function setMarketDirectionBet(direction) {
  if (!packMasteryUpgradeHas("marketSetPrice")) return;
  G.marketDirectionBet = {
    week: G.week,
    day: G.day,
    direction: direction === "down" ? "down" : "up",
  };
  toast(
    `Market direction set to ${G.marketDirectionBet.direction.toUpperCase()}.`,
    { html: true },
  );
  scheduleSave();
  refreshAll();
}

// Pack registry. Every pack cracks through the same reveal flow.
