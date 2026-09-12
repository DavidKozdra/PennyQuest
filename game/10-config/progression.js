// Static progression catalogs. Runtime code derives costs and availability
// from these records; avoid embedding mutable state or DOM behavior here.
const PACKS = {
  standard: {
    name: "COPPER GOLD",
    cost: ROLL_COST,
    currency: "cash",
    size: 50,
    energy: COPPER_GOLD_ENERGY,
    unlockWeek: 1,
    role: "reliable baseline",
    expectedReturnRatio: 1.41,
    variance: 0.12,
    colors: ["#8d5a2b", "#e8c07a"],
    desc: "50 bank pennies at face value. ",
  },
  lucky: {
    name: "LUCKY STARS",
    cost: 12,
    currency: "cash",
    size: 5,
    energy: 5,
    unlockWeek: 3,
    role: "cheap key-date variance",
    expectedReturnRatio: 1.76,
    variance: 0.42,
    colors: ["#2a1a0f", "#c9a86a"],
    desc: "5 pennies Raymond pre-sorted. He's lazy — sometimes he misses a good one.",
  },
  premium: {
    name: "PREMIUM",
    cost: PREMIUM_COST,
    currency: "cash",
    size: 50,
    energy: CRACK_ENERGY,
    unlockWeek: 1,
    role: "expensive quality route",
    expectedReturnRatio: 1.55,
    variance: 0.34,
    colors: ["#4b0082", "#c77dff"],
    desc: "Hand-picked mints. Good, not great.",
  },
  certified: {
    name: "CHIPPEDCOINS CERTIFIED",
    cost: CERTIFIED_COST,
    currency: "cash",
    size: 10,
    energy: CERTIFIED_ENERGY,
    unlockWeek: 4,
    role: "quota-scaled controlled risk",
    expectedReturnRatio: 2.27,
    variance: 0.88,
    colors: ["#005f46", "#00ff9d"],
    desc: "Wild certified distribution: 15% of the quota up to 3x it. Averages about the quota — but roughly a third of slabs come up short.",
  },
  lawsuit: {
    name: "LAW SUIT PACK",
    cost: LAWSUIT_COST,
    currency: "cash",
    size: 1,
    energy: LAWSUIT_ENERGY,
    unlockWeek: 8,
    role: "positive-edge true gamble",
    expectedReturnRatio: LAWSUIT_EXPECTED_RETURN_RATIO,
    variance: 2.4,
    colors: ["#561515", "#ffcf4a"],
    desc: "True gamble: lose 40% of the quota or win up to 5× it. Average outcome is slightly positive, but variance is brutal.",
  },
  estate: {
    name: "ESTATE JAR",
    cost: 250,
    currency: "cash",
    size: 25,
    energy: 10,
    unlockWeek: 5,
    role: "old-copper key hunt",
    expectedReturnRatio: 1.56,
    variance: 0.68,
    colors: ["#3d2f1f", "#d6b26a"],
    desc: "Grandma copper. Nothing like the smell of copper to make you happy to grieve.",
  },
  bankbox: {
    name: "CEO PACK",
    cost: 120,
    currency: "cash",
    size: 100,
    energy: 35,
    unlockWeek: 6,
    role: "safe automation volume",
    expectedReturnRatio: 1.18,
    variance: 0.18,
    colors: ["#1f4c5c", "#8bd3e6"],
    desc: "A brick straight from the bank counter. Face value in, copper value out.",
  },
  mold: {
    name: "BASKET OF MOLDY OLD PENNIES",
    cost: 50,
    currency: "cash",
    size: 40,
    energy: 10,
    unlockWeek: 3,
    role: "error-focused route",
    expectedReturnRatio: 1.32,
    variance: 0.76,
    colors: ["#273f21", "#9bc46b"],
    desc: "Cheap old rolls. High error stink, worse condition.",
  },
  auction: {
    name: "AUCTION LOT",
    cost: 4500,
    currency: "cash",
    size: 30,
    energy: 28,
    unlockWeek: 7,
    role: "seed-dependent jackpot",
    expectedReturnRatio: 1.58,
    variance: 1.9,
    colors: ["#512c63", "#ffd166"],
    desc: "Big promises in a velvet bag. Jackpot profile changes by seed.",
  },
  red: {
    name: "RED PACK",
    cost: RED_PREMIUM_COST,
    currency: "red",
    size: 100,
    energy: 5,
    unlockWeek: 2,
    role: "red currency supply",
    expectedReturnRatio: 1.0,
    variance: 1.25,
    colors: ["#7a1010", "#ff6b6b"],
    desc: "Premium pool, 5× red penny odds. Paid in red.",
  },
  smudge: {
    name: "SMUDGE PACK",
    cost: SMUDGE_COST,
    currency: "cash",
    size: SMUDGE_PACK_SIZE,
    energy: SMUDGE_ENERGY,
    unlockWeek: 10,
    role: "mark synergy",
    expectedReturnRatio: 1.06,
    variance: 0.9,
    colors: ["#3a2f3a", "#b8a1c9"],
    desc: "5 guaranteed Smudge Marks and 5 clean pennies. Every clean penny in the pack makes each smudge worth 5% more.",
  },
};

// Packs unlock on week alone, so every lock label falls through to the
// "Unlocks week N" default. Keyed overrides live here if that ever changes.
const PACK_UNLOCK_LABELS = {};

const ACHIEVEMENT_DEFS = {
  two_yachts_money: {
    title: "Two Yachts Money !",
    requirement: "Make Raymond $100,000",
    target: 10000000,
    scope: "lifetime",
    masteryPoints: 15,
  },
  every_penny_family: {
    title: '"Every penny your family has is mine"',
    requirement: "Be in debt every other week until you have 5 debt weeks",
    target: 5,
    scope: "run",
    masteryPoints: 8,
  },
  monkey_business: {
    title: "Monkey business",
    requirement: "Earn 1,000,000 pennies from penny monkeys",
    target: 1000000,
    scope: "lifetime",
    masteryPoints: 12,
  },
  foley_rich: {
    title: "Foley said we would be rich finally some thing he didnt lie about",
    requirement: "Earn 2,000,000 pennies total",
    target: 2000000,
    scope: "lifetime",
    masteryPoints: 15,
  },
  every_penny: {
    title: "EVERY PENNY",
    requirement: "Find 1000 different types of penny",
    target: 1000,
    scope: "lifetime",
    masteryPoints: 20,
  },
  pack: {
    title: "Pack",
    requirement: "Open every pack type in one run",
    target: Object.keys(PACKS).length,
    scope: "run",
    masteryPoints: 8,
  },
  teaching_you: {
    title: '"I am teaching you " - Moron',
    requirement: "Do the tutorial 3 times in a single run",
    target: 3,
    scope: "run",
    masteryPoints: 5,
  },
  cut_throat_new_york: {
    title:
      '" I am cut throat I am from new york " - real thing an adult man told me',
    requirement:
      "Win the five-week Raymond table while you are already in debt",
    target: 1,
    scope: "run",
    masteryPoints: 15,
  },
  redshit_losers: {
    title: "RedShit Losers",
    requirement: "Collect 1000 red pennies",
    target: 1000,
    scope: "lifetime",
    masteryPoints: 12,
  },
  king_of_copper: {
    title: "KING OF COPPER",
    requirement:
      "Hold the #1 online leaderboard rank for 1 continuous minute while viewing the leaderboard",
    target: 60,
    scope: "lifetime",
    masteryPoints: 20,
  },
};

const WORKER_SPECS = {
  sorter: {
    name: "Sorter",
    desc: "+grade odds",
    apply(up, worker) {
      up.gloves += 1 + Math.floor((worker.xp || 0) / 500);
    },
  },
  historian: {
    name: "Historian",
    desc: "+old/key odds",
    apply(up, worker) {
      up.radar += 1 + Math.floor((worker.xp || 0) / 600);
    },
  },
  scrapper: {
    name: "Scrapper",
    desc: "+pipe finds",
    apply(up) {
      up.pipeBonus = (up.pipeBonus || 0) + 0.02;
    },
  },
  hype: {
    name: "Hype Rat",
    desc: "+worker sale value",
    apply(up) {
      up.workerValue = (up.workerValue || 0) + 0.08;
    },
  },
  red: {
    name: "Red Hunter",
    desc: "+red penny odds",
    apply(up) {
      up.redBonus = (up.redBonus || 0) + 0.0006;
    },
  },
};
const WORKER_PRESETS = {
  safe: {
    name: "Safe",
    packKey: "standard",
    tag: "reliable cash",
    expectedValueMult: 1,
  },
  profit: {
    name: "Profit",
    packKey: "premium",
    tag: "quality route",
    expectedValueMult: 1.05,
  },
  keyHunt: {
    name: "Key Hunt",
    packKey: "lucky",
    tag: "key dates",
    expectedValueMult: 1.12,
    radar: 2,
  },
  errorHunt: {
    name: "Error Hunt",
    packKey: "mold",
    tag: "errors",
    expectedValueMult: 1.1,
    magnifier: 2,
  },
  redHunt: {
    name: "Red Hunt",
    packKey: "premium",
    tag: "red pennies",
    expectedValueMult: 1,
    redBonus: 0.0012,
  },
};

const MARKET_SEASONS = {
  steady: {
    name: "Steady Table",
    desc: "No special pressure.",
    value: 1,
    hypeDrift: 0,
    contract: 1,
  },
  boom: {
    name: "Copper Boom",
    desc: "+15% penny values, packs cost 10% more.",
    value: 1.15,
    packCost: 1.1,
    hypeDrift: 0.08,
    contract: 1,
  },
  zinc: {
    name: "Zinc Panic",
    desc: "Zinc trash is suddenly collectible.",
    value: 1,
    zincValue: 1.8,
    hypeDrift: -0.03,
    contract: 1,
  },
  convention: {
    name: "Collector Convention",
    desc: "Contracts pay 35% more.",
    value: 1,
    hypeDrift: 0.02,
    contract: 1.35,
  },
  crackdown: {
    name: "Fraud Crackdown",
    desc: "Raw pennies sell worse; authenticated ones shine.",
    value: 1,
    rawPenalty: 0.85,
    authBonus: 1.12,
    hypeDrift: -0.04,
    contract: 1.1,
  },
  redweek: {
    name: "Red Week",
    desc: "Red penny odds and red rewards rise.",
    value: 1.05,
    redBonus: 0.0015,
    hypeDrift: 0.04,
    contract: 1.15,
  },
};

const PRESTIGE_PERKS = {
  copperBlood: {
    name: "Copper Blood",
    desc: "+5% penny value per level.",
    max: 20,
    cost: (n) => 4 + n * 3,
  },
  raymondCredit: {
    name: "Raymond Credit",
    desc: "-3% weekly quotas per level.",
    max: 10,
    cost: (n) => 6 + n * 4,
  },
  packMemory: {
    name: "Pack Memory",
    desc: "Start with better packs and unlock pack tiers earlier.",
    max: 5,
    cost: (n) => 10 + n * 8,
  },
  crewUnion: {
    name: "Crew Union",
    desc: "+1 worker XP per pack per level. Rank 1 also unlocks crew a week early.",
    max: 5,
    cost: (n) => 12 + n * 8,
  },
  marketLies: {
    name: "Market Lies",
    desc: "Marketing actions hit harder.",
    max: 10,
    cost: (n) => 8 + n * 5,
  },
  albumMemory: {
    name: "Album Memory",
    desc: "Album bonuses count stronger.",
    max: 10,
    cost: (n) => 8 + n * 5,
  },
};

const ALBUM_DEFS = {
  wheat_years: {
    name: "Wheat Years",
    rewardText: "+8% key-date odds",
    bonus: { keyChance: 0.08 },
    slots: [
      {
        id: "early",
        label: "1909-1919 copper",
        count: 3,
        match: { yearMax: 1919, copper: true },
      },
      {
        id: "middle",
        label: "1920-1939 copper",
        count: 5,
        match: { yearMin: 1920, yearMax: 1939, copper: true },
      },
      {
        id: "late",
        label: "1940-1958 copper",
        count: 8,
        match: { yearMin: 1940, yearMax: 1958, copper: true },
      },
    ],
  },
  error_freaks: {
    name: "Error Freaks",
    rewardText: "+10% error value",
    bonus: { errorValue: 0.1 },
    slots: [
      { id: "any", label: "Any errors", count: 10, match: { error: true } },
      {
        id: "good",
        label: "Non-bad errors",
        count: 4,
        match: { goodError: true },
      },
      {
        id: "wild",
        label: "Rare errors",
        count: 1,
        match: { rareError: true },
      },
    ],
  },
  mint_condition: {
    name: "Mint Condition",
    rewardText: "+6% all penny value",
    bonus: { value: 0.06 },
    slots: [
      { id: "mint", label: "Mint grade", count: 12, match: { grade: "Mint" } },
      {
        id: "mid",
        label: "Mid or better",
        count: 35,
        match: { minGradeIndex: 1 },
      },
    ],
  },
  red_shrine: {
    name: "Red Penny Shrine",
    rewardText: "+5% red penny odds",
    bonus: { redChance: 0.05 },
    slots: [
      { id: "red", label: "Red pennies", count: 8, match: { red: true } },
      {
        id: "redkey",
        label: "Red or key-date trophies",
        count: 12,
        match: { redOrKey: true },
      },
    ],
  },
  raymond_favorites: {
    name: "Raymond's Favorites",
    rewardText: "-5% weekly quotas",
    bonus: { goalDiscount: 0.05 },
    slots: [
      { id: "keys", label: "Key dates", count: 6, match: { key: true } },
      {
        id: "auth",
        label: "Authenticated pennies",
        count: 20,
        match: { authenticated: true },
      },
      {
        id: "value",
        label: "$1+ pennies",
        count: 10,
        match: { minValue: 100 },
      },
    ],
  },
};

const ALBUM_TIERS = [
  { name: "Bronze", requirement: 0.25, reward: 0.25 },
  { name: "Silver", requirement: 0.5, reward: 0.5 },
  { name: "Gold", requirement: 1, reward: 1 },
  { name: "Complete", requirement: 2, reward: 1.5 },
  { name: "Insane", requirement: 4, reward: 2.5 },
];

// Legacy saves can contain three randomly drawn clauses. They only become
// active on difficulties that require trade-offs; current runs use the drafted
// modifier cards below instead.
const TERMS_START_WEEK = 3;
const RUN_TERM_DEFS = {
  bank_markup: {
    name: "BANK MARKUP",
    desc: "Penny packs cost 60% more.",
    packCost: 1.6,
    bad: true,
  },
  raymonds_share: {
    name: "RAYMOND'S SHARE",
    desc: "Weekly goals are 25% higher.",
    goal: 1.25,
    bad: true,
  },
  sealed_premium: {
    name: "SEALED PREMIUM",
    desc: "Premium, certified and red packs are unavailable.",
    blocks: ["premium", "certified", "red"],
    bad: true,
  },
  hype_seizure: {
    name: "HYPE SEIZURE",
    desc: "Copper hype moves twice as violently.",
    volatility: 2,
    bad: true,
  },
  error_hunt: {
    name: "ERROR HUNT",
    desc: "More errors; error pennies sell for 20% more.",
    errorChance: 0.12,
    errorValue: 0.2,
  },
  red_weather: {
    name: "RED WEATHER",
    desc: "Red penny odds are sharply higher.",
    redChance: 0.0012,
  },
  copper_crazed: {
    name: "COPPER CRAZED",
    desc: "Copper is +15%; zinc is -25%.",
    copperValue: 1.15,
    zincValue: 0.75,
  },
  raymonds_friend: {
    name: "RAYMOND'S FRIEND",
    desc: "Raymond lowers the weekly quota by 12%.",
    goal: 0.88,
  },
  raw_deal: {
    name: "RAW DEAL",
    desc: "Raw coins gain 30%; authenticated coins lose 10%.",
    rawValue: 1.3,
    authValue: 0.9,
  },
};

// Modifier cards turn run difficulty into a build choice. `runTerms` remains
// valid for old saves; new choices are persisted in `G.modifiers`.
const MODIFIER_DEFS = {
  bank_markup: {
    id: "bank_markup",
    name: "BANK MARKUP",
    description: "Penny packs cost more, but pack mastery rewards are doubled.",
    penaltyCopy: "Penny packs cost 25% more.",
    rewardCopy: "Every pack awards 2× mastery points.",
    affectedSystems: ["packs", "mastery"],
    penalty: { packCost: 1.25 },
    reward: { masteryPoints: 2 },
    minimumViableStrategyTags: ["standard", "automation", "cash"],
    unlockWeek: 2,
    difficultyRating: 2,
    desc: "Penny packs cost 25% more; pack mastery rewards are doubled.",
    packCost: 1.25,
  },
  sealed_premium: {
    id: "sealed_premium",
    name: "SEALED PREMIUM",
    description:
      "Premium is blocked, but Certified unlocks one week early and gains a bonus floor.",
    penaltyCopy: "Premium packs are unavailable.",
    rewardCopy:
      "Certified unlocks 1 week early with a 20% weekly-quota value floor.",
    affectedSystems: ["packs", "certified"],
    penalty: { blocks: ["premium"] },
    reward: { certifiedUnlockWeeks: 1, certifiedFloor: 0.2 },
    minimumViableStrategyTags: ["standard", "lucky", "mold", "estate"],
    unlockWeek: 2,
    difficultyRating: 3,
    desc: "Premium is blocked; Certified unlocks early and gains a bonus floor.",
    blocks: ["premium"],
  },
  zinc_panic: {
    id: "zinc_panic",
    name: "ZINC PANIC",
    description:
      "Zinc pennies gain value, copper loses value, and Mold packs are discounted.",
    penaltyCopy: "Copper penny value drops 15%.",
    rewardCopy: "Zinc gains 80% value and Mold packs cost 30% less.",
    affectedSystems: ["market", "packs"],
    penalty: { copperValue: 0.85 },
    reward: { zincValue: 1.8, moldPackCost: 0.7 },
    minimumViableStrategyTags: ["mold", "error", "market"],
    unlockWeek: 2,
    difficultyRating: 2,
    desc: "Zinc is collectible; copper loses 15%; Mold packs are 30% cheaper.",
    copperValue: 0.85,
    zincValue: 1.8,
    moldPackCost: 0.7,
  },
  hungry_crew: {
    id: "hungry_crew",
    name: "HUNGRY CREW",
    description:
      "Workers cost more to fund, but crew earnings gain a multiplier.",
    penaltyCopy: "Worker pack funding costs 35% more.",
    rewardCopy: "Crew earnings increase by 50%.",
    affectedSystems: ["crew"],
    penalty: { crewCost: 1.35 },
    reward: { crewIncome: 1.5 },
    minimumViableStrategyTags: ["crew", "automation"],
    unlockWeek: 4,
    difficultyRating: 3,
    desc: "Crew funding costs 35% more; crew earnings are multiplied by 1.5.",
    crewCost: 1.35,
    crewIncome: 1.5,
  },
  raymonds_share: {
    id: "raymonds_share",
    name: "RAYMOND'S SHARE",
    description: "The goal increases, but contracts pay more.",
    penaltyCopy: "Weekly quotas increase by 15%.",
    rewardCopy: "Contracts pay 50% more.",
    affectedSystems: ["goal", "contracts"],
    penalty: { goal: 1.15 },
    reward: { contract: 1.5 },
    minimumViableStrategyTags: ["contracts", "value", "standard"],
    unlockWeek: 3,
    difficultyRating: 3,
    desc: "Weekly goals are 15% higher; contracts pay 50% more.",
    goal: 1.15,
    contract: 1.5,
  },
  energy_crunch: {
    id: "energy_crunch",
    name: "ENERGY CRUNCH",
    description:
      "Daily energy is lower, but energy upgrades and drinks are stronger.",
    penaltyCopy: "Maximum daily energy drops 20%.",
    rewardCopy: "Energy upgrades gain 35%; drinks restore 40% more.",
    affectedSystems: ["energy", "supplies"],
    penalty: { energyMax: 0.8 },
    reward: { energyUpgrade: 1.35, drinkEnergy: 1.4 },
    minimumViableStrategyTags: ["energy", "automation", "cheap-packs"],
    unlockWeek: 3,
    difficultyRating: 3,
    desc: "Daily energy is 20% lower; energy upgrades and drinks are 35% stronger.",
    energyMax: 0.8,
    drinkEnergy: 1.4,
  },
  red_weather: {
    id: "red_weather",
    name: "RED WEATHER",
    description:
      "Red pennies are more common, but ordinary penny pack value is reduced.",
    penaltyCopy: "Ordinary penny pack value drops 10%.",
    rewardCopy: "Red penny odds are doubled.",
    affectedSystems: ["red", "packs"],
    penalty: { value: 0.9 },
    reward: { redChance: 2 },
    minimumViableStrategyTags: ["red", "lucky", "standard"],
    unlockWeek: 5,
    difficultyRating: 4,
    desc: "Red odds double; ordinary pack value is reduced by 10%.",
    value: 0.9,
    redChance: 0.001,
  },
  auction_heat: {
    id: "auction_heat",
    name: "AUCTION HEAT",
    description: "Auction becomes available early with a wider jackpot spread.",
    penaltyCopy: "Auction outcomes become 50% more volatile.",
    rewardCopy: "Auction unlocks early and its jackpot ceiling rises 75%.",
    affectedSystems: ["auction", "variance"],
    penalty: { auctionVariance: 1.5 },
    reward: { auctionUnlockWeek: 1, jackpot: 1.75 },
    minimumViableStrategyTags: ["auction", "cash", "jackpot"],
    unlockWeek: 6,
    difficultyRating: 5,
    desc: "Auction unlocks early; its jackpot range is wider and its top end is higher.",
    unlocks: ["auction"],
  },
};
const RUN_MODIFIER_DEFS = MODIFIER_DEFS;

const PACK_MASTERY_THRESHOLDS = [10, 50, 250, 1000];
const PACK_MASTERY_NAMES = [
  "Familiar",
  "Specialist",
  "Expert",
  "Raymond Certified",
];
const PACK_TRAINING_BASE_COSTS = [5, 15, 50, 150];
// Pack training improves value and discounts, so its payoff grows with the
// sticker price. Use a logarithmic multiplier: a Smudge Pack costs 4,000x a
// Lucky Stars pack, but training it only costs about 5x as much. Red Packs
// use their debt cash-out value so their separate currency compares fairly.
function packTrainingCashPrice(key) {
  const pack = PACKS[key];
  if (!pack) return ROLL_COST;
  return pack.currency === "red" ? pack.cost * CASH_OUT_RATE : pack.cost;
}
function packTrainingCost(key, level) {
  const base = PACK_TRAINING_BASE_COSTS[Math.max(0, Math.floor(level))];
  if (!base) return 0;
  const multiplier = Math.max(
    0.8,
    Math.min(5, 1 + Math.log10(packTrainingCashPrice(key) / ROLL_COST)),
  );
  const raw = base * multiplier;
  return raw >= 25
    ? Math.max(5, Math.round(raw / 5) * 5)
    : Math.max(1, Math.round(raw));
}
// After each week summary, every pack already in inventory gets one chance to
// duplicate. Each BOX stack adds five percentage points to that chance.
const BOX_DUPLICATE_CHANCE = 0.05;
const BOX_MAX_STACKS = 4;
const PACK_MASTERY_BRANCHES = {
  automation: {
    title: "PACK AUTOMATION",
    copy: "Keep the original bundle and automation nodes here.",
  },
  red: {
    title: "RED PENNY BRANCH",
    copy: "Lane A buys red value. Lane B buys red supply. They meet at the Red Dollar.",
  },
  market: {
    title: "MARKET MANIPULATION BRANCH",
    copy: "Press releases, coffee leverage, trading the copper desk like it owes you money, and the fast food economics that follow.",
  },
};
const PACK_MASTERY_UPGRADES = {
  rubberBands: {
    name: "RUBBER BANDS",
    cost: 3,
    costStep: 5,
    costEvery: 5,
    desc: "8% chance per stack that opening a pack doesn't use it up. 13 stacks and packs are free forever. Costs +5 MP every 5 stacks.",
    branch: "automation",
    tier: "A",
  },
  box: {
    name: "BOX",
    cost: 10,
    max: BOX_MAX_STACKS,
    requires: "rubberBands",
    desc: "After each week summary, every pack you own has a 5% chance per stack to duplicate.",
    branch: "automation",
    tier: "B",
    duplicateChance: BOX_DUPLICATE_CHANCE,
  },
  uber: {
    name: "UBER FOR COPPER",
    cost: 100,
    max: 1,
    requires: "box",
    desc: "A free Copper Gold pack arrives pre-opened every day.",
    branch: "automation",
    tier: "C",
  },
  amazon: {
    name: "AMAZON FOR COPPER",
    cost: 1000,
    max: 1,
    requires: "uber",
    desc: "Each day, buy and pre-open one of every unlocked penny pack you can afford.",
    branch: "automation",
    tier: "D",
  },
  copperGod: {
    name: "COPPER IS HIS GOD !!!",
    cost: 10000,
    max: 1,
    requires: "amazon",
    desc: "Buy and open every selected pack you can afford at once, capped by energy. Also grants a 5% pack-cost rebate.",
    branch: "automation",
    tier: "E",
  },
  electricBands: {
    name: "ELECTRIC RUBBER BANDS",
    cost: 50,
    costRatio: 2,
    requires: "rubberBands",
    desc: "Opening a pack costs 15% less energy per stack, down to a 1 energy floor. Cost doubles each stack.",
    branch: "automation",
    tier: "A.2",
    bandEnergyDiscount: 0.15,
  },
  studentBands: {
    name: "STUDENT BANDS",
    cost: 10,
    costRatio: 5,
    requires: "electricBands",
    desc: "+20% chance per stack to earn a bonus MP whenever you earn one. Cost x5 each stack.",
    branch: "automation",
    tier: "A.3",
    bonusMpChance: 0.2,
  },
  preOpen: {
    name: "PRE OPEN",
    cost: 15,
    costRatio: 2,
    requires: "uber",
    desc: "2 extra free Copper Gold packs arrive pre-opened each day, per stack. Cost doubles each stack.",
    branch: "automation",
    tier: "C.2",
    freeStandardPerStack: 2,
  },
  anyPackOpen: {
    name: "SUPPLIER ON SPEED DIAL",
    cost: 150,
    costRatio: 2,
    requires: "preOpen",
    desc: "4 free packs of a random unlocked type arrive pre-opened each day, per stack. Cost doubles each stack.",
    branch: "automation",
    tier: "C.3",
    freeRandomPerStack: 4,
  },
  redValue1: {
    name: "RED PENNY WORTH PART 1",
    cost: 2,
    redCost: 40,
    desc: "Red pennies are worth $2 more.",
    branch: "red",
    tier: "A",
    valueBonus: 200,
  },
  redPackOdds: {
    name: "RED PACK ODDS",
    cost: 1,
    redCost: 80,
    requires: "redValue1",
    desc: "Red pennies are 2x as common in Red packs.",
    branch: "red",
    tier: "B",
    redPackMult: 2,
  },
  redValue2: {
    name: "RED PENNY WORTH PART 2",
    cost: 50,
    redCostFraction: 0.125,
    requires: "redValue1",
    desc: "Red pennies are worth an extra $10.",
    branch: "red",
    tier: "A.2",
    valueBonus: 1000,
  },
  freeRedDrinkPack: {
    name: "FREE RED PACK WITH DRINKS",
    cost: 100,
    redCostFraction: 0.1,
    requires: "redPackOdds",
    desc: "Every day you buy an energy drink, you also get a free Red Pack.",
    branch: "red",
    tier: "B.2",
    freeRedPackOnDrink: true,
  },
  redValue3: {
    name: "RED PENNY WORTH PART 3",
    cost: 500,
    redCost: 10000,
    requires: "redValue2",
    desc: "All permanent red penny value gains rise by 2% of total value.",
    branch: "red",
    tier: "A.3",
    valueMult: 0.02,
  },
  breakTheGame: {
    name: "BREAK THE GAME BUTTON",
    cost: 500,
    redCost: 10000,
    requires: "freeRedDrinkPack",
    desc: "Red Packs cost gold instead: current red pack cost x 500,000.",
    branch: "red",
    tier: "B.3",
    redPackGoldCost: 500000,
  },
  redGoalRisk: {
    name: "RED DOLLAR SAFETY CLAUSE",
    cost: 1000,
    redCost: 10000,
    requiresAll: ["redValue3", "breakTheGame"],
    desc: "Add 100% to the weekly quota. If you never go into debt, red pennies gain +10% value; debt makes Raymond demand a re-buy.",
    branch: "red",
    tier: "C.3",
    goalMult: 2,
    debtSafeBonus: 0.1,
    debtRisk: 0.7,
  },
  redDollar: {
    name: "RED DOLLAR",
    cost: 2000,
    redCost: 25000,
    requiresAll: [
      "redValue1",
      "redPackOdds",
      "redValue2",
      "freeRedDrinkPack",
      "redValue3",
      "breakTheGame",
      "redGoalRisk",
    ],
    desc: "Everything positive is worth 10x. Anything negative gets +1000 cents.",
    branch: "red",
    tier: "C.4",
    redDollar: true,
  },
  kuntsButton: {
    name: "KUNT'S BUTTON",
    cost: 2,
    desc: "Press releases cost half as much and do 20% more.",
    branch: "market",
    tier: "A",
    pressCostMult: 0.5,
    pressPowerMult: 1.2,
  },
  freeCoffee: {
    name: "FREE COFFEE",
    cost: 5,
    costRatio: 2,
    requires: "kuntsButton",
    desc: "+25% max energy. Auto-free coffee triggers once per day below 15% energy. All free coffee is capped at 3 per day.",
    branch: "market",
    tier: "B",
    coffeeEnergyMult: 0.25,
    coffeeAuto: true,
  },
  hideSupply: {
    name: "GENIUS MOVE",
    cost: 50,
    requires: "kuntsButton",
    desc: "Hide supply in the Market tab for 50% of your cash. While hidden, market activity rises 1% per 5,000 pennies opened.",
    branch: "market",
    tier: "A.2",
    marketHide: true,
    marketActivity: 0.01,
  },
  coffeeRaymond6: {
    name: "FREE COFFEE ON SIX",
    cost: 10,
    requires: "freeCoffee",
    desc: "Every 6 pennies found in the same pack grants a free coffee, up to the daily cap.",
    branch: "market",
    tier: "B.2",
    coffeeOnSix: true,
  },
  coffeePunchCard: {
    name: "COFFEE PUNCH CARD",
    cost: 25,
    costRatio: 2,
    max: 5,
    requires: "coffeeRaymond6",
    desc: "+1 to the daily free-coffee cap per stack. Starts at 3; maximum 8.",
    branch: "market",
    tier: "B.5",
    freeCoffeeCap: 1,
  },
  smudgeGlizzy: {
    name: "SMUDGE GLIZZY",
    cost: 100,
    requires: "coffeeRaymond6",
    desc: "Get one free Glizzy each day while you have found a Smudge penny in the last 7 days.",
    branch: "market",
    tier: "B.3",
    smudgeGlizzy: true,
  },
  irFriends: {
    name: "I HAVE FRIENDS IN IR",
    cost: 250,
    requires: "hideSupply",
    desc: "Market actions are half off the first time you press them each day.",
    branch: "market",
    tier: "A.3",
    marketFirstDiscount: 0.5,
  },
  marketSetPrice: {
    name: "SET THE PRICE",
    cost: 500,
    requires: "irFriends",
    desc: "Pick a market direction. Guess right and today's gains rise 15%; guess wrong and Raymond hands you $100 and a free copper printer.",
    branch: "market",
    tier: "A.4",
    marketBet: true,
  },
  suedForGlizzies: {
    name: "SUED FOR EVERY GLIZZY YOU HAVE",
    cost: 500,
    requires: "smudgeGlizzy",
    desc: "Instead of getting glizzies, you get 20% of your copper printers as pipes. Every energy gain also awards a Smudge Mark penny.",
    branch: "market",
    tier: "B.4",
    glizzyPenalty: true,
    smudgeOnEnergy: true,
  },
  glizzyGentry: {
    name: "GLIZZY GENTRY",
    cost: 1000,
    requiresAll: [
      "kuntsButton",
      "freeCoffee",
      "hideSupply",
      "coffeeRaymond6",
      "smudgeGlizzy",
      "irFriends",
      "marketSetPrice",
      "suedForGlizzies",
    ],
    desc: "SUCK UM DOWN. The first Glizzy you eat each day refunds one Glizzy, and a good weekly summary grants 2 more.",
    branch: "market",
    tier: "C.5",
    glizzyChain: true,
  },
};

// The Dollar Tree spends the same permanent MP as pack mastery. Every OR is
// a real, irreversible choice for the save: buying one node blocks the other
// node in its choice group. Full restart clears it; prestige-style run resets
// keep it alongside the rest of permanent mastery.
const DOLLAR_TREE_DEFS = {
  makeItRain: {
    name: "MAKE IT RAIN",
    branch: "A",
    max: 5,
    choiceGroup: "dollar-a",
    desc: "+5 percentage points to the Gumball Machine's Dollar chance per stack (taken from the item chance).",
  },
  dollarsOverPennies: {
    name: "DOLLARS > PENNIES",
    branch: "A",
    cost: 55,
    max: 1,
    choiceGroup: "dollar-a",
    desc: "Every Dollar in your wallet gives one free mark to a random penny in every pack.",
  },
  raymondSmudge: {
    name: "RAYMOND & SMUDGE",
    branch: "B",
    cost: 250,
    max: 1,
    choiceGroup: "dollar-b",
    desc: "Raymond- and Smudge-marked pennies gain 20% value and one free mark for every four marks they carry.",
  },
  neverWorkAgain: {
    name: "NEVER WORK AGAIN",
    branch: "B",
    quote:
      "I'll stop working when I am dead, or die from a work tantrum related stroke",
    cost: 500,
    max: 1,
    choiceGroup: "dollar-b",
    desc: "CEO packs are worth 3x and five arrive free each day. Pack buying is locked forever; weekly quotas fall a flat 5%.",
  },
  georgeWashington: {
    name: "GEORGE WASHINGTON OWNED PEOPLE TILL THE DAY HE DIED",
    branch: "B.1",
    cost: 1000,
    max: 1,
    choiceGroup: "dollar-b1",
    requiresAny: ["raymondSmudge", "neverWorkAgain"],
    desc: "Every Dollar in your wallet adds one free mark to every penny in every pack.",
  },
  oopsAllSmudge: {
    name: "OOPS! ALL SMUDGE PENNIES",
    branch: "B.1",
    cost: 2000,
    max: 1,
    choiceGroup: "dollar-b1",
    requiresAny: ["raymondSmudge", "neverWorkAgain"],
    desc: "Every penny rolls a Smudge Mark first.",
  },
};

// Copper Bucket is the gentle away-time loop. Values stay small enough that
// opening packs remains the game, while returning players get a next action.
const COPPER_BUCKET_BASE_RATE = 1; // pennies per minute
const COPPER_BUCKET_BASE_CAPACITY_MINUTES = 4 * 60;
const COPPER_BUCKET_UPGRADE_DEFS = {
  biggerBucket: {
    name: "BIGGER BUCKET",
    tag: "CAPACITY",
    desc: "+4 hours of away-time capacity per stack.",
    cost: 4,
    ratio: 2,
    max: 5,
  },
  copperLid: {
    name: "COPPER LID",
    tag: "RATE",
    desc: "+25% pennies per minute per stack. Keeps Raymond's paws out.",
    cost: 6,
    ratio: 2,
    max: 4,
  },
  pennyMagnet: {
    name: "PENNY MAGNET",
    tag: "RATE",
    desc: "+50% collection speed per stack.",
    cost: 15,
    ratio: 2,
    max: 3,
    requires: "copperLid",
  },
  nightShift: {
    name: "NIGHT SHIFT",
    tag: "CAPSTONE",
    desc: "Double bucket capacity and add another +25% collection speed.",
    cost: 90,
    max: 1,
    requiresAll: ["biggerBucket", "pennyMagnet"],
  },
};

// One permit is drafted each week. Stacking is intentional: a run that
// commits to errors or raw coins should play differently from a broad build.
const COPPER_DRAFT_DEFS = {
  key_hole: {
    name: "KEYHOLE MAGNIFIER",
    desc: "+0.4% key-date chance per stack.",
    tag: "HUNT",
    keyChance: 0.004,
  },
  mint_whisperer: {
    name: "MINT WHISPERER",
    desc: "Better grades and +4% value per stack.",
    tag: "GRADE",
    gradeRoll: 0.035,
    value: 0.04,
  },
  error_desk: {
    name: "ERROR DESK",
    desc: "+4% error chance and +10% error value per stack.",
    tag: "ERROR",
    errorChance: 0.04,
    errorValue: 0.1,
  },
  red_signal: {
    name: "RED SIGNAL",
    desc: "+0.035% red chance per stack.",
    tag: "RED",
    redChance: 0.00035,
  },
  bank_friend: {
    name: "BANK TELLER FRIEND",
    desc: "Penny packs cost 8% less per stack.",
    tag: "ECONOMY",
    packDiscount: 0.08,
  },
  floor_mattress: {
    name: "FLOOR MATTRESS",
    desc: "+8 maximum energy per stack.",
    tag: "ENERGY",
    energy: 8,
  },
  fake_receipts: {
    name: "FAKE RECEIPTS",
    desc: "Raymond's weekly quota falls 6% per stack.",
    tag: "DEBT",
    goalDiscount: 0.06,
  },
  raw_pipeline: {
    name: "RAW PIPELINE",
    desc: "Raw coins gain 20% value per stack.",
    tag: "RAW",
    rawValue: 0.2,
  },
  wrapper_twice: {
    name: "WRAPPER TWICE",
    desc: "Pack mastery value bonuses count 50% stronger.",
    tag: "MASTERY",
    masteryPower: 0.5,
  },
};

// Complementary permits form a named route. Their rewards deliberately span
// systems, so a draft is a build direction rather than a pile of unrelated
// percentages.
const COPPER_ROUTE_DEFS = {
  curatorsCabinet: {
    name: "CURATOR'S CABINET",
    requiresAll: ["key_hole", "mint_whisperer"],
    desc: "Key dates are worth 35% more.",
    keyValue: 1.35,
  },
  redlineLab: {
    name: "REDLINE LAB",
    requiresAll: ["error_desk", "red_signal"],
    desc: "Marked pennies roll twice as often for Red status.",
    markedRedChance: 2,
  },
  nightShiftRoute: {
    name: "NIGHT SHIFT",
    requiresAll: ["bank_friend", "floor_mattress"],
    desc: "Paid packs cost 10% less and use 10% less energy.",
    packCost: 0.9,
    packEnergy: 0.9,
  },
};

const PEDIA_CATALOG = [
  ...Object.keys(KEY_DATE_DEFS).map((name) => ({
    id: `key:${name}`,
    name,
    group: "KEY DATES",
    match: (p) => p.isKey && p.year === name,
  })),
  ...ERRORS.filter((e) => e.name !== "None").map((e) => ({
    id: `error:${e.name}`,
    name: e.name,
    group: "MARKS",
    match: (p) => pennyHasMark(p, e),
  })),
  ...GRADES.map((g) => ({
    id: `grade:${g.name}`,
    name: g.name,
    group: "GRADES",
    match: (p) => p.grade && p.grade.name === g.name,
  })),
  ...MINTS.map((mint) => ({
    id: `mint:${mint || "P"}`,
    name: `${mint || "P"} Mint`,
    group: "MINTS",
    match: (p) => (p.mint || "P") === (mint || "P"),
  })),
  {
    id: "era:wheat",
    name: "Wheat Cent",
    group: "ERAS",
    match: (p) => p.baseYear <= 1958,
  },
  {
    id: "era:memorial",
    name: "Copper Memorial",
    group: "ERAS",
    match: (p) => p.baseYear >= 1959 && p.baseYear <= 1982,
  },
  {
    id: "era:zinc",
    name: "Zinc Memorial",
    group: "ERAS",
    match: (p) => p.baseYear >= 1983 && p.baseYear <= 2008,
  },
  {
    id: "era:shield",
    name: "Shield Cent",
    group: "ERAS",
    match: (p) => p.baseYear >= 2010,
  },
  {
    id: "oddity:red",
    name: "Red Penny",
    group: "ODDITIES",
    match: (p) => p.isRed,
  },
  ...AUTHS.map((a) => ({
    id: `auth:${a.name}`,
    name: a.name,
    group: "GRADERS",
    match: (p) => p.authenticator && p.authenticator.name === a.name,
  })),
];
// Discovery milestones make the permanent museum a route, not only a record.
// The total is deliberately modest because a full catalog is a long-tail
// goal; individual finds still matter for albums, contracts, and discovery.
const PEDIA_MILESTONES = Object.freeze([
  { target: 5, masteryPoints: 1 },
  { target: 10, masteryPoints: 2 },
  { target: 18, masteryPoints: 3 },
  { target: 26, masteryPoints: 4 },
  { target: PEDIA_CATALOG.length, masteryPoints: 6 },
]);
