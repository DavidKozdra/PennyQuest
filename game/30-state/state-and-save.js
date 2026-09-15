// -------------------------------------------------------------------------
// Game state
// -------------------------------------------------------------------------
const G = {
  cash: STARTING_CASH,
  debt: 0,
  debtWeeks: 0,
  lost: false,
  recoveryPlanPending: false,
  recoveryPlanClaimed: false,
  weeklyGoal: 0,
  difficulty: "meh",
  shopVisited: false,
  treeVisited: false,
  crewVisited: false,
  autoCharmLastOpenedAt: Date.now(),
  keyHuntStreak: 0,
  pipes: 0,
  crewUnlocked: false,
  pennyWorkers: [],
  nextWorkerId: 1,
  packs: {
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
  },
  collection: [],
  setCounts: collectionModel.normalizeCollection({}),
  albums: {},
  pennypedia: { entries: {}, catalog: {} },
  runTerms: [],
  modifiers: [],
  modifierOffers: [],
  modifierDraftPending: false,
  runVictory: false,
  overdrive: false,
  prestigeEligible: false,
  lastWeeklySummary: null,
  packMastery: {},
  packMasteryPoints: 0,
  packMasteryUpgrades: {},
  packMasteryInvestments: {},
  runPerks: {},
  draftOffers: [],
  draftPending: true,
  dailyLead: "",
  dailyLeadStamp: "",
  contracts: [],
  contractStats: { completed: 0, tier: 1, generatedWeek: 0, generatedDay: 0 },
  patternShift: {
    stamp: "",
    sessionId: "",
    seed: 0,
    board: [],
    movesLeft: 5,
    round: 1,
    roundComplete: false,
    rewardClaimed: false,
    purchases: 0,
  },
  patternShiftStreak: 0,
  achievements: {},
  stats: {},
  charms: {},
  pendingCharmEffect: "",
  dollars: [],
  wallet: Array.from({ length: WALLET_SIZE }, () => null),
  nextItemId: 1,
  dollarTree: {},
  gumballRolls: 0,
  gumballHistory: [],
  gumballLastResult: null,
  gumballPity: false,
  dollarValueBonus: 1,
  neverWorkLastGrant: { week: 0, day: 0 },
  copperBucket: {
    upgrades: {},
    lastActiveAt: Date.now(),
    lifetimeCollected: 0,
  },
  supplyUpgrades: {},
  industryUpgrades: {},
  energyOverflow: 0,
  supplyUses: {},
  noEnergyCapToday: false,
  marketSeason: "steady",
  prestige: {},
  upgrades: { magnifier: 0, gloves: 0, grader: 0, radar: 0 },
  bestFind: 0,
  totalOpened: 0,
  lifetimeEarned: 0,
  week: 1,
  day: 1,
  energy: ENERGY_MAX,
  redPennies: 0,
  printers: 0,
  printerTune: 0,
  printerParts: [],
  printerRig: Array.from({ length: PRINTER_RIG_SIZE }, () => null),
  printerScrap: 0,
  nextPrinterPartId: 1,
  printerPennyRemainder: 0,
  factories: 0,
  factoryLevel: 0,
  mines: 0,
  mineLevel: 0,
  pressReleasesThisWeek: 0,
  trumpsThisWeek: 0,
  irFirmsThisWeek: 0,
  beddingLevel: 0,
  redPackDaily: false,
  redPackLastBought: { week: 0, day: 0 },
  redDrinkBonusLastGranted: { week: 0, day: 0 },
  freeCoffeeLastGranted: { week: 0, day: 0 },
  smudgeLastSeen: { week: 0, day: 0 },
  glizzyCredits: 0,
  marketSupplyHidden: false,
  marketDirectionBet: null,
  marketDayStartHype: 1,
  marketActionDiscountLast: { week: 0, day: 0 },
  raymondDuelLastWeek: 0,
  raymondDuelPendingWeek: 0,
  raymondDuelGoalMultiplier: 1,
  raymondDuelLastResult: null,
  settings: {
    volume: 0.2,
    muteSfx: false,
    musicVolume: 0.2,
    muteMusic: false,
    reduceFlash: false,
    reduceMotion: false,
    reduceParticles: false,
    highContrast: false,
    largeText: false,
    analyticsOptOut: false,
    uiScale: 1.5,
    visualFilter: "film",
    language: "en",
  },
  weekStats: {
    earned: 0,
    crewEarned: 0,
    opened: 0,
    rolls: 0,
    keys: 0,
    errors: 0,
    smudges: 0,
    best: 0,
    bestPack: "standard",
  },
  hype: 1,
  marketWeekStartHype: 1,
  hypeHistory: Array.from(
    { length: HYPE_HISTORY_LEN },
    () => 0.9 + Math.random() * 0.6,
  ),
  // Timestamped { t, v, cause } mirror of hypeHistory for the market chart.
  // Starts empty and backfills on first load so a new game still charts.
  hypeSamples: [],
  marketPulse: 0,
  quoteIndex: 0, // index into QUOTES; the string itself is resolved per-language at render
  filter: "ALL",
  openRoll: null, // { seed, pennies, index, collected: [], phase: "crack"|"reveal"|"done" }
  current: null, // penny being read
};
G.weeklyGoal = calculateWeeklyGoal(G.week);

SeededRNG.startRun(Date.now(), { installGlobalMathRandom: false });
let rollRng = SeededRNG.stream("rolls");
let marketRng = SeededRNG.stream("market");
let pipeRng = SeededRNG.stream("pipes");
let itemRng = SeededRNG.stream("items");
let energyRng = SeededRNG.stream("energy");

function restoreRngState(value) {
  if (!value || typeof value !== "object") return false;
  try {
    SeededRNG.setState(value);
    // setState rebuilds the manager's stream objects, so refresh the local
    // references too. Keeping the old objects would silently continue from
    // the new page's Date.now() seed after a reload.
    rollRng = SeededRNG.stream("rolls");
    marketRng = SeededRNG.stream("market");
    pipeRng = SeededRNG.stream("pipes");
    itemRng = SeededRNG.stream("items");
    energyRng = SeededRNG.stream("energy");
    return true;
  } catch (_e) {
    return false;
  }
}

const saveApi = new SaveAPI({
  driver: createLocalStorageDriver(),
  key: "raymond-quest-koz-v1",
});
const SAVE_BACKUP_FORMAT = "raymonds-penny-quest-save";
const SAVE_BACKUP_VERSION = 1;
const SAVE_BACKUP_MAX_BYTES = 5 * 1024 * 1024;

function saveDataRecord(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function validateSaveBackupData(value) {
  if (
    !saveDataRecord(value) ||
    value.v !== 1 ||
    !saveDataRecord(value.packs) ||
    !Array.isArray(value.collection) ||
    !saveDataRecord(value.settings)
  ) {
    throw new Error("Backup does not contain a valid Penny Quest save.");
  }
  return value;
}

let saveTimer = null;
let saveDisabled = false;
function scheduleSave() {
  if (saveDisabled) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 250);
}
// Write immediately, skipping the debounce. Call before anything that tears the
// page down (tab close, service-worker update reload) — otherwise the last few
// actions live only in memory and die with the page.
function saveNow() {
  if (saveDisabled) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  try {
    saveApi.save({
      v: 1,
      cash: G.cash,
      packs: G.packs,
      debt: G.debt,
      debtWeeks: G.debtWeeks,
      lost: G.lost,
      recoveryPlanPending: G.recoveryPlanPending,
      recoveryPlanClaimed: G.recoveryPlanClaimed,
      weeklyGoal: G.weeklyGoal,
      difficulty: G.difficulty,
      shopVisited: G.shopVisited,
      treeVisited: G.treeVisited,
      crewVisited: G.crewVisited,
      autoCharmLastOpenedAt: G.autoCharmLastOpenedAt,
      keyHuntStreak: G.keyHuntStreak,
      pipes: G.pipes,
      crewUnlocked: G.crewUnlocked,
      pennyWorkers: G.pennyWorkers,
      nextWorkerId: G.nextWorkerId,
      collection: G.collection.slice(0, COLLECTION_MAX),
      setCounts: G.setCounts,
      albums: G.albums,
      pennypedia: G.pennypedia,
      runTerms: G.runTerms,
      modifiers: G.modifiers,
      modifierOffers: G.modifierOffers,
      modifierDraftPending: G.modifierDraftPending,
      runVictory: G.runVictory,
      overdrive: G.overdrive,
      prestigeEligible: G.prestigeEligible,
      lastWeeklySummary: G.lastWeeklySummary,
      packMastery: G.packMastery,
      packMasteryPoints: G.packMasteryPoints,
      packMasteryUpgrades: G.packMasteryUpgrades,
      packMasteryInvestments: G.packMasteryInvestments,
      runPerks: G.runPerks,
      draftOffers: G.draftOffers,
      draftPending: G.draftPending,
      dailyLead: G.dailyLead,
      dailyLeadStamp: G.dailyLeadStamp,
      contracts: G.contracts,
      contractStats: G.contractStats,
      patternShift: G.patternShift,
      patternShiftStreak: G.patternShiftStreak,
      achievements: G.achievements,
      stats: G.stats,
      charms: G.charms,
      pendingCharmEffect: G.pendingCharmEffect,
      dollars: G.dollars,
      wallet: G.wallet,
      nextItemId: G.nextItemId,
      dollarTree: G.dollarTree,
      gumballRolls: G.gumballRolls,
      gumballHistory: G.gumballHistory,
      gumballLastResult: G.gumballLastResult,
      gumballPity: G.gumballPity,
      dollarValueBonus: G.dollarValueBonus,
      neverWorkLastGrant: G.neverWorkLastGrant,
      copperBucket: G.copperBucket,
      supplyUpgrades: G.supplyUpgrades,
      industryUpgrades: G.industryUpgrades,
      energyOverflow: G.energyOverflow,
      supplyUses: G.supplyUses,
      noEnergyCapToday: G.noEnergyCapToday,
      marketSeason: G.marketSeason,
      hype: G.hype,
      hypeHistory: G.hypeHistory,
      hypeSamples: G.hypeSamples,
      marketWeekStartHype: G.marketWeekStartHype,
      prestige: G.prestige,
      upgrades: G.upgrades,
      bestFind: G.bestFind,
      totalOpened: G.totalOpened,
      lifetimeEarned: G.lifetimeEarned,
      week: G.week,
      day: G.day,
      energy: G.energy,
      redPennies: G.redPennies,
      printers: G.printers,
      printerTune: G.printerTune,
      printerParts: G.printerParts,
      printerRig: G.printerRig,
      printerScrap: G.printerScrap,
      nextPrinterPartId: G.nextPrinterPartId,
      printerPennyRemainder: G.printerPennyRemainder,
      factories: G.factories,
      factoryLevel: G.factoryLevel,
      mines: G.mines,
      mineLevel: G.mineLevel,
      beddingLevel: G.beddingLevel,
      weekStats: G.weekStats,
      redPackDaily: G.redPackDaily,
      redPackLastBought: G.redPackLastBought,
      redDrinkBonusLastGranted: G.redDrinkBonusLastGranted,
      freeCoffeeLastGranted: G.freeCoffeeLastGranted,
      smudgeLastSeen: G.smudgeLastSeen,
      glizzyCredits: G.glizzyCredits,
      marketSupplyHidden: G.marketSupplyHidden,
      marketDirectionBet: G.marketDirectionBet,
      marketDayStartHype: G.marketDayStartHype,
      marketActionDiscountLast: G.marketActionDiscountLast,
      raymondDuelLastWeek: G.raymondDuelLastWeek,
      raymondDuelPendingWeek: G.raymondDuelPendingWeek,
      raymondDuelGoalMultiplier: G.raymondDuelGoalMultiplier,
      raymondDuelLastResult: G.raymondDuelLastResult,
      marketPulse: G.marketPulse,
      pressReleasesThisWeek: G.pressReleasesThisWeek,
      trumpsThisWeek: G.trumpsThisWeek,
      irFirmsThisWeek: G.irFirmsThisWeek,
      settings: G.settings,
      openRoll: G.openRoll,
      rng: SeededRNG.getState(),
    });
    return true;
  } catch (_e) {
    return false;
  }
}
function createSaveBackup() {
  if (!saveNow()) throw new Error("The current save could not be written.");
  const save = validateSaveBackupData(saveApi.load());
  return {
    format: SAVE_BACKUP_FORMAT,
    version: SAVE_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    save,
  };
}

function parseSaveBackup(text) {
  if (typeof text !== "string" || text.length > SAVE_BACKUP_MAX_BYTES) {
    throw new Error("Backup is empty or too large.");
  }
  let backup;
  try {
    backup = JSON.parse(text);
  } catch (_error) {
    throw new Error("Backup is not valid JSON.");
  }
  if (
    !saveDataRecord(backup) ||
    backup.format !== SAVE_BACKUP_FORMAT ||
    backup.version !== SAVE_BACKUP_VERSION
  ) {
    throw new Error("Backup format or version is not supported.");
  }
  return validateSaveBackupData(backup.save);
}

function installSaveBackup(save) {
  validateSaveBackupData(save);
  clearTimeout(saveTimer);
  saveTimer = null;
  saveDisabled = true;
  try {
    saveApi.save(save);
    return true;
  } catch (error) {
    saveDisabled = false;
    throw error;
  }
}

// The service-worker update path (index.html) reloads the page when a new
// deploy lands. Give it a way to flush first so a mid-session update can't
// eat the player's last few actions. pagehide covers the ordinary tab close,
// which had the same hole.
window.PQ_saveNow = saveNow;
window.addEventListener("pagehide", saveNow);

function finiteNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}
function normalizePackInventory(value, fallback) {
  const source = value && typeof value === "object" ? value : {};
  const base = fallback && typeof fallback === "object" ? fallback : {};
  return Object.fromEntries(
    Object.keys(PACKS).map((key) => [
      key,
      Math.max(
        0,
        Math.floor(finiteNumber(source[key], finiteNumber(base[key], 0))),
      ),
    ]),
  );
}
function normalizeWeekStats(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    earned: Math.round(finiteNumber(source.earned, 0)),
    crewEarned: Math.round(finiteNumber(source.crewEarned, 0)),
    opened: Math.max(0, Math.floor(finiteNumber(source.opened, 0))),
    rolls: Math.max(0, Math.floor(finiteNumber(source.rolls, 0))),
    keys: Math.max(0, Math.floor(finiteNumber(source.keys, 0))),
    errors: Math.max(0, Math.floor(finiteNumber(source.errors, 0))),
    smudges: Math.max(0, Math.floor(finiteNumber(source.smudges, 0))),
    best: Math.max(0, Math.round(finiteNumber(source.best, 0))),
    bestPack: String(source.bestPack || "standard"),
  };
}
function normalizeGumballHistory(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const outcome = ["item", "bundle", "dollar", "nothing"].includes(
        entry.outcome,
      )
        ? entry.outcome
        : "nothing";
      return {
        outcome,
        label: String(entry.label || "Nothing"),
        itemKind:
          entry.itemKind === "charm" || entry.itemKind === "dollar"
            ? entry.itemKind
            : "",
        itemType: typeof entry.itemType === "string" ? entry.itemType : "",
        week: Math.max(1, Math.floor(Number(entry.week) || 1)),
        day: Math.max(
          1,
          Math.min(DAYS_PER_WEEK, Math.floor(Number(entry.day) || 1)),
        ),
      };
    })
    .filter(Boolean)
    .slice(0, 10);
}
// Timestamped market samples for the speculation chart. Saves written before
// the chart existed carry hypeHistory but no hypeSamples, so `history` seeds a
// synthetic backfill walking backwards from now at the normal tick rate — the
// spacing is a guess, but it charts immediately instead of showing an empty
// plot until a minute of fresh ticks accumulates.
function normalizeHypeSamples(value, history, now) {
  const clean = Array.isArray(value)
    ? value
        .map((entry) => {
          if (!entry || typeof entry !== "object") return null;
          const t = Number(entry.t);
          const v = Number(entry.v);
          if (!Number.isFinite(t) || !Number.isFinite(v)) return null;
          return {
            t,
            v: Math.max(0.75, v),
            cause: HYPE_CAUSES.includes(entry.cause) ? entry.cause : null,
          };
        })
        .filter(Boolean)
        .sort((a, b) => a.t - b.t)
        .slice(-HYPE_HISTORY_LEN)
    : [];
  if (clean.length) return clean;
  const seed = Array.isArray(history) ? history.slice(-HYPE_HISTORY_LEN) : [];
  return seed.map((v, i) => ({
    t: now - (seed.length - 1 - i) * HYPE_TICK_MS,
    v: Math.max(0.75, Number(v) || 1),
    cause: null,
  }));
}
function normalizePendingCharmEffect(value) {
  const key = String(value || "");
  return CHARM_DEFS[key] && CHARM_DEFS[key].consumable ? key : "";
}
function normalizeDailyLead(value) {
  const key = String(value || "");
  return DAILY_LEAD_DEFS[key] ? key : "";
}
function normalizeDailyLeadStamp(value) {
  const match = /^(\d+):(\d+)$/.exec(String(value || ""));
  if (!match) return "";
  const week = Math.max(1, Math.floor(Number(match[1]) || 0));
  const day = Math.max(
    1,
    Math.min(DAYS_PER_WEEK, Math.floor(Number(match[2]) || 0)),
  );
  return `${week}:${day}`;
}
function normalizeContractReward(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    cash: Math.round(finiteNumber(source.cash, 0)),
    hype: finiteNumber(source.hype, 0),
    red: Math.max(0, Math.floor(finiteNumber(source.red, 0))),
    pipes: Math.max(0, Math.floor(finiteNumber(source.pipes, 0))),
  };
}
function normalizeContracts(value, index) {
  if (!Array.isArray(value)) return [];
  return value
    .map((raw, i) => {
      if (!raw || typeof raw !== "object") return null;
      // req drives contractMatches(); a non-object would crash the render.
      if (!raw.req || typeof raw.req !== "object") return null;
      return {
        id: String(raw.id || `contract-${i}-${Date.now()}`),
        title: String(raw.title == null ? "Contract" : raw.title),
        req: raw.req,
        count: Math.max(1, Math.floor(finiteNumber(raw.count, 1))),
        reward: normalizeContractReward(raw.reward),
        masteryReward: Math.min(
          CONTRACT_MASTERY_MP_MAX,
          Math.max(1, Math.floor(finiteNumber(raw.masteryReward, 1))),
        ),
        pinned: !!raw.pinned,
        pinnedDays: Math.min(
          CONTRACT_PIN_MAX_DAYS,
          Math.max(0, Math.floor(finiteNumber(raw.pinnedDays, 0))),
        ),
      };
    })
    .filter(Boolean)
    .slice(0, 12);
}
function normalizeContractStats(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    completed: Math.max(0, Math.floor(finiteNumber(source.completed, 0))),
    tier: Math.max(1, Math.floor(finiteNumber(source.tier, 1))),
    generatedWeek: Math.max(
      0,
      Math.floor(finiteNumber(source.generatedWeek, 0)),
    ),
    generatedDay: Math.max(0, Math.floor(finiteNumber(source.generatedDay, 0))),
  };
}
function normalizePatternShift(value) {
  const source =
    value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const board =
    Array.isArray(source.board) && source.board.length === 49
      ? source.board.map((piece) => Math.floor(finiteNumber(piece, -1)))
      : [];
  const validBoard =
    board.length === 49 && board.every((piece) => piece >= 0 && piece <= 3)
      ? board
      : [];
  return {
    stamp: String(source.stamp || "").slice(0, 32),
    sessionId: String(source.sessionId || "").slice(0, 96),
    seed: Math.max(0, Math.floor(finiteNumber(source.seed, 0))) >>> 0,
    board: validBoard,
    movesLeft: Math.max(
      0,
      Math.min(99, Math.floor(finiteNumber(source.movesLeft, 5))),
    ),
    round: Math.max(
      1,
      Math.min(999999, Math.floor(finiteNumber(source.round, 1))),
    ),
    roundComplete: source.roundComplete === true,
    rewardClaimed: source.rewardClaimed === true,
    purchases: Math.max(
      0,
      Math.min(99, Math.floor(finiteNumber(source.purchases, 0))),
    ),
  };
}
function normalizeSavedPenny(value, index) {
  if (!value || typeof value !== "object") return null;
  const grade =
    GRADES.find((entry) => entry.name === (value.grade && value.grade.name)) ||
    GRADES[2];
  const marks = normalizePennyMarks(value.marks, value.error);
  const error = marks[0] || ERROR_NONE;
  const authenticator =
    AUTHS.find(
      (entry) =>
        entry.name === (value.authenticator && value.authenticator.name),
    ) || AUTHS[3];
  const pennyValue = Math.round(
    finiteNumber(value.collectedValue ?? value.value, 1),
  );
  return Object.assign({}, value, {
    id: String(value.id || `saved-${index}-${Date.now()}`),
    year: value.year == null ? "UNKNOWN" : value.year,
    baseYear: Math.floor(
      finiteNumber(value.baseYear, finiteNumber(value.year, 0)),
    ),
    mint: String(value.mint || ""),
    grade: Object.assign({}, grade),
    error: Object.assign({}, error),
    marks,
    authenticator: Object.assign({}, authenticator),
    marketDemand: Math.max(0, finiteNumber(value.marketDemand, 1)),
    rarityMod: Math.max(0, finiteNumber(value.rarityMod, 1)),
    base: Math.round(finiteNumber(value.base, 1)),
    value: pennyValue,
    collectedValue: pennyValue,
    // Bucket and Smudge pennies are generated by virtual packs that are not
    // in PACKS, but their provenance still matters after a reload.
    sourcePack:
      PACKS[value.sourcePack] || ["bucket", "smudge"].includes(value.sourcePack)
        ? value.sourcePack
        : "standard",
    isKey: value.isKey === true,
    isCopper: value.isCopper === true,
    isRed: value.isRed === true,
    fixedValue: value.fixedValue === true,
    markBaseValue:
      value.markBaseValue == null
        ? undefined
        : Math.max(
            1,
            Math.round(finiteNumber(value.markBaseValue, pennyValue)),
          ),
  });
}

function normalizeOpenRoll(value) {
  const source =
    value && typeof value === "object" && !Array.isArray(value) ? value : null;
  if (
    !source ||
    !PACKS[source.pack] ||
    !Array.isArray(source.pennies) ||
    !source.pennies.length
  )
    return null;
  const pennies = source.pennies.map(normalizeSavedPenny);
  if (pennies.some((penny) => !penny)) return null;
  const pennyIds = new Set(pennies.map((penny) => penny.id));
  const collectedIds = new Set();
  const collected = (Array.isArray(source.collected) ? source.collected : [])
    .map(normalizeSavedPenny)
    .filter((penny) => {
      if (!penny || !pennyIds.has(penny.id) || collectedIds.has(penny.id))
        return false;
      collectedIds.add(penny.id);
      return true;
    })
    .slice(0, pennies.length);
  // A valid live roll always has at least one unpaid penny. If a save caught
  // the tiny window after the final payment but before finishRoll(), the cash
  // and collection are already authoritative, so discard only the stale shell.
  if (collected.length >= pennies.length) return null;
  let phase =
    source.phase === "reveal"
      ? "reveal"
      : source.phase === "crack"
        ? "crack"
        : "";
  if (!phase) return null;
  // A page can close after keepCurrent() pays a penny but before its reveal
  // timer paints the next card. IDs, not the stale timer index, are proof of
  // progress. A crack-phase save with paid entries is the same interrupted
  // transition and must resume in reveal.
  if (collected.length) phase = "reveal";
  const firstUnpaid = pennies.findIndex((penny) => !collectedIds.has(penny.id));
  const index = phase === "reveal" ? Math.max(0, firstUnpaid) : 0;
  const options = Array.isArray(source.princessOptions)
    ? source.princessOptions
        .filter((name) => markDefinition(name))
        .map((name) => markDefinition(name).name)
        .slice(0, PRINCESS_DOLLAR_CHOICES)
    : [];
  return {
    seed: Math.max(0, Math.floor(finiteNumber(source.seed, 0))) >>> 0,
    pack: source.pack,
    pennies,
    index,
    collected,
    collectedCents: collected.reduce(
      (sum, penny) => sum + Math.round(finiteNumber(penny.collectedValue, 0)),
      0,
    ),
    phase,
    princessUsed: source.princessUsed === true,
    princessOptions: options,
    keyDateToastPending: source.keyDateToastPending === true,
    welcomeCoachStep: ["next", "collect"].includes(source.welcomeCoachStep)
      ? source.welcomeCoachStep
      : "",
    bestFindBefore: Math.max(
      0,
      Math.round(finiteNumber(source.bestFindBefore, 0)),
    ),
  };
}

function loadSave() {
  try {
    const data = saveApi.load();
    if (!data) return false;
    G.difficulty = normalizeDifficulty(data.difficulty);
    G.cash = finiteNumber(data.cash, STARTING_CASH);
    G.shopVisited = data.shopVisited === true;
    G.treeVisited = data.treeVisited === true;
    G.crewVisited = data.crewVisited === true;
    G.autoCharmLastOpenedAt = Math.max(
      0,
      Number(data.autoCharmLastOpenedAt) || Date.now(),
    );
    G.keyHuntStreak = Math.max(
      0,
      Math.min(
        KEY_HUNT_STREAK_MAX,
        Math.floor(finiteNumber(data.keyHuntStreak, 0)),
      ),
    );
    G.packs = normalizePackInventory(data.packs);
    if (data.rolls)
      G.packs.standard += Math.max(0, Math.floor(finiteNumber(data.rolls, 0)));
    if (data.premiumRolls)
      G.packs.premium += Math.max(
        0,
        Math.floor(finiteNumber(data.premiumRolls, 0)),
      );
    G.debt = Math.max(0, finiteNumber(data.debt, 0));
    G.debtWeeks = Math.max(
      0,
      Math.floor(finiteNumber(data.debtWeeks, G.debt > 0 ? 1 : 0)),
    );
    G.lost = !!data.lost;
    G.recoveryPlanClaimed = data.recoveryPlanClaimed === true;
    G.recoveryPlanPending =
      G.recoveryPlanClaimed && data.recoveryPlanPending === true;
    G.pipes = Math.max(0, Number(data.pipes) || 0);
    G.crewUnlocked = !!data.crewUnlocked;
    // Worker energy caps depend on these fields. Load them before workers so
    // a high-energy crew is not clamped to the unupgraded cap first.
    G.industryUpgrades = normalizeIndustryUpgrades(data.industryUpgrades);
    G.energyOverflow = Math.max(
      0,
      Math.floor(Number(data.energyOverflow) || 0),
    );
    G.pennyWorkers = normalizePennyWorkers(data.pennyWorkers);
    G.nextWorkerId = Math.max(
      1,
      Number(data.nextWorkerId) || 1,
      nextWorkerIdFrom(G.pennyWorkers),
    );
    G.collection = Array.isArray(data.collection)
      ? data.collection
          .map(normalizeSavedPenny)
          .filter(Boolean)
          .slice(0, COLLECTION_MAX)
      : [];
    G.setCounts = collectionModel.normalizeCollection(data.setCounts || {});
    G.albums = normalizeAlbums(data.albums);
    G.pennypedia = normalizePennypedia(data.pennypedia);
    G.runTerms = normalizeRunTerms(data.runTerms);
    G.modifiers = normalizeModifiers(data.modifiers);
    G.modifierOffers = normalizeModifierOffers(data.modifierOffers);
    G.modifierDraftPending =
      data.modifierDraftPending == null ? false : !!data.modifierDraftPending;
    G.runVictory = !!data.runVictory;
    G.overdrive = !!data.overdrive;
    G.prestigeEligible = !!data.prestigeEligible;
    G.lastWeeklySummary =
      data.lastWeeklySummary && typeof data.lastWeeklySummary === "object"
        ? data.lastWeeklySummary
        : null;
    G.packMastery = normalizePackMastery(data.packMastery);
    G.packMasteryUpgrades = normalizePackMasteryUpgrades(
      data.packMasteryUpgrades,
    );
    G.packMasteryInvestments = normalizePackMasteryInvestments(
      data.packMasteryInvestments,
    );
    G.packMasteryPoints =
      data.packMasteryPoints == null
        ? Object.values(G.packMastery).reduce((sum, opened) => sum + opened, 0)
        : Math.max(0, Math.floor(Number(data.packMasteryPoints) || 0));
    G.runPerks = normalizeRunPerks(data.runPerks);
    G.draftOffers = normalizeDraftOffers(data.draftOffers);
    G.draftPending = data.draftPending == null ? true : !!data.draftPending;
    G.contracts = normalizeContracts(data.contracts);
    G.contractStats = normalizeContractStats(data.contractStats);
    G.patternShift = normalizePatternShift(data.patternShift);
    G.patternShiftStreak = Math.min(
      5,
      Math.max(0, Math.floor(finiteNumber(data.patternShiftStreak, 0))),
    );
    G.achievements = normalizeAchievements(data.achievements);
    G.stats = normalizeStats(data.stats);
    G.charms = normalizeCharms(data.charms);
    G.pendingCharmEffect = normalizePendingCharmEffect(data.pendingCharmEffect);
    G.dollars = normalizeDollars(data.dollars);
    G.wallet = normalizeWallet(data.wallet, G.dollars);
    const itemSuffix = G.dollars.reduce((max, dollar) => {
      const match = /(?:^|-)\s*(\d+)$/.exec(dollar.id);
      return Math.max(max, match ? Number(match[1]) + 1 : 1);
    }, 1);
    G.nextItemId = Math.max(
      itemSuffix,
      Math.floor(Number(data.nextItemId) || 1),
    );
    G.dollarTree = normalizeDollarTree(data.dollarTree);
    G.gumballRolls = Math.max(0, Math.floor(Number(data.gumballRolls) || 0));
    G.gumballHistory = normalizeGumballHistory(data.gumballHistory);
    G.gumballLastResult =
      data.gumballLastResult && typeof data.gumballLastResult === "object"
        ? normalizeGumballHistory([data.gumballLastResult])[0] || null
        : G.gumballHistory[0] || null;
    G.gumballPity = data.gumballPity === true;
    G.dollarValueBonus = Number(data.dollarValueBonus) === 1.5 ? 1.5 : 1;
    G.neverWorkLastGrant = Object.assign(
      { week: 0, day: 0 },
      data.neverWorkLastGrant || {},
    );
    G.copperBucket = normalizeCopperBucket(data.copperBucket, Date.now());
    G.supplyUpgrades = normalizeSupplyUpgrades(data.supplyUpgrades);
    G.supplyUses = normalizeSupplyUses(data.supplyUses);
    G.noEnergyCapToday = !!data.noEnergyCapToday;
    G.marketSeason = MARKET_SEASONS[data.marketSeason]
      ? data.marketSeason
      : "steady";
    G.hype = Math.max(0.75, Number(data.hype) || 1);
    G.hypeHistory =
      Array.isArray(data.hypeHistory) && data.hypeHistory.length
        ? data.hypeHistory
            .slice(-HYPE_HISTORY_LEN)
            .map((value) => Math.max(0.75, Number(value) || 1))
        : Array.from({ length: HYPE_HISTORY_LEN }, () => G.hype);
    while (G.hypeHistory.length < HYPE_HISTORY_LEN)
      G.hypeHistory.unshift(G.hypeHistory[0] || G.hype);
    G.hypeSamples = normalizeHypeSamples(
      data.hypeSamples,
      G.hypeHistory,
      Date.now(),
    );
    G.marketWeekStartHype = Math.max(
      0.75,
      Number(data.marketWeekStartHype) ||
        ((Number(data.week) || 1) === 1 ? 1 : G.hype),
    );
    G.prestige = normalizePrestige(data.prestige);
    G.upgrades = Object.assign(
      { magnifier: 0, gloves: 0, grader: 0, radar: 0 },
      data.upgrades,
    );
    G.bestFind = Math.max(0, Math.round(finiteNumber(data.bestFind, 0)));
    G.totalOpened = Math.max(0, Math.floor(finiteNumber(data.totalOpened, 0)));
    G.lifetimeEarned = Math.round(finiteNumber(data.lifetimeEarned, 0));
    G.week = Math.max(1, Math.floor(finiteNumber(data.week, 1)));
    // Older post-win saves stored the cosmetic flag as false because
    // Overdrive had no mechanical payload yet. Preserve their earned route
    // once the saved week has actually been normalized.
    if (!G.overdrive && G.runVictory && G.week >= 7) G.overdrive = true;
    G.weeklyGoal = Math.max(
      1,
      Math.round(Number(data.weeklyGoal) || calculateWeeklyGoal(G.week)),
    );
    // The early quota curve was reduced after live-route testing. Existing
    // saves should receive that relief immediately instead of being trapped
    // on a retired opening target until Monday. Week 4 is included because the
    // late curve now starts at week 5, dropping week 4 from $2,500 to $600.
    if (G.week <= 4)
      G.weeklyGoal = Math.min(G.weeklyGoal, calculateWeeklyGoal(G.week));
    // Existing saves retain their stored goal. Raise late-run saves onto the
    // new week-scaled floor immediately rather than waiting for next Monday.
    if (G.week >= 6) {
      const difficultyFloor = Math.max(
        1,
        Math.round(weeklyGoalForWeek(G.week) * difficultyDef().goalMult),
      );
      G.weeklyGoal = Math.max(G.weeklyGoal, difficultyFloor);
    }
    // Pre-crew saves have no flag. G.week is the week about to be played, so a
    // save that banked the unlock week sits at unlockWeek + 1 or later.
    if (!("crewUnlocked" in data) && G.week > crewUnlockWeek()) {
      G.crewUnlocked = true;
      if (G.pipes <= 0) G.pipes = CREW_UNLOCK_PIPE_GRANT;
    }
    G.day = Math.max(
      1,
      Math.min(DAYS_PER_WEEK, Math.floor(finiteNumber(data.day, 1))),
    );
    G.dailyLead = normalizeDailyLead(data.dailyLead);
    G.dailyLeadStamp = normalizeDailyLeadStamp(data.dailyLeadStamp);
    if (!G.dailyLead || G.dailyLeadStamp !== `${G.week}:${G.day}`) {
      G.dailyLead = "";
      G.dailyLeadStamp = "";
    }
    G.openRoll = normalizeOpenRoll(data.openRoll);
    G.current =
      G.openRoll && G.openRoll.phase === "reveal"
        ? G.openRoll.pennies[G.openRoll.index]
        : null;
    G.redPennies = Math.max(0, Math.floor(finiteNumber(data.redPennies, 0)));
    // Old saves stored one capped "printer level" that drove both count and
    // output. Carrying it over as the count keeps their pennies/day identical.
    G.printers = Math.max(0, Math.floor(Number(data.printers) || 0));
    G.printerTune = Math.max(0, Math.floor(Number(data.printerTune) || 0));
    G.printerParts = normalizePrinterParts(data.printerParts);
    G.printerRig = normalizePrinterRig(data.printerRig, G.printerParts);
    G.printerScrap = Math.max(0, Math.floor(Number(data.printerScrap) || 0));
    G.nextPrinterPartId = Math.max(
      nextPrinterPartIdFrom(G.printerParts),
      Math.floor(Number(data.nextPrinterPartId) || 1),
    );
    G.printerPennyRemainder =
      Math.max(0, Number(data.printerPennyRemainder) || 0) % 1;
    G.factories = Math.max(0, Math.floor(Number(data.factories) || 0));
    G.factoryLevel = Math.max(0, Math.floor(Number(data.factoryLevel) || 0));
    G.mines = Math.max(0, Math.floor(Number(data.mines) || 0));
    G.mineLevel = Math.max(0, Math.floor(Number(data.mineLevel) || 0));
    G.beddingLevel = Math.min(2, Math.max(0, Number(data.beddingLevel) || 0));
    G.redPackDaily = !!data.redPackDaily;
    G.redPackLastBought = Object.assign(
      { week: 0, day: 0 },
      data.redPackLastBought || {},
    );
    G.redDrinkBonusLastGranted = Object.assign(
      { week: 0, day: 0 },
      data.redDrinkBonusLastGranted || {},
    );
    G.freeCoffeeLastGranted = Object.assign(
      { week: 0, day: 0 },
      data.freeCoffeeLastGranted || {},
    );
    G.smudgeLastSeen = Object.assign(
      { week: 0, day: 0 },
      data.smudgeLastSeen || {},
    );
    G.glizzyCredits = Math.max(0, Math.floor(Number(data.glizzyCredits) || 0));
    G.marketSupplyHidden = !!data.marketSupplyHidden;
    G.marketDirectionBet =
      data.marketDirectionBet && typeof data.marketDirectionBet === "object"
        ? data.marketDirectionBet
        : null;
    G.marketDayStartHype =
      data.marketDayStartHype == null
        ? G.hype
        : Math.max(0.75, Number(data.marketDayStartHype) || G.hype);
    G.marketActionDiscountLast = Object.assign(
      { week: 0, day: 0 },
      data.marketActionDiscountLast || {},
    );
    G.raymondDuelLastWeek = Math.max(
      0,
      Math.floor(Number(data.raymondDuelLastWeek) || 0),
    );
    const pendingDuelWeek = Math.max(
      0,
      Math.floor(Number(data.raymondDuelPendingWeek) || 0),
    );
    G.raymondDuelPendingWeek =
      pendingDuelWeek === G.week &&
      G.day >= DAYS_PER_WEEK &&
      G.week % RAYMOND_DUEL_INTERVAL === 0
        ? pendingDuelWeek
        : 0;
    G.raymondDuelGoalMultiplier = Math.max(
      1,
      Math.min(2, Number(data.raymondDuelGoalMultiplier) || 1),
    );
    G.raymondDuelLastResult =
      data.raymondDuelLastResult &&
      typeof data.raymondDuelLastResult === "object"
        ? data.raymondDuelLastResult
        : null;
    if (G.raymondDuelGoalMultiplier > 1)
      G.weeklyGoal = Math.max(G.weeklyGoal, calculateCurrentWeeklyGoal());
    G.marketPulse = Math.max(0, Number(data.marketPulse) || 0);
    G.pressReleasesThisWeek = Math.max(
      0,
      Math.floor(Number(data.pressReleasesThisWeek) || 0),
    );
    G.trumpsThisWeek = Math.max(
      0,
      Math.floor(Number(data.trumpsThisWeek) || 0),
    );
    G.irFirmsThisWeek = Math.max(
      0,
      Math.floor(Number(data.irFirmsThisWeek) || 0),
    );
    G.energy = normalizeEnergy(data.energy ?? currentEnergyMax());
    G.settings = Object.assign(
      {
        volume: 0.2,
        muteSfx: false,
        musicVolume: 0.2,
        muteMusic: false,
        reduceFlash: false,
        reduceMotion: false,
        reduceParticles: false,
        highContrast: false,
        largeText: false,
        analyticsOptOut: false,
        uiScale: 1.5,
        visualFilter: "film",
        language: "en",
      },
      data.settings,
    );
    G.weekStats = normalizeWeekStats(data.weekStats);
    restoreRngState(data.rng);
    return true;
  } catch (_e) {
    return false;
  }
}

// -------------------------------------------------------------------------
// Audio: engine sound registry holds the synth patches, WebAudio plays them
