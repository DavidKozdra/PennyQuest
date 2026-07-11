  function normalizeRunPerks(value) {
    const source = value && typeof value === "object" ? value : {};
    return Object.fromEntries(Object.keys(COPPER_DRAFT_DEFS).map((key) => [key, Math.max(0, Math.floor(Number(source[key]) || 0))]));
  }
  function normalizeSupplyUpgrades(value) {
    const source = value && typeof value === "object" ? value : {};
    return Object.fromEntries(Object.keys(SUPPLY_UPGRADE_DEFS).map((key) => [key, Math.max(0, Math.floor(Number(source[key]) || 0))]));
  }
  function normalizeSupplyUses(value) {
    const source = value && typeof value === "object" ? value : {};
    return {
      cups: Math.max(0, Math.floor(Number(source.cups) || 0)),
      glizzies: Math.max(0, Math.floor(Number(source.glizzies) || 0)),
    };
  }
  function supplyUpgradeLevel(key) {
    return Math.max(0, Math.floor(Number(G.supplyUpgrades && G.supplyUpgrades[key]) || 0));
  }
  function cupUpgradeBonus() {
    return 1 + supplyUpgradeLevel("copperGrail") * 0.5;
  }
  function cupEnergyMult() {
    const bonus = cupUpgradeBonus();
    return 1 + supplyUpgradeLevel("koontzCups") * 0.2 * bonus + supplyUpgradeLevel("chenCup") * 0.4 * bonus;
  }
  function cupPriceMult() {
    return 1 + supplyUpgradeLevel("koontzCups") * 0.02 * cupUpgradeBonus();
  }
  function drinkEnergy(drink) {
    return Math.max(1, Math.round(drink.energy * cupEnergyMult()));
  }
  function drinkCost(drink) {
    return Math.max(1, Math.round(drink.cost * cupPriceMult()));
  }
  function dailyCupLimit() {
    const bonus = cupUpgradeBonus();
    let limit = BASE_DAILY_CUPS;
    limit += supplyUpgradeLevel("refillBottoms") * 2 * bonus;
    limit += supplyUpgradeLevel("gentryGoon") * 2 * bonus;
    if (supplyUpgradeLevel("cupPrinter") > 0) limit *= 1 + 1.5 * bonus;
    return Math.max(1, Math.floor(limit));
  }
  function dailyGlizzyLimit() {
    return BASE_DAILY_GLIZZIES + supplyUpgradeLevel("glizzyUpdates") + supplyUpgradeLevel("gentryGoon");
  }
  function glizzyCost() {
    return Math.max(1, Math.round(weeklyRent() * GLIZZY_GOAL_RATE));
  }
  function glizzyEnergy() {
    return Math.max(1, Math.round(currentEnergyMax() * (GLIZZY_ENERGY_RATE + supplyUpgradeLevel("glizzyUpdates") * 0.05)));
  }
  function canUseCup() {
    G.supplyUses = normalizeSupplyUses(G.supplyUses);
    return G.supplyUses.cups < dailyCupLimit();
  }
  function supplyUpgradeUnlocked(key) {
    const def = SUPPLY_UPGRADE_DEFS[key];
    return treeRequirementsMet(def, supplyUpgradeLevel);
  }
  function supplyUpgradeCost(key) {
    const def = SUPPLY_UPGRADE_DEFS[key];
    const level = supplyUpgradeLevel(key);
    if (!def) return 0;
    if (key === "copperGrail") return def.cost;
    return Math.round(def.cost * Math.pow(def.ratio || 1, level));
  }
  function resetDailySupplies() {
    G.supplyUses = { cups: 0, glizzies: 0 };
    G.noEnergyCapToday = false;
  }

  function nextDollarType() {
    const keys = Object.keys(DOLLAR_DEFS);
    return keys[Math.floor(itemRng.random() * keys.length)] || keys[0];
  }
  function rollDollarMarks() {
    const roll = itemRng.random();
    const count = roll < 0.25 ? 0 : roll < 0.85 ? 1 : 2;
    const marks = [];
    for (let index = 0; index < count; index += 1) {
      const pool = bonusMarkPool();
      const unused = pool.filter((mark) => !marks.some((owned) => owned.name === mark.name));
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
    const index = Math.max(0, Math.min(WALLET_SIZE - 1, Math.floor(Number(slot) || 0)));
    if (!G.dollars.some((dollar) => dollar.id === dollarId)) return false;
    G.wallet = G.wallet.map((current) => current === dollarId ? null : current);
    G.wallet[index] = dollarId;
    scheduleSave();
    return true;
  }
  function removeDollarFromWallet(slot) {
    G.wallet = normalizeWallet(G.wallet, G.dollars);
    const index = Math.max(0, Math.min(WALLET_SIZE - 1, Math.floor(Number(slot) || 0)));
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
    if (empty >= 0) G.wallet[empty] = dollar.id;
    return dollar;
  }
  function grantCharm(key) {
    if (!CHARM_DEFS[key]) return 0;
    G.charms = normalizeCharms(G.charms);
    G.charms[key] += 1;
    return G.charms[key];
  }
  function gumballOdds() {
    const rain = Math.min(5, dollarTreeLevel("makeItRain"));
    return {
      item: 0.50 - rain * 0.05,
      bundle: 0.20,
      dollar: 0.20 + rain * 0.05,
      nothing: 0.10,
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
    const pool = Object.keys(PACKS).filter((key) => packCurrency(key) === "cash" && packUnlocked(key));
    const choices = pool.length ? pool : ["standard"];
    const granted = [];
    for (let index = 0; index < GUMBALL_PACK_BUNDLE_SIZE; index += 1) {
      const key = choices[Math.floor(itemRng.random() * choices.length)] || "standard";
      G.packs[key] = (G.packs[key] || 0) + 1;
      granted.push(key);
    }
    return granted;
  }
  function rollGumball(forcedRoll) {
    if (G.packMasteryPoints < GUMBALL_COST_MP) return null;
    G.packMasteryPoints -= GUMBALL_COST_MP;
    G.gumballRolls = Math.max(0, Math.floor(Number(G.gumballRolls) || 0)) + 1;
    const outcome = gumballOutcomeForRoll(forcedRoll == null ? itemRng.random() : forcedRoll);
    let label = "Nothing. The machine keeps the MP.";
    if (outcome === "item") {
      const keys = Object.keys(CHARM_DEFS);
      const key = keys[Math.floor(itemRng.random() * keys.length)] || keys[0];
      const count = grantCharm(key);
      label = `${CHARM_DEFS[key].name}${count > 1 ? ` ×${count}` : ""}`;
    } else if (outcome === "bundle") {
      const packs = grantGumballPackBundle();
      const counts = packs.reduce((out, key) => Object.assign(out, { [key]: (out[key] || 0) + 1 }), {});
      label = Object.entries(counts).map(([key, count]) => `${PACKS[key].name} ×${count}`).join(" · ");
    } else if (outcome === "dollar") {
      const dollar = grantDollar();
      label = `${DOLLAR_DEFS[dollar.type].name}${dollar.marks.length ? ` · ${dollar.marks.map((mark) => mark.name).join(", ")}` : " · clean"}`;
    }
    const result = { outcome, label, week: G.week, day: G.day };
    G.gumballLastResult = result;
    G.gumballHistory = normalizeGumballHistory([result, ...normalizeGumballHistory(G.gumballHistory)]);
    play(outcome === "nothing" ? "thud" : outcome === "dollar" ? "jackpot" : "win");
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
    if (!dollarTreeHas("neverWorkAgain") || isToday(G.neverWorkLastGrant)) return false;
    G.neverWorkLastGrant = { week: G.week, day: G.day };
    G.packs.bankbox = (G.packs.bankbox || 0) + 5;
    toast(`${icon("briefcase")} NEVER WORK AGAIN: five free CEO packs arrived.`, { html: true });
    return true;
  }
  function packBuyingLocked() {
    return dollarTreeHas("neverWorkAgain");
  }
  function applyPrincessDollarAuto(pennies, rollSeed) {
    if (!hasWalletDollar("princess") || !Array.isArray(pennies) || !pennies.length) return false;
    const rng = new SeededStream((rollSeed >>> 0) ^ fnv1a("princess-dollar-auto"));
    const penny = pennies[Math.floor(rng.random() * pennies.length)];
    const added = addPennyMark(penny, randomBonusMark(rng, penny));
    if (added) balanceSmudgeRoll(pennies);
    return added;
  }
  function normalizeDraftOffers(value) {
    return Array.isArray(value) ? [...new Set(value.filter((key) => COPPER_DRAFT_DEFS[key]))].slice(0, 3) : [];
  }
  function runPerkLevel(key) {
    return Math.max(0, Number(G.runPerks && G.runPerks[key]) || 0);
  }
  function runPerkTotal(property) {
    // The initial weekly goal is calculated while G itself is being created.
    try {
      return Object.entries(COPPER_DRAFT_DEFS).reduce((total, [key, def]) => total + (Number(def[property]) || 0) * runPerkLevel(key), 0);
    } catch (_error) {
      return 0;
    }
  }
  function ensureDraftOffers() {
    G.draftOffers = normalizeDraftOffers(G.draftOffers);
    if (G.draftOffers.length === 3) return G.draftOffers;
    const pool = Object.keys(COPPER_DRAFT_DEFS);
    G.draftOffers = [];
    while (G.draftOffers.length < 3 && pool.length) {
      G.draftOffers.push(pool.splice(Math.floor(marketRng.random() * pool.length), 1)[0]);
    }
    return G.draftOffers;
  }
  // Raymond doesn't spring his clauses until week 3 — the early game stays clean.
  function activeRunTerms() {
    let week = 1;
    try { week = G.week; } catch (_error) { return []; }
    if (!(week >= TERMS_START_WEEK)) return [];
    return normalizeRunTerms(G.runTerms);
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
    try { activeTerms = activeRunTerms(); } catch (_error) { return fallback; }
    const values = activeTerms.map((key) => RUN_TERM_DEFS[key][property]).filter((value) => typeof value === "number");
    if (!values.length) return fallback;
    if (property === "goal" || property.endsWith("Value") || property === "packCost" || property === "volatility") {
      return values.reduce((product, value) => product * value, 1);
    }
    return values.reduce((sum, value) => sum + value, 0);
  }
  function runTermBlocksPack(key) {
    return activeRunTerms().some((termKey) => (RUN_TERM_DEFS[termKey].blocks || []).includes(key));
  }
  function recordPennypedia(penny) {
    G.pennypedia = normalizePennypedia(G.pennypedia);
    const key = pennyTypeKey(penny);
    const now = Date.now();
    const old = G.pennypedia.entries[key] || {};
    const oldGrade = GRADES.findIndex((grade) => grade.name === old.bestGrade);
    const newGrade = GRADES.findIndex((grade) => grade.name === (penny.grade && penny.grade.name));
    G.pennypedia.entries[key] = {
      name: `${penny.year}${penny.mint ? ` ${penny.mint}` : ""}`,
      firstFoundAt: old.firstFoundAt || now,
      firstFoundWeek: old.firstFoundWeek || `W${G.week}D${G.day}`,
      bestGrade: old.bestGrade && oldGrade >= 0 && oldGrade <= newGrade ? old.bestGrade : penny.grade.name,
      bestValue: Math.max(Number(old.bestValue) || 0, penny.collectedValue || penny.value || 0),
      sourcePack: old.sourcePack || penny.sourcePack || "standard",
      error: markNames(penny).join(", ") || "None",
      count: Math.max(0, Number(old.count) || 0) + 1,
      lore: old.lore || (penny.isRed ? "Raymond refuses to explain why it is warm." : penny.isKey ? "A date Raymond circles in every auction catalog." : pennyMarkCount(penny) ? "The Mint calls it damage. Raymond calls it inventory." : "One cent, several opinions, no guarantees."),
    };
    for (const specimen of PEDIA_CATALOG) {
      if (specimen.match(penny)) G.pennypedia.catalog[specimen.id] = true;
    }
  }
