// ==== PENNY CORE BEGIN ====================================================
// Pure game logic — no DOM. Testable headless with the same engine modules.

const GRADES = [
  {
    name: "Mint",
    mult: 3,
    color: "#00ff9d",
    flavor: "Perfect little copper angel.",
  },
  {
    name: "Mid",
    mult: 1.4,
    color: "#7dd3a0",
    flavor: "Respectable pocket survivor.",
  },
  {
    name: "Meh",
    mult: 1,
    color: "#f4e4bc",
    flavor: "It is technically money.",
  },
  { name: "Mediocre", mult: 0.7, color: "#c9a86a", flavor: "Seen things." },
  {
    name: "GOD DAMN IT GOD DAMN IT",
    mult: 0.2,
    color: "#ff4444",
    flavor: "Might be worth less than a penny emotionally.",
  },
];
const AUTHS = [
  { name: "Strayer Coins", mult: 1.4 },
  { name: "RedCoins Inc.", mult: 1.2 },
  { name: "BinThereDoneThat Cards & Coins", mult: 1.05 },
  { name: "Raw / Unverified", mult: 1 },
];
// "None" must stay the last entry: ERROR_NONE indexes off the end, and the
// weighted roll in generatePenny() only picks from the entries before it.
const ERRORS = [
  { name: "Double Die Obverse", bonus: 2.8, rare: true },
  { name: "Off-Center 25%", bonus: 2.2 },
  { name: "Repunched Mint Mark", bonus: 1.6 },
  { name: "BIE Error", bonus: 1.4 },
  { name: "Zinc Bubbles", bonus: 0.85, bad: true },
  { name: "Mystery Goo", bonus: 0.7, bad: true },
  // Character marks are real penny marks, but have no base payout by
  // themselves. Charms, Dollars and the Dollar Tree decide what they do.
  { name: "Raymond Mark", bonus: 1.5, rare: true, raymond: true },
  // Smudge Mark has no bonus of its own. Its value comes from
  // SMUDGE_COMPANION_BONUS, applied per non-smudge penny sharing its pack.
  { name: "Smudge Mark", bonus: 2, rare: true, smudge: true },
  { name: "None", bonus: 1 },
];
const ERROR_NONE = ERRORS[ERRORS.length - 1];
const ERROR_SMUDGE = ERRORS.find((e) => e.smudge);
const ERROR_RAYMOND = ERRORS.find((e) => e.raymond);
// Each non-smudge penny in the same pack lifts every smudge penny by 5%.
const SMUDGE_COMPANION_BONUS = 0.05;
const MINTS = ["D", "S", "P", ""];

// Curated Lincoln cent key dates and major varieties. The list is deliberately
// data-first: adding a specimen here automatically adds it to the item
// registry, key-date rolls, and the Pennypedia catalog below. Values are game
// balance knobs, not claims about current coin-market prices.
//
// The regular issues and varieties are based on the key-date/variety lists
// maintained by PCGS and NGC (1909-S, 1914-D, 1922 Plain, 1931-S, 1955 DDO,
// 1969-S DDO, 1972 DDO, 1992 Close AM, and other scarce early S-mints).
const KEY_DATE_LIST = [
  // Early Lincoln cent regular-issue keys and semi-keys.
  { label: "1909-S", year: 1909, baseValue: 120, rarity: 24 },
  { label: "1909-S VDB", year: 1909, baseValue: 120, rarity: 35 },
  { label: "1909 VDB", year: 1909, baseValue: 100, rarity: 24 },
  { label: "1910-S", year: 1910, baseValue: 100, rarity: 18 },
  { label: "1911-S", year: 1911, baseValue: 100, rarity: 20 },
  { label: "1912-S", year: 1912, baseValue: 100, rarity: 18 },
  { label: "1913-S", year: 1913, baseValue: 100, rarity: 18 },
  { label: "1914-D", year: 1914, baseValue: 90, rarity: 18 },
  { label: "1914-S", year: 1914, baseValue: 90, rarity: 18 },
  { label: "1915-S", year: 1915, baseValue: 90, rarity: 18 },
  { label: "1922 No D", year: 1922, baseValue: 70, rarity: 12 },
  { label: "1924-D", year: 1924, baseValue: 100, rarity: 20 },
  { label: "1931-S", year: 1931, baseValue: 40, rarity: 8 },

  // Recognized doubled dies and wrong-planchet/metal errors.
  { label: "1917 DDO", year: 1917, baseValue: 110, rarity: 20 },
  { label: "1936 DDO", year: 1936, baseValue: 100, rarity: 18 },
  { label: "1943 Copper", year: 1943, baseValue: 200, rarity: 50, ultra: true },
  {
    label: "1943-D Bronze",
    year: 1943,
    baseValue: 180,
    rarity: 45,
    ultra: true,
  },
  {
    label: "1943-S Bronze",
    year: 1943,
    baseValue: 180,
    rarity: 45,
    ultra: true,
  },
  { label: "1943 Steel", year: 1943, baseValue: 8, rarity: 3 },
  { label: "1944 Steel", year: 1944, baseValue: 100, rarity: 18 },
  { label: "1955 DDO", year: 1955, baseValue: 85, rarity: 15 },
  { label: "1958 DDO", year: 1958, baseValue: 100, rarity: 18 },
  { label: "1969-S DDO", year: 1969, baseValue: 110, rarity: 20 },
  { label: "1970-S Small Date", year: 1970, baseValue: 90, rarity: 16 },
  { label: "1970-S DDO", year: 1970, baseValue: 100, rarity: 20 },
  { label: "1971 DDO", year: 1971, baseValue: 100, rarity: 18 },
  { label: "1972 DDO", year: 1972, baseValue: 25, rarity: 5 },
  { label: "1984 DDO", year: 1984, baseValue: 90, rarity: 16 },
  { label: "1992 Close AM", year: 1992, baseValue: 100, rarity: 18 },
];

// Key dates live in the engine item registry so byTag / lookup helpers work.
function PennyKeyDate(props) {
  Object.assign(this, props);
}
const KEY_DATE_DEFS = KEY_DATE_LIST.reduce((defs, specimen) => {
  defs[specimen.label] = Object.assign({ tags: ["key"] }, specimen);
  if (specimen.ultra) defs[specimen.label].tags = ["key", "ultra"];
  return defs;
}, {});
const keyDateRegistry = itemFactory.createRegistryFromLibrary(
  itemFactory.createLibrary(KEY_DATE_DEFS, PennyKeyDate),
);

// Shop tool costs make the first purchase feel immediate: 1¢, then $1, then
// the price doubles forever ($2, $4, $8 ...).
const UPGRADE_LEVEL_SOFTCAP = 2;
const UPGRADE_COST_RATIO = 2;
const UPGRADE_EFFECTS = {
  magnifier: 0.06, // +6 percentage points error chance/lvl
  gloves: 0.12, // +12 percentage points grade roll/lvl
  grader: 0.15, // -15 percentage points auth threshold/lvl
  radar: 0.02, // +2 percentage points key chance/lvl
};
function UpgradeDef(props) {
  Object.assign(this, props);
}
const UPGRADE_DEFS = {
  magnifier: {
    name: "Better Magnifier",
    desc: "+error detection & value. +6% error chance/lvl",
    icon: "magnifier",
  },
  gloves: {
    name: "Cheap Coin Gloves",
    desc: "Improves condition. +12% grade roll/lvl",
    icon: "gloves",
  },
  grader: {
    name: "Suspicious Grader Contact",
    desc: "Better auth odds. -15% auth threshold/lvl",
    icon: "receipt",
  },
  radar: {
    name: "Raymond's Copper Radar",
    desc: "+old penny odds. +2% key chance/lvl",
    icon: "radar",
  },
};
const upgradeRegistry = itemFactory.createRegistryFromLibrary(
  itemFactory.createLibrary(UPGRADE_DEFS, UpgradeDef),
);
const UPGRADE_COSTS = Object.freeze({ 0: 1, 1: 100 });
function upgradeCost(level) {
  const lvl = Math.max(0, Math.floor(level));
  if (UPGRADE_COSTS[String(lvl)] != null) return UPGRADE_COSTS[String(lvl)];
  const last = UPGRADE_COSTS[String(UPGRADE_LEVEL_SOFTCAP - 1)];
  return Math.round(
    last * Math.pow(UPGRADE_COST_RATIO, lvl - (UPGRADE_LEVEL_SOFTCAP - 1)),
  );
}

// Items are permanent collectibles won from the Gumball Machine. Charms are
// passive once owned. Dollars are individual objects (and can carry marks),
// but only the six placed in the wallet are active.
const WALLET_SIZE = 6;
const GUMBALL_COST_MP = 5;
const GUMBALL_MISS_REFUND_MP = 2;
const DOLLAR_GUMBALL_RARITY_ODDS = Object.freeze({
  COMMON: 0.65,
  RARE: 0.3,
  "GOD LEVEL": 0.05,
});
const GUMBALL_PACK_BUNDLE_SIZE = 3;
const ENERGY_CHARM_CARRY_RATE = 0.75;
const ENERGY_CHARM_RETAIN_CHANCE = 0.05;
const SMUDGE_CHARM_MARK_CHANCE = 0.05;
const ERROR_CHARM_CHANCE = 0.05;
const BANANA_CHARM_EFFICIENCY = 0.05;
const BANANA_CHARM_COST_DISCOUNT = 0.05;
const SNOW_CHARM_DEBT_REDUCTION = 0.2;
const FOLEY_CHARM_DEMAND_BOOST = 0.2;
const PACK_PRINCESS_CHARM_DISCOUNT = 0.05;
const AUTO_CHARM_INTERVAL_MS = 60_000;
// Background opening stays quiet unless it clears a genuinely memorable
// payday. This is deliberately per aggregated catch-up batch, never per
// penny or pipe find.
const AUTO_CHARM_TOAST_CENTS = 10_000;
const BLAZE_CHARM_GOAL_DISCOUNT = 0.03;
const RED_CHIPPED_CHARM_CHANCE = 0.01;
const MASTERY_CHARM_BONUS_CHANCE = 0.1;
const MASTERY_DOLLAR_BONUS_CHANCE = 0.1;
const PRINCESS_DOLLAR_CHOICES = 3;
const MAGNET_CHARM_EXTRA_PENNY_CHANCE = 0.06;
const BLUEPRINT_CHARM_PART_CHANCE = 0.03;
const PRINTER_PART_FIND_CHANCE = 0.05;
const RAYMOND_MARK_CHANCE = 0.01;
const KEY_HUNT_STREAK_BONUS = 0.003;
const KEY_HUNT_STREAK_MAX = 5;
// One buyer can be held overnight as a deliberate collection target. The
// bonus is capped so a parked contract complements packs rather than
// replacing the daily board.
const CONTRACT_PIN_DAILY_BONUS = 0.2;
const CONTRACT_PIN_MAX_DAYS = 2;
// A ready buyer can be liquidated for the full listed value or banked into
// the permanent Pack Mastery loop. The cash haircut keeps an MP choice
// meaningful without letting a daily board replace normal pack openings.
const CONTRACT_MASTERY_CASH_RATE = 0.65;
const CONTRACT_MASTERY_MP_MAX = 3;
// Winning week six opens an optional, escalating Overdrive run. Doubling the
// chosen daily lead gives that post-win route a real compensating build lever
// without adding a new currency or another decision screen.
const OVERDRIVE_DAILY_LEAD_MULT = 2;

// A short daily commitment makes a run feel different between the larger
// weekly drafts. These are deliberately all upside: the choice should steer
// available packs, not punish the player for opening a fun one.
const DAILY_LEAD_DEFS = Object.freeze({
  keyScout: {
    icon: "magnifier",
    tag: "COPPER SCOUT",
    name: "KEY-DATE LEAD",
    desc: "+0.1% key-date chance in today's rolls.",
    keyChance: 0.001,
  },
  qualityDesk: {
    icon: "receipt",
    tag: "QUALITY DESK",
    name: "QUALITY LEAD",
    desc: "+0.08 grade-roll points in today's rolls.",
    gradeRoll: 0.08,
  },
  cashRoute: {
    icon: "cash",
    tag: "CASH ROUTE",
    name: "CASH LEAD",
    desc: "+10% non-red penny value in today's rolls.",
    valueMult: 1.1,
  },
  copperAlarm: {
    icon: "receipt",
    tag: "PRIME ROUTE",
    name: "PRIME ROUTE",
    desc: "+10% penny value in today's rolls.",
    valueMult: 1.1,
  },
  keyOverdrive: {
    icon: "magnifier",
    tag: "KEY HUNGER",
    name: "KEY HUNTER",
    desc: "+0.1% key-date chance in today's rolls.",
    keyChance: 0.001,
  },
  gradePush: {
    icon: "receipt",
    tag: "QUALITY SPURT",
    name: "GRADE PUSH",
    desc: "+0.08 grade-roll points in today's rolls.",
    gradeRoll: 0.08,
  },
});

function CharmItem(props) {
  Object.assign(this, props);
}
const CHARM_DEFS = {
  energyCharm: {
    name: "ENERGY CHARM",
    icon: "energy",
    desc: "Carries 75% of energy above your maximum into the next day.",
    tags: ["charm", "energy"],
  },
  smudgeCharm: {
    name: "SMUDGE CHARM",
    icon: "penny",
    desc: "Adds a flat 5% Smudge Mark roll to every penny, in every week.",
    tags: ["charm", "smudge", "mark"],
  },
  errorCharm: {
    name: "ERROR CHARM",
    icon: "hammer",
    desc: "Raises the chance of finding an error on every penny by 5%.",
    tags: ["charm", "error"],
  },
  bananaCharm: {
    name: "BANANA CHARM",
    icon: "tab-crew",
    desc: "Makes the crew 5% more efficient and their packs 5% cheaper.",
    tags: ["charm", "crew"],
  },
  snowCharm: {
    name: "SNOW CHARM",
    icon: "sleep",
    desc: "Raymond is happy for now. Lowers debt by 20% at the weekly reckoning.",
    tags: ["charm", "debt"],
  },
  foleyCharm: {
    name: "FOLEY CHARM",
    icon: "megaphone",
    desc: "Makes the market work for you: copper demand is boosted by 20%.",
    tags: ["charm", "market"],
  },
  packPrincessCharm: {
    name: "PACK PRINCESS CHARM",
    icon: "trophy",
    desc: "Packs are 5% cheaper.",
    tags: ["charm", "packs"],
  },
  autoCharm: {
    name: "AUTO CHARM",
    icon: "calendar",
    desc: "Automatically opens three random pennies every minute.",
    tags: ["charm", "automation"],
  },
  blazeCharm: {
    name: "BLAZE CHARM",
    icon: "energy",
    desc: "Lowers Raymond's weekly quota by 3%.",
    tags: ["charm", "quota"],
  },
  redChippedCharm: {
    name: "RED CHIPPED CHARM",
    icon: "redpenny2",
    desc: "Red pennies are 1% more common.",
    tags: ["charm", "red"],
  },
  masteryCharm: {
    name: "MASTERY CHARM",
    icon: "trophy",
    desc: "Has a 10% chance to grant 1 extra MP whenever you gain MP.",
    tags: ["charm", "mastery"],
  },
  magnetCharm: {
    name: "MAGNET CHARM",
    icon: "penny",
    desc: "Manually opened paid packs have a 6% chance to contain one extra random penny.",
    tags: ["charm", "packs"],
  },
  blueprintCharm: {
    name: "BLUEPRINT CHARM",
    icon: "printer",
    desc: "Raises the chance of finding a printer part in an eligible pack by 3 percentage points.",
    tags: ["charm", "printer"],
  },
  rubberStampCharm: {
    name: "RAYMOND'S RUBBER STAMP",
    icon: "receipt",
    consumable: true,
    desc: "Consume before a manual pack: every penny in it gains one random good mark.",
    tags: ["charm", "consumable", "marks"],
  },
  panicButtonCharm: {
    name: "COPPER PANIC BUTTON",
    icon: "goal",
    consumable: true,
    desc: "Consume: erase 25% of debt, or receive 10% of this week's quota if clear.",
    tags: ["charm", "consumable", "debt"],
  },
  internCharm: {
    name: "THE UNPAID INTERN",
    icon: "energy",
    consumable: true,
    desc: "Consume when tired to refill all energy immediately.",
    tags: ["charm", "consumable", "energy"],
  },
};
const charmRegistry = itemFactory.createRegistryFromLibrary(
  itemFactory.createLibrary(CHARM_DEFS, CharmItem),
);

function DollarItem(props) {
  Object.assign(this, props);
}
const DOLLAR_DEFS = {
  allWork: {
    name: "ALL WORK AND NO PLAY DOLLAR",
    quote: "Full battery. Empty calendar.",
    desc: "End a day at full energy to make pennies worth 1.5x the next day.",
    rarity: "GOD LEVEL",
    tags: ["dollar", "energy", "value"],
  },
  smudgeDollar: {
    name: "DOLLAR OF SMUDGE",
    quote: "Usually used to buy Churu.",
    desc: "+1% copper price this week for every Smudge penny found this week.",
    rarity: "RARE",
    tags: ["dollar", "smudge", "market"],
  },
  plainSimple: {
    name: "PLAIN AND SIMPLE",
    quote: "One more mark cannot hurt.",
    desc: "Pennies below Week - 3 marks have a 15% chance to gain a free mark.",
    rarity: "RARE",
    tags: ["dollar", "mark", "roll"],
  },
  princess: {
    name: "PRINCESS DOLLAR",
    quote: "Girl math money power",
    desc: "Once per pack, choose one free mark from three random options for the penny on the table.",
    rarity: "GOD LEVEL",
    tags: ["dollar", "choice", "mark"],
  },
  trumpDollar: {
    name: "TRUMP DOLLAR",
    quote: "The market loves a loud little lie.",
    desc: "Market manipulation costs 30% less.",
    rarity: "COMMON",
    tags: ["dollar", "market", "discount"],
  },
  redDollar: {
    name: "RED DOLLAR",
    quote: "Red means Raymond cannot have it.",
    desc: "Red pennies are worth 20% more.",
    rarity: "COMMON",
    tags: ["dollar", "red", "value"],
  },
  treeDollar: {
    name: "TREE DOLLAR",
    quote: "One MP fell off the branch.",
    desc: "Dollar Tree upgrades cost 1 less MP.",
    rarity: "GOD LEVEL",
    tags: ["dollar", "tree", "mastery"],
  },
  printedDollar: {
    name: "PRINTED DOLLAR",
    quote: "Raymond says the ink is probably fine.",
    desc: "Copper printers cost 20% less and produce 20% more.",
    rarity: "RARE",
    tags: ["dollar", "printer", "industry"],
  },
  masteryDollar: {
    name: "MASTERY DOLLAR",
    quote: "One more point, for the collection.",
    desc: "Has a 10% chance to grant 1 extra MP whenever you gain MP.",
    rarity: "RARE",
    tags: ["dollar", "mastery"],
  },
};
const dollarRegistry = itemFactory.createRegistryFromLibrary(
  itemFactory.createLibrary(DOLLAR_DEFS, DollarItem),
);

// The save only ever persists this many collection entries. The in-memory
// collection must honour the same cap, or the player sees pennies that quietly
// disappear on the next load: 20 batched packs left 1000 entries on screen and
// 400 in the save. Cash, setCounts, Pennypedia and album progress are all
// banked at collect time, so trimming the tail drops only the oldest display
// *records*, never earned value.
const COLLECTION_MAX = 400;
const ROLL_SIZE = 50;
const ROLL_COST = 50;
const LUCKY_COST = 25;
const DAYS_PER_WEEK = 7;
const ENERGY_MAX = 60;
const BEDDING_UPGRADES = [
  {
    level: 1,
    name: "RAYMOND'S PILLOW",
    cost: 10000,
    unlockWeek: 3,
    energyMax: 95,
    desc: `Raymond sells you his pillow. Max energy becomes 95${icon("energy")}.`,
  },
  {
    level: 2,
    name: "BETTER BED",
    cost: 50000,
    unlockWeek: 4,
    energyMax: 120,
    desc: `A real bed for long penny nights. Max energy becomes 120${icon("energy")}.`,
  },
];
const CRACK_ENERGY = 20;
const COPPER_GOLD_ENERGY = 15;
const HALF_DRINK = { cost: 25, energy: 20 };
const FULL_DRINK = { cost: 200, energy: 35 };
const DRINK_WEEKLY_COST_INCREASE = 2500; // $25 for each completed week
const BASE_DAILY_CUPS = 2;
const BASE_DAILY_GLIZZIES = 1;
const GLIZZY_GOAL_RATE = 0.1;
const GLIZZY_ENERGY_RATE = 0.5;
// Printers scale on two endless axes: how many you own (count) and how hard
// each one runs (tune). Tuning MULTIPLIES output rather than adding to it —
// against a compounding cost curve a linear payout makes deep investment
// strictly worse forever. Tune cost (×3.1) still outruns tune output (×2.2),
// so maxing is never automatic, but payback stays in a sane band throughout.
const PRINTER_COST = 500;
const PRINTER_COST_RATIO = 2.35; // cost of the next printer
const PRINTER_TUNE_COST = 1500; // cost of the first effectiveness upgrade
const PRINTER_TUNE_RATIO = 3.1; // cost growth per tune level
const PRINTER_TUNE_OUTPUT = 2.2; // output growth per tune level
// The stronger base doubles every tuning level and percentage-based printer
// upgrade without making the exponential tune curve outgrow its cost curve.
const PRINTER_PENNIES_PER_DAY = 6; // per printer, at tune level 0
const PRINTER_PENNY_VALUE = 3; // Raymond pays 3 cents each
const PRINTER_RIG_SIZE = 9;
const PRINTER_RIG_CORE_SLOT = 4;
const PRINTER_PART_DEFS = {
  intake: {
    name: "COPPER INTAKE",
    rarity: "COMMON",
    icon: "pipe",
    output: 0.08,
    heat: 0,
    scrap: 2,
    desc: "+8% printer output.",
  },
  motor: {
    name: "BELT MOTOR",
    rarity: "COMMON",
    icon: "energy",
    output: 0.12,
    heat: 2,
    scrap: 2,
    desc: "+12% printer output. +2 Heat.",
  },
  printHead: {
    name: "PRINT HEAD",
    rarity: "RARE",
    icon: "printer",
    output: 0.15,
    heat: 0,
    scrap: 5,
    requiresAdjacent: "intake",
    desc: "+15% output while adjacent to a Copper Intake.",
  },
  coolingFan: {
    name: "COOLING FAN",
    rarity: "COMMON",
    icon: "snow",
    output: 0,
    heat: -3,
    scrap: 2,
    desc: "Removes 3 Heat.",
  },
  qualityLens: {
    name: "QUALITY LENS",
    rarity: "RARE",
    icon: "magnifier",
    output: 0,
    heat: 0,
    payoutChance: 0.1,
    payoutMult: 1.5,
    scrap: 5,
    desc: "10% chance for nightly printer output to increase by 50%.",
  },
  copperCoil: {
    name: "COPPER COIL",
    rarity: "COMMON",
    icon: "copper",
    output: 0,
    heat: 0,
    flatPennies: 2,
    scrap: 2,
    desc: "+2 pennies each night.",
  },
};
const PREMIUM_COST = 500; // $5 premium pack: guaranteed Mints, heavier high-value pool
// The floor is the promise Premium makes: a bad roll still returns 80% of the
// ticket. Deliberately below PREMIUM_COST -- a floor at cost would make the pack
// risk-free and strictly dominant, which collapses the route tradeoff.
const PREMIUM_ROLL_MIN = 400;
const PREMIUM_ROLL_MAX = 4000;
const RED_PENNY_VALUE = 100; // a found red penny is worth a dollar
// Per-penny red odds. Reds are prestige currency, not normal income.
const RED_CHANCE_STANDARD = 0.00045;
const RED_CHANCE_PREMIUM = 0.0014;
const RED_CHANCE_REDPACK = 0.008;
// Hard ceiling: Red Hunter stacks are endless, so the sum must be clamped.
const RED_CHANCE_MAX = 0.015;
const WEEKLY_RED_EARN_RATE = 50000; // $500 earned in a week per bonus red
const CASH_OUT_RATE = 200; // cents per Red Penny for debt forgiveness math
const STARTING_CASH = 500;
const DIFFICULTY_DEFS = {
  easy: {
    name: "EASY",
    tagline: "Raymond almost believes in you.",
    goalMult: 0.75,
    energyMax: 75,
    packCostMult: 0.9,
    debtWeeksToLose: 3,
    recoveryPlan: true,
    rewardMult: 0.75,
    drinkPriceGrowth: 0.5,
    requiresTradeoffs: false,
    termsStartWeek: 3,
    lossMessage:
      "Three debt weeks in a row. Raymond finally closes the ledger and takes the table.",
    lossLesson: "Raymond gave you extra time. He still wants his money.",
  },
  meh: {
    name: "MEH",
    tagline: "The original bad deal.",
    goalMult: 1,
    energyMax: 60,
    packCostMult: 1,
    debtWeeksToLose: 2,
    recoveryPlan: true,
    rewardMult: 1,
    drinkPriceGrowth: 0.7,
    requiresTradeoffs: false,
    termsStartWeek: 3,
    lossMessage:
      "Two debt weeks in a row. Raymond closes the ledger and takes the table.",
    lossLesson: "This is a learning lesson.",
  },
  hard: {
    name: "HARD",
    tagline: "Raymond stops pretending this is mentorship.",
    goalMult: 1.25,
    energyMax: 55,
    packCostMult: 1.1,
    debtWeeksToLose: 2,
    recoveryPlan: false,
    rewardMult: 1.25,
    drinkPriceGrowth: 0.9,
    requiresTradeoffs: true,
    termsStartWeek: 2,
    lossMessage:
      "Two debt weeks in a row. Raymond tears up the contract and takes the table.",
    lossLesson: "Raymond calls this performance management.",
  },
  redchip: {
    name: "RED CHIP",
    tagline: "A bad company. A worse contract.",
    goalMult: 1.6,
    energyMax: 45,
    packCostMult: 1.2,
    debtWeeksToLose: 1,
    recoveryPlan: false,
    rewardMult: 1.75,
    drinkPriceGrowth: 1.1,
    requiresTradeoffs: true,
    termsStartWeek: 1,
    lossMessage:
      "One missed quota. Red Chip repossesses the table before Raymond can pretend he was in charge.",
    lossLesson: "Red Chip calls this standard procedure.",
  },
};
function normalizeDifficulty(value) {
  const key = String(value || "").toLowerCase();
  return Object.prototype.hasOwnProperty.call(DIFFICULTY_DEFS, key)
    ? key
    : "meh";
}
function difficultyDef(value) {
  let key = value;
  if (key == null) {
    try {
      key = G.difficulty;
    } catch (_error) {
      key = "meh";
    }
  }
  return DIFFICULTY_DEFS[normalizeDifficulty(key)];
}
const SHOP_PROMPT_CASH = 5_000; // $50 in cents
const TREE_PROMPT_MP = 10;
// Quotas begin gently, then double from the first late-game checkpoint. This
// tracks expanding pack, item, and industry options without making the target
// depend on current cash (which would punish saving).
const FIRST_WEEK_GOAL = 5000; // $50 in cents; the onboarding runway
const WEEKLY_GOAL_WEEK_TWO = 5000; // $50: a clean premium route has room to build cash after rent
const WEEKLY_GOAL_WEEK_THREE = 25000; // $250 in cents
const WEEKLY_GOAL_WEEK_FOUR = 60000; // $600: the last hand-tuned rung before the late curve
const WEEKLY_GOAL_WEEK_FIVE_BASE = 500000; // $5,000 in cents; anchors the doubling tail
const WEEKLY_GOAL_LATE_GROWTH = 2;
const WEEKLY_GOAL_WEEK_SIX_MINIMUM = 1000000; // $10,000 in cents
const RAYMOND_DUEL_INTERVAL = 9;
const RAYMOND_DUEL_PICK_COUNT = 3;
const RAYMOND_DUEL_TABLE_PACKS = 9;
const RED_PREMIUM_COST = 2; // premium pack for red pennies
const RED_RECHARGE_COST = 1; // full energy recharge for red pennies
const RED_PACK_DAILY_CASH_COST = 100000;
const RED_PACK_DAILY_RED_COST = 50;

// Press releases get more expensive the more you buy inside one week, and the
// counter resets every Monday. Base is $100, and each one already bought this
// week multiplies the next by 10: $100, $1000, $10,000, $100,000.
const PRESS_RELEASE_COST = 10000;
const PRESS_RELEASE_RATIO = 10;
// After the second press release of the week the market starts to notice.
const PRESS_RELEASE_RISK_AFTER = 2;

// Trump endorsement: week 4+, $5000 base, same per-week escalating scale.
const TRUMP_COST = 500000;
const TRUMP_RATIO = 2.4;
const TRUMP_UNLOCK_WEEK = 4; // "after week 3"

// Higher investor relations firm: big upside, catastrophic downside.
const IR_FIRM_COST = 250000;
const IR_FIRM_RATIO = 2.4;
const IR_FIRM_UNLOCK_WEEK = 4;

const CERTIFIED_COST = 15000; // ChippedCoins certified pack, week 4+
const CERTIFIED_ENERGY = 40; // one heavy certified slab competes with the daily route
// Certified is the ladder that bridges the $600 week into $5k/$10k. Its
// payout targets the current quota, so a 44% ticket leaves a neutral route
// enough runway to afford the first week-five slab without making each
// once-per-day purchase free.
const CERTIFIED_GOAL_COST_RATE = 0.44;
const LAWSUIT_COST = 25000;
const LAWSUIT_ENERGY = 30;
const LAWSUIT_GOAL_COST_RATE = 0.22;
const LAWSUIT_EXPECTED_RETURN_RATIO = 1.2;
const LAWSUIT_GOAL_MIN = -0.4;
const LAWSUIT_GOAL_MAX = 5;
// Solve E[min + (max-min) * U^curve] for a payout equal to 1.2x the
// goal-scaled ticket. Keeping the curve derived from the price prevents the
// advertised positive edge from silently turning negative after retuning.
const LAWSUIT_CURVE =
  (LAWSUIT_GOAL_MAX - LAWSUIT_GOAL_MIN) /
    (LAWSUIT_GOAL_COST_RATE * LAWSUIT_EXPECTED_RETURN_RATIO -
      LAWSUIT_GOAL_MIN) -
  1;

// Smudge pack, week 10+: $1000 for 10 pennies, the first 5 of which are
// always Smudge Marks. The 5 normal pennies behind them are what make the
// smudges worth anything (SMUDGE_COMPANION_BONUS), so the split is the point.
const SMUDGE_COST = 100000;
const SMUDGE_ENERGY = 25;
const SMUDGE_PACK_SIZE = 10;
const SMUDGE_GUARANTEED = 5;
// Smudge uses the Premium coin pool, whose ordinary cents-scale output would
// be invisible beside a week-10 ticket. Lift the raw coins onto the intended
// $1,000 tier while retaining their natural spread and mark synergies.
const SMUDGE_VALUE_SCALE = 415;

// Hype has no ceiling, so the drift is mean-reverting instead of an absolute
// reroll: it decays toward HYPE_BASELINE, which lets a bought spike ride for
// a while and bleed off, rather than being erased on the next tick.
const HYPE_BASELINE = 1.2;
const HYPE_REVERSION = 0.22; // fraction of the gap closed each tick
const HYPE_NOISE = 0.16;
// Market ticks kept for the speculation chart. At the 8s tick rate this is
// roughly eight minutes of history, enough for the chart's widest range while
// staying small enough to serialize into every save.
const HYPE_HISTORY_LEN = 60;
const HYPE_TICK_MS = 8000;
// Causes a sample can carry. null is the ordinary drift tick; the rest mark a
// move the player paid for, so the chart can pin it to the purchase.
const HYPE_CAUSES = ["press", "ir", "trump", "reward"];
// Crew opens when week 3 is banked, so the player starts week 4 with a crew.
// One full week is enough to learn the counter/pack loop, and pipes drip in
// too slowly (PIPE_FIND_CHANCE) to bootstrap a crew without the grant below.
const CREW_UNLOCK_AFTER_WEEK = 3;
const CREW_UNLOCK_MIN_WEEK = 1; // floor once crewUnion ranks pull the unlock earlier
// Exactly one hire (WORKER_HIRE_PIPE_COST), so the unlock cutscene's promise lands.
const CREW_UNLOCK_PIPE_GRANT = 8;
const WORKER_HIRE_PIPE_COST = 8;
const WORKER_MAX_ENERGY = 60;
const WORKER_DAILY_RECOVERY = 15;
const WORKER_PACK_DISCOUNT = 0.25;
const WORKER_DRINK_COST = 25;
const WORKER_DRINK_ENERGY = 20;
const PIPE_FIND_CHANCE = 0.018;
const FACTORY_UNLOCK_EARNED = 100000000; // $1,000,000 lifetime earned
const FACTORY_COST = 12500000; // $125,000
const FACTORY_COST_RATIO = 2.45;
const FACTORY_UPGRADE_COST = 50000000; // $500,000
const FACTORY_UPGRADE_RATIO = 3.2;
const FACTORY_BASE_OUTPUT = 180000; // $1,800/day per factory before upgrades
const FACTORY_UPGRADE_OUTPUT = 2.15;
const MINE_UNLOCK_FACTORIES = 1;
const MINE_PIPE_COST = 80;
const MINE_PIPE_RATIO = 2.2;
const MINE_UPGRADE_PIPE_COST = 140;
const MINE_UPGRADE_RATIO = 2.7;
const MINE_BASE_PIPES = 2;
const MINE_UPGRADE_OUTPUT = 1.9;

const SUPPLY_UPGRADE_DEFS = {
  koontzCups: {
    name: "KOONTZ CUPS",
    desc: "+20% drink size and energy. Drinks cost 2% more.",
    tag: "CUP",
    cost: 5000,
    max: 1,
  },
  chenCup: {
    name: "CHEN CUP",
    desc: "+40% drink size and energy. Half the Koontz price.",
    tag: "CUP",
    cost: 2500,
    max: 1,
  },
  cupPrinter: {
    name: "CUP PRINTER",
    desc: "+150% to total allowed energy drinks per day.",
    tag: "CAP",
    cost: 75000,
    max: 1,
    requires: ["koontzCups", "chenCup"],
  },
  refillBottoms: {
    name: "LESS BOTTOMS ON REFILLS",
    desc: "+2 to the capped amount of cups per day.",
    tag: "CAP",
    cost: 20000,
    max: 1,
    requiresAny: ["koontzCups", "chenCup"],
  },
  grizlyGrill: {
    name: "GRIZLY GLIZZIES GRILL",
    desc: "Unlock hot dogs. They cost 10% of quota, overfill energy today, and restore 50% max energy.",
    tag: "GLIZZY",
    cost: 100000,
    max: 1,
  },
  glizzyUpdates: {
    name: "GLIZZY UPDATES",
    desc: "+5% max-energy restored and +1 glizzy per day per stack.",
    tag: "GLIZZY",
    cost: 250000,
    ratio: 2.2,
  },
  gentryGoon: {
    name: "GENTRY GOON",
    desc: "Bullies the game dev into +1 of each cup type per day. This happens in real life so be careful.",
    tag: "GOON",
    cost: 5000000,
    max: 1,
    requires: ["koontzCups", "chenCup", "cupPrinter"],
  },
  copperGrail: {
    name: "COPPER GRAIL",
    desc: "All cup upgrades get a 50% bonus per stack. Costs 1 billion pennies per stack.",
    tag: "GRAIL",
    cost: 1000000000,
    requires: [
      "koontzCups",
      "chenCup",
      "cupPrinter",
      "refillBottoms",
      "gentryGoon",
    ],
  },
};

// Industry tree. Spends mastery points and only opens once the crew exists,
// so every node has monkeys or machines to act on.
const CREW_UNLOCK_MASTERY_GRANT = 3;
const INDUSTRY_UPGRADE_DEFS = {
  printerGuy: {
    name: "THE PRINTER GUY !",
    tag: "PRINTER",
    cost: 3,
    desc: "+40% copper penny printer output per stack.",
  },
  bananas: {
    name: "BANANAS",
    tag: "CREW",
    cost: 4,
    desc: "+50% max energy for every monkey per stack.",
  },
  monkeyLuck: {
    name: "MONKEY LUCK",
    tag: "MARKS",
    cost: 4,
    requires: "bananas",
    desc: "+5% beneficial mark chance, +5% crew penny value, and -15% monkey pack cost per stack.",
  },
  industrialist: {
    name: "MINES AND FACTORIES",
    tag: "INDUSTRY",
    cost: 6,
    desc: "+20% factory income and mine pipes per stack.",
  },
  doctorGenius: {
    name: "DOCTOR GENIUS MONKEYS",
    tag: "APES",
    cost: 10,
    max: 1,
    requires: "bananas",
    desc: "Apes strong together. At day end the crew trades budget between each other so no monkey idles broke while another hoards.",
  },
  beerBoy: {
    name: "BEER BOY",
    tag: "DRINK",
    cost: 8,
    max: 1,
    requires: "bananas",
    desc: "DRINK DRINK DRINK — every monkey you hire pours you a free drink.",
  },
  superEnergyMan: {
    name: "SUPER ENERGY MAN",
    tag: "ENERGY",
    cost: 12,
    max: 1,
    requires: "beerBoy",
    desc: "Every point of energy you gain past your max gives your monkeys +2% max energy.",
  },
};
