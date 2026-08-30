// Player-initiated economy actions. Each successful action owns its complete
// transaction: validate, mutate state, provide feedback, save, and repaint.
function buyDrink(full) {
  const d = full ? FULL_DRINK : HALF_DRINK;
  const cost = drinkCost(d);
  const energy = drinkEnergy(d);
  G.energy = normalizeEnergy();
  G.supplyUses = normalizeSupplyUses(G.supplyUses);
  if (
    G.cash < cost ||
    G.energy >= currentEnergyMax() ||
    !canUseCup() ||
    (full && !fullDrinkAvailable())
  )
    return false;
  const before = G.energy;
  G.cash -= cost;
  G.supplyUses.cups += 1;
  G.energy = normalizeEnergy(G.energy + energy);
  if (hasCharm("energyCharm") && rollRng.random() < ENERGY_CHARM_RETAIN_CHANCE)
    G.energy = normalizeEnergy(G.energy + 1);
  grantFreeRedDrinkPack();
  awardSmudgePenny("coffee");
  play("buy");
  toast(
    `${icon("drink")} ${full ? "FULL" : "HALF"} ENERGY DRINK: +${G.energy - before}${icon("energy")}`,
    { html: true },
  );
  scheduleSave();
  refreshAll();
  return true;
}

function buyGlizzy() {
  if (supplyUpgradeLevel("grizlyGrill") <= 0) {
    gsm.setState("run");
    return false;
  }
  G.supplyUses = normalizeSupplyUses(G.supplyUses);
  const cost = glizzyCost();
  const freeCredit = G.glizzyCredits > 0;
  if (
    !freeCredit &&
    (G.cash < cost || G.supplyUses.glizzies >= dailyGlizzyLimit())
  )
    return false;
  const before = G.energy;
  if (freeCredit) G.glizzyCredits -= 1;
  else G.cash -= cost;
  G.supplyUses.glizzies += 1;
  if (packMasteryUpgradeHas("glizzyGentry") && G.supplyUses.glizzies === 1) {
    G.glizzyCredits += 1;
  }
  if (!packMasteryUpgradeHas("suedForGlizzies")) G.noEnergyCapToday = true;
  if (packMasteryUpgradeHas("suedForGlizzies")) {
    G.pipes += Math.max(1, Math.round((G.printers || 0) * 0.2));
    awardSmudgePenny("glizzy lawsuit");
  } else {
    G.energy = normalizeEnergy(G.energy + glizzyEnergy());
    awardSmudgePenny("glizzy");
  }
  play("buy");
  moneyBurst();
  toast(
    packMasteryUpgradeHas("suedForGlizzies")
      ? `${icon("drink")} SUED FOR GLIZZIES: converted into pipes and smudge.`
      : `${icon("drink")} GRIZLY GLIZZY: +${G.energy - before}${icon("energy")} and no energy cap today.`,
    { html: true },
  );
  scheduleSave();
  refreshAll();
  return true;
}

function payDebtWithCash() {
  if (G.debt <= 0 || G.cash <= 0) return;
  const paid = Math.min(G.cash, G.debt);
  G.cash -= paid;
  G.debt -= paid;
  G.stats = normalizeStats(G.stats);
  G.stats.raymondPaidCents += paid;
  // Clearing the balance mid-week does NOT reset the loss streak — endWeek is
  // the sole authority on debtWeeks, so a cheap pre-Monday payoff can't dodge
  // the two-week loss. If the week genuinely ends clear, endWeek zeroes it.
  if (G.debt < 1) G.debt = 0;
  play("cash");
  moneyBurst();
  toast(
    G.debt > 0
      ? `Paid ${fmt$(paid)} debt. ${fmt$(G.debt)} still owed.`
      : `Debt cleared with ${fmt$(paid)} cash.`,
  );
  checkAchievements(true);
  scheduleSave();
  refreshAll();
}

function buyBedding(level) {
  const item = BEDDING_UPGRADES.find((entry) => entry.level === level);
  if (
    !item ||
    G.beddingLevel >= item.level ||
    G.week < item.unlockWeek ||
    G.cash < item.cost
  )
    return;
  G.cash -= item.cost;
  G.beddingLevel = item.level;
  refillEnergy();
  play("buy");
  moneyBurst();
  toast(
    `${escapeHtml(item.name)}: max energy is now ${item.energyMax}${icon("energy")}.`,
    { html: true },
  );
  scheduleSave();
  refreshAll();
}

function buyRedPackDailyAccess(currency) {
  if (G.redPackDaily || !packUnlocked("red") || packBuyingLocked())
    return false;
  if (currency === "red") {
    if (G.redPennies < RED_PACK_DAILY_RED_COST) return false;
    G.redPennies -= RED_PACK_DAILY_RED_COST;
  } else {
    if (G.cash < RED_PACK_DAILY_CASH_COST) return false;
    G.cash -= RED_PACK_DAILY_CASH_COST;
  }
  G.redPackDaily = true;
  play("buy");
  moneyBurst();
  toast(`${icon("redpenny2")} Red Packs are now available once per day.`, {
    html: true,
  });
  scheduleSave();
  refreshAll();
  return true;
}

// Press release. Cost escalates within the week. Once you have already run
// PRESS_RELEASE_RISK_AFTER of them, the market gets suspicious: each further
// release either dips copper 5% or pumps it 20%, averaging about +10%.
// (0.6 × +20% + 0.4 × -5% = +10%.)
const PRESS_RISK_PUMP_CHANCE = 0.6;
const PRESS_RISK_PUMP = 0.2;
const PRESS_RISK_DIP = -0.05;

function publishPressRelease() {
  const cost = pressReleaseCost();
  if (G.cash < cost) return;
  markMarketActionDiscountUsed();
  G.cash -= cost;
  G.pressReleasesThisWeek += 1;
  const pressBoost = packMasteryUpgradeHas("kuntsButton") ? 1.2 : 1;

  if (G.pressReleasesThisWeek > PRESS_RELEASE_RISK_AFTER) {
    const pump = marketRng.random() < PRESS_RISK_PUMP_CHANCE;
    const pct = (pump ? PRESS_RISK_PUMP : PRESS_RISK_DIP) * pressBoost;
    if (pump) G.marketPulse = Math.max(G.marketPulse, 2 + marketRng.int(0, 2));
    pushHype(G.hype * (1 + pct), "press");
    G.quote = pump
      ? "Another press release. Against all reason, copper went up again."
      : "The market has read four of these this week. It is no longer impressed.";
    toast(
      `${icon("megaphone")} PRESS RELEASE ${pump ? "HIT" : "BACKFIRED"} (${pump ? "+" : ""}${Math.round(pct * 100)}%): hype ${G.hype.toFixed(2)}x`,
      { html: true },
    );
    play(pump ? "cash" : "thud");
    if (pump) moneyBurst();
  } else {
    const success = marketRng.random() < 0.7;
    if (success) {
      const bump =
        (0.25 + marketRng.random() * 0.4) *
        (1 + prestigeLevel("marketLies") * 0.06) *
        pressBoost;
      G.marketPulse = Math.max(G.marketPulse, 3 + marketRng.int(0, 3));
      pushHype(
        Math.max(G.hype + bump, 1.35 + marketRng.random() * 0.35),
        "press",
      );
      G.quote =
        "Bull Stuff Marketing LLC says copper is the best buy. Somehow, people listened.";
      toast(
        `${icon("megaphone")} PRESS RELEASE HIT: copper hype ${G.hype.toFixed(2)}x`,
        { html: true },
      );
      play("cash");
      moneyBurst();
    } else {
      pushHype(G.hype + marketRng.random() * 0.08, "press");
      G.quote =
        "Bull Stuff Marketing LLC used too many exclamation marks. The market barely moved.";
      toast(
        `${icon("megaphone")} Press release fizzled. Copper twitched, then stared back.`,
        { html: true },
      );
      play("thud");
    }
  }
  scheduleSave();
  refreshAll();
}

// Higher investor relations firm. Almost always a modest pump; rarely it
// detonates and takes copper to the floor. (0.977 × +20% + 0.023 × -200%
// ≈ +15% expected.) The hype floor absorbs the negative multiplier.
const IR_FIRM_GOOD_CHANCE = 0.977;
const IR_FIRM_GOOD = 0.2;
const IR_FIRM_BAD = -2.0;

function hireIrFirm() {
  if (G.week < IR_FIRM_UNLOCK_WEEK) return;
  const cost = irFirmCost();
  if (G.cash < cost) return;
  markMarketActionDiscountUsed();
  G.cash -= cost;
  G.irFirmsThisWeek += 1;

  const good = marketRng.random() < IR_FIRM_GOOD_CHANCE;
  const pct = good ? IR_FIRM_GOOD : IR_FIRM_BAD;
  pushHype(G.hype * (1 + pct), "ir");
  if (good) {
    G.marketPulse = Math.max(G.marketPulse, 2 + marketRng.int(0, 3));
    G.quote =
      "The investor relations firm said nothing of substance, beautifully. Copper is up.";
    toast(`${icon("briefcase")} IR FIRM: +20% hype → ${G.hype.toFixed(2)}x`, {
      html: true,
    });
    play("cash");
    moneyBurst();
  } else {
    G.quote =
      "The investor relations firm went on television and told the truth. Copper has not recovered.";
    toast(
      `${icon("briefcase")} IR FIRM IMPLODED: hype collapsed to ${G.hype.toFixed(2)}x`,
      { html: true },
    );
    play("thud");
    shake();
    flash();
  }
  scheduleSave();
  refreshAll();
}

// Trump lies about copper. Unlocks after week 3. Same escalating weekly cost.
const TRUMP_PUMP_CHANCE = 0.75;

function buyTrumpLie() {
  if (G.week < TRUMP_UNLOCK_WEEK) return;
  const cost = trumpCost();
  if (G.cash < cost) return;
  markMarketActionDiscountUsed();
  G.cash -= cost;
  G.trumpsThisWeek += 1;

  if (marketRng.random() < TRUMP_PUMP_CHANCE) {
    const bump =
      (0.45 + marketRng.random() * 0.55) *
      (1 + prestigeLevel("marketLies") * 0.06);
    G.marketPulse = Math.max(G.marketPulse, 4 + marketRng.int(0, 3));
    pushHype(G.hype + bump, "trump");
    G.quote =
      "He held up a penny. He called it the greatest penny. Copper exploded.";
    toast(`🇺🇸 TRUMP LIED ABOUT COPPER: hype ${G.hype.toFixed(2)}x`);
    play("cash");
    moneyBurst();
  } else {
    pushHype(G.hype * 0.92, "trump");
    G.quote =
      "He got distracted halfway through and talked about a boat. Copper drifted down.";
    toast("🇺🇸 The copper line never came. Hype slipped.");
    play("thud");
  }
  scheduleSave();
  refreshAll();
}

function bailOutCost() {
  return Math.max(1, Math.ceil(G.debt / 2 / CASH_OUT_RATE));
}

function bailOut() {
  if (G.debt <= 0) return;
  const cost = bailOutCost();
  if (G.redPennies < cost) {
    toast(`Need ${icon("redpenny2")} ${cost} to bail out.`, { html: true });
    return;
  }
  if (
    !confirm(
      `Trade 🔴 ${cost} Red Pennies to clear your ${fmt$(G.debt)} debt? Raymond forgives the other half. He likes the red ones.`,
    )
  )
    return;
  G.redPennies -= cost;
  G.debt = 0;
  G.debtWeeks = 0;
  play("cash");
  moneyBurst();
  toast(
    `${icon("redpenny2")} DEBT CLEARED. Raymond pockets the reds and says nothing.`,
    { html: true },
  );
  scheduleSave();
  refreshAll();
}

function buyRecharge() {
  G.energy = normalizeEnergy();
  if (G.redPennies < RED_RECHARGE_COST || G.energy >= currentEnergyMax())
    return;
  G.redPennies -= RED_RECHARGE_COST;
  refillEnergy();
  awardSmudgePenny("recharge");
  play("buy");
  toast(
    `${icon("energy")} FULL RECHARGE for ${icon("redpenny2")} ${RED_RECHARGE_COST}.`,
    { html: true },
  );
  renderTopbar();
  renderShop();
  scheduleSave();
}

function buyPrinter() {
  const count = Math.max(0, G.printers || 0);
  const cost = printerCost(count);
  if (G.week < 2 || G.cash < cost) return;
  G.cash -= cost;
  G.printers = count + 1;
  play("buy");
  moneyBurst();
  toast(
    `${icon("printer")} ${G.printers} penny printer${G.printers === 1 ? "" : "s"}. ${printerPenniesPerDay()} pennies a night, ${PRINTER_PENNY_VALUE}¢ each.`,
    { html: true },
  );
  renderTopbar();
  renderShop();
  scheduleSave();
}

function buyPrinterTune() {
  const tune = Math.max(0, G.printerTune || 0);
  const cost = printerTuneCost(tune);
  if (G.week < 2 || G.printers <= 0 || G.cash < cost) return;
  G.cash -= cost;
  G.printerTune = tune + 1;
  play("buy");
  moneyBurst();
  toast(
    `${icon("printer")} Printers tuned to level ${G.printerTune}. ${printerPenniesPerDay()} pennies a night.`,
    { html: true },
  );
  renderTopbar();
  renderShop();
  scheduleSave();
}

function buyFactory() {
  if (!factoryUnlocked()) {
    toast(
      `Factories unlock after ${fmt$(FACTORY_UNLOCK_EARNED)} lifetime earned.`,
    );
    return;
  }
  const cost = factoryCost();
  if (G.cash < cost) return;
  G.cash -= cost;
  G.factories += 1;
  play("buy");
  moneyBurst();
  toast(`Factory online. Daily output: ${fmt$(factoryDailyIncome())}.`);
  scheduleSave();
  refreshAll();
}

function upgradeFactory() {
  if (G.factories <= 0) return;
  const cost = factoryUpgradeCost();
  if (G.cash < cost) return;
  G.cash -= cost;
  G.factoryLevel += 1;
  play("buy");
  moneyBurst();
  toast(
    `Factory upgrade ${G.factoryLevel}. Daily output: ${fmt$(factoryDailyIncome())}.`,
  );
  scheduleSave();
  refreshAll();
}

function buyMine() {
  if (!mineUnlocked()) {
    toast("Mines unlock after your first factory.");
    return;
  }
  const cost = mineCost();
  if (G.pipes < cost) return;
  G.pipes -= cost;
  G.mines += 1;
  play("buy");
  moneyBurst();
  toast(`Mine opened. Daily pipes: ${icon("pipe")} ${mineDailyPipes()}.`, {
    html: true,
  });
  scheduleSave();
  refreshAll();
}

function upgradeMine() {
  if (G.mines <= 0) return;
  const cost = mineUpgradeCost();
  if (G.pipes < cost) return;
  G.pipes -= cost;
  G.mineLevel += 1;
  play("buy");
  moneyBurst();
  toast(
    `Mine upgrade ${G.mineLevel}. Daily pipes: ${icon("pipe")} ${mineDailyPipes()}.`,
    { html: true },
  );
  scheduleSave();
  refreshAll();
}

function buyPrestige(key) {
  const perk = PRESTIGE_PERKS[key];
  if (!perk) return;
  G.prestige = normalizePrestige(G.prestige);
  const lvl = prestigeLevel(key);
  if (lvl >= perk.max) return;
  const cost = perk.cost(lvl);
  if (G.redPennies < cost) return;
  G.redPennies -= cost;
  G.prestige[key] = lvl + 1;
  if (key === "raymondCredit") G.weeklyGoal = calculateCurrentWeeklyGoal();
  play("buy");
  moneyBurst();
  toast(`${perk.name} level ${G.prestige[key]}.`);
  scheduleSave();
  refreshAll();
}

function buySupplyUpgrade(key) {
  const def = SUPPLY_UPGRADE_DEFS[key];
  if (!def) return;
  G.supplyUpgrades = normalizeSupplyUpgrades(G.supplyUpgrades);
  const level = supplyUpgradeLevel(key);
  if ((def.max && level >= def.max) || !supplyUpgradeUnlocked(key)) return;
  const cost = supplyUpgradeCost(key);
  if (G.cash < cost) return;
  G.cash -= cost;
  G.supplyUpgrades[key] = level + 1;
  play("buy");
  moneyBurst();
  toast(
    `${escapeHtml(def.name)} ${def.max ? "unlocked" : `stack ${G.supplyUpgrades[key]}`}.`,
  );
  scheduleSave();
  refreshAll();
}

function resetActiveIndustryState({ preserveUpgrades = false } = {}) {
  G.industryUpgrades = normalizeIndustryUpgrades(
    preserveUpgrades ? G.industryUpgrades : {},
  );
  G.energyOverflow = 0;
  G.printerParts = [];
  G.printerRig = Array.from({ length: PRINTER_RIG_SIZE }, () => null);
  G.printerScrap = 0;
  G.nextPrinterPartId = 1;
}

function resetRunConfirmation(red) {
  return `Walk away and reset? You keep purchased Tree upgrades, Red Pennies, Pennypedia and album tiers, gain 🔴 ${red}, and receive three new Raymond terms. Copper Draft permits, items, machines, run cash and collection reset.`;
}

function resetRun() {
  if (G.debt > 0) {
    toast(`Clear ${fmt$(G.debt)} debt before resetting.`);
    return false;
  }
  const red = redPenniesOnReset();
  if (!confirm(resetRunConfirmation(red))) return false;
  return performResetRun(red);
}

function requestResetRun(onReset) {
  if (G.debt > 0) {
    toast(`Clear ${fmt$(G.debt)} debt before resetting.`);
    return false;
  }
  const red = redPenniesOnReset();
  if (!confirm(resetRunConfirmation(red))) return false;
  transitionWithCurtains(() => {
    const didReset = performResetRun(red);
    if (didReset && typeof onReset === "function") onReset();
  });
  return true;
}

function performResetRun(red) {
  track("run_reset", {
    week: G.week,
    redGained: red,
    lifetimeCents: G.lifetimeEarned,
  });
  G.redPennies += red;
  G.cash = STARTING_CASH;
  G.debt = 0;
  G.debtWeeks = 0;
  G.lost = false;
  G.recoveryPlanPending = false;
  G.recoveryPlanClaimed = false;
  G.weeklyGoal = calculateWeeklyGoal(1);
  G.pipes = 0;
  G.crewUnlocked = false;
  G.pennyWorkers = [];
  G.nextWorkerId = 1;
  G.keyHuntStreak = 0;
  const packMemory = prestigeLevel("packMemory");
  G.packs = {
    standard: 3,
    lucky: packMemory >= 1 ? 1 : 0,
    premium: packMemory >= 2 ? 1 : 0,
    certified: 0,
    lawsuit: 0,
    estate: 0,
    bankbox: 0,
    mold: 0,
    auction: 0,
    red: 0,
    smudge: 0,
  };
  G.collection = [];
  G.setCounts = collectionModel.normalizeCollection({});
  colCache.rebuild();
  G.albums = normalizeAlbums(G.albums);
  G.pennypedia = normalizePennypedia(G.pennypedia);
  G.runTerms = rollRunTerms();
  G.modifiers = [];
  G.modifierOffers = [];
  G.modifierDraftPending = false;
  G.runVictory = false;
  G.overdrive = false;
  G.prestigeEligible = false;
  G.lastWeeklySummary = null;
  G.packMastery = normalizePackMastery(G.packMastery);
  G.runPerks = normalizeRunPerks({});
  G.supplyUpgrades = normalizeSupplyUpgrades(G.supplyUpgrades);
  resetActiveIndustryState({ preserveUpgrades: true });
  resetDailySupplies();
  G.draftOffers = [];
  G.draftPending = true;
  G.dailyLead = "";
  G.dailyLeadStamp = "";
  G.contracts = [];
  G.contractStats = {
    completed: 0,
    tier: 1,
    generatedWeek: 0,
    generatedDay: 0,
  };
  G.patternShift = normalizePatternShift({});
  G.patternShiftStreak = 0;
  G.stats = resetRunStats(G.stats);
  G.charms = normalizeCharms({});
  G.pendingCharmEffect = "";
  G.dollars = [];
  G.wallet = Array.from({ length: WALLET_SIZE }, () => null);
  G.nextItemId = 1;
  G.dollarTree = normalizeDollarTree(G.dollarTree);
  G.copperBucket = normalizeCopperBucket(G.copperBucket, Date.now());
  G.gumballRolls = 0;
  G.gumballHistory = [];
  G.gumballLastResult = null;
  G.gumballPity = false;
  G.upgrades = { magnifier: 0, gloves: 0, grader: 0, radar: 0 };
  G.bestFind = 0;
  G.totalOpened = 0;
  G.lifetimeEarned = 0;
  G.week = 1;
  G.day = 1;
  G.printers = 0;
  G.printerTune = 0;
  G.printerPennyRemainder = 0;
  G.factories = 0;
  G.factoryLevel = 0;
  G.mines = 0;
  G.mineLevel = 0;
  G.beddingLevel = 0;
  refillEnergy();
  // After the week reset — see the same note in startOverAfterLoss(). A prestige
  // reset always happens late in a run, so computing this first would give every
  // fresh run a goal inflated by the terms the player just walked away from.
  G.weeklyGoal = calculateWeeklyGoal(1);
  G.redPackDaily = false;
  G.redPackLastBought = { week: 0, day: 0 };
  G.redDrinkBonusLastGranted = { week: 0, day: 0 };
  G.freeCoffeeLastGranted = { week: 0, day: 0 };
  G.smudgeLastSeen = { week: 0, day: 0 };
  G.dollarValueBonus = 1;
  G.neverWorkLastGrant = { week: 0, day: 0 };
  G.glizzyCredits = 0;
  G.marketSupplyHidden = false;
  G.marketDirectionBet = null;
  G.marketDayStartHype = 1;
  G.marketActionDiscountLast = { week: 0, day: 0 };
  G.raymondDuelLastWeek = 0;
  G.raymondDuelPendingWeek = 0;
  G.raymondDuelGoalMultiplier = 1;
  G.raymondDuelLastResult = null;
  G.marketPulse = 0;
  G.marketSeason = "steady";
  G.hype = 1;
  G.marketWeekStartHype = 1;
  G.hypeHistory = Array.from({ length: HYPE_HISTORY_LEN }, () => 1);
  G.hypeSamples = [];
  ensureContracts(true);
  G.pressReleasesThisWeek = 0;
  G.trumpsThisWeek = 0;
  G.irFirmsThisWeek = 0;
  G.weekStats = {
    earned: 0,
    crewEarned: 0,
    opened: 0,
    rolls: 0,
    keys: 0,
    errors: 0,
    smudges: 0,
    best: 0,
    bestPack: "standard",
  };
  G.openRoll = null;
  G.current = null;
  processDollarTreeDaily();
  play("thud");
  flash();
  shake();
  toast(
    `${icon("redpenny2")} FRESH RUN. Raymond changed the terms. Tree upgrades, Red Pennies, Pennypedia and album tiers retained.`,
    { html: true },
  );
  scheduleSave();
  gsm.setState("counter");
  refreshAll();
  return true;
}

function startOverAfterLoss() {
  const settings = Object.assign({}, G.settings);
  G.difficulty = "meh";
  G.cash = STARTING_CASH;
  G.debt = 0;
  G.debtWeeks = 0;
  G.lost = false;
  G.recoveryPlanPending = false;
  G.recoveryPlanClaimed = false;
  G.weeklyGoal = calculateWeeklyGoal(1);
  G.shopVisited = false;
  G.treeVisited = false;
  G.crewVisited = false;
  G.autoCharmLastOpenedAt = Date.now();
  G.keyHuntStreak = 0;
  G.pipes = 0;
  G.crewUnlocked = false;
  G.pennyWorkers = [];
  G.nextWorkerId = 1;
  G.packs = {
    standard: 3,
    lucky: 0,
    premium: 0,
    certified: 0,
    lawsuit: 0,
    estate: 0,
    bankbox: 0,
    mold: 0,
    auction: 0,
    red: 0,
    smudge: 0,
  };
  G.collection = [];
  G.setCounts = collectionModel.normalizeCollection({});
  colCache.rebuild();
  G.albums = normalizeAlbums({});
  G.pennypedia = normalizePennypedia({});
  G.runTerms = rollRunTerms();
  G.modifiers = [];
  G.modifierOffers = [];
  G.modifierDraftPending = false;
  G.runVictory = false;
  G.overdrive = false;
  G.prestigeEligible = false;
  G.lastWeeklySummary = null;
  G.packMastery = normalizePackMastery({});
  G.packMasteryPoints = 0;
  G.packMasteryUpgrades = normalizePackMasteryUpgrades({});
  G.packMasteryInvestments = normalizePackMasteryInvestments({});
  resetActiveIndustryState();
  G.charms = normalizeCharms({});
  G.pendingCharmEffect = "";
  G.dollars = [];
  G.wallet = Array.from({ length: WALLET_SIZE }, () => null);
  G.nextItemId = 1;
  G.dollarTree = normalizeDollarTree({});
  G.copperBucket = normalizeCopperBucket({}, Date.now());
  G.gumballRolls = 0;
  G.gumballHistory = [];
  G.gumballLastResult = null;
  G.gumballPity = false;
  G.dollarValueBonus = 1;
  G.neverWorkLastGrant = { week: 0, day: 0 };
  G.runPerks = normalizeRunPerks({});
  G.supplyUpgrades = normalizeSupplyUpgrades({});
  resetDailySupplies();
  G.draftOffers = [];
  G.draftPending = true;
  G.dailyLead = "";
  G.dailyLeadStamp = "";
  G.upgrades = { magnifier: 0, gloves: 0, grader: 0, radar: 0 };
  G.bestFind = 0;
  G.totalOpened = 0;
  G.lifetimeEarned = 0;
  G.week = 1;
  G.day = 1;
  G.redPennies = 0;
  G.printers = 0;
  G.printerTune = 0;
  G.printerPennyRemainder = 0;
  G.factories = 0;
  G.factoryLevel = 0;
  G.mines = 0;
  G.mineLevel = 0;
  G.beddingLevel = 0;
  refillEnergy();
  // Must come after the week reset: calculateWeeklyGoal() takes the week as an
  // argument but its run-term multiplier reads the live G.week through
  // activeRunTerms(). Computed any earlier, a player who lost on week 3+ would
  // start the new run with the old run's terms still active and a 25% harder
  // week-1 goal than someone who lost on week 2.
  G.weeklyGoal = calculateWeeklyGoal(1);
  G.redPackDaily = false;
  G.redPackLastBought = { week: 0, day: 0 };
  G.redDrinkBonusLastGranted = { week: 0, day: 0 };
  G.freeCoffeeLastGranted = { week: 0, day: 0 };
  G.smudgeLastSeen = { week: 0, day: 0 };
  G.glizzyCredits = 0;
  G.marketSupplyHidden = false;
  G.marketDirectionBet = null;
  G.marketDayStartHype = 1;
  G.marketActionDiscountLast = { week: 0, day: 0 };
  G.raymondDuelLastWeek = 0;
  G.raymondDuelPendingWeek = 0;
  G.raymondDuelGoalMultiplier = 1;
  G.raymondDuelLastResult = null;
  G.marketPulse = 0;
  G.marketSeason = "steady";
  G.hype = 1;
  G.marketWeekStartHype = 1;
  G.hypeHistory = Array.from({ length: HYPE_HISTORY_LEN }, () => 1);
  G.hypeSamples = [];
  G.contracts = [];
  G.contractStats = {
    completed: 0,
    tier: 1,
    generatedWeek: 0,
    generatedDay: 0,
  };
  G.patternShift = normalizePatternShift({});
  G.patternShiftStreak = 0;
  G.prestige = normalizePrestige({});
  G.achievements = normalizeAchievements({});
  G.stats = normalizeStats({});
  G.pressReleasesThisWeek = 0;
  G.trumpsThisWeek = 0;
  G.irFirmsThisWeek = 0;
  G.weekStats = {
    earned: 0,
    crewEarned: 0,
    opened: 0,
    rolls: 0,
    keys: 0,
    errors: 0,
    smudges: 0,
    best: 0,
    bestPack: "standard",
  };
  G.openRoll = null;
  G.current = null;
  G.settings = settings;
  G.settings.tutorialSeen = false;
  play("thud");
  scheduleSave();
  hasSave = true;
  gsm.setState("intro");
  startIntro();
}

const QUOTE_COUNT = 9; // quote.0 .. quote.8 in the string table
setInterval(() => {
  const pulse = G.marketPulse > 0 ? 0.18 + marketRng.random() * 0.22 : 0;
  if (G.marketPulse > 0) G.marketPulse -= 1;
  const activity = 1 + marketActivityBonus();
  const noise =
    (marketRng.random() - 0.5) *
    2 *
    HYPE_NOISE *
    runTermTotal("volatility", 1) *
    activity;
  const reverted = G.hype + (HYPE_BASELINE - G.hype) * HYPE_REVERSION;
  pushHype(reverted + noise + pulse + (currentSeason().hypeDrift || 0));
  G.quoteIndex = Math.floor(marketRng.random() * QUOTE_COUNT);
  if (gsm.is("market") || gsm.is("shop") || gsm.is("crew")) refreshAll();
}, 8000);

// -------------------------------------------------------------------------
// Master loop: particles, sprites, typewriter, timer chip
