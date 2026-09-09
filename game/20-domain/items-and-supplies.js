// Rules for run perks, consumable supplies, Charms, Dollars, clauses, and the
// gumball machine. Normalizers make every downstream lookup safe for old saves.
function normalizeRunPerks(value) {
  const source = value && typeof value === "object" ? value : {};
  return Object.fromEntries(
    Object.keys(COPPER_DRAFT_DEFS).map((key) => [
      key,
      Math.max(0, Math.floor(Number(source[key]) || 0)),
    ]),
  );
}
function normalizeSupplyUpgrades(value) {
  const source = value && typeof value === "object" ? value : {};
  return Object.fromEntries(
    Object.keys(SUPPLY_UPGRADE_DEFS).map((key) => [
      key,
      Math.max(0, Math.floor(Number(source[key]) || 0)),
    ]),
  );
}
function normalizeSupplyUses(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    cups: Math.max(0, Math.floor(Number(source.cups) || 0)),
    glizzies: Math.max(0, Math.floor(Number(source.glizzies) || 0)),
    freeCoffees: Math.max(0, Math.floor(Number(source.freeCoffees) || 0)),
  };
}
function supplyUpgradeLevel(key) {
  return Math.max(
    0,
    Math.floor(Number(G.supplyUpgrades && G.supplyUpgrades[key]) || 0),
  );
}
function cupUpgradeBonus() {
  return 1 + supplyUpgradeLevel("copperGrail") * 0.5;
}
function cupEnergyMult() {
  const bonus = cupUpgradeBonus();
  return (
    1 +
    supplyUpgradeLevel("koontzCups") * 0.2 * bonus +
    supplyUpgradeLevel("chenCup") * 0.4 * bonus
  );
}
function cupPriceMult() {
  const koontz =
    1 + supplyUpgradeLevel("koontzCups") * 0.02 * cupUpgradeBonus();
  const chenDiscount = supplyUpgradeLevel("chenCup") > 0 ? 0.5 : 1;
  return koontz * chenDiscount;
}
function drinkEnergy(drink) {
  return Math.max(
    1,
    Math.round(drink.energy * cupEnergyMult() * runTermTotal("drinkEnergy", 1)),
  );
}
function drinkPriceGrowth() {
  return Math.max(0, Number(difficultyDef().drinkPriceGrowth) || 0.7);
}
function drinkCost(drink) {
  const uses = normalizeSupplyUses(G.supplyUses).cups;
  const completedWeeks = Math.max(0, Math.floor(Number(G.week) || 1) - 1);
  const weeklyCostIncrease = DRINK_WEEKLY_COST_INCREASE * completedWeeks;
  const escalatingPrice = Math.pow(1 + drinkPriceGrowth(), uses);
  return Math.max(
    1,
    Math.round(
      (drink.cost + weeklyCostIncrease) * cupPriceMult() * escalatingPrice,
    ),
  );
}
function dailyCupLimit() {
  const bonus = cupUpgradeBonus();
  let limit = BASE_DAILY_CUPS;
  limit += supplyUpgradeLevel("koontzCups") * 1;
  limit += supplyUpgradeLevel("refillBottoms") * 2 * bonus;
  limit += supplyUpgradeLevel("gentryGoon") * 2 * bonus;
  if (supplyUpgradeLevel("cupPrinter") > 0) limit *= 1 + 1.5 * bonus;
  return Math.max(1, Math.floor(limit));
}
function dailyGlizzyLimit() {
  return (
    BASE_DAILY_GLIZZIES +
    supplyUpgradeLevel("glizzyUpdates") +
    supplyUpgradeLevel("gentryGoon")
  );
}
function glizzyCost() {
  return Math.max(1, Math.round(weeklyRent() * GLIZZY_GOAL_RATE));
}
function glizzyEnergy() {
  return Math.max(
    1,
    Math.round(
      currentEnergyMax() *
        (GLIZZY_ENERGY_RATE + supplyUpgradeLevel("glizzyUpdates") * 0.05),
    ),
  );
}
function canUseCup() {
  G.supplyUses = normalizeSupplyUses(G.supplyUses);
  return G.supplyUses.cups < dailyCupLimit();
}
function supplyUpgradeUnlocked(key) {
  const def = SUPPLY_UPGRADE_DEFS[key];
  // FREE COFFEE is the bridge from the Mastery Market branch into the
  // cash-funded Supplies tree. It is intentionally outside SUPPLY_UPGRADE_DEFS,
  // so keep this cross-tree prerequisite explicit instead of faking a node.
  return (
    packMasteryUpgradeHas("freeCoffee") &&
    treeRequirementsMet(def, supplyUpgradeLevel)
  );
}
function supplyUpgradeCost(key) {
  const def = SUPPLY_UPGRADE_DEFS[key];
  const level = supplyUpgradeLevel(key);
  if (!def) return 0;
  if (key === "copperGrail") return def.cost;
  return Math.round(def.cost * Math.pow(def.ratio || 1, level));
}
function resetDailySupplies() {
  G.supplyUses = { cups: 0, glizzies: 0, freeCoffees: 0 };
  G.noEnergyCapToday = false;
}

// ---- Printer parts ------------------------------------------------------
function normalizePrinterParts(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value
    .map((part) => {
      if (!part || !PRINTER_PART_DEFS[part.type]) return null;
      const id = String(part.id || "");
      if (!id || seen.has(id)) return null;
      seen.add(id);
      return {
        id,
        type: part.type,
        acquiredWeek: Math.max(1, Math.floor(Number(part.acquiredWeek) || 1)),
        acquiredDay: Math.max(1, Math.floor(Number(part.acquiredDay) || 1)),
      };
    })
    .filter(Boolean);
}
function nextPrinterPartIdFrom(parts) {
  return (Array.isArray(parts) ? parts : []).reduce((next, part) => {
    const match = /(?:^|-)\s*(\d+)$/.exec(String((part && part.id) || ""));
    return Math.max(next, match ? Number(match[1]) + 1 : 1);
  }, 1);
}
function normalizePrinterRig(value, parts = G.printerParts) {
  const ids = new Set(
    (Array.isArray(parts) ? parts : []).map((part) => part.id),
  );
  const source = Array.isArray(value) ? value : [];
  const used = new Set();
  return Array.from({ length: PRINTER_RIG_SIZE }, (_, index) => {
    if (index === PRINTER_RIG_CORE_SLOT) return null;
    const id = String(source[index] || "");
    if (!id || !ids.has(id) || used.has(id)) return null;
    used.add(id);
    return id;
  });
}
function printerRigUnlocked() {
  return Math.max(0, Number(G.printers) || 0) > 0;
}
function printerRigNeighbors(index) {
  const row = Math.floor(index / 3);
  const col = index % 3;
  return [
    [row - 1, col],
    [row + 1, col],
    [row, col - 1],
    [row, col + 1],
  ]
    .filter(([r, c]) => r >= 0 && r < 3 && c >= 0 && c < 3)
    .map(([r, c]) => r * 3 + c);
}
function connectedPrinterRigSlots() {
  const rig = normalizePrinterRig(G.printerRig, G.printerParts);
  const connected = new Set([PRINTER_RIG_CORE_SLOT]);
  const queue = [PRINTER_RIG_CORE_SLOT];
  while (queue.length) {
    const index = queue.shift();
    for (const next of printerRigNeighbors(index)) {
      if (connected.has(next) || !rig[next]) continue;
      connected.add(next);
      queue.push(next);
    }
  }
  connected.delete(PRINTER_RIG_CORE_SLOT);
  return connected;
}
function printerRigStats() {
  G.printerParts = normalizePrinterParts(G.printerParts);
  G.printerRig = normalizePrinterRig(G.printerRig, G.printerParts);
  const byId = Object.fromEntries(
    G.printerParts.map((part) => [part.id, part]),
  );
  const connected = connectedPrinterRigSlots();
  const active = [...connected]
    .map((slot) => ({
      slot,
      part: byId[G.printerRig[slot]],
      def: PRINTER_PART_DEFS[
        byId[G.printerRig[slot]] && byId[G.printerRig[slot]].type
      ],
    }))
    .filter((entry) => entry.part && entry.def);
  let output = 0;
  let heat = 0;
  let flatPennies = 0;
  let qualityLenses = 0;
  const functionalSlots = new Set();
  for (const { def, slot } of active) {
    if (
      def.requiresAdjacent &&
      !printerRigNeighbors(slot).some((near) => {
        const neighbor = byId[G.printerRig[near]];
        return (
          connected.has(near) &&
          neighbor &&
          neighbor.type === def.requiresAdjacent
        );
      })
    )
      continue;
    functionalSlots.add(slot);
    output += Number(def.output) || 0;
    heat += Number(def.heat) || 0;
    flatPennies += Math.max(0, Number(def.flatPennies) || 0);
    if (def.payoutChance && def.payoutMult) qualityLenses += 1;
  }
  heat = Math.max(0, heat);
  return {
    output,
    heat,
    flatPennies,
    qualityLenses,
    activeSlots: connected,
    functionalSlots,
    activeCount: functionalSlots.size,
    offline: heat >= 8,
    throttled: heat >= 5 && heat < 8,
  };
}
function previewPrinterRigPennies(basePennies = printerPenniesPerDay()) {
  const stats = printerRigStats();
  if (stats.offline) return { pennies: 0, raw: 0, ...stats };
  const raw =
    Math.max(0, Number(basePennies) || 0) *
      (1 + stats.output) *
      (stats.throttled ? 0.9 : 1) +
    stats.flatPennies;
  return { pennies: Math.floor(raw), raw, ...stats };
}
function resolvePrinterRigPennies(
  basePennies = printerPenniesPerDay(),
  random = () => marketRng.random(),
) {
  const preview = previewPrinterRigPennies(basePennies);
  if (preview.offline) return { pennies: 0, bonus: 0, ...preview };
  let raw = preview.raw;
  let qualityBoosted = false;
  for (let index = 0; index < preview.qualityLenses; index += 1) {
    if (random() < PRINTER_PART_DEFS.qualityLens.payoutChance) {
      raw *= PRINTER_PART_DEFS.qualityLens.payoutMult;
      qualityBoosted = true;
    }
  }
  const carried = Math.max(0, Number(G.printerPennyRemainder) || 0);
  const pennies = Math.max(0, Math.floor(raw + carried));
  G.printerPennyRemainder = Math.max(0, raw + carried - pennies);
  return {
    ...preview,
    pennies,
    bonus: Math.max(0, pennies - Math.floor(basePennies)),
    raw,
    qualityBoosted,
  };
}
function createPrinterPart(type) {
  const key = PRINTER_PART_DEFS[type] ? type : "intake";
  const id = `part-${Math.max(1, Math.floor(Number(G.nextPrinterPartId) || 1))}`;
  G.nextPrinterPartId =
    Math.max(1, Math.floor(Number(G.nextPrinterPartId) || 1)) + 1;
  return { id, type: key, acquiredWeek: G.week, acquiredDay: G.day };
}
function grantPrinterPart(type) {
  G.printerParts = normalizePrinterParts(G.printerParts);
  const part = createPrinterPart(type);
  G.printerParts.push(part);
  return part;
}
function rollPrinterPart(random = () => itemRng.random()) {
  const rarity = random() < 0.25 ? "RARE" : "COMMON";
  const pool = Object.entries(PRINTER_PART_DEFS).filter(
    ([, def]) => def.rarity === rarity,
  );
  const [type] =
    pool[Math.floor(random() * pool.length)] ||
    Object.entries(PRINTER_PART_DEFS)[0];
  return grantPrinterPart(type);
}
function printerPartFindChance() {
  return Math.min(
    0.5,
    PRINTER_PART_FIND_CHANCE +
      BLUEPRINT_CHARM_PART_CHANCE * charmLogBonus("blueprintCharm"),
  );
}
function tryFindPrinterPart({
  manual = false,
  paid = false,
  random = () => itemRng.random(),
} = {}) {
  if (
    !manual ||
    !paid ||
    !printerRigUnlocked() ||
    random() >= printerPartFindChance()
  )
    return null;
  return rollPrinterPart(random);
}
function placePrinterPart(id, slot) {
  if (!printerRigUnlocked()) return false;
  G.printerParts = normalizePrinterParts(G.printerParts);
  G.printerRig = normalizePrinterRig(G.printerRig, G.printerParts);
  const partId = String(id || "");
  const index = Math.floor(Number(slot));
  if (
    index < 0 ||
    index >= PRINTER_RIG_SIZE ||
    index === PRINTER_RIG_CORE_SLOT ||
    !G.printerParts.some((part) => part.id === partId)
  )
    return false;
  G.printerRig = G.printerRig.map((current) =>
    current === partId ? null : current,
  );
  G.printerRig[index] = partId;
  scheduleSave();
  return true;
}
function removePrinterPartFromRig(slot) {
  G.printerRig = normalizePrinterRig(G.printerRig, G.printerParts);
  const index = Math.floor(Number(slot));
  if (index < 0 || index >= PRINTER_RIG_SIZE || !G.printerRig[index])
    return false;
  G.printerRig[index] = null;
  scheduleSave();
  return true;
}
function scrapPrinterPart(id) {
  G.printerParts = normalizePrinterParts(G.printerParts);
  const partId = String(id || "");
  const at = G.printerParts.findIndex((part) => part.id === partId);
  if (at < 0) return null;
  const part = G.printerParts[at];
  const def = PRINTER_PART_DEFS[part.type];
  G.printerParts.splice(at, 1);
  G.printerRig = normalizePrinterRig(
    G.printerRig.map((current) => (current === partId ? null : current)),
    G.printerParts,
  );
  G.printerScrap =
    Math.max(0, Math.floor(Number(G.printerScrap) || 0)) + (def.scrap || 1);
  scheduleSave();
  return part;
}
function craftCommonPrinterPart(random = () => itemRng.random()) {
  const cost = 10;
  if (Math.max(0, Number(G.printerScrap) || 0) < cost) return null;
  G.printerScrap -= cost;
  const pool = Object.entries(PRINTER_PART_DEFS).filter(
    ([, def]) => def.rarity === "COMMON",
  );
  const [type] = pool[Math.floor(random() * pool.length)] || pool[0];
  const part = grantPrinterPart(type);
  scheduleSave();
  return part;
}

function dollarGumballRarityForRoll(value) {
  const roll = Math.max(0, Math.min(0.999999999, Number(value) || 0));
  if (roll < DOLLAR_GUMBALL_RARITY_ODDS.COMMON) return "COMMON";
  if (
    roll <
    DOLLAR_GUMBALL_RARITY_ODDS.COMMON + DOLLAR_GUMBALL_RARITY_ODDS.RARE
  )
    return "RARE";
  return "GOD LEVEL";
}
function nextDollarType(random = () => itemRng.random()) {
  const rarity = dollarGumballRarityForRoll(random());
  const pool = Object.keys(DOLLAR_DEFS).filter(
    (key) => dollarRarity(key) === rarity,
  );
  const fallback = Object.keys(DOLLAR_DEFS).filter(
    (key) => dollarRarity(key) === "COMMON",
  );
  const choices = pool.length ? pool : fallback;
  return choices[Math.floor(random() * choices.length)] || choices[0];
}
function rollDollarMarks() {
  const roll = itemRng.random();
  const count = roll < 0.25 ? 0 : roll < 0.85 ? 1 : 2;
  const marks = [];
  for (let index = 0; index < count; index += 1) {
    const pool = bonusMarkPool();
    const unused = pool.filter(
      (mark) => !marks.some((owned) => owned.name === mark.name),
    );
    const choices = unused.length ? unused : pool;
    const mark = choices[Math.floor(itemRng.random() * choices.length)];
    if (mark) marks.push(Object.assign({}, mark));
  }
  return marks;
}
function createDollar(type = nextDollarType(), marks = null) {
  const key = DOLLAR_DEFS[type] ? type : nextDollarType();
  const id = `dollar-${Math.max(1, Math.floor(Number(G.nextItemId) || 1))}`;
  G.nextItemId = Math.max(1, Math.floor(Number(G.nextItemId) || 1)) + 1;
  return {
    id,
    type: key,
    marks: marks == null ? rollDollarMarks() : normalizeDollarMarks(marks),
    acquiredWeek: G.week,
    acquiredDay: G.day,
    value: 0,
  };
}
function placeDollarInWallet(id, slot) {
  G.dollars = normalizeDollars(G.dollars);
  G.wallet = normalizeWallet(G.wallet, G.dollars);
  const dollarId = String(id || "");
  const index = Math.max(
    0,
    Math.min(WALLET_SIZE - 1, Math.floor(Number(slot) || 0)),
  );
  const dollar = G.dollars.find((entry) => entry.id === dollarId);
  if (!dollar) return false;
  G.wallet = G.wallet.map((current) => (current === dollarId ? null : current));
  G.wallet[index] = dollarId;
  scheduleSave();
  return true;
}
function removeDollarFromWallet(slot) {
  G.wallet = normalizeWallet(G.wallet, G.dollars);
  const index = Math.max(
    0,
    Math.min(WALLET_SIZE - 1, Math.floor(Number(slot) || 0)),
  );
  if (!G.wallet[index]) return false;
  G.wallet[index] = null;
  scheduleSave();
  return true;
}
function grantDollar(type, marks = null) {
  G.dollars = normalizeDollars(G.dollars);
  G.wallet = normalizeWallet(G.wallet, G.dollars);
  const dollar = createDollar(type, marks);
  G.dollars.push(dollar);
  const empty = G.wallet.findIndex((id) => !id);
  if (empty >= 0) placeDollarInWallet(dollar.id, empty);
  return dollar;
}
function grantCharm(key) {
  if (!CHARM_DEFS[key]) return 0;
  G.charms = normalizeCharms(G.charms);
  G.charms[key] += 1;
  return G.charms[key];
}
function pendingCharmEffect() {
  G.pendingCharmEffect = normalizePendingCharmEffect(G.pendingCharmEffect);
  return G.pendingCharmEffect;
}
function activateCharm(key) {
  const def = CHARM_DEFS[key];
  G.charms = normalizeCharms(G.charms);
  if (!def || !def.consumable || G.charms[key] <= 0) return false;
  if (key === "rubberStampCharm" && pendingCharmEffect()) return false;
  if (key === "internCharm" && G.energy >= currentEnergyMax()) return false;

  G.charms[key] -= 1;
  if (key === "rubberStampCharm") {
    G.pendingCharmEffect = key;
    toast(
      "RUBBER STAMP armed. Your next manual pack gets a good mark on every penny.",
    );
  } else if (key === "panicButtonCharm") {
    if (G.debt > 0) {
      const relief = Math.max(1, Math.floor(G.debt * 0.25));
      G.debt = Math.max(0, G.debt - relief);
      toast(`COPPER PANIC BUTTON erased ${fmt$(relief)} of debt.`);
    } else {
      const grant = Math.max(1, Math.round(weeklyRent() * 0.1));
      G.cash += grant;
      G.lifetimeEarned += grant;
      G.stats = normalizeStats(G.stats);
      G.stats.totalEarnedCents += grant;
      toast(`COPPER PANIC BUTTON released ${fmt$(grant)} in emergency copper.`);
    }
  } else if (key === "internCharm") {
    refillEnergy();
    toast("THE UNPAID INTERN brought the energy meter back to full.");
  }
  play("win");
  moneyBurst();
  scheduleSave();
  refreshAll();
  return true;
}
function applyPendingCharmToManualRoll(pennies, rollSeed) {
  if (
    pendingCharmEffect() !== "rubberStampCharm" ||
    !Array.isArray(pennies) ||
    !pennies.length
  )
    return false;
  const seed = Number.isFinite(Number(rollSeed))
    ? Number(rollSeed) >>> 0
    : rollRng.int(1, 2 ** 31 - 1) >>> 0;
  // The stamp changes this pack, not the RNG position of the next one.
  const rng = new SeededStream(seed ^ fnv1a("rubber-stamp"));
  for (const penny of pennies) addPennyMark(penny, randomBonusMark(rng, penny));
  balanceSmudgeRoll(pennies);
  G.pendingCharmEffect = "";
  return true;
}
function gumballOdds() {
  const rain = Math.min(5, dollarTreeLevel("makeItRain"));
  return {
    item: 0.48 - rain * 0.05,
    bundle: 0.2,
    dollar: 0.22 + rain * 0.05,
    nothing: 0.1,
  };
}
function gumballOutcomeForRoll(value) {
  const roll = Math.max(0, Math.min(0.999999999, Number(value) || 0));
  const odds = gumballOdds();
  if (roll < odds.item) return "item";
  if (roll < odds.item + odds.bundle) return "bundle";
  if (roll < odds.item + odds.bundle + odds.dollar) return "dollar";
  return "nothing";
}
function grantGumballPackBundle() {
  const pool = Object.keys(PACKS).filter(
    (key) => packCurrency(key) === "cash" && packUnlocked(key),
  );
  const choices = pool.length ? pool : ["standard"];
  const granted = [];
  for (let index = 0; index < GUMBALL_PACK_BUNDLE_SIZE; index += 1) {
    const key =
      choices[Math.floor(itemRng.random() * choices.length)] || "standard";
    G.packs[key] = (G.packs[key] || 0) + 1;
    granted.push(key);
  }
  return granted;
}
function rollGumball(forcedRoll) {
  if (G.packMasteryPoints < GUMBALL_COST_MP) return null;
  G.packMasteryPoints -= GUMBALL_COST_MP;
  G.gumballRolls = Math.max(0, Math.floor(Number(G.gumballRolls) || 0)) + 1;
  const roll = forcedRoll == null ? itemRng.random() : forcedRoll;
  let outcome = gumballOutcomeForRoll(roll);
  // A dud is a soft loss, never a dead end: refund part of the MP and arm
  // the following pull so an otherwise-empty result is converted to reward.
  if (G.gumballPity && outcome === "nothing")
    outcome = gumballOutcomeForRoll(roll * (1 - gumballOdds().nothing));
  let label = "Nothing. The machine keeps the MP.";
  let itemKind = "";
  let itemType = "";
  if (outcome === "item") {
    const keys = Object.keys(CHARM_DEFS);
    const key = keys[Math.floor(itemRng.random() * keys.length)] || keys[0];
    const count = grantCharm(key);
    label = `${CHARM_DEFS[key].name}${count > 1 ? ` ×${count}` : ""}`;
    itemKind = "charm";
    itemType = key;
  } else if (outcome === "bundle") {
    const packs = grantGumballPackBundle();
    const counts = packs.reduce(
      (out, key) => Object.assign(out, { [key]: (out[key] || 0) + 1 }),
      {},
    );
    label = Object.entries(counts)
      .map(([key, count]) => `${PACKS[key].name} ×${count}`)
      .join(" · ");
  } else if (outcome === "dollar") {
    const dollar = grantDollar();
    label = `${DOLLAR_DEFS[dollar.type].name} · ${dollarRarity(dollar.type)}${dollar.marks.length ? ` · ${dollar.marks.map((mark) => mark.name).join(", ")}` : " · clean"}`;
    itemKind = "dollar";
    itemType = dollar.type;
  }
  if (outcome === "nothing") {
    G.packMasteryPoints += GUMBALL_MISS_REFUND_MP;
    G.gumballPity = true;
    label = t("gumball.missLabel", { n: GUMBALL_MISS_REFUND_MP });
  } else {
    G.gumballPity = false;
  }
  const result = {
    outcome,
    label,
    itemKind,
    itemType,
    week: G.week,
    day: G.day,
  };
  G.gumballLastResult = result;
  G.gumballHistory = normalizeGumballHistory([
    result,
    ...normalizeGumballHistory(G.gumballHistory),
  ]);
  play(
    outcome === "nothing" ? "thud" : outcome === "dollar" ? "jackpot" : "win",
  );
  if (outcome !== "nothing") moneyBurst();
  toast(`Gumball: ${label}`);
  scheduleSave();
  refreshAll();
  return result;
}
function buyDollarTreeUpgrade(key) {
  const def = DOLLAR_TREE_DEFS[key];
  if (!def) return false;
  G.dollarTree = normalizeDollarTree(G.dollarTree);
  const level = dollarTreeLevel(key);
  if ((def.max && level >= def.max) || !dollarTreeUnlocked(key)) return false;
  const cost = dollarTreeCost(key);
  if (G.packMasteryPoints < cost) return false;
  G.packMasteryPoints -= cost;
  G.dollarTree[key] = level + 1;
  if (key === "neverWorkAgain") {
    // The current week's goal was priced from its starting cash already.
    // Discount that established number instead of recalculating from whatever
    // cash happens to be in the wallet at the moment this node is bought.
    G.weeklyGoal = Math.max(1, Math.round(weeklyRent() * 0.95));
    processDollarTreeDaily();
  }
  play("buy");
  toast(`${def.name}${def.max === 1 ? " unlocked" : ` stack ${level + 1}`}.`);
  scheduleSave();
  refreshAll();
  return true;
}
function processDollarTreeDaily() {
  if (!dollarTreeHas("neverWorkAgain") || isToday(G.neverWorkLastGrant))
    return false;
  G.neverWorkLastGrant = { week: G.week, day: G.day };
  G.packs.bankbox = (G.packs.bankbox || 0) + 5;
  toast(`${icon("briefcase")} NEVER WORK AGAIN: five free CEO packs arrived.`, {
    html: true,
  });
  return true;
}
function packBuyingLocked() {
  return dollarTreeHas("neverWorkAgain");
}
function applyPrincessDollarAuto(pennies, rollSeed) {
  if (
    !hasWalletDollar("princess") ||
    !Array.isArray(pennies) ||
    !pennies.length
  )
    return false;
  const rng = new SeededStream(
    (rollSeed >>> 0) ^ fnv1a("princess-dollar-auto"),
  );
  const penny = pennies[Math.floor(rng.random() * pennies.length)];
  const added = addPennyMark(penny, randomBonusMark(rng, penny));
  if (added) balanceSmudgeRoll(pennies);
  return added;
}
function normalizeDraftOffers(value) {
  return Array.isArray(value)
    ? [...new Set(value.filter((key) => COPPER_DRAFT_DEFS[key]))].slice(0, 3)
    : [];
}
function runPerkLevel(key) {
  return Math.max(0, Number(G.runPerks && G.runPerks[key]) || 0);
}
function activeCopperRoutes() {
  return Object.entries(COPPER_ROUTE_DEFS)
    .filter(([, def]) =>
      (def.requiresAll || []).every((key) => runPerkLevel(key) > 0),
    )
    .map(([key, def]) => ({ key, ...def }));
}
function copperRouteMultiplier(property, penny = null) {
  return activeCopperRoutes().reduce((mult, route) => {
    if (property === "keyValue" && !(penny && penny.isKey)) return mult;
    if (property === "markedRedChance" && !(Number(penny) > 0)) return mult;
    const value = Number(route[property]);
    return value > 0 ? mult * value : mult;
  }, 1);
}
function draftRoutePartnerKeys() {
  const wanted = new Set();
  for (const route of Object.values(COPPER_ROUTE_DEFS)) {
    const needs = (route.requiresAll || []).filter(
      (key) => runPerkLevel(key) <= 0,
    );
    // Surface a single missing partner only after the player has already
    // committed to part of a route; brand-new drafts should stay exploratory.
    if (needs.length === 1) wanted.add(needs[0]);
  }
  return [...wanted];
}
function runPerkTotal(property) {
  // The initial weekly goal is calculated while G itself is being created.
  try {
    return Object.entries(COPPER_DRAFT_DEFS).reduce(
      (total, [key, def]) =>
        total + (Number(def[property]) || 0) * runPerkLevel(key),
      0,
    );
  } catch (_error) {
    return 0;
  }
}
function ensureDraftOffers() {
  G.draftOffers = normalizeDraftOffers(G.draftOffers);
  if (G.draftOffers.length === 3) return G.draftOffers;
  const pool = Object.keys(COPPER_DRAFT_DEFS);
  G.draftOffers = [];
  const partners = draftRoutePartnerKeys().filter((key) => pool.includes(key));
  if (partners.length) {
    const key = partners[Math.floor(marketRng.random() * partners.length)];
    G.draftOffers.push(key);
    pool.splice(pool.indexOf(key), 1);
  }
  while (G.draftOffers.length < 3 && pool.length) {
    G.draftOffers.push(
      pool.splice(Math.floor(marketRng.random() * pool.length), 1)[0],
    );
  }
  return G.draftOffers;
}
function modifierDef(key) {
  return MODIFIER_DEFS[key] || RUN_TERM_DEFS[key] || null;
}
function activeTermDef(key) {
  return activeModifiers().includes(key)
    ? MODIFIER_DEFS[key] || RUN_TERM_DEFS[key]
    : RUN_TERM_DEFS[key] || MODIFIER_DEFS[key];
}
function modifierCardsForWeek(week = G.week) {
  const w = Math.max(1, Math.floor(Number(week) || 1));
  return Object.keys(MODIFIER_DEFS).filter(
    (key) => MODIFIER_DEFS[key].unlockWeek <= w,
  );
}
function modifierViability(modifiers, economy = {}) {
  const keys = normalizeModifiers(modifiers);
  const blocked = new Set(
    keys.flatMap(
      (key) =>
        modifierDef(key)?.blocks || modifierDef(key)?.penalty?.blocks || [],
    ),
  );
  const cashPricedPacks = Object.keys(PACKS).filter(
    (key) => PACKS[key].currency === "cash" && !blocked.has(key),
  );
  const goalMult = keys.reduce(
    (n, key) =>
      n *
      Number(modifierDef(key)?.goal || modifierDef(key)?.penalty?.goal || 1),
    1,
  );
  const packMult = keys.reduce(
    (n, key) =>
      n *
      Number(
        modifierDef(key)?.packCost || modifierDef(key)?.penalty?.packCost || 1,
      ),
    1,
  );
  const cash =
    Number(
      economy.cash == null
        ? typeof G === "undefined"
          ? STARTING_CASH
          : G.cash
        : economy.cash,
    ) || 0;
  const goal =
    Number(
      economy.goal == null
        ? typeof G === "undefined"
          ? FIRST_WEEK_GOAL
          : weeklyGoalForWeek(G.week)
        : economy.goal,
    ) || FIRST_WEEK_GOAL;
  const week = Math.max(
    1,
    Number(economy.week || (typeof G === "undefined" ? 1 : G.week)),
  );
  const hasBaseline = cashPricedPacks.some(
    (key) => PACKS[key].unlockWeek <= Math.max(2, week),
  );
  const runway =
    cash +
    Math.max(
      0,
      Number(economy.startingPacks == null ? 3 : economy.startingPacks),
    ) *
      (PACKS.standard.cost || ROLL_COST);
  const minimumCash = Math.min(500, Math.max(50, Math.round(goal * 0.05)));
  return {
    viable:
      hasBaseline &&
      goalMult <= 1.6 &&
      packMult <= 1.75 &&
      runway >= minimumCash,
    reasons: [
      !hasBaseline
        ? "keeps a baseline penny pack"
        : "baseline penny pack available",
      goalMult > 1.6
        ? "goal pressure is too high"
        : `goal ×${goalMult.toFixed(2)}`,
      packMult > 1.75
        ? "pack costs are too high"
        : `pack costs ×${packMult.toFixed(2)}`,
      runway < minimumCash
        ? "current economy has no viable runway"
        : "income runway exists",
    ],
    goalMultiplier: goalMult,
    packCostMultiplier: packMult,
    minimumCash,
  };
}

// A modifier is persistent for the run, so a card cannot be judged in a
// vacuum.  This also prevents a "draft" from offering a card already filed
// (which normalizeModifiers would silently discard) or a meaningless fourth
// card once the three-card run limit is full.
function modifierDraftCandidateViable(key, week = G.week) {
  const committed = activeModifiers();
  if (!MODIFIER_DEFS[key] || committed.includes(key) || committed.length >= 3)
    return false;
  const committedGoalMultiplier = committed.reduce(
    (multiplier, modifierKey) =>
      multiplier *
      Number(
        modifierDef(modifierKey)?.goal ||
          modifierDef(modifierKey)?.penalty?.goal ||
          1,
      ),
    1,
  );
  const currentGoal = Math.max(0, Number(G.weeklyGoal) || 0);
  const baseGoal = currentGoal
    ? Math.max(1, Math.round(currentGoal / committedGoalMultiplier))
    : weeklyGoalForWeek(week);
  return modifierViability([...committed, key], {
    week,
    cash: G.cash,
    goal: baseGoal,
  }).viable;
}

function ensureModifierOffers(week = G.week) {
  G.modifierOffers = normalizeModifierOffers(G.modifierOffers).filter((key) =>
    modifierDraftCandidateViable(key, week),
  );
  if (G.modifierOffers.length === 3) return G.modifierOffers;
  const pool = modifierCardsForWeek(week).filter((key) =>
    modifierDraftCandidateViable(key, week),
  );
  G.modifierOffers = [];
  while (G.modifierOffers.length < 3 && pool.length) {
    const index = Math.floor(marketRng.random() * pool.length);
    G.modifierOffers.push(pool.splice(index, 1)[0]);
  }
  return G.modifierOffers;
}
function activeModifiers() {
  if (!difficultyRequiresTradeoffs()) return [];
  try {
    return G.modifiers && G.modifiers.length
      ? normalizeModifiers(G.modifiers)
      : [];
  } catch (_error) {
    return [];
  }
}
function difficultyRequiresTradeoffs() {
  return difficultyDef().requiresTradeoffs === true;
}
// Easy and Meh have no run trade-offs. Hard activates them from week 2, while
// Red Chip makes its legacy clauses live from the opening week.
function activeRunTerms() {
  if (!difficultyRequiresTradeoffs()) return [];
  let week = 1;
  try {
    week = G.week;
  } catch (_error) {
    return [];
  }
  if (!(week >= difficultyDef().termsStartWeek)) return [];
  const drafted = activeModifiers();
  return drafted.length ? drafted : normalizeRunTerms(G.runTerms);
}
function rollRunTerms() {
  const pool = Object.keys(RUN_TERM_DEFS);
  const picked = [];
  while (picked.length < 3 && pool.length) {
    const index = Math.floor(marketRng.random() * pool.length);
    picked.push(pool.splice(index, 1)[0]);
  }
  return picked;
}
function runTermTotal(property, fallback) {
  let activeTerms = [];
  // calculateWeeklyGoal is used while the initial G object is being built.
  // During that one call G is still in its temporal dead zone.
  try {
    activeTerms = activeRunTerms();
  } catch (_error) {
    return fallback;
  }
  const values = activeTerms
    .map((key) => activeTermDef(key)?.[property])
    .filter((value) => typeof value === "number");
  if (!values.length) return fallback;
  if (
    property === "goal" ||
    property.endsWith("Value") ||
    property === "packCost" ||
    property === "contract" ||
    property === "volatility"
  ) {
    return values.reduce((product, value) => product * value, 1);
  }
  return values.reduce((sum, value) => sum + value, 0);
}
function runTermBlocksPack(key) {
  return activeRunTerms().some((termKey) => {
    const def = activeTermDef(termKey) || {};
    return [...(def.blocks || []), ...(def.penalty?.blocks || [])].includes(
      key,
    );
  });
}
function recordPennypedia(penny) {
  G.pennypedia = normalizePennypedia(G.pennypedia);
  recordNormalizedPennypedia(penny);
  checkPennypediaMilestones(true);
}
function recordNormalizedPennypedia(penny) {
  const key = pennyTypeKey(penny);
  const now = Date.now();
  const old = G.pennypedia.entries[key] || {};
  const oldGrade = GRADES.findIndex((grade) => grade.name === old.bestGrade);
  const newGrade = GRADES.findIndex(
    (grade) => grade.name === (penny.grade && penny.grade.name),
  );
  G.pennypedia.entries[key] = {
    name: `${penny.year}${penny.mint ? ` ${penny.mint}` : ""}`,
    firstFoundAt: old.firstFoundAt || now,
    firstFoundWeek: old.firstFoundWeek || `W${G.week}D${G.day}`,
    bestGrade:
      old.bestGrade && oldGrade >= 0 && oldGrade <= newGrade
        ? old.bestGrade
        : penny.grade.name,
    bestValue: Math.max(
      Number(old.bestValue) || 0,
      penny.collectedValue || penny.value || 0,
    ),
    sourcePack: old.sourcePack || penny.sourcePack || "standard",
    error: markNames(penny).join(", ") || "None",
    count: Math.max(0, Number(old.count) || 0) + 1,
    lore:
      old.lore ||
      (penny.isRed
        ? "Raymond refuses to explain why it is warm."
        : penny.isKey
          ? "A date Raymond circles in every auction catalog."
          : pennyMarkCount(penny)
            ? "The Mint calls it damage. Raymond calls it inventory."
            : "One cent, several opinions, no guarantees."),
  };
  for (const specimen of PEDIA_CATALOG) {
    if (specimen.match(penny)) G.pennypedia.catalog[specimen.id] = true;
  }
}
function pennypediaCatalogCount() {
  G.pennypedia = normalizePennypedia(G.pennypedia);
  return PEDIA_CATALOG.reduce(
    (count, specimen) =>
      count + (G.pennypedia.catalog[specimen.id] === true ? 1 : 0),
    0,
  );
}
function pennypediaMilestoneProgress() {
  G.pennypedia = normalizePennypedia(G.pennypedia);
  const found = pennypediaCatalogCount();
  const next =
    PEDIA_MILESTONES.find(
      (milestone) => G.pennypedia.milestones[String(milestone.target)] !== true,
    ) || null;
  return { found, total: PEDIA_CATALOG.length, next };
}
function checkPennypediaMilestones(showToasts) {
  G.pennypedia = normalizePennypedia(G.pennypedia);
  const found = pennypediaCatalogCount();
  const awards = [];
  for (const milestone of PEDIA_MILESTONES) {
    const key = String(milestone.target);
    if (found < milestone.target || G.pennypedia.milestones[key] === true)
      continue;
    G.pennypedia.milestones[key] = true;
    awards.push({
      target: milestone.target,
      mastery: gainMasteryPoints(milestone.masteryPoints),
    });
  }
  if (showToasts && awards.length) {
    const earned = awards.reduce((sum, award) => sum + award.mastery, 0);
    const latest = awards[awards.length - 1];
    toast(
      `PENNYPEDIA MILESTONE: ${latest.target}/${PEDIA_CATALOG.length} specimens cataloged · +${earned} MP.`,
    );
  }
  if (awards.length) scheduleSave();
  return awards;
}
