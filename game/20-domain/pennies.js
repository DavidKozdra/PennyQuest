// Penny generation and valuation share this module so every source of a coin
// applies the same mark normalization, seeded odds, and final-value rules.
function markDefinition(value) {
  const name = typeof value === "string" ? value : value && value.name;
  return ERRORS.find((entry) => entry.name === name) || null;
}
function normalizePennyMarks(value, fallbackError) {
  const source = Array.isArray(value) ? value : [];
  const seen = new Set();
  const marks = source.map(markDefinition).filter((mark) => {
    if (!mark || mark === ERROR_NONE || seen.has(mark.name)) return false;
    seen.add(mark.name);
    return true;
  });
  if (!marks.length) {
    const fallback = markDefinition(fallbackError);
    if (fallback && fallback !== ERROR_NONE) marks.push(fallback);
  }
  return marks.map((mark) => Object.assign({}, mark));
}
function pennyMarks(penny) {
  if (!penny || typeof penny !== "object") return [];
  penny.marks = normalizePennyMarks(penny.marks, penny.error);
  penny.error = penny.marks[0] || ERROR_NONE;
  return penny.marks;
}
function pennyHasMark(penny, markOrPredicate) {
  const marks = pennyMarks(penny);
  if (typeof markOrPredicate === "function") return marks.some(markOrPredicate);
  const def = markDefinition(markOrPredicate);
  return !!def && marks.some((mark) => mark.name === def.name);
}
function pennyMarkCount(penny) {
  return pennyMarks(penny).length;
}
function markNames(penny) {
  return pennyMarks(penny).map((mark) => mark.name);
}
function bonusMarkPool() {
  return ERRORS.filter((mark) => mark !== ERROR_NONE && !mark.bad);
}
function randomBonusMark(rng, penny) {
  const pool = bonusMarkPool();
  const unused = pool.filter((candidate) => !pennyHasMark(penny, candidate));
  const choices = unused.length ? unused : pool;
  if (!choices.length) return null;
  const random =
    rng && typeof rng.random === "function" ? rng.random() : Math.random();
  return choices[
    Math.min(choices.length - 1, Math.floor(random * choices.length))
  ];
}
function addPennyMark(penny, markValue, options = {}) {
  if (!penny || typeof penny !== "object") return false;
  const mark = markDefinition(markValue);
  if (!mark || mark === ERROR_NONE) return false;
  const marks = pennyMarks(penny);
  // Marks are identities, not stackable modifiers. Allowing a second copy
  // multiplied value again and let Princess/large Dollar wallets manufacture
  // exponential payouts from one specimen.
  if (marks.some((owned) => owned.name === mark.name)) return false;
  const copy = Object.assign({}, mark);
  if (options.first) marks.unshift(copy);
  else marks.push(copy);
  penny.marks = marks;
  penny.error = marks[0] || ERROR_NONE;

  // markBaseValue is the value before the pack-level Smudge companion bonus.
  // Keeping it makes balanceSmudgeRoll idempotent when Princess adds a mark
  // halfway through a reveal and the companion count has to be recalculated.
  if (!penny.fixedValue && !penny.isRed) {
    const factor = Number(mark.bonus) || 1;
    const base =
      Number(penny.markBaseValue != null ? penny.markBaseValue : penny.value) ||
      1;
    const marked = Math.max(1, Math.round(base * factor));
    if (pennyHasMark(penny, ERROR_SMUDGE)) penny.markBaseValue = marked;
    else penny.value = marked;
  }
  return true;
}

function normalizeCharms(value) {
  const source = value && typeof value === "object" ? value : {};
  return Object.fromEntries(
    Object.keys(CHARM_DEFS).map((key) => [
      key,
      Math.max(0, Math.floor(Number(source[key]) || 0)),
    ]),
  );
}
function hasCharm(key) {
  try {
    return (
      !!CHARM_DEFS[key] &&
      Math.max(0, Number(G.charms && G.charms[key]) || 0) > 0
    );
  } catch (_error) {
    return false;
  }
}
function charmStacks(key) {
  try {
    return Math.max(0, Math.floor(Number(G.charms && G.charms[key]) || 0));
  } catch (_error) {
    return 0;
  }
}
// Duplicate charms remain useful without scaling linearly: one copy gives
// the full listed bonus, and each additional copy adds a smaller log2 step.
function charmLogBonus(key) {
  const stacks = charmStacks(key);
  return stacks > 0 ? Math.log2(stacks + 1) : 0;
}
function keyHuntBonus() {
  try {
    return (
      Math.max(
        0,
        Math.min(KEY_HUNT_STREAK_MAX, Math.floor(Number(G.keyHuntStreak) || 0)),
      ) * KEY_HUNT_STREAK_BONUS
    );
  } catch (_error) {
    return 0;
  }
}
function dailyLeadDef() {
  try {
    return G.dailyLeadStamp === `${G.week}:${G.day}`
      ? DAILY_LEAD_DEFS[G.dailyLead] || null
      : null;
  } catch (_error) {
    return null;
  }
}
function dailyLeadEffectMultiplier() {
  try {
    return G.overdrive ? OVERDRIVE_DAILY_LEAD_MULT : 1;
  } catch (_error) {
    return 1;
  }
}
function dailyLeadBonus(property, options = {}) {
  if (options.dailyLead === false) return property === "valueMult" ? 1 : 0;
  const value = Number(dailyLeadDef()?.[property]);
  if (!Number.isFinite(value)) return property === "valueMult" ? 1 : 0;
  const mult = dailyLeadEffectMultiplier();
  // valueMult is itself a multiplier, so double its benefit above one rather
  // than multiplying the whole payout (1.12 → 1.24, not 2.24).
  return property === "valueMult" ? 1 + (value - 1) * mult : value * mult;
}
function advanceKeyHunt(pennies) {
  if (!Array.isArray(pennies) || !pennies.length) return 0;
  G.keyHuntStreak = pennies.some((penny) => penny && penny.isKey)
    ? 0
    : Math.min(
        KEY_HUNT_STREAK_MAX,
        Math.max(0, Math.floor(Number(G.keyHuntStreak) || 0)) + 1,
      );
  return G.keyHuntStreak;
}
function normalizeDollarMarks(value) {
  return (Array.isArray(value) ? value : [])
    .map(markDefinition)
    .filter((mark) => mark && mark !== ERROR_NONE)
    .map((mark) => Object.assign({}, mark));
}
function normalizeDollars(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value
    .map((raw, index) => {
      if (!raw || typeof raw !== "object" || !DOLLAR_DEFS[raw.type])
        return null;
      let id = String(raw.id || `dollar-${index + 1}`);
      while (seen.has(id)) id = `${id}-copy`;
      seen.add(id);
      return {
        id,
        type: raw.type,
        marks: normalizeDollarMarks(raw.marks),
        acquiredWeek: Math.max(1, Math.floor(Number(raw.acquiredWeek) || 1)),
        acquiredDay: Math.max(
          1,
          Math.min(DAYS_PER_WEEK, Math.floor(Number(raw.acquiredDay) || 1)),
        ),
        value: 0,
      };
    })
    .filter(Boolean);
}
function dollarRarity(type) {
  return DOLLAR_DEFS[type] &&
    ["COMMON", "RARE", "GOD LEVEL"].includes(DOLLAR_DEFS[type].rarity)
    ? DOLLAR_DEFS[type].rarity
    : "COMMON";
}
function isGodLevelDollar(type) {
  return dollarRarity(type) === "GOD LEVEL";
}
function normalizeWallet(value, dollars = G.dollars) {
  const dollarList = Array.isArray(dollars) ? dollars : [];
  const byId = Object.fromEntries(
    dollarList
      .filter((dollar) => dollar && DOLLAR_DEFS[dollar.type])
      .map((dollar) => [String(dollar.id), dollar]),
  );
  const validIds = new Set(Object.keys(byId));
  const used = new Set();
  const source = Array.isArray(value) ? value : [];
  return Array.from({ length: WALLET_SIZE }, (_, index) => {
    const id = source[index] == null ? "" : String(source[index]);
    if (!id || !validIds.has(id) || used.has(id)) return null;
    used.add(id);
    return id;
  });
}
function walletDollars() {
  const dollars = Array.isArray(G.dollars) ? G.dollars : [];
  G.wallet = normalizeWallet(G.wallet, dollars);
  const byId = Object.fromEntries(
    dollars
      .filter((dollar) => dollar && DOLLAR_DEFS[dollar.type])
      .map((dollar) => [String(dollar.id), dollar]),
  );
  return G.wallet.map((id) => byId[id]).filter(Boolean);
}
function walletDollarCount() {
  return walletDollars().length;
}
function hasWalletDollar(type) {
  return walletDollars().some((dollar) => dollar.type === type);
}
function normalizeDollarTree(value) {
  const source = value && typeof value === "object" ? value : {};
  const normalized = Object.fromEntries(
    Object.entries(DOLLAR_TREE_DEFS).map(([key, def]) => {
      const level = Math.max(0, Math.floor(Number(source[key]) || 0));
      return [key, def.max ? Math.min(def.max, level) : level];
    }),
  );
  const chosen = new Set();
  for (const [key, def] of Object.entries(DOLLAR_TREE_DEFS)) {
    if (!normalized[key] || !def.choiceGroup) continue;
    if (chosen.has(def.choiceGroup)) normalized[key] = 0;
    else chosen.add(def.choiceGroup);
  }
  for (const [key, def] of Object.entries(DOLLAR_TREE_DEFS)) {
    if (!normalized[key]) continue;
    if (def.requires && !normalized[def.requires]) normalized[key] = 0;
    if (
      def.requiresAny &&
      !def.requiresAny.some((needed) => normalized[needed] > 0)
    )
      normalized[key] = 0;
    if (
      def.requiresAll &&
      !def.requiresAll.every((needed) => normalized[needed] > 0)
    )
      normalized[key] = 0;
  }
  return normalized;
}
function dollarTreeLevel(key) {
  try {
    return Math.max(
      0,
      Math.floor(Number(G.dollarTree && G.dollarTree[key]) || 0),
    );
  } catch (_error) {
    return 0;
  }
}
function dollarTreeHas(key) {
  return dollarTreeLevel(key) > 0;
}
function dollarTreeChoiceBlocked(key) {
  const def = DOLLAR_TREE_DEFS[key];
  if (!def || !def.choiceGroup || dollarTreeHas(key)) return false;
  return Object.entries(DOLLAR_TREE_DEFS).some(
    ([otherKey, other]) =>
      otherKey !== key &&
      other.choiceGroup === def.choiceGroup &&
      dollarTreeHas(otherKey),
  );
}
function dollarTreeUnlocked(key) {
  const def = DOLLAR_TREE_DEFS[key];
  if (!def || dollarTreeChoiceBlocked(key)) return false;
  if (def.requiresAny && !def.requiresAny.some(dollarTreeHas)) return false;
  if (def.requiresAll && !def.requiresAll.every(dollarTreeHas)) return false;
  if (def.requires && !dollarTreeHas(def.requires)) return false;
  return true;
}
function dollarTreeCost(key) {
  const def = DOLLAR_TREE_DEFS[key];
  if (!def) return 0;
  const base =
    key === "makeItRain"
      ? 1 + dollarTreeLevel(key) * 5
      : Math.max(0, Math.floor(Number(def.cost) || 0));
  return Math.max(0, base - (hasWalletDollar("treeDollar") ? 1 : 0));
}

function pennyStream(rollSeed, index) {
  return new SeededStream(((rollSeed >>> 0) + index * 99991) ^ fnv1a("penny"));
}

/**
 * Generate one penny deterministically from (rollSeed, index).
 * Final value goes through the engine's itemFactory.calculateItemValue:
 *   value = base × rarity × demandFactor × distanceFactor × holidayDemandBoost
 * mapped as demand×auth → demandFactor, grade → distanceFactor, error → holidayDemandBoost.
 */
function generatePenny(
  rollSeed,
  index,
  upgrades,
  forceKey,
  packKey,
  options = {},
) {
  const up = upgrades || {};
  const rng = pennyStream(rollSeed, index);
  const r = () => rng.random();
  const pk = packKey || "standard";
  const rollCharms = options.rollCharms !== false;

  // Certified slabs get their exact pack value in balanceCertifiedRoll().
  if (pk === "certified") {
    const keys = keyDateRegistry.values().filter((k) => !k.ultra);
    const def = keys[Math.floor(r() * keys.length)];
    const grade = r() < 0.6 ? GRADES[0] : GRADES[1];
    return {
      id: `${rollSeed}-${index}-${Math.floor(rng.random() * 1e9)}`,
      year: def.label,
      baseYear: def.year,
      mint: "S",
      grade,
      error: ERROR_NONE,
      authenticator: AUTHS[0],
      marks: [],
      marketDemand: 1.2,
      rarityMod: def.rarity,
      base: def.baseValue,
      // Seed a real relative value from this slab's own key date and grade.
      // balanceCertifiedRoll() rescales the pack onto its target, so what
      // matters here is the spread between coins — a flat 1 made every slab
      // in the pack come out identical no matter how it graded.
      value: Math.max(1, Math.round(def.baseValue * def.rarity * grade.mult)),
      fixedValue: true,
      isKey: true,
      isCopper: true,
      isRed: false,
      sourcePack: pk,
    };
  }

  if (pk === "lawsuit") {
    const target = lawsuitRollTarget(rollSeed);
    return {
      id: `${rollSeed}-${index}-${Math.floor(rng.random() * 1e9)}`,
      year: "COURT",
      baseYear: 2026,
      mint: "NY",
      grade: GRADES[4],
      error: ERROR_NONE,
      authenticator: AUTHS[3],
      marks: [],
      marketDemand: 1,
      rarityMod: 1,
      base: target,
      value: target,
      fixedValue: true,
      isKey: false,
      isCopper: false,
      isRed: false,
      sourcePack: pk,
    };
  }

  // Smudge rolls from the premium pool: at $1000 a pack it has to pull real
  // copper, and the smudge multiplier needs a base above 1c to bite at all.
  const premium =
    pk === "premium" || pk === "red" || pk === "auction" || pk === "smudge";
  const albumBonus = albumBonuses();
  const season = currentSeason();

  // Basic packs are stingy (sim-tuned: avg roll ~$0.60-0.80, <0.2% of rolls
  // beat $5); premium pulls richer but is damped+capped (avg ~$7.60/pack,
  // <0.2% beat $15). Lucky Stars get a 1.2%/penny "Raymond missed one" key shot.
  const packKeyBonus = pk === "estate" ? 0.018 : pk === "auction" ? 0.06 : 0;
  const masteryLevel = packMasteryLevel(pk);
  const huntBonus = options.keyHunt === true ? keyHuntBonus() : 0;
  const keyChance = Math.min(
    0.35,
    (premium ? 0.08 : pk === "lucky" ? 0.012 : 0.001) +
      packKeyBonus +
      masteryLevel * 0.0015 +
      runPerkTotal("keyChance") +
      huntBonus +
      (albumBonus.keyChance || 0) * 0.01 +
      (up.radar || 0) * UPGRADE_EFFECTS.radar +
      dailyLeadBonus("keyChance", options),
  );
  const oldBand =
    pk === "estate" ? 0.34 : pk === "mold" ? 0.08 : premium ? 0.12 : 0.008;
  const midBand =
    pk === "estate" ? 0.42 : pk === "bankbox" ? 0.12 : premium ? 0.35 : 0.05;
  let isKey = false,
    isCopper = false;
  let label = "",
    baseYear = 0,
    base = 1,
    rarityMod = 1;

  const rolledTier = r();
  const tier = options.forceOrdinary === true ? 1 : rolledTier;
  if (tier < keyChance || forceKey) {
    const keys = keyDateRegistry.values();
    let pickDef = null;
    if (r() < 0.06 && !forceKey && r() < 0.05) {
      pickDef = keys.find((k) => k.ultra) || null;
    }
    if (!pickDef) {
      const common = keys.filter((k) => !k.ultra);
      pickDef = common[Math.floor(r() * common.length)];
      if (!forceKey && r() < 0.004)
        pickDef = keys.find((k) => k.ultra) || pickDef;
    }
    label = pickDef.label;
    baseYear = pickDef.year;
    base = pickDef.baseValue;
    rarityMod = pickDef.rarity;
    isKey = true;
    isCopper = true;
  } else if (tier < keyChance + oldBand) {
    baseYear = 1930 + Math.floor(r() * 30);
    label = String(baseYear);
    if (premium) {
      base = 12 + Math.floor(r() * 24);
      rarityMod = 1.6 + r() * 0.9;
    } else {
      base = 4 + Math.floor(r() * 5);
      rarityMod = 1.1 + r() * 0.3;
    }
    isCopper = true;
  } else if (tier < keyChance + midBand) {
    baseYear = 1960 + Math.floor(r() * 23);
    label = String(baseYear);
    if (premium) {
      base = 4 + Math.floor(r() * 6);
      rarityMod = 1.1 + r() * 0.5;
    } else {
      base = 2 + Math.floor(r() * 2);
      rarityMod = 1 + r() * 0.2;
    }
    isCopper = true;
  } else {
    baseYear = 1983 + Math.floor(r() * 42);
    label = String(baseYear);
    base = premium ? 1 + Math.floor(r() * 3) : 1;
    rarityMod = 1;
    isCopper = baseYear < 1982 ? true : r() < 0.12;
  }

  let gradeRoll =
    r() +
    Math.min(0.45, (up.gloves || 0) * UPGRADE_EFFECTS.gloves) +
    masteryLevel * 0.008 +
    runPerkTotal("gradeRoll") +
    dailyLeadBonus("gradeRoll", options) +
    (premium ? 0.3 : 0) +
    (pk === "mold" ? -0.18 : 0);
  if (premium && index < 3) gradeRoll = Math.max(gradeRoll, 0.97); // first 3 guaranteed Mint
  if (gradeRoll > 0.98) gradeRoll = 0.98 + r() * 0.02;
  let grade;
  if (gradeRoll < 0.1) grade = GRADES[4];
  else if (gradeRoll < 0.4) grade = GRADES[3];
  else if (gradeRoll < 0.85) grade = GRADES[2];
  else if (gradeRoll < 0.97) grade = GRADES[1];
  else grade = GRADES[0];

  let error = ERROR_NONE;
  const errorBoost = pk === "mold" ? 0.17 : pk === "auction" ? 0.06 : 0;
  const termErrorBoost = runTermTotal("errorChance", 0);
  const charmErrorBoost =
    rollCharms && hasCharm("errorCharm") ? ERROR_CHARM_CHANCE : 0;
  if (
    r() <
    0.09 +
      errorBoost +
      charmErrorBoost +
      masteryLevel * 0.006 +
      termErrorBoost +
      runPerkTotal("errorChance") +
      Math.min(0.36, (up.magnifier || 0) * UPGRADE_EFFECTS.magnifier)
  ) {
    const e = r();
    if (e < 0.12) error = ERRORS[0];
    else if (e < 0.27) error = ERRORS[1];
    else if (e < 0.52) error = ERRORS[2];
    else if (e < 0.72) error = ERRORS[3];
    else if (e < 0.87) error = ERRORS[4];
    else error = ERRORS[5];
  }
  // Character marks are independent of the ordinary error roll, so a penny
  // can carry several marks. Raymond has a tiny natural chance everywhere;
  // owning the Smudge Charm adds a flat 5% Smudge chance in every week.
  const marks = error === ERROR_NONE ? [] : [error];
  if (r() < RAYMOND_MARK_CHANCE) marks.push(ERROR_RAYMOND);
  if (rollCharms && hasCharm("smudgeCharm") && r() < SMUDGE_CHARM_MARK_CHANCE)
    marks.push(ERROR_SMUDGE);
  // Smudge packs hand-place their guarantee first while preserving any normal
  // error already rolled in that slot.
  if (pk === "smudge" && index < SMUDGE_GUARANTEED) {
    const withoutSmudge = marks.filter((mark) => !mark.smudge);
    marks.splice(0, marks.length, ERROR_SMUDGE, ...withoutSmudge);
  }
  error = marks[0] || ERROR_NONE;

  let auth = AUTHS[3];
  if (r() > 0.75 - Math.min(0.55, (up.grader || 0) * UPGRADE_EFFECTS.grader)) {
    const a = r();
    if (a < 0.15) auth = AUTHS[0];
    else if (a < 0.5) auth = AUTHS[1];
    else auth = AUTHS[2];
  }

  const marketDemand =
    (0.85 + r() * 0.7 + (isKey ? 0.3 : 0)) *
    (rollCharms && hasCharm("foleyCharm") ? 1 + FOLEY_CHARM_DEMAND_BOOST : 1);
  let mint = MINTS[Math.floor(r() * MINTS.length)];
  if (isKey && label.includes("-"))
    mint = label.includes("S") ? "S" : label.includes("D") ? "D" : mint;

  let value = itemFactory.calculateItemValue(
    { baseValue: base, rarity: rarityMod },
    {
      demandFactor: marketDemand * auth.mult * (forceKey ? 1.5 : 1),
      distanceFactor: grade.mult,
      holidayDemandBoost: marks.reduce(
        (mult, mark) => mult * (Number(mark.bonus) || 1),
        1,
      ),
    },
  );
  // Basic packs are street copper: dampened and capped at $2.50 a penny.
  // Premium starts rich, then the whole roll is balanced in generateRoll.
  if (!forceKey) {
    if (pk === "estate")
      value = Math.min(650, Math.max(1, Math.round(value * 0.72)));
    else if (pk === "mold")
      value = Math.min(420, Math.max(1, Math.round(value * 0.52)));
    else if (pk === "bankbox")
      value = Math.min(180, Math.max(1, Math.round(value * 0.5)));
    else if (pk === "auction")
      value = Math.min(1800, Math.max(1, Math.round(value * 0.55)));
    else if (premium)
      value = Math.min(120, Math.max(1, Math.round(value * 0.3)));
    else value = Math.min(250, Math.max(1, Math.round(value * 0.6)));
  }
  // Red pennies: quite rare, worth a flat dollar, and counted as meta credit.
  const redBase =
    pk === "red"
      ? RED_CHANCE_REDPACK * redPackChanceMult()
      : premium
        ? RED_CHANCE_PREMIUM
        : RED_CHANCE_STANDARD;
  const redStacked =
    (redBase +
      masteryLevel * 0.00004 +
      (albumBonus.redChance || 0) * 0.01 +
      (season.redBonus || 0) +
      (up.redBonus || 0) +
      runTermTotal("redChance", 0) +
      runPerkTotal("redChance")) *
    copperRouteMultiplier("markedRedChance", marks.length) *
    (1 + RED_CHIPPED_CHARM_CHANCE * charmLogBonus("redChippedCharm"));
  const isRed = !forceKey && r() < Math.min(RED_CHANCE_MAX, redStacked);
  const redValue = Math.max(1, RED_PENNY_VALUE + redPackBaseValueBonus());

  return {
    id: `${rollSeed}-${index}-${Math.floor(rng.random() * 1e9)}`,
    year: label,
    baseYear,
    mint,
    grade,
    error,
    marks: marks.map((mark) => Object.assign({}, mark)),
    authenticator: auth,
    marketDemand,
    rarityMod,
    base,
    value: isRed ? redValue : value,
    isKey,
    isCopper,
    isRed,
    sourcePack: pk,
  };
}

// A smudge penny is only worth what it is standing next to: every non-smudge
// penny sharing the pack lifts it by SMUDGE_COMPANION_BONUS. Counted from the
// roll itself rather than assumed, so a stray Smudge Mark from any other
// source still prices correctly.
function balanceSmudgeRoll(pennies) {
  const isSmudge = (p) => pennyHasMark(p, ERROR_SMUDGE);
  const companions = pennies.filter((p) => !isSmudge(p)).length;
  const mult = 1 + SMUDGE_COMPANION_BONUS * companions;
  for (const penny of pennies) {
    if (!isSmudge(penny)) continue;
    // Tag every smudge so the reveal UI can explain the bonus, but leave
    // flat-priced pennies alone: a red is worth its fixed dollar, not $1.25.
    penny.smudgeCompanions = companions;
    if (penny.fixedValue || penny.isRed) continue;
    if (penny.markBaseValue == null)
      penny.markBaseValue = Number(penny.value) || 1;
    penny.value = Math.max(1, Math.round(penny.markBaseValue * mult));
  }
  return pennies;
}

// Lift only completed Smudge Packs onto their $1,000 tier. Single Smudge
// pennies awarded by coffee, energy, or glizzy effects deliberately bypass
// this pack-scale multiplier so those repeatable side effects cannot become
// a late-game cash exploit.
function scaleSmudgePackRoll(pennies) {
  for (const penny of pennies) {
    if (!penny || penny.fixedValue || penny.isRed) continue;
    if (pennyHasMark(penny, ERROR_SMUDGE)) {
      const companions = Math.max(0, Number(penny.smudgeCompanions) || 0);
      const base = Math.max(
        1,
        Number(
          penny.markBaseValue != null ? penny.markBaseValue : penny.value,
        ) || 1,
      );
      penny.markBaseValue = Math.max(1, Math.round(base * SMUDGE_VALUE_SCALE));
      penny.value = Math.max(
        1,
        Math.round(
          penny.markBaseValue * (1 + SMUDGE_COMPANION_BONUS * companions),
        ),
      );
    } else {
      penny.value = Math.max(
        1,
        Math.round((Number(penny.value) || 1) * SMUDGE_VALUE_SCALE),
      );
    }
  }
  return pennies;
}

// A percentage on individual one-cent pennies rounds away to nothing. Cash
// Lead therefore rounds once at the finished-roll level, then distributes
// the extra cents across ordinary pennies. Fixed slabs and Red pennies stay
// legible, while the advertised boost is true for the opened pack.
function balanceDailyLeadRoll(pennies, options = {}) {
  const mult = dailyLeadBonus("valueMult", options);
  if (mult <= 1 || !Array.isArray(pennies)) return pennies;
  const adjustable = pennies.filter(
    (penny) => penny && !penny.isRed && !penny.fixedValue,
  );
  if (!adjustable.length) return pennies;
  const total = adjustable.reduce(
    (sum, penny) => sum + Math.max(1, Math.round(Number(penny.value) || 0)),
    0,
  );
  let extra = Math.max(0, Math.round(total * mult) - total);
  for (let index = 0; extra > 0; index += 1) {
    adjustable[index % adjustable.length].value += 1;
    extra -= 1;
  }
  return pennies;
}

function applyDollarRollEffects(pennies, rollSeed) {
  if (!Array.isArray(pennies) || !pennies.length) return pennies;
  const rng = new SeededStream((rollSeed >>> 0) ^ fnv1a("dollar-roll-effects"));
  const dollars = walletDollars();
  const dollarCount = dollars.length;

  if (hasWalletDollar("plainSimple")) {
    const threshold = Math.max(0, G.week - 3);
    for (const penny of pennies) {
      if (pennyMarkCount(penny) < threshold && rng.random() < 0.15) {
        addPennyMark(penny, randomBonusMark(rng, penny));
      }
    }
  }

  if (dollarTreeHas("dollarsOverPennies")) {
    for (let index = 0; index < dollarCount; index += 1) {
      const penny = pennies[Math.floor(rng.random() * pennies.length)];
      addPennyMark(penny, randomBonusMark(rng, penny));
    }
  }

  if (dollarTreeHas("georgeWashington")) {
    for (const penny of pennies) {
      for (let index = 0; index < dollarCount; index += 1) {
        addPennyMark(penny, randomBonusMark(rng, penny));
      }
    }
  }

  if (dollarTreeHas("oopsAllSmudge")) {
    for (const penny of pennies) {
      if (!pennyHasMark(penny, ERROR_SMUDGE))
        addPennyMark(penny, ERROR_SMUDGE, { first: true });
      else {
        const marks = pennyMarks(penny);
        const at = marks.findIndex((mark) => mark.smudge);
        if (at > 0) marks.unshift(marks.splice(at, 1)[0]);
        penny.error = marks[0] || ERROR_NONE;
      }
    }
  }

  if (dollarTreeHas("raymondSmudge")) {
    for (const penny of pennies) {
      const special = pennyHasMark(
        penny,
        (mark) => mark.raymond || mark.smudge,
      );
      if (!special) continue;
      const extraMarks = Math.floor(pennyMarkCount(penny) / 4);
      if (!penny.fixedValue && !penny.isRed) {
        const base =
          Number(
            penny.markBaseValue != null ? penny.markBaseValue : penny.value,
          ) || 1;
        const boosted = Math.max(1, Math.round(base * 1.2));
        if (pennyHasMark(penny, ERROR_SMUDGE)) penny.markBaseValue = boosted;
        else penny.value = boosted;
      }
      for (let index = 0; index < extraMarks; index += 1) {
        addPennyMark(penny, randomBonusMark(rng, penny));
      }
    }
  }

  return balanceSmudgeRoll(pennies);
}

function generateRoll(rollSeed, upgrades, packKey, options = {}) {
  const size = (PACKS[packKey] || PACKS.standard).size;
  const pennies = Array.from({ length: size }, (_, i) =>
    generatePenny(rollSeed, i, upgrades, false, packKey, options),
  );
  if (packKey === "premium") balancePremiumRoll(rollSeed, pennies, upgrades);
  if (packKey === "certified") balanceCertifiedRoll(rollSeed, pennies);
  if (packKey === "auction") balanceAuctionRoll(rollSeed, pennies);
  // Magnet is an extra ordinary find, never a second settlement/slab/jackpot
  // from a one-result special pack. Add it before roll-wide Lead, Dollar and
  // Smudge effects so "every penny" mechanics really include the bonus.
  if (options.magnetBonus === true) {
    const bonusSeed = ((rollSeed >>> 0) ^ fnv1a("magnet-bonus")) >>> 0;
    pennies.push(
      generatePenny(bonusSeed, 0, upgrades, false, "standard", options),
    );
  }
  const finished = applyDollarRollEffects(
    balanceDailyLeadRoll(pennies, options),
    rollSeed,
  );
  return packKey === "smudge" ? scaleSmudgePackRoll(finished) : finished;
}

// First-90-seconds hook: a brand-new player's very first crack is guaranteed to
// contain one key date, so the opening session delivers a real "wow" instead of a
// stingy all-zinc roll. Everything else uses the normal seeded path — this only
// ever fires once per save (gated on totalOpened === 0 at the call site). The key
// lands near the front, after one ordinary teaching reveal, so the payoff
// cannot hide at the bottom of a fifty-penny pack.
function generateWelcomeRoll(rollSeed, upgrades, packKey, options = {}) {
  const key = PACKS[packKey] ? packKey : "standard";
  const size = PACKS[key].size;
  const earliestKeySlot = Math.min(1, Math.max(0, size - 1));
  const latestKeySlot = Math.min(4, Math.max(0, size - 1));
  const luckySlot = new SeededStream(
    (rollSeed >>> 0) ^ fnv1a("welcome-slot"),
  ).int(earliestKeySlot, latestKeySlot);
  const pennies = Array.from({ length: size }, (_, i) =>
    generatePenny(rollSeed, i, upgrades, i === luckySlot, key, {
      ...options,
      forceOrdinary: i === 0,
    }),
  );
  if (key === "premium") balancePremiumRoll(rollSeed, pennies, upgrades);
  if (key === "certified") balanceCertifiedRoll(rollSeed, pennies);
  if (options.magnetBonus === true) {
    const bonusSeed = ((rollSeed >>> 0) ^ fnv1a("magnet-bonus")) >>> 0;
    pennies.push(
      generatePenny(bonusSeed, 0, upgrades, false, "standard", options),
    );
  }
  // Keep the guaranteed key-date tutorial beat, but discount the entire
  // welcome roll by 40%. The forced key is already a large head start; giving
  // it the old 10% onboarding boost made the first pack dwarf normal rolls.
  for (const penny of pennies)
    penny.value = Math.max(1, Math.round(penny.value * 0.6));
  const finished = applyDollarRollEffects(
    balanceDailyLeadRoll(pennies, options),
    rollSeed,
  );
  return key === "smudge" ? scaleSmudgePackRoll(finished) : finished;
}

// Both ends scale with the goal, the way LAW SUIT does. An absolute ceiling
// cannot work here: penny `value` is cents, so a fixed 2,000 capped the whole
// pack at $20 against its $150 cost (unwinnable), and once the goal passed
// $2,000 the floor met the ceiling and every roll paid out the same.
// E[lo + (hi - lo) * U^k] = lo + (hi - lo) / (k + 1), so k = 2.353 puts the
// mean on ~1x the goal: usually worth the buy, still a real loss ~29% of the time.
const CERTIFIED_GOAL_MIN = 0.15;
const CERTIFIED_GOAL_MAX = 3;
const CERTIFIED_CURVE = 2.353;

function certifiedRollTarget(rollSeed) {
  const rng = new SeededStream(
    (rollSeed >>> 0) ^ fnv1a("certified-distribution"),
  );
  const goal = weeklyRent();
  const bonusFloor = activeRunTerms().reduce(
    (floor, term) =>
      Math.max(floor, Number(modifierDef(term)?.reward?.certifiedFloor) || 0),
    CERTIFIED_GOAL_MIN,
  );
  const minimum = bonusFloor * goal;
  const maximum = CERTIFIED_GOAL_MAX * goal;
  const span = maximum - minimum;
  return Math.max(
    1,
    Math.round(minimum + span * Math.pow(rng.random(), CERTIFIED_CURVE)),
  );
}

// Scale the rolled pennies onto the target instead of flattening them. The old
// even-split-plus-remainder handed back nine identical coins and one lump; this
// keeps each slab's own grade/error/key rarity visible in its value.
function balanceCertifiedRoll(rollSeed, pennies) {
  const target = certifiedRollTarget(rollSeed);
  const adjustable = pennies.filter((p) => !p.isRed);
  const lockedTotal = pennies.reduce(
    (sum, p) => sum + (p.isRed ? p.value : 0),
    0,
  );
  if (!adjustable.length) return pennies;
  const want = Math.max(target, lockedTotal + adjustable.length);
  const rawTotal = adjustable.reduce((sum, p) => sum + p.value, 0);
  const scale = (want - lockedTotal) / Math.max(1, rawTotal);
  for (const p of adjustable)
    p.value = Math.max(1, Math.round(p.value * scale));
  let delta = want - pennies.reduce((sum, p) => sum + p.value, 0);
  for (let guard = 0; delta !== 0 && guard < 5000; guard += 1) {
    const p = adjustable[guard % adjustable.length];
    const step = delta > 0 ? 1 : -1;
    if (p.value + step >= 1) {
      p.value += step;
      delta -= step;
    }
  }
  for (const p of pennies) p.fixedValue = true;
  return pennies;
}

function lawsuitRollTarget(rollSeed) {
  const rng = new SeededStream(
    (rollSeed >>> 0) ^ fnv1a("lawsuit-distribution"),
  );
  const goal = weeklyRent();
  const minimum = LAWSUIT_GOAL_MIN * goal;
  const maximum = LAWSUIT_GOAL_MAX * goal;
  // The derived curve pays 1.2x the 22%-of-goal ticket in expectation while
  // retaining frequent losses and the rare five-goal jackpot.
  return Math.round(
    minimum + (maximum - minimum) * Math.pow(rng.random(), LAWSUIT_CURVE),
  );
}

function auctionHeatProfile() {
  return activeRunTerms().reduce(
    (profile, term) => {
      const def = modifierDef(term) || {};
      return {
        variance:
          profile.variance * (Number(def.penalty?.auctionVariance) || 1),
        jackpot: profile.jackpot * (Number(def.reward?.jackpot) || 1),
      };
    },
    { variance: 1, jackpot: 1 },
  );
}

// Auction Heat deliberately stretches both sides of an Auction Lot's seeded
// result, then lifts only the far-right tail. It is a genuine high-variance
// route: ordinary lots can underperform, while the rare hot lot is memorable.
function balanceAuctionRoll(rollSeed, pennies) {
  const profile = auctionHeatProfile();
  if (profile.variance <= 1 && profile.jackpot <= 1) return pennies;
  const rng = new SeededStream((rollSeed >>> 0) ^ fnv1a("auction-heat"));
  const pull = rng.random();
  let multiplier = Math.max(0.2, 1 + (pull - 0.5) * 0.8 * profile.variance);
  if (pull > 0.9 && profile.jackpot > 1) {
    multiplier *= 1 + (profile.jackpot - 1) * ((pull - 0.9) / 0.1);
  }
  for (const penny of pennies) {
    if (!penny.isRed)
      penny.value = Math.max(1, Math.round(penny.value * multiplier));
  }
  return pennies;
}

// Premium is the reliable early route, so the target band is shaped to keep the
// typical roll close to the average rather than letting a rare jackpot carry it.
// The old spread ran 200-749 for three quarters of all rolls, which put most of
// the distribution at or under the 500 ticket and made the advertised 1.55
// return a lie the player never actually saw. The floor is raised and the tail
// compressed to pay for it: median/mean moves 0.81 -> 0.86 and the share of
// rolls that lose money drops from ~37% to ~14%, at the same 1.55 average.
//
// These bands are calibrated against premiumTargetMultiplier, which is always
// >= 1 and lifts the realized payout about 9% above the raw target. Retune the
// two together: changing the caps below moves the average multiplier, not just
// the ceiling, and the bands have to absorb that or the advertised return
// drifts again. Verify with `node tools/balance-simulator.js 1`.
function premiumRollTarget(rollSeed) {
  const rng = new SeededStream((rollSeed >>> 0) ^ fnv1a("premium-roll-target"));
  const tier = rng.random();
  if (tier < 0.72) return 400 + Math.floor(rng.random() * 300); // $4.00-$6.99
  if (tier < 0.95) return 700 + Math.floor(rng.random() * 455); // $7.00-$11.54
  return 1150 + Math.floor(rng.random() * 1740); // $11.50-$28.89
}

function premiumNonRedTotal(pennies) {
  return pennies.reduce(
    (sum, penny) =>
      sum + (penny.isRed ? 0 : Math.max(0, Number(penny.value) || 0)),
    0,
  );
}

// Premium packs have a target payout so their high-quality pool stays
// predictable. Preserve the extra raw value generated by shop upgrades and
// roll-affecting charms instead of normalizing it away with that target.
function premiumTargetMultiplier(rollSeed, pennies, upgrades) {
  const actual = premiumNonRedTotal(pennies);
  if (!actual) return 1;
  const size = PACKS.premium.size;
  const baseline = (up, options) =>
    premiumNonRedTotal(
      Array.from({ length: size }, (_, index) =>
        generatePenny(rollSeed, index, up, false, "premium", options),
      ),
    );
  const withoutShopUpgrades = baseline({}, { dailyLead: false });
  const withoutRollCharms = baseline(upgrades, {
    rollCharms: false,
    dailyLead: false,
  });
  const shopBonus = Math.max(1, actual / Math.max(1, withoutShopUpgrades));
  const charmBonus = Math.max(1, actual / Math.max(1, withoutRollCharms));
  // Cap each source so a lucky quality roll remains a quality roll rather
  // than turning an otherwise bounded Premium pack into an exploit. The caps
  // are loose enough that Premium keeps answering the player's build instead of
  // flatlining: at the 2.0 ceiling the richest target reaches 5998, which stays
  // just inside the PREMIUM_ROLL_MAX * 1.5 clamp below so the clamp never
  // silently truncates a fully invested roll.
  return Math.min(2.0, Math.min(1.5, shopBonus) * Math.min(1.4, charmBonus));
}

function balancePremiumRoll(rollSeed, pennies, upgrades) {
  const adjustable = pennies.filter((p) => !p.isRed);
  const lockedTotal = pennies.reduce(
    (sum, p) => sum + (p.isRed ? p.value : 0),
    0,
  );
  if (!adjustable.length) return pennies;
  const boostedTarget = Math.round(
    premiumRollTarget(rollSeed) *
      premiumTargetMultiplier(rollSeed, pennies, upgrades),
  );
  const target = Math.min(
    PREMIUM_ROLL_MAX * 1.5,
    Math.max(PREMIUM_ROLL_MIN, boostedTarget, lockedTotal + adjustable.length),
  );
  const rawTotal = adjustable.reduce((sum, p) => sum + p.value, 0);
  const scale = (target - lockedTotal) / Math.max(1, rawTotal);
  for (const p of adjustable)
    p.value = Math.max(1, Math.round(p.value * scale));
  let delta = target - pennies.reduce((sum, p) => sum + p.value, 0);
  for (let guard = 0; delta !== 0 && guard < 5000; guard += 1) {
    const p = adjustable[guard % adjustable.length];
    if (delta > 0) {
      p.value += 1;
      delta -= 1;
    } else if (p.value > 1) {
      p.value -= 1;
      delta += 1;
    }
  }
  return pennies;
}

function computeBreakdown(pennies) {
  const byGrade = {};
  for (const g of GRADES) byGrade[g.name] = 0;
  let errors = 0,
    total = 0,
    best = null;
  const keys = [];
  for (const p of pennies) {
    byGrade[p.grade.name] = (byGrade[p.grade.name] || 0) + 1;
    if (pennyMarkCount(p) > 0) errors++;
    if (p.isKey) keys.push(p.year);
    total += p.collectedValue != null ? p.collectedValue : p.value;
    if (
      !best ||
      (p.collectedValue ?? p.value) > (best.collectedValue ?? best.value)
    )
      best = p;
  }
  return { total, byGrade, errors, keys, best, count: pennies.length };
}

function rollTypeFor(totalCents) {
  if (totalCents <= 49) return "Bad roll";
  if (totalCents <= 65) return "Normal roll";
  if (totalCents <= 125) return "Good roll";
  return "Rare roll";
}

function setCardIdFor(penny) {
  return penny.mint ? `${penny.year}-${penny.mint}` : String(penny.year);
}

function revealDelayMs() {
  return 350; // snappy by default — speed is not an upgrade, it's a right
}

// ==== PENNY CORE END ======================================================
