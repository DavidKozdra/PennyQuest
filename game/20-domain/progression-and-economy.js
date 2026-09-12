// Cross-cutting progression models: achievements, albums, contracts, market
// values, workers, and boot state. Keep calculations pure where possible;
// state-changing orchestration belongs in game/70-systems/.
function normalizeAchievements(value) {
  const source = value && typeof value === "object" ? value : {};
  return Object.fromEntries(
    Object.keys(ACHIEVEMENT_DEFS).map((key) => {
      const raw =
        source[key] && typeof source[key] === "object" ? source[key] : {};
      return [
        key,
        {
          completed: raw.completed === true,
          completedAt: Math.max(0, Math.floor(Number(raw.completedAt) || 0)),
          rewardClaimed: raw.rewardClaimed === true,
        },
      ];
    }),
  );
}
function normalizeMap(value) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? Object.assign({}, value)
    : {};
}
function normalizeDebtPattern(value) {
  return Array.isArray(value)
    ? value.filter((entry) => entry === "debt" || entry === "clear").slice(-15)
    : [];
}
function normalizeStats(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    totalEarnedCents: Math.max(
      0,
      Math.floor(Number(source.totalEarnedCents) || G.lifetimeEarned || 0),
    ),
    raymondPaidCents: Math.max(
      0,
      Math.floor(Number(source.raymondPaidCents) || 0),
    ),
    crewEarnedCents: Math.max(
      0,
      Math.floor(Number(source.crewEarnedCents) || 0),
    ),
    redPenniesFound: Math.max(
      0,
      Math.floor(Number(source.redPenniesFound) || 0),
    ),
    leaderboardTopSeconds: Math.max(
      0,
      Math.min(60, Math.floor(Number(source.leaderboardTopSeconds) || 0)),
    ),
    tutorialCompletionsThisRun: Math.max(
      0,
      Math.floor(Number(source.tutorialCompletionsThisRun) || 0),
    ),
    packTypesOpenedThisRun: normalizeMap(source.packTypesOpenedThisRun),
    packSamplesClaimedThisRun: normalizeMap(source.packSamplesClaimedThisRun),
    uniquePennyTypesLifetime: normalizeMap(source.uniquePennyTypesLifetime),
    debtAlternationPattern: normalizeDebtPattern(source.debtAlternationPattern),
    cutThroatRaymondWin: source.cutThroatRaymondWin === true,
    welcomeRollUsed: source.welcomeRollUsed === true,
    firstBigFindTracked: source.firstBigFindTracked === true,
  };
}
function resetRunStats(stats) {
  const keepLifetime = normalizeStats(stats);
  return Object.assign({}, keepLifetime, {
    tutorialCompletionsThisRun: 0,
    packTypesOpenedThisRun: {},
    packSamplesClaimedThisRun: {},
    debtAlternationPattern: [],
    cutThroatRaymondWin: false,
  });
}
function pennyTypeKey(p) {
  return [
    p.year || "",
    p.mint || "P",
    (p.grade && p.grade.name) || "",
    markNames(p).join("+") || "",
    (p.authenticator && p.authenticator.name) || "",
    p.isKey ? "key" : "common",
    p.isRed ? "red" : "normal",
  ].join("|");
}
function debtAlternationDebtCount(pattern = G.stats.debtAlternationPattern) {
  let expect = "debt";
  let debtCount = 0;
  for (const outcome of pattern) {
    if (outcome !== expect) {
      debtCount = outcome === "debt" ? 1 : 0;
      expect = outcome === "debt" ? "clear" : "debt";
      continue;
    }
    if (outcome === "debt") debtCount += 1;
    expect = outcome === "debt" ? "clear" : "debt";
  }
  return debtCount;
}
function achievementProgress(key) {
  const stats = normalizeStats(G.stats);
  const def = ACHIEVEMENT_DEFS[key];
  if (!def) return { value: 0, target: 1, complete: false, label: "0/1" };
  let value = 0;
  if (key === "two_yachts_money") value = stats.raymondPaidCents;
  else if (key === "every_penny_family")
    value = debtAlternationDebtCount(stats.debtAlternationPattern);
  else if (key === "monkey_business") value = stats.crewEarnedCents;
  else if (key === "foley_rich") value = stats.totalEarnedCents;
  else if (key === "every_penny")
    value = Object.keys(stats.uniquePennyTypesLifetime).length;
  else if (key === "pack")
    value = Object.keys(stats.packTypesOpenedThisRun).filter(
      (packKey) => PACKS[packKey],
    ).length;
  else if (key === "teaching_you") value = stats.tutorialCompletionsThisRun;
  else if (key === "cut_throat_new_york")
    value = stats.cutThroatRaymondWin ? 1 : 0;
  else if (key === "redshit_losers") value = stats.redPenniesFound;
  else if (key === "king_of_copper") value = stats.leaderboardTopSeconds;
  const target = Math.max(1, Number(def.target) || 1);
  return {
    value,
    target,
    complete: value >= target,
    label: `${Math.min(value, target).toLocaleString()} / ${target.toLocaleString()}`,
  };
}
function achievementMasteryReward(key) {
  return Math.max(
    0,
    Math.floor(
      Number(ACHIEVEMENT_DEFS[key] && ACHIEVEMENT_DEFS[key].masteryPoints) || 0,
    ),
  );
}
function checkAchievements(showToasts) {
  G.achievements = normalizeAchievements(G.achievements);
  G.stats = normalizeStats(G.stats);
  let changed = false;
  for (const key of Object.keys(ACHIEVEMENT_DEFS)) {
    const achievement = G.achievements[key];
    let unlocked = false;
    if (!achievement.completed && achievementProgress(key).complete) {
      achievement.completed = true;
      achievement.completedAt = Date.now();
      changed = true;
      unlocked = true;
    }
    if (!achievement.completed || achievement.rewardClaimed) continue;
    const reward = gainMasteryPoints(achievementMasteryReward(key));
    achievement.rewardClaimed = true;
    changed = true;
    if (showToasts && unlocked)
      toast(
        `<div class="achievement-toast-kicker">${icon("trophy")} ACHIEVEMENT UNLOCKED ${icon("trophy")}</div><div class="achievement-toast-title">${escapeHtml(ACHIEVEMENT_DEFS[key].title)}</div><div class="achievement-toast-reason"><span>COMPLETED</span>${escapeHtml(ACHIEVEMENT_DEFS[key].requirement)}</div>${reward ? `<div class="achievement-toast-reward">+${reward} MASTERY POINTS</div>` : ""}`,
        { html: true, className: "toast-achievement", duration: 7000 },
      );
    else if (showToasts && reward)
      toast(
        `Achievement reward claimed: ${ACHIEVEMENT_DEFS[key].title} · +${reward} MP.`,
      );
  }
  if (changed) scheduleSave();
}
function prestigeLevel(key) {
  try {
    return Math.max(0, Math.floor(Number(G.prestige && G.prestige[key]) || 0));
  } catch (_e) {
    return 0;
  }
}
// The week that, once banked, opens the crew. crewUnion buys it a week earlier
// per rank, down to the floor. Save migration and week-end must agree on this.
function crewUnlockWeek() {
  return Math.max(
    CREW_UNLOCK_MIN_WEEK,
    CREW_UNLOCK_AFTER_WEEK - prestigeLevel("crewUnion"),
  );
}
function albumMemoryMult() {
  return 1 + prestigeLevel("albumMemory") * 0.08;
}
function pennyMatches(p, match) {
  if (!p || !match) return false;
  const year = Number(p.baseYear || p.year);
  if (match.yearMin != null && !(year >= match.yearMin)) return false;
  if (match.yearMax != null && !(year <= match.yearMax)) return false;
  if (match.copper && !p.isCopper) return false;
  if (match.red && !p.isRed) return false;
  if (match.key && !p.isKey) return false;
  if (match.redOrKey && !p.isRed && !p.isKey) return false;
  if (match.error && pennyMarkCount(p) === 0) return false;
  if (match.goodError && !pennyMarks(p).some((mark) => !mark.bad)) return false;
  if (match.rareError && !pennyMarks(p).some((mark) => mark.rare)) return false;
  if (match.grade && (!p.grade || p.grade.name !== match.grade)) return false;
  if (match.minGradeIndex != null) {
    const idx = GRADES.findIndex((g) => g.name === (p.grade && p.grade.name));
    if (idx < 0 || idx > match.minGradeIndex) return false;
  }
  if (
    match.authenticated &&
    (!p.authenticator || p.authenticator.name === "Raw / Unverified")
  )
    return false;
  if (
    match.minValue != null &&
    Math.max(p.collectedValue || 0, p.value || 0) < match.minValue
  )
    return false;
  return true;
}
// ---------------------------------------------------------------------------
// Incremental collection cache.
//
// Album progress and the "avg roll" stat used to be recomputed by scanning the
// whole collection on every render/collect — O(albums × slots × collection)
// per penny, i.e. O(n²) over a run. Instead we keep running tallies: a count
// per album slot and a value sum, updated by +1/-1 as pennies enter or leave.
// albumProgress() and the avg stat then read O(1)/O(slots) tallies.
//
// Flat slot list drives the tallies. `key` is "album/slotId".
const ALBUM_SLOTS = [];
for (const albumKey of Object.keys(ALBUM_DEFS)) {
  for (const slot of ALBUM_DEFS[albumKey].slots) {
    ALBUM_SLOTS.push({
      key: `${albumKey}/${slot.id}`,
      album: albumKey,
      id: slot.id,
      match: slot.match,
    });
  }
}
const colCache = {
  slotCounts: Object.create(null), // "album/slotId" -> count
  valueSum: 0, // Σ collectedValue over the collection
  // Fold one penny into the tallies. sign=+1 to add, -1 to remove.
  apply(p, sign) {
    for (const s of ALBUM_SLOTS) {
      if (pennyMatches(p, s.match))
        this.slotCounts[s.key] = (this.slotCounts[s.key] || 0) + sign;
    }
    this.valueSum +=
      sign * (p.collectedValue != null ? p.collectedValue : p.value || 0);
  },
  // Full recompute from G.collection — used on load, reset, and bulk edits.
  rebuild() {
    this.slotCounts = Object.create(null);
    this.valueSum = 0;
    for (const p of G.collection) this.apply(p, 1);
  },
};

function albumProgress(albumKey) {
  const def = ALBUM_DEFS[albumKey];
  if (!def) return { complete: false, slots: [] };
  const slots = def.slots.map((slot) => {
    const have = colCache.slotCounts[`${albumKey}/${slot.id}`] || 0;
    return Object.assign({}, slot, { have, done: have >= slot.count });
  });
  const earnedTier = ALBUM_TIERS.reduce(
    (earned, tier, index) =>
      slots.every(
        (slot) => slot.have >= Math.ceil(slot.count * tier.requirement),
      )
        ? index + 1
        : earned,
    0,
  );
  return { complete: earnedTier >= 3, earnedTier, slots };
}
function refreshAlbumCompletion(showToasts) {
  G.albums = normalizeAlbums(G.albums);
  for (const key of Object.keys(ALBUM_DEFS)) {
    const progress = albumProgress(key);
    const previousTier = G.albums[key].tier || 0;
    if (progress.earnedTier > previousTier) {
      G.albums[key].tier = progress.earnedTier;
      G.albums[key].completed = progress.earnedTier >= 3;
      if (showToasts)
        toast(
          `${ALBUM_DEFS[key].name}: ${ALBUM_TIERS[progress.earnedTier - 1].name} tier. Permanent reward upgraded.`,
        );
    }
  }
}
function albumBonuses() {
  refreshAlbumCompletion(false);
  const out = {
    value: 0,
    keyChance: 0,
    redChance: 0,
    errorValue: 0,
    goalDiscount: 0,
  };
  for (const key of Object.keys(ALBUM_DEFS)) {
    const tier = (G.albums[key] && G.albums[key].tier) || 0;
    if (!tier) continue;
    const bonus = ALBUM_DEFS[key].bonus || {};
    const tierMult = ALBUM_TIERS[tier - 1].reward;
    for (const [bonusKey, amount] of Object.entries(bonus))
      out[bonusKey] =
        (out[bonusKey] || 0) + amount * tierMult * albumMemoryMult();
  }
  return out;
}
function currentSeason() {
  return MARKET_SEASONS[G.marketSeason] || MARKET_SEASONS.steady;
}
function rollMarketSeason() {
  const weights = [
    ["steady", 28],
    [
      "boom",
      18 +
        Math.min(12, G.pressReleasesThisWeek * 2 + prestigeLevel("marketLies")),
    ],
    ["zinc", 13],
    ["convention", 16 + Math.min(8, G.contractStats.tier || 1)],
    [
      "crackdown",
      13 + Math.max(0, G.trumpsThisWeek + G.irFirmsThisWeek - 1) * 3,
    ],
    ["redweek", 12 + Math.min(10, G.redPennies)],
  ];
  const total = weights.reduce((sum, entry) => sum + entry[1], 0);
  let pick = marketRng.random() * total;
  for (const [key, weight] of weights) {
    pick -= weight;
    if (pick <= 0) return key;
  }
  return "steady";
}
function packUnlockWeek(key) {
  const pk = PACKS[key];
  if (!pk) return Infinity;
  const earlyCertified =
    key === "certified" &&
    activeRunTerms().some(
      (term) => modifierDef(term)?.reward?.certifiedUnlockWeeks,
    );
  const auctionWeek =
    key === "auction"
      ? activeRunTerms().reduce(
          (earliest, term) =>
            Math.min(
              earliest,
              Number(modifierDef(term)?.reward?.auctionUnlockWeek) || Infinity,
            ),
          Infinity,
        )
      : Infinity;
  const normalWeekNeed = Math.max(
    1,
    pk.unlockWeek - prestigeLevel("packMemory") - (earlyCertified ? 1 : 0),
  );
  return Math.min(normalWeekNeed, auctionWeek);
}
function packUnlocked(key) {
  const pk = PACKS[key];
  if (runTermBlocksPack(key)) return false;
  const weekNeed = packUnlockWeek(key);
  if (!pk || G.week < weekNeed) return false;
  if (
    pk.unlockAlbum &&
    !(G.albums[pk.unlockAlbum] && G.albums[pk.unlockAlbum].completed) &&
    prestigeLevel("packMemory") < 2
  )
    return false;
  if (
    pk.unlockContractTier &&
    (G.contractStats.completed || 0) < pk.unlockContractTier &&
    prestigeLevel("packMemory") < 3
  )
    return false;
  return true;
}
// Every pack tier hands you one free sample the week it unlocks — Raymond lets
// you taste what you just earned. One per pack per run, no expiry, which is
// what keeps the Pack achievement reachable across the whole run.
function packSampleAvailable(key) {
  if (!PACKS[key] || !packUnlocked(key)) return false;
  return !(
    G.stats &&
    G.stats.packSamplesClaimedThisRun &&
    G.stats.packSamplesClaimedThisRun[key]
  );
}
function packSampleOffered(key) {
  return packSampleAvailable(key);
}
function packLockLabel(key) {
  const pk = PACKS[key];
  if (!pk) return "Locked";
  if (runTermBlocksPack(key)) return "Blocked by this run's terms";
  return PACK_UNLOCK_LABELS[key] || `Unlocks week ${packUnlockWeek(key)}`;
}
function packCost(key) {
  const pk = PACKS[key] || PACKS.standard;
  // BREAK THE GAME BUTTON deliberately converts Red Packs from red currency
  // to their enormous cash capstone price. Check that override before the
  // normal non-cash early return, or the currency changes while the $0.02
  // ticket accidentally survives.
  if (key === "red" && packMasteryUpgradeHas("breakTheGame"))
    return Math.max(1, Math.round(RED_PREMIUM_COST * 500000));
  if (pk.currency !== "cash") return pk.cost;
  const seasonMult = currentSeason().packCost || 1;
  // Certified is a high-risk goal tool, not an unconditional money printer.
  // Its ticket stays close to its goal-relative payout and its 40-energy
  // weight limits a day to one deliberate slab plus a small side route.
  const goalScaledBase =
    key === "certified"
      ? Math.max(pk.cost, Math.round(weeklyRent() * CERTIFIED_GOAL_COST_RATE))
      : key === "lawsuit"
        ? Math.max(pk.cost, Math.round(weeklyRent() * LAWSUIT_GOAL_COST_RATE))
        : pk.cost;
  const memoryDiscount = Math.max(0.75, 1 - prestigeLevel("packMemory") * 0.03);
  const draftDiscount = Math.max(0.55, 1 - runPerkTotal("packDiscount"));
  const masteryDiscount = Math.max(0.8, 1 - packMasteryLevel(key) * 0.025);
  const princessDiscount = Math.max(
    0.5,
    1 - PACK_PRINCESS_CHARM_DISCOUNT * charmLogBonus("packPrincessCharm"),
  );
  const moldDiscount =
    key === "mold"
      ? activeRunTerms().reduce(
          (mult, term) => mult * (Number(modifierDef(term)?.moldPackCost) || 1),
          1,
        )
      : 1;
  const copperGodDiscount = packMasteryUpgradeHas("copperGod") ? 0.95 : 1;
  const difficultyCost = difficultyDef().packCostMult;
  return Math.max(
    1,
    Math.round(
      goalScaledBase *
        seasonMult *
        memoryDiscount *
        draftDiscount *
        masteryDiscount *
        moldDiscount *
        copperGodDiscount *
        princessDiscount *
        runTermTotal("packCost", 1) *
        copperRouteMultiplier("packCost") *
        difficultyCost,
    ),
  );
}
function packCurrency(key) {
  if (key === "red" && packMasteryUpgradeHas("breakTheGame")) return "cash";
  return (PACKS[key] || PACKS.standard).currency;
}
function packEconomyReport(key, context = {}) {
  const pack = PACKS[key] || PACKS.standard;
  const week = Math.max(
    1,
    Math.floor(Number(context.week) || (typeof G === "undefined" ? 1 : G.week)),
  );
  const goal = Math.max(1, Number(context.goal) || weeklyGoalForWeek(week));
  const modifierPackCost = Number(context.modifierPackCost) || 1;
  const baseCost =
    key === "certified"
      ? Math.max(pack.cost, Math.round(goal * CERTIFIED_GOAL_COST_RATE))
      : key === "lawsuit"
        ? Math.max(pack.cost, Math.round(goal * LAWSUIT_GOAL_COST_RATE))
        : pack.cost;
  const cost = Math.max(1, Math.round(baseCost * modifierPackCost));
  const ratio = Number(pack.expectedReturnRatio) || 1;
  return {
    id: key,
    role: pack.role || "route",
    cost,
    expectedValue: Math.round(cost * ratio),
    returnRatio: ratio,
    variance: Number(pack.variance) || 0,
    energyCost: Number(pack.energy) || 0,
    dailyOpeningLimit: Math.max(
      1,
      Math.floor(
        (Number(context.energy) || ENERGY_MAX) /
          Math.max(1, Number(pack.energy) || 1),
      ),
    ),
    weeklyGoal: goal,
  };
}
function simulateHeadlessBalance(options = {}) {
  const week = Math.max(1, Math.floor(Number(options.week) || 3));
  const energy = Math.max(1, Number(options.energy) || ENERGY_MAX);
  const modifierPackCost = Number(options.modifierPackCost) || 1;
  const packs = Object.keys(PACKS).map((key) =>
    packEconomyReport(key, { week, energy, modifierPackCost }),
  );
  const normal = packs.filter((pack) =>
    ["standard", "premium", "lucky", "mold", "estate", "bankbox"].includes(
      pack.id,
    ),
  );
  const median = normal.length
    ? normal.reduce((sum, pack) => sum + pack.returnRatio, 0) / normal.length
    : 1;
  const weeklyOpenings = Math.max(
    1,
    Math.floor((energy * DAYS_PER_WEEK) / Math.max(1, PACKS.standard.energy)),
  );
  const weeklyIncome = Math.round(
    STARTING_CASH +
      3 * PACKS.standard.cost +
      weeklyOpenings * PACKS.standard.cost * median,
  );
  const goalPayment = calculateWeeklyGoal(week);
  return {
    week,
    packs,
    weeklyOpenings,
    weeklyIncome,
    goalPayment,
    medianReturnRatio: Number(median.toFixed(3)),
    reachable: weeklyIncome >= goalPayment * 0.85,
  };
}
// The real energy price of cracking a pack. ELECTRIC RUBBER BANDS shaves 15%
// per stack off it, floored at 1 so a pack is never literally free to open.
// Every affordability check, batch-size calculation and UI label reads this
// rather than PACKS[key].energy, or the discount would apply on the spend but
// not on the "TOO TIRED" gate that decides whether you may spend at all.
function packEnergyCost(key) {
  const pk = PACKS[key] || PACKS.standard;
  const base = Math.max(0, Number(pk.energy) || 0);
  if (!base) return 0;
  const stacks = packMasteryUpgradeLevel("electricBands");
  const def = PACK_MASTERY_UPGRADES.electricBands;
  const discount = stacks
    ? Math.min(0.95, stacks * (def.bandEnergyDiscount || 0))
    : 0;
  return Math.max(
    1,
    Math.round(base * (1 - discount) * copperRouteMultiplier("packEnergy")),
  );
}
function energySpent(amount) {
  const cost = Math.max(0, Math.floor(Number(amount) || 0));
  // Retention is an energy outcome, not part of pack generation. Keeping it
  // off the roll stream means equipping the charm cannot secretly reroll the
  // contents of every pack the player cracks.
  if (
    cost > 0 &&
    hasCharm("energyCharm") &&
    energyRng.random() < ENERGY_CHARM_RETAIN_CHANCE
  )
    return Math.max(0, cost - 1);
  return cost;
}

function minimumOwnedPackEnergy() {
  const costs = Object.keys(PACKS)
    .filter((key) => (G.packs[key] || 0) > 0 && packEnergyCost(key) > 0)
    .map((key) => packEnergyCost(key));
  return costs.length ? Math.min(...costs) : packEnergyCost("standard");
}
function redPackChanceMult() {
  return packMasteryUpgradeHas("redPackOdds") ? 2 : 1;
}
function redPackBaseValueBonus() {
  let value = 0;
  if (packMasteryUpgradeHas("redValue1")) value += 200;
  if (packMasteryUpgradeHas("redValue2")) value += 1000;
  return value;
}
function redPackValueMult() {
  let mult = 1;
  if (packMasteryUpgradeHas("redValue3")) mult *= 1.02;
  if (packMasteryUpgradeHas("redGoalRisk") && G.debt <= 0) mult *= 1.1;
  return mult;
}
function redPackDollarAdjust(value) {
  const n = Math.round(Number(value) || 0);
  if (!packMasteryUpgradeHas("redDollar")) return n;
  if (n > 0) return n * 10;
  if (n < 0) return n + 1000;
  return 0;
}
function redDollarGain(value) {
  const n = Math.round(Number(value) || 0);
  if (!packMasteryUpgradeHas("redDollar")) return n;
  return n >= 0 ? n * 10 : n + 1000;
}
function redPennyValueMult(count = G.redPennies) {
  const red = Math.max(0, Number(count) || 0);
  const debtSafe =
    packMasteryUpgradeHas("redGoalRisk") && G.debt <= 0 ? 0.1 : 0;
  return (
    (1 +
      Math.min(0.35, red * 0.002) +
      Math.min(0.35, Math.log1p(red) * 0.025) +
      debtSafe) *
    redPackValueMult()
  );
}
function redDollarValueMult() {
  return hasWalletDollar("redDollar") ? 1.2 : 1;
}
function dollarPennyValueMultiplier(penny) {
  let mult = Number(G.dollarValueBonus) === 1.5 ? 1.5 : 1;
  if (hasWalletDollar("smudgeDollar") && penny && penny.isCopper) {
    mult *=
      1 + Math.max(0, Number(G.weekStats && G.weekStats.smudges) || 0) * 0.01;
  }
  if (
    dollarTreeHas("neverWorkAgain") &&
    penny &&
    penny.sourcePack === "bankbox"
  )
    mult *= 3;
  return mult;
}
function finalPennyValue(penny) {
  if (penny.fixedValue) {
    const base = Math.round(
      (Number(penny.value) || 0) * (penny.isRed ? redDollarValueMult() : 1),
    );
    const dollarAdjusted =
      base > 0 ? Math.round(base * dollarPennyValueMultiplier(penny)) : base;
    return redPackDollarAdjust(dollarAdjusted);
  }
  const season = currentSeason();
  const albums = albumBonuses();
  let mult = G.hype * redPennyValueMult() * season.value;
  mult *= 1 + prestigeLevel("copperBlood") * 0.05 + (albums.value || 0);
  if (!penny.isCopper && season.zincValue) mult *= season.zincValue;
  if (
    season.rawPenalty &&
    penny.authenticator &&
    penny.authenticator.name === "Raw / Unverified"
  )
    mult *= season.rawPenalty;
  if (
    season.authBonus &&
    penny.authenticator &&
    penny.authenticator.name !== "Raw / Unverified"
  )
    mult *= season.authBonus;
  if (pennyMarkCount(penny) > 0) mult *= 1 + (albums.errorValue || 0);
  if (pennyMarkCount(penny) > 0) mult *= 1 + runTermTotal("errorValue", 0);
  mult *= penny.isCopper
    ? runTermTotal("copperValue", 1) * 1.1
    : runTermTotal("zincValue", 1);
  mult *= runTermTotal("value", 1);
  const isRaw =
    penny.authenticator && penny.authenticator.name === "Raw / Unverified";
  mult *= isRaw ? runTermTotal("rawValue", 1) : runTermTotal("authValue", 1);
  if (isRaw) mult *= 1 + runPerkTotal("rawValue");
  if (pennyMarkCount(penny) > 0) mult *= 1 + runPerkTotal("errorValue");
  mult *= 1 + runPerkTotal("value");
  const masteryPower = 1 + runPerkTotal("masteryPower");
  mult *=
    1 + packMasteryLevel(penny.sourcePack || "standard") * 0.025 * masteryPower;
  mult *= copperRouteMultiplier("keyValue", penny);
  mult *= dollarPennyValueMultiplier(penny);
  return Math.max(1, redPackDollarAdjust(Math.round(penny.value * mult)));
}
// The opening curve gives the player time to learn the loop across four
// hand-tuned rungs. From week 5 on, quotas double with the game's larger
// pack, item, and industry options:
// $50, $50, $250, $600, $5,000, $10,000, $20,000.
function weeklyGoalForWeek(week) {
  const w = Math.max(1, Math.floor(Number(week) || 1));
  if (w === 1) return FIRST_WEEK_GOAL;
  if (w === 2) return WEEKLY_GOAL_WEEK_TWO;
  if (w === 3) return WEEKLY_GOAL_WEEK_THREE;
  if (w === 4) return WEEKLY_GOAL_WEEK_FOUR;
  return Math.min(
    Number.MAX_SAFE_INTEGER,
    Math.round(
      WEEKLY_GOAL_WEEK_FIVE_BASE * Math.pow(WEEKLY_GOAL_LATE_GROWTH, w - 5),
    ),
  );
}
function calculateWeeklyGoal(week) {
  const w = Math.max(1, Math.floor(Number(week) || 1));
  const baseGoal = weeklyGoalForWeek(w);
  let albumDiscount = 0;
  try {
    albumDiscount = albumBonuses().goalDiscount || 0;
  } catch (_e) {
    albumDiscount = 0;
  }
  const discount = Math.min(
    0.6,
    prestigeLevel("raymondCredit") * 0.03 +
      albumDiscount +
      runPerkTotal("goalDiscount"),
  );
  const masteryBoost = packMasteryUpgradeHas("redGoalRisk") ? 2 : 1;
  const dollarGoalMult = dollarTreeHas("neverWorkAgain") ? 0.95 : 1;
  const adjusted = Math.round(
    baseGoal *
      (1 - discount) *
      runTermTotal("goal", 1) *
      masteryBoost *
      dollarGoalMult,
  );
  // The base curve itself enforces the week-six $10,000 rung. Applying that
  // same value as a post-discount floor made Raymond Credit and album rewards
  // do literally nothing in a neutral late-game run despite their promises.
  const resolved = Math.min(Number.MAX_SAFE_INTEGER, Math.max(1, adjusted));
  return Math.min(
    Number.MAX_SAFE_INTEGER,
    Math.max(1, Math.round(resolved * difficultyDef().goalMult)),
  );
}
function activeRaymondDuelGoalMultiplier() {
  return Math.max(1, Math.min(2, Number(G.raymondDuelGoalMultiplier) || 1));
}
function calculateCurrentWeeklyGoal() {
  return Math.min(
    Number.MAX_SAFE_INTEGER,
    Math.max(
      1,
      Math.round(
        calculateWeeklyGoal(G.week) * activeRaymondDuelGoalMultiplier(),
      ),
    ),
  );
}
function nextWorkerIdFrom(workers) {
  return (workers || []).reduce(
    (max, worker) => Math.max(max, (Number(worker.id) || 0) + 1),
    1,
  );
}
function crewPackKeys() {
  return Object.keys(PACKS).filter(
    (key) => packCurrency(key) === "cash" && packUnlocked(key),
  );
}
function grantDebtReliefPack() {
  const choices = crewPackKeys();
  const key = choices.length
    ? choices[Math.floor(marketRng.random() * choices.length)]
    : "standard";
  G.packs[key] = (G.packs[key] || 0) + 1;
  return key;
}
function normalizePennyWorkers(workers) {
  if (!Array.isArray(workers)) return [];
  const usedIds = new Set();
  return workers.map((raw, index) => {
    let id = Math.max(1, Math.floor(finiteNumber(raw && raw.id, index + 1)));
    while (usedIds.has(id)) id += 1;
    usedIds.add(id);
    const packKey =
      PACKS[raw && raw.packKey] && packCurrency(raw.packKey) === "cash"
        ? raw.packKey
        : "standard";
    const savedEnergy = Number(raw && raw.energy);
    return {
      id,
      name: String(raw && raw.name ? raw.name : `Penny Monkey ${id}`).slice(
        0,
        24,
      ),
      enabled: !raw || raw.enabled !== false,
      packKey,
      budget: Math.max(0, Math.floor(Number(raw && raw.budget) || 0)),
      energy: Math.max(
        0,
        Math.min(
          workerMaxEnergy(),
          Number.isFinite(savedEnergy)
            ? Math.floor(savedEnergy)
            : workerMaxEnergy(),
        ),
      ),
      earned: Math.round(finiteNumber(raw && raw.earned, 0)),
      opened: Math.max(0, Math.floor(Number(raw && raw.opened) || 0)),
      packsOpened: Math.max(0, Math.floor(Number(raw && raw.packsOpened) || 0)),
      xp: Math.max(0, Math.floor(Number(raw && raw.xp) || 0)),
      specialization: WORKER_SPECS[raw && raw.specialization]
        ? raw.specialization
        : "",
      preset: WORKER_PRESETS[raw && raw.preset] ? raw.preset : "safe",
    };
  });
}
function effectiveWorkerUpgrades(worker) {
  const up = Object.assign(
    { pipeBonus: 0, workerValue: 0, redBonus: 0 },
    G.upgrades,
  );
  const preset = WORKER_PRESETS[worker && worker.preset];
  if (preset) {
    up.radar += preset.radar || 0;
    up.magnifier += preset.magnifier || 0;
    up.redBonus = (up.redBonus || 0) + (preset.redBonus || 0);
    // Presets advertise their expected value bonus in the crew UI. Keep it
    // on the live collector too, rather than letting the projection promise
    // income a monkey can never earn.
    up.workerValue =
      (up.workerValue || 0) +
      Math.max(0, (Number(preset.expectedValueMult) || 1) - 1);
  }
  const spec = WORKER_SPECS[worker && worker.specialization];
  if (spec && spec.apply) spec.apply(up, worker);
  return up;
}
function projectedWorkerEconomy(worker) {
  const source = worker || {};
  const key = PACKS[source.packKey] ? source.packKey : "standard";
  const cost = workerPackCost(key);
  const energy = packEnergyCost(key);
  const profile = PACKS[key] || PACKS.standard;
  const preset = WORKER_PRESETS[source.preset] || WORKER_PRESETS.safe;
  // A worker discount changes what their budget spends, never what is inside
  // the pack. Basing this estimate on `workerPackCost()` made Monkey Luck
  // look like it lowered a monkey's income. Use the pack's value reference
  // instead, then layer on the worker-only payout effects the real collector
  // applies after opening.
  const valueReference = packEconomyReport(key, {
    week: G.week,
    goal: weeklyRent(),
  }).cost;
  const upgrades = effectiveWorkerUpgrades(source);
  const workerValue =
    key === "certified" || key === "lawsuit"
      ? 1
      : (1 + Math.max(0, Number(upgrades.workerValue) || 0)) *
        monkeyLuckWorkerValueMult() *
        (hasCharm("bananaCharm") ? 1 + BANANA_CHARM_EFFICIENCY : 1);
  const expectedPayout = Math.max(
    1,
    Math.round(
      valueReference *
        (Number(profile.expectedReturnRatio) || 1) *
        workerValue *
        runTermTotal("crewIncome", 1),
    ),
  );
  return {
    packKey: key,
    dailyCost: cost,
    energyUse: energy,
    expectedPayout,
    breakEvenPacks: Math.max(1, Math.ceil(cost / expectedPayout)),
    netPerPack: expectedPayout - cost,
  };
}
function currentEnergyMax() {
  const upgrade = BEDDING_UPGRADES.find(
    (item) => item.level === G.beddingLevel,
  );
  const purchasedMax = upgrade ? upgrade.energyMax : ENERGY_MAX;
  // ENERGY CRUNCH compresses the normal bar, but makes purchased bedding
  // materially stronger. Scale only the bought portion so it remains a
  // tradeoff rather than turning the baseline energy into free power.
  const energyUpgradeMult = activeRunTerms().reduce(
    (mult, term) =>
      mult * (Number(modifierDef(term)?.reward?.energyUpgrade) || 1),
    1,
  );
  const base =
    difficultyDef().energyMax +
    Math.max(0, purchasedMax - ENERGY_MAX) * energyUpgradeMult +
    runPerkTotal("energy");
  return Math.max(1, Math.round(base * runTermTotal("energyMax", 1)));
}
function normalizeEnergy(value = G.energy) {
  const max = currentEnergyMax();
  const n = Number(value);
  const raw = Number.isFinite(n) ? n : max;
  // Carried energy may start a day above the normal cap. It can be spent, but
  // it cannot be topped up further unless today's normal no-cap effect is on.
  const carriedCap =
    hasCharm("energyCharm") && Number(G.energy) > max ? Number(G.energy) : max;
  const cap = G.noEnergyCapToday ? Math.max(max, raw) : carriedCap;
  // SUPER ENERGY MAN feeds on the energy this clamp is about to throw away.
  // Banking it here catches every source: drinks, glizzies, coffee, beer.
  if (industryUpgradeHas("superEnergyMan") && raw > cap) {
    G.energyOverflow = Math.max(0, Number(G.energyOverflow) || 0) + (raw - cap);
  }
  return Math.max(0, Math.min(raw, cap));
}
function energyCharmCarryover(value = G.energy) {
  if (!hasCharm("energyCharm")) return 0;
  return Math.max(
    0,
    Math.floor((Number(value) - currentEnergyMax()) * ENERGY_CHARM_CARRY_RATE),
  );
}
function refillEnergy(carryover = 0) {
  G.energy =
    currentEnergyMax() + Math.max(0, Math.floor(Number(carryover) || 0));
}
function setNextDayDollarBonus(endedWithFullEnergy) {
  G.dollarValueBonus =
    hasWalletDollar("allWork") && endedWithFullEnergy ? 1.5 : 1;
}
function redPackAvailable() {
  const last = G.redPackLastBought || { week: 0, day: 0 };
  if (G.redPackDaily) return last.week !== G.week || last.day !== G.day;
  return last.week !== G.week;
}
function redPackLimitLabel() {
  return G.redPackDaily ? "once per day" : "once per week";
}
function redPackCooldownLabel() {
  return G.redPackDaily ? "available tomorrow" : "available next week";
}
function todayStamp() {
  return `${G.week}:${G.day}`;
}
function isToday(stamp) {
  return stamp && stamp.week === G.week && stamp.day === G.day;
}
function grantFreeRedDrinkPack() {
  if (!packMasteryUpgradeHas("freeRedDrinkPack")) return false;
  if (isToday(G.redDrinkBonusLastGranted)) return false;
  G.redDrinkBonusLastGranted = { week: G.week, day: G.day };
  G.packs.red = (G.packs.red || 0) + 1;
  toast(`${icon("redpenny2")} Free Red Pack from your drink.`, { html: true });
  return true;
}
function recentSmudgeSeen() {
  const last = G.smudgeLastSeen || { week: 0, day: 0 };
  if (!last.week) return false;
  const currentStamp =
    (Math.max(1, G.week) - 1) * DAYS_PER_WEEK + Math.max(1, G.day);
  const lastStamp =
    (Math.max(1, last.week) - 1) * DAYS_PER_WEEK + Math.max(1, last.day);
  return currentStamp - lastStamp <= 7;
}
function freeCoffeeDailyLimit() {
  return 3 + packMasteryUpgradeLevel("coffeePunchCard");
}
function grantFreeCoffee(source, markAutoGrant = false) {
  if (!packMasteryUpgradeHas("freeCoffee")) return false;
  G.supplyUses = normalizeSupplyUses(G.supplyUses);
  if (G.supplyUses.freeCoffees >= freeCoffeeDailyLimit()) return false;
  const heal = Math.max(1, Math.round(currentEnergyMax() * 0.25));
  const before = G.energy;
  G.energy = normalizeEnergy(G.energy + heal);
  if (G.energy <= before) return false;
  G.supplyUses.freeCoffees += 1;
  if (markAutoGrant) G.freeCoffeeLastGranted = { week: G.week, day: G.day };
  awardSmudgePenny("coffee");
  play("buy");
  toast(
    `${icon("drink")} Free coffee ${G.supplyUses.freeCoffees}/${freeCoffeeDailyLimit()}${source ? ` (${source})` : ""}: +${G.energy - before}${icon("energy")}`,
    { html: true },
  );
  scheduleSave();
  refreshAll();
  return true;
}
// BEER BOY: hiring a monkey is cause for celebration. No once-per-day gate --
// the gate is that hires already cost pipes.
function grantBeerBoyDrink() {
  if (!industryUpgradeHas("beerBoy")) return false;
  const before = G.energy;
  G.energy = normalizeEnergy(G.energy + drinkEnergy(HALF_DRINK));
  if (G.energy <= before) return false;
  awardSmudgePenny("beer boy");
  toast(
    `${icon("drink")} DRINK DRINK DRINK — Beer Boy pours you one: +${G.energy - before}${icon("energy")}`,
    { html: true },
  );
  return true;
}
// DOCTOR GENIUS MONKEYS: "Apes strong together." Level the crew's budgets so a
// broke monkey can still buy a pack instead of idling while another hoards.
function balanceCrewBudgets() {
  if (!industryUpgradeHas("doctorGenius")) return false;
  const crew = G.pennyWorkers.filter((worker) => worker.enabled);
  if (crew.length < 2) return false;
  const pot = crew.reduce(
    (sum, worker) => sum + Math.max(0, Number(worker.budget) || 0),
    0,
  );
  if (pot <= 0) return false;
  const share = Math.floor(pot / crew.length);
  let remainder = pot - share * crew.length;
  for (const worker of crew) {
    worker.budget = share + (remainder-- > 0 ? 1 : 0);
  }
  // Doctor Genius keeps the team liquid without asking the player to babysit
  // idle cash. Anything above two projected pack costs is reclaimed to the
  // main wallet after the minimum operating float has been reserved.
  let reclaimed = 0;
  for (const worker of crew) {
    const reserve = projectedWorkerEconomy(worker).dailyCost * 2;
    const excess = Math.max(0, worker.budget - reserve);
    worker.budget -= excess;
    reclaimed += excess;
  }
  if (reclaimed > 0) G.cash += reclaimed;
  return true;
}
// A smudge award is a real Smudge Mark penny, not a separate currency: it goes
// through collectPenny so it pays cash, lands in the pennypedia, and refreshes
// smudgeLastSeen like any other find. Standing alone it has no companions, so
// the SMUDGE_COMPANION_BONUS never applies and it prices at its own base.
function awardSmudgePenny(source) {
  if (!packMasteryUpgradeHas("suedForGlizzies")) return false;
  // Index 0 of a smudge pack is a guaranteed Smudge Mark (index < SMUDGE_GUARANTEED).
  const seed = rollRng.int(1, 2 ** 31 - 1);
  const kept = collectPenny(
    generatePenny(seed, 0, G.upgrades, false, "smudge"),
  );
  if (source)
    toast(
      `${icon("drink")} Smudge Mark from ${source} — ${fmt$(kept.value)}.`,
      { html: true },
    );
  return true;
}
function maybeAutoCoffee(source) {
  if (!packMasteryUpgradeHas("freeCoffee")) return false;
  if (isToday(G.freeCoffeeLastGranted)) return false;
  if (G.energy > currentEnergyMax() * 0.15) return false;
  return grantFreeCoffee(source || "auto", true);
}
function contractRewardMult() {
  // Modifier cards that name contracts must pay out on the actual generated
  // reward. Keeping this here (rather than only in card copy) makes the
  // higher quota from Raymond's Share a real build decision.
  return (
    currentSeason().contract *
    (1 + Math.min(0.5, (G.contractStats.tier - 1) * 0.04)) *
    runTermTotal("contract", 1)
  );
}
// Contract titles were originally stored as readable English strings. Keep
// that save-compatible identity, and map it to display copy at the boundary
// so every new counter cue remains localized.
const CONTRACT_TITLE_KEYS = Object.freeze({
  "Old Copper Buyer": "oldCopperBuyer",
  "Error Dealer": "errorDealer",
  "Mint Snob": "mintSnob",
  "Raymond's Zinc Scheme": "zincScheme",
  "Museum Clerk": "museumClerk",
  "Slab Collector": "slabCollector",
  "Red Penny Whisperer": "redWhisperer",
});
function contractTitle(contract) {
  const raw =
    typeof contract === "string" ? contract : contract && contract.title;
  const key = CONTRACT_TITLE_KEYS[String(raw || "")];
  return key ? t(`contract.${key}`) : String(raw || "");
}
function contractPool() {
  const tier = Math.max(1, G.contractStats.tier || 1);
  return [
    {
      title: "Old Copper Buyer",
      req: { copper: true, yearMax: 1982 },
      count: 8 + tier * 2,
      reward: { cash: 250 + tier * 120 },
    },
    {
      title: "Error Dealer",
      req: { error: true },
      count: 2 + Math.floor(tier / 2),
      reward: { cash: 500 + tier * 180, hype: 0.04 },
    },
    {
      title: "Mint Snob",
      req: { minGradeIndex: 1 },
      count: 5 + tier,
      reward: { cash: 420 + tier * 160 },
    },
    {
      title: "Raymond's Zinc Scheme",
      req: { copper: false },
      count: 20 + tier * 5,
      reward: { cash: 300 + tier * 130, pipes: tier >= 3 ? 1 : 0 },
    },
    {
      title: "Museum Clerk",
      req: { key: true },
      count: 1,
      reward: { cash: 1500 + tier * 450, red: tier >= 3 ? 1 : 0 },
    },
    {
      title: "Slab Collector",
      req: { authenticated: true },
      count: 6 + tier,
      reward: { cash: 700 + tier * 220 },
    },
    {
      title: "Red Penny Whisperer",
      req: { red: true },
      count: Math.max(1, Math.floor(tier / 3)),
      reward: { cash: 1000 + tier * 300, red: 1 },
    },
  ].filter((c) =>
    c.req.key
      ? G.week >= 2
      : c.req.red
        ? G.redPennies > 0 || G.week >= 3
        : true,
  );
}
function makeContract(seed, index) {
  const rng = new SeededStream(
    ((seed >>> 0) + index * 7919) ^ fnv1a("contracts"),
  );
  const pool = contractPool();
  const base = pool[Math.floor(rng.random() * pool.length)] || pool[0];
  const reward = Object.assign({}, base.reward);
  if (reward.cash)
    reward.cash = Math.round(
      reward.cash * (0.85 + rng.random() * 0.35) * contractRewardMult(),
    );
  const tier = Math.max(1, Math.floor(Number(G.contractStats.tier) || 1));
  return {
    id: `${G.week}-${G.day}-${index}-${Math.floor(rng.random() * 1e6)}`,
    title: base.title,
    req: base.req,
    count: base.count,
    reward,
    masteryReward: Math.min(
      CONTRACT_MASTERY_MP_MAX,
      1 + Math.floor((tier - 1) / 3),
    ),
    pinned: false,
    pinnedDays: 0,
  };
}
function ensureContracts(force) {
  G.contractStats = Object.assign(
    { completed: 0, tier: 1, generatedWeek: 0, generatedDay: 0 },
    G.contractStats || {},
  );
  if (
    !force &&
    G.contractStats.generatedWeek === G.week &&
    G.contractStats.generatedDay === G.day
  )
    return;
  const seed =
    (G.week * 1009 + G.day * 9176 + (G.contractStats.completed || 0) * 37) >>>
    0;
  // A single pinned buyer carries into the next board. Each overnight hold
  // raises its cash payout, turning a readable contract into a deliberate
  // collection target instead of a disposable chore.
  const held = G.contracts
    .filter((contract) => contract && contract.pinned)
    .slice(0, 1)
    .map((contract) => {
      const pinnedDays = Math.min(
        CONTRACT_PIN_MAX_DAYS,
        (Number(contract.pinnedDays) || 0) + 1,
      );
      const reward = Object.assign({}, contract.reward);
      if (reward.cash && pinnedDays > (Number(contract.pinnedDays) || 0)) {
        reward.cash = Math.round(reward.cash * (1 + CONTRACT_PIN_DAILY_BONUS));
      }
      return Object.assign({}, contract, { pinned: true, pinnedDays, reward });
    });
  G.contracts = [
    ...held,
    ...Array.from({ length: Math.max(0, 3 - held.length) }, (_, i) =>
      makeContract(seed, i + held.length),
    ),
  ];
  G.contractStats.generatedWeek = G.week;
  G.contractStats.generatedDay = G.day;
}
// The modifier draft appears after a new week's board is first generated.
// Rebuild only the unpinned offers once the player makes that choice, so
// payout modifiers (especially Raymond's Share) apply immediately without
// double-advancing an overnight-pinned buyer.
function refreshContractsForRunTerms() {
  ensureContracts(false);
  const held = G.contracts
    .filter((contract) => contract && contract.pinned)
    .slice(0, 1);
  const seed =
    (G.week * 1009 + G.day * 9176 + (G.contractStats.completed || 0) * 37) >>>
    0;
  G.contracts = [
    ...held,
    ...Array.from({ length: Math.max(0, 3 - held.length) }, (_, i) =>
      makeContract(seed, i + held.length),
    ),
  ];
  return G.contracts;
}
function pinContract(id) {
  ensureContracts(false);
  const contract = G.contracts.find((entry) => entry.id === id);
  if (!contract) return false;
  const wasPinned = !!contract.pinned;
  for (const entry of G.contracts) entry.pinned = false;
  contract.pinned = !wasPinned;
  toast(
    contract.pinned
      ? `${contractTitle(contract)} pinned for tomorrow. Hold it overnight for +${Math.round(CONTRACT_PIN_DAILY_BONUS * 100)}% cash.`
      : `${contractTitle(contract)} released back to today's board.`,
  );
  play("pop");
  scheduleSave();
  refreshAll();
  return true;
}
function contractMatches(p, req) {
  if (req.copper === false && p.isCopper) return false;
  return pennyMatches(p, req);
}
function contractProgress(contract) {
  return G.collection.reduce(
    (sum, p) => sum + (contractMatches(p, contract.req) ? 1 : 0),
    0,
  );
}
function contractSettlementReward(contract, settlement = "cash") {
  const reward = normalizeContractReward(contract && contract.reward);
  if (settlement !== "mastery") return reward;
  const mastery = Math.min(
    CONTRACT_MASTERY_MP_MAX,
    Math.max(1, Math.floor(Number(contract && contract.masteryReward) || 1)),
  );
  return Object.assign({}, reward, {
    cash: Math.floor(reward.cash * CONTRACT_MASTERY_CASH_RATE),
    mastery,
  });
}
function completeContract(id, settlement = "cash") {
  ensureContracts(false);
  const contract = G.contracts.find((c) => c.id === id);
  if (!contract || contractProgress(contract) < contract.count) return;
  let remaining = contract.count;
  const kept = [];
  for (const p of G.collection) {
    if (remaining > 0 && contractMatches(p, contract.req)) {
      remaining -= 1;
      continue;
    }
    kept.push(p);
  }
  G.collection = kept;
  rebuildSetCounts();
  const reward = contractSettlementReward(contract, settlement);
  if (reward.cash) G.cash += redDollarGain(reward.cash);
  if (reward.red) G.redPennies += redDollarGain(reward.red);
  if (reward.pipes) G.pipes += redDollarGain(reward.pipes);
  if (reward.hype) pushHype(G.hype + reward.hype, "reward");
  const masteryAwarded = reward.mastery ? gainMasteryPoints(reward.mastery) : 0;
  G.contractStats.completed += 1;
  G.contractStats.tier = 1 + Math.floor(G.contractStats.completed / 3);
  G.contracts = G.contracts.filter((c) => c.id !== id);
  // A board cannot regenerate until tomorrow, so removing its last buyer is
  // a real daily clear rather than something a player can farm by refreshing
  // the panel. One small MP keeps contracts connected to pack progression.
  const swept = G.contracts.length === 0;
  const sweepMp = swept ? gainMasteryPoints(1) : 0;
  const masteryNote = masteryAwarded ? ` · +${masteryAwarded} MP banked.` : "";
  toast(
    swept
      ? `BUYER BOARD SWEPT: ${contractTitle(contract)} turned in${masteryNote} · +${sweepMp} MP.`
      : `Contract complete: ${contractTitle(contract)}.${masteryNote}`,
  );
  play("cash");
  moneyBurst();
  scheduleSave();
  refreshAll();
  return true;
}
function rebuildSetCounts() {
  let next = collectionModel.normalizeCollection({});
  for (const p of G.collection)
    next = collectionModel.applyDelta(next, [
      { cardId: setCardIdFor(p), count: 1 },
    ]);
  G.setCounts = next;
  colCache.rebuild();
  refreshAlbumCompletion(false);
}
// No ceiling — hype can run as hot as the market lets it. Floor stays so a
// bad streak can't zero out your finds.
//
// hypeHistory stays the bare number ring every other caller reads. hypeSamples
// runs alongside it carrying a timestamp and the purchase that caused the move,
// which is what lets the speculation chart plot a real time axis instead of
// assuming every sample is one even tick apart — player-bought spikes land
// off-schedule, and a backgrounded tab stops the interval entirely.
function pushHype(next, cause = null) {
  G.hype = Math.max(0.75, Number.isFinite(next) ? next : 1);
  G.hypeHistory = [...G.hypeHistory.slice(1), G.hype];
  G.hypeSamples = [
    ...G.hypeSamples.slice(-(HYPE_HISTORY_LEN - 1)),
    {
      t: Date.now(),
      v: G.hype,
      cause: HYPE_CAUSES.includes(cause) ? cause : null,
    },
  ];
}
let bootSplashStop = null;
const BOOT_SPLASH_LOAD_MS = 650;
function initBootSplash() {
  const marquee = document.getElementById("boot-splash-marquee");
  if (marquee) {
    const shuffled = BOOT_LOADING_LINES.map((text) => ({
      text,
      sort: Math.random(),
    }))
      .sort((a, b) => a.sort - b.sort)
      .map((entry) => entry.text);
    marquee.textContent = `${[...shuffled, ...shuffled].join("  //  ")}  //  `;
  }
  const canvas = document.getElementById("boot-splash-crack");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const sheet = getRollSheet("standard");
  ctx.imageSmoothingEnabled = false;
  let frame = 0;
  let acc = 0;
  let last = performance.now();
  let stopped = false;
  function tick(t) {
    if (stopped) return;
    acc += t - last;
    last = t;
    while (acc >= 80) {
      acc -= 80;
      frame = (frame + 1) % SPR.frames;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(
      sheet,
      frame * SPR.fw,
      0,
      SPR.fw,
      SPR.fh,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  bootSplashStop = () => {
    stopped = true;
  };
}
function finishBootSplash(immediate = false) {
  const splash = document.getElementById("boot-splash");
  const fill = document.getElementById("boot-splash-fill");
  if (fill) fill.style.width = "100%";
  if (!splash) return;
  if (immediate) {
    if (bootSplashStop) bootSplashStop();
    splash.remove();
    return;
  }
  splash.classList.add("loading");
  setTimeout(() => splash.classList.add("done"), BOOT_SPLASH_LOAD_MS);
  setTimeout(() => {
    if (bootSplashStop) bootSplashStop();
    splash.remove();
  }, BOOT_SPLASH_LOAD_MS + 550);
}
