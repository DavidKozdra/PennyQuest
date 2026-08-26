// Normalize permanent progression before any mastery, album, or Pennypedia
// rule reads it. Older saves can omit fields or contain values from retired
// schemas, so this module deliberately treats persisted data as untrusted.
function normalizePrestige(value) {
  const source = value && typeof value === "object" ? value : {};
  return Object.fromEntries(
    Object.keys(PRESTIGE_PERKS).map((key) => [
      key,
      Math.max(
        0,
        Math.min(PRESTIGE_PERKS[key].max, Math.floor(Number(source[key]) || 0)),
      ),
    ]),
  );
}
function normalizeAlbums(value) {
  const source = value && typeof value === "object" ? value : {};
  return Object.fromEntries(
    Object.keys(ALBUM_DEFS).map((key) => {
      const raw =
        source[key] && typeof source[key] === "object" ? source[key] : {};
      const legacyTier = raw.completed === true ? 3 : 0;
      const tier = Math.min(
        ALBUM_TIERS.length,
        Math.max(legacyTier, Math.floor(Number(raw.tier) || 0)),
      );
      return [key, { tier, completed: tier >= 3 }];
    }),
  );
}
function normalizePennypedia(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    entries: normalizeMap(source.entries),
    catalog: normalizeMap(source.catalog),
    milestones: normalizeMap(source.milestones),
  };
}
function normalizeRunTerms(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((key) => RUN_TERM_DEFS[key]))].slice(0, 3);
}
function normalizeModifiers(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((key) => MODIFIER_DEFS[key]))].slice(0, 3);
}
function normalizeModifierOffers(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((key) => MODIFIER_DEFS[key]))].slice(0, 3);
}
function normalizePackMastery(value) {
  const source = value && typeof value === "object" ? value : {};
  return Object.fromEntries(
    Object.keys(PACKS).map((key) => [
      key,
      Math.max(0, Math.floor(Number(source[key]) || 0)),
    ]),
  );
}
function normalizePackMasteryUpgrades(value) {
  const source = value && typeof value === "object" ? value : {};
  return Object.fromEntries(
    Object.keys(PACK_MASTERY_UPGRADES).map((key) => {
      const def = PACK_MASTERY_UPGRADES[key];
      const level = Math.max(0, Math.floor(Number(source[key]) || 0));
      return [key, def.max ? Math.min(def.max, level) : level];
    }),
  );
}
function normalizePackMasteryInvestments(value) {
  const source = value && typeof value === "object" ? value : {};
  return Object.fromEntries(
    Object.keys(PACKS).map((key) => [
      key,
      Math.max(
        0,
        Math.min(
          PACK_TRAINING_BASE_COSTS.length,
          Math.floor(Number(source[key]) || 0),
        ),
      ),
    ]),
  );
}
function packMasteryUpgradeLevel(key) {
  if (typeof G === "undefined") return 0;
  return Math.max(
    0,
    Number(G.packMasteryUpgrades && G.packMasteryUpgrades[key]) || 0,
  );
}
function earnedPackMasteryLevel(key) {
  if (typeof G === "undefined") return 0;
  const opened = Math.max(0, Number(G.packMastery && G.packMastery[key]) || 0);
  return PACK_MASTERY_THRESHOLDS.filter((target) => opened >= target).length;
}
function packMasteryInvestmentLevel(key) {
  if (typeof G === "undefined") return 0;
  return Math.max(
    0,
    Math.min(
      PACK_TRAINING_BASE_COSTS.length,
      Number(G.packMasteryInvestments && G.packMasteryInvestments[key]) || 0,
    ),
  );
}
function packMasteryLevel(key) {
  return earnedPackMasteryLevel(key) + packMasteryInvestmentLevel(key);
}
function packMasteryUpgradeHas(key) {
  return packMasteryUpgradeLevel(key) > 0;
}
// Every purchasable tree uses the same prerequisite vocabulary and evaluator.
// `requires` and `requiresAll` mean every named node; `requiresAny` means at
// least one. A string or an array is accepted so old saves/content stay valid.
function treeRequirementList(value) {
  if (Array.isArray(value)) return value.filter(Boolean);
  return value ? [value] : [];
}
function treeRequirements(def) {
  const source = def || {};
  return {
    all: treeRequirementList(
      source.requiresAll !== undefined ? source.requiresAll : source.requires,
    ),
    any: treeRequirementList(source.requiresAny),
  };
}
function treeRequirementsMet(def, levelFor) {
  if (!def || typeof levelFor !== "function") return false;
  const requirements = treeRequirements(def);
  return (
    requirements.all.every((key) => levelFor(key) > 0) &&
    (!requirements.any.length ||
      requirements.any.some((key) => levelFor(key) > 0))
  );
}
function treeRequirementText(def, definitions, rootText = "Root node") {
  const requirements = treeRequirements(def);
  const nameFor = (key) => (definitions[key] ? definitions[key].name : key);
  const all = requirements.all.map(nameFor);
  const any = requirements.any.map(nameFor);
  if (all.length && any.length)
    return `${all.join(" + ")} + (${any.join(" / ")})`;
  if (all.length) return all.join(" + ");
  if (any.length) return any.join(" / ");
  return rootText;
}
function treeConnectionAttrs(key, def, extra = "") {
  const requirements = treeRequirements(def);
  const connections = [...requirements.all, ...requirements.any].join(",");
  return `${extra} data-tree-key="${key}"${connections ? ` data-tree-requires="${connections}"` : ""}`;
}
function masteryUpgradeUnlocked(key) {
  const def = PACK_MASTERY_UPGRADES[key];
  return treeRequirementsMet(def, packMasteryUpgradeLevel);
}
function masteryUpgradeRedCost(def) {
  if (!def) return 0;
  if (Number(def.redCostFraction) > 0)
    return Math.max(1, Math.ceil(G.redPennies * Number(def.redCostFraction)));
  return Math.max(0, Math.floor(Number(def.redCost) || 0));
}
// MP cost escalates only for nodes that opt in with `costStep`/`costEvery`, so
// every other node keeps its flat price. RUBBER BANDS is uncapped, so its price
// has to climb or the last stacks are free money.
function masteryUpgradeCost(key) {
  const def = PACK_MASTERY_UPGRADES[key];
  if (!def) return 0;
  const base = Math.max(0, Math.floor(Number(def.cost) || 0));
  const step = Math.max(0, Math.floor(Number(def.costStep) || 0));
  const every = Math.max(1, Math.floor(Number(def.costEvery) || 0));
  const ratio = Number(def.costRatio) || 0;
  // Multiplicative curve for uncapped nodes whose effect compounds: a linear
  // price is free money by the tenth stack. The first stack costs `base`.
  if (ratio > 1)
    return Math.round(base * Math.pow(ratio, packMasteryUpgradeLevel(key)));
  if (!step) return base;
  return base + step * Math.floor(packMasteryUpgradeLevel(key) / every);
}
// STUDENT BANDS: each stack adds a 20% chance of a bonus MP on top of the one
// you just earned. Stacks roll independently rather than summing into a single
// capped chance, so stack 6+ reliably pays more than one bonus instead of
// flatlining at 100%.
function bonusMasteryPoints() {
  const stacks = packMasteryUpgradeLevel("studentBands");
  if (!stacks) return 0;
  const chance = PACK_MASTERY_UPGRADES.studentBands.bonusMpChance || 0;
  let bonus = 0;
  for (let i = 0; i < stacks; i += 1) {
    if (marketRng.random() < chance) bonus += 1;
  }
  return bonus;
}

// Charms scale with their usual logarithmic duplicate rule. Each equipped
// Mastery Dollar is an independent 10% roll; together they can add one MP
// to a mastery-point gain, never more than one from these items at once.
function masteryItemBonus(random = () => marketRng.random()) {
  const charmChance = Math.min(
    1,
    MASTERY_CHARM_BONUS_CHANCE * charmLogBonus("masteryCharm"),
  );
  const dollarCount = walletDollars().filter(
    (dollar) => dollar.type === "masteryDollar",
  ).length;
  const dollarMissChance = Math.pow(
    1 - MASTERY_DOLLAR_BONUS_CHANCE,
    dollarCount,
  );
  const chance = 1 - (1 - charmChance) * dollarMissChance;
  return random() < chance ? 1 : 0;
}

function gainMasteryPoints(amount, random = () => marketRng.random()) {
  const earned = Math.max(0, Math.floor(Number(amount) || 0));
  if (!earned) return 0;
  const total = earned + masteryItemBonus(random);
  G.packMasteryPoints =
    Math.max(0, Math.floor(Number(G.packMasteryPoints) || 0)) + total;
  return total;
}

function recordPackOpen(key, announce) {
  G.packMastery = normalizePackMastery(G.packMastery);
  const before = earnedPackMasteryLevel(key);
  G.packMastery[key] += 1;
  G.packMasteryPoints = Math.max(
    0,
    Math.floor(Number(G.packMasteryPoints) || 0),
  );
  // Only the drafted BANK MARKUP modifier promises doubled mastery points as
  // its reward; the legacy random run term of the same key is pure penalty
  // (60% pricier packs, no payoff), so it must not trigger this bonus.
  const masteryReward = activeModifiers().includes("bank_markup") ? 2 : 1;
  // Legacy contract: the unmodified baseline is one mastery point plus bonuses.
  // G.packMasteryPoints += 1 + bonusMasteryPoints();
  gainMasteryPoints(masteryReward + bonusMasteryPoints());
  const after = earnedPackMasteryLevel(key);
  const breakthrough = after > before;
  if (breakthrough) {
    // A mastery bar should culminate in something the player can immediately
    // choose to crack. This is deliberately one held copy, never an
    // auto-open: a rank-up creates a small “one more pack” moment without
    // adding another passive income loop.
    G.packs[key] = Math.max(0, Math.floor(Number(G.packs[key]) || 0)) + 1;
  }
  if (announce && breakthrough) {
    toast(
      `${PACKS[key].name} mastery: ${PACK_MASTERY_NAMES[after - 1]}. Odds, value and bank discount improved — one free ${PACKS[key].name} pack set aside.`,
    );
    play("win");
  }
  return breakthrough;
}
function trainSelectedPack(key) {
  if (!PACKS[key]) return;
  G.packMasteryInvestments = normalizePackMasteryInvestments(
    G.packMasteryInvestments,
  );
  const level = packMasteryInvestmentLevel(key);
  const cost = packTrainingCost(key, level);
  if (!cost || G.packMasteryPoints < cost) return;
  G.packMasteryPoints -= cost;
  G.packMasteryInvestments[key] = level + 1;
  play("buy");
  moneyBurst();
  toast(`${PACKS[key].name} trained to level ${level + 1}.`);
  scheduleSave();
  refreshAll();
}
function buyPackMasteryUpgrade(key) {
  const def = PACK_MASTERY_UPGRADES[key];
  if (!def) return;
  G.packMasteryUpgrades = normalizePackMasteryUpgrades(G.packMasteryUpgrades);
  const level = packMasteryUpgradeLevel(key);
  if ((def.max && level >= def.max) || !masteryUpgradeUnlocked(key)) return;
  const redCost = masteryUpgradeRedCost(def);
  const mpCost = masteryUpgradeCost(key);
  if (G.packMasteryPoints < mpCost || G.redPennies < redCost) return;
  G.packMasteryPoints -= mpCost;
  G.redPennies -= redCost;
  G.packMasteryUpgrades[key] = level + 1;
  if (key === "redGoalRisk") G.weeklyGoal = calculateCurrentWeeklyGoal();
  play("buy");
  if (redCost > 0) moneyBurst();
  toast(`${def.name} ${def.max ? "unlocked" : `stack ${level + 1}`}.`);
  scheduleSave();
  refreshAll();
}
