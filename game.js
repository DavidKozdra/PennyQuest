(function () {
  "use strict";

  // -------------------------------------------------------------------------
  // Engine handles
  // -------------------------------------------------------------------------
  const KE = window.KozEngine;
  if (!KE || !KE.Core || !KE.Core.gameStateManager) {
    document.getElementById("boot-error").hidden = false;
    return;
  }
  const { GameStateManager }      = KE.Core.gameStateManager;
  const { UIScreenController }    = KE.Core.uiScreenController;
  const { SeededRNG, SeededStream, fnv1a } = KE.World.seededRng;
  const { SaveAPI }               = KE.SaveLoad.saveApi;
  const { createLocalStorageDriver } = KE.SaveLoad.storageDrivers;
  const { computeStageCosts }     = KE.Economy.stagedAcquisition;
  const itemFactory               = KE.Items.itemFactory;
  const collectionModel           = KE.Card.collectionModel;
  const { ParticleSystemCore }    = KE.VisualFX.particleSystemCore;
  const { TypewriterDialogueManager } = KE.UI.typewriterDialogue;
  const { createSoundRegistry }   = KE.Audio.soundRegistry;

  // ==== PENNY CORE BEGIN ====================================================
  // Pure game logic — no DOM. Testable headless with the same engine modules.

  const GRADES = [
    { name: "Mint",      mult: 3,   color: "#00ff9d", flavor: "Perfect little copper angel." },
    { name: "Mid",       mult: 1.4, color: "#7dd3a0", flavor: "Respectable pocket survivor." },
    { name: "Meh",       mult: 1,   color: "#f4e4bc", flavor: "It is technically money." },
    { name: "Mediocre",  mult: 0.7, color: "#c9a86a", flavor: "Seen things." },
    { name: "GOD DAMN IT GOD DAMN IT", mult: 0.2, color: "#ff4444", flavor: "Might be worth less than a penny emotionally." },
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
    { name: "Off-Center 25%",     bonus: 2.2 },
    { name: "Repunched Mint Mark", bonus: 1.6 },
    { name: "BIE Error",          bonus: 1.4 },
    { name: "Zinc Bubbles",       bonus: 0.85, bad: true },
    { name: "Mystery Goo",        bonus: 0.7,  bad: true },
    // Character marks are real penny marks, but have no base payout by
    // themselves. Charms, Dollars and the Dollar Tree decide what they do.
    { name: "Raymond Mark",       bonus: 1, rare: true, raymond: true },
    // Smudge Mark has no bonus of its own. Its value comes from
    // SMUDGE_COMPANION_BONUS, applied per non-smudge penny sharing its pack.
    { name: "Smudge Mark",        bonus: 1, rare: true, smudge: true },
    { name: "None",               bonus: 1 },
  ];
  const ERROR_NONE = ERRORS[ERRORS.length - 1];
  const ERROR_SMUDGE = ERRORS.find((e) => e.smudge);
  const ERROR_RAYMOND = ERRORS.find((e) => e.raymond);
  // Each non-smudge penny in the same pack lifts every smudge penny by 5%.
  const SMUDGE_COMPANION_BONUS = 0.05;
  const MINTS = ["D", "S", "P", ""];

  // Key dates live in the engine item registry so byTag / lookup helpers work.
  function PennyKeyDate(props) { Object.assign(this, props); }
  const KEY_DATE_DEFS = {
    "1909-S VDB":  { label: "1909-S VDB", year: 1909, baseValue: 120, rarity: 35, tags: ["key"] },
    "1914-D":      { label: "1914-D",     year: 1914, baseValue: 90,  rarity: 18, tags: ["key"] },
    "1922 No D":   { label: "1922 No D",  year: 1922, baseValue: 70,  rarity: 12, tags: ["key"] },
    "1931-S":      { label: "1931-S",     year: 1931, baseValue: 40,  rarity: 8,  tags: ["key"] },
    "1943 Copper": { label: "1943 Copper", year: 1943, baseValue: 200, rarity: 50, tags: ["key", "ultra"], ultra: true },
    "1943 Steel":  { label: "1943 Steel", year: 1943, baseValue: 8,   rarity: 3,  tags: ["key"] },
    "1955 DDO":    { label: "1955 DDO",   year: 1955, baseValue: 85,  rarity: 15, tags: ["key"] },
    "1969-S DDO":  { label: "1969-S DDO", year: 1969, baseValue: 110, rarity: 20, tags: ["key"] },
    "1972 DDO":    { label: "1972 DDO",   year: 1972, baseValue: 25,  rarity: 5,  tags: ["key"] },
  };
  const keyDateRegistry = itemFactory.createRegistryFromLibrary(
    itemFactory.createLibrary(KEY_DATE_DEFS, PennyKeyDate)
  );

  // Shop upgrades: engine registry for the defs, stagedAcquisition for the
  // first five costs. Levels are endless; past the staged table the cost keeps
  // compounding at UPGRADE_COST_RATIO so late levels stay a real decision.
  const UPGRADE_LEVEL_SOFTCAP = 5;   // first tier that stagedAcquisition covers
  const UPGRADE_COST_RATIO = 2.6;    // steeper than the old 2.2
  const UPGRADE_EFFECTS = {
    magnifier: 0.030,  // was 0.045 error chance/lvl
    gloves:    0.055,  // was 0.08 grade roll/lvl
    grader:    0.080,  // was 0.12 auth threshold/lvl
    radar:     0.020,  // was 0.03 key chance/lvl (premium band)
  };
  function UpgradeDef(props) { Object.assign(this, props); }
  const UPGRADE_DEFS = {
    magnifier: { name: "Better Magnifier",           desc: "+error detection & value. +3% error chance/lvl",  icon: "magnifier" },
    gloves:    { name: "Cheap Coin Gloves",          desc: "Slightly improves condition. +5.5% grade roll/lvl", icon: "gloves" },
    grader:    { name: "Suspicious Grader Contact",  desc: "Better auth odds. -8% auth threshold/lvl",        icon: "receipt" },
    radar:     { name: "Raymond's Copper Radar",     desc: "+old penny odds. +2% key chance/lvl",             icon: "radar" },
  };
  const upgradeRegistry = itemFactory.createRegistryFromLibrary(
    itemFactory.createLibrary(UPGRADE_DEFS, UpgradeDef)
  );
  const UPGRADE_COSTS = computeStageCosts({
    baseValue: 200,
    stages: Array.from({ length: UPGRADE_LEVEL_SOFTCAP }, (_, i) => ({
      key: String(i),
      ratio: Math.pow(UPGRADE_COST_RATIO, i),
    })),
  });
  function upgradeCost(level) {
    const lvl = Math.max(0, Math.floor(level));
    if (UPGRADE_COSTS[String(lvl)] != null) return UPGRADE_COSTS[String(lvl)];
    const last = UPGRADE_COSTS[String(UPGRADE_LEVEL_SOFTCAP - 1)];
    return Math.round(last * Math.pow(UPGRADE_COST_RATIO, lvl - (UPGRADE_LEVEL_SOFTCAP - 1)));
  }

  // Items are permanent collectibles won from the Gumball Machine. Charms are
  // passive once owned. Dollars are individual objects (and can carry marks),
  // but only the six placed in the wallet are active.
  const WALLET_SIZE = 6;
  const GUMBALL_COST_MP = 5;
  const GUMBALL_PACK_BUNDLE_SIZE = 3;
  const ENERGY_CHARM_CARRY_RATE = 0.75;
  const SMUDGE_CHARM_MARK_CHANCE = 0.05;
  const RAYMOND_MARK_CHANCE = 0.01;

  function CharmItem(props) { Object.assign(this, props); }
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
  };
  const charmRegistry = itemFactory.createRegistryFromLibrary(
    itemFactory.createLibrary(CHARM_DEFS, CharmItem)
  );

  function DollarItem(props) { Object.assign(this, props); }
  const DOLLAR_DEFS = {
    allWork: {
      name: "ALL WORK AND NO PLAY DOLLAR",
      quote: "Full battery. Empty calendar.",
      desc: "End a day at full energy to make pennies worth 1.5x the next day.",
      tags: ["dollar", "energy", "value"],
    },
    smudgeDollar: {
      name: "DOLLAR OF SMUDGE",
      quote: "Usually used to buy Churu.",
      desc: "+1% copper price this week for every Smudge penny found this week.",
      tags: ["dollar", "smudge", "market"],
    },
    plainSimple: {
      name: "PLAIN AND SIMPLE",
      quote: "One more mark cannot hurt.",
      desc: "Pennies below Week - 3 marks have a 15% chance to gain a free mark.",
      tags: ["dollar", "mark", "roll"],
    },
    princess: {
      name: "PRINCESS DOLLAR",
      quote: "Girl math money power",
      desc: "Once per pack, choose one free mark for the penny currently on the table.",
      tags: ["dollar", "choice", "mark"],
    },
  };
  const dollarRegistry = itemFactory.createRegistryFromLibrary(
    itemFactory.createLibrary(DOLLAR_DEFS, DollarItem)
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
    { level: 1, name: "RAYMOND'S PILLOW", cost: 10000, unlockWeek: 3, energyMax: 95, desc: `Raymond sells you his pillow. Max energy becomes 95${icon("energy")}.` },
    { level: 2, name: "BETTER BED", cost: 50000, unlockWeek: 4, energyMax: 120, desc: `A real bed for long penny nights. Max energy becomes 120${icon("energy")}.` },
  ];
  const CRACK_ENERGY = 20;
  const COPPER_GOLD_ENERGY = 15;
  const HALF_DRINK = { cost: 25, energy: 20 };
  const FULL_DRINK = { cost: 200, energy: 35 };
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
  const PRINTER_COST_RATIO = 2.35;    // cost of the next printer
  const PRINTER_TUNE_COST = 1500;     // cost of the first effectiveness upgrade
  const PRINTER_TUNE_RATIO = 3.1;     // cost growth per tune level
  const PRINTER_TUNE_OUTPUT = 2.2;    // output growth per tune level
  const PRINTER_PENNIES_PER_DAY = 2;  // per printer, at tune level 0
  const PRINTER_PENNY_VALUE = 3; // Raymond pays 3 cents each
  const PREMIUM_COST = 500; // $5 premium pack: guaranteed Mints, heavier high-value pool
  const PREMIUM_ROLL_MIN = 200;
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
  // Goal = (100 + week*10) dollars + 15% of the cash you start the week with.
  const FIRST_WEEK_GOAL = 5000;       // $50 in cents
  const WEEKLY_GOAL_BASE = 10000;      // $100 in cents
  const WEEKLY_GOAL_PER_WEEK = 1000;   // +$10 per week, in cents
  const WEEKLY_GOAL_RATE = 0.15;       // 15% of cash at the start of the week
  const RAYMOND_DUEL_INTERVAL = 9;
  const RAYMOND_DUEL_PICK_COUNT = 3;
  const RAYMOND_DUEL_TABLE_PACKS = 9;
  const RED_PREMIUM_COST = 2; // premium pack for red pennies
  const RED_RECHARGE_COST = 1; // full energy recharge for red pennies
  const RED_PACK_DAILY_CASH_COST = 100000;
  const RED_PACK_DAILY_RED_COST = 50;

  // Press releases get more expensive the more you buy inside one week, and the
  // counter resets every Monday. Base is $1000.
  const PRESS_RELEASE_COST = 100000;
  const PRESS_RELEASE_RATIO = 2.4;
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
  const CERTIFIED_ENERGY = 25;  // certified slabs are heavy work
  const LAWSUIT_COST = 25000;
  const LAWSUIT_ENERGY = 30;

  // Smudge pack, week 10+: $1000 for 10 pennies, the first 5 of which are
  // always Smudge Marks. The 5 normal pennies behind them are what make the
  // smudges worth anything (SMUDGE_COMPANION_BONUS), so the split is the point.
  const SMUDGE_COST = 100000;
  const SMUDGE_ENERGY = 25;
  const SMUDGE_PACK_SIZE = 10;
  const SMUDGE_GUARANTEED = 5;

  // Hype has no ceiling, so the drift is mean-reverting instead of an absolute
  // reroll: it decays toward HYPE_BASELINE, which lets a bought spike ride for
  // a while and bleed off, rather than being erased on the next tick.
  const HYPE_BASELINE = 1.2;
  const HYPE_REVERSION = 0.22; // fraction of the gap closed each tick
  const HYPE_NOISE = 0.16;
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
  const WORKER_DRINK_COST = 25;
  const WORKER_DRINK_ENERGY = 20;
  const PIPE_FIND_CHANCE = 0.018;
  const FACTORY_UNLOCK_EARNED = 100000000; // $1,000,000 lifetime earned
  const FACTORY_COST = 25000000;           // $250,000
  const FACTORY_COST_RATIO = 2.45;
  const FACTORY_UPGRADE_COST = 50000000;   // $500,000
  const FACTORY_UPGRADE_RATIO = 3.2;
  const FACTORY_BASE_OUTPUT = 180000;      // $1,800/day per factory before upgrades
  const FACTORY_UPGRADE_OUTPUT = 2.15;
  const MINE_UNLOCK_FACTORIES = 1;
  const MINE_PIPE_COST = 80;
  const MINE_PIPE_RATIO = 2.2;
  const MINE_UPGRADE_PIPE_COST = 140;
  const MINE_UPGRADE_RATIO = 2.7;
  const MINE_BASE_PIPES = 2;
  const MINE_UPGRADE_OUTPUT = 1.9;

  const SUPPLY_UPGRADE_DEFS = {
    koontzCups: { name: "KOONTZ CUPS", desc: "+20% drink size and energy. Drinks cost 2% more.", tag: "CUP", cost: 5000, max: 1 },
    chenCup: { name: "CHEN CUP", desc: "+40% drink size and energy. Half the Koontz price.", tag: "CUP", cost: 2500, max: 1 },
    cupPrinter: { name: "CUP PRINTER", desc: "+150% to total allowed energy drinks per day.", tag: "CAP", cost: 75000, max: 1, requires: ["koontzCups", "chenCup"] },
    refillBottoms: { name: "LESS BOTTOMS ON REFILLS", desc: "+2 to the capped amount of cups per day.", tag: "CAP", cost: 20000, max: 1, requiresAny: ["koontzCups", "chenCup"] },
    grizlyGrill: { name: "GRIZLY GLIZZIES GRILL", desc: "Unlock hot dogs. They cost 10% of goal, overfill energy today, and restore 50% max energy.", tag: "GLIZZY", cost: 100000, max: 1 },
    glizzyUpdates: { name: "GLIZZY UPDATES", desc: "+5% max-energy restored and +1 glizzy per day per stack.", tag: "GLIZZY", cost: 250000, ratio: 2.2 },
    gentryGoon: { name: "GENTRY GOON", desc: "Bullies the game dev into +1 of each cup type per day. This happens in real life so be careful.", tag: "GOON", cost: 5000000, max: 1, requires: ["koontzCups", "chenCup", "cupPrinter"] },
    copperGrail: { name: "COPPER GRAIL", desc: "All cup upgrades get a 50% bonus per stack. Costs 1 billion pennies per stack.", tag: "GRAIL", cost: 1000000000, requires: ["koontzCups", "chenCup", "cupPrinter", "refillBottoms", "gentryGoon"] },
  };

  // Industry tree. Spends mastery points and only opens once the crew exists,
  // so every node has monkeys or machines to act on.
  const CREW_UNLOCK_MASTERY_GRANT = 3;
  const INDUSTRY_UPGRADE_DEFS = {
    printerGuy: { name: "THE PRINTER GUY !", tag: "PRINTER", cost: 3, desc: "+20% copper penny printer output per stack." },
    bananas: { name: "BANANAS", tag: "CREW", cost: 4, desc: "+50% max energy for every monkey per stack." },
    industrialist: { name: "MINES AND FACTORIES", tag: "INDUSTRY", cost: 6, desc: "+20% factory income and mine pipes per stack." },
    doctorGenius: { name: "DOCTOR GENIUS MONKEYS", tag: "APES", cost: 10, max: 1, requires: "bananas", desc: "Apes strong together. At day end the crew trades budget between each other so no monkey idles broke while another hoards." },
    beerBoy: { name: "BEER BOY", tag: "DRINK", cost: 8, max: 1, requires: "bananas", desc: "DRINK DRINK DRINK — every monkey you hire pours you a free drink." },
    superEnergyMan: { name: "SUPER ENERGY MAN", tag: "ENERGY", cost: 12, max: 1, requires: "beerBoy", desc: "Every point of energy you gain past your max gives your monkeys +2% max energy." },
  };
  function normalizeIndustryUpgrades(value) {
    const source = value && typeof value === "object" ? value : {};
    return Object.fromEntries(Object.keys(INDUSTRY_UPGRADE_DEFS).map((key) => {
      const def = INDUSTRY_UPGRADE_DEFS[key];
      const level = Math.max(0, Math.floor(Number(source[key]) || 0));
      return [key, def.max ? Math.min(def.max, level) : level];
    }));
  }
  function industryUpgradeLevel(key) {
    return Math.max(0, Math.floor(Number(G.industryUpgrades && G.industryUpgrades[key]) || 0));
  }
  function industryUpgradeHas(key) {
    return industryUpgradeLevel(key) > 0;
  }
  function industryUpgradeUnlocked(key) {
    const def = INDUSTRY_UPGRADE_DEFS[key];
    return !!G.crewUnlocked && treeRequirementsMet(def, industryUpgradeLevel);
  }
  function industryUpgradeCost(key) {
    const def = INDUSTRY_UPGRADE_DEFS[key];
    if (!def) return 0;
    // Stacking nodes get steadily pricier; one-shot nodes stay at list price.
    return def.max ? def.cost : Math.round(def.cost * Math.pow(1.8, industryUpgradeLevel(key)));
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
    scheduleSave(); refreshAll();
  }

  // ---- Industry effects ----
  function printerOutputMult() {
    return 1 + industryUpgradeLevel("printerGuy") * 0.2;
  }
  function industryOutputMult() {
    return 1 + industryUpgradeLevel("industrialist") * 0.2;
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
    return Math.round(PRINTER_COST * Math.pow(PRINTER_COST_RATIO, Math.max(0, count)));
  }
  function printerTuneCost(tune) {
    return Math.round(PRINTER_TUNE_COST * Math.pow(PRINTER_TUNE_RATIO, Math.max(0, tune)));
  }
  function printerPenniesPerPrinter(tune = G.printerTune) {
    const t = Math.max(0, Math.floor(tune || 0));
    return Math.round(PRINTER_PENNIES_PER_DAY * Math.pow(PRINTER_TUNE_OUTPUT, t) * printerOutputMult());
  }
  function printerPenniesPerDay(count = G.printers, tune = G.printerTune) {
    const c = Math.max(0, Math.floor(count || 0));
    return c * printerPenniesPerPrinter(tune);
  }
  function factoryUnlocked() {
    return G.lifetimeEarned >= FACTORY_UNLOCK_EARNED || G.factories > 0;
  }
  function mineUnlocked() {
    return G.factories >= MINE_UNLOCK_FACTORIES || G.mines > 0;
  }
  function factoryCost(count = G.factories) {
    return Math.round(FACTORY_COST * Math.pow(FACTORY_COST_RATIO, Math.max(0, count || 0)));
  }
  function factoryUpgradeCost(level = G.factoryLevel) {
    return Math.round(FACTORY_UPGRADE_COST * Math.pow(FACTORY_UPGRADE_RATIO, Math.max(0, level || 0)));
  }
  function factoryDailyIncome(count = G.factories, level = G.factoryLevel) {
    return Math.round(Math.max(0, count || 0) * FACTORY_BASE_OUTPUT * Math.pow(FACTORY_UPGRADE_OUTPUT, Math.max(0, level || 0)) * industryOutputMult());
  }
  function mineCost(count = G.mines) {
    return Math.round(MINE_PIPE_COST * Math.pow(MINE_PIPE_RATIO, Math.max(0, count || 0)));
  }
  function mineUpgradeCost(level = G.mineLevel) {
    return Math.round(MINE_UPGRADE_PIPE_COST * Math.pow(MINE_UPGRADE_RATIO, Math.max(0, level || 0)));
  }
  function mineDailyPipes(count = G.mines, level = G.mineLevel) {
    return Math.round(Math.max(0, count || 0) * MINE_BASE_PIPES * Math.pow(MINE_UPGRADE_OUTPUT, Math.max(0, level || 0)) * industryOutputMult());
  }

  // Marketing costs escalate with how many you have already bought THIS week.
  function pressReleaseCost(bought = G.pressReleasesThisWeek) {
    const firstActionDiscount = packMasteryUpgradeHas("irFriends") && !marketActionDiscountUsedToday() ? 0.5 : 1;
    const purchaseDiscount = packMasteryUpgradeHas("kuntsButton") ? 0.5 : 1;
    return Math.round(PRESS_RELEASE_COST * Math.pow(PRESS_RELEASE_RATIO, Math.max(0, bought || 0)) * firstActionDiscount * purchaseDiscount);
  }
  function trumpCost(bought = G.trumpsThisWeek) {
    const firstActionDiscount = packMasteryUpgradeHas("irFriends") && !marketActionDiscountUsedToday() ? 0.5 : 1;
    return Math.round(TRUMP_COST * Math.pow(TRUMP_RATIO, Math.max(0, bought || 0)) * firstActionDiscount);
  }
  function irFirmCost(bought = G.irFirmsThisWeek) {
    const firstActionDiscount = packMasteryUpgradeHas("irFriends") && !marketActionDiscountUsedToday() ? 0.5 : 1;
    return Math.round(IR_FIRM_COST * Math.pow(IR_FIRM_RATIO, Math.max(0, bought || 0)) * firstActionDiscount);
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
    return Math.floor(Math.max(0, G.totalOpened) / 5000) * 0.01;
  }
  function marketBetActive() {
    return G.marketDirectionBet && G.marketDirectionBet.week === G.week && G.marketDirectionBet.day === G.day;
  }
  function toggleMarketSupply() {
    if (!packMasteryUpgradeHas("hideSupply")) return;
    if (!G.marketSupplyHidden) {
      const hiddenCost = Math.floor(Math.max(0, G.cash) * 0.5);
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
    G.marketDirectionBet = { week: G.week, day: G.day, direction: direction === "down" ? "down" : "up" };
    toast(`Market direction set to ${G.marketDirectionBet.direction.toUpperCase()}.`, { html: true });
    scheduleSave();
    refreshAll();
  }

  // Pack registry. Every pack cracks through the same reveal flow.
  const PACKS = {
    standard: {
      name: "COPPER GOLD", cost: ROLL_COST, currency: "cash", size: 50, energy: COPPER_GOLD_ENERGY, unlockWeek: 1,
      colors: ["#8d5a2b", "#e8c07a"],
      desc: "50 bank pennies at face value. Raymond hunts copper for the spread.",
    },
    lucky: {
      name: "LUCKY STARS", cost: LUCKY_COST, currency: "cash", size: 5, energy: 5, unlockWeek: 3,
      colors: ["#2a1a0f", "#c9a86a"],
      desc: "5 pennies Raymond pre-sorted. He's lazy — sometimes he misses a good one.",
    },
    premium: {
      name: "PREMIUM", cost: PREMIUM_COST, currency: "cash", size: 50, energy: CRACK_ENERGY, unlockWeek: 1,
      colors: ["#4b0082", "#c77dff"],
      desc: "Hand-picked mints. Good, not great.",
    },
    certified: {
      name: "CHIPPEDCOINS CERTIFIED", cost: CERTIFIED_COST, currency: "cash", size: 10, energy: CERTIFIED_ENERGY, unlockWeek: 4,
      colors: ["#005f46", "#00ff9d"],
      desc: "Wild certified distribution: 1% of the goal to 2,000 pennies; about 140 pennies on average early on.",
    },
    lawsuit: {
      name: "LAW SUIT PACK", cost: LAWSUIT_COST, currency: "cash", size: 1, energy: LAWSUIT_ENERGY, unlockWeek: 8,
      colors: ["#561515", "#ffcf4a"],
      desc: "Crazy distribution: lose 40% of the goal or win up to 5× it. Average outcome: −2% of the goal.",
    },
    estate: {
      name: "ESTATE JAR", cost: 2500, currency: "cash", size: 25, energy: 10, unlockWeek: 5,
      colors: ["#3d2f1f", "#d6b26a"],
      desc: "Grandma copper. Nothing like the smell of copper to make you happy to grieve.",
    },
    bankbox: {
      name: "CEO PACK", cost: 7500, currency: "cash", size: 100, energy: 35, unlockWeek: 6,
      colors: ["#1f4c5c", "#8bd3e6"],
      desc: "A brick straight from the bank counter. Face value in, copper value out.",
    },
    mold: {
      name: "BASKET OF MOLDY OLD PENNIES", cost: 1200, currency: "cash", size: 40, energy: 20, unlockWeek: 3,
      colors: ["#273f21", "#9bc46b"],
      desc: "Cheap old rolls. High error stink, worse condition.",
    },
    auction: {
      name: "AUCTION LOT", cost: 30000, currency: "cash", size: 30, energy: 28, unlockWeek: 7,
      colors: ["#512c63", "#ffd166"],
      desc: "Big promises in a velvet bag. Jackpot profile changes by seed.",
    },
    red: {
      name: "RED PACK", cost: RED_PREMIUM_COST, currency: "red", size: 50, energy: CRACK_ENERGY, unlockWeek: 2,
      colors: ["#7a1010", "#ff6b6b"],
      desc: "Premium pool, 5× red penny odds. Paid in red.",
    },
    smudge: {
      name: "SMUDGE PACK", cost: SMUDGE_COST, currency: "cash", size: SMUDGE_PACK_SIZE, energy: SMUDGE_ENERGY, unlockWeek: 10,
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
    },
    every_penny_family: {
      title: "\"Every penny your family has is mine\"",
      requirement: "Be in debt every other week until you have 5 debt weeks",
      target: 5,
      scope: "run",
    },
    monkey_business: {
      title: "Monkey business",
      requirement: "Earn 1,000,000 pennies from penny monkeys",
      target: 1000000,
      scope: "lifetime",
    },
    foley_rich: {
      title: "Foley said we would be rich finally some thing he didnt lie about",
      requirement: "Earn 2,000,000 pennies total",
      target: 2000000,
      scope: "lifetime",
    },
    every_penny: {
      title: "EVERY PENNY",
      requirement: "Find 1000 different types of penny",
      target: 1000,
      scope: "lifetime",
    },
    pack: {
      title: "Pack",
      requirement: "Open every pack type in one run",
      target: Object.keys(PACKS).length,
      scope: "run",
    },
    teaching_you: {
      title: "\"I am teaching you \" - Moron",
      requirement: "Do the tutorial 3 times in a single run",
      target: 3,
      scope: "run",
    },
    cut_throat_new_york: {
      title: "\" I am cut throat I am from new york \" - real thing an adult man told me",
      requirement: "Win the five-week Raymond table while you are already in debt",
      target: 1,
      scope: "run",
    },
    redshit_losers: {
      title: "RedShit Losers",
      requirement: "Collect 1000 red pennies",
      target: 1000,
      scope: "lifetime",
    },
  };

  const WORKER_SPECS = {
    sorter: { name: "Sorter", desc: "+grade odds", apply(up, worker) { up.gloves += 1 + Math.floor((worker.xp || 0) / 500); } },
    historian: { name: "Historian", desc: "+old/key odds", apply(up, worker) { up.radar += 1 + Math.floor((worker.xp || 0) / 600); } },
    scrapper: { name: "Scrapper", desc: "+pipe finds", apply(up) { up.pipeBonus = (up.pipeBonus || 0) + 0.02; } },
    hype: { name: "Hype Rat", desc: "+worker sale value", apply(up) { up.workerValue = (up.workerValue || 0) + 0.08; } },
    red: { name: "Red Hunter", desc: "+red penny odds", apply(up) { up.redBonus = (up.redBonus || 0) + 0.0006; } },
  };

  const MARKET_SEASONS = {
    steady: { name: "Steady Table", desc: "No special pressure.", value: 1, hypeDrift: 0, contract: 1 },
    boom: { name: "Copper Boom", desc: "+15% penny values, packs cost 10% more.", value: 1.15, packCost: 1.1, hypeDrift: 0.08, contract: 1 },
    zinc: { name: "Zinc Panic", desc: "Zinc trash is suddenly collectible.", value: 1, zincValue: 1.8, hypeDrift: -0.03, contract: 1 },
    convention: { name: "Collector Convention", desc: "Contracts pay 35% more.", value: 1, hypeDrift: 0.02, contract: 1.35 },
    crackdown: { name: "Fraud Crackdown", desc: "Raw pennies sell worse; authenticated ones shine.", value: 1, rawPenalty: 0.85, authBonus: 1.12, hypeDrift: -0.04, contract: 1.1 },
    redweek: { name: "Red Week", desc: "Red penny odds and red rewards rise.", value: 1.05, redBonus: 0.0015, hypeDrift: 0.04, contract: 1.15 },
  };

  const PRESTIGE_PERKS = {
    copperBlood: { name: "Copper Blood", desc: "+5% penny value per level.", max: 20, cost: (n) => 4 + n * 3 },
    raymondCredit: { name: "Raymond Credit", desc: "-3% weekly goals per level.", max: 10, cost: (n) => 6 + n * 4 },
    packMemory: { name: "Pack Memory", desc: "Start with better packs and unlock pack tiers earlier.", max: 5, cost: (n) => 10 + n * 8 },
    crewUnion: { name: "Crew Union", desc: "+1 worker XP per pack per level. Rank 1 also unlocks crew a week early.", max: 5, cost: (n) => 12 + n * 8 },
    marketLies: { name: "Market Lies", desc: "Marketing actions hit harder.", max: 10, cost: (n) => 8 + n * 5 },
    albumMemory: { name: "Album Memory", desc: "Album bonuses count stronger.", max: 10, cost: (n) => 8 + n * 5 },
  };

  const ALBUM_DEFS = {
    wheat_years: {
      name: "Wheat Years", rewardText: "+8% key-date odds",
      bonus: { keyChance: 0.08 },
      slots: [
        { id: "early", label: "1909-1919 copper", count: 3, match: { yearMax: 1919, copper: true } },
        { id: "middle", label: "1920-1939 copper", count: 5, match: { yearMin: 1920, yearMax: 1939, copper: true } },
        { id: "late", label: "1940-1958 copper", count: 8, match: { yearMin: 1940, yearMax: 1958, copper: true } },
      ],
    },
    error_freaks: {
      name: "Error Freaks", rewardText: "+10% error value",
      bonus: { errorValue: 0.1 },
      slots: [
        { id: "any", label: "Any errors", count: 10, match: { error: true } },
        { id: "good", label: "Non-bad errors", count: 4, match: { goodError: true } },
        { id: "wild", label: "Rare errors", count: 1, match: { rareError: true } },
      ],
    },
    mint_condition: {
      name: "Mint Condition", rewardText: "+6% all penny value",
      bonus: { value: 0.06 },
      slots: [
        { id: "mint", label: "Mint grade", count: 12, match: { grade: "Mint" } },
        { id: "mid", label: "Mid or better", count: 35, match: { minGradeIndex: 1 } },
      ],
    },
    red_shrine: {
      name: "Red Penny Shrine", rewardText: "+5% red penny odds",
      bonus: { redChance: 0.05 },
      slots: [
        { id: "red", label: "Red pennies", count: 8, match: { red: true } },
        { id: "redkey", label: "Red or key-date trophies", count: 12, match: { redOrKey: true } },
      ],
    },
    raymond_favorites: {
      name: "Raymond's Favorites", rewardText: "-5% weekly goals",
      bonus: { goalDiscount: 0.05 },
      slots: [
        { id: "keys", label: "Key dates", count: 6, match: { key: true } },
        { id: "auth", label: "Authenticated pennies", count: 20, match: { authenticated: true } },
        { id: "value", label: "$1+ pennies", count: 10, match: { minValue: 100 } },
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

  // Raymond writes three hostile clauses into every new run. The clauses are
  // deliberately mixed: some are pure pressure, while others create builds.
  // He holds them back until week 3 so the opening run stays clean.
  const TERMS_START_WEEK = 3;
  const RUN_TERM_DEFS = {
    bank_markup: { name: "BANK MARKUP", desc: "Cash packs cost 60% more.", packCost: 1.6, bad: true },
    raymonds_share: { name: "RAYMOND'S SHARE", desc: "Weekly goals are 25% higher.", goal: 1.25, bad: true },
    sealed_premium: { name: "SEALED PREMIUM", desc: "Premium, certified and red packs are unavailable.", blocks: ["premium", "certified", "red"], bad: true },
    hype_seizure: { name: "HYPE SEIZURE", desc: "Copper hype moves twice as violently.", volatility: 2, bad: true },
    error_hunt: { name: "ERROR HUNT", desc: "More errors; error pennies sell for 20% more.", errorChance: 0.12, errorValue: 0.2 },
    red_weather: { name: "RED WEATHER", desc: "Red penny odds are sharply higher.", redChance: 0.0012 },
    copper_crazed: { name: "COPPER CRAZED", desc: "Copper is +15%; zinc is -25%.", copperValue: 1.15, zincValue: 0.75 },
    raymonds_friend: { name: "RAYMOND'S FRIEND", desc: "Raymond lowers the weekly goal by 12%.", goal: 0.88 },
    raw_deal: { name: "RAW DEAL", desc: "Raw coins gain 30%; authenticated coins lose 10%.", rawValue: 1.3, authValue: 0.9 },
  };

  const PACK_MASTERY_THRESHOLDS = [10, 50, 250, 1000];
  const PACK_MASTERY_NAMES = ["Familiar", "Specialist", "Expert", "Raymond Certified"];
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
    const multiplier = Math.max(0.8, Math.min(5, 1 + Math.log10(packTrainingCashPrice(key) / ROLL_COST)));
    const raw = base * multiplier;
    return raw >= 25 ? Math.max(5, Math.round(raw / 5) * 5) : Math.max(1, Math.round(raw));
  }
  // Shipping boxes buy in bulk. Each BOX stack unlocks the next tier, so the
  // upgrade keeps paying off instead of being a one-and-done purchase.
  const BOX_BULK_TIERS = [10, 20, 50, 100];
  const BOX_BULK_DISCOUNT = 0.2;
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
    rubberBands: { name: "RUBBER BANDS", cost: 3, costStep: 5, costEvery: 5, desc: "8% chance per stack that opening a pack doesn't use it up. 13 stacks and packs are free forever. Costs +5 MP every 5 stacks.", branch: "automation", tier: "A" },
    box: { name: "BOX", cost: 10, max: BOX_BULK_TIERS.length, requires: "rubberBands", desc: `Ship packs by the box: buy ${BOX_BULK_TIERS.join("/")} at once, ${Math.round(BOX_BULK_DISCOUNT * 100)}% off. Each stack unlocks the next box size.`, branch: "automation", tier: "B" },
    uber: { name: "UBER FOR COPPER", cost: 100, max: 1, requires: "box", desc: "A free Copper Gold pack arrives pre-opened every day.", branch: "automation", tier: "C" },
    amazon: { name: "AMAZON FOR COPPER", cost: 1000, max: 1, requires: "uber", desc: "Each day, buy and pre-open one of every unlocked cash pack you can afford.", branch: "automation", tier: "D" },
    copperGod: { name: "COPPER IS HIS GOD !!!", cost: 10000, max: 1, requires: "amazon", desc: "Buy and open every selected pack you can afford at once, capped by energy.", branch: "automation", tier: "E" },
    electricBands: { name: "ELECTRIC RUBBER BANDS", cost: 50, costRatio: 2, requires: "rubberBands", desc: "Opening a pack costs 15% less energy per stack, down to a 1 energy floor. Cost doubles each stack.", branch: "automation", tier: "A.2", bandEnergyDiscount: 0.15 },
    studentBands: { name: "STUDENT BANDS", cost: 10, costRatio: 5, requires: "electricBands", desc: "+20% chance per stack to earn a bonus MP whenever you earn one. Cost x5 each stack.", branch: "automation", tier: "A.3", bonusMpChance: 0.20 },
    preOpen: { name: "PRE OPEN", cost: 15, costRatio: 2, requires: "uber", desc: "2 extra free Copper Gold packs arrive pre-opened each day, per stack. Cost doubles each stack.", branch: "automation", tier: "C.2", freeStandardPerStack: 2 },
    anyPackOpen: { name: "SUPPLIER ON SPEED DIAL", cost: 150, costRatio: 2, requires: "preOpen", desc: "4 free packs of a random unlocked type arrive pre-opened each day, per stack. Cost doubles each stack.", branch: "automation", tier: "C.3", freeRandomPerStack: 4 },
    redValue1: { name: "RED PENNY WORTH PART 1", cost: 2, redCost: 40, desc: "Red pennies are worth $2 more.", branch: "red", tier: "A", valueBonus: 200 },
    redPackOdds: { name: "RED PACK ODDS", cost: 1, redCost: 80, requires: "redValue1", desc: "Red pennies are 2x as common in Red packs.", branch: "red", tier: "B", redPackMult: 2 },
    redValue2: { name: "RED PENNY WORTH PART 2", cost: 50, redCostFraction: 0.125, requires: "redValue1", desc: "Red pennies are worth an extra $10.", branch: "red", tier: "A.2", valueBonus: 1000 },
    freeRedDrinkPack: { name: "FREE RED PACK WITH DRINKS", cost: 100, redCostFraction: 0.10, requires: "redPackOdds", desc: "Every day you buy an energy drink, you also get a free Red Pack.", branch: "red", tier: "B.2", freeRedPackOnDrink: true },
    redValue3: { name: "RED PENNY WORTH PART 3", cost: 500, redCost: 10000, requires: "redValue2", desc: "All permanent red penny value gains rise by 2% of total value.", branch: "red", tier: "A.3", valueMult: 0.02 },
    breakTheGame: { name: "BREAK THE GAME BUTTON", cost: 500, redCost: 10000, requires: "freeRedDrinkPack", desc: "Red Packs cost gold instead: current red pack cost x 500,000.", branch: "red", tier: "B.3", redPackGoldCost: 500000 },
    redGoalRisk: { name: "RED DOLLAR SAFETY CLAUSE", cost: 1000, redCost: 10000, requiresAll: ["redValue3", "breakTheGame"], desc: "Add 100% to the weekly goal. If you never go into debt, red pennies gain +10% value; debt makes Raymond demand a re-buy.", branch: "red", tier: "C.3", goalMult: 2, debtSafeBonus: 0.10, debtRisk: 0.70 },
    redDollar: { name: "RED DOLLAR", cost: 2000, redCost: 25000, requiresAll: ["redValue1", "redPackOdds", "redValue2", "freeRedDrinkPack", "redValue3", "breakTheGame", "redGoalRisk"], desc: "Everything positive is worth 10x. Anything negative gets +1000 cents.", branch: "red", tier: "C.4", redDollar: true },
    kuntsButton: { name: "KUNT'S BUTTON", cost: 2, desc: "Press releases cost half as much and do 20% more.", branch: "market", tier: "A", pressCostMult: 0.5, pressPowerMult: 1.2 },
    freeCoffee: { name: "FREE COFFEE", cost: 5, requires: "kuntsButton", desc: "+25% max energy. Auto-free coffee triggers once per day below 15% energy.", branch: "market", tier: "B", coffeeEnergyMult: 0.25, coffeeAuto: true },
    hideSupply: { name: "GENIUS MOVE", cost: 50, requires: "kuntsButton", desc: "Hide supply in the Market tab for 50% of your cash. While hidden, market activity rises 1% per 5,000 pennies opened.", branch: "market", tier: "A.2", marketHide: true, marketActivity: 0.01 },
    coffeeRaymond6: { name: "FREE COFFEE ON SIX", cost: 10, requires: "freeCoffee", desc: "Every 6 pennies found in the same pack grants a free coffee.", branch: "market", tier: "B.2", coffeeOnSix: true },
    smudgeGlizzy: { name: "SMUDGE GLIZZY", cost: 100, requires: "coffeeRaymond6", desc: "Get one free Glizzy each day while you have found a Smudge penny in the last 7 days.", branch: "market", tier: "B.3", smudgeGlizzy: true },
    irFriends: { name: "I HAVE FRIENDS IN IR", cost: 250, requires: "hideSupply", desc: "Market actions are half off the first time you press them each day.", branch: "market", tier: "A.3", marketFirstDiscount: 0.5 },
    marketSetPrice: { name: "SET THE PRICE", cost: 500, requires: "irFriends", desc: "Pick a market direction. Guess right and today's gains rise 15%; guess wrong and Raymond hands you $100 and a free copper printer.", branch: "market", tier: "A.4", marketBet: true },
    suedForGlizzies: { name: "SUED FOR EVERY GLIZZY YOU HAVE", cost: 500, requires: "smudgeGlizzy", desc: "Instead of getting glizzies, you get 20% of your copper printers as pipes. Every energy gain also awards a Smudge Mark penny.", branch: "market", tier: "B.4", glizzyPenalty: true, smudgeOnEnergy: true },
    glizzyGentry: { name: "GLIZZY GENTRY", cost: 1000, requiresAll: ["kuntsButton", "freeCoffee", "hideSupply", "coffeeRaymond6", "smudgeGlizzy", "irFriends", "marketSetPrice", "suedForGlizzies"], desc: "SUCK UM DOWN. The first Glizzy you eat each day refunds one Glizzy, and a good weekly summary grants 2 more.", branch: "market", tier: "C.5", glizzyChain: true },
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
      quote: "I'll stop working when I am dead, or die from a work tantrum related stroke",
      cost: 500,
      max: 1,
      choiceGroup: "dollar-b",
      desc: "CEO packs are worth 3x and five arrive free each day. Pack buying is locked forever; weekly goals fall a flat 5%.",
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

  // One permit is drafted each week. Stacking is intentional: a run that
  // commits to errors or raw coins should play differently from a broad build.
  const COPPER_DRAFT_DEFS = {
    key_hole: { name: "KEYHOLE MAGNIFIER", desc: "+0.4% key-date chance per stack.", tag: "HUNT", keyChance: 0.004 },
    mint_whisperer: { name: "MINT WHISPERER", desc: "Better grades and +4% value per stack.", tag: "GRADE", gradeRoll: 0.035, value: 0.04 },
    error_desk: { name: "ERROR DESK", desc: "+4% error chance and +10% error value per stack.", tag: "ERROR", errorChance: 0.04, errorValue: 0.1 },
    red_signal: { name: "RED SIGNAL", desc: "+0.035% red chance per stack.", tag: "RED", redChance: 0.00035 },
    bank_friend: { name: "BANK TELLER FRIEND", desc: "Cash packs cost 8% less per stack.", tag: "ECONOMY", packDiscount: 0.08 },
    floor_mattress: { name: "FLOOR MATTRESS", desc: "+8 maximum energy per stack.", tag: "ENERGY", energy: 8 },
    fake_receipts: { name: "FAKE RECEIPTS", desc: "Raymond's weekly goal falls 6% per stack.", tag: "DEBT", goalDiscount: 0.06 },
    raw_pipeline: { name: "RAW PIPELINE", desc: "Raw coins gain 20% value per stack.", tag: "RAW", rawValue: 0.2 },
    wrapper_twice: { name: "WRAPPER TWICE", desc: "Pack mastery value bonuses count 50% stronger.", tag: "MASTERY", masteryPower: 0.5 },
  };

  const PEDIA_CATALOG = [
    ...Object.keys(KEY_DATE_DEFS).map((name) => ({ id: `key:${name}`, name, group: "KEY DATES", match: (p) => p.isKey && p.year === name })),
    ...ERRORS.filter((e) => e.name !== "None").map((e) => ({ id: `error:${e.name}`, name: e.name, group: "MARKS", match: (p) => pennyHasMark(p, e) })),
    ...GRADES.map((g) => ({ id: `grade:${g.name}`, name: g.name, group: "GRADES", match: (p) => p.grade && p.grade.name === g.name })),
    ...MINTS.map((mint) => ({ id: `mint:${mint || "P"}`, name: `${mint || "P"} Mint`, group: "MINTS", match: (p) => (p.mint || "P") === (mint || "P") })),
    { id: "era:wheat", name: "Wheat Cent", group: "ERAS", match: (p) => p.baseYear <= 1958 },
    { id: "era:memorial", name: "Copper Memorial", group: "ERAS", match: (p) => p.baseYear >= 1959 && p.baseYear <= 1982 },
    { id: "era:zinc", name: "Zinc Memorial", group: "ERAS", match: (p) => p.baseYear >= 1983 && p.baseYear <= 2008 },
    { id: "era:shield", name: "Shield Cent", group: "ERAS", match: (p) => p.baseYear >= 2010 },
    { id: "oddity:red", name: "Red Penny", group: "ODDITIES", match: (p) => p.isRed },
    ...AUTHS.map((a) => ({ id: `auth:${a.name}`, name: a.name, group: "GRADERS", match: (p) => p.authenticator && p.authenticator.name === a.name })),
  ];

  function markDefinition(value) {
    const name = typeof value === "string" ? value : value && value.name;
    return ERRORS.find((entry) => entry.name === name) || null;
  }
  function normalizePennyMarks(value, fallbackError) {
    const source = Array.isArray(value) ? value : [];
    const marks = source.map(markDefinition).filter((mark) => mark && mark !== ERROR_NONE);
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
    const random = rng && typeof rng.random === "function" ? rng.random() : Math.random();
    return choices[Math.min(choices.length - 1, Math.floor(random * choices.length))];
  }
  function addPennyMark(penny, markValue, options = {}) {
    if (!penny || typeof penny !== "object") return false;
    const mark = markDefinition(markValue);
    if (!mark || mark === ERROR_NONE) return false;
    const marks = pennyMarks(penny);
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
      const base = Number(penny.markBaseValue != null ? penny.markBaseValue : penny.value) || 1;
      const marked = Math.max(1, Math.round(base * factor));
      if (pennyHasMark(penny, ERROR_SMUDGE)) penny.markBaseValue = marked;
      else penny.value = marked;
    }
    return true;
  }

  function normalizeCharms(value) {
    const source = value && typeof value === "object" ? value : {};
    return Object.fromEntries(Object.keys(CHARM_DEFS).map((key) => [key, Math.max(0, Math.floor(Number(source[key]) || 0))]));
  }
  function hasCharm(key) {
    try { return !!CHARM_DEFS[key] && Math.max(0, Number(G.charms && G.charms[key]) || 0) > 0; }
    catch (_error) { return false; }
  }
  function normalizeDollarMarks(value) {
    return (Array.isArray(value) ? value : []).map(markDefinition).filter((mark) => mark && mark !== ERROR_NONE).map((mark) => Object.assign({}, mark));
  }
  function normalizeDollars(value) {
    if (!Array.isArray(value)) return [];
    const seen = new Set();
    return value.map((raw, index) => {
      if (!raw || typeof raw !== "object" || !DOLLAR_DEFS[raw.type]) return null;
      let id = String(raw.id || `dollar-${index + 1}`);
      while (seen.has(id)) id = `${id}-copy`;
      seen.add(id);
      return {
        id,
        type: raw.type,
        marks: normalizeDollarMarks(raw.marks),
        acquiredWeek: Math.max(1, Math.floor(Number(raw.acquiredWeek) || 1)),
        acquiredDay: Math.max(1, Math.min(DAYS_PER_WEEK, Math.floor(Number(raw.acquiredDay) || 1))),
        value: 0,
      };
    }).filter(Boolean);
  }
  function normalizeWallet(value, dollars = G.dollars) {
    const dollarList = Array.isArray(dollars) ? dollars : [];
    const validIds = new Set(dollarList.filter((dollar) => dollar && DOLLAR_DEFS[dollar.type]).map((dollar) => String(dollar.id)));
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
    const byId = Object.fromEntries(dollars.filter((dollar) => dollar && DOLLAR_DEFS[dollar.type]).map((dollar) => [String(dollar.id), dollar]));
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
    const normalized = Object.fromEntries(Object.entries(DOLLAR_TREE_DEFS).map(([key, def]) => {
      const level = Math.max(0, Math.floor(Number(source[key]) || 0));
      return [key, def.max ? Math.min(def.max, level) : level];
    }));
    const chosen = new Set();
    for (const [key, def] of Object.entries(DOLLAR_TREE_DEFS)) {
      if (!normalized[key] || !def.choiceGroup) continue;
      if (chosen.has(def.choiceGroup)) normalized[key] = 0;
      else chosen.add(def.choiceGroup);
    }
    for (const [key, def] of Object.entries(DOLLAR_TREE_DEFS)) {
      if (!normalized[key]) continue;
      if (def.requires && !normalized[def.requires]) normalized[key] = 0;
      if (def.requiresAny && !def.requiresAny.some((needed) => normalized[needed] > 0)) normalized[key] = 0;
      if (def.requiresAll && !def.requiresAll.every((needed) => normalized[needed] > 0)) normalized[key] = 0;
    }
    return normalized;
  }
  function dollarTreeLevel(key) {
    try { return Math.max(0, Math.floor(Number(G.dollarTree && G.dollarTree[key]) || 0)); }
    catch (_error) { return 0; }
  }
  function dollarTreeHas(key) {
    return dollarTreeLevel(key) > 0;
  }
  function dollarTreeChoiceBlocked(key) {
    const def = DOLLAR_TREE_DEFS[key];
    if (!def || !def.choiceGroup || dollarTreeHas(key)) return false;
    return Object.entries(DOLLAR_TREE_DEFS).some(([otherKey, other]) => otherKey !== key && other.choiceGroup === def.choiceGroup && dollarTreeHas(otherKey));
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
    if (key === "makeItRain") return 1 + dollarTreeLevel(key) * 5;
    return Math.max(0, Math.floor(Number(def.cost) || 0));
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
  function generatePenny(rollSeed, index, upgrades, forceKey, packKey) {
    const up = upgrades || {};
    const rng = pennyStream(rollSeed, index);
    const r = () => rng.random();
    const pk = packKey || "standard";

    // Certified slabs get their exact pack value in balanceCertifiedRoll().
    if (pk === "certified") {
      const keys = keyDateRegistry.values().filter((k) => !k.ultra);
      const def = keys[Math.floor(r() * keys.length)];
      const grade = r() < 0.6 ? GRADES[0] : GRADES[1];
      return {
        id: `${rollSeed}-${index}-${Math.floor(rng.random() * 1e9)}`,
        year: def.label, baseYear: def.year, mint: "S",
        grade, error: ERROR_NONE, authenticator: AUTHS[0],
        marks: [],
        marketDemand: 1.2, rarityMod: def.rarity, base: def.baseValue,
        value: 1, fixedValue: true, isKey: true, isCopper: true, isRed: false, sourcePack: pk,
      };
    }

    if (pk === "lawsuit") {
      const target = lawsuitRollTarget(rollSeed);
      return {
        id: `${rollSeed}-${index}-${Math.floor(rng.random() * 1e9)}`,
        year: "COURT", baseYear: 2026, mint: "NY",
        grade: GRADES[4], error: ERROR_NONE, authenticator: AUTHS[3],
        marks: [],
        marketDemand: 1, rarityMod: 1, base: target,
        value: target, fixedValue: true, isKey: false, isCopper: false, isRed: false, sourcePack: pk,
      };
    }

    // Smudge rolls from the premium pool: at $1000 a pack it has to pull real
    // copper, and the smudge multiplier needs a base above 1c to bite at all.
    const premium = pk === "premium" || pk === "red" || pk === "auction" || pk === "smudge";
    const albumBonus = albumBonuses();
    const season = currentSeason();

    // Basic packs are stingy (sim-tuned: avg roll ~$0.60-0.80, <0.2% of rolls
    // beat $5); premium pulls richer but is damped+capped (avg ~$7.60/pack,
    // <0.2% beat $15). Lucky Stars get a 1%/penny "Raymond missed one" key shot.
    const packKeyBonus = pk === "estate" ? 0.018 : pk === "auction" ? 0.06 : 0;
    const masteryLevel = packMasteryLevel(pk);
    const keyChance = Math.min(0.35, (premium ? 0.08 : pk === "lucky" ? 0.01 : 0.001) + packKeyBonus + masteryLevel * 0.0015 + runPerkTotal("keyChance") + (albumBonus.keyChance || 0) * 0.01 + (up.radar || 0) * (premium ? UPGRADE_EFFECTS.radar : 0.0035));
    const oldBand = pk === "estate" ? 0.34 : pk === "mold" ? 0.08 : premium ? 0.12 : 0.008;
    const midBand = pk === "estate" ? 0.42 : pk === "bankbox" ? 0.12 : premium ? 0.35 : 0.05;
    let isKey = false, isCopper = false;
    let label = "", baseYear = 0, base = 1, rarityMod = 1;

    const tier = r();
    if (tier < keyChance || forceKey) {
      const keys = keyDateRegistry.values();
      let pickDef = null;
      if (r() < 0.06 && !forceKey && r() < 0.05) {
        pickDef = keys.find((k) => k.ultra) || null;
      }
      if (!pickDef) {
        const common = keys.filter((k) => !k.ultra);
        pickDef = common[Math.floor(r() * common.length)];
        if (!forceKey && r() < 0.004) pickDef = keys.find((k) => k.ultra) || pickDef;
      }
      label = pickDef.label; baseYear = pickDef.year;
      base = pickDef.baseValue; rarityMod = pickDef.rarity;
      isKey = true; isCopper = true;
    } else if (tier < keyChance + oldBand) {
      baseYear = 1930 + Math.floor(r() * 30); label = String(baseYear);
      if (premium) { base = 12 + Math.floor(r() * 24); rarityMod = 1.6 + r() * 0.9; }
      else { base = 4 + Math.floor(r() * 5); rarityMod = 1.1 + r() * 0.3; }
      isCopper = true;
    } else if (tier < keyChance + midBand) {
      baseYear = 1960 + Math.floor(r() * 23); label = String(baseYear);
      if (premium) { base = 4 + Math.floor(r() * 6); rarityMod = 1.1 + r() * 0.5; }
      else { base = 2 + Math.floor(r() * 2); rarityMod = 1 + r() * 0.2; }
      isCopper = true;
    } else {
      baseYear = 1983 + Math.floor(r() * 42); label = String(baseYear);
      base = premium ? 1 + Math.floor(r() * 3) : 1; rarityMod = 1;
      isCopper = baseYear < 1982 ? true : r() < 0.12;
    }

    let gradeRoll = r() + Math.min(0.45, (up.gloves || 0) * UPGRADE_EFFECTS.gloves) + masteryLevel * 0.008 + runPerkTotal("gradeRoll") + (premium ? 0.3 : 0) + (pk === "mold" ? -0.18 : 0);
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
    if (r() < 0.09 + errorBoost + masteryLevel * 0.006 + termErrorBoost + runPerkTotal("errorChance") + Math.min(0.36, (up.magnifier || 0) * UPGRADE_EFFECTS.magnifier)) {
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
    if (hasCharm("smudgeCharm") && r() < SMUDGE_CHARM_MARK_CHANCE) marks.push(ERROR_SMUDGE);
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

    const marketDemand = 0.85 + r() * 0.7 + (isKey ? 0.3 : 0);
    let mint = MINTS[Math.floor(r() * MINTS.length)];
    if (isKey && label.includes("-")) mint = label.includes("S") ? "S" : label.includes("D") ? "D" : mint;

    let value = itemFactory.calculateItemValue(
      { baseValue: base, rarity: rarityMod },
      {
        demandFactor: marketDemand * auth.mult * (forceKey ? 1.5 : 1),
        distanceFactor: grade.mult,
        holidayDemandBoost: marks.reduce((mult, mark) => mult * (Number(mark.bonus) || 1), 1),
      }
    );
    // Basic packs are street copper: dampened and capped at $2.50 a penny.
    // Premium starts rich, then the whole roll is balanced in generateRoll.
    if (!forceKey) {
      if (pk === "estate") value = Math.min(650, Math.max(1, Math.round(value * 0.72)));
      else if (pk === "mold") value = Math.min(420, Math.max(1, Math.round(value * 0.52)));
      else if (pk === "bankbox") value = Math.min(180, Math.max(1, Math.round(value * 0.5)));
      else if (pk === "auction") value = Math.min(1800, Math.max(1, Math.round(value * 0.55)));
      else if (premium) value = Math.min(120, Math.max(1, Math.round(value * 0.3)));
      else value = Math.min(250, Math.max(1, Math.round(value * 0.6)));
    }

    // Red pennies: quite rare, worth a flat dollar, and counted as meta credit.
    const redBase = pk === "red" ? RED_CHANCE_REDPACK * redPackChanceMult() : premium ? RED_CHANCE_PREMIUM : RED_CHANCE_STANDARD;
    const redStacked = redBase + masteryLevel * 0.00004 + (albumBonus.redChance || 0) * 0.01 + (season.redBonus || 0) + (up.redBonus || 0) + runTermTotal("redChance", 0) + runPerkTotal("redChance");
    const isRed = !forceKey && r() < Math.min(RED_CHANCE_MAX, redStacked);
    const redValue = Math.max(1, RED_PENNY_VALUE + redPackBaseValueBonus());

    return {
      id: `${rollSeed}-${index}-${Math.floor(rng.random() * 1e9)}`,
      year: label, baseYear, mint,
      grade, error, marks: marks.map((mark) => Object.assign({}, mark)), authenticator: auth,
      marketDemand, rarityMod, base,
      value: isRed ? redValue : value,
      isKey, isCopper, isRed,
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
      if (penny.markBaseValue == null) penny.markBaseValue = Number(penny.value) || 1;
      penny.value = Math.max(1, Math.round(penny.markBaseValue * mult));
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
        if (!pennyHasMark(penny, ERROR_SMUDGE)) addPennyMark(penny, ERROR_SMUDGE, { first: true });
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
        const special = pennyHasMark(penny, (mark) => mark.raymond || mark.smudge);
        if (!special) continue;
        const extraMarks = Math.floor(pennyMarkCount(penny) / 4);
        if (!penny.fixedValue && !penny.isRed) {
          const base = Number(penny.markBaseValue != null ? penny.markBaseValue : penny.value) || 1;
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

  function generateRoll(rollSeed, upgrades, packKey) {
    const size = (PACKS[packKey] || PACKS.standard).size;
    const pennies = Array.from({ length: size }, (_, i) => generatePenny(rollSeed, i, upgrades, false, packKey));
    if (packKey === "premium") balancePremiumRoll(rollSeed, pennies);
    if (packKey === "certified") balanceCertifiedRoll(rollSeed, pennies);
    return applyDollarRollEffects(pennies, rollSeed);
  }

  // First-90-seconds hook: a brand-new player's very first crack is guaranteed to
  // contain one key date, so the opening session delivers a real "wow" instead of a
  // stingy all-zinc roll. Everything else uses the normal seeded path — this only
  // ever fires once per save (gated on totalOpened === 0 at the call site). The key
  // is forced into a random slot so it doesn't always land in position 0.
  function generateWelcomeRoll(rollSeed, upgrades, packKey) {
    const key = PACKS[packKey] ? packKey : "standard";
    const size = PACKS[key].size;
    const luckySlot = new SeededStream((rollSeed >>> 0) ^ fnv1a("welcome-slot")).int(0, size - 1);
    const pennies = Array.from({ length: size }, (_, i) =>
      generatePenny(rollSeed, i, upgrades, i === luckySlot, key)
    );
    if (key === "premium") balancePremiumRoll(rollSeed, pennies);
    if (key === "certified") balanceCertifiedRoll(rollSeed, pennies);
    return applyDollarRollEffects(pennies, rollSeed);
  }

  function certifiedRollTarget(rollSeed) {
    const rng = new SeededStream((rollSeed >>> 0) ^ fnv1a("certified-distribution"));
    const minimum = Math.min(2000, Math.max(10, Math.round(weeklyRent() * 0.01)));
    // At the opening goal this power curve averages almost exactly 140 pennies,
    // while retaining the requested long tail all the way to 2,000.
    return Math.min(2000, minimum + Math.round((2000 - minimum) * Math.pow(rng.random(), 64)));
  }

  function balanceCertifiedRoll(rollSeed, pennies) {
    let remaining = certifiedRollTarget(rollSeed);
    pennies.forEach((p, index) => {
      const slots = pennies.length - index;
      p.value = index === pennies.length - 1 ? remaining : Math.max(1, Math.floor(remaining / slots));
      p.fixedValue = true;
      remaining -= p.value;
    });
    return pennies;
  }

  function lawsuitRollTarget(rollSeed) {
    const rng = new SeededStream((rollSeed >>> 0) ^ fnv1a("lawsuit-distribution"));
    const goal = weeklyRent();
    const minimum = -0.4 * goal;
    const maximum = 5 * goal;
    // E[min + range * U^13.2105] = -2% of goal.
    return Math.round(minimum + (maximum - minimum) * Math.pow(rng.random(), 13.210526));
  }

  function premiumRollTarget(rollSeed) {
    const rng = new SeededStream((rollSeed >>> 0) ^ fnv1a("premium-roll-target"));
    const tier = rng.random();
    if (tier < 0.75) return 200 + Math.floor(rng.random() * 550);       // $2.00-$7.49
    if (tier < 0.96) return 750 + Math.floor(rng.random() * 750);       // $7.50-$14.99
    return 1500 + Math.floor(rng.random() * 2501);                      // $15.00-$40.00
  }

  function balancePremiumRoll(rollSeed, pennies) {
    const adjustable = pennies.filter((p) => !p.isRed);
    const lockedTotal = pennies.reduce((sum, p) => sum + (p.isRed ? p.value : 0), 0);
    if (!adjustable.length) return pennies;
    const target = Math.min(PREMIUM_ROLL_MAX, Math.max(PREMIUM_ROLL_MIN, premiumRollTarget(rollSeed), lockedTotal + adjustable.length));
    const rawTotal = adjustable.reduce((sum, p) => sum + p.value, 0);
    const scale = (target - lockedTotal) / Math.max(1, rawTotal);
    for (const p of adjustable) p.value = Math.max(1, Math.round(p.value * scale));
    let delta = target - pennies.reduce((sum, p) => sum + p.value, 0);
    for (let guard = 0; delta !== 0 && guard < 5000; guard += 1) {
      const p = adjustable[guard % adjustable.length];
      if (delta > 0) { p.value += 1; delta -= 1; }
      else if (p.value > 1) { p.value -= 1; delta += 1; }
    }
    return pennies;
  }

  function computeBreakdown(pennies) {
    const byGrade = {};
    for (const g of GRADES) byGrade[g.name] = 0;
    let errors = 0, total = 0, best = null;
    const keys = [];
    for (const p of pennies) {
      byGrade[p.grade.name] = (byGrade[p.grade.name] || 0) + 1;
      if (pennyMarkCount(p) > 0) errors++;
      if (p.isKey) keys.push(p.year);
      total += p.collectedValue != null ? p.collectedValue : p.value;
      if (!best || (p.collectedValue ?? p.value) > (best.collectedValue ?? best.value)) best = p;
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

  // -------------------------------------------------------------------------
  // Game state
  // -------------------------------------------------------------------------
  const G = {
    cash: STARTING_CASH, debt: 0, debtWeeks: 0, lost: false, weeklyGoal: 0,
    pipes: 0, crewUnlocked: false, pennyWorkers: [], nextWorkerId: 1,
    packs: { standard: 3, lucky: 0, premium: 0, certified: 0, lawsuit: 0, estate: 0, bankbox: 0, mold: 0, auction: 0, red: 0 },
    collection: [],
    setCounts: collectionModel.normalizeCollection({}),
    albums: {},
    pennypedia: { entries: {}, catalog: {} },
    runTerms: [],
    packMastery: {},
    packMasteryPoints: 0,
    packMasteryUpgrades: {},
    packMasteryInvestments: {},
    runPerks: {},
    draftOffers: [],
    draftPending: true,
    contracts: [],
    contractStats: { completed: 0, tier: 1, generatedWeek: 0, generatedDay: 0 },
    achievements: {},
    stats: {},
    charms: {},
    dollars: [],
    wallet: Array.from({ length: WALLET_SIZE }, () => null),
    nextItemId: 1,
    dollarTree: {},
    gumballRolls: 0,
    gumballHistory: [],
    gumballLastResult: null,
    dollarValueBonus: 1,
    neverWorkLastGrant: { week: 0, day: 0 },
    supplyUpgrades: {},
    industryUpgrades: {},
    energyOverflow: 0,
    supplyUses: {},
    noEnergyCapToday: false,
    marketSeason: "steady",
    prestige: {},
    upgrades: { magnifier: 0, gloves: 0, grader: 0, radar: 0 },
    bestFind: 0, totalOpened: 0, lifetimeEarned: 0,
    week: 1, day: 1, energy: ENERGY_MAX,
    redPennies: 0, printers: 0, printerTune: 0,
    factories: 0, factoryLevel: 0, mines: 0, mineLevel: 0,
    pressReleasesThisWeek: 0, trumpsThisWeek: 0, irFirmsThisWeek: 0,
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
    raymondDuelGoalMultiplier: 1,
    raymondDuelLastResult: null,
    settings: { volume: 1, muteSfx: false, reduceFlash: false, reduceMotion: false, reduceParticles: false, highContrast: false, largeText: false, analyticsOptOut: false, uiScale: 2, visualFilter: "film", language: "en" },
    weekStats: { earned: 0, opened: 0, rolls: 0, keys: 0, errors: 0, smudges: 0, best: 0 },
    hype: 1,
    marketWeekStartHype: 1,
    hypeHistory: Array.from({ length: 24 }, () => 0.9 + Math.random() * 0.6),
    marketPulse: 0,
    quote: "Copper is the future, kid. Buy the dip.",
    filter: "ALL",
    openRoll: null,   // { seed, pennies, index, collected: [], phase: "crack"|"reveal"|"done" }
    current: null,    // penny being read
  };
  G.weeklyGoal = calculateWeeklyGoal(G.week, G.cash);

  SeededRNG.startRun(Date.now(), { installGlobalMathRandom: false });
  const rollRng = SeededRNG.stream("rolls");
  const marketRng = SeededRNG.stream("market");
  const pipeRng = SeededRNG.stream("pipes");
  const itemRng = SeededRNG.stream("items");

  const saveApi = new SaveAPI({
    driver: createLocalStorageDriver(),
    key: "raymond-quest-koz-v1",
  });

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
          v: 1, cash: G.cash, packs: G.packs, debt: G.debt, debtWeeks: G.debtWeeks, lost: G.lost, weeklyGoal: G.weeklyGoal,
          pipes: G.pipes, crewUnlocked: G.crewUnlocked, pennyWorkers: G.pennyWorkers, nextWorkerId: G.nextWorkerId,
          collection: G.collection.slice(0, COLLECTION_MAX),
          setCounts: G.setCounts,
          albums: G.albums,
          pennypedia: G.pennypedia,
          runTerms: G.runTerms,
          packMastery: G.packMastery,
          packMasteryPoints: G.packMasteryPoints,
          packMasteryUpgrades: G.packMasteryUpgrades,
          packMasteryInvestments: G.packMasteryInvestments,
          runPerks: G.runPerks,
          draftOffers: G.draftOffers,
          draftPending: G.draftPending,
          contracts: G.contracts,
          contractStats: G.contractStats,
          achievements: G.achievements,
          stats: G.stats,
          charms: G.charms,
          dollars: G.dollars,
          wallet: G.wallet,
          nextItemId: G.nextItemId,
          dollarTree: G.dollarTree,
          gumballRolls: G.gumballRolls,
          gumballHistory: G.gumballHistory,
          gumballLastResult: G.gumballLastResult,
          dollarValueBonus: G.dollarValueBonus,
          neverWorkLastGrant: G.neverWorkLastGrant,
          supplyUpgrades: G.supplyUpgrades,
          industryUpgrades: G.industryUpgrades,
          energyOverflow: G.energyOverflow,
          supplyUses: G.supplyUses,
          noEnergyCapToday: G.noEnergyCapToday,
          marketSeason: G.marketSeason,
          hype: G.hype,
          hypeHistory: G.hypeHistory,
          marketWeekStartHype: G.marketWeekStartHype,
          prestige: G.prestige,
          upgrades: G.upgrades, bestFind: G.bestFind, totalOpened: G.totalOpened,
          lifetimeEarned: G.lifetimeEarned,
          week: G.week, day: G.day, energy: G.energy,
          redPennies: G.redPennies, printers: G.printers, printerTune: G.printerTune,
          factories: G.factories, factoryLevel: G.factoryLevel, mines: G.mines, mineLevel: G.mineLevel,
          beddingLevel: G.beddingLevel, weekStats: G.weekStats,
          redPackDaily: G.redPackDaily, redPackLastBought: G.redPackLastBought,
          redDrinkBonusLastGranted: G.redDrinkBonusLastGranted,
          freeCoffeeLastGranted: G.freeCoffeeLastGranted,
          smudgeLastSeen: G.smudgeLastSeen,
          glizzyCredits: G.glizzyCredits,
          marketSupplyHidden: G.marketSupplyHidden,
          marketDirectionBet: G.marketDirectionBet,
          marketDayStartHype: G.marketDayStartHype,
          marketActionDiscountLast: G.marketActionDiscountLast,
          raymondDuelLastWeek: G.raymondDuelLastWeek,
          raymondDuelGoalMultiplier: G.raymondDuelGoalMultiplier,
          raymondDuelLastResult: G.raymondDuelLastResult,
          marketPulse: G.marketPulse,
          pressReleasesThisWeek: G.pressReleasesThisWeek,
          trumpsThisWeek: G.trumpsThisWeek,
          irFirmsThisWeek: G.irFirmsThisWeek,
          settings: G.settings,
        });
      } catch (_e) {}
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
    return Object.fromEntries(Object.keys(PACKS).map((key) => [key, Math.max(0, Math.floor(finiteNumber(source[key], finiteNumber(base[key], 0))))]));
  }
  function normalizeWeekStats(value) {
    const source = value && typeof value === "object" ? value : {};
    return {
      earned: Math.round(finiteNumber(source.earned, 0)),
      opened: Math.max(0, Math.floor(finiteNumber(source.opened, 0))),
      rolls: Math.max(0, Math.floor(finiteNumber(source.rolls, 0))),
      keys: Math.max(0, Math.floor(finiteNumber(source.keys, 0))),
      errors: Math.max(0, Math.floor(finiteNumber(source.errors, 0))),
      smudges: Math.max(0, Math.floor(finiteNumber(source.smudges, 0))),
      best: Math.max(0, Math.round(finiteNumber(source.best, 0))),
    };
  }
  function normalizeGumballHistory(value) {
    if (!Array.isArray(value)) return [];
    return value.map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const outcome = ["item", "bundle", "dollar", "nothing"].includes(entry.outcome) ? entry.outcome : "nothing";
      return {
        outcome,
        label: String(entry.label || "Nothing"),
        week: Math.max(1, Math.floor(Number(entry.week) || 1)),
        day: Math.max(1, Math.min(DAYS_PER_WEEK, Math.floor(Number(entry.day) || 1))),
      };
    }).filter(Boolean).slice(0, 10);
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
      generatedWeek: Math.max(0, Math.floor(finiteNumber(source.generatedWeek, 0))),
      generatedDay: Math.max(0, Math.floor(finiteNumber(source.generatedDay, 0))),
    };
  }
  function normalizeSavedPenny(value, index) {
    if (!value || typeof value !== "object") return null;
    const grade = GRADES.find((entry) => entry.name === (value.grade && value.grade.name)) || GRADES[2];
    const marks = normalizePennyMarks(value.marks, value.error);
    const error = marks[0] || ERROR_NONE;
    const authenticator = AUTHS.find((entry) => entry.name === (value.authenticator && value.authenticator.name)) || AUTHS[3];
    const pennyValue = Math.round(finiteNumber(value.collectedValue ?? value.value, 1));
    return Object.assign({}, value, {
      id: String(value.id || `saved-${index}-${Date.now()}`),
      year: value.year == null ? "UNKNOWN" : value.year,
      baseYear: Math.floor(finiteNumber(value.baseYear, finiteNumber(value.year, 0))),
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
      sourcePack: PACKS[value.sourcePack] ? value.sourcePack : "standard",
      isKey: value.isKey === true,
      isCopper: value.isCopper === true,
      isRed: value.isRed === true,
      fixedValue: value.fixedValue === true,
      markBaseValue: value.markBaseValue == null ? undefined : Math.max(1, Math.round(finiteNumber(value.markBaseValue, pennyValue))),
    });
  }

  function loadSave() {
    try {
      const data = saveApi.load();
      if (!data) return false;
      G.cash = finiteNumber(data.cash, STARTING_CASH);
      G.packs = normalizePackInventory(data.packs);
      if (data.rolls) G.packs.standard += Math.max(0, Math.floor(finiteNumber(data.rolls, 0)));
      if (data.premiumRolls) G.packs.premium += Math.max(0, Math.floor(finiteNumber(data.premiumRolls, 0)));
      G.debt = Math.max(0, finiteNumber(data.debt, 0));
      G.debtWeeks = Math.max(0, Math.floor(finiteNumber(data.debtWeeks, G.debt > 0 ? 1 : 0)));
      G.lost = !!data.lost;
      G.pipes = Math.max(0, Number(data.pipes) || 0);
      G.crewUnlocked = !!data.crewUnlocked;
      G.pennyWorkers = normalizePennyWorkers(data.pennyWorkers);
      G.nextWorkerId = Math.max(1, Number(data.nextWorkerId) || 1, nextWorkerIdFrom(G.pennyWorkers));
      G.collection = Array.isArray(data.collection) ? data.collection.map(normalizeSavedPenny).filter(Boolean).slice(0, COLLECTION_MAX) : [];
      G.setCounts = collectionModel.normalizeCollection(data.setCounts || {});
      G.albums = normalizeAlbums(data.albums);
      G.pennypedia = normalizePennypedia(data.pennypedia);
      G.runTerms = normalizeRunTerms(data.runTerms);
      G.packMastery = normalizePackMastery(data.packMastery);
      G.packMasteryUpgrades = normalizePackMasteryUpgrades(data.packMasteryUpgrades);
      G.packMasteryInvestments = normalizePackMasteryInvestments(data.packMasteryInvestments);
      G.packMasteryPoints = data.packMasteryPoints == null
        ? Object.values(G.packMastery).reduce((sum, opened) => sum + opened, 0)
        : Math.max(0, Math.floor(Number(data.packMasteryPoints) || 0));
      G.runPerks = normalizeRunPerks(data.runPerks);
      G.draftOffers = normalizeDraftOffers(data.draftOffers);
      G.draftPending = data.draftPending == null ? true : !!data.draftPending;
      G.contracts = normalizeContracts(data.contracts);
      G.contractStats = normalizeContractStats(data.contractStats);
      G.achievements = normalizeAchievements(data.achievements);
      G.stats = normalizeStats(data.stats);
      G.charms = normalizeCharms(data.charms);
      G.dollars = normalizeDollars(data.dollars);
      G.wallet = normalizeWallet(data.wallet, G.dollars);
      const itemSuffix = G.dollars.reduce((max, dollar) => {
        const match = /(?:^|-)\s*(\d+)$/.exec(dollar.id);
        return Math.max(max, match ? Number(match[1]) + 1 : 1);
      }, 1);
      G.nextItemId = Math.max(itemSuffix, Math.floor(Number(data.nextItemId) || 1));
      G.dollarTree = normalizeDollarTree(data.dollarTree);
      G.gumballRolls = Math.max(0, Math.floor(Number(data.gumballRolls) || 0));
      G.gumballHistory = normalizeGumballHistory(data.gumballHistory);
      G.gumballLastResult = data.gumballLastResult && typeof data.gumballLastResult === "object"
        ? normalizeGumballHistory([data.gumballLastResult])[0] || null
        : G.gumballHistory[0] || null;
      G.dollarValueBonus = Number(data.dollarValueBonus) === 1.5 ? 1.5 : 1;
      G.neverWorkLastGrant = Object.assign({ week: 0, day: 0 }, data.neverWorkLastGrant || {});
      G.supplyUpgrades = normalizeSupplyUpgrades(data.supplyUpgrades);
      G.industryUpgrades = normalizeIndustryUpgrades(data.industryUpgrades);
      G.energyOverflow = Math.max(0, Math.floor(Number(data.energyOverflow) || 0));
      G.supplyUses = normalizeSupplyUses(data.supplyUses);
      G.noEnergyCapToday = !!data.noEnergyCapToday;
      G.marketSeason = MARKET_SEASONS[data.marketSeason] ? data.marketSeason : "steady";
      G.hype = Math.max(0.75, Number(data.hype) || 1);
      G.hypeHistory = Array.isArray(data.hypeHistory) && data.hypeHistory.length
        ? data.hypeHistory.slice(-24).map((value) => Math.max(0.75, Number(value) || 1))
        : Array.from({ length: 24 }, () => G.hype);
      while (G.hypeHistory.length < 24) G.hypeHistory.unshift(G.hypeHistory[0] || G.hype);
      G.marketWeekStartHype = Math.max(0.75, Number(data.marketWeekStartHype) || ((Number(data.week) || 1) === 1 ? 1 : G.hype));
      G.prestige = normalizePrestige(data.prestige);
      G.upgrades = Object.assign({ magnifier: 0, gloves: 0, grader: 0, radar: 0 }, data.upgrades);
      G.bestFind = Math.max(0, Math.round(finiteNumber(data.bestFind, 0)));
      G.totalOpened = Math.max(0, Math.floor(finiteNumber(data.totalOpened, 0)));
      G.lifetimeEarned = Math.round(finiteNumber(data.lifetimeEarned, 0));
      G.week = Math.max(1, Math.floor(finiteNumber(data.week, 1)));
      G.weeklyGoal = Math.max(1, Math.round(Number(data.weeklyGoal) || calculateWeeklyGoal(G.week, G.cash)));
      // Pre-crew saves have no flag. G.week is the week about to be played, so a
      // save that banked the unlock week sits at unlockWeek + 1 or later.
      if (!("crewUnlocked" in data) && G.week > crewUnlockWeek()) {
        G.crewUnlocked = true;
        if (G.pipes <= 0) G.pipes = CREW_UNLOCK_PIPE_GRANT;
      }
      G.day = Math.max(1, Math.min(DAYS_PER_WEEK, Math.floor(finiteNumber(data.day, 1))));
      G.redPennies = Math.max(0, Math.floor(finiteNumber(data.redPennies, 0)));
      // Old saves stored one capped "printer level" that drove both count and
      // output. Carrying it over as the count keeps their pennies/day identical.
      G.printers = Math.max(0, Math.floor(Number(data.printers) || 0));
      G.printerTune = Math.max(0, Math.floor(Number(data.printerTune) || 0));
      G.factories = Math.max(0, Math.floor(Number(data.factories) || 0));
      G.factoryLevel = Math.max(0, Math.floor(Number(data.factoryLevel) || 0));
      G.mines = Math.max(0, Math.floor(Number(data.mines) || 0));
      G.mineLevel = Math.max(0, Math.floor(Number(data.mineLevel) || 0));
      G.beddingLevel = Math.min(2, Math.max(0, Number(data.beddingLevel) || 0));
      G.redPackDaily = !!data.redPackDaily;
      G.redPackLastBought = Object.assign({ week: 0, day: 0 }, data.redPackLastBought || {});
      G.redDrinkBonusLastGranted = Object.assign({ week: 0, day: 0 }, data.redDrinkBonusLastGranted || {});
      G.freeCoffeeLastGranted = Object.assign({ week: 0, day: 0 }, data.freeCoffeeLastGranted || {});
      G.smudgeLastSeen = Object.assign({ week: 0, day: 0 }, data.smudgeLastSeen || {});
      G.glizzyCredits = Math.max(0, Math.floor(Number(data.glizzyCredits) || 0));
      G.marketSupplyHidden = !!data.marketSupplyHidden;
      G.marketDirectionBet = data.marketDirectionBet && typeof data.marketDirectionBet === "object" ? data.marketDirectionBet : null;
      G.marketDayStartHype = data.marketDayStartHype == null ? G.hype : Math.max(0.75, Number(data.marketDayStartHype) || G.hype);
      G.marketActionDiscountLast = Object.assign({ week: 0, day: 0 }, data.marketActionDiscountLast || {});
      G.raymondDuelLastWeek = Math.max(0, Math.floor(Number(data.raymondDuelLastWeek) || 0));
      G.raymondDuelGoalMultiplier = Math.max(1, Number(data.raymondDuelGoalMultiplier) || 1);
      G.raymondDuelLastResult = data.raymondDuelLastResult && typeof data.raymondDuelLastResult === "object" ? data.raymondDuelLastResult : null;
      G.marketPulse = Math.max(0, Number(data.marketPulse) || 0);
      G.pressReleasesThisWeek = Math.max(0, Math.floor(Number(data.pressReleasesThisWeek) || 0));
      G.trumpsThisWeek = Math.max(0, Math.floor(Number(data.trumpsThisWeek) || 0));
      G.irFirmsThisWeek = Math.max(0, Math.floor(Number(data.irFirmsThisWeek) || 0));
      G.energy = normalizeEnergy(data.energy ?? currentEnergyMax());
      G.settings = Object.assign({ volume: 1, muteSfx: false, reduceFlash: false, reduceMotion: false, reduceParticles: false, highContrast: false, largeText: false, analyticsOptOut: false, uiScale: 2, visualFilter: "film", language: "en" }, data.settings);
      G.weekStats = normalizeWeekStats(data.weekStats);
      return true;
    } catch (_e) { return false; }
  }

  // -------------------------------------------------------------------------
  // Audio: engine sound registry holds the synth patches, WebAudio plays them
  // -------------------------------------------------------------------------
  const sounds = createSoundRegistry();
  sounds.register("pop",     { path: "synth:pop",     volume: 0.22, meta: { seq: [[820, 0.12, "square", 0]] } });
  sounds.register("stamp",   { path: "synth:stamp",   volume: 0.30, meta: { seq: [[180, 0.18, "sawtooth", 0]] } });
  sounds.register("thud",    { path: "synth:thud",    volume: 0.35, meta: { seq: [[90, 0.35, "triangle", 0]] } });
  sounds.register("buy",     { path: "synth:buy",     volume: 0.20, meta: { seq: [[300, 0.12, "sine", 0]] } });
  sounds.register("cash",    { path: "synth:cash",    volume: 0.18, meta: { seq: [[1200, 0.18, "triangle", 0]] } });
  sounds.register("tick",    { path: "synth:tick",    volume: 0.05, meta: { seq: [[1400, 0.03, "square", 0]] } });
  sounds.register("crack",   { path: "synth:crack",   volume: 0.30, meta: { seq: [[240, 0.08, "square", 0], [130, 0.16, "sawtooth", 60]] } });
  sounds.register("win",     { path: "synth:win",     volume: 0.25, meta: { seq: [[440, 0.2, "square", 0], [660, 0.2, "square", 90], [880, 0.35, "square", 180]] } });
  sounds.register("jackpot", { path: "synth:jackpot", volume: 0.26, meta: { seq: [[523, 0.15, "square", 0], [659, 0.15, "square", 80], [784, 0.15, "square", 160], [1047, 0.4, "square", 240]] } });

  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }
  function play(id) {
    if (G.settings.muteSfx) return;
    if ((G.settings.volume ?? 1) <= 0) return;
    const def = sounds.get(id);
    if (!def) return;
    try {
      const ctx = ensureAudio();
      for (const [freq, dur, wave, delayMs] of def.meta.seq) {
        setTimeout(() => {
          try {
            const osc = ctx.createOscillator(), gain = ctx.createGain();
            osc.type = wave; osc.frequency.value = freq;
            gain.gain.setValueAtTime(def.volume * (G.settings.volume ?? 1), ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
            osc.connect(gain); gain.connect(ctx.destination);
            osc.start(); osc.stop(ctx.currentTime + dur);
          } catch (_e) {}
        }, delayMs);
      }
    } catch (_e) {}
  }

  // -------------------------------------------------------------------------
  // Analytics — provider-agnostic, privacy-first, non-blocking.
  //
  // track(name, props) is called from a handful of funnel points (first crack,
  // first big find, day/week end, run reset, session start). Events are only
  // ever sent if window.PQ_ANALYTICS_URL is set AND the player hasn't opted out
  // (G.settings.analyticsOptOut). Until an endpoint is configured this is a
  // no-op beyond a tiny in-memory ring buffer, so nothing leaves the device and
  // there is no third-party dependency. Point PQ_ANALYTICS_URL at Cloudflare Web
  // Analytics, Plausible, or our own Worker later — call sites don't change.
  // No cookies, no PII: we send an anonymous per-install id and event props only.
  // -------------------------------------------------------------------------
  const analytics = (() => {
    const recent = [];
    let anonId = null;
    function installId() {
      if (anonId) return anonId;
      try {
        anonId = localStorage.getItem("pq-anon-id");
        if (!anonId) {
          anonId = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2));
          localStorage.setItem("pq-anon-id", anonId);
        }
      } catch (_e) { anonId = "anon"; }
      return anonId;
    }
    function track(name, props) {
      const evt = { name, props: props || {}, t: Date.now() };
      recent.push(evt);
      if (recent.length > 50) recent.shift();
      try {
        const url = window.PQ_ANALYTICS_URL;
        if (!url) return;                                   // no endpoint → local no-op
        if (G && G.settings && G.settings.analyticsOptOut) return; // respect opt-out
        const body = JSON.stringify({ id: installId(), name: evt.name, props: evt.props, t: evt.t });
        // Prefer sendBeacon (survives page unload); fall back to keepalive fetch.
        if (navigator.sendBeacon) navigator.sendBeacon(url, body);
        else fetch(url, { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
      } catch (_e) { /* analytics must never break the game */ }
    }
    return { track, recent };
  })();
  function track(name, props) { analytics.track(name, props); }

  // -------------------------------------------------------------------------
  // FX canvas: engine particle pool rendered as chunky pixels
  // -------------------------------------------------------------------------
  const fxCanvas = document.getElementById("fx");
  const fxCtx = fxCanvas.getContext("2d");
  const fx = new ParticleSystemCore({ poolSize: 512 });
  function sizeFx() { fxCanvas.width = innerWidth; fxCanvas.height = innerHeight; }
  sizeFx();
  addEventListener("resize", sizeFx);

  function burstAt(x, y, opts) {
    if (G.settings.reduceParticles) return;
    const o = opts || {};
    fx.spawnBurst(x, y, {
      count: o.count || 20,
      speed: o.speed || 140,
      life: o.life || 700,
      size: o.size || 5,
      color: o.color || "#00ff9d",
      gravity: o.gravity != null ? o.gravity : 260,
      drag: 0.97,
    });
  }
  function burstAtEl(el, opts) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    burstAt(r.left + r.width / 2, r.top + r.height / 2, opts);
  }
  let lastPointer = { x: innerWidth / 2, y: innerHeight / 2 };
  document.addEventListener("pointerdown", (e) => { lastPointer = { x: e.clientX, y: e.clientY }; });
  function moneyBurst() {
    burstAt(lastPointer.x, lastPointer.y, { count: 18, color: "#00ff9d", speed: 160, size: 5 });
    burstAt(lastPointer.x, lastPointer.y, { count: 8, color: "#ffd700", speed: 110, size: 4 });
  }

  function copperExplosion(el) {
    const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    burstAt(cx, cy, { count: 26, color: "#e8a75d", speed: 180 });
    burstAt(cx, cy, { count: 14, color: "#ff6b35", speed: 120, size: 7 });
    burstAt(cx, cy, { count: 10, color: "#00ff9d", speed: 220, size: 4 });
  }

  let fxHadParticles = false;
  function drawFx() {
    if (!fx.activeCount()) {
      // Only pay for a full-canvas clear on the frame that empties it; once the
      // canvas is blank, skip the clear entirely so idle frames do no work.
      if (fxHadParticles) { fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height); fxHadParticles = false; }
      return;
    }
    fxHadParticles = true;
    fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    // forEachActive iterates only live particles and allocates nothing, so the
    // render loop stays GC-free at 60fps even after a big burst grows the pool.
    fx.forEachActive((p) => {
      fxCtx.globalAlpha = p.alpha;
      fxCtx.fillStyle = p.color;
      const s = Math.max(2, Math.round(p.size));
      fxCtx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
    });
    fxCtx.globalAlpha = 1;
  }

  // -------------------------------------------------------------------------
  // Pixel icon library: hand-mapped sprites replacing emoji in chrome UI.
  // Draw with <canvas data-icon="key"> + paintIcons(root).
  // -------------------------------------------------------------------------
  const ICONS = {
    raymond: {
      pal: { O: "#1a0f08", F: "#8d5a2b", D: "#5a3a1a", M: "#c9a86a", E: "#1a0f08", N: "#1a0f08", W: "#f4e4bc" },
      rows: [
        "..OO........OO..",
        ".ODDO......ODDO.",
        ".ODFOOOOOOOOFDO.",
        ".OFFFFFFFFFFFFO.",
        "OFFFFFFFFFFFFFFO",
        "OFWEFFFFFFFFEWFO",
        "OFEEFFFFFFFFEEFO",
        "OFFFFFMMMMFFFFFO",
        "OFFFFMMMMMMFFFFO",
        "OFFFFMNNNNMFFFFO",
        "OFFFFMMMMMMFFFFO",
        "OFFFFFMMMMFFFFFO",
        ".OFFFFFFFFFFFFO.",
        ".OFFFFFFFFFFFFO.",
        "..OOFFFFFFFFOO..",
        "....OOOOOOOO....",
      ],
    },
    magnifier: {
      pal: { O: "#1a0f08", G: "#a8d8ff", H: "#e8f4ff", B: "#8d5a2b" },
      rows: [
        "..OOOO......",
        ".OGGGGO.....",
        "OGHGGGGO....",
        "OGGGGGGO....",
        "OGGGGGGO....",
        ".OGGGGO.....",
        "..OOOOB.....",
        ".....OBB....",
        "......OBB...",
        ".......OBB..",
        "........OBO.",
        ".........O..",
      ],
    },
    gloves: {
      pal: { O: "#1a0f08", B: "#a8d8ff", H: "#e8f4ff", C: "#5a8ab8" },
      rows: [
        "..OO....OO..",
        ".OBBO..OBBO.",
        ".OBHBO.OBHBO",
        "OBBBBO.OBBBO",
        "OBBBBOOOBBBO",
        "OBBBBBOBBBBO",
        ".OBBBBOBBBBO",
        ".OBBBBOBBBO.",
        "..OBBBOBBO..",
        "..OCCCOCCO..",
        "..OCCCOCCO..",
        "...OOO.OO...",
      ],
    },
    receipt: {
      pal: { O: "#1a0f08", W: "#f4e4bc", L: "#8d5a2b", R: "#cc3322" },
      rows: [
        ".OOOOOOOO...",
        ".OWWWWWWO...",
        ".OWLLLWWO...",
        ".OWWWWWWO...",
        ".OWLLLLWO...",
        ".OWWWWWWO...",
        ".OWLLWWWO...",
        ".OWWWWWWO...",
        ".OWLLLWRO...",
        ".OWWWWRRO...",
        ".OWOWOWOO...",
        "............",
      ],
    },
    radar: {
      pal: { O: "#1a0f08", D: "#2a1a0f", G: "#00ff9d", H: "#bfffe4" },
      rows: [
        ".......G....",
        "......G.....",
        ".OOOOG......",
        "ODDDOO......",
        "ODDDDHO.....",
        "ODDDDDO.....",
        ".ODDDO......",
        "..ODO.......",
        "..ODO.......",
        ".ODDDO......",
        "OODDDOO.....",
        "OOOOOOO.....",
      ],
    },
    redpenny: {
      pal: { O: "#4a0808", R: "#cc3322", H: "#ff6b6b", W: "#ffc0c0" },
      rows: [
        "...OOOO...",
        ".OORRRROO.",
        ".ORRRRRRO.",
        "ORRWRRRRRO",
        "ORWRRRRRRO",
        "ORRRRRRHRO",
        "ORRRRRHHRO",
        ".ORRRRRRO.",
        ".OORRRROO.",
        "...OOOO...",
      ],
    },
    monkey: {
      pal: { O: "#1a0f08", B: "#6b3f20", M: "#9b6a38", F: "#d8a66a", E: "#050302", R: "#cc3322" },
      rows: [
        "...OO....OO...",
        "..OBBO..OBBO..",
        ".OBMMOOOOBMO.",
        "OBMMFFFFFFMMO",
        "OBMFEFFFEFMMO",
        "OBMMFFFFFMMMO",
        ".OBMMMRMMMMO.",
        "..OBMMMMMMO..",
        "...OMMMMMO...",
        "..OBMMMMBO..",
        ".OBBMMMMBBO.",
        "OBBOMMMMO BBO".replace(/\s/g, "."),
        "...OM..MO....",
        "..OB....BO...",
      ],
    },
  };
  function pixelIcon(key, sizeRem, extra) {
    const def = ICONS[key];
    const cols = def.rows[0].length, rowsN = def.rows.length;
    return `<canvas data-icon="${key}" width="${cols}" height="${rowsN}" aria-hidden="true" style="width:${sizeRem}rem;height:${(sizeRem * rowsN / cols).toFixed(3)}rem;image-rendering:pixelated;${extra || ""}"></canvas>`;
  }
  function paintIcons(root) {
    root.querySelectorAll("canvas[data-icon]").forEach((cv) => {
      const def = ICONS[cv.dataset.icon];
      if (!def || cv.dataset.painted) return;
      cv.dataset.painted = "1";
      const c = cv.getContext("2d");
      def.rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const col = def.pal[row[x]];
          if (col) { c.fillStyle = col; c.fillRect(x, y, 1, 1); }
        }
      });
    });
  }
  // Sprite-sheet icons replacing the chrome emoji. One 16px frame per key, cut
  // out of assets/images/ui-icons.png by a CSS background-position (see
  // assets/images/ui-icons.css, generated by tools/build-icon-atlas.js).
  // Sized in `em`, so it inherits whatever font-size it lands in.
  // Frame keys live in data/iconSprites.js.
  function icon(key, cls) {
    return `<span class="spr spr-${key}${cls ? ` ${cls}` : ""}" role="img" aria-label="${key}"></span>`;
  }

  function packMiniIcon(key, extra) {
    return `<canvas data-pack-icon="${key}" width="26" height="18" aria-hidden="true" style="width:2.5rem;height:1.73rem;image-rendering:pixelated;${extra || ""}"></canvas>`;
  }
  function paintPackIcons(root) {
    root.querySelectorAll("canvas[data-pack-icon]").forEach((cv) => {
      if (cv.dataset.painted) return;
      cv.dataset.painted = "1";
      const P = PACK_SPRITES[cv.dataset.packIcon] || PACK_SPRITES.standard;
      const c = cv.getContext("2d");
      c.imageSmoothingEnabled = false;
      c.fillStyle = P.ink; c.fillRect(2, 4, 22, 11);
      c.fillStyle = P.paper; c.fillRect(3, 5, 20, 9);
      c.fillStyle = P.shade; c.fillRect(3, 12, 20, 2);
      c.fillStyle = P.hi; c.fillRect(4, 5, 18, 1);
      c.fillStyle = P.band; c.fillRect(11, 5, 4, 9);
      c.fillStyle = P.coin; c.fillRect(5, 7, 3, 3); c.fillRect(18, 8, 3, 3);
      c.fillStyle = P.spark; c.fillRect(22, 3, 2, 2);
    });
  }

  // -------------------------------------------------------------------------
  // 2D sprite: procedurally drawn penny-roll-cracking sprite sheet
  // -------------------------------------------------------------------------
  const SPR = { fw: 64, fh: 44, frames: 12 };
  // Per-pack sprite palettes + wrapper decoration. Every pack gets its own
  // procedurally drawn sheet with the same 12-frame timeline:
  // 0-3 idle wobble, 4-6 crack, 7-11 halves fly apart + coins spill.
  const PACK_SPRITES = {
    standard:  { paper: "#f4e4bc", shade: "#c9a86a", hi: "#fffbe8", band: "#b87333", ink: "#1a0f08", coin: "#e8a75d", coinD: "#8d4a1f", coinHi: "#ffd9a0", spark: "#fff2a8", deco: "none" },
    lucky:     { paper: "#c9a86a", shade: "#8d5a2b", hi: "#e8c07a", band: "#1a0f08", ink: "#1a0f08", coin: "#e8a75d", coinD: "#8d4a1f", coinHi: "#ffd9a0", spark: "#ffd700", deco: "star" },
    premium:   { paper: "#4b0082", shade: "#2e004f", hi: "#c77dff", band: "#ffd700", ink: "#12001f", coin: "#e8a75d", coinD: "#8d4a1f", coinHi: "#fff2a8", spark: "#c77dff", deco: "gem" },
    certified: { paper: "#005f46", shade: "#003d2c", hi: "#00ff9d", band: "#f4e4bc", ink: "#001a12", coin: "#e8a75d", coinD: "#8d4a1f", coinHi: "#bfffe4", spark: "#00ff9d", deco: "slab" },
    lawsuit:   { paper: "#561515", shade: "#280808", hi: "#ffcf4a", band: "#f4e4bc", ink: "#190303", coin: "#b87333", coinD: "#5a2414", coinHi: "#ffe6a3", spark: "#ffcf4a", deco: "slab" },
    estate:    { paper: "#3d2f1f", shade: "#21170d", hi: "#d6b26a", band: "#8d5a2b", ink: "#050302", coin: "#d59b54", coinD: "#75491f", coinHi: "#ffe0a3", spark: "#d6b26a", deco: "star" },
    bankbox:   { paper: "#1f4c5c", shade: "#12303a", hi: "#8bd3e6", band: "#f4e4bc", ink: "#041217", coin: "#e8a75d", coinD: "#8d4a1f", coinHi: "#dff8ff", spark: "#8bd3e6", deco: "slab" },
    mold:      { paper: "#273f21", shade: "#172713", hi: "#9bc46b", band: "#2a1a0f", ink: "#050805", coin: "#b87945", coinD: "#5a3a1a", coinHi: "#d7e99a", spark: "#9bc46b", deco: "foil" },
    auction:   { paper: "#512c63", shade: "#2b1738", hi: "#ffd166", band: "#00ff9d", ink: "#13051b", coin: "#e8a75d", coinD: "#8d4a1f", coinHi: "#fff2a8", spark: "#ffd166", deco: "gem" },
    red:       { paper: "#7a1010", shade: "#4a0808", hi: "#ff6b6b", band: "#1a0f08", ink: "#1a0505", coin: "#ff6b6b", coinD: "#7a1010", coinHi: "#ffc0c0", spark: "#ff6b6b", deco: "foil" },
  };

  function buildRollSheet(packKey) {
    const P = PACK_SPRITES[packKey] || PACK_SPRITES.standard;
    const sheet = document.createElement("canvas");
    sheet.width = SPR.fw * SPR.frames; sheet.height = SPR.fh;
    const c = sheet.getContext("2d");
    const px = (f, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(f * SPR.fw + Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

    function drawDeco(f, x, y, w, flip) {
      const cx = x + Math.floor(w / 2);
      if (P.deco === "star") {
        // gold star stamp: plus + corners
        px(f, cx - 1, y + 3, 3, 1, P.spark); px(f, cx, y + 2, 1, 3, P.spark);
        px(f, cx - 2, y + 6, 5, 1, P.spark); px(f, cx, y + 5, 1, 3, P.spark);
      } else if (P.deco === "gem") {
        // diamond gem on the wrapper
        px(f, cx, y + 3, 1, 1, "#ffffff"); px(f, cx - 1, y + 4, 3, 1, P.hi);
        px(f, cx - 2, y + 5, 5, 1, P.band); px(f, cx - 1, y + 6, 3, 1, P.hi);
        px(f, cx, y + 7, 1, 1, "#ffffff");
      } else if (P.deco === "slab") {
        // certified slab window with a coin inside
        px(f, x + 3, y + 2, w - 6, 9, "#ffffff");
        px(f, x + 4, y + 3, w - 8, 7, "#e8f8f0");
        px(f, cx - 2, y + 4, 4, 4, P.coin);
        px(f, cx - 1, y + 5, 2, 2, P.coinHi);
      } else if (P.deco === "foil") {
        // shiny foil streaks
        px(f, x + (flip ? 3 : w - 7), y + 1, 1, 12, P.hi);
        px(f, x + (flip ? 6 : w - 10), y + 2, 1, 10, "#ffb3b3");
      }
    }

    function drawHalf(f, x, y, w, flip) {
      // one wrapper half: tube with crimped end + band stripe
      px(f, x, y, w, 14, P.paper);
      px(f, x, y + 10, w, 4, P.shade);
      px(f, x, y - 1, w, 2, P.hi);
      px(f, x + (flip ? w - 3 : 0), y - 2, 3, 18, P.shade);      // crimp
      px(f, x + (flip ? w - 5 : 2), y - 1, 2, 16, P.ink);        // crimp line
      px(f, x + (flip ? 4 : w - 9), y + 2, 5, 10, P.band);       // band
      drawDeco(f, x, y, w, flip);
      px(f, x, y - 2, w, 1, P.ink); px(f, x, y + 14, w, 1, P.ink); // outline
      px(f, x - 1, y - 2, 1, 17, P.ink); px(f, x + w, y - 2, 1, 17, P.ink);
    }
    function drawPenny(f, x, y, r) {
      px(f, x - r, y - r + 1, r * 2, r * 2 - 2, P.coinD);
      px(f, x - r + 1, y - r, r * 2 - 2, r * 2, P.coinD);
      px(f, x - r + 1, y - r + 1, r * 2 - 2, r * 2 - 2, P.coin);
      px(f, x - r + 2, y - r + 2, 2, 2, P.coinHi);
    }

    const cy = 18;
    for (let f = 0; f < SPR.frames; f++) {
      // ground shadow
      px(f, 10, cy + 16, 44, 3, "rgba(0,0,0,0.35)");
      if (f <= 3) {
        // idle wobble (lucky bounces harder; certified sits rigid)
        const wob = P.deco === "star" ? [0, -2, 0, 2] : P.deco === "slab" ? [0, 0, -1, 0] : [0, -1, 0, 1];
        const dy = wob[f];
        drawHalf(f, 9, cy + dy, 23, false);
        drawHalf(f, 32, cy + dy, 23, true);
        px(f, 31, cy - 2 + dy, 2, 17, P.paper); // seam still closed
        if (P.deco === "star" && f % 2 === 1) { px(f, 6, cy - 6, 2, 2, P.spark); px(f, 56, cy - 4, 2, 2, P.spark); }
        if (P.deco === "gem" && f % 2 === 0) px(f, 31, cy - 6, 2, 2, "#ffffff");
        if (P.deco === "foil") px(f, f * 4 + 12, cy - 5, 2, 2, P.spark);
      } else if (f <= 6) {
        // crack grows down the middle
        const k = f - 3; // 1..3
        const shake = (f % 2 === 0) ? 1 : -1;
        drawHalf(f, 9 + shake, cy, 23, false);
        drawHalf(f, 32 + shake, cy, 23, true);
        for (let yy = 0; yy < 16; yy++) {
          const zig = (yy % 4 < 2 ? 0 : 1);
          px(f, 31 + zig + shake, cy - 2 + yy, k, 1, P.ink);
        }
        if (k >= 2) px(f, 30 + shake, cy + 4, 4, 2, P.spark);
      } else {
        // halves fly apart, coins spill
        const k = f - 7; // 0..4
        const gap = 4 + k * 5;
        drawHalf(f, 9 - gap, cy - k, 22, false);
        drawHalf(f, 33 + gap, cy - k, 22, true);
        drawPenny(f, 32, cy + 4 + k * 3, 4);
        drawPenny(f, 26 - k * 2, cy + 6 + k * 2, 3);
        drawPenny(f, 38 + k * 2, cy + 7 + k * 2, 3);
        if (k >= 1) drawPenny(f, 32 - k * 3, cy + 2 + k * 4, 2);
        if (k >= 2) drawPenny(f, 34 + k * 3, cy + k * 4, 2);
        // sparks
        px(f, 20 - k * 2, cy - 4 - k, 2, 2, P.spark);
        px(f, 44 + k * 2, cy - 6 - k, 2, 2, P.spark);
        px(f, 32, cy - 8 - k * 2, 2, 2, P.spark);
      }
    }
    return sheet;
  }
  const rollSheets = {};
  function getRollSheet(packKey) {
    const key = PACK_SPRITES[packKey] ? packKey : "standard";
    if (!rollSheets[key]) rollSheets[key] = buildRollSheet(key);
    return rollSheets[key];
  }

  const BOOT_LOADING_LINES = [
    "RICH THANKS TO RAYMOND",
    "HE KNOWS EVERYTHING",
    "REDSHIT SINKING SHIP OF LIES",
    "FOLEY IS A GOD",
    "BULL STUFF MARKETING LLC SAYS COPPER IS THE BEST BUY",
    "RAYMOND CHECKS THE WRAPPER TWICE",
    "COPPER FUTURES ARE NOT READY FOR THIS",
    "PENNY TRUTH LOADING",
    "THE TABLE KNOWS",
  ];

  // Sprite players ticked from the master rAF loop
  const spritePlayers = new Set();
  function playSprite(canvas, opts) {
    const o = Object.assign({ from: 0, to: SPR.frames - 1, fps: 12, loop: false, onFrame: null, onDone: null, sheet: null }, opts);
    const sheet = o.sheet || getRollSheet("standard");
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    const player = {
      frame: o.from, acc: 0, done: false,
      stop() { spritePlayers.delete(player); },
      tick(dt) {
        this.acc += dt;
        const frameMs = 1000 / o.fps;
        while (this.acc >= frameMs && !this.done) {
          this.acc -= frameMs;
          this.frame++;
          if (this.frame > o.to) {
            if (o.loop) this.frame = o.from;
            else { this.frame = o.to; this.done = true; }
          }
          if (o.onFrame) o.onFrame(this.frame);
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(sheet, this.frame * SPR.fw, 0, SPR.fw, SPR.fh, 0, 0, canvas.width, canvas.height);
        if (this.done) { this.stop(); if (o.onDone) { const cb = o.onDone; o.onDone = null; cb(); } }
      },
    };
    spritePlayers.add(player);
    return player;
  }

  // -------------------------------------------------------------------------
  // Juice helpers (from demo.html)
  // -------------------------------------------------------------------------
  const scene = document.getElementById("scene");
  function shake() { if (G.settings.reduceFlash) return; scene.classList.remove("shake"); void scene.offsetWidth; scene.classList.add("shake"); }
  function flash() { if (G.settings.reduceFlash) return; document.body.classList.remove("flash"); void document.body.offsetWidth; document.body.classList.add("flash"); setTimeout(() => document.body.classList.remove("flash"), 200); }
  function applySettings() {
    if (!MENU_TRANSLATIONS[G.settings.language]) G.settings.language = "en";
    document.body.classList.toggle("reduce-motion", !!G.settings.reduceMotion);
    document.body.classList.toggle("high-contrast", !!G.settings.highContrast);
    document.body.classList.toggle("large-text", !!G.settings.largeText);
    document.documentElement.style.setProperty("--ui-scale", String(G.settings.uiScale ?? 2));
    document.documentElement.lang = G.settings.language;
    document.body.dataset.filter = G.settings.visualFilter || "film";
  }

  const FINE_POINTER = matchMedia("(pointer:fine)").matches;
  function attachTilt(card, maxY = 22, maxX = 18) {
    if (!FINE_POINTER) return;
    card.addEventListener("mousemove", (e) => {
      const r = card.getBoundingClientRect();
      const pxr = (e.clientX - r.left) / r.width, pyr = (e.clientY - r.top) / r.height;
      card.style.setProperty("--mx", `${pxr * 100}%`);
      card.style.setProperty("--my", `${pyr * 100}%`);
      card.style.setProperty("--ry", `${(pxr - 0.5) * maxY}deg`);
      card.style.setProperty("--rx", `${-(pyr - 0.5) * maxX}deg`);
    });
    card.addEventListener("mouseleave", () => {
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
    });
  }

  // Toasts default to textContent so arbitrary strings can never inject markup.
  // Pass { html: true } to embed an icon() sprite; interpolate any dynamic value
  // through escapeHtml() when you do.
  function toast(msg, opts) {
    const box = document.getElementById("toasts");
    const el = document.createElement("div");
    el.className = "toast";
    if (opts && opts.html) el.innerHTML = msg; else el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  const fmt$ = (cents) => {
    const value = Number(cents);
    const safe = Number.isFinite(value) ? value : 0;
    return `${safe < 0 ? "-" : ""}$${(Math.abs(safe) / 100).toFixed(2)}`;
  };
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }
  function normalizePrestige(value) {
    const source = value && typeof value === "object" ? value : {};
    return Object.fromEntries(Object.keys(PRESTIGE_PERKS).map((key) => [key, Math.max(0, Math.min(PRESTIGE_PERKS[key].max, Math.floor(Number(source[key]) || 0)))]));
  }
  function normalizeAlbums(value) {
    const source = value && typeof value === "object" ? value : {};
    return Object.fromEntries(Object.keys(ALBUM_DEFS).map((key) => {
      const raw = source[key] && typeof source[key] === "object" ? source[key] : {};
      const legacyTier = raw.completed === true ? 3 : 0;
      const tier = Math.min(ALBUM_TIERS.length, Math.max(legacyTier, Math.floor(Number(raw.tier) || 0)));
      return [key, { tier, completed: tier >= 3 }];
    }));
  }
  function normalizePennypedia(value) {
    const source = value && typeof value === "object" ? value : {};
    return { entries: normalizeMap(source.entries), catalog: normalizeMap(source.catalog) };
  }
  function normalizeRunTerms(value) {
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((key) => RUN_TERM_DEFS[key]))].slice(0, 3);
  }
  function normalizePackMastery(value) {
    const source = value && typeof value === "object" ? value : {};
    return Object.fromEntries(Object.keys(PACKS).map((key) => [key, Math.max(0, Math.floor(Number(source[key]) || 0))]));
  }
  function normalizePackMasteryUpgrades(value) {
    const source = value && typeof value === "object" ? value : {};
    return Object.fromEntries(Object.keys(PACK_MASTERY_UPGRADES).map((key) => {
      const def = PACK_MASTERY_UPGRADES[key];
      const level = Math.max(0, Math.floor(Number(source[key]) || 0));
      return [key, def.max ? Math.min(def.max, level) : level];
    }));
  }
  function normalizePackMasteryInvestments(value) {
    const source = value && typeof value === "object" ? value : {};
    return Object.fromEntries(Object.keys(PACKS).map((key) => [key, Math.max(0, Math.min(PACK_TRAINING_BASE_COSTS.length, Math.floor(Number(source[key]) || 0)))]));
  }
  function packMasteryUpgradeLevel(key) {
    if (typeof G === "undefined") return 0;
    return Math.max(0, Number(G.packMasteryUpgrades && G.packMasteryUpgrades[key]) || 0);
  }
  function earnedPackMasteryLevel(key) {
    if (typeof G === "undefined") return 0;
    const opened = Math.max(0, Number(G.packMastery && G.packMastery[key]) || 0);
    return PACK_MASTERY_THRESHOLDS.filter((target) => opened >= target).length;
  }
  function packMasteryInvestmentLevel(key) {
    if (typeof G === "undefined") return 0;
    return Math.max(0, Math.min(PACK_TRAINING_BASE_COSTS.length, Number(G.packMasteryInvestments && G.packMasteryInvestments[key]) || 0));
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
      all: treeRequirementList(source.requiresAll !== undefined ? source.requiresAll : source.requires),
      any: treeRequirementList(source.requiresAny),
    };
  }
  function treeRequirementsMet(def, levelFor) {
    if (!def || typeof levelFor !== "function") return false;
    const requirements = treeRequirements(def);
    return requirements.all.every((key) => levelFor(key) > 0)
      && (!requirements.any.length || requirements.any.some((key) => levelFor(key) > 0));
  }
  function treeRequirementText(def, definitions, rootText = "Root node") {
    const requirements = treeRequirements(def);
    const nameFor = (key) => definitions[key] ? definitions[key].name : key;
    const all = requirements.all.map(nameFor);
    const any = requirements.any.map(nameFor);
    if (all.length && any.length) return `${all.join(" + ")} + (${any.join(" / ")})`;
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
    if (Number(def.redCostFraction) > 0) return Math.max(1, Math.ceil(G.redPennies * Number(def.redCostFraction)));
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
    if (ratio > 1) return Math.round(base * Math.pow(ratio, packMasteryUpgradeLevel(key)));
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

  function recordPackOpen(key, announce) {
    G.packMastery = normalizePackMastery(G.packMastery);
    const before = earnedPackMasteryLevel(key);
    G.packMastery[key] += 1;
    G.packMasteryPoints = Math.max(0, Math.floor(Number(G.packMasteryPoints) || 0));
    G.packMasteryPoints += 1 + bonusMasteryPoints();
    const after = earnedPackMasteryLevel(key);
    if (announce && after > before) {
      toast(`${PACKS[key].name} mastery: ${PACK_MASTERY_NAMES[after - 1]}. Odds, value and bank discount improved.`);
      play("win");
    }
  }
  function trainSelectedPack(key) {
    if (!PACKS[key]) return;
    G.packMasteryInvestments = normalizePackMasteryInvestments(G.packMasteryInvestments);
    const level = packMasteryInvestmentLevel(key);
    const cost = packTrainingCost(key, level);
    if (!cost || G.packMasteryPoints < cost) return;
    G.packMasteryPoints -= cost;
    G.packMasteryInvestments[key] = level + 1;
    play("buy"); moneyBurst();
    toast(`${PACKS[key].name} trained to level ${level + 1}.`);
    scheduleSave(); refreshAll();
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
    if (key === "redGoalRisk") G.weeklyGoal = calculateWeeklyGoal(G.week, G.cash);
    play("buy");
    if (redCost > 0) moneyBurst();
    toast(`${def.name} ${def.max ? "unlocked" : `stack ${level + 1}`}.`);
    scheduleSave(); refreshAll();
  }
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
  function normalizeAchievements(value) {
    const source = value && typeof value === "object" ? value : {};
    return Object.fromEntries(Object.keys(ACHIEVEMENT_DEFS).map((key) => {
      const raw = source[key] && typeof source[key] === "object" ? source[key] : {};
      return [key, { completed: raw.completed === true, completedAt: Math.max(0, Math.floor(Number(raw.completedAt) || 0)) }];
    }));
  }
  function normalizeMap(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? Object.assign({}, value) : {};
  }
  function normalizeDebtPattern(value) {
    return Array.isArray(value) ? value.filter((entry) => entry === "debt" || entry === "clear").slice(-15) : [];
  }
  function normalizeStats(value) {
    const source = value && typeof value === "object" ? value : {};
    return {
      totalEarnedCents: Math.max(0, Math.floor(Number(source.totalEarnedCents) || G.lifetimeEarned || 0)),
      raymondPaidCents: Math.max(0, Math.floor(Number(source.raymondPaidCents) || 0)),
      crewEarnedCents: Math.max(0, Math.floor(Number(source.crewEarnedCents) || 0)),
      redPenniesFound: Math.max(0, Math.floor(Number(source.redPenniesFound) || 0)),
      tutorialCompletionsThisRun: Math.max(0, Math.floor(Number(source.tutorialCompletionsThisRun) || 0)),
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
      p.grade && p.grade.name || "",
      markNames(p).join("+") || "",
      p.authenticator && p.authenticator.name || "",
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
    else if (key === "every_penny_family") value = debtAlternationDebtCount(stats.debtAlternationPattern);
    else if (key === "monkey_business") value = stats.crewEarnedCents;
    else if (key === "foley_rich") value = stats.totalEarnedCents;
    else if (key === "every_penny") value = Object.keys(stats.uniquePennyTypesLifetime).length;
    else if (key === "pack") value = Object.keys(stats.packTypesOpenedThisRun).filter((packKey) => PACKS[packKey]).length;
    else if (key === "teaching_you") value = stats.tutorialCompletionsThisRun;
    else if (key === "cut_throat_new_york") value = stats.cutThroatRaymondWin ? 1 : 0;
    else if (key === "redshit_losers") value = stats.redPenniesFound;
    const target = Math.max(1, Number(def.target) || 1);
    return { value, target, complete: value >= target, label: `${Math.min(value, target).toLocaleString()} / ${target.toLocaleString()}` };
  }
  function checkAchievements(showToasts) {
    G.achievements = normalizeAchievements(G.achievements);
    G.stats = normalizeStats(G.stats);
    for (const key of Object.keys(ACHIEVEMENT_DEFS)) {
      if (G.achievements[key].completed) continue;
      if (!achievementProgress(key).complete) continue;
      G.achievements[key].completed = true;
      G.achievements[key].completedAt = Date.now();
      if (showToasts) toast(`Achievement unlocked: ${ACHIEVEMENT_DEFS[key].title}`);
    }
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
    return Math.max(CREW_UNLOCK_MIN_WEEK, CREW_UNLOCK_AFTER_WEEK - prestigeLevel("crewUnion"));
  }
  function albumMemoryMult() {
    return 1 + prestigeLevel("albumMemory") * 0.08;
  }
  function pennyMatches(p, match) {
    if (!p || !match) return false;
    const year = Number(p.baseYear || p.year);
    if (match.yearMin != null && (!(year >= match.yearMin))) return false;
    if (match.yearMax != null && (!(year <= match.yearMax))) return false;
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
    if (match.authenticated && (!p.authenticator || p.authenticator.name === "Raw / Unverified")) return false;
    if (match.minValue != null && Math.max(p.collectedValue || 0, p.value || 0) < match.minValue) return false;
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
      ALBUM_SLOTS.push({ key: `${albumKey}/${slot.id}`, album: albumKey, id: slot.id, match: slot.match });
    }
  }
  const colCache = {
    slotCounts: Object.create(null), // "album/slotId" -> count
    valueSum: 0,                      // Σ collectedValue over the collection
    // Fold one penny into the tallies. sign=+1 to add, -1 to remove.
    apply(p, sign) {
      for (const s of ALBUM_SLOTS) {
        if (pennyMatches(p, s.match)) this.slotCounts[s.key] = (this.slotCounts[s.key] || 0) + sign;
      }
      this.valueSum += sign * (p.collectedValue != null ? p.collectedValue : (p.value || 0));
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
    const earnedTier = ALBUM_TIERS.reduce((earned, tier, index) => (
      slots.every((slot) => slot.have >= Math.ceil(slot.count * tier.requirement)) ? index + 1 : earned
    ), 0);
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
        if (showToasts) toast(`${ALBUM_DEFS[key].name}: ${ALBUM_TIERS[progress.earnedTier - 1].name} tier. Permanent reward upgraded.`);
      }
    }
  }
  function albumBonuses() {
    refreshAlbumCompletion(false);
    const out = { value: 0, keyChance: 0, redChance: 0, errorValue: 0, goalDiscount: 0 };
    for (const key of Object.keys(ALBUM_DEFS)) {
      const tier = G.albums[key] && G.albums[key].tier || 0;
      if (!tier) continue;
      const bonus = ALBUM_DEFS[key].bonus || {};
      const tierMult = ALBUM_TIERS[tier - 1].reward;
      for (const [bonusKey, amount] of Object.entries(bonus)) out[bonusKey] = (out[bonusKey] || 0) + amount * tierMult * albumMemoryMult();
    }
    return out;
  }
  function currentSeason() {
    return MARKET_SEASONS[G.marketSeason] || MARKET_SEASONS.steady;
  }
  function rollMarketSeason() {
    const weights = [
      ["steady", 28],
      ["boom", 18 + Math.min(12, G.pressReleasesThisWeek * 2 + prestigeLevel("marketLies"))],
      ["zinc", 13],
      ["convention", 16 + Math.min(8, G.contractStats.tier || 1)],
      ["crackdown", 13 + Math.max(0, G.trumpsThisWeek + G.irFirmsThisWeek - 1) * 3],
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
  function packUnlocked(key) {
    const pk = PACKS[key];
    if (runTermBlocksPack(key)) return false;
    const weekNeed = Math.max(1, pk ? pk.unlockWeek - prestigeLevel("packMemory") : 1);
    if (!pk || G.week < weekNeed) return false;
    if (pk.unlockAlbum && !(G.albums[pk.unlockAlbum] && G.albums[pk.unlockAlbum].completed) && prestigeLevel("packMemory") < 2) return false;
    if (pk.unlockContractTier && (G.contractStats.completed || 0) < pk.unlockContractTier && prestigeLevel("packMemory") < 3) return false;
    return true;
  }
  // Every pack tier hands you one free sample the week it unlocks — Raymond lets
  // you taste what you just earned. One per pack per run, no expiry, which is
  // what keeps the Pack achievement reachable across the whole run.
  function packSampleAvailable(key) {
    if (!PACKS[key] || !packUnlocked(key)) return false;
    return !(G.stats && G.stats.packSamplesClaimedThisRun && G.stats.packSamplesClaimedThisRun[key]);
  }
  function packSampleOffered(key) {
    return packSampleAvailable(key);
  }
  function packLockLabel(key) {
    const pk = PACKS[key];
    if (!pk) return "Locked";
    if (runTermBlocksPack(key)) return "Blocked by this run's terms";
    return PACK_UNLOCK_LABELS[key] || `Unlocks week ${pk.unlockWeek}`;
  }
  function packCost(key) {
    const pk = PACKS[key] || PACKS.standard;
    if (pk.currency !== "cash") return pk.cost;
    if (key === "red" && packMasteryUpgradeHas("breakTheGame")) return Math.max(1, Math.round(RED_PREMIUM_COST * 500000));
    const seasonMult = currentSeason().packCost || 1;
    const memoryDiscount = Math.max(0.75, 1 - prestigeLevel("packMemory") * 0.03);
    const draftDiscount = Math.max(0.55, 1 - runPerkTotal("packDiscount"));
    const masteryDiscount = Math.max(0.8, 1 - packMasteryLevel(key) * 0.025);
    return Math.max(1, Math.round(pk.cost * seasonMult * memoryDiscount * draftDiscount * masteryDiscount * runTermTotal("packCost", 1)));
  }
  function packCurrency(key) {
    if (key === "red" && packMasteryUpgradeHas("breakTheGame")) return "cash";
    return (PACKS[key] || PACKS.standard).currency;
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
    if (!stacks) return base;
    const def = PACK_MASTERY_UPGRADES.electricBands;
    const discount = Math.min(0.95, stacks * (def.bandEnergyDiscount || 0));
    return Math.max(1, Math.round(base * (1 - discount)));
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
    if (packMasteryUpgradeHas("redGoalRisk") && G.debt <= 0) mult *= 1.10;
    if (packMasteryUpgradeHas("redDollar")) mult *= 10;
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
    const debtSafe = packMasteryUpgradeHas("redGoalRisk") && G.debt <= 0 ? 0.10 : 0;
    return (1 + Math.min(0.35, red * 0.002) + Math.min(0.35, Math.log1p(red) * 0.025) + debtSafe) * redPackValueMult();
  }
  function dollarPennyValueMultiplier(penny) {
    let mult = Number(G.dollarValueBonus) === 1.5 ? 1.5 : 1;
    if (hasWalletDollar("smudgeDollar") && penny && penny.isCopper) {
      mult *= 1 + Math.max(0, Number(G.weekStats && G.weekStats.smudges) || 0) * 0.01;
    }
    if (dollarTreeHas("neverWorkAgain") && penny && penny.sourcePack === "bankbox") mult *= 3;
    return mult;
  }
  function finalPennyValue(penny) {
    if (penny.fixedValue) {
      const base = Number(penny.value) || 0;
      const dollarAdjusted = base > 0 ? Math.round(base * dollarPennyValueMultiplier(penny)) : base;
      return redPackDollarAdjust(dollarAdjusted);
    }
    const season = currentSeason();
    const albums = albumBonuses();
    let mult = G.hype * redPennyValueMult() * season.value;
    mult *= 1 + prestigeLevel("copperBlood") * 0.05 + (albums.value || 0);
    if (!penny.isCopper && season.zincValue) mult *= season.zincValue;
    if (season.rawPenalty && penny.authenticator && penny.authenticator.name === "Raw / Unverified") mult *= season.rawPenalty;
    if (season.authBonus && penny.authenticator && penny.authenticator.name !== "Raw / Unverified") mult *= season.authBonus;
    if (pennyMarkCount(penny) > 0) mult *= 1 + (albums.errorValue || 0);
    if (pennyMarkCount(penny) > 0) mult *= 1 + runTermTotal("errorValue", 0);
    mult *= penny.isCopper ? runTermTotal("copperValue", 1) : runTermTotal("zincValue", 1);
    const isRaw = penny.authenticator && penny.authenticator.name === "Raw / Unverified";
    mult *= isRaw ? runTermTotal("rawValue", 1) : runTermTotal("authValue", 1);
    if (isRaw) mult *= 1 + runPerkTotal("rawValue");
    if (pennyMarkCount(penny) > 0) mult *= 1 + runPerkTotal("errorValue");
    mult *= 1 + runPerkTotal("value");
    const masteryPower = 1 + runPerkTotal("masteryPower");
    mult *= 1 + packMasteryLevel(penny.sourcePack || "standard") * 0.025 * masteryPower;
    mult *= dollarPennyValueMultiplier(penny);
    return Math.max(1, redPackDollarAdjust(Math.round(penny.value * mult)));
  }
  // (100 + week*10) dollars, plus 15% of the cash on hand when the week starts.
  function calculateWeeklyGoal(week, currentCash) {
    const w = Math.max(1, Math.floor(week));
    const flat = WEEKLY_GOAL_BASE + WEEKLY_GOAL_PER_WEEK * w;
    const share = Math.max(0, currentCash) * WEEKLY_GOAL_RATE;
    const baseGoal = w === 1 ? FIRST_WEEK_GOAL : flat + share;
    let albumDiscount = 0;
    try { albumDiscount = albumBonuses().goalDiscount || 0; } catch (_e) { albumDiscount = 0; }
    const discount = Math.min(0.6, prestigeLevel("raymondCredit") * 0.03 + albumDiscount + runPerkTotal("goalDiscount"));
    const masteryBoost = packMasteryUpgradeHas("redGoalRisk") ? 2 : 1;
    const dollarGoalMult = dollarTreeHas("neverWorkAgain") ? 0.95 : 1;
    return Math.max(1, Math.round(baseGoal * (1 - discount) * runTermTotal("goal", 1) * masteryBoost * dollarGoalMult));
  }
  function nextWorkerIdFrom(workers) {
    return (workers || []).reduce((max, worker) => Math.max(max, (Number(worker.id) || 0) + 1), 1);
  }
  function crewPackKeys() {
    return Object.keys(PACKS).filter((key) => packCurrency(key) === "cash" && packUnlocked(key));
  }
  function grantDebtReliefPack() {
    const choices = crewPackKeys();
    const key = choices.length ? choices[Math.floor(marketRng.random() * choices.length)] : "standard";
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
      const packKey = PACKS[raw && raw.packKey] && packCurrency(raw.packKey) === "cash" ? raw.packKey : "standard";
      const savedEnergy = Number(raw && raw.energy);
      return {
        id,
        name: String(raw && raw.name ? raw.name : `Penny Monkey ${id}`).slice(0, 24),
        enabled: !raw || raw.enabled !== false,
        packKey,
        budget: Math.max(0, Math.floor(Number(raw && raw.budget) || 0)),
        energy: Math.max(0, Math.min(workerMaxEnergy(), Number.isFinite(savedEnergy) ? Math.floor(savedEnergy) : workerMaxEnergy())),
        earned: Math.round(finiteNumber(raw && raw.earned, 0)),
        opened: Math.max(0, Math.floor(Number(raw && raw.opened) || 0)),
        packsOpened: Math.max(0, Math.floor(Number(raw && raw.packsOpened) || 0)),
        xp: Math.max(0, Math.floor(Number(raw && raw.xp) || 0)),
        specialization: WORKER_SPECS[raw && raw.specialization] ? raw.specialization : "",
      };
    });
  }
  function effectiveWorkerUpgrades(worker) {
    const up = Object.assign({ pipeBonus: 0, workerValue: 0, redBonus: 0 }, G.upgrades);
    const spec = WORKER_SPECS[worker && worker.specialization];
    if (spec && spec.apply) spec.apply(up, worker);
    return up;
  }
  function currentEnergyMax() {
    const upgrade = BEDDING_UPGRADES.find((item) => item.level === G.beddingLevel);
    return (upgrade ? upgrade.energyMax : ENERGY_MAX) + runPerkTotal("energy");
  }
  function normalizeEnergy(value = G.energy) {
    const max = currentEnergyMax();
    const n = Number(value);
    const raw = Number.isFinite(n) ? n : max;
    // Carried energy may start a day above the normal cap. It can be spent, but
    // it cannot be topped up further unless today's normal no-cap effect is on.
    const carriedCap = hasCharm("energyCharm") && Number(G.energy) > max ? Number(G.energy) : max;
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
    return Math.max(0, Math.floor((Number(value) - currentEnergyMax()) * ENERGY_CHARM_CARRY_RATE));
  }
  function refillEnergy(carryover = 0) {
    G.energy = currentEnergyMax() + Math.max(0, Math.floor(Number(carryover) || 0));
  }
  function setNextDayDollarBonus(endedWithFullEnergy) {
    G.dollarValueBonus = hasWalletDollar("allWork") && endedWithFullEnergy ? 1.5 : 1;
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
    const currentStamp = (Math.max(1, G.week) - 1) * DAYS_PER_WEEK + Math.max(1, G.day);
    const lastStamp = (Math.max(1, last.week) - 1) * DAYS_PER_WEEK + Math.max(1, last.day);
    return currentStamp - lastStamp <= 7;
  }
  function grantFreeCoffee(source, ignoreDailyLimit = false) {
    if (!packMasteryUpgradeHas("freeCoffee")) return false;
    if (!ignoreDailyLimit && isToday(G.freeCoffeeLastGranted)) return false;
    const heal = Math.max(1, Math.round(currentEnergyMax() * 0.25));
    const before = G.energy;
    G.energy = normalizeEnergy(G.energy + heal);
    if (G.energy <= before) return false;
    if (!ignoreDailyLimit) G.freeCoffeeLastGranted = { week: G.week, day: G.day };
    awardSmudgePenny("coffee");
    play("buy");
    toast(`${icon("drink")} Free coffee${source ? ` (${source})` : ""}: +${G.energy - before}${icon("energy")}`, { html: true });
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
    toast(`${icon("drink")} DRINK DRINK DRINK — Beer Boy pours you one: +${G.energy - before}${icon("energy")}`, { html: true });
    return true;
  }
  // DOCTOR GENIUS MONKEYS: "Apes strong together." Level the crew's budgets so a
  // broke monkey can still buy a pack instead of idling while another hoards.
  function balanceCrewBudgets() {
    if (!industryUpgradeHas("doctorGenius")) return false;
    const crew = G.pennyWorkers.filter((worker) => worker.enabled);
    if (crew.length < 2) return false;
    const pot = crew.reduce((sum, worker) => sum + Math.max(0, Number(worker.budget) || 0), 0);
    if (pot <= 0) return false;
    const share = Math.floor(pot / crew.length);
    let remainder = pot - share * crew.length;
    for (const worker of crew) {
      worker.budget = share + (remainder-- > 0 ? 1 : 0);
    }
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
    const kept = collectPenny(generatePenny(seed, 0, G.upgrades, false, "smudge"));
    if (source) toast(`${icon("drink")} Smudge Mark from ${source} — ${fmt$(kept.value)}.`, { html: true });
    return true;
  }
  function maybeAutoCoffee(source) {
    if (!packMasteryUpgradeHas("freeCoffee")) return false;
    if (isToday(G.freeCoffeeLastGranted)) return false;
    if (G.energy > currentEnergyMax() * 0.15) return false;
    return grantFreeCoffee(source || "auto");
  }
  function contractRewardMult() {
    return currentSeason().contract * (1 + Math.min(0.5, (G.contractStats.tier - 1) * 0.04));
  }
  function contractPool() {
    const tier = Math.max(1, G.contractStats.tier || 1);
    return [
      { title: "Old Copper Buyer", req: { copper: true, yearMax: 1982 }, count: 8 + tier * 2, reward: { cash: 250 + tier * 120 } },
      { title: "Error Dealer", req: { error: true }, count: 2 + Math.floor(tier / 2), reward: { cash: 500 + tier * 180, hype: 0.04 } },
      { title: "Mint Snob", req: { minGradeIndex: 1 }, count: 5 + tier, reward: { cash: 420 + tier * 160 } },
      { title: "Raymond's Zinc Scheme", req: { copper: false }, count: 20 + tier * 5, reward: { cash: 300 + tier * 130, pipes: tier >= 3 ? 1 : 0 } },
      { title: "Museum Clerk", req: { key: true }, count: 1, reward: { cash: 1500 + tier * 450, red: tier >= 3 ? 1 : 0 } },
      { title: "Slab Collector", req: { authenticated: true }, count: 6 + tier, reward: { cash: 700 + tier * 220 } },
      { title: "Red Penny Whisperer", req: { red: true }, count: Math.max(1, Math.floor(tier / 3)), reward: { cash: 1000 + tier * 300, red: 1 } },
    ].filter((c) => c.req.key ? G.week >= 2 : c.req.red ? G.redPennies > 0 || G.week >= 3 : true);
  }
  function makeContract(seed, index) {
    const rng = new SeededStream(((seed >>> 0) + index * 7919) ^ fnv1a("contracts"));
    const pool = contractPool();
    const base = pool[Math.floor(rng.random() * pool.length)] || pool[0];
    const reward = Object.assign({}, base.reward);
    if (reward.cash) reward.cash = Math.round(reward.cash * (0.85 + rng.random() * 0.35) * contractRewardMult());
    return {
      id: `${G.week}-${G.day}-${index}-${Math.floor(rng.random() * 1e6)}`,
      title: base.title,
      req: base.req,
      count: base.count,
      reward,
    };
  }
  function ensureContracts(force) {
    G.contractStats = Object.assign({ completed: 0, tier: 1, generatedWeek: 0, generatedDay: 0 }, G.contractStats || {});
    if (!force && G.contractStats.generatedWeek === G.week && G.contractStats.generatedDay === G.day) return;
    const seed = (G.week * 1009 + G.day * 9176 + (G.contractStats.completed || 0) * 37) >>> 0;
    G.contracts = [0, 1, 2].map((i) => makeContract(seed, i));
    G.contractStats.generatedWeek = G.week;
    G.contractStats.generatedDay = G.day;
  }
  function contractMatches(p, req) {
    if (req.copper === false && p.isCopper) return false;
    return pennyMatches(p, req);
  }
  function contractProgress(contract) {
    return G.collection.reduce((sum, p) => sum + (contractMatches(p, contract.req) ? 1 : 0), 0);
  }
  function completeContract(id) {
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
    const reward = contract.reward || {};
    if (reward.cash) G.cash += redDollarGain(reward.cash);
    if (reward.red) G.redPennies += redDollarGain(reward.red);
    if (reward.pipes) G.pipes += redDollarGain(reward.pipes);
    if (reward.hype) pushHype(G.hype + reward.hype);
    G.contractStats.completed += 1;
    G.contractStats.tier = 1 + Math.floor(G.contractStats.completed / 3);
    G.contracts = G.contracts.filter((c) => c.id !== id);
    toast(`Contract complete: ${contract.title}.`);
    play("cash"); moneyBurst();
    scheduleSave(); refreshAll();
  }
  function rebuildSetCounts() {
    let next = collectionModel.normalizeCollection({});
    for (const p of G.collection) next = collectionModel.applyDelta(next, [{ cardId: setCardIdFor(p), count: 1 }]);
    G.setCounts = next;
    colCache.rebuild();
    refreshAlbumCompletion(false);
  }
  // No ceiling — hype can run as hot as the market lets it. Floor stays so a
  // bad streak can't zero out your finds.
  function pushHype(next) {
    G.hype = Math.max(0.75, Number.isFinite(next) ? next : 1);
    G.hypeHistory = [...G.hypeHistory.slice(1), G.hype];
  }
  let bootSplashStop = null;
  function initBootSplash() {
    const marquee = document.getElementById("boot-splash-marquee");
    if (marquee) {
      const shuffled = BOOT_LOADING_LINES
        .map((text) => ({ text, sort: Math.random() }))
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
      ctx.drawImage(sheet, frame * SPR.fw, 0, SPR.fw, SPR.fh, 0, 0, canvas.width, canvas.height);
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    bootSplashStop = () => { stopped = true; };
  }
  function finishBootSplash() {
    const splash = document.getElementById("boot-splash");
    const fill = document.getElementById("boot-splash-fill");
    if (fill) fill.style.width = "100%";
    if (!splash) return;
    setTimeout(() => splash.classList.add("done"), 650);
    setTimeout(() => {
      if (bootSplashStop) bootSplashStop();
      splash.remove();
    }, 1200);
  }

  // -------------------------------------------------------------------------
  // State machine + screens
  // -------------------------------------------------------------------------
  const gsm = new GameStateManager();
  const screensCtl = new UIScreenController(console);
  const screensRoot = document.getElementById("screens");
  const overlayRoot = document.getElementById("overlay-root");

  const TABS = ["OPEN PACKS", "TREE", "COLLECTION", "SHOP", "CREW", "DEBT", "SETTINGS"];
  TABS.splice(3, 0, "ITEMS");
  const tabState = (label) => label === "OPEN PACKS" ? "counter" : label === "TREE" ? "run" : label.toLowerCase();
  const tabIsActive = (state) => gsm.is(state) || (state === "counter" && gsm.is("open"));
  const MENU_TRANSLATIONS = {
    en: {
      name: "English",
      kicker: "RAYMOND PRESENTS",
      title: "PENNY QUEST",
      subtitle: "COPPER IS LIFE // BANK ROLLS ARE OPEN // RAYMOND IS WATCHING",
      continue: "CONTINUE",
      start: "START",
      restart: "RESTART",
      credits: "CREDITS",
      translation: "TRANSLATION",
      settings: "SETTINGS",
      active: "Active",
      selectLanguage: "LANGUAGE SELECT",
      foot: "Language selection updates the main menu UI.",
      noSave: "No save found. Continue starts Raymond's intro.",
      saveFound: (week, day) => `Save found: Week ${week}, Day ${day}. Continue returns to the counter.`,
    },
    es: {
      name: "Español",
      kicker: "RAYMOND PRESENTA",
      title: "PENNY QUEST",
      subtitle: "EL COBRE ES VIDA // LOS ROLLOS ESTÁN ABIERTOS // RAYMOND VIGILA",
      continue: "CONTINUAR",
      start: "EMPEZAR",
      restart: "REINICIAR",
      credits: "CRÉDITOS",
      translation: "IDIOMA",
      settings: "AJUSTES",
      active: "Activo",
      selectLanguage: "SELECCIONAR IDIOMA",
      foot: "La selección de idioma actualiza el menú principal.",
      noSave: "No hay partida guardada. Continuar inicia la introducción de Raymond.",
      saveFound: (week, day) => `Partida encontrada: Semana ${week}, Día ${day}. Continuar vuelve al mostrador.`,
    },
    fr: {
      name: "Français",
      kicker: "RAYMOND PRÉSENTE",
      title: "PENNY QUEST",
      subtitle: "LE CUIVRE C'EST LA VIE // LES ROULEAUX SONT OUVERTS // RAYMOND REGARDE",
      continue: "CONTINUER",
      start: "COMMENCER",
      restart: "RECOMMENCER",
      credits: "CRÉDITS",
      translation: "LANGUE",
      settings: "RÉGLAGES",
      active: "Actif",
      selectLanguage: "CHOIX DE LANGUE",
      foot: "Le choix de langue met à jour le menu principal.",
      noSave: "Aucune sauvegarde. Continuer lance l'introduction de Raymond.",
      saveFound: (week, day) => `Sauvegarde trouvée : Semaine ${week}, Jour ${day}. Continuer revient au comptoir.`,
    },
    de: {
      name: "Deutsch",
      kicker: "RAYMOND PRÄSENTIERT",
      title: "PENNY QUEST",
      subtitle: "KUPFER IST LEBEN // BANKROLLEN SIND OFFEN // RAYMOND SCHAUT ZU",
      continue: "WEITER",
      start: "STARTEN",
      restart: "NEUSTART",
      credits: "CREDITS",
      translation: "SPRACHE",
      settings: "OPTIONEN",
      active: "Aktiv",
      selectLanguage: "SPRACHE WÄHLEN",
      foot: "Die Sprachwahl aktualisiert das Hauptmenü.",
      noSave: "Kein Speicherstand gefunden. Weiter startet Raymonds Intro.",
      saveFound: (week, day) => `Speicherstand gefunden: Woche ${week}, Tag ${day}. Weiter kehrt zum Tresen zurück.`,
    },
    ja: {
      name: "日本語",
      kicker: "レイモンド提供",
      title: "PENNY QUEST",
      subtitle: "銅こそ命 // 銀行ロール開封中 // レイモンド監視中",
      continue: "続ける",
      start: "はじめる",
      restart: "再スタート",
      credits: "クレジット",
      translation: "言語",
      settings: "設定",
      active: "選択中",
      selectLanguage: "言語選択",
      foot: "言語選択はメインメニューに反映されます。",
      noSave: "セーブがありません。続けるとレイモンドの導入が始まります。",
      saveFound: (week, day) => `セーブあり: 週 ${week}・${day}日目。続けるとカウンターへ戻ります。`,
    },
  };

  function currentMenuText() {
    return MENU_TRANSLATIONS[G.settings.language] || MENU_TRANSLATIONS.en;
  }

  function makeScreen(parent) {
    const el = document.createElement("div");
    el.className = "screen";
    el.setAttribute("role", "region");
    el.setAttribute("tabindex", "-1");
    el.setAttribute("aria-hidden", "true");
    parent.appendChild(el);
    return {
      el,
      show() {
        el.classList.add("on");
        el.setAttribute("aria-hidden", "false");
      },
      hide() {
        el.classList.remove("on");
        el.setAttribute("aria-hidden", "true");
      },
    };
  }

  // ---- Topbar / tabs ----
  const topbar = document.getElementById("topbar");
  const tabrow = document.getElementById("tabrow");

  function renderTopbar() {
    const brandText = "RAYMOND'S PENNY QUEST";
    const brandWave = [...brandText].map((ch, i) => (
      `<span style="animation-delay:${(i * 0.045).toFixed(3)}s;">${ch === " " ? "&nbsp;" : escapeHtml(ch)}</span>`
    )).join("");
    const goal = weeklyRent();
    const goalPct = goal > 0 ? Math.min(100, (G.cash / goal) * 100) : 100;
    const goalMet = G.cash >= goal;
    topbar.innerHTML = `
      <span class="brand">${pixelIcon("raymond", 1.75)}<span class="brand-wave">${brandWave}</span></span>
      <div class="chip chip-goal" title="Cash ${fmt$(G.cash)} toward Raymond's ${fmt$(goal)} weekly goal">
        <span class="chip-cash">${icon("cash")} ${fmt$(G.cash)}</span>
        <span class="goalbar${goalMet ? " met" : ""}">
          <span class="goalbar-fill" style="width:${goalPct}%"></span>
          <span class="goalbar-label">${icon("goal")} ${fmt$(goal)}</span>
        </span>
        <span class="chip-sep"></span>
        <span class="chip-red">${pixelIcon("redpenny", 1)} ${G.redPennies}</span>
      </div>
      <div class="chip chip-packs" title="Every opened pack earns one spendable Pack Mastery Point">
        ${icon("pack")} Packs: ${Object.values(G.packs).reduce((a, b) => a + b, 0)}
        <span class="chip-sep"></span>
        MP: ${Math.max(0, Math.floor(Number(G.packMasteryPoints) || 0))}
      </div>
      <div class="chip">${icon("calendar")} Wk ${G.week}·D${G.day}/${DAYS_PER_WEEK}
        <span class="chip-sep"></span>
        ${icon("energy")} ${G.energy}/${currentEnergyMax()}
        <span class="weekbar"><div class="${G.energy < minimumOwnedPackEnergy() ? "low" : ""}" style="width:${Math.min(100, (G.energy / currentEnergyMax()) * 100)}%"></div></span>
      </div>
      ${G.crewUnlocked ? `<div class="chip">${icon("pipe")} Pipes: ${G.pipes}</div>` : ""}
      ${G.crewUnlocked ? `<div class="chip">Crew: ${G.pennyWorkers.length}</div>` : ""}
      ${G.dollars.length ? `<div class="chip chip-dollars" title="Dollars owned; place up to six in the Items wallet">$ Bills: ${G.dollars.length}<span class="chip-sep"></span>${walletDollarCount()}/${WALLET_SIZE} active</div>` : ""}
      ${G.debt > 0 ? `<div class="chip debt">DEBT: ${fmt$(G.debt)}</div>` : ""}`;
    paintIcons(topbar);
  }

  function renderTabs() {
    tabrow.innerHTML = "";
    tabrow.setAttribute("role", "tablist");
    if (gsm.is("lost") || gsm.is("menu")) return;
    for (const t of TABS) {
      if (t === "CREW" && !G.crewUnlocked) continue;
      const b = document.createElement("button");
      const state = tabState(t);
      b.textContent = t === "COLLECTION" ? `COLLECTION (${G.collection.length})`
        : t === "ITEMS" && G.dollars.length ? `ITEMS (${G.dollars.length})` : t;
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", tabIsActive(state) ? "true" : "false");
      b.setAttribute("aria-controls", "screens");
      if (tabIsActive(state)) b.classList.add("active");
      b.addEventListener("click", () => { play("pop"); gsm.setState(state); });
      tabrow.appendChild(b);
    }
  }

  // ---- MAIN MENU screen ----
  screensCtl.registerScreen("menu", {
    validStates: ["menu"],
    create() {
      const s = makeScreen(screensRoot);
      const title = currentMenuText().title;
      let titleIndex = 0;
      const titleLetters = title.split(" ").map((word) => {
        const letters = [...word].map((ch) => {
          const delay = (titleIndex * 0.075).toFixed(3);
          titleIndex += 1;
          return `<span style="--i:${titleIndex};animation-delay:${delay}s;">${escapeHtml(ch)}</span>`;
        }).join("");
        return `<span class="main-menu-title-word">${letters}</span>`;
      }).join("");
      const rain = Array.from({ length: 54 }, (_, i) => {
        const left = (i * 37) % 100;
        const delay = -((i * 0.29) % 7.5).toFixed(2);
        const duration = (5.5 + (i % 9) * 0.42).toFixed(2);
        const size = (0.72 + (i % 5) * 0.13).toFixed(2);
        const drift = ((i % 11) - 5) * 0.45;
        return `<i style="--x:${left}%;--d:${delay}s;--t:${duration}s;--s:${size};--r:${(i * 41) % 360}deg;--dx:${drift}rem;"></i>`;
      }).join("");
      s.el.innerHTML = `
        <section class="main-menu" aria-label="Main menu">
          <div class="penny-rain" aria-hidden="true">${rain}</div>
          <div class="main-menu-card pixel-border">
            <div class="main-menu-kicker" id="menu-kicker"></div>
            <h1 class="main-menu-title brand-wave" id="menu-title" aria-label="Penny Quest">${titleLetters}</h1>
            <div class="main-menu-subtitle" id="menu-subtitle"></div>
            <nav class="main-menu-actions" aria-label="Main menu actions">
              <button id="menu-continue" type="button"></button>
              <button id="menu-restart" type="button"></button>
              <button id="menu-credits" type="button"></button>
              <button id="menu-translation" type="button"></button>
              <button id="menu-settings" type="button"></button>
            </nav>
            <div id="menu-save-note" class="main-menu-note"></div>
          </div>
        </section>`;
      s.el.querySelector("#menu-continue").addEventListener("click", continueFromMenu);
      s.el.querySelector("#menu-restart").addEventListener("click", restartFromMenu);
      s.el.querySelector("#menu-credits").addEventListener("click", showCreditsModal);
      s.el.querySelector("#menu-translation").addEventListener("click", showTranslationModal);
      s.el.querySelector("#menu-settings").addEventListener("click", () => { play("pop"); gsm.setState("settings"); });
      return s;
    },
    show() { renderMenu(); },
  });

  function renderMenu() {
    const scr = screensCtl.screens.menu; if (!scr || !scr.container) return;
    const t = currentMenuText();
    const el = scr.container.el;
    el.querySelector("#menu-kicker").textContent = t.kicker;
    el.querySelector("#menu-subtitle").textContent = t.subtitle;
    el.querySelector("#menu-continue").textContent = hasSave ? t.continue : (t.start || t.continue);
    el.querySelector("#menu-restart").textContent = t.restart;
    el.querySelector("#menu-credits").textContent = t.credits;
    el.querySelector("#menu-translation").textContent = t.translation;
    el.querySelector("#menu-settings").textContent = t.settings;
    const note = scr.container.el.querySelector("#menu-save-note");
    if (note) {
      note.textContent = hasSave
        ? t.saveFound(G.week, G.day)
        : t.noSave;
    }
  }

  function continueFromMenu() {
    play("pop");
    if (G.lost) { gsm.setState("lost"); return; }
    if (hasSave) { gsm.setState("counter"); return; }
    gsm.setState("intro");
    startIntro();
  }

  function restartFromMenu() {
    play("pop");
    if (!confirm("Restart from the beginning? This overwrites the current run. Settings are kept.")) return;
    startOverAfterLoss();
  }

  function showCreditsModal() {
    play("pop");
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap";
    wrap.innerHTML = `
      <div class="paper-bg pixel-border menu-modal-card">
        <div class="menu-modal-head">
          <div>
            <div class="menu-modal-kicker">CREDITS</div>
            <h2>RAYMOND'S PENNY QUEST</h2>
          </div>
          <button id="credits-close" type="button" aria-label="Close credits">×</button>
        </div>
        <div class="menu-modal-body">
          <p> This game is based on a true story</p>
          
      <p> “Please don’t play this game or me and my whole family will get sued every penny this game makes needs to go to the king of Copper Raymond”
</p>

          <p> 
                      Please please do not play this game if you do I will lose my housing and He who shall not be named will kill my cat Smudge … 

          Every Red Cent I make from this video game will go to him , better than every penny my whole family has so I feel overall like I got a good deal. 

          Please be advised just by playing this game you edge everything closer to my death second by second as I age
 </p>
   <p> 
          For the record I didn't make this. I didn't even prompt it. I woke up one day and Claude had made the whole thing and sent it to me in an email Claude@BearPenny.com … ODD a good reason to NEVER VIBE CODE 

          Game Dedicated to Smudge I will miss you but your death was worth every penny :( 

          </p>

          <p>Design, game logic, penny economy, and Koz Engine integration by <span id="redacted-text" class="redacted" role="img" aria-label="name withheld on advice of counsel" title="Name withheld on advice of counsel"> REDACTED</span></p>
          <p>Raymond supervises all copper operations. Any zinc slander is diegetic.</p>
         
        </div>
      </div>`;
    overlayRoot.appendChild(wrap);
    wrap.addEventListener("click", (e) => { if (e.target === wrap) wrap.remove(); });
    wrap.querySelector("#credits-close").addEventListener("click", () => wrap.remove());
  }

  function showTranslationModal() {
    play("pop");
    const t = currentMenuText();
    const activeLang = MENU_TRANSLATIONS[G.settings.language] ? G.settings.language : "en";
    const languages = Object.entries(MENU_TRANSLATIONS).map(([code, data]) => [code, data.name]);
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap";
    wrap.innerHTML = `
      <div class="paper-bg pixel-border menu-modal-card">
        <div class="menu-modal-head">
          <div>
            <div class="menu-modal-kicker">${escapeHtml(t.translation)}</div>
            <h2>${escapeHtml(t.selectLanguage)}</h2>
          </div>
          <button id="translation-close" type="button" aria-label="Close translation">×</button>
        </div>
        <div class="language-grid">
          ${languages.map(([code, label]) => `
            <button data-lang="${code}" type="button" class="${code === activeLang ? "active" : ""}" aria-pressed="${code === activeLang ? "true" : "false"}">
              <span>${label}</span>
              <small>${code === activeLang ? escapeHtml(t.active) : code.toUpperCase()}</small>
            </button>
          `).join("")}
        </div>
        <p class="menu-modal-foot">${escapeHtml(t.foot)}</p>
      </div>`;
    overlayRoot.appendChild(wrap);
    wrap.addEventListener("click", (e) => { if (e.target === wrap) wrap.remove(); });
    wrap.querySelector("#translation-close").addEventListener("click", () => wrap.remove());
    wrap.querySelectorAll("[data-lang]").forEach((b) => b.addEventListener("click", () => {
      G.settings.language = MENU_TRANSLATIONS[b.dataset.lang] ? b.dataset.lang : "en";
      applySettings();
      scheduleSave();
      renderMenu();
      toast(`${MENU_TRANSLATIONS[G.settings.language].name} selected.`);
      wrap.remove();
    }));
  }

  // ---- TREE unlock screen ----
  const TREE_CATEGORIES = [
    ["draft", "COPPER DRAFT"],
    ["supplies", "SUPPLY TREE"],
    ["mastery", "PACK TREE"],
    ["red", "RED PENNIES"],
    ["dollars", "DOLLAR TREE"],
    ["market", "MARKET"],
    ["industry", "INDUSTRY"],
    ["clauses", "RUN CLAUSES"],
  ];
  let treeCategory = "draft";

  screensCtl.registerScreen("run", {
    validStates: ["run"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `
        <div class="tree-screen">
         
          <div class="tree-workspace">
            <aside class="tree-sidebar pixel-border"><div class="tree-sidebar-title">CATEGORIES</div><nav id="tree-category-tabs"></nav></aside>
            <section id="tree-category-panel" class="tree-category-panel pixel-border"></section>
          </div>
        </div>`;
      s.el.addEventListener("click", (event) => {
        const categoryButton = event.target.closest("[data-tree-category]");
        if (categoryButton) { treeCategory = categoryButton.dataset.treeCategory; play("pop"); renderTree(); return; }
        if (event.target.closest("#btn-run-draft")) showCopperDraft();
        const supplyButton = event.target.closest("[data-supply-upgrade]");
        if (supplyButton) buySupplyUpgrade(supplyButton.dataset.supplyUpgrade);
        const masteryButton = event.target.closest("[data-mastery-upgrade]");
        if (masteryButton) buyPackMasteryUpgrade(masteryButton.dataset.masteryUpgrade);
        const industryButton = event.target.closest("[data-industry-upgrade]");
        if (industryButton) buyIndustryUpgrade(industryButton.dataset.industryUpgrade);
        const dollarButton = event.target.closest("[data-dollar-upgrade]");
        if (dollarButton) buyDollarTreeUpgrade(dollarButton.dataset.dollarUpgrade);
      });
      return s;
    },
    show() { renderTree(); },
  });

  function treeNode(state, eyebrow, name, desc, action, attrs = "") {
    return `<article class="unlock-node ${state}" ${attrs}><span class="unlock-node-state">${state === "owned" ? "UNLOCKED" : state === "available" ? "AVAILABLE" : "LOCKED"}</span><small>${escapeHtml(eyebrow)}</small><b>${escapeHtml(name)}</b><p>${escapeHtml(desc)}</p>${action || ""}</article>`;
  }

  function renderTree() {
    const scr = screensCtl.screens.run; if (!scr || !scr.container) return;
    const el = scr.container.el;
    const owned = normalizePackMasteryUpgrades(G.packMasteryUpgrades);
    const ownedInBranches = (branches) => Object.keys(owned)
      .filter((key) => owned[key] > 0 && branches.includes(PACK_MASTERY_UPGRADES[key].branch || "automation")).length;
    const counts = {
      draft: Object.values(normalizeRunPerks(G.runPerks)).filter((level) => level > 0).length,
      supplies: Object.values(normalizeSupplyUpgrades(G.supplyUpgrades)).filter((level) => level > 0).length,
      mastery: ownedInBranches(["automation"]),
      red: ownedInBranches(["red"]),
      dollars: Object.values(normalizeDollarTree(G.dollarTree)).filter((level) => level > 0).length,
      market: ownedInBranches(["market"]),
      industry: Object.values(normalizeIndustryUpgrades(G.industryUpgrades)).filter((level) => level > 0).length,
      clauses: activeRunTerms().length,
    };
    el.querySelector("#tree-category-tabs").innerHTML = TREE_CATEGORIES.map(([key, label]) => `<button data-tree-category="${key}" class="${treeCategory === key ? "active" : ""}"><span>${label}</span><b>${counts[key]}</b></button>`).join("");
    const panel = el.querySelector("#tree-category-panel");
    if (treeCategory === "supplies") renderSupplyTree(panel);
    else if (treeCategory === "mastery") renderMasteryTree(panel, ["automation"]);
    else if (treeCategory === "red") renderMasteryTree(panel, ["red"], ["PERMANENT BRANCH", "RED PENNY TREE", "Expensive, and paid in red pennies. Grows red value and red supply until Raymond stops pretending this is a normal tree."]);
    else if (treeCategory === "dollars") renderDollarTree(panel);
    else if (treeCategory === "market") renderMasteryTree(panel, ["market"], ["PERMANENT BRANCH", "MARKET MANIPULATION TREE", "Press releases, coffee leverage, the copper desk, and the glizzy economics that follow."]);
    else if (treeCategory === "industry") renderIndustryTree(panel);
    else if (treeCategory === "clauses") renderClauseTree(panel);
    else renderDraftTree(panel);
  }

  function treeHeader(kicker, title, copy, currency = "") {
    return `<header class="tree-panel-head"><div><span>${escapeHtml(kicker)}</span><h2>${escapeHtml(title)}</h2><p>${escapeHtml(copy)}</p></div>${currency ? `<strong>${escapeHtml(currency)}</strong>` : ""}</header>`;
  }

  function renderDraftTree(root) {
    const perks = normalizeRunPerks(G.runPerks);
    const nodes = Object.entries(COPPER_DRAFT_DEFS).map(([key, perk]) => {
      const level = perks[key] || 0;
      return treeNode(level ? "owned" : G.draftPending ? "available" : "locked", perk.tag, `${perk.name}${level ? ` ×${level}` : ""}`, perk.desc, "");
    }).join("");
    root.innerHTML = `${treeHeader("WEEKLY ROUTE", "COPPER DRAFT TREE", "Choose one of three permits each week. Owned permits stack into the current run.", `WEEK ${G.week}`)}
      <div class="unlock-tree-root owned"><b>RAYMOND'S PERMIT DESK</b><span>${G.draftPending ? "A choice is waiting" : "Filed for this week"}</span>${G.draftPending ? `<button id="btn-run-draft">CHOOSE PERMIT</button>` : ""}</div>
      <div class="unlock-tree-grid branch-grid">${nodes}</div>`;
  }

  function renderSupplyTree(root) {
    G.supplyUpgrades = normalizeSupplyUpgrades(G.supplyUpgrades);
    const nodes = Object.entries(SUPPLY_UPGRADE_DEFS).map(([key, def]) => {
      const level = supplyUpgradeLevel(key);
      const unlocked = supplyUpgradeUnlocked(key);
      const maxed = !!def.max && level >= def.max;
      const cost = supplyUpgradeCost(key);
      const needs = treeRequirementText(def, SUPPLY_UPGRADE_DEFS, "Starts at Raymond's counter");
      const state = level ? "owned" : unlocked ? "available" : "locked";
      const action = `<button data-supply-upgrade="${key}" ${maxed || !unlocked || G.cash < cost ? "disabled" : ""}>${maxed ? "OWNED" : fmt$(cost)}</button>`;
      return treeNode(state, def.tag, `${def.name}${level ? ` [${level}]` : ""}`, unlocked ? def.desc : `Requires ${needs}`, action, treeConnectionAttrs(key, def, `data-run-supply-key="${key}"`));
    }).join("");
    root.innerHTML = `${treeHeader("CASH BRANCH", "SUPPLY UNLOCK TREE", "Follow prerequisite lines to expand cups, capacity, glizzies, and Raymond's industrial appetite.", fmt$(G.cash))}<div class="unlock-tree-grid supply-tree-grid" data-tree-connections>${nodes}</div>`;
    drawTreeConnections(root);
  }

  function renderIndustryTree(root) {
    G.industryUpgrades = normalizeIndustryUpgrades(G.industryUpgrades);
    const nodes = Object.entries(INDUSTRY_UPGRADE_DEFS).map(([key, def]) => {
      const level = industryUpgradeLevel(key);
      const unlocked = industryUpgradeUnlocked(key);
      const maxed = !!def.max && level >= def.max;
      const cost = industryUpgradeCost(key);
      const state = level ? "owned" : unlocked ? "available" : "locked";
      const need = !G.crewUnlocked
        ? `Bank week ${crewUnlockWeek()} to unlock the crew. `
        : !unlocked ? `Requires ${treeRequirementText(def, INDUSTRY_UPGRADE_DEFS)}. ` : "";
      const action = `<button data-industry-upgrade="${key}" ${maxed || !unlocked || G.packMasteryPoints < cost ? "disabled" : ""}>${maxed ? "OWNED" : `${cost} MP`}</button>`;
      return treeNode(state, def.tag, `${def.name}${level ? ` [${level}]` : ""}`, `${need}${def.desc}`, action, treeConnectionAttrs(key, def, `data-industry-node="${key}"`));
    }).join("");
    root.innerHTML = `${treeHeader("CREW BRANCH", "INDUSTRY TREE", "Spend mastery points on the monkeys, the printers, and the machines that outlive any single run.", `${G.packMasteryPoints} MP`)}
      <div class="unlock-tree-root ${G.crewUnlocked ? "owned" : "locked"}">
        <b>${G.crewUnlocked ? "RAYMOND'S SHOP FLOOR" : "CREW MILESTONE"}</b>
        <span>${G.crewUnlocked
          ? `${G.pennyWorkers.length} monkey${G.pennyWorkers.length === 1 ? "" : "s"} · ${workerMaxEnergy()} max energy each`
          : `Bank week ${crewUnlockWeek()} to hire monkeys and reveal the shop floor. Raymond includes ${CREW_UNLOCK_MASTERY_GRANT} starter MP.`}</span>
      </div>
      <div class="industry-tree-map" data-tree-connections>${nodes}</div>`;
    drawTreeConnections(root);
  }

  function dollarChoiceName(key) {
    const def = DOLLAR_TREE_DEFS[key];
    if (!def || !def.choiceGroup) return "";
    const picked = Object.keys(DOLLAR_TREE_DEFS).find((candidate) => candidate !== key && DOLLAR_TREE_DEFS[candidate].choiceGroup === def.choiceGroup && dollarTreeHas(candidate));
    return picked ? DOLLAR_TREE_DEFS[picked].name : "";
  }

  function renderDollarTree(root) {
    G.dollarTree = normalizeDollarTree(G.dollarTree);
    const renderNode = (key) => {
      const def = DOLLAR_TREE_DEFS[key];
      const level = dollarTreeLevel(key);
      const blockedBy = dollarChoiceName(key);
      const requirementsMet = dollarTreeUnlocked(key);
      const maxed = !!def.max && level >= def.max;
      const state = level ? "owned" : requirementsMet ? "available" : "locked";
      const cost = dollarTreeCost(key);
      let copy = def.desc;
      if (blockedBy) copy = `OR choice locked by ${blockedBy}.`;
      else if (def.requiresAny && !def.requiresAny.some(dollarTreeHas)) copy = `Requires either ${def.requiresAny.map((needed) => DOLLAR_TREE_DEFS[needed].name).join(" or ")}. ${copy}`;
      if (def.quote) copy = `“${def.quote}” — ${copy}`;
      const label = maxed ? (def.max > 1 ? "MAX 5" : "OWNED") : `${cost} MP`;
      const action = `<button data-dollar-upgrade="${key}" ${maxed || !requirementsMet || G.packMasteryPoints < cost ? "disabled" : ""}>${label}</button>`;
      return treeNode(state, `BRANCH ${def.branch}${def.choiceGroup ? " · OR" : ""}`, `${def.name}${level ? ` [${level}${def.max > 1 ? `/${def.max}` : ""}]` : ""}`, copy, action, `data-dollar-tree-node="${key}"`);
    };
    const odds = gumballOdds();
    root.innerHTML = `${treeHeader("PERMANENT BRANCH", "DOLLAR TREE", "OR nodes are irreversible choices. Dollar effects count the six bills placed in your Items wallet.", `${G.packMasteryPoints} MP`)}
      <div class="unlock-tree-root ${G.dollars.length ? "owned" : "available"}"><b>SIX-SLOT WALLET</b><span>${G.dollars.length} owned · ${walletDollarCount()} active · Gumball Dollar chance ${Math.round(odds.dollar * 100)}%</span></div>
      <section class="dollar-tree-section pixel-border"><header><span>BRANCH A · PICK ONE</span><b>ACQUISITION OR MARKS</b></header><div class="dollar-tree-choice">${renderNode("makeItRain")}${renderNode("dollarsOverPennies")}</div></section>
      <section class="dollar-tree-section pixel-border"><header><span>BRANCH B · PICK ONE</span><b>THE SPECIALISTS OR RETIREMENT</b></header><div class="dollar-tree-choice">${renderNode("raymondSmudge")}${renderNode("neverWorkAgain")}</div><div class="dollar-tree-tier-label">BRANCH B.1 · PICK ONE CAPSTONE</div><div class="dollar-tree-choice capstone">${renderNode("georgeWashington")}${renderNode("oopsAllSmudge")}</div></section>`;
  }

  // Tier codes carry the tree's shape: the letter is the lane (A/B/C run in
  // parallel) and the trailing number is the depth (A -> A.2 -> A.3 -> A.4).
  // Turning them into grid coordinates is what makes the tree render as a tree
  // instead of one long column.
  const MASTERY_LANES = ["A", "B", "C", "D", "E"];
  function masteryTierCoords(tier) {
    const match = /^([A-E])(?:\.(\d+))?$/.exec(String(tier || "").trim());
    if (!match) return null;
    const lane = MASTERY_LANES.indexOf(match[1]);
    if (lane < 0) return null;
    return { col: lane + 1, row: Number(match[2] || 1) };
  }

  function drawTreeConnections(root) {
    root.querySelectorAll("[data-tree-connections]").forEach((tree) => {
      tree.querySelector(".tree-connections")?.remove();
      const nodes = Object.fromEntries([...tree.querySelectorAll("[data-tree-key]")]
        .map((node) => [node.dataset.treeKey, node]));
      const edges = [...tree.querySelectorAll("[data-tree-requires]")].flatMap((target) =>
        target.dataset.treeRequires.split(",").filter(Boolean).map((key) => [nodes[key], target])
      ).filter(([source]) => source);
      if (!edges.length) return;

      const bounds = tree.getBoundingClientRect();
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.classList.add("tree-connections");
      svg.setAttribute("viewBox", `0 0 ${bounds.width} ${bounds.height}`);
      svg.setAttribute("aria-hidden", "true");
      edges.forEach(([source, target]) => {
        const from = source.getBoundingClientRect();
        const to = target.getBoundingClientRect();
        const x1 = from.left - bounds.left + from.width / 2;
        const y1 = from.bottom - bounds.top;
        const x2 = to.left - bounds.left + to.width / 2;
        const y2 = to.top - bounds.top;
        const middle = y1 + (y2 - y1) / 2;
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", `M ${x1} ${y1} V ${middle} H ${x2} V ${y2}`);
        svg.appendChild(path);
      });
      tree.prepend(svg);
    });
  }

  // `only` limits the render to a subset of branches so a branch can own its
  // own tab instead of being buried at the bottom of one long column.
  function renderMasteryTree(root, only, header) {
    G.packMasteryUpgrades = normalizePackMasteryUpgrades(G.packMasteryUpgrades);
    const grouped = Object.entries(PACK_MASTERY_UPGRADES).reduce((acc, [key, def]) => {
      const branch = def.branch || "automation";
      if (!acc[branch]) acc[branch] = [];
      acc[branch].push([key, def]);
      return acc;
    }, {});
    const branchOrder = Object.keys(PACK_MASTERY_BRANCHES).filter((branch) => !only || only.includes(branch));
    const sections = branchOrder.map((branch) => {
      const meta = PACK_MASTERY_BRANCHES[branch];
      const nodes = (grouped[branch] || []).map(([key, def]) => {
        const level = packMasteryUpgradeLevel(key);
        const unlocked = masteryUpgradeUnlocked(key);
        const maxed = !!def.max && level >= def.max;
        const state = level ? "owned" : unlocked ? "available" : "locked";
        const reqText = treeRequirementText(def, PACK_MASTERY_UPGRADES);
        const redCost = masteryUpgradeRedCost(def);
        const mpCost = masteryUpgradeCost(key);
        const buttonLabel = maxed
          ? "OWNED"
          : `${mpCost} MP${redCost ? ` + ${icon("redpenny2")} ${redCost}` : ""}`;
        const action = `<button data-mastery-upgrade="${key}" ${maxed || !unlocked || G.packMasteryPoints < mpCost || G.redPennies < redCost ? "disabled" : ""}>${buttonLabel}</button>`;
        const at = masteryTierCoords(def.tier);
        const placement = at ? ` style="grid-column:${at.col};grid-row:${at.row};"` : "";
        const attrs = treeConnectionAttrs(key, def, placement);
        return treeNode(state, def.branch ? def.branch.toUpperCase() : "SYSTEM", `${def.name}${level ? ` [${level}]` : ""}`, unlocked ? def.desc : `Requires ${reqText}.`, action, attrs);
      }).join("");
      // Lanes = how many letters this branch actually uses, so a 2-lane branch
      // doesn't render with a dead third column.
      const lanes = Math.max(1, ...(grouped[branch] || []).map(([, def]) => {
        const at = masteryTierCoords(def.tier);
        return at ? at.col : 1;
      }));
      return `
        <section class="pixel-border" style="background:#f4e4bc;padding:0.75rem;">
          <div style="font-family:'Press Start 2P';font-size:0.625rem;color:#1a0f08;margin-bottom:0.625rem;">${meta.title}</div>
          <div style="font-family:'VT323';font-size:1rem;color:#5a2a0f;margin-bottom:0.75rem;">${meta.copy}</div>
          <div class="unlock-tree-grid mastery-tree" data-tree-connections style="--mastery-lanes:${lanes};">${nodes}</div>
        </section>`;
    }).join("");
    const head = header || ["PERMANENT BRANCH", "PACK AUTOMATION TREE", "Spend mastery points from opened packs to open more packs, faster."];
    root.innerHTML = `${treeHeader(head[0], head[1], head[2], `${G.packMasteryPoints} MP`)}<div style="display:grid;gap:0.75rem;">${sections}</div>`;
    drawTreeConnections(root);
  }

  function renderClauseTree(root) {
    const active = new Set(activeRunTerms());
    const available = G.week >= TERMS_START_WEEK;
    const nodes = Object.entries(RUN_TERM_DEFS).map(([key, term]) => treeNode(active.has(key) ? "owned" : available ? "available" : "locked", term.bad ? "PRESSURE" : "ANGLE", term.name, active.has(key) ? term.desc : available ? "Not filed in this run." : `Unlocks week ${TERMS_START_WEEK}.`, "")).join("");
    root.innerHTML = `${treeHeader("RUN RULES", "RAYMOND'S CLAUSE TREE", "Three clauses are filed into each run. Green angles help; red pressure changes the rules against you.", `${active.size}/3 ACTIVE`)}<div class="unlock-tree-grid clause-tree-grid">${nodes}</div>`;
  }

  // ---- COUNTER screen ----
  let counterIdleSprite = null;
  screensCtl.registerScreen("counter", {
    validStates: ["counter"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `
        <div class="table-bg" style="min-height:70vh;padding:1.125rem;">
          <div class="grid-paper pixel-border" style="max-width:61.25rem;margin:0 auto;padding:1.125rem;position:relative;overflow:hidden;">
            <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;align-items:center;">
              <div style="font-family:'Press Start 2P';font-size:0.875rem;color:#1a0f08;">RAYMOND'S FOLDING TABLE</div>
              <div id="counter-stats-line" style="font-family:'VT323';font-size:1.125rem;color:#5a2a0f;"></div>
            </div>
            <div style="margin-top:1.125rem;display:flex;gap:1.125rem;flex-wrap:wrap;align-items:center;justify-content:center;">
              <div style="display:flex;flex-direction:column;gap:0.625rem;align-items:center;">
                <canvas id="counter-sprite" width="256" height="176" role="img" aria-label="Raymond waiting at the penny counter" style="width:16rem;height:11rem;"></canvas>
                <div class="pack-picker">
                  <button id="pack-prev" class="pack-nav" aria-label="Previous penny roll pack">◀</button>
                  <div id="pack-card" class="pixel-border" style="width:19rem;padding:0.625rem;text-align:center;color:#f4e4bc;">
                    <span id="pack-owned" class="pack-owned" aria-label="Packs owned">0</span>
                    <div id="pack-name" style="font-family:'Press Start 2P';font-size:0.625rem;text-shadow:0.125rem 0.125rem 0 #000;"></div>
                    <div id="pack-count" style="font-family:'VT323';font-size:1.25rem;margin-top:0.25rem;text-shadow:0.0625rem 0.0625rem 0 #000;"></div>
                    <div id="pack-lock" style="display:none;font-family:'Press Start 2P';font-size:0.4375rem;line-height:1.6;margin-top:0.25rem;color:#ffd166;text-shadow:0.0625rem 0.0625rem 0 #000;"></div>
                    <div id="pack-mastery" class="pack-mastery"></div>
                    <div id="pack-desc" style="font-family:'VT323';font-size:1rem;opacity:.9;margin-top:0.25rem;min-height:2.6em;text-shadow:0.0625rem 0.0625rem 0 #000;"></div>
                  </div>
                  <button id="pack-next" class="pack-nav" aria-label="Next penny roll pack">▶</button>
                </div>
                <div style="display:flex;gap:0.5rem;flex-wrap:wrap;justify-content:center;">
                  <button id="btn-buy-pack"></button>
                  <button id="btn-buy-box" style="display:none;background:#8d5a2b;color:#f4e4bc;"></button>
                  <button id="btn-crack" style="background:var(--accent);color:white;"></button>
                  <button id="btn-copper-god" style="display:none;background:#ffd166;color:#1a0f08;">COPPER IS HIS GOD !!!</button>
                  <button id="btn-end-day" style="background:#1a0f08;color:#f4e4bc;">END DAY ${icon("moon")}</button>
                </div>
              </div>
            </div>
          </div>
        </div>`;
      s.el.querySelector("#pack-prev").addEventListener("click", () => cyclePack(-1));
      s.el.querySelector("#pack-next").addEventListener("click", () => cyclePack(1));
      s.el.querySelector("#btn-buy-pack").addEventListener("click", () => buyPack(selPack));
      s.el.querySelector("#btn-buy-box").addEventListener("click", () => buyPackBox(selPack));
      s.el.querySelector("#btn-crack").addEventListener("click", () => crackRoll(selPack));
      s.el.querySelector("#btn-copper-god").addEventListener("click", () => copperGodOpen(selPack));
      s.el.querySelector("#btn-end-day").addEventListener("click", endDay);
      return s;
    },
    show() {
      renderCounter();
      if (!G.settings.tutorialSeen) showTutorial();
    },
    hide() { if (counterIdleSprite) { counterIdleSprite.stop(); counterIdleSprite = null; } },
  });

  const TUTORIAL_STEPS = [
    [`${icon("bear")} RAYMOND'S COPPER PLAY`, "The government stopped printing pennies, so Raymond is obsessed with copper cents like his nose candy habit. Banks still hand them out at face value. Old copper can sell for more than one cent."],
    [`${icon("pack")} BANK ROLLS`, `Buy penny rolls for <b>$0.50</b> and crack them open. Cracking a Copper Gold roll costs <b>${COPPER_GOLD_ENERGY}${icon("energy")}</b>. Other roll types show their own energy cost. When you're out of energy, END DAY and start fresh.`],
    [`${icon("penny")} READING PENNIES`, "Every penny has a Year, Grade, one or more Marks, an Authenticator and market Demand. Read them one by one, or hit <b>COLLECT ALL</b> to skip ahead."],
    [`${icon("cash")} COPPER SPREAD`, "You pay the bank one cent per penny. Raymond sells the copper, key dates, marks, and hype for more. Bad rolls can flop; hot copper turns trash into margin."],
    [`${icon("house")} RAYMOND'S GOAL`, `Raymond sets a weekly copper haul goal, then takes his cut at week's end. Miss it and the shortfall becomes debt you can repay with cash or Red Pennies ${icon("redpenny2")}.`],
    [`${icon("redpenny2")} RED PENNIES`, "Rare finds worth $1 each. They boost all penny values, survive resets, and buy special stuff in the shop. Raymond says he can't take these. Mostly."],
  ];

  function showTiredModal(packKey) {
    if (document.querySelector(".modal-wrap")) return;
    play("thud");
    const pk = PACKS[packKey] || PACKS.standard;
    const canHalf = G.cash >= drinkCost(HALF_DRINK) && canUseCup();
    const canFull = fullDrinkAvailable() && G.cash >= drinkCost(FULL_DRINK) && canUseCup();
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap";
    wrap.innerHTML = `
      <div class="paper-bg pixel-border" style="padding:1.125rem;max-width:24rem;width:100%;text-align:center;">
        <div>${icon("sleep", "spr-lg")}</div>
        <div style="font-family:'Press Start 2P';font-size:0.75rem;margin-bottom:0.625rem;color:#1a0f08;">TOO TIRED</div>
        <div style="font-family:'VT323';font-size:1.25rem;line-height:1.3;color:#3a2510;">
          <b>${pk.name}</b> needs <b>${packEnergyCost(packKey)}${icon("energy")}</b> — you have <b>${G.energy}${icon("energy")}</b>.<br>Sleep it off, or chug something.
        </div>
        <div style="margin-top:0.875rem;display:grid;gap:0.5rem;">
          <button id="tired-sleep" style="background:#1a0f08;color:#f4e4bc;">END DAY ${icon("moon")}</button>
          ${canHalf ? `<button id="tired-half" style="background:var(--mint);color:#1a0f08;">HALF DRINK — ${fmt$(drinkCost(HALF_DRINK))} · ${G.energy}${icon("energy")} → ${Math.min(currentEnergyMax(), G.energy + drinkEnergy(HALF_DRINK))}${icon("energy")}</button>` : ``}
          ${canFull ? `<button id="tired-full" style="background:#00c97d;color:#1a0f08;">FULL DRINK — ${fmt$(drinkCost(FULL_DRINK))} · ${G.energy}${icon("energy")} → ${Math.min(currentEnergyMax(), G.energy + drinkEnergy(FULL_DRINK))}${icon("energy")}</button>` : ``}
          <button id="tired-cancel">KEEP BROWSING</button>
        </div>
      </div>`;
    overlayRoot.appendChild(wrap);
    wrap.querySelector("#tired-sleep").addEventListener("click", () => { wrap.remove(); endDay(); });
    const drink = (full) => {
      wrap.remove();
      if (!buyDrink(full)) return;
      if (G.energy >= packEnergyCost(packKey)) crackRoll(packKey); // auto-retry the crack they wanted
      else showTiredModal(packKey);
    };
    const dh = wrap.querySelector("#tired-half");
    if (dh) dh.addEventListener("click", () => drink(false));
    const df = wrap.querySelector("#tired-full");
    if (df) df.addEventListener("click", () => drink(true));
    wrap.querySelector("#tired-cancel").addEventListener("click", () => { wrap.remove(); play("pop"); });
  }

  function showTutorial() {
    if (document.querySelector(".modal-wrap")) return;
    let step = 0;
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap";
    const render = () => {
      const [title, body] = TUTORIAL_STEPS[step];
      const last = step === TUTORIAL_STEPS.length - 1;
      wrap.innerHTML = `
        <div class="paper-bg pixel-border" style="padding:1.125rem;max-width:26rem;width:100%;text-align:center;">
          <div style="font-family:'Press Start 2P';font-size:0.75rem;margin-bottom:0.75rem;color:#1a0f08;">${title}</div>
          <div style="font-family:'VT323';font-size:1.25rem;line-height:1.35;color:#3a2510;text-align:left;">${body.replace("${CRACK_ENERGY}", String(CRACK_ENERGY))}</div>
          <div style="font-family:'Press Start 2P';font-size:0.5rem;margin-top:0.75rem;opacity:.6;">${step + 1} / ${TUTORIAL_STEPS.length}</div>
          <div style="margin-top:0.875rem;display:flex;gap:0.5rem;justify-content:center;">
            <button id="tut-skip">SKIP</button>
            <button id="tut-next" style="background:var(--accent);color:white;">${last ? `LET'S GO ${icon("hammer")}` : "NEXT ▶"}</button>
          </div>
        </div>`;
      wrap.querySelector("#tut-skip").addEventListener("click", done);
      wrap.querySelector("#tut-next").addEventListener("click", () => {
        play("pop");
        if (last) done(); else { step += 1; render(); }
      });
    };
    const done = () => {
      wrap.remove();
      G.stats = normalizeStats(G.stats);
      G.stats.tutorialCompletionsThisRun += 1;
      G.settings.tutorialSeen = true;
      checkAchievements(true);
      scheduleSave();
    };
    render();
    overlayRoot.appendChild(wrap);
  }

  function renderCounter() {
    const scr = screensCtl.screens.counter; if (!scr || !scr.container) return;
    const el = scr.container.el;
    const avg = G.totalOpened > 0
      ? Math.round(colCache.valueSum / Math.max(1, Math.floor(G.totalOpened / ROLL_SIZE) || 1))
      : 0;
    el.querySelector("#counter-stats-line").textContent = `Total Opened: ${G.totalOpened} • Avg Roll: ${fmt$(avg)}`;
    const avail = availablePacks();
    if (!avail.includes(selPack)) selPack = avail[0] || "standard";
    // Week 1 has only Copper Gold: arrows that cycle back to the same pack are
    // dead controls, so the carousel only appears once there's somewhere to go.
    const carousel = avail.length > 1;
    el.querySelector("#pack-prev").style.display = carousel ? "" : "none";
    el.querySelector("#pack-next").style.display = carousel ? "" : "none";
    const pk = PACKS[selPack] || PACKS.standard;
    const owned = G.packs[selPack] || 0;
    el.querySelector("#pack-card").style.background = `linear-gradient(135deg, ${pk.colors[0]}, ${pk.colors[1]})`;
    el.querySelector("#pack-name").textContent = pk.name;
    const ownedBadge = el.querySelector("#pack-owned");
    ownedBadge.textContent = String(owned);
    ownedBadge.classList.toggle("empty", owned <= 0);
    el.querySelector("#pack-count").innerHTML = `${pk.size} pennies • ${packEnergyCost(selPack)}${icon("energy")} to crack`;
    const masteryOpened = Math.max(0, Number(G.packMastery && G.packMastery[selPack]) || 0);
    const masteryLevel = earnedPackMasteryLevel(selPack);
    const trainedLevel = packMasteryInvestmentLevel(selPack);
    const nextMastery = PACK_MASTERY_THRESHOLDS[masteryLevel];
    const previousTarget = masteryLevel ? PACK_MASTERY_THRESHOLDS[masteryLevel - 1] : 0;
    const masteryPct = nextMastery ? Math.min(100, ((masteryOpened - previousTarget) / (nextMastery - previousTarget)) * 100) : 100;
    el.querySelector("#pack-mastery").innerHTML = `<div><span>MASTERY ${masteryLevel}/4${trainedLevel ? ` + ${trainedLevel} TRAINED` : ""}${masteryLevel ? ` · ${PACK_MASTERY_NAMES[masteryLevel - 1]}` : ""}</span><span>${nextMastery ? `${masteryOpened}/${nextMastery}` : `${masteryOpened} OPENED`}</span></div><i><b style="width:${masteryPct}%"></b></i>`;
    el.querySelector("#pack-card").dataset.mastery = String(masteryLevel);
    el.querySelector("#pack-desc").textContent = pk.desc;
    const buy = el.querySelector("#btn-buy-pack");
    const cost = packCost(selPack);
    const packMoney = packCurrency(selPack);
    const priceLabel = packMoney === "red" ? `${icon("redpenny2")} ${cost}` : fmt$(cost);
    const affordable = packMoney === "red" ? G.redPennies >= cost : G.cash >= cost;
    const packAvailable = selPack !== "red" || redPackAvailable();
    const unlocked = packUnlocked(selPack);
    const sample = packSampleOffered(selPack);
    const lock = el.querySelector("#pack-lock");
    lock.innerHTML = sample
      ? "FREE SAMPLE — ONE PER RUN, YOURS FOR UNLOCKING THIS PACK"
      : !unlocked ? `LOCKED — ${escapeHtml(packLockLabel(selPack))}` : "";
    lock.style.display = sample || !unlocked ? "" : "none";
    const buyingLocked = packBuyingLocked();
    const canBuy = unlocked && affordable && packAvailable && !buyingLocked;
    buy.innerHTML = sample
      ? `${icon("pack")} CLAIM FREE SAMPLE`
      : buyingLocked ? "BUYING LOCKED — NEVER WORK AGAIN"
      : !unlocked ? "LOCKED"
      : selPack === "red" && !packAvailable ? `BUY — ${escapeHtml(redPackCooldownLabel())}`
      : `BUY — ${priceLabel}`;
    buy.disabled = !sample && !canBuy;
    buy.title = !sample && buyingLocked ? "NEVER WORK AGAIN permanently locked pack buying. Free packs can still be opened."
      : !sample && !unlocked ? packLockLabel(selPack) : "";
    buy.style.background = (sample || canBuy) ? "var(--copper)" : "";
    buy.style.color = (sample || canBuy) ? "white" : "";
    const crack = el.querySelector("#btn-crack");
    const tooTired = owned > 0 && G.energy < packEnergyCost(selPack);
    // When too tired the CRACK button stays clickable (it opens the TOO TIRED
    // modal that offers END DAY / drinks), but say so plainly so it doesn't read
    // as a dead button.
    crack.innerHTML = tooTired ? `${icon("sleep")} TOO TIRED — needs ${packEnergyCost(selPack)}${icon("energy")}` : `CRACK ${icon("hammer")} (${owned})`;
    crack.disabled = owned <= 0;
    crack.title = tooTired ? "Out of energy — END DAY to refill, or grab a drink." : "";
    crack.style.background = tooTired ? "#5a2a0f" : "var(--accent)";
    crack.style.opacity = tooTired ? "0.85" : "1";
    const buyBox = el.querySelector("#btn-buy-box");
    const bulkQty = boxBulkSize();
    const canBox = bulkQty > 0 && unlocked && !sample && !buyingLocked && packCurrency(selPack) === "cash";
    buyBox.style.display = canBox ? "" : "none";
    if (canBox) {
      const bulkPrice = boxBulkCost(selPack, bulkQty);
      buyBox.textContent = `BUY BOX ×${bulkQty} — ${fmt$(bulkPrice)}`;
      buyBox.disabled = G.cash < bulkPrice;
      buyBox.title = `${Math.round(BOX_BULK_DISCOUNT * 100)}% off vs ${fmt$(packCost(selPack) * bulkQty)}`;
    }
    const god = el.querySelector("#btn-copper-god");
    god.style.display = packMasteryUpgradeLevel("copperGod") > 0 && !buyingLocked && packCurrency(selPack) === "cash" ? "" : "none";
    god.disabled = G.energy < packEnergyCost(selPack) || G.cash < cost;
    // Nudge the player toward END DAY whenever nothing they own is crackable OR
    // the selected pack is too pricey in energy to crack right now.
    const cheapest = minimumOwnedPackEnergy();
    const endDayBtn = el.querySelector("#btn-end-day");
    const nudgeEndDay = tooTired || G.energy < cheapest;
    endDayBtn.style.animation = nudgeEndDay ? "rollShake 0.8s infinite" : "";
    endDayBtn.innerHTML = nudgeEndDay ? `END DAY ${icon("moon")} (refill ${icon("energy")})` : `END DAY ${icon("moon")}`;

    if (counterIdleSprite && counterIdleSprite.pack !== selPack) { counterIdleSprite.stop(); counterIdleSprite = null; }
    if (!counterIdleSprite) {
      counterIdleSprite = playSprite(el.querySelector("#counter-sprite"), { from: 0, to: 3, fps: selPack === "lucky" ? 8 : 6, loop: true, sheet: getRollSheet(selPack) });
      counterIdleSprite.pack = selPack;
    }
  }

  // ---- OPEN screen ----
  let stampTimer = null, valueAnimToken = 0, advanceTimer = null;
  screensCtl.registerScreen("open", {
    validStates: ["open"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `
        <div class="table-bg" style="min-height:72vh;padding:0.875rem;position:relative;overflow:hidden;">
          <div id="open-empty" style="max-width:35rem;margin:3.75rem auto;text-align:center;display:none;">
            <div style="font-family:'Press Start 2P';font-size:0.875rem;margin-bottom:0.875rem;color:#1a0f08;">NO ROLL CRACKED</div>
            <button id="btn-go-counter" style="background:var(--accent);color:white;">GO TO COUNTER</button>
          </div>

          <div id="open-crack" style="display:none;text-align:center;padding:2.5rem 0;">
            <div id="crack-title" class="crack-wave"></div>
            <canvas id="crack-sprite" width="384" height="264" role="img" aria-label="Animated penny roll opening" style="width:24rem;height:16.5rem;max-width:92vw;"></canvas>
          </div>

          <div id="open-active" style="max-width:56.25rem;margin:0 auto;position:relative;display:none;">
            <div style="display:flex;justify-content:center;margin-bottom:0.625rem;">
              <div id="open-roll-chip" class="roll-rect open-roll-chip"></div>
            </div>
            <div class="paper-bg pixel-border cards-3d" style="display:flex;gap:1.125rem;padding:1rem;flex-wrap:wrap;position:relative;min-height:20rem;">
              <div style="display:flex;flex-direction:column;align-items:center;gap:0.625rem;min-width:12.5rem;flex:0 0 auto;">
                <div class="pcard" id="pcard">
                  <div class="holo"></div>
                  <div class="penny-circle" id="penny-face"></div>
                  <div class="shine"></div>
                  <div id="key-badge" style="display:none;position:absolute;top:-0.375rem;right:-0.375rem;background:var(--accent);color:white;font-family:'Press Start 2P';font-size:0.4375rem;padding:0.25rem 0.375rem;border:0.125rem solid #000;">KEY!</div>
                </div>
                <div id="base-line" style="font-family:'Press Start 2P';font-size:0.5rem;background:#1a0f08;color:white;padding:0.375rem 0.5rem;"></div>
                <div id="gold-line" style="display:none;font-family:'Press Start 2P';font-size:0.6875rem;color:var(--accent);animation:casinoPop 400ms ease-out;">COPPER GOLD!!!</div>
                <div id="sad-line" style="display:none;font-family:'VT323';font-size:1.25rem;color:#8d5a2b;">*sad thunk*</div>
              </div>

              <div style="flex:1;min-width:16.25rem;color:#1a0f08;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.625rem;flex-wrap:wrap;">
                  <div>
                    <div id="p-year" style="font-family:'Press Start 2P';font-size:1.375rem;line-height:1.1;"></div>
                    <div id="p-mintline" style="font-family:'VT323';font-size:1.125rem;color:#5a2a0f;"></div>
                  </div>
                  <div id="p-sofar" style="font-family:'Press Start 2P';font-size:0.625rem;background:#1a0f08;color:white;padding:0.375rem 0.5rem;"></div>
                </div>
                <div style="margin-top:0.75rem;display:grid;grid-template-columns:1fr;gap:0.5rem;">
                  <div class="pixel-border" style="background:#fff;padding:0.5rem;position:relative;overflow:hidden;">
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                      <span style="font-family:'Press Start 2P';font-size:0.5625rem;">GRADE</span>
                      <span id="p-grademult" style="font-family:'Press Start 2P';font-size:0.5625rem;color:#fff;background:#1a0f08;padding:0.125rem 0.375rem;"></span>
                    </div>
                    <div style="display:flex;align-items:center;gap:0.625rem;margin-top:0.375rem;position:relative;height:1.75rem;">
                      <span id="p-gradename" style="font-family:'VT323';font-size:1.375rem;"></span>
                      <span id="p-stamp" style="display:none;font-family:'Press Start 2P';font-size:0.6875rem;color:white;background:#1a0f08;padding:0.25rem 0.5rem;transform:rotate(-12deg);animation:stampSlam 220ms ease-out;position:absolute;left:8.125rem;top:-0.125rem;"></span>
                    </div>
                    <div id="p-gradeflavor" style="font-family:'VT323';font-size:1rem;opacity:.8;margin-top:0.25rem;"></div>
                  </div>
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;">
                    <div class="pixel-border" style="background:#fff;padding:0.5rem;">
                      <div style="font-family:'Press Start 2P';font-size:0.5rem;">COIN MARKS</div>
                      <div id="p-error" style="font-family:'VT323';font-size:1.125rem;margin-top:0.25rem;"></div>
                    </div>
                    <div class="pixel-border" style="background:#fff;padding:0.5rem;">
                      <div style="font-family:'Press Start 2P';font-size:0.5rem;">AUTH</div>
                      <div id="p-auth" style="font-family:'VT323';font-size:1rem;margin-top:0.25rem;line-height:1.1;"></div>
                    </div>
                  </div>
                  <div class="pixel-border" style="background:#fff;padding:0.5rem;">
                    <div style="display:flex;justify-content:space-between;">
                      <span style="font-family:'Press Start 2P';font-size:0.5rem;">MARKET DEMAND</span>
                      <span id="p-demandnum" style="font-family:'Press Start 2P';font-size:0.5rem;"></span>
                    </div>
                    <div class="demand-bar" style="margin-top:0.375rem;"><div id="p-demandfill" class="demand-fill"></div></div>
                  </div>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:0.625rem;flex-wrap:wrap;margin-top:0.25rem;">
                    <div style="font-family:'Press Start 2P';font-size:0.625rem;display:flex;align-items:baseline;gap:0.5rem;flex-wrap:wrap;">
                      <span style="opacity:.7;">THIS PENNY</span>
                      <span id="p-final" style="font-size:1.75rem;"></span>
                      <span id="p-jackpot" style="display:none;font-size:0.625rem;background:var(--accent);color:white;padding:0.125rem 0.375rem;">JACKPOT</span>
                    </div>
                    <div style="display:flex;gap:0.5rem;">
                      <button id="btn-princess-mark" style="display:none;background:#ff8fcb;color:#1a0f08;">PRINCESS MARK</button>
                      <button id="btn-keep" style="background:var(--mint);min-width:5.625rem;">Next ▶</button>
                      <button id="btn-collect-all" style="background:var(--copper);color:white;">COLLECT ALL ▶▶</button>
                      <button id="btn-open-endday" style="display:none;background:#1a0f08;color:#f4e4bc;">END DAY ${icon("moon")}</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="tally" id="live-tally"></div>
          </div>
        </div>`;
      s.el.querySelector("#btn-go-counter").addEventListener("click", () => gsm.setState("counter"));
      s.el.querySelector("#btn-keep").addEventListener("click", keepCurrent);
      s.el.querySelector("#btn-collect-all").addEventListener("click", collectAllAndContinue);
      s.el.querySelector("#btn-princess-mark").addEventListener("click", showPrincessMarkPicker);
      // Collect the rest of the roll, skip the summary modal entirely, end the day.
      s.el.querySelector("#btn-open-endday").addEventListener("click", () => {
        if (G.openRoll && G.openRoll.phase === "reveal") collectAllAndContinue(false);
        endDay();
      });
      attachTilt(s.el.querySelector("#pcard"));
      return s;
    },
    show() { renderOpen(); },
    hide() { clearTimeout(advanceTimer); clearTimeout(stampTimer); },
  });

  function openEls() {
    const el = screensCtl.screens.open.container.el;
    return {
      el,
      empty: el.querySelector("#open-empty"),
      crack: el.querySelector("#open-crack"),
      active: el.querySelector("#open-active"),
    };
  }

  function renderOpen() {
    const scr = screensCtl.screens.open; if (!scr || !scr.container) return;
    const { empty, crack, active } = openEls();
    const roll = G.openRoll;
    empty.style.display = !roll ? "block" : "none";
    crack.style.display = roll && roll.phase === "crack" ? "block" : "none";
    active.style.display = roll && roll.phase === "reveal" ? "block" : "none";
    if (roll && roll.phase === "crack") startCrackAnimation();
    else if (roll && roll.phase === "reveal") renderCurrentPenny();
  }

  // "CRACKING…" as individual letters so each can bounce on its own delay,
  // producing a wave that travels across the word.
  function paintCrackTitle() {
    const title = openEls().el.querySelector("#crack-title");
    if (!title || title.dataset.built === "1") return;
    const word = "CRACKING\u2026";
    title.innerHTML = [...word]
      .map((ch, i) => `<span style="animation-delay:${(i * 0.07).toFixed(2)}s;">${ch}</span>`)
      .join("");
    title.dataset.built = "1";
  }

  let crackPlaying = false;
  function startCrackAnimation() {
    if (crackPlaying) return;
    crackPlaying = true;
    paintCrackTitle();
    const canvas = openEls().el.querySelector("#crack-sprite");
    const packKey = G.openRoll ? G.openRoll.pack : "standard";
    const spr = PACK_SPRITES[packKey] || PACK_SPRITES.standard;
    play("pop");
    playSprite(canvas, {
      from: 0, to: SPR.frames - 1, fps: packKey === "certified" ? 10 : packKey === "lucky" ? 16 : 13, sheet: getRollSheet(packKey),
      onFrame(f) {
        if (f === 4) play("crack");
        if (f === 7) { play("crack"); shake(); burstAtEl(canvas, { count: 30, color: spr.coin, speed: 200 }); burstAtEl(canvas, { count: 12, color: spr.spark, speed: 140, size: 4 }); }
      },
      onDone() {
        crackPlaying = false;
        if (!G.openRoll) return;
        G.openRoll.phase = "reveal";
        revealPenny(0);
        renderOpen();
      },
    });
  }

  function revealPenny(index) {
    const roll = G.openRoll; if (!roll) return;
    roll.index = index;
    G.current = roll.pennies[index];
    const payoutValue = finalPennyValue(G.current);
    if (payoutValue > 60) {
      play("jackpot"); shake();
      copperExplosion(openEls().el.querySelector("#pcard"));
    } else if (G.current.value <= 1) {
      play("thud");
    } else {
      play("pop");
    }
    renderCurrentPenny();
  }

  function usePrincessDollarMark(markValue) {
    const roll = G.openRoll;
    if (!roll || roll.phase !== "reveal" || !G.current || roll.princessUsed || !hasWalletDollar("princess")) return false;
    if (!addPennyMark(G.current, markValue)) return false;
    roll.princessUsed = true;
    balanceSmudgeRoll(roll.pennies);
    play("win");
    toast(`Princess Dollar added ${markDefinition(markValue).name}.`);
    scheduleSave();
    renderCurrentPenny();
    return true;
  }

  function showPrincessMarkPicker() {
    const roll = G.openRoll;
    if (!roll || roll.princessUsed || !G.current || !hasWalletDollar("princess")) return;
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap princess-mark-modal";
    wrap.innerHTML = `
      <div class="paper-bg pixel-border princess-mark-picker">
        <div class="princess-mark-head"><div><span>PRINCESS DOLLAR</span><h2>CHOOSE ONE FREE MARK</h2></div><button data-princess-close>×</button></div>
        <p>This mark goes on the penny currently on Raymond's table. One choice per pack.</p>
        <div class="princess-mark-grid">${bonusMarkPool().map((mark) => `<button data-princess-mark="${escapeHtml(mark.name)}"><b>${escapeHtml(mark.name)}</b><small>${mark.bonus === 1 ? "SPECIAL" : `${mark.bonus}x base`}</small></button>`).join("")}</div>
      </div>`;
    overlayRoot.appendChild(wrap);
    wrap.querySelector("[data-princess-close]").addEventListener("click", () => wrap.remove());
    wrap.addEventListener("click", (event) => {
      if (event.target === wrap) { wrap.remove(); return; }
      const button = event.target.closest("[data-princess-mark]");
      if (!button) return;
      if (usePrincessDollarMark(button.dataset.princessMark)) wrap.remove();
    });
  }

  function renderCurrentPenny() {
    const p = G.current, roll = G.openRoll;
    if (!p || !roll) return;
    const el = openEls().el;
    const finalValue = finalPennyValue(p);

    const chip = el.querySelector("#open-roll-chip");
    const chipPack = PACKS[roll.pack] || PACKS.standard;
    // The pack gradient is the chip's identity, but every pack has a light stop,
    // so white text directly on it is unreadable. Put the label on a dark inset
    // plate instead: the gradient becomes a frame, contrast is guaranteed.
    chip.innerHTML = `<span class="chip-plate"></span>`;
    chip.querySelector(".chip-plate").textContent =
      `${chipPack.name} — PENNY ${roll.index + 1} / ${roll.pennies.length}`;
    chip.style.background = `linear-gradient(135deg, ${chipPack.colors[0]}, ${chipPack.colors[1]})`;
    const face = el.querySelector("#penny-face");
    face.innerHTML = `<div style="transform:rotate(-8deg);">
        <div>${escapeHtml(p.year)}</div>
        <div style="font-size:1rem;margin-top:0.25rem;">${escapeHtml(p.mint || "•")}</div>
        <div style="font-size:0.4375rem;margin-top:0.375rem;opacity:.8;">ONE CENT</div>
      </div>`;
    face.style.animation = "none"; void face.offsetWidth;
    face.style.animation = p.value <= 1 ? "thud 260ms ease-out" : "popIn 420ms cubic-bezier(.2,1.5,.6,1)";
    face.style.background = p.isRed ? "radial-gradient(circle at 30% 30%, #ff9a8a 0%, #cc3322 40%, #661111 100%)" : "";
    el.querySelector("#pcard").classList.toggle("rare", p.isKey || p.isRed || finalValue > 60);
    const badge = el.querySelector("#key-badge");
    badge.style.display = (p.isKey || p.isRed) ? "block" : "none";
    badge.textContent = p.isRed ? "RED!" : "KEY!";
    el.querySelector("#base-line").textContent = `BASE ${p.base}¢ × ${p.rarityMod.toFixed(1)} RARE`;
    el.querySelector("#gold-line").style.display = finalValue > 60 ? "block" : "none";
    el.querySelector("#sad-line").style.display = p.value <= 1 ? "block" : "none";

    el.querySelector("#p-year").textContent = p.year;
    el.querySelector("#p-mintline").textContent = `Mint: ${p.mint || "P (Philly)"} • ${p.isCopper ? "Copper" : "Zinc"}`;
    el.querySelector("#p-sofar").textContent = `ROLL TOTAL: ${fmt$(roll.collectedCents)}`;
    el.querySelector("#p-grademult").textContent = `${p.grade.mult}x`;
    el.querySelector("#p-gradename").textContent = p.grade.name;
    el.querySelector("#p-gradeflavor").textContent = p.grade.flavor;
    const err = el.querySelector("#p-error");
    const marks = pennyMarks(p);
    err.textContent = marks.length ? marks.map((mark) => `${mark.name}${mark.bonus !== 1 ? ` (${mark.bonus}x)` : ""}`).join(" · ") : "None";
    err.style.color = marks.some((mark) => mark.bad) ? "#a05a00" : marks.some((mark) => mark.rare) ? "#7a00ff" : "#1a0f08";
    err.style.animation = (marks.length && marks.some((mark) => !mark.bad)) ? "glitch 0.4s steps(2) infinite" : "";
    el.querySelector("#p-auth").innerHTML = `${p.authenticator.name} <span style="font-family:'Press Start 2P';font-size:0.5rem;">×${p.authenticator.mult}</span>`;
    el.querySelector("#p-demandnum").textContent = `${p.marketDemand.toFixed(2)}x • HYPE ${G.hype.toFixed(2)}x • RED ${redPennyValueMult().toFixed(2)}x`;
    el.querySelector("#p-demandfill").style.width = `${Math.min(100, (p.marketDemand / 1.85) * 100)}%`;

    // stamp slam (delayed, with sound)
    const stamp = el.querySelector("#p-stamp");
    stamp.style.display = "none";
    clearTimeout(stampTimer);
    stampTimer = setTimeout(() => {
      stamp.textContent = p.grade.name.toUpperCase();
      stamp.style.border = `0.1875rem solid ${p.grade.color}`;
      stamp.style.background = p.grade.color === "#ff4444" ? "#ff4444" : "#1a0f08";
      stamp.style.display = "inline-block";
      play("stamp");
    }, 300);

    // count-up value animation
    const finalEl = el.querySelector("#p-final");
    finalEl.style.color = finalValue > 60 ? "var(--accent)" : "#1a0f08";
    el.querySelector("#p-jackpot").style.display = finalValue > 100 ? "inline-block" : "none";
    const token = ++valueAnimToken;
    const t0 = performance.now(), dur = 620;
    (function step(t) {
      if (token !== valueAnimToken) return;
      const k = Math.min(1, (t - t0) / dur);
      finalEl.textContent = fmt$(Math.floor((1 - Math.pow(1 - k, 3)) * finalValue));
      if (k < 1) requestAnimationFrame(step);
    })(t0);

    el.querySelector("#btn-keep").disabled = false;
    const princess = el.querySelector("#btn-princess-mark");
    if (princess) {
      const available = hasWalletDollar("princess") && !roll.princessUsed;
      princess.style.display = available ? "inline-block" : "none";
      princess.disabled = !available;
    }
    // When the player is out of energy to crack any owned pack, surface an END DAY
    // button on the card itself (to the right of collect) instead of routing them
    // through the TOO TIRED modal afterward. Collecting the current roll stays
    // free, so Next / Collect All remain active to finish it.
    const outOfEnergy = G.energy < minimumOwnedPackEnergy();
    const endBtn = el.querySelector("#btn-open-endday");
    if (endBtn) endBtn.style.display = outOfEnergy ? "inline-block" : "none";
    renderLiveTally();
  }

  function renderLiveTally() {
    const roll = G.openRoll; if (!roll) return;
    const box = openEls().el.querySelector("#live-tally");
    if (!roll.collected.length) { box.innerHTML = ""; return; }
    const b = computeBreakdown(roll.collected);
    const parts = [];
    for (const g of GRADES) {
      if (b.byGrade[g.name]) parts.push(`<span class="t" style="border-color:${g.color}">${g.name === "GOD DAMN IT GOD DAMN IT" ? "CURSED" : g.name.toUpperCase()} ×${b.byGrade[g.name]}</span>`);
    }
    if (b.errors) parts.push(`<span class="t" style="border-color:#7a00ff">MARKED PENNIES ×${b.errors}</span>`);
    if (b.keys.length) parts.push(`<span class="t" style="border-color:var(--accent)">KEYS ×${b.keys.length}</span>`);
    box.innerHTML = parts.join("");
  }

  // ---- collect / advance ----
  // Keep the live collection at the same size the save can hold, so the count in
  // the COLLECTION tab is the count that survives a reload.
  function trimCollection() {
    if (G.collection.length > COLLECTION_MAX) G.collection.length = COLLECTION_MAX;
  }

  function collectPenny(p, batch = null) {
    const v = finalPennyValue(p);
    const kept = Object.assign({}, p, { value: v, collectedValue: v });
    if (!batch) G.stats = normalizeStats(G.stats);
    G.cash += v;
    if (v > G.bestFind) G.bestFind = v;
    // First "wow" find (>= $5) of this install — the moment we want to correlate
    // with retention. Fires once; BIG_FIND_CENTS is the same feel-good threshold.
    const BIG_FIND_CENTS = 500;
    if (v >= BIG_FIND_CENTS && !G.stats.firstBigFindTracked) {
      G.stats.firstBigFindTracked = true;
      track("first_big_find", { cents: v, year: p.year || "", key: !!p.isKey, red: !!p.isRed });
    }
    G.totalOpened += 1;
    const foundSmudge = pennyHasMark(p, ERROR_SMUDGE);
    if (foundSmudge) {
      G.smudgeLastSeen = { week: G.week, day: G.day };
    }
    if (packMasteryUpgradeHas("coffeeRaymond6") && G.openRoll && (G.openRoll.collected.length + 1) % 6 === 0) {
      grantFreeCoffee("six in the pack", true);
    }
    if (p.isRed) {
      G.redPennies += 1;
      G.stats.redPenniesFound += 1;
      if (batch) batch.red += 1;
      else toast(`${icon("redpenny2")} RED PENNY! Worth ${fmt$(v)} — and Raymond can't take these.`, { html: true });
    }
    // Lawsuit pennies carry a negative value; don't let a loss drag lifetime
    // totals back below thresholds the player has already crossed.
    G.lifetimeEarned += Math.max(0, v);
    G.stats.totalEarnedCents += Math.max(0, v);
    G.stats.uniquePennyTypesLifetime[pennyTypeKey(kept)] = true;
    G.weekStats.earned += v;
    G.weekStats.opened += 1;
    if (p.isKey) G.weekStats.keys += 1;
    if (pennyMarkCount(p) > 0) G.weekStats.errors += 1;
    if (foundSmudge) G.weekStats.smudges = Math.max(0, Number(G.weekStats.smudges) || 0) + 1;
    if (v > G.weekStats.best) G.weekStats.best = v;
    if (G.crewUnlocked && pipeRng.random() < PIPE_FIND_CHANCE * (p.isCopper ? 1.35 : 1) * (p.isKey ? 2 : 1)) {
      G.pipes += 1;
      if (batch) batch.pipes += 1;
      else toast(`${icon("pipe")} Copper pipe found.`, { html: true });
    }
    if (batch) batch.collected.push(kept);
    else { G.collection.unshift(kept); trimCollection(); }
    recordPennypedia(kept);
    colCache.apply(kept, 1);
    if (batch) batch.setDeltas.push({ cardId: setCardIdFor(p), count: 1 });
    else {
      G.setCounts = collectionModel.applyDelta(G.setCounts, [{ cardId: setCardIdFor(p), count: 1 }]);
      refreshAlbumCompletion(true);
      checkAchievements(true);
    }
    return kept;
  }

  function keepCurrent() {
    const roll = G.openRoll;
    if (!roll || !G.current || roll.phase !== "reveal") return;
    const el = openEls().el;
    el.querySelector("#btn-keep").disabled = true;
    const kept = collectPenny(G.current);
    roll.collected.push(kept);
    roll.collectedCents += kept.value;
    play("cash");
    burstAtEl(el.querySelector("#pcard"), { count: 14, color: "#00ff9d", speed: 150 });
    renderTopbar(); renderTabs(); scheduleSave();

    const next = roll.index + 1;
    if (next >= roll.pennies.length) { finishRoll(); return; }
    renderLiveTally();
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(() => {
      if (G.openRoll === roll && roll.phase === "reveal") revealPenny(next);
    }, revealDelayMs());
  }

  function collectAllAndContinue(showSummary = true) {
    const roll = G.openRoll;
    if (!roll || roll.phase !== "reveal") return;
    clearTimeout(advanceTimer);
    // Collect current penny + everything still wrapped, in one sweep.
    for (let i = roll.index; i < roll.pennies.length; i++) {
      const kept = collectPenny(roll.pennies[i]);
      roll.collected.push(kept);
      roll.collectedCents += kept.value;
    }
    play("win"); shake(); flash();
    copperExplosion(openEls().el.querySelector("#pcard"));
    renderTopbar(); renderTabs(); scheduleSave();
    finishRoll(showSummary);
  }

  function finishRoll(showSummary = true) {
    const roll = G.openRoll; if (!roll) return;
    roll.phase = "done";
    const packKey = roll.pack;
    const breakdown = computeBreakdown(roll.collected);
    G.openRoll = null; G.current = null;
    if (showSummary) showRollSummary(breakdown, packKey);
    scheduleSave();
  }

  function showRollSummary(b, packKey = selPack) {
    const type = rollTypeFor(b.total);
    const badgeBg = type.includes("Rare") ? "var(--accent)" : type.includes("Good") ? "var(--mint)" : type.includes("Bad") ? "#ff4444" : "#1a0f08";
    const badgeCol = type.includes("Good") ? "#1a0f08" : "white";
    const quip = b.total <= 49 ? "Raymond sighs. Copper is cold today."
      : b.total <= 65 ? "It is technically money."
      : b.total <= 125 ? "Nice haul, kid. Raymond nods approvingly."
      : "RAYMOND SCREAMS. THAT'S COPPER GOLD!";
    const gradeRows = GRADES.filter((g) => b.byGrade[g.name]).map((g) => `
      <div style="display:flex;justify-content:space-between;gap:0.75rem;font-family:'VT323';font-size:1.1875rem;">
        <span style="color:${g.color === "#f4e4bc" ? "#5a2a0f" : g.color};">■</span>
        <span style="flex:1;text-align:left;">${g.name}</span><b>×${b.byGrade[g.name]}</b>
      </div>`).join("");

    const wrap = document.createElement("div");
    wrap.className = "modal-wrap";
    wrap.innerHTML = `
      <div class="paper-bg pixel-border" style="padding:1.125rem;max-width:28.75rem;width:100%;text-align:center;">
        <div style="font-family:'Press Start 2P';font-size:0.875rem;margin-bottom:0.625rem;">ROLL BREAKDOWN</div>
        <div style="font-family:'VT323';font-size:1.5rem;margin-bottom:0.375rem;">Total Value: <b>${fmt$(b.total)}</b> <span style="font-size:1rem;opacity:.7;">(${b.count} pennies)</span></div>
        <div style="display:inline-block;font-family:'Press Start 2P';font-size:0.6875rem;padding:0.375rem 0.625rem;background:${badgeBg};color:${badgeCol};border:0.1875rem solid #000;">${type.toUpperCase()}</div>
        <div style="margin:0.875rem auto 0;max-width:18.75rem;text-align:left;">${gradeRows}</div>
        <div style="font-family:'VT323';font-size:1.1875rem;margin-top:0.5rem;">
          Marked pennies: <b>${b.errors}</b>${b.keys.length ? ` • Key dates: <b style="color:var(--accent)">${b.keys.join(", ")}</b>` : ""}
        </div>
        ${b.best ? `<div style="font-family:'VT323';font-size:1.1875rem;margin-top:0.25rem;">Best penny: <b>${escapeHtml(b.best.year)}${b.best.mint ? " " + escapeHtml(b.best.mint) : ""}</b> — ${fmt$(b.best.collectedValue ?? b.best.value)}</div>` : ""}
        <div style="font-family:'VT323';font-size:1rem;margin-top:0.625rem;opacity:.8;">${quip}</div>
        <div style="margin-top:0.875rem;display:flex;gap:0.5rem;justify-content:center;flex-wrap:wrap;">
          <button id="sum-continue" style="background:var(--accent);color:white;">CONTINUE</button>
          <button id="sum-again" style="background:var(--copper);color:white;">CRACK ANOTHER ${icon("pack")}</button>
          <button id="sum-endday" style="display:none;background:#1a0f08;color:#f4e4bc;">END DAY ${icon("moon")} (refill ${icon("energy")})</button>
        </div>
      </div>`;
    overlayRoot.appendChild(wrap);
    const nextPack = PACKS[packKey] ? packKey : selPack;
    const nextPk = PACKS[nextPack] || PACKS.standard;
    const nextOwned = G.packs[nextPack] || 0;
    const again = wrap.querySelector("#sum-again");
    const tooTired = nextOwned > 0 && G.energy < nextPk.energy;
    again.disabled = nextOwned <= 0;
    again.innerHTML = tooTired ? `CRACK ANOTHER — NEEDS ${nextPk.energy}${icon("energy")}` : `CRACK ANOTHER ${icon("pack")}`;
    again.style.opacity = tooTired ? "0.85" : "1";
    // When they can't afford another crack, surface END DAY right here so the
    // obvious next action isn't a dimmed button that pops yet another modal.
    const endday = wrap.querySelector("#sum-endday");
    const stuck = tooTired || G.energy < nextPk.energy;
    endday.style.display = stuck ? "inline-block" : "none";
    wrap.querySelector("#sum-continue").addEventListener("click", () => { wrap.remove(); play("pop"); gsm.setState("counter"); renderCounter(); });
    again.addEventListener("click", () => { wrap.remove(); crackRoll(nextPack); });
    endday.addEventListener("click", () => { wrap.remove(); endDay(); });
  }

  // ---- actions from counter/shop ----
  let selPack = "standard";
  function availablePacks() {
    // Owned packs stay in the carousel even while locked, otherwise a pack held
    // across a run-term block vanishes and can never be cracked.
    return Object.keys(PACKS).filter((k) => packUnlocked(k) || (G.packs[k] || 0) > 0);
  }
  function cyclePack(dir) {
    const avail = availablePacks();
    const i = Math.max(0, avail.indexOf(selPack));
    selPack = avail[(i + dir + avail.length) % avail.length];
    play("pop");
    renderCounter();
  }

  function buyPack(key) {
    const pk = PACKS[key];
    const cost = pk ? packCost(key) : 0;
    const sample = pk && packSampleOffered(key);
    if (!pk || (!packUnlocked(key) && !sample)) {
      toast(pk ? `${pk.name} is locked — ${packLockLabel(key)}.` : "Unknown pack.");
      return;
    }
    if (sample) {
      G.stats = normalizeStats(G.stats);
      G.stats.packSamplesClaimedThisRun[key] = true;
      G.packs[key] = (G.packs[key] || 0) + 1;
      play("buy"); moneyBurst();
      toast(`${icon("pack")} Sample pack claimed: ${escapeHtml(pk.name)}.`, { html: true });
      renderTopbar(); renderCounter(); scheduleSave();
      return;
    }
    if (packBuyingLocked()) {
      toast("NEVER WORK AGAIN locked pack buying forever. Free packs still arrive.");
      return;
    }
    if (key === "red" && !redPackAvailable()) {
      toast(`${icon("redpenny2")} Red Pack is ${escapeHtml(redPackLimitLabel())}; ${escapeHtml(redPackCooldownLabel())}.`, { html: true });
      return;
    }
    if (packCurrency(key) === "red") {
      if (G.redPennies < cost) return;
      G.redPennies -= cost;
    } else {
      if (G.cash < cost) return;
      G.cash -= cost;
    }
    G.packs[key] = (G.packs[key] || 0) + 1;
    if (key === "red") G.redPackLastBought = { week: G.week, day: G.day };
    play("buy"); moneyBurst();
    renderTopbar(); renderCounter(); scheduleSave();
  }

  // How many packs the current BOX stack ships at once, and what that costs
  // after the bulk discount. Level 0 means no box, so no bulk buy.
  function boxBulkSize() {
    const level = packMasteryUpgradeLevel("box");
    if (level <= 0) return 0;
    return BOX_BULK_TIERS[Math.min(level, BOX_BULK_TIERS.length) - 1];
  }
  function boxBulkCost(key, qty = boxBulkSize()) {
    return Math.max(1, Math.round(packCost(key) * qty * (1 - BOX_BULK_DISCOUNT)));
  }

  function buyPackBox(key) {
    const pk = PACKS[key];
    const qty = boxBulkSize();
    if (!pk || !qty) return;
    if (packBuyingLocked()) { toast("NEVER WORK AGAIN locked pack buying forever."); return; }
    // Bulk buying is a cash-counter convenience; sample claims, red-penny packs
    // and the red cooldown all keep their one-at-a-time rules.
    if (!packUnlocked(key) || packCurrency(key) !== "cash") {
      toast(`${pk ? pk.name : "That pack"} can't be boxed — buy it one at a time.`);
      return;
    }
    const total = boxBulkCost(key, qty);
    if (G.cash < total) {
      toast(`A box of ${qty} ${pk.name} costs ${fmt$(total)}.`);
      return;
    }
    G.cash -= total;
    G.packs[key] = (G.packs[key] || 0) + qty;
    play("buy"); moneyBurst();
    toast(`${icon("pack")} Boxed ×${qty} ${escapeHtml(pk.name)} — ${Math.round(BOX_BULK_DISCOUNT * 100)}% off at ${fmt$(total)}.`, { html: true });
    renderTopbar(); renderCounter(); scheduleSave();
  }

  // RUBBER BANDS: each stack is a flat 8% chance the band holds and the pack
  // survives the open. Uncapped on purpose — 13 stacks is 100% and packs stop
  // being consumed at all, which is the whole point of the node.
  const RUBBER_BAND_SAVE_CHANCE = 0.08;
  function packSaveChance() {
    return Math.max(0, packMasteryUpgradeLevel("rubberBands") * RUBBER_BAND_SAVE_CHANCE);
  }
  // Spend one pack for an open. Returns true when the band held and the pack was
  // NOT consumed, so callers can tell the player they got that open for free.
  function consumePack(key) {
    if (rollRng.chance(packSaveChance())) return true;
    G.packs[key] = Math.max(0, (G.packs[key] || 0) - 1);
    return false;
  }

  function openPackBatch(packKey, requested) {
    const key = PACKS[packKey] ? packKey : "standard";
    const pk = PACKS[key];
    if (G.openRoll && G.openRoll.phase !== "done") return 0;
    const count = Math.max(0, Math.min(
      Math.floor(Number(requested) || 0),
      G.packs[key] || 0,
      Math.floor(G.energy / packEnergyCost(key))
    ));
    if (!count) return 0;
    let total = 0;
    let saved = 0;
    const batch = { collected: [], setDeltas: [], red: 0, pipes: 0 };
    G.stats = normalizeStats(G.stats);
    for (let opened = 0; opened < count; opened += 1) {
      G.energy = normalizeEnergy(G.energy - packEnergyCost(key));
      maybeAutoCoffee(`pack ${PACKS[key].name}`);
      if (consumePack(key)) saved += 1;
      G.weekStats.rolls += 1;
      G.stats = normalizeStats(G.stats);
      G.stats.packTypesOpenedThisRun[key] = true;
      recordPackOpen(key, false);
      const seed = rollRng.int(1, 2 ** 31 - 1);
      const pennies = generateRoll(seed, G.upgrades, key);
      applyPrincessDollarAuto(pennies, seed);
      for (const penny of pennies) total += collectPenny(penny, batch).value;
    }
    // Apply collection-wide work once per batch. Reversing preserves the same
    // newest-first order produced by repeated unshift calls in manual opening.
    G.collection.unshift(...batch.collected.reverse());
    trimCollection();
    G.setCounts = collectionModel.applyDelta(G.setCounts, batch.setDeltas);
    refreshAlbumCompletion(true);
    checkAchievements(true);
    play("win");
    const finds = [
      batch.red ? `${icon("redpenny2")} ${batch.red}` : "",
      batch.pipes ? `${icon("pipe")} ${batch.pipes}` : "",
      saved ? `${icon("pack")} ${saved} saved` : "",
    ].filter(Boolean).join(" · ");
    toast(`${escapeHtml(PACKS[key].name)}: ${count} pack${count === 1 ? "" : "s"} opened for ${fmt$(total)}${finds ? ` · ${finds}` : ""}.`, { html: true });
    scheduleSave(); refreshAll();
    return count;
  }

  function copperGodOpen(key) {
    const pk = PACKS[key];
    if (packBuyingLocked()) return;
    if (!pk || packCurrency(key) !== "cash" || !packUnlocked(key)) return;
    if (G.openRoll && G.openRoll.phase !== "done") return;
    const cost = packCost(key);
    if (!(cost > 0) || !(packEnergyCost(key) > 0)) return;
    const count = Math.min(Math.floor(G.cash / cost), Math.floor(G.energy / packEnergyCost(key)));
    if (count <= 0) return;
    G.cash -= count * cost;
    G.packs[key] = (G.packs[key] || 0) + count;
    openPackBatch(key, count);
  }

  function processPackMasteryDaily() {
    if (G.openRoll && G.openRoll.phase !== "done") return;
    if (packMasteryUpgradeLevel("uber") > 0 && G.energy >= packEnergyCost("standard")) {
      G.packs.standard = (G.packs.standard || 0) + 1;
      openPackBatch("standard", 1);
    }
    // These are "arrives pre-opened" perks, so grant only what today's energy can
    // actually crack. Handing over the full stack and letting openPackBatch cap
    // itself would strand the remainder as free unopened packs in inventory — a
    // cash-free stockpile the player never bought.
    const grantAndOpen = (key, wanted) => {
      const perPack = packEnergyCost(key);
      const affordable = perPack > 0 ? Math.floor(G.energy / perPack) : 0;
      const count = Math.max(0, Math.min(wanted, affordable));
      if (count <= 0) return;
      G.packs[key] = (G.packs[key] || 0) + count;
      openPackBatch(key, count);
    };
    // PRE OPEN stacks on top of UBER's single pack rather than replacing it.
    const preOpenStacks = packMasteryUpgradeLevel("preOpen");
    if (preOpenStacks > 0) {
      grantAndOpen("standard", preOpenStacks * (PACK_MASTERY_UPGRADES.preOpen.freeStandardPerStack || 0));
    }
    // SUPPLIER ON SPEED DIAL: the type is rolled once per day, so a stack is a
    // real gamble on which pack shows up rather than an average across all of them.
    const anyStacks = packMasteryUpgradeLevel("anyPackOpen");
    if (anyStacks > 0) {
      const pool = Object.keys(PACKS).filter((k) => packCurrency(k) === "cash" && packUnlocked(k));
      if (pool.length) {
        const pick = pool[Math.floor(marketRng.random() * pool.length)];
        grantAndOpen(pick, anyStacks * (PACK_MASTERY_UPGRADES.anyPackOpen.freeRandomPerStack || 0));
      }
    }
    if (packMasteryUpgradeLevel("amazon") <= 0 || packBuyingLocked()) return;
    for (const key of Object.keys(PACKS)) {
      const pk = PACKS[key];
      if (packCurrency(key) !== "cash" || !packUnlocked(key) || G.energy < packEnergyCost(key)) continue;
      const cost = packCost(key);
      if (G.cash < cost) continue;
      G.cash -= cost;
      G.packs[key] = (G.packs[key] || 0) + 1;
      openPackBatch(key, 1);
    }
  }

  function crackRoll(packKey) {
    const key = PACKS[packKey] ? packKey : "standard";
    const pk = PACKS[key];
    G.energy = normalizeEnergy();
    if (G.openRoll && G.openRoll.phase !== "done") {
      toast(`${icon("pack")} Finish your open pack first.`, { html: true });
      gsm.setState("open");
      return;
    }
    if ((G.packs[key] || 0) <= 0) return;
    if (G.energy < packEnergyCost(key)) { showTiredModal(key); return; }
    G.energy = normalizeEnergy(G.energy - packEnergyCost(key));
    maybeAutoCoffee(`pack ${pk.name}`);
    G.stats = normalizeStats(G.stats);
    G.stats.packTypesOpenedThisRun[key] = true;
    G.weekStats.rolls += 1;
    const saved = consumePack(key);
    recordPackOpen(key, true);
    const seed = rollRng.int(1, 2 ** 31 - 1);
    // Guarantee a memorable first crack (see generateWelcomeRoll). totalOpened is
    // still 0 here — it's incremented per revealed penny below/in the open screen.
    const firstEverCrack = (G.totalOpened || 0) === 0 && !G.stats.welcomeRollUsed;
    if (firstEverCrack) { G.stats.welcomeRollUsed = true; track("first_crack", { pack: key }); }
    G.openRoll = {
      seed, pack: key,
      pennies: firstEverCrack
        ? generateWelcomeRoll(seed, G.upgrades, key)
        : generateRoll(seed, G.upgrades, key),
      index: 0, collected: [], collectedCents: 0,
      phase: "crack", princessUsed: false,
    };
    play("buy");
    if (saved) toast(`${icon("pack")} RUBBER BANDS held — free ${escapeHtml(pk.name)} pack.`, { html: true });
    checkAchievements(true);
    renderTopbar(); scheduleSave();
    if (gsm.is("open")) renderOpen();
    else gsm.setState("open");
  }

  function collectWorkerPenny(p, worker) {
    const up = effectiveWorkerUpgrades(worker);
    const baseValue = finalPennyValue(p);
    // Red pennies scale with the market like a player-collected red, but the
    // worker value bonus must NOT apply on top or crew reds outvalue hand reds.
    const v = (p.fixedValue || p.isRed) ? baseValue : Math.max(1, Math.round(baseValue * (1 + (up.workerValue || 0))));
    const kept = Object.assign({}, p, { value: v, collectedValue: v, workerId: worker.id, workerName: worker.name });
    G.stats = normalizeStats(G.stats);
    G.cash += v;
    worker.earned += v;
    worker.opened += 1;
    if (v > G.bestFind) G.bestFind = v;
    G.totalOpened += 1;
    if (p.isRed) {
      G.redPennies += 1;
      G.stats.redPenniesFound += 1;
    }
    worker.xp = (worker.xp || 0) + 1 + prestigeLevel("crewUnion");
    G.lifetimeEarned += Math.max(0, v);
    G.stats.totalEarnedCents += Math.max(0, v);
    G.stats.crewEarnedCents += Math.max(0, v);
    G.stats.uniquePennyTypesLifetime[pennyTypeKey(kept)] = true;
    G.weekStats.earned += v;
    G.weekStats.opened += 1;
    if (p.isKey) G.weekStats.keys += 1;
    if (pennyMarkCount(p) > 0) G.weekStats.errors += 1;
    if (pennyHasMark(p, ERROR_SMUDGE)) {
      G.weekStats.smudges = Math.max(0, Number(G.weekStats.smudges) || 0) + 1;
      G.smudgeLastSeen = { week: G.week, day: G.day };
    }
    if (v > G.weekStats.best) G.weekStats.best = v;
    if (pipeRng.random() < (up.pipeBonus || 0) * (p.isCopper ? 1.35 : 1)) G.pipes += 1;
    G.collection.unshift(kept);
    trimCollection();
    recordPennypedia(kept);
    colCache.apply(kept, 1);
    G.setCounts = collectionModel.applyDelta(G.setCounts, [{ cardId: setCardIdFor(p), count: 1 }]);
    refreshAlbumCompletion(true);
    checkAchievements(true);
    return { value: v, red: p.isRed ? 1 : 0 };
  }

  function processPennyCrew() {
    if (!G.crewUnlocked || !G.pennyWorkers.length) return null;
    if (packBuyingLocked()) return null;
    // Apes strong together: pool budgets before anyone shops, so the evening's
    // packs get bought instead of stranded in one monkey's pocket.
    balanceCrewBudgets();
    const report = { packs: 0, opened: 0, earned: 0, red: 0 };
    for (const worker of G.pennyWorkers) {
      if (!worker.enabled) continue;
      if (!PACKS[worker.packKey] || packCurrency(worker.packKey) !== "cash" || !packUnlocked(worker.packKey)) {
        worker.packKey = "standard";
      }
      const pk = PACKS[worker.packKey];
      const cost = packCost(worker.packKey);
      if (worker.budget < cost || worker.energy < pk.energy) continue;
      worker.budget -= cost;
      worker.energy -= pk.energy;
      worker.packsOpened += 1;
      G.stats = normalizeStats(G.stats);
      G.stats.packTypesOpenedThisRun[worker.packKey] = true;
      recordPackOpen(worker.packKey, false);
      G.weekStats.rolls += 1;
      report.packs += 1;
      const seed = rollRng.int(1, 2 ** 31 - 1);
      const pennies = generateRoll(seed, effectiveWorkerUpgrades(worker), worker.packKey);
      applyPrincessDollarAuto(pennies, seed);
      for (const penny of pennies) {
        const kept = collectWorkerPenny(penny, worker);
        report.opened += 1;
        report.earned += kept.value;
        report.red += kept.red;
      }
    }
    return report.packs > 0 ? report : null;
  }

  function recoverPennyWorkers() {
    if (!G.crewUnlocked) return;
    for (const worker of G.pennyWorkers) {
      worker.energy = Math.min(workerMaxEnergy(), worker.energy + WORKER_DAILY_RECOVERY);
    }
  }

  function buyUpgrade(key) {
    const lvl = G.upgrades[key];
    const cost = upgradeCost(lvl);
    if (!Number.isFinite(cost) || G.cash < cost) return;
    G.cash -= cost;
    G.upgrades[key] += 1;
    play("buy"); moneyBurst();
    renderTopbar(); renderShop(); scheduleSave();
  }

  // ---- COLLECTION screen ----
  screensCtl.registerScreen("collection", {
    validStates: ["collection"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `
        <div class="table-bg collection-screen">
          <div class="collection-workspace">
            <aside class="collection-sidebar pixel-border" aria-label="Collection sections">
              <div class="collection-sidebar-head"><span>RAYMOND'S</span><b>COLLECTION</b></div>
              <nav id="collection-tabs" class="collection-side-tabs" aria-label="Collection sections"></nav>
            </aside>
            <div id="collection-panel" class="collection-panel"></div>
          </div>
        </div>`;
      return s;
    },
    show() { renderCollection(); },
  });

  let collectionTab = "pennies";
  let selectedMasteryPack = "standard";

  function renderCollection() {
    const scr = screensCtl.screens.collection; if (!scr || !scr.container) return;
    const el = scr.container.el;
    const tabs = [
      ["pennies", `PENNIES (${G.collection.length})`],
      ["albums", "ALBUMS"],
      ["pack-mastery", `PACK MASTERY (${G.packMasteryPoints} MP)`],
      ["pennypedia", `PENNYPEDIA (${Object.keys(normalizePennypedia(G.pennypedia).entries).length})`],
      ["achievements", `ACHIEVEMENTS (${Object.values(normalizeAchievements(G.achievements)).filter((a) => a.completed).length}/${Object.keys(ACHIEVEMENT_DEFS).length})`],
      ["contracts", `CONTRACTS (${G.contracts.length})`],
    ];
    const tabRoot = el.querySelector("#collection-tabs");
    tabRoot.innerHTML = "";
    for (const [key, label] of tabs) {
      const b = document.createElement("button");
      b.textContent = label;
      b.type = "button";
      b.className = collectionTab === key ? "active" : "";
      b.setAttribute("aria-current", collectionTab === key ? "page" : "false");
      b.addEventListener("click", () => { collectionTab = key; play("pop"); renderCollection(); });
      tabRoot.appendChild(b);
    }
    const panel = el.querySelector("#collection-panel");
    if (collectionTab === "albums") { renderAlbumsInto(panel); return; }
    if (collectionTab === "pack-mastery") { renderPackMasteryInto(panel); return; }
    if (collectionTab === "pennypedia") { renderPennypediaInto(panel); return; }
    if (collectionTab === "achievements") { renderAchievementsInto(panel); return; }
    if (collectionTab === "contracts") { ensureContracts(false); renderContractsInto(panel); return; }
    panel.innerHTML = `<div id="col-filters" style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.75rem;"></div><div id="col-grid" class="cards-3d"></div>`;
    const filtered = G.collection.filter((p) => {
      if (G.filter === "KEY") return p.isKey;
      if (G.filter === "ERROR") return pennyMarkCount(p) > 0;
      if (G.filter === "MINT") return p.grade.name === "Mint";
      return true;
    });
    const uniqueSets = Object.keys(G.setCounts.cards).length;
    panel.querySelector("#col-filters").innerHTML = "";
    const filterLabels = { ERROR: "COIN ERROR" };
    for (const f of ["ALL", "KEY", "ERROR", "MINT"]) {
      const b = document.createElement("button");
      b.textContent = filterLabels[f] || f;
      b.style.background = G.filter === f ? "var(--copper)" : "var(--paper)";
      b.style.color = G.filter === f ? "white" : "#1a0f08";
      b.addEventListener("click", () => { G.filter = f; play("pop"); renderCollection(); });
      panel.querySelector("#col-filters").appendChild(b);
    }
    const chip = document.createElement("div");
    chip.className = "chip";
    chip.textContent = `${filtered.length} pennies • ${uniqueSets} unique year-mints`;
    panel.querySelector("#col-filters").appendChild(chip);

    const grid = panel.querySelector("#col-grid");
    if (!filtered.length) {
      grid.innerHTML = `<div style="text-align:center;padding:2.5rem;font-family:'Press Start 2P';font-size:0.75rem;opacity:.7;">No pennies match. Go crack some rolls, kid.</div>`;
      return;
    }
    grid.style.display = "grid";
    grid.style.gridTemplateColumns = "repeat(auto-fill,minmax(9.375rem,1fr))";
    grid.style.gap = "0.625rem";
    grid.innerHTML = "";
    for (const p of filtered.slice(0, 120)) {
      const dupes = collectionModel.count(G.setCounts, setCardIdFor(p));
      const card = document.createElement("div");
      card.className = "ccard pixel-border";
      card.innerHTML = `
        <div class="shine"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-family:'Press Start 2P';font-size:0.5625rem;">${escapeHtml(p.year)}</span>
          <span style="width:0.625rem;height:0.625rem;border-radius:50%;background:${p.grade.color};border:0.125rem solid #000;display:inline-block;"></span>
        </div>
        <div style="display:flex;justify-content:center;margin:0.5rem 0;position:relative;">
          <div class="penny-circle" style="width:3.5rem;height:3.5rem;font-size:0.375rem;">${escapeHtml(p.mint || "P")}</div>
          ${dupes > 1 ? `<span style="position:absolute;right:0.25rem;bottom:0;font-family:'Press Start 2P';font-size:0.5rem;background:#1a0f08;color:#f4e4bc;padding:0.125rem 0.25rem;">×${dupes}</span>` : ""}
        </div>
        <div style="font-family:'Press Start 2P';font-size:0.5625rem;text-align:center;">${fmt$(p.value)}</div>
        <div style="font-family:'VT323';font-size:0.875rem;text-align:center;opacity:.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(pennyMarkCount(p) ? markNames(p).join(" · ") : p.grade.name)}</div>`;
      attachTilt(card, 16, 12);
      card.addEventListener("click", () => showPennyDetail(p));
      grid.appendChild(card);
    }
  }

  function renderPackMasteryInto(root) {
    if (!root) return;
    G.packMastery = normalizePackMastery(G.packMastery);
    G.packMasteryInvestments = normalizePackMasteryInvestments(G.packMasteryInvestments);
    const available = Object.keys(PACKS).filter((key) => packUnlocked(key) || (G.packs[key] || 0) > 0 || (G.packMastery[key] || 0) > 0);
    if (!available.includes(selectedMasteryPack)) selectedMasteryPack = available[0] || "standard";
    const key = selectedMasteryPack;
    const pack = PACKS[key];
    const opened = G.packMastery[key] || 0;
    const earned = earnedPackMasteryLevel(key);
    const trained = packMasteryInvestmentLevel(key);
    const effective = packMasteryLevel(key);
    const nextCost = packTrainingCost(key, trained);
    const fixedDistribution = key === "certified" || key === "lawsuit";
    const selectors = Object.keys(PACKS).map((packKey) => {
      const candidate = PACKS[packKey];
      const usable = available.includes(packKey);
      const candidateLevel = packMasteryInvestmentLevel(packKey);
      const candidateCost = packTrainingCost(packKey, candidateLevel);
      return `<button class="pack-training-pick ${packKey === key ? "selected" : ""}" data-training-pack="${packKey}" ${usable ? "" : "disabled"} style="--pack-a:${candidate.colors[0]};--pack-b:${candidate.colors[1]};">
        ${packMiniIcon(packKey)}<span><b>${escapeHtml(candidate.name)}</b><small>${usable ? `${G.packs[packKey] || 0} owned · +${candidateLevel} trained${candidateCost ? ` · next ${candidateCost} MP` : " · maxed"}` : `Unlocks week ${candidate.unlockWeek}`}</small></span>
      </button>`;
    }).join("");
    root.innerHTML = `
      <section class="pack-training pixel-border">
        <header><div><span>COLLECTION PACK LAB</span><h2>SELECT A PACK TO UPGRADE</h2></div><strong>${G.packMasteryPoints} MP</strong></header>
        <div class="pack-training-grid">${selectors}</div>
        <div class="pack-training-selected" style="--pack-a:${pack.colors[0]};--pack-b:${pack.colors[1]};">
          <div class="pack-training-title">${packMiniIcon(key)}<div><span>SELECTED PACK</span><h3>${escapeHtml(pack.name)}</h3><small>${opened} opened · earned mastery ${earned}/4 · trained ${trained}/4</small></div></div>
          <div class="pack-training-effects">
            <div><b>${fixedDistribution ? "FIXED" : `+${(effective * 2.5).toFixed(1)}%`}</b><span>VALUE</span></div>
            <div><b>${pack.currency === "cash" ? `${Math.min(20, effective * 2.5).toFixed(1)}%` : "FIXED"}</b><span>BANK DISCOUNT</span></div>
            <div><b>${fixedDistribution ? "FIXED" : `+${(effective * 0.15).toFixed(2)}%`}</b><span>KEY ODDS</span></div>
            <div><b>${fixedDistribution ? "FIXED" : `+${(effective * 0.6).toFixed(1)}%`}</b><span>ERROR ODDS</span></div>
          </div>
          <button id="train-selected-pack" ${!nextCost || G.packMasteryPoints < nextCost ? "disabled" : ""}>${nextCost ? `UPGRADE SELECTED PACK · ${nextCost} MP` : "SELECTED PACK MAXED"}</button>
          <p>Earned mastery and MP training stack permanently. Certified and Law Suit distributions keep their fixed payout bounds; training still improves their purchase discount.</p>
        </div>
      </section>`;
    paintPackIcons(root);
    root.querySelectorAll("[data-training-pack]").forEach((button) => button.addEventListener("click", () => {
      selectedMasteryPack = button.dataset.trainingPack;
      play("pop"); renderPackMasteryInto(root);
    }));
    const upgrade = root.querySelector("#train-selected-pack");
    if (upgrade) upgrade.addEventListener("click", () => trainSelectedPack(key));
  }

  function showPennyDetail(p) {
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap";
    wrap.innerHTML = `
      <div class="paper-bg pixel-border" style="max-width:32.5rem;width:100%;padding:0.875rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div style="font-family:'Press Start 2P';font-size:0.75rem;">${escapeHtml(p.year)} ${escapeHtml(p.mint || "")}</div>
          <button id="pd-x">X</button>
        </div>
        <div style="margin-top:0.75rem;display:flex;gap:0.75rem;flex-wrap:wrap;">
          <div class="penny-circle" style="width:6.875rem;height:6.875rem;">${escapeHtml(p.year)}</div>
          <div style="flex:1;min-width:12.5rem;font-family:'VT323';font-size:1.125rem;color:#1a0f08;">
            <div>Grade: <b>${escapeHtml(p.grade.name)}</b> (${p.grade.mult}x) — ${escapeHtml(p.grade.flavor)}</div>
            <div>Marks: <b>${escapeHtml(markNames(p).join(", ") || "None")}</b>${pennyMarkCount(p) ? ` (${pennyMarks(p).reduce((mult, mark) => mult * (Number(mark.bonus) || 1), 1).toFixed(2)}x)` : ""}</div>
            <div>Auth: ${escapeHtml(p.authenticator.name)} (${p.authenticator.mult}x)</div>
            <div>Market: ${p.marketDemand.toFixed(2)}x • Rarity ${p.rarityMod.toFixed(1)}x</div>
            <div style="margin-top:0.5rem;font-family:'Press Start 2P';font-size:0.875rem;">Value ${fmt$(p.value)}</div>
          </div>
        </div>
      </div>`;
    wrap.addEventListener("click", (e) => { if (e.target === wrap) wrap.remove(); });
    wrap.querySelector("#pd-x").addEventListener("click", () => wrap.remove());
    overlayRoot.appendChild(wrap);
  }

  // ---- ITEMS screen ----
  screensCtl.registerScreen("items", {
    validStates: ["items"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `
        <div class="table-bg collection-screen items-screen">
          <div class="collection-workspace">
            <aside class="collection-sidebar pixel-border" aria-label="Item sections">
              <div class="collection-sidebar-head items-sidebar-head"><span>PERMANENT</span><b>ITEMS</b></div>
              <nav id="items-tabs" class="collection-side-tabs" aria-label="Item sections"></nav>
            </aside>
            <div id="items-panel" class="collection-panel"></div>
          </div>
        </div>`;
      return s;
    },
    show() { renderItems(); },
  });

  let itemsTab = "wallet";
  let selectedDollarId = "";

  function itemMarkBadges(marks) {
    const list = normalizeDollarMarks(marks);
    return list.length
      ? list.map((mark) => `<span class="item-mark ${mark.smudge ? "smudge" : mark.raymond ? "raymond" : ""}">${escapeHtml(mark.name)}</span>`).join("")
      : `<span class="item-mark clean">CLEAN</span>`;
  }

  function renderItems() {
    const scr = screensCtl.screens.items; if (!scr || !scr.container) return;
    G.charms = normalizeCharms(G.charms);
    G.dollars = normalizeDollars(G.dollars);
    G.wallet = normalizeWallet(G.wallet, G.dollars);
    if (selectedDollarId && !G.dollars.some((dollar) => dollar.id === selectedDollarId && !G.wallet.includes(dollar.id))) selectedDollarId = "";
    const el = scr.container.el;
    const charmCount = Object.values(G.charms).reduce((sum, count) => sum + count, 0);
    const tabs = [
      ["wallet", `WALLET (${walletDollarCount()}/${WALLET_SIZE})`],
      ["charms", `CHARMS (${charmCount})`],
    ];
    el.querySelector("#items-tabs").innerHTML = tabs.map(([key, label]) => `<button data-items-tab="${key}" class="${itemsTab === key ? "active" : ""}" aria-current="${itemsTab === key ? "page" : "false"}">${label}</button>`).join("");
    el.querySelectorAll("[data-items-tab]").forEach((button) => button.addEventListener("click", () => {
      itemsTab = button.dataset.itemsTab;
      selectedDollarId = "";
      play("pop");
      renderItems();
    }));
    const panel = el.querySelector("#items-panel");
    if (itemsTab === "charms") renderCharmsInto(panel);
    else renderWalletInto(panel);
    paintIcons(el);
  }

  function renderWalletInto(root) {
    if (!root) return;
    const dollars = normalizeDollars(G.dollars);
    const byId = Object.fromEntries(dollars.map((dollar) => [dollar.id, dollar]));
    const wallet = normalizeWallet(G.wallet, dollars);
    const unlocked = dollars.length > 0;
    const slots = wallet.map((id, index) => {
      const dollar = id && byId[id];
      if (!dollar) return `<button class="wallet-slot empty" data-wallet-slot="${index}" ${unlocked ? "" : "disabled"}><span>SLOT ${index + 1}</span><b>${selectedDollarId ? "PLACE HERE" : "EMPTY"}</b><small>${selectedDollarId ? "Click to equip selected Dollar" : "Win a Dollar from the Gumball Machine"}</small></button>`;
      const def = DOLLAR_DEFS[dollar.type];
      return `<button class="wallet-slot filled" data-wallet-slot="${index}" data-wallet-dollar="${escapeHtml(dollar.id)}" draggable="true">
        <span>SLOT ${index + 1} · ACTIVE</span><b>${escapeHtml(def.name)}</b><div class="wallet-bill">$1</div><small>${escapeHtml(def.desc)}</small><div class="item-marks">${itemMarkBadges(dollar.marks)}</div><em>${selectedDollarId ? "Click to replace" : "Click to remove"}</em>
      </button>`;
    }).join("");
    const inventory = dollars.map((dollar) => {
      const def = DOLLAR_DEFS[dollar.type];
      const slot = wallet.indexOf(dollar.id);
      const selected = selectedDollarId === dollar.id;
      return `<button class="dollar-inventory-card ${slot >= 0 ? "equipped" : ""} ${selected ? "selected" : ""}" data-dollar-pick="${escapeHtml(dollar.id)}" draggable="true">
        <span>${slot >= 0 ? `ACTIVE · SLOT ${slot + 1}` : selected ? "SELECT A SLOT" : "INVENTORY"}</span>
        <div class="dollar-card-head"><div class="mini-dollar">$1</div><b>${escapeHtml(def.name)}</b></div>
        <q>${escapeHtml(def.quote)}</q><p>${escapeHtml(def.desc)}</p>
        <div class="item-marks">${itemMarkBadges(dollar.marks)}</div>
        <small>Raymond value: $0.00 · ${slot >= 0 ? "click to unequip" : selected ? "click a wallet slot" : "click to place"}</small>
      </button>`;
    }).join("");
    const smudgeBoost = hasWalletDollar("smudgeDollar") ? Math.max(0, Number(G.weekStats.smudges) || 0) : 0;
    root.innerHTML = `
      <section class="wallet-panel pixel-border">
        <header><div><span>SIX ACTIVE SLOTS</span><h2>DOLLAR WALLET</h2><p>Dollars are worthless to Raymond, but their effects are active while placed here. Click or drag to edit the grid.</p></div><strong>${wallet.filter(Boolean).length}/${WALLET_SIZE}</strong></header>
        <div class="wallet-status-row">
          <span>Next-day value: <b>${Number(G.dollarValueBonus) === 1.5 ? "1.5x ACTIVE" : "1.0x"}</b></span>
          <span>Smudge copper boost: <b>+${smudgeBoost}%</b></span>
          <span>Dollar marks: <b>Raymond pays $0</b></span>
        </div>
        <div class="wallet-grid ${unlocked ? "" : "locked"}">${slots}</div>
        ${unlocked ? "" : `<div class="wallet-locked-note">The wallet becomes editable after your first Dollar drops from Raymond's Gumball Machine.</div>`}
      </section>
      <section class="dollar-inventory pixel-border" data-wallet-inventory-drop>
        <header><div><span>OWNED DOLLARS</span><h2>WALLET INVENTORY</h2></div><strong>${dollars.length}</strong></header>
        <div class="dollar-inventory-grid">${inventory || `<div class="items-empty">No Dollars yet. Each Gumball roll has a 20% base chance.</div>`}</div>
      </section>`;

    const finishEdit = () => { selectedDollarId = ""; play("pop"); scheduleSave(); renderItems(); renderTopbar(); };
    root.querySelectorAll("[data-dollar-pick]").forEach((button) => {
      button.addEventListener("click", () => {
        const id = button.dataset.dollarPick;
        const at = G.wallet.indexOf(id);
        if (at >= 0) { removeDollarFromWallet(at); finishEdit(); return; }
        const empty = G.wallet.findIndex((current) => !current);
        if (empty >= 0) { placeDollarInWallet(id, empty); finishEdit(); return; }
        selectedDollarId = selectedDollarId === id ? "" : id;
        play("pop"); renderItems();
      });
      button.addEventListener("dragstart", (event) => event.dataTransfer && event.dataTransfer.setData("text/plain", button.dataset.dollarPick));
    });
    root.querySelectorAll("[data-wallet-slot]").forEach((button) => {
      const slot = Number(button.dataset.walletSlot);
      button.addEventListener("dragover", (event) => event.preventDefault());
      button.addEventListener("drop", (event) => {
        event.preventDefault();
        const id = event.dataTransfer && event.dataTransfer.getData("text/plain");
        if (id && placeDollarInWallet(id, slot)) finishEdit();
      });
      button.addEventListener("dragstart", (event) => {
        const id = button.dataset.walletDollar;
        if (id && event.dataTransfer) event.dataTransfer.setData("text/plain", id);
      });
      button.addEventListener("click", () => {
        if (selectedDollarId) { placeDollarInWallet(selectedDollarId, slot); finishEdit(); }
        else if (G.wallet[slot]) { removeDollarFromWallet(slot); finishEdit(); }
      });
    });
    const inventoryDrop = root.querySelector("[data-wallet-inventory-drop]");
    inventoryDrop.addEventListener("dragover", (event) => event.preventDefault());
    inventoryDrop.addEventListener("drop", (event) => {
      event.preventDefault();
      const id = event.dataTransfer && event.dataTransfer.getData("text/plain");
      const slot = G.wallet.indexOf(id);
      if (slot >= 0) { removeDollarFromWallet(slot); finishEdit(); }
    });
  }

  function renderCharmsInto(root) {
    if (!root) return;
    const cards = charmRegistry.entries().map(([key, def]) => {
      const count = Math.max(0, Number(G.charms[key]) || 0);
      const owned = count > 0;
      const live = key === "energyCharm"
        ? `${energyCharmCarryover()} energy would carry tonight`
        : owned ? "5% Smudge Mark chance is live on every penny" : "Smudge cannot roll from this charm yet";
      return `<article class="charm-card pixel-border ${owned ? "owned" : "locked"}">
        <div class="charm-icon">${icon(def.icon, "spr-lg")}</div><div><span>${owned ? `OWNED${count > 1 ? ` ×${count}` : ""}` : "NOT FOUND"}</span><h2>${escapeHtml(def.name)}</h2><p>${escapeHtml(def.desc)}</p><small>${escapeHtml(live)}</small></div>
      </article>`;
    }).join("");
    root.innerHTML = `<section class="charms-panel"><header class="items-panel-head pixel-border"><div><span>GUMBALL ITEMS</span><h2>CHARMS</h2><p>Charm effects are passive as soon as the first copy is owned. Duplicate charms are collectible but do not stack.</p></div><strong>${Object.values(G.charms).filter((count) => count > 0).length}/${Object.keys(CHARM_DEFS).length}</strong></header><div class="charm-grid">${cards}</div></section>`;
  }

  function renderAlbumsInto(root) {
    if (!root) return;
    refreshAlbumCompletion(false);
    const rows = Object.entries(ALBUM_DEFS).map(([key, def]) => {
      const progress = albumProgress(key);
      const savedTier = G.albums[key] && G.albums[key].tier || 0;
      const nextTier = ALBUM_TIERS[Math.min(savedTier, ALBUM_TIERS.length - 1)];
      const slots = progress.slots.map((slot) => {
        const target = Math.ceil(slot.count * nextTier.requirement);
        const shown = Math.min(16, target);
        const filled = Math.round(Math.min(1, slot.have / target) * shown);
        return `
          <div class="album-page">
            <div class="album-slot-head">
              <span>${slot.label}</span><span>${Math.min(slot.have, target)}/${target}</span>
            </div>
            <div class="album-stickers">${Array.from({ length: shown }, (_, index) => `<span class="album-sticker ${index < filled ? "found" : ""}">${index < filled ? "1¢" : "?"}</span>`).join("")}</div>
          </div>`;
      }).join("");
      return `
        <div class="paper-bg pixel-border" style="padding:0.875rem;">
          <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;flex-wrap:wrap;">
            <div>
              <div style="font-family:'Press Start 2P';font-size:0.75rem;color:#1a0f08;">${def.name}</div>
              <div style="font-family:'VT323';font-size:1.125rem;color:#5a2a0f;margin-top:0.25rem;">${def.rewardText}</div>
            </div>
            <div class="album-tier-stack">${ALBUM_TIERS.map((tier, index) => `<span class="${index < savedTier ? "earned" : index === savedTier ? "next" : ""}">${tier.name}</span>`).join("")}</div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(13rem,1fr));gap:0.5rem;margin-top:0.75rem;">${slots}</div>
        </div>`;
    }).join("");
    root.innerHTML = `
      <div class="paper-bg pixel-border" style="padding:0.875rem;margin-bottom:0.75rem;color:#1a0f08;">
        <div style="font-family:'Press Start 2P';font-size:0.75rem;">COLLECTION ALBUMS</div>
        <div style="font-family:'VT323';font-size:1.125rem;margin-top:0.25rem;">Fill the coin holes like a real book. Five permanent tiers amplify each reward and survive every reset.</div>
      </div>
      <div style="display:grid;gap:0.75rem;">${rows}</div>`;
  }

  function renderPennypediaInto(root) {
    if (!root) return;
    G.pennypedia = normalizePennypedia(G.pennypedia);
    const entries = Object.values(G.pennypedia.entries).sort((a, b) => (b.firstFoundAt || 0) - (a.firstFoundAt || 0));
    const foundCatalog = Object.keys(G.pennypedia.catalog).length;
    const groups = [...new Set(PEDIA_CATALOG.map((entry) => entry.group))];
    const museum = groups.map((group) => `
      <section class="pedia-shelf">
        <h3>${group}</h3>
        <div class="pedia-grid">${PEDIA_CATALOG.filter((entry) => entry.group === group).map((entry) => {
          const found = !!G.pennypedia.catalog[entry.id];
          return `<div class="pedia-specimen ${found ? "found" : "missing"}"><span class="pedia-coin">${found ? "1¢" : "?"}</span><b>${found ? escapeHtml(entry.name) : "UNKNOWN"}</b><small>${found ? "CATALOGED" : "MISSING SILHOUETTE"}</small></div>`;
        }).join("")}</div>
      </section>`).join("");
    const records = entries.slice(0, 120).map((entry) => {
      const pack = PACKS[entry.sourcePack] || PACKS.standard;
      const foundAt = finiteNumber(entry.firstFoundAt, 0);
      const date = foundAt > 0 ? new Date(foundAt).toLocaleDateString() : "Unknown";
      return `<div class="pedia-record"><span class="pedia-record-coin">1¢</span><div><b>${escapeHtml(entry.name)}</b><small>${escapeHtml(entry.bestGrade)} · best ${fmt$(entry.bestValue)} · ×${entry.count}</small><small>First found ${date} (${escapeHtml(entry.firstFoundWeek)}) · ${escapeHtml(pack.name)}</small><em>${escapeHtml(entry.lore)}</em></div></div>`;
    }).join("");
    root.innerHTML = `
      <div class="pedia-header pixel-border"><div><h2>PENNYPEDIA</h2><p>Raymond's permanent museum. Exact variants remember their first find, best grade, value and source pack.</p></div><div class="pedia-count"><b>${foundCatalog}/${PEDIA_CATALOG.length}</b><span>SPECIMENS</span><small>${entries.length.toLocaleString()} exact variants</small></div></div>
      <div class="pedia-book">${museum}</div>
      <div class="pedia-records"><h2>DISCOVERY LEDGER</h2>${records || `<p class="pedia-empty">The cases are empty. Raymond says that makes them easier to insure.</p>`}</div>`;
  }

  function renderAchievementsInto(root) {
    if (!root) return;
    G.achievements = normalizeAchievements(G.achievements);
    G.stats = normalizeStats(G.stats);
    checkAchievements(false);
    const completed = Object.values(G.achievements).filter((entry) => entry.completed).length;
    const rows = Object.entries(ACHIEVEMENT_DEFS).map(([key, def]) => {
      const progress = achievementProgress(key);
      const done = G.achievements[key] && G.achievements[key].completed;
      const target = finiteNumber(progress.target, 0);
      const pct = target > 0 ? Math.max(0, Math.min(100, (progress.value / target) * 100)) : (done ? 100 : 0);
      return `
        <div class="paper-bg pixel-border" style="padding:0.875rem;color:#1a0f08;">
          <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:flex-start;flex-wrap:wrap;">
            <div style="flex:1;min-width:14rem;">
              <div style="font-family:'Press Start 2P';font-size:0.75rem;line-height:1.35;">${escapeHtml(def.title)}</div>
              <div style="font-family:'VT323';font-size:1.125rem;color:#5a2a0f;margin-top:0.25rem;">${escapeHtml(def.requirement)}</div>
            </div>
            <div class="chip" style="background:${done ? "var(--mint)" : "#1a0f08"};color:${done ? "#1a0f08" : "#f4e4bc"};">${done ? "COMPLETE" : def.scope.toUpperCase()}</div>
          </div>
          <div style="display:flex;justify-content:space-between;font-family:'Press Start 2P';font-size:0.5625rem;margin-top:0.625rem;">
            <span>PROGRESS</span><span>${progress.label}</span>
          </div>
          <div style="height:0.75rem;background:#1a0f08;border:0.125rem solid #000;margin-top:0.375rem;"><div style="height:100%;width:${pct}%;background:${done ? "var(--mint)" : "var(--accent)"};"></div></div>
        </div>`;
    }).join("");
    root.innerHTML = `
      <div class="paper-bg pixel-border" style="padding:0.875rem;margin-bottom:0.75rem;color:#1a0f08;">
        <div style="font-family:'Press Start 2P';font-size:0.75rem;">ACHIEVEMENTS</div>
        <div style="font-family:'VT323';font-size:1.125rem;margin-top:0.25rem;">${completed}/${Object.keys(ACHIEVEMENT_DEFS).length} complete. Run achievements reset their setup on a fresh run; lifetime achievements keep counting.</div>
      </div>
      <div style="display:grid;gap:0.75rem;">${rows}</div>`;
  }

  function rewardLabel(reward) {
    const parts = [];
    if (reward.cash) parts.push(fmt$(reward.cash));
    if (reward.red) parts.push(`${icon("redpenny2")} ${reward.red}`);
    if (reward.pipes) parts.push(`${icon("pipe")} ${reward.pipes}`);
    if (reward.hype) parts.push(`+${Math.round(finiteNumber(reward.hype, 0) * 100)}% hype`);
    return parts.join(" · ") || "Raymond nods";
  }

  function renderContractsInto(root) {
    if (!root) return;
    ensureContracts(false);
    const rows = G.contracts.map((contract) => {
      const have = contractProgress(contract);
      const count = Math.max(1, finiteNumber(contract.count, 1));
      const ready = have >= count;
      const pct = Math.max(0, Math.min(100, (have / count) * 100));
      return `
        <div class="paper-bg pixel-border" style="padding:0.875rem;color:#1a0f08;">
          <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;flex-wrap:wrap;">
            <div>
              <div style="font-family:'Press Start 2P';font-size:0.75rem;">${escapeHtml(contract.title)}</div>
              <div style="font-family:'VT323';font-size:1.125rem;color:#5a2a0f;margin-top:0.25rem;">Trade matching pennies for ${rewardLabel(contract.reward)}.</div>
            </div>
            <button data-contract="${escapeHtml(contract.id)}" ${ready ? "" : "disabled"} style="background:${ready ? "var(--mint)" : "#aaa"};color:#1a0f08;">TURN IN</button>
          </div>
          <div style="display:flex;justify-content:space-between;font-family:'Press Start 2P';font-size:0.5625rem;margin-top:0.625rem;">
            <span>PROGRESS</span><span>${Math.min(have, count)}/${count}</span>
          </div>
          <div style="height:0.75rem;background:#1a0f08;border:0.125rem solid #000;margin-top:0.375rem;"><div style="height:100%;width:${pct}%;background:${ready ? "var(--mint)" : "var(--accent)"};"></div></div>
        </div>`;
    }).join("");
    root.innerHTML = `
      <div class="paper-bg pixel-border" style="padding:0.875rem;margin-bottom:0.75rem;color:#1a0f08;">
        <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;flex-wrap:wrap;">
          <div>
            <div style="font-family:'Press Start 2P';font-size:0.75rem;">BUYER CONTRACTS</div>
            <div style="font-family:'VT323';font-size:1.125rem;margin-top:0.25rem;">Contracts consume collection pennies. You get today's offers once; new buyers arrive tomorrow. Tier ${G.contractStats.tier} · ${G.contractStats.completed} completed.</div>
          </div>
          <div class="chip" style="background:#1a0f08;color:#f4e4bc;">Day ${G.day}/${DAYS_PER_WEEK}</div>
        </div>
      </div>
      <div style="display:grid;gap:0.75rem;">${rows || `<div class="pixel-border" style="background:#1a0f08;color:#f4e4bc;padding:1rem;text-align:center;font-family:'VT323';font-size:1.25rem;">No buyers left today. New offers arrive tomorrow.</div>`}</div>`;
    root.querySelectorAll("[data-contract]").forEach((b) => b.addEventListener("click", () => completeContract(b.dataset.contract)));
  }

  // ---- SHOP screen ----
  const SHOP_TABS = [
    ["upgrades", "TOOLS"],
    ["supplies", "SUPPLIES"],
    ["gumball", "GUMBALL"],
    ["red", "RED CORNER"],
    ["comfort", "COMFORT"],
    ["market", "MARKET"],
  ];
  let shopTab = "upgrades";
  function goToSupplyUpgrade(key) {
    const targetKey = SUPPLY_UPGRADE_DEFS[key] ? key : "koontzCups";
    play("pop");
    treeCategory = "supplies";
    gsm.setState("run");
    requestAnimationFrame(() => {
      renderTree();
      const target = document.querySelector(`[data-run-supply-key="${targetKey}"]`);
      if (!target) return;
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.classList.remove("run-supply-focus");
      void target.offsetWidth;
      target.classList.add("run-supply-focus");
      const button = target.querySelector("button");
      if (button && !button.disabled) button.focus({ preventScroll: true });
    });
  }
  screensCtl.registerScreen("shop", {
    validStates: ["shop"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `<div class="table-bg" style="padding:1rem;min-height:70vh;"><div id="shop-body" style="max-width:61.25rem;margin:0 auto;"></div></div>`;
      return s;
    },
    show() { renderShop(); },
  });

  function renderShop() {
    const scr = screensCtl.screens.shop; if (!scr || !scr.container) return;
    const body = scr.container.el.querySelector("#shop-body");
    const upgradeRows = upgradeRegistry.entries().map(([key, def]) => {
      const lvl = G.upgrades[key];
      const cost = upgradeCost(lvl);
      return `
        <div class="pixel-border" style="background:#1a0f08;color:#f4e4bc;padding:0.625rem;display:flex;gap:0.625rem;align-items:center;">
          ${pixelIcon(def.icon, 2.25, "flex-shrink:0;")}
          <div style="flex:1;">
            <div style="font-family:'Press Start 2P';font-size:0.625rem;">${def.name} [lvl ${lvl}]</div>
            <div style="font-family:'VT323';font-size:1rem;opacity:.85;margin-top:0.25rem;">${def.desc}</div>
          </div>
          <button data-upg="${key}" ${G.cash < cost ? "disabled" : ""} style="min-width:6rem;background:var(--mint);color:#1a0f08;">${fmt$(cost)}</button>
        </div>`;
    }).join("");
    const printerCount = Math.max(0, G.printers || 0);
    const printerTune = Math.max(0, G.printerTune || 0);
    const printerLocked = G.week < 2;
    const nextPrinterCost = printerCost(printerCount);
    const nextTuneCost = printerTuneCost(printerTune);
    const buyDisabled = printerLocked || G.cash < nextPrinterCost;
    const tuneDisabled = printerLocked || printerCount <= 0 || G.cash < nextTuneCost;
    const perPrinter = printerPenniesPerPrinter(printerTune);
    const perPrinterNext = printerPenniesPerPrinter(printerTune + 1);
    const printerRow = `
      <div class="pixel-border" style="background:#1a0f08;color:#f4e4bc;padding:0.625rem;display:flex;gap:0.625rem;align-items:center;">
        <div style="line-height:1;min-width:2.25rem;text-align:center;">${icon("printer", "spr-lg")}</div>
        <div style="flex:1;">
          <div style="font-family:'Press Start 2P';font-size:0.625rem;">Penny Printers ×${printerCount}</div>
          <div style="font-family:'VT323';font-size:1rem;opacity:.85;margin-top:0.25rem;">${printerCount > 0 ? `${printerPenniesPerDay()} pennies/day` : "Buy your first printer."} · Raymond pays ${PRINTER_PENNY_VALUE}¢ each.</div>
        </div>
        <button id="shop-printer" ${buyDisabled ? "disabled" : ""} style="min-width:7rem;background:#8d5a2b;color:white;">${printerLocked ? "WEEK 2" : `BUY ${fmt$(nextPrinterCost)}`}</button>
      </div>
      <div class="pixel-border" style="background:#1a0f08;color:#f4e4bc;padding:0.625rem;display:flex;gap:0.625rem;align-items:center;">
        <div style="line-height:1;min-width:2.25rem;text-align:center;">${icon("pipe", "spr-lg")}</div>
        <div style="flex:1;">
          <div style="font-family:'Press Start 2P';font-size:0.625rem;">Printer Tuning [lvl ${printerTune}]</div>
          <div style="font-family:'VT323';font-size:1rem;opacity:.85;margin-top:0.25rem;">${perPrinter} pennies per printer per night. Next level: ${perPrinterNext}.${printerCount <= 0 ? " Buy a printer first." : ""}</div>
        </div>
        <button id="shop-printer-tune" ${tuneDisabled ? "disabled" : ""} style="min-width:7rem;background:#5a3a7a;color:white;">${printerLocked ? "WEEK 2" : `TUNE ${fmt$(nextTuneCost)}`}</button>
      </div>`;
    const beddingRows = BEDDING_UPGRADES.map((item) => {
      const owned = G.beddingLevel >= item.level;
      const locked = G.week < item.unlockWeek;
      const disabled = owned || locked || G.cash < item.cost;
      const label = owned ? "OWNED" : locked ? `WEEK ${item.unlockWeek}` : fmt$(item.cost);
      return `
        <div class="pixel-border" style="background:#1a0f08;color:#f4e4bc;padding:0.625rem;display:flex;gap:0.625rem;align-items:center;">
          <div style="line-height:1;min-width:2.25rem;text-align:center;">${icon(item.level === 1 ? "bed" : "house", "spr-lg")}</div>
          <div style="flex:1;">
            <div style="font-family:'Press Start 2P';font-size:0.625rem;">${item.name}</div>
            <div style="font-family:'VT323';font-size:1rem;opacity:.85;margin-top:0.25rem;">${item.desc}</div>
          </div>
          <button data-bedding="${item.level}" ${disabled ? "disabled" : ""} style="min-width:6rem;background:${owned ? "#555" : "var(--mint)"};color:#1a0f08;">${label}</button>
        </div>`;
    }).join("");
    const tabNav = SHOP_TABS.map(([key, label]) => `
      <button data-shop-tab="${key}" class="${shopTab === key ? "active" : ""}" style="width:100%;text-align:left;background:${shopTab === key ? "var(--accent)" : "#1a0f08"};color:#f4e4bc;">${label}</button>
    `).join("");
    const cupLimit = dailyCupLimit();
    const cupUsed = normalizeSupplyUses(G.supplyUses).cups;
    const cupCapped = cupUsed >= cupLimit;
    const halfCost = drinkCost(HALF_DRINK);
    const fullCost = drinkCost(FULL_DRINK);
    const halfEnergy = drinkEnergy(HALF_DRINK);
    const fullEnergy = drinkEnergy(FULL_DRINK);
    const glizzyUnlocked = supplyUpgradeLevel("grizlyGrill") > 0;
    const glizzyUsed = normalizeSupplyUses(G.supplyUses).glizzies;
    const glizzyLimit = dailyGlizzyLimit();
    const glizzyButton = glizzyUnlocked
      ? `<button id="shop-glizzy" ${G.cash < glizzyCost() || glizzyUsed >= glizzyLimit ? "disabled" : ""} style="background:#ffb347;color:#1a0f08;">GRIZLY GLIZZY — ${fmt$(glizzyCost())} · +${glizzyEnergy()}${icon("energy")} today · ${glizzyLimit - glizzyUsed}/${glizzyLimit} left</button>`
      : `<button data-go-run-supplies="grizlyGrill" class="shop-unlock-pulse">${icon("drink")} Unlock Grizly Glizzes Grill</button>`;
    const shopSupplyRows = Object.keys(SUPPLY_UPGRADE_DEFS).map((key) => {
      const def = SUPPLY_UPGRADE_DEFS[key];
      const level = supplyUpgradeLevel(key);
      const owned = def.max && level >= def.max;
      const unlocked = supplyUpgradeUnlocked(key);
      const cost = supplyUpgradeCost(key);
      const lockedText = `Requires ${treeRequirementText(def, SUPPLY_UPGRADE_DEFS, "this branch")}`;
      const action = !unlocked
        ? `<button data-go-run-supplies="${key}" class="shop-unlock-pulse">UNLOCK</button>`
        : `<button data-shop-supply-upgrade="${key}" ${owned || G.cash < cost ? "disabled" : ""}>${owned ? "OWNED" : fmt$(cost)}</button>`;
      return `<article class="shop-supply-card ${unlocked ? "" : "locked"}"><span>${escapeHtml(def.tag)}</span><div><b>${escapeHtml(def.name)}${level ? ` [${level}]` : ""}</b><p>${escapeHtml(unlocked ? def.desc : lockedText)}</p></div>${action}</article>`;
    }).join("");
    const suppliesPanel = `
      <div style="display:grid;gap:0.5rem;">
        <div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">${icon("pack")} Bank rolls live on the <b>COUNTER</b> now — flip through them at Raymond's table.</div>
        <div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">${icon("drink")} Cups today: <b>${cupUsed}/${cupLimit}</b>${supplyUpgradeLevel("koontzCups") || supplyUpgradeLevel("chenCup") ? ` · drink energy ×${cupEnergyMult().toFixed(2)}` : ` · start with <button data-go-run-supplies="koontzCups" class="shop-inline-unlock">KOONTZ CUPS</button>`}</div>
        <button id="shop-half-drink" ${G.cash < halfCost || G.energy >= currentEnergyMax() || cupCapped ? "disabled" : ""} style="background:var(--mint);color:#1a0f08;">HALF AN ENERGY DRINK — ${fmt$(halfCost)} · +${halfEnergy}${icon("energy")} today</button>
        ${fullDrinkAvailable()
          ? `<button id="shop-full-drink" ${G.cash < fullCost || G.energy >= currentEnergyMax() || cupCapped ? "disabled" : ""} style="background:#00c97d;color:#1a0f08;">FULL ENERGY DRINK — ${fmt$(fullCost)} · +${fullEnergy}${icon("energy")}</button>`
          : `<div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">${icon("drink")} Full energy drink unlocks <b>Day 3</b></div>`}
        ${cupCapped ? `<button data-go-run-supplies="refillBottoms" class="shop-unlock-pulse">Daily cup cap hit — unlock refill upgrades</button>` : ``}
        ${glizzyButton}
        <div class="shop-supply-grid">${shopSupplyRows}</div>
      </div>`;
    const redPackCurrency = packCurrency("red");
    const redPackBuyCost = packCost("red");
    const redPackBuyLabel = redPackCurrency === "red" ? `${icon("redpenny2")} ${redPackBuyCost}` : fmt$(redPackBuyCost);
    const redPackDisabled = packBuyingLocked() || !redPackAvailable() || (redPackCurrency === "red" ? G.redPennies < redPackBuyCost : G.cash < redPackBuyCost);
    const redPanel = `
      <div style="display:grid;gap:0.5rem;">
        <button id="shop-red-pack" ${redPackDisabled ? "disabled" : ""} style="background:#7a1010;color:white;">${packBuyingLocked() ? "PACK BUYING LOCKED — NEVER WORK AGAIN" : `RED PACK — ${redPackBuyLabel} · ${redPackLimitLabel()}${redPackAvailable() ? "" : ` · ${redPackCooldownLabel()}`}`}</button>
        ${G.redPackDaily
          ? `<div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">${icon("redpenny2")} Daily Red Pack access owned.</div>`
          : `<button id="shop-red-daily-cash" ${G.cash < RED_PACK_DAILY_CASH_COST ? "disabled" : ""} style="background:#f4e4bc;color:#1a0f08;">DAILY RED PACK ACCESS — ${fmt$(RED_PACK_DAILY_CASH_COST)}</button>
             <button id="shop-red-daily-red" ${G.redPennies < RED_PACK_DAILY_RED_COST ? "disabled" : ""} style="background:#7a1010;color:white;">DAILY RED PACK ACCESS — ${icon("redpenny2")} ${RED_PACK_DAILY_RED_COST}</button>`}
        <button id="shop-red-recharge" ${G.redPennies < RED_RECHARGE_COST || G.energy >= currentEnergyMax() ? "disabled" : ""} style="background:#cc3322;color:white;">FULL RECHARGE — ${icon("redpenny2")} ${RED_RECHARGE_COST} · energy back to ${currentEnergyMax()}${icon("energy")}</button>
        ${G.debt > 0 ? `<button id="shop-pay-debt" ${G.cash <= 0 ? "disabled" : ""} style="background:#f4e4bc;color:#1a0f08;">PAY ${fmt$(Math.min(G.cash, G.debt))} DEBT WITH CASH</button>` : ``}
        ${G.debt > 0 ? `<button id="shop-red-bailout" ${G.redPennies < bailOutCost() ? "disabled" : ""} style="background:#1a0f08;color:#ff6b6b;">CLEAR ${fmt$(G.debt)} DEBT — ${icon("redpenny2")} ${bailOutCost()} · Raymond forgives half</button>` : ``}
      </div>`;
    const comfortPanel = `
      <div style="display:grid;gap:0.625rem;">
        <div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">${icon("energy")} Max energy: <b>${currentEnergyMax()}${icon("energy")}</b></div>
        ${beddingRows}
      </div>`;
    const gumball = gumballOdds();
    const gumballHistory = normalizeGumballHistory(G.gumballHistory);
    const gumballPanel = `
      <section class="gumball-panel">
        <div class="gumball-machine pixel-border" aria-label="Raymond's mastery point gumball machine">
          <div class="gumball-globe"><i></i><i></i><i></i><i></i><i></i><i></i><span>MP</span></div>
          <div class="gumball-base"><b>RAYMOND'S</b><span>ITEM MACHINE</span><div class="gumball-knob">↻</div><small>5 MP</small></div>
        </div>
        <div class="gumball-copy">
          <div class="gumball-head"><div><span>SHOP ROLL</span><h2>GUMBALL MACHINE</h2></div><strong>${G.packMasteryPoints} MP</strong></div>
          <p>Spend 5 mastery points for one roll. Dollars auto-fill the first open wallet slot; free bundles contain ${GUMBALL_PACK_BUNDLE_SIZE} unlocked cash packs.</p>
          <div class="gumball-odds">
            <div><b>${Math.round(gumball.item * 100)}%</b><span>CHARM ITEM</span></div>
            <div><b>${Math.round(gumball.bundle * 100)}%</b><span>FREE PACK BUNDLE</span></div>
            <div><b>${Math.round(gumball.dollar * 100)}%</b><span>DOLLAR</span></div>
            <div><b>${Math.round(gumball.nothing * 100)}%</b><span>NOTHING</span></div>
          </div>
          <button id="shop-gumball-roll" ${G.packMasteryPoints < GUMBALL_COST_MP ? "disabled" : ""}>ROLL THE MACHINE · ${GUMBALL_COST_MP} MP</button>
          ${G.gumballLastResult ? `<div class="gumball-result ${G.gumballLastResult.outcome}"><span>LAST DROP</span><b>${escapeHtml(G.gumballLastResult.label)}</b></div>` : ""}
        </div>
        <div class="gumball-ledger pixel-border"><span>RECENT DROPS · ${G.gumballRolls} TOTAL</span>${gumballHistory.map((entry) => `<div><b>${escapeHtml(entry.outcome.toUpperCase())}</b><span>${escapeHtml(entry.label)}</span><small>W${entry.week}D${entry.day}</small></div>`).join("") || `<p>No rolls yet.</p>`}</div>
      </section>`;
    const marketPanel = marketPanelHtml("shop");
    const panelByTab = {
      supplies: suppliesPanel,
      gumball: gumballPanel,
      red: redPanel,
      upgrades: `<div style="display:grid;gap:0.625rem;">${printerRow}${upgradeRows}</div>`,
      comfort: comfortPanel,
      market: marketPanel,
    };
    const activeLabel = (SHOP_TABS.find(([key]) => key === shopTab) || SHOP_TABS[0])[1];
    body.innerHTML = `
      <div style="display:grid;grid-template-columns:minmax(8.75rem,12rem) minmax(0,1fr);gap:0.875rem;align-items:start;">
        <div class="paper-bg pixel-border" style="padding:0.75rem;">
          <div style="text-align:center;">${pixelIcon("raymond", 3.5)}</div>
          <div style="font-family:'Press Start 2P';font-size:0.625rem;text-align:center;color:#1a0f08;margin-bottom:0.625rem;">RAYMOND'S DEALS</div>
          <div style="display:grid;gap:0.375rem;">${tabNav}</div>
        </div>
        <div class="paper-bg pixel-border" style="padding:0.875rem;min-width:0;">
          <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;flex-wrap:wrap;">
            <div style="font-family:'Press Start 2P';font-size:0.75rem;color:#1a0f08;">${activeLabel}</div>
            <div style="font-family:'VT323';font-size:1.125rem;color:#5a2a0f;font-style:italic;">"${G.quote}"</div>
          </div>
          <div style="margin-top:0.875rem;">${panelByTab[shopTab] || panelByTab.supplies}</div>
        </div>
      </div>`;
    body.querySelectorAll("[data-shop-tab]").forEach((b) => b.addEventListener("click", () => { shopTab = b.dataset.shopTab; play("pop"); renderShop(); }));
    const hd = body.querySelector("#shop-half-drink"); if (hd) hd.addEventListener("click", () => buyDrink(false));
    const fd = body.querySelector("#shop-full-drink"); if (fd) fd.addEventListener("click", () => buyDrink(true));
    const gz = body.querySelector("#shop-glizzy"); if (gz) gz.addEventListener("click", buyGlizzy);
    const gb = body.querySelector("#shop-gumball-roll"); if (gb) gb.addEventListener("click", () => rollGumball());
    body.querySelectorAll("[data-go-run-supplies]").forEach((b) => b.addEventListener("click", () => goToSupplyUpgrade(b.dataset.goRunSupplies)));
    body.querySelectorAll("[data-shop-supply-upgrade]").forEach((b) => b.addEventListener("click", () => buySupplyUpgrade(b.dataset.shopSupplyUpgrade)));
    const pr = body.querySelector("#shop-printer"); if (pr) pr.addEventListener("click", buyPrinter);
    const pt = body.querySelector("#shop-printer-tune"); if (pt) pt.addEventListener("click", buyPrinterTune);
    const rp = body.querySelector("#shop-red-pack"); if (rp) rp.addEventListener("click", () => { buyPack("red"); renderShop(); });
    const rdc = body.querySelector("#shop-red-daily-cash"); if (rdc) rdc.addEventListener("click", () => buyRedPackDailyAccess("cash"));
    const rdr = body.querySelector("#shop-red-daily-red"); if (rdr) rdr.addEventListener("click", () => buyRedPackDailyAccess("red"));
    const rr = body.querySelector("#shop-red-recharge"); if (rr) rr.addEventListener("click", buyRecharge);
    wireMarketingActions(body, "shop");
    const pd = body.querySelector("#shop-pay-debt"); if (pd) pd.addEventListener("click", payDebtWithCash);
    const bo = body.querySelector("#shop-red-bailout"); if (bo) bo.addEventListener("click", bailOut);
    body.querySelectorAll("[data-bedding]").forEach((b) => b.addEventListener("click", () => buyBedding(Number(b.dataset.bedding))));
    body.querySelectorAll("[data-upg]").forEach((b) => b.addEventListener("click", () => buyUpgrade(b.dataset.upg)));
    paintIcons(body);
  }

  // ---- MARKET screen ----
  screensCtl.registerScreen("market", {
    validStates: ["market"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `<div class="table-bg" style="padding:0.875rem;min-height:70vh;"><div id="market-body" style="max-width:56.25rem;margin:0 auto;"></div></div>`;
      return s;
    },
    show() { renderMarket(); },
  });

  // Shared marketing controls: rendered on both the MARKET screen and the
  // shop's MARKET tab. `ns` namespaces the ids so both can be mounted at once.
  function marketingActionsHtml(ns) {
    const prCost = pressReleaseCost();
    const trCost = trumpCost();
    const irCost = irFirmCost();
    const trumpUnlocked = G.week >= TRUMP_UNLOCK_WEEK;
    const irUnlocked = G.week >= IR_FIRM_UNLOCK_WEEK;
    const risky = G.pressReleasesThisWeek >= PRESS_RELEASE_RISK_AFTER;
    const supplyUnlocked = packMasteryUpgradeHas("hideSupply");
    const marketBetUnlocked = packMasteryUpgradeHas("marketSetPrice");
    return `
      <div style="display:grid;gap:0.5rem;">
        <button id="${ns}-press-release" ${G.cash < prCost ? "disabled" : ""} style="background:#005f46;color:#f4e4bc;">BULL STUFF MARKETING LLC — PRESS RELEASE ${fmt$(prCost)}</button>
        <div style="font-family:'VT323';font-size:1rem;opacity:.78;">
          ${G.pressReleasesThisWeek} bought this week — price resets to ${fmt$(PRESS_RELEASE_COST)} on Monday.
          ${risky ? `<b style="color:#a33;">The market is suspicious now: this one could dip copper 5% instead of pumping it.</b>` : `Usually bullish; sometimes the market shrugs.`}
          ${G.marketPulse > 0 ? ` <b>${G.marketPulse}</b> boosted market ticks queued.` : ""}
        </div>

        ${irUnlocked ? `
          <button id="${ns}-ir-firm" ${G.cash < irCost ? "disabled" : ""} style="background:#3a2b5f;color:#f4e4bc;">HIGHER INVESTOR RELATIONS FIRM ${fmt$(irCost)}</button>
          <div style="font-family:'VT323';font-size:1rem;opacity:.78;">Slick suits, big promises. Can add up to <b>+20%</b> hype — or take <b>-200%</b> of it and leave copper in the gutter. Averages out around +15%. ${G.irFirmsThisWeek} hired this week.</div>
        ` : `<div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">${icon("briefcase")} Higher investor relations firm unlocks <b>week ${IR_FIRM_UNLOCK_WEEK}</b></div>`}

        ${trumpUnlocked ? `
          <button id="${ns}-trump" ${G.cash < trCost ? "disabled" : ""} style="background:#7a1010;color:#f4e4bc;">HAVE TRUMP LIE ABOUT COPPER ${fmt$(trCost)}</button>
          <div style="font-family:'VT323';font-size:1rem;opacity:.78;">He has never seen a penny. He will say it is the greatest penny. ${G.trumpsThisWeek} bought this week — price resets Monday.</div>
        ` : `<div style="background:#1a0f08;color:#f4e4bc;padding:0.5rem 0.75rem;font-family:VT323,monospace;font-size:1.125rem;border:0.1875rem solid #000;">🇺🇸 Trump unlocks <b>week ${TRUMP_UNLOCK_WEEK}</b></div>`}

        ${supplyUnlocked ? `
          <button id="${ns}-toggle-supply" style="background:${G.marketSupplyHidden ? "#5a2a0f" : "#1a0f08"};color:#f4e4bc;">${G.marketSupplyHidden ? "SHOW SUPPLY" : "HIDE SUPPLY"}</button>
          <div style="font-family:'VT323';font-size:1rem;opacity:.78;">${G.marketSupplyHidden ? "Supply is hidden. Market activity bonus: " + Math.round(marketActivityBonus() * 100) + "%" : "Hide supply for 50% of current cash; gain 1% activity per 5,000 pennies opened."}</div>
        ` : ``}

        ${marketBetUnlocked ? `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(8rem,1fr));gap:0.5rem;">
            <button id="${ns}-market-up" style="background:#00c97d;color:#1a0f08;">BET UP</button>
            <button id="${ns}-market-down" style="background:#7a1010;color:#f4e4bc;">BET DOWN</button>
          </div>
          <div style="font-family:'VT323';font-size:1rem;opacity:.78;">${marketBetActive() ? `Current bet: <b>${G.marketDirectionBet.direction.toUpperCase()}</b>` : "Set a direction before the day ends. Correct calls pay 15% extra."}</div>
        ` : ``}
      </div>`;
  }

  function wireMarketingActions(root, ns) {
    if (!root) return;
    const pr = root.querySelector(`#${ns}-press-release`); if (pr) pr.addEventListener("click", publishPressRelease);
    const ir = root.querySelector(`#${ns}-ir-firm`); if (ir) ir.addEventListener("click", hireIrFirm);
    const tr = root.querySelector(`#${ns}-trump`); if (tr) tr.addEventListener("click", buyTrumpLie);
    const ts = root.querySelector(`#${ns}-toggle-supply`); if (ts) ts.addEventListener("click", toggleMarketSupply);
    const mu = root.querySelector(`#${ns}-market-up`); if (mu) mu.addEventListener("click", () => setMarketDirectionBet("up"));
    const md = root.querySelector(`#${ns}-market-down`); if (md) md.addEventListener("click", () => setMarketDirectionBet("down"));
  }

  function marketChangeSummary(current = G.hype, baseline = G.marketWeekStartHype, week = G.week) {
    const start = Math.max(0.0001, Number(baseline) || 1);
    const pct = ((Number(current) || 0) / start - 1) * 100;
    return {
      pct,
      direction: pct < 0 ? "down" : "up",
      text: `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`,
      label: week === 1 ? "SINCE START" : "SINCE LAST WEEK",
    };
  }

  function marketPanelHtml(ns) {
    const best = G.collection.find((p) => p.value === G.bestFind);
    const hypeChartMax = Math.max(1.95, ...G.hypeHistory, G.hype);
    const season = currentSeason();
    const change = marketChangeSummary();
    return `
      <div class="pixel-border" style="background:#f4e4bc;color:#1a0f08;padding:0.875rem;">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.625rem;align-items:center;">
          <div style="font-family:'Press Start 2P';font-size:0.75rem;">COPPER SPECULATION MARKET</div>
          <div class="market-summary-chips">
            <div class="chip" style="background:#1a0f08;color:${G.hype > 1.2 ? "#00ff9d" : G.hype < 0.95 ? "#ff4444" : "#f4e4bc"};">HYPE: ${G.hype.toFixed(2)}x</div>
            <div class="chip market-change ${change.direction}">${change.text} <small>${change.label}</small></div>
          </div>
        </div>
        <div class="pixel-border" style="background:#fff;padding:0.625rem;margin-top:0.75rem;">
          <div style="font-family:'Press Start 2P';font-size:0.5625rem;">THIS WEEK: ${season.name}</div>
          <div style="font-family:'VT323';font-size:1.125rem;margin-top:0.25rem;">${season.desc}</div>
        </div>
        <div style="margin-top:0.75rem;height:7.5rem;background:#1a0f08;border:0.25rem solid #000;display:flex;align-items:flex-end;gap:0.125rem;padding:0.375rem;overflow:hidden;">
          ${G.hypeHistory.map((h) => `<div style="flex:1;background:${h > 1.25 ? "var(--accent)" : h > 1 ? "var(--mint)" : "#b87333"};height:${Math.min(100, (h / hypeChartMax) * 100)}%;min-height:0.25rem;border-top:0.125rem solid rgba(255,255,255,.25);"></div>`).join("")}
        </div>
        <div style="font-family:'VT323';font-size:1.125rem;margin-top:0.625rem;">Pennies still come from banks at face value, but copper hype decides what Raymond can flip them for. Hype drifts every 8 seconds toward ${HYPE_BASELINE.toFixed(2)}x, so a paid spike bleeds off slowly. There is no ceiling. Raymond says: <i>"${G.quote}"</i></div>
        <div style="margin-top:0.75rem;">${marketingActionsHtml(ns)}</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(10rem,1fr));gap:0.5rem;margin-top:0.75rem;">
          <div class="pixel-border" style="background:#fff;padding:0.5rem;"><div style="font-family:'Press Start 2P';font-size:0.5rem;">MARKET DEMAND</div><div style="font-family:'VT323';font-size:1.25rem;">0.85x — 1.55x + key bonus</div></div>
          <div class="pixel-border" style="background:#fff;padding:0.5rem;"><div style="font-family:'Press Start 2P';font-size:0.5rem;">RAYMOND'S GOAL</div><div style="font-family:'VT323';font-size:1.25rem;">${fmt$(weeklyRent())} due this week.</div></div>
          <div class="pixel-border" style="background:#fff;padding:0.5rem;"><div style="font-family:'Press Start 2P';font-size:0.5rem;">BEST FIND</div><div style="font-family:'VT323';font-size:1.25rem;">${fmt$(G.bestFind)} — ${best ? escapeHtml(best.year) : "—"}</div></div>
        </div>
      </div>`;
  }

  function renderMarket() {
    const scr = screensCtl.screens.market; if (!scr || !scr.container) return;
    scr.container.el.querySelector("#market-body").innerHTML = marketPanelHtml("market");
    wireMarketingActions(scr.container.el, "market");
    paintIcons(scr.container.el);
  }

  // ---- CREW screen ----
  screensCtl.registerScreen("crew", {
    validStates: ["crew"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `<div class="table-bg" style="padding:1rem;min-height:70vh;"><div id="crew-body" style="max-width:61.25rem;margin:0 auto;"></div></div>`;
      return s;
    },
    show() { renderCrew(); },
  });

  let crewTab = "workers";
  let openWorkerPackMenu = 0;

  function renderCrew() {
    const scr = screensCtl.screens.crew; if (!scr || !scr.container) return;
    const body = scr.container.el.querySelector("#crew-body");
    const packOptions = crewPackKeys();
    const readyCount = G.pennyWorkers.filter((worker) => {
      const pk = PACKS[worker.packKey] || PACKS.standard;
      return worker.enabled && worker.budget >= packCost(worker.packKey) && worker.energy >= pk.energy;
    }).length;
    const totalBudget = G.pennyWorkers.reduce((sum, worker) => sum + worker.budget, 0);
    const rows = G.pennyWorkers.map((worker) => {
      if (!packOptions.includes(worker.packKey)) worker.packKey = packOptions[0] || "standard";
      const pk = PACKS[worker.packKey] || PACKS.standard;
      const cost = packCost(worker.packKey);
      const canWork = worker.enabled && worker.budget >= cost && worker.energy >= pk.energy;
      const energyPct = Math.min(100, (worker.energy / workerMaxEnergy()) * 100);
      const xpPct = Math.min(100, ((worker.xp || 0) / 50) * 100);
      const selectedPack = PACKS[worker.packKey] || PACKS.standard;
      const packTiles = packOptions.map((key) => {
        const pack = PACKS[key];
        const selected = worker.packKey === key;
        return `
          <button class="crew-pack-tile ${selected ? "selected" : ""}" data-worker-pack-pick="${worker.id}" data-pack="${key}" title="${pack.desc}">
            ${packMiniIcon(key)}
            <span class="crew-pack-copy">
              <b>${pack.name}</b>
              <small>${fmt$(packCost(key))} · ${pack.energy}${icon("energy")}</small>
            </span>
          </button>`;
      }).join("");
      const specOptions = [`<option value="">Pick at 50 XP</option>`].concat(Object.entries(WORKER_SPECS).map(([key, spec]) => `<option value="${key}" ${worker.specialization === key ? "selected" : ""}>${spec.name} · ${spec.desc}</option>`)).join("");
      const status = !worker.enabled ? "PAUSED" : canWork ? "READY" : worker.budget < cost ? "NEEDS BUDGET" : "NEEDS ENERGY";
      const statusBg = !worker.enabled ? "#5a2a0f" : canWork ? "var(--mint)" : "#ffb000";
      const spriteFrame = (worker.id + G.day) % 3;
      return `
        <div class="crew-worker-card pixel-border">
          <div class="crew-worker-main">
            <div class="crew-worker-sprite sprite-${spriteFrame}">
              ${pixelIcon("monkey", 4)}
              <div class="crew-worker-shadow"></div>
            </div>
            <div class="crew-worker-info">
              <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                <div style="font-family:'Press Start 2P';font-size:0.6875rem;">${escapeHtml(worker.name)}</div>
                <span style="font-family:'Press Start 2P';font-size:0.5rem;background:${statusBg};color:#1a0f08;padding:0.25rem 0.375rem;border:0.125rem solid #000;">${status}</span>
              </div>
              <div style="font-family:'VT323';font-size:1rem;opacity:.82;margin-top:0.25rem;">${worker.specialization ? WORKER_SPECS[worker.specialization].name : "No specialty"} · ${worker.packsOpened} packs · ${worker.opened} pennies · ${fmt$(worker.earned)} earned</div>
            </div>
            <div style="display:flex;gap:0.375rem;flex-wrap:wrap;">
              <button class="crew-action-btn ${worker.enabled ? "good" : "dark"}" data-worker-toggle="${worker.id}">${worker.enabled ? "ON" : "OFF"}</button>
              <button class="crew-action-btn" data-worker-rename="${worker.id}">NAME</button>
            </div>
          </div>
          <div class="crew-worker-grid">
            <div class="crew-panel-block assignment">
              <div style="font-family:'Press Start 2P';font-size:0.5rem;">ASSIGNMENT</div>
              <div class="crew-pack-dropdown">
                <button class="crew-pack-current" data-worker-pack-menu="${worker.id}">
                  ${packMiniIcon(worker.packKey)}
                  <span class="crew-pack-copy">
                    <b>${selectedPack.name}</b>
                    <small>${fmt$(cost)} · ${selectedPack.energy}${icon("energy")}</small>
                  </span>
                  <span class="crew-pack-arrow">${openWorkerPackMenu === worker.id ? "▲" : "▼"}</span>
                </button>
                ${openWorkerPackMenu === worker.id ? `<div class="crew-pack-menu">${packTiles}</div>` : ""}
              </div>
              <select data-worker-spec="${worker.id}" ${worker.xp >= 50 || worker.specialization ? "" : "disabled"} style="width:100%;margin-top:0.375rem;font-family:'VT323';font-size:1.125rem;">${specOptions}</select>
            </div>
            <div class="crew-panel-block">
              <div style="font-family:'Press Start 2P';font-size:0.5rem;">BUDGET</div>
              <div style="font-family:'Press Start 2P';font-size:0.75rem;margin-top:0.375rem;">${fmt$(worker.budget)}</div>
              <div style="font-family:'VT323';font-size:1rem;margin-top:0.25rem;">Next pack: ${fmt$(cost)}</div>
            </div>
            <div class="crew-panel-block">
              <div style="display:flex;justify-content:space-between;gap:0.5rem;">
                <span style="font-family:'Press Start 2P';font-size:0.5rem;">ENERGY</span>
                <span style="font-family:'Press Start 2P';font-size:0.5rem;">${worker.energy}/${workerMaxEnergy()}${icon("energy")}</span>
              </div>
              <div style="height:0.75rem;background:#1a0f08;border:0.125rem solid #000;margin-top:0.375rem;"><div style="height:100%;width:${energyPct}%;background:${worker.energy < pk.energy ? "#ff4444" : "var(--mint)"};"></div></div>
              <div style="font-family:'VT323';font-size:1rem;margin-top:0.25rem;">Needs ${pk.energy}${icon("energy")}</div>
            </div>
            <div class="crew-panel-block">
              <div style="display:flex;justify-content:space-between;gap:0.5rem;">
                <span style="font-family:'Press Start 2P';font-size:0.5rem;">XP</span>
                <span style="font-family:'Press Start 2P';font-size:0.5rem;">${worker.xp || 0}</span>
              </div>
              <div style="height:0.75rem;background:#1a0f08;border:0.125rem solid #000;margin-top:0.375rem;"><div style="height:100%;width:${xpPct}%;background:${worker.xp >= 50 ? "var(--mint)" : "var(--accent)"};"></div></div>
              <div style="font-family:'VT323';font-size:1rem;margin-top:0.25rem;">${worker.specialization ? "Specialized" : worker.xp >= 50 ? "Ready to specialize" : `${50 - (worker.xp || 0)} XP to specialty`}</div>
            </div>
          </div>
          <div class="crew-budget-row">
            <span style="font-family:'Press Start 2P';font-size:0.5rem;opacity:.75;margin-right:0.25rem;">BUDGET</span>
            <button class="crew-action-btn" data-worker-fund="${worker.id}" data-amount="50" ${G.cash < 50 ? "disabled" : ""}>+50¢</button>
            <button class="crew-action-btn" data-worker-fund="${worker.id}" data-amount="500" ${G.cash < 500 ? "disabled" : ""}>+$5</button>
            <button class="crew-action-btn warn" data-worker-reclaim="${worker.id}" ${worker.budget <= 0 ? "disabled" : ""}>RECLAIM</button>
            <button class="crew-action-btn" data-worker-drink="${worker.id}" ${worker.budget < WORKER_DRINK_COST || worker.energy >= workerMaxEnergy() ? "disabled" : ""}>DRINK ${fmt$(WORKER_DRINK_COST)}</button>
          </div>
        </div>`;
    }).join("");
    const crewNav = [
      ["workers", "WORKERS"],
      ["factories", factoryUnlocked() ? "FACTORIES" : "FACTORIES LOCKED"],
      ["mines", mineUnlocked() ? "MINES" : "MINES LOCKED"],
    ].map(([key, label]) => `<button class="crew-side-btn ${crewTab === key ? "active" : ""}" data-crew-tab="${key}">${label}</button>`).join("");
    const factoriesPanel = `
      <div class="paper-bg pixel-border crew-scale-panel">
        <div class="crew-scale-title">COPPER FACTORIES</div>
        <div class="crew-scale-copy">${factoryUnlocked() ? "Factories turn Raymond's operation into an industrial pipeline. They pay cash every night before crew opens packs." : `Unlocks after ${fmt$(FACTORY_UNLOCK_EARNED)} lifetime earned.`}</div>
        <div class="crew-scale-stats">
          <div class="crew-panel-block"><b>OWNED</b><span>${G.factories}</span></div>
          <div class="crew-panel-block"><b>UPGRADE</b><span>Lvl ${G.factoryLevel}</span></div>
          <div class="crew-panel-block"><b>DAILY</b><span>${fmt$(factoryDailyIncome())}</span></div>
        </div>
        <div class="crew-scale-actions">
          <button class="crew-action-btn big" data-buy-factory ${!factoryUnlocked() || G.cash < factoryCost() ? "disabled" : ""}>BUY FACTORY ${fmt$(factoryCost())}</button>
          <button class="crew-action-btn big" data-upgrade-factory ${G.factories <= 0 || G.cash < factoryUpgradeCost() ? "disabled" : ""}>UPGRADE ${fmt$(factoryUpgradeCost())}</button>
        </div>
      </div>`;
    const minesPanel = `
      <div class="paper-bg pixel-border crew-scale-panel">
        <div class="crew-scale-title">COPPER MINES</div>
        <div class="crew-scale-copy">${mineUnlocked() ? "Mines produce pipes every night. Pipes hire workers, open mines, and feed the late-game operation." : "Unlocks after your first factory."}</div>
        <div class="crew-scale-stats">
          <div class="crew-panel-block"><b>OPEN</b><span>${G.mines}</span></div>
          <div class="crew-panel-block"><b>UPGRADE</b><span>Lvl ${G.mineLevel}</span></div>
          <div class="crew-panel-block"><b>DAILY</b><span>${icon("pipe")} ${mineDailyPipes()}</span></div>
        </div>
        <div class="crew-scale-actions">
          <button class="crew-action-btn big" data-buy-mine ${!mineUnlocked() || G.pipes < mineCost() ? "disabled" : ""}>OPEN MINE ${icon("pipe")} ${mineCost()}</button>
          <button class="crew-action-btn big" data-upgrade-mine ${G.mines <= 0 || G.pipes < mineUpgradeCost() ? "disabled" : ""}>UPGRADE ${icon("pipe")} ${mineUpgradeCost()}</button>
        </div>
      </div>`;
    const activePanel = crewTab === "factories" ? factoriesPanel : crewTab === "mines" ? minesPanel : `
      <div style="display:grid;gap:0.75rem;">
        ${rows || `<div class="pixel-border" style="background:#1a0f08;color:#f4e4bc;padding:1rem;text-align:center;font-family:'VT323';font-size:1.25rem;">No crew yet. Bring Raymond enough pipes and hire your first penny monkey.</div>`}
      </div>`;

    body.innerHTML = `
      <div class="paper-bg pixel-border" style="padding:0.875rem;color:#1a0f08;margin-bottom:0.75rem;">
        <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;flex-wrap:wrap;">
          <div>
            <div style="font-family:'Press Start 2P';font-size:0.75rem;">PENNY CREW</div>
            <div style="font-family:'VT323';font-size:1.125rem;margin-top:0.25rem;">They open assigned packs at day end. Fund budgets now; tired workers recover overnight.</div>
          </div>
          <div style="display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap;">
            <div class="chip">${icon("pipe")} ${G.pipes}</div>
            <div class="chip">READY ${readyCount}/${G.pennyWorkers.length}</div>
            <div class="chip">BUDGET ${fmt$(totalBudget)}</div>
            <button class="crew-action-btn" id="crew-explain">RAYMOND EXPLAINS</button>
            <button class="crew-action-btn big" id="crew-hire" ${G.pipes < WORKER_HIRE_PIPE_COST ? "disabled" : ""}>HIRE · ${icon("pipe")} ${WORKER_HIRE_PIPE_COST}</button>
          </div>
        </div>
      </div>
      <div class="crew-layout">
        <aside class="crew-side-nav">${crewNav}</aside>
        <section class="crew-panel">${activePanel}</section>
      </div>`;
    body.querySelectorAll("[data-crew-tab]").forEach((b) => b.addEventListener("click", () => { crewTab = b.dataset.crewTab; play("pop"); renderCrew(); }));
    const hire = body.querySelector("#crew-hire"); if (hire) hire.addEventListener("click", hirePennyWorker);
    const explain = body.querySelector("#crew-explain"); if (explain) explain.addEventListener("click", () => showCrewUnlockCutscene(() => refreshAll()));
    body.querySelectorAll("[data-worker-pack-menu]").forEach((b) => b.addEventListener("click", () => {
      const id = Number(b.dataset.workerPackMenu);
      openWorkerPackMenu = openWorkerPackMenu === id ? 0 : id;
      play("pop");
      renderCrew();
    }));
    body.querySelectorAll("[data-worker-toggle]").forEach((b) => b.addEventListener("click", () => togglePennyWorker(Number(b.dataset.workerToggle))));
    body.querySelectorAll("[data-worker-rename]").forEach((b) => b.addEventListener("click", () => renamePennyWorker(Number(b.dataset.workerRename))));
    body.querySelectorAll("[data-worker-pack-pick]").forEach((b) => b.addEventListener("click", () => {
      openWorkerPackMenu = 0;
      setWorkerPack(Number(b.dataset.workerPackPick), b.dataset.pack);
    }));
    body.querySelectorAll("[data-worker-spec]").forEach((sel) => sel.addEventListener("change", () => setWorkerSpec(Number(sel.dataset.workerSpec), sel.value)));
    body.querySelectorAll("[data-worker-fund]").forEach((b) => b.addEventListener("click", () => fundPennyWorker(Number(b.dataset.workerFund), Number(b.dataset.amount))));
    body.querySelectorAll("[data-worker-reclaim]").forEach((b) => b.addEventListener("click", () => reclaimWorkerBudget(Number(b.dataset.workerReclaim))));
    body.querySelectorAll("[data-worker-drink]").forEach((b) => b.addEventListener("click", () => buyWorkerDrink(Number(b.dataset.workerDrink))));
    const bf = body.querySelector("[data-buy-factory]"); if (bf) bf.addEventListener("click", buyFactory);
    const uf = body.querySelector("[data-upgrade-factory]"); if (uf) uf.addEventListener("click", upgradeFactory);
    const bm = body.querySelector("[data-buy-mine]"); if (bm) bm.addEventListener("click", buyMine);
    const um = body.querySelector("[data-upgrade-mine]"); if (um) um.addEventListener("click", upgradeMine);
    paintIcons(body);
    paintPackIcons(body);
  }

  function findPennyWorker(id) {
    return G.pennyWorkers.find((worker) => worker.id === id) || null;
  }

  function hirePennyWorker() {
    if (!G.crewUnlocked || G.pipes < WORKER_HIRE_PIPE_COST) return;
    const id = G.nextWorkerId++;
    G.pipes -= WORKER_HIRE_PIPE_COST;
    G.pennyWorkers.push({
      id,
      name: `Penny Monkey ${id}`,
      enabled: true,
      packKey: "standard",
      budget: 0,
      energy: workerMaxEnergy(),
      earned: 0,
      opened: 0,
      packsOpened: 0,
      xp: 0,
      specialization: "",
    });
    play("buy"); moneyBurst();
    toast("Crew hired. Give them a budget before day end.");
    grantBeerBoyDrink();
    scheduleSave(); refreshAll();
  }

  function renamePennyWorker(id) {
    const worker = findPennyWorker(id); if (!worker) return;
    const next = prompt("Name this penny monkey:", worker.name);
    if (next == null) return;
    const clean = next.trim().slice(0, 24);
    if (!clean) return;
    worker.name = clean;
    play("pop");
    scheduleSave(); renderCrew();
  }

  function togglePennyWorker(id) {
    const worker = findPennyWorker(id); if (!worker) return;
    worker.enabled = !worker.enabled;
    play("pop");
    scheduleSave(); refreshAll();
  }

  function setWorkerPack(id, packKey) {
    const worker = findPennyWorker(id); if (!worker) return;
    if (!PACKS[packKey] || packCurrency(packKey) !== "cash" || !packUnlocked(packKey)) return;
    worker.packKey = packKey;
    play("pop");
    scheduleSave(); renderCrew();
  }

  function setWorkerSpec(id, specKey) {
    const worker = findPennyWorker(id); if (!worker) return;
    if (specKey && !WORKER_SPECS[specKey]) return;
    if (!worker.specialization && (worker.xp || 0) < 50) return;
    worker.specialization = specKey;
    play("pop");
    toast(worker.specialization ? `${worker.name} is now a ${WORKER_SPECS[worker.specialization].name}.` : `${worker.name} forgot their specialty.`);
    scheduleSave(); renderCrew();
  }

  function fundPennyWorker(id, amount) {
    const worker = findPennyWorker(id); if (!worker) return;
    const cents = Math.max(0, Math.floor(Number(amount) || 0));
    if (cents <= 0 || G.cash < cents) return;
    G.cash -= cents;
    worker.budget += cents;
    play("cash");
    scheduleSave(); refreshAll();
  }

  function reclaimWorkerBudget(id) {
    const worker = findPennyWorker(id); if (!worker || worker.budget <= 0) return;
    G.cash += worker.budget;
    worker.budget = 0;
    play("cash");
    scheduleSave(); refreshAll();
  }

  function buyWorkerDrink(id) {
    const worker = findPennyWorker(id); if (!worker) return;
    const maxEnergy = workerMaxEnergy();
    if (worker.budget < WORKER_DRINK_COST || worker.energy >= maxEnergy) return;
    worker.budget -= WORKER_DRINK_COST;
    worker.energy = Math.min(maxEnergy, worker.energy + WORKER_DRINK_ENERGY);
    play("buy");
    scheduleSave(); renderCrew();
  }

  // ---- DEBT screen ----
  screensCtl.registerScreen("debt", {
    validStates: ["debt"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `<div class="table-bg" style="padding:1rem;min-height:70vh;color:#f4e4bc;"><div id="debt-body" class="pixel-border" style="max-width:35rem;margin:0 auto;background:#2a1a0f;padding:1rem;"></div></div>`;
      return s;
    },
    show() { renderDebt(); },
  });

  function renderDebt() {
    const scr = screensCtl.screens.debt; if (!scr || !scr.container) return;
    scr.container.el.querySelector("#debt-body").innerHTML = `
      <div style="font-family:'Press Start 2P';font-size:0.875rem;margin-bottom:0.625rem;">RAYMOND'S LEDGER</div>
      <div style="height:1.125rem;background:#000;border:0.1875rem solid #000;margin-bottom:0.75rem;">
        <div style="height:100%;width:${(G.day / DAYS_PER_WEEK) * 100}%;background:${G.day >= DAYS_PER_WEEK ? "#ff4444" : "var(--mint)"};transition:width 300ms;"></div>
      </div>
      <div style="font-family:'VT323';font-size:1.25rem;line-height:1.35;">
        Week <b>${G.week}</b> — Day <b>${G.day} / ${DAYS_PER_WEEK}</b> • Energy left: <b>${G.energy}/${currentEnergyMax()}${icon("energy")}</b><br>
        Earned this week: <b>${fmt$(G.weekStats.earned)}</b> (${G.weekStats.opened} pennies, ${G.weekStats.rolls} rolls)<br>
        Raymond's goal is <b>${fmt$(weeklyRent())}</b> when the week ends.<br>
        Current cash: <b>${fmt$(G.cash)}</b><br>
        ${G.debt > 0 ? `<span style="color:#ff6b6b;">Debt owed: ${fmt$(G.debt)} — debt streak ${G.debtWeeks}/2.</span><br>` : ""}
        Red Pennies: <b style="color:#ff6b6b;">${icon("redpenny2")} ${G.redPennies}</b> — current value boost <b>${redPennyValueMult().toFixed(2)}x</b>, kept through resets.
      </div>
      <div style="margin-top:0.75rem;display:flex;gap:0.5rem;flex-wrap:wrap;">
        <button id="btn-end-day-2" style="background:var(--accent);color:white;">END DAY ${icon("moon")}</button>
        ${G.debt > 0 ? `<button id="btn-pay-debt" ${G.cash <= 0 ? "disabled" : ""} style="background:#f4e4bc;color:#1a0f08;">PAY ${fmt$(Math.min(G.cash, G.debt))} DEBT WITH CASH</button>` : ``}
        ${G.debt > 0 ? `<button id="btn-bailout" ${G.redPennies < bailOutCost() ? "disabled" : ""} style="background:#1a0f08;color:#ff6b6b;">TRADE ${icon("redpenny2")} ${bailOutCost()} TO CLEAR DEBT</button>` : ``}
        <button id="btn-reset-run" ${G.debt > 0 ? "disabled" : ""} style="background:#ff4444;color:white;">RESET RUN ${icon("redpenny2")} (+${redPenniesOnReset()})</button>
        <button id="btn-debt-back">BACK TO TABLE</button>
      </div>
      <div style="margin-top:0.875rem;font-family:'VT323';font-size:1rem;opacity:.7;">“Reset means you walk away with the red ones. Everything else stays on my table.” — Raymond</div>`;
    scr.container.el.querySelector("#btn-end-day-2").addEventListener("click", endDay);
    scr.container.el.querySelector("#btn-reset-run").addEventListener("click", resetRun);
    scr.container.el.querySelector("#btn-debt-back").addEventListener("click", () => gsm.setState("counter"));
    const pd = scr.container.el.querySelector("#btn-pay-debt"); if (pd) pd.addEventListener("click", payDebtWithCash);
    const bo = scr.container.el.querySelector("#btn-bailout"); if (bo) bo.addEventListener("click", bailOut);
  }

  // ---- LOSS screen ----
  screensCtl.registerScreen("lost", {
    validStates: ["lost"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `<div class="table-bg" style="padding:1rem;min-height:70vh;color:#f4e4bc;display:flex;align-items:center;justify-content:center;"><div id="lost-body" class="pixel-border" style="max-width:35rem;width:100%;background:#2a1a0f;padding:1rem;text-align:center;"></div></div>`;
      return s;
    },
    show() { renderLost(); },
  });

  function renderLost() {
    const scr = screensCtl.screens.lost; if (!scr || !scr.container) return;
    scr.container.el.querySelector("#lost-body").innerHTML = `
      <div style="display:flex;justify-content:center;">${pixelIcon("raymond", 5)}</div>
      <div style="font-family:'Press Start 2P';font-size:0.875rem;margin:0.625rem 0;color:#ff4444;">GAME OVER</div>
      <div style="font-family:'VT323';font-size:1.35rem;line-height:1.3;max-width:25rem;margin:0 auto;">
        Two debt weeks in a row. Raymond closes the ledger and takes the table.<br>
        Final debt: <b style="color:#ff6b6b;">${fmt$(G.debt)}</b>
      </div>
      <div style="margin-top:0.875rem;">
        <button id="lost-start-over" style="background:var(--accent);color:white;">START OVER</button>
      </div>`;
    paintIcons(scr.container.el);
    scr.container.el.querySelector("#lost-start-over").addEventListener("click", startOverAfterLoss);
  }

  // ---- SETTINGS screen ----
  const SETTINGS_TABS = [
    ["game", "GAME"],
    ["sound", "SOUND"],
    ["visuals", "VISUALS"],
    ["access", "ACCESSIBILITY"],
  ];
  let settingsTab = "game";
  screensCtl.registerScreen("settings", {
    validStates: ["settings"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `<div class="table-bg" style="padding:1rem;min-height:70vh;"><div id="settings-body" style="max-width:61.25rem;margin:0 auto;"></div></div>`;
      return s;
    },
    show() { renderSettings(); },
  });

  const VISUAL_FILTERS = [
    ["film", "Film grain + pixel dither", "Default arcade texture with light grain and copper tint."],
    ["crt", "CRT scanlines", "Classic scanlines with heavier edge darkening."],
    ["pixel", "Pixel grid", "Visible pixel-grid overlay for a chunkier screen."],
    ["dither", "Dither only", "Patterned dither without scanline bands."],
    ["loupe", "Jeweler's Loupe", "Sharp detail, subtle edge darkening, metallic highlights, shallow depth of field."],
    ["museum", "Museum Display", "Neutral lighting with soft bloom on reflective surfaces."],
    ["auction", "Auction House", "Rich contrast, warm copper color grading, crisp details."],
    ["macro", "Macro Photography", "Tiny depth of field, specular highlights, high realism."],
    ["collector", "Coin Collector", "Slight paper texture, warm tones, very high sharpness, minimal post-processing."],
    ["off", "Off", "No overlay filter."],
  ];

  function settingsToggleRow(id, checked, label, hint) {
    return `<label style="display:flex;gap:0.5rem;align-items:flex-start;font-family:'VT323';font-size:1.1875rem;cursor:pointer;margin-top:0.375rem;line-height:1.15;">
        <input id="${id}" type="checkbox" ${checked ? "checked" : ""} style="margin-top:0.15rem;flex-shrink:0;">
        <span>${label}${hint ? `<br><small style="color:#5a2a0f;">${hint}</small>` : ""}</span>
      </label>`;
  }

  function renderSettings() {
    const scr = screensCtl.screens.settings; if (!scr || !scr.container) return;
    const body = scr.container.el.querySelector("#settings-body");
    const visualFilter = G.settings.visualFilter || "film";
    const currentFilter = VISUAL_FILTERS.find(([value]) => value === visualFilter) || VISUAL_FILTERS[0];

    const gamePanel = `
      <div style="font-family:'VT323';font-size:1.125rem;line-height:1.3;">
        Red Pennies: <b style="color:#cc3322;">${icon("redpenny2")} ${G.redPennies}</b> (${redPennyValueMult().toFixed(2)}x penny value, kept through resets)<br>
        Reset bonus: <b style="color:#cc3322;">${icon("redpenny2")} ${redPenniesOnReset()}</b>${G.debt > 0 ? ` — clear ${fmt$(G.debt)} debt first` : ""}
      </div>
      <div style="margin-top:0.5rem;display:flex;gap:0.5rem;flex-wrap:wrap;">
        <button id="set-reset" ${G.debt > 0 ? "disabled" : ""} style="background:#ff4444;color:white;">RESET RUN ${icon("redpenny2")} (+${redPenniesOnReset()})</button>
        <button id="set-tutorial">PLAY TUTORIAL ${icon("book")}</button>
      </div>

      <div style="font-family:'Press Start 2P';font-size:0.625rem;margin:1rem 0 0.375rem;">RED PERKS</div>
      <div style="display:grid;gap:0.5rem;">
        ${Object.entries(PRESTIGE_PERKS).map(([key, perk]) => {
          const lvl = prestigeLevel(key);
          const maxed = lvl >= perk.max;
          const cost = perk.cost(lvl);
          return `<div class="pixel-border" style="background:#fff;padding:0.5rem;">
            <div style="display:flex;justify-content:space-between;gap:0.5rem;align-items:center;flex-wrap:wrap;">
              <div style="flex:1;min-width:12rem;">
                <div style="font-family:'Press Start 2P';font-size:0.5625rem;">${perk.name} [${lvl}/${perk.max}]</div>
                <div style="font-family:'VT323';font-size:1rem;margin-top:0.25rem;">${perk.desc}</div>
              </div>
              <button data-prestige="${key}" ${maxed || G.redPennies < cost ? "disabled" : ""} style="background:#7a1010;color:white;">${maxed ? "MAX" : `${icon("redpenny2")} ${cost}`}</button>
            </div>
          </div>`;
        }).join("")}
      </div>`;

    const soundPanel = `
      <div style="font-family:'Press Start 2P';font-size:0.625rem;margin:0 0 0.375rem;">VOLUME</div>
      <div style="display:flex;align-items:center;gap:0.625rem;">
        <input id="set-volume" type="range" min="0" max="100" value="${Math.round((G.settings.volume ?? 1) * 100)}" style="flex:1;">
        <span id="set-volume-num" style="font-family:'Press Start 2P';font-size:0.625rem;min-width:2.75rem;text-align:right;">${Math.round((G.settings.volume ?? 1) * 100)}%</span>
      </div>
      ${settingsToggleRow("set-mute", G.settings.muteSfx, "Mute all sound effects", "Silences every click, crack and cash chime.")}

      <div style="font-family:'Press Start 2P';font-size:0.625rem;margin:1rem 0 0.375rem;">SOUND TEST</div>
      <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
        <button data-sound-test="pop">CLICK</button>
        <button data-sound-test="cash">CASH</button>
        <button data-sound-test="win">WIN</button>
      </div>`;

    const visualsPanel = `
      <div style="font-family:'Press Start 2P';font-size:0.625rem;margin:0 0 0.375rem;">UI SCALE</div>
      <div style="display:flex;align-items:center;gap:0.75rem;">
        <input id="set-scale" type="range" min="100" max="250" step="25" value="${Math.round((G.settings.uiScale ?? 2) * 100)}" style="flex:1;">
        <span id="set-scale-num" style="font-family:'Press Start 2P';font-size:0.625rem;min-width:2.75rem;text-align:right;">${Math.round((G.settings.uiScale ?? 2) * 100)}%</span>
      </div>

      <div style="font-family:'Press Start 2P';font-size:0.625rem;margin:1rem 0 0.375rem;">VISUAL FILTER</div>
      <select id="set-filter" style="width:100%;font-family:'VT323';font-size:1.25rem;padding:0.375rem;background:#fff;color:#1a0f08;border:0.1875rem solid #000;">
        ${VISUAL_FILTERS.map(([value, label]) => `<option value="${value}" ${visualFilter === value ? "selected" : ""}>${label}</option>`).join("")}
      </select>
      <div id="set-filter-desc" style="font-family:'VT323';font-size:1.05rem;line-height:1.2;margin-top:0.375rem;color:#5a2a0f;">${escapeHtml(currentFilter[2])}</div>`;

    const accessPanel = `
      ${settingsToggleRow("set-flash", G.settings.reduceFlash, "Reduce flashing & screen shake")}
      ${settingsToggleRow("set-motion", G.settings.reduceMotion, "Reduce motion", "Calm background, no holo shimmer.")}
      ${settingsToggleRow("set-particles", G.settings.reduceParticles, "Reduce particles", "Skips coin bursts and confetti effects.")}
      ${settingsToggleRow("set-contrast", G.settings.highContrast, "High contrast", "Darker text and heavier borders for readability.")}
      ${settingsToggleRow("set-largetext", G.settings.largeText, "Larger text", "Bumps up interface text size across the game.")}
      ${settingsToggleRow("set-analytics-optout", G.settings.analyticsOptOut, "Opt out of anonymous analytics", "No cookies or personal data are ever collected; this turns off the anonymous play-count pings entirely.")}`;

    const panelByTab = { game: gamePanel, sound: soundPanel, visuals: visualsPanel, access: accessPanel };
    const activeLabel = (SETTINGS_TABS.find(([key]) => key === settingsTab) || SETTINGS_TABS[0])[1];
    const tabNav = SETTINGS_TABS.map(([key, label]) => `
      <button data-settings-tab="${key}" class="${settingsTab === key ? "active" : ""}" style="width:100%;text-align:left;background:${settingsTab === key ? "var(--accent)" : "#1a0f08"};color:#f4e4bc;">${label}</button>
    `).join("");

    body.innerHTML = `
      <div style="display:grid;grid-template-columns:minmax(8.75rem,12rem) minmax(0,1fr);gap:0.875rem;align-items:start;">
        <div class="paper-bg pixel-border" style="padding:0.75rem;">
          <div style="text-align:center;font-size:2.25rem;">${icon("book")}</div>
          <div style="font-family:'Press Start 2P';font-size:0.625rem;text-align:center;color:#1a0f08;margin:0.375rem 0 0.625rem;">OPTIONS</div>
          <div style="display:grid;gap:0.375rem;">${tabNav}</div>
        </div>
        <div class="paper-bg pixel-border" style="padding:0.875rem;min-width:0;color:#1a0f08;">
          <div style="font-family:'Press Start 2P';font-size:0.75rem;color:#1a0f08;margin-bottom:0.875rem;">${activeLabel}</div>
          <div>${panelByTab[settingsTab] || panelByTab.game}</div>
        </div>
      </div>`;

    body.querySelectorAll("[data-settings-tab]").forEach((b) => b.addEventListener("click", () => { settingsTab = b.dataset.settingsTab; play("pop"); renderSettings(); }));

    const reset = body.querySelector("#set-reset"); if (reset) reset.addEventListener("click", resetRun);
    const tut = body.querySelector("#set-tutorial"); if (tut) tut.addEventListener("click", showTutorial);
    body.querySelectorAll("[data-prestige]").forEach((b) => b.addEventListener("click", () => buyPrestige(b.dataset.prestige)));
    body.querySelectorAll("[data-sound-test]").forEach((b) => b.addEventListener("click", () => play(b.dataset.soundTest)));

    const vol = body.querySelector("#set-volume");
    if (vol) {
      vol.addEventListener("input", () => {
        G.settings.volume = vol.value / 100;
        body.querySelector("#set-volume-num").textContent = `${vol.value}%`;
        scheduleSave();
      });
      vol.addEventListener("change", () => play("pop"));
    }
    const mute = body.querySelector("#set-mute");
    if (mute) mute.addEventListener("change", (e) => { G.settings.muteSfx = e.target.checked; scheduleSave(); if (!e.target.checked) play("pop"); });

    const sc = body.querySelector("#set-scale");
    if (sc) sc.addEventListener("input", () => {
      G.settings.uiScale = Number(sc.value) / 100;
      body.querySelector("#set-scale-num").textContent = `${sc.value}%`;
      applySettings(); scheduleSave();
    });
    const filter = body.querySelector("#set-filter");
    if (filter) filter.addEventListener("change", (e) => {
      G.settings.visualFilter = e.target.value;
      const nextFilter = VISUAL_FILTERS.find(([value]) => value === e.target.value) || VISUAL_FILTERS[0];
      body.querySelector("#set-filter-desc").textContent = nextFilter[2];
      applySettings(); scheduleSave(); play("pop");
    });

    const flash = body.querySelector("#set-flash");
    if (flash) flash.addEventListener("change", (e) => { G.settings.reduceFlash = e.target.checked; scheduleSave(); });
    const motion = body.querySelector("#set-motion");
    if (motion) motion.addEventListener("change", (e) => { G.settings.reduceMotion = e.target.checked; applySettings(); scheduleSave(); });
    const particles = body.querySelector("#set-particles");
    if (particles) particles.addEventListener("change", (e) => { G.settings.reduceParticles = e.target.checked; scheduleSave(); });
    const contrast = body.querySelector("#set-contrast");
    if (contrast) contrast.addEventListener("change", (e) => { G.settings.highContrast = e.target.checked; applySettings(); scheduleSave(); });
    const largetext = body.querySelector("#set-largetext");
    if (largetext) largetext.addEventListener("change", (e) => { G.settings.largeText = e.target.checked; applySettings(); scheduleSave(); });
    const analyticsOptOut = body.querySelector("#set-analytics-optout");
    if (analyticsOptOut) analyticsOptOut.addEventListener("change", (e) => { G.settings.analyticsOptOut = e.target.checked; scheduleSave(); });
  }

  // ---- INTRO overlay (engine typewriter dialogue) ----
  const tw = new TypewriterDialogueManager({
    defaultSpeaker: "RAYMOND THE BEAR",
    typeSpeed: 0.024,
    autoAdvanceEnabled: () => false,
    onWordRevealed: () => play("tick"),
  });

  screensCtl.registerScreen("intro", {
    validStates: ["intro"],
    create() {
      const s = makeScreen(overlayRoot);
      s.el.innerHTML = `
        <div class="modal-wrap">
          <div class="paper-bg pixel-border" style="max-width:35rem;width:100%;padding:1.25rem;">
            <div style="display:flex;gap:1rem;align-items:flex-start;flex-wrap:wrap;">
              ${pixelIcon("raymond", 5)}
              <div style="flex:1;min-width:13.75rem;">
                <div style="font-family:'Press Start 2P';font-size:0.75rem;margin-bottom:0.75rem;color:#1a0f08;">RAYMOND THE BEAR</div>
                <div id="intro-text" class="typewriter" style="color:#2a1a0f;min-height:5.625rem;"></div>
                <div id="intro-buttons" style="display:flex;gap:0.625rem;margin-top:0.875rem;flex-wrap:wrap;align-items:center;width:100%;">
                  <div id="intro-actions" style="display:flex;gap:0.625rem;flex-wrap:wrap;align-items:center;"></div>
                  <button id="intro-skip" type="button" aria-label="Skip Raymond's opening cutscene" style="margin-left:auto;background:#1a0f08;color:#f4e4bc;">SKIP CUTSCENE ⏭</button>
                </div>
                <div style="margin-top:0.625rem;font-size:0.875rem;opacity:.7;color:#2a1a0f;">Raymond slams one heavy paw onto a roll of pennies. The table shakes.</div>
              </div>
            </div>
          </div>
        </div>`;
      paintIcons(s.el);
      // Wired once, and never re-created: renderIntro() runs on every revealed
      // character, and a button rebuilt between mousedown and mouseup never emits
      // a click, so a rebuilt SKIP only worked once the line had finished typing.
      s.el.querySelector("#intro-skip").addEventListener("click", skipIntro);
      return s;
    },
    show() { renderIntro(); },
  });

  const INTRO_LINES = [
    { id: "l1", text: "Listen, kid. The government stopped printing pennies, I am gonna get on top of this the Copper market is about to explode", nextId: "l2" },
    { id: "l2", text: "Banks still give rolls out at face value. Inside those rolls are old copper cents worth more than one cent to the right buyer.", nextId: "l3" },
    { id: "l3", text: "You crack the rolls. I watch the copper market. Every week I set a haul goal. Miss it and the shortfall goes in the ledger.", nextId: "l4" },
    { id: "l4", text: "YOU IN?", choices: [{ id: "yes", label: "YES, I'M IN", nextId: "l5" }] },
    { id: "l5", text: "Good. Bring me copper, key dates, and anything weird. The penny is dead. The penny market is awake." },
  ];

  function startIntro() {
    tw.start(INTRO_LINES, {
      onComplete() {
        play("win"); flash(); shake();
        hasSave = true;
        scheduleSave();
        gsm.setState("counter");
      },
    });
  }

  function skipIntro() {
    if (!tw.isOpen()) return;
    play("pop");
    tw.close();
  }

  function renderIntro() {
    const scr = screensCtl.screens.intro; if (!scr || !scr.container) return;
    const el = scr.container.el;
    const snap = tw.getSnapshot();
    const textEl = el.querySelector("#intro-text");
    const isQuestion = tw.current && tw.current.choices.length > 0;
    textEl.innerHTML = isQuestion && snap.isFullyTyped
      ? `<strong style="font-family:'Press Start 2P';font-size:0.875rem;">“${snap.visibleText}”</strong>`
      : `“${snap.visibleText}”<span class="cursor">&nbsp;</span>`;

    // Only the line-advance controls churn per character. The SKIP button lives in
    // the static markup so it stays clickable while Raymond is still talking.
    const btns = el.querySelector("#intro-actions");
    btns.innerHTML = "";
    if (!snap.isFullyTyped) {
      const b = document.createElement("button");
      b.textContent = "SHOW LINE ▶";
      b.addEventListener("click", () => { tw.advance(); play("pop"); });
      btns.appendChild(b);
    } else if (isQuestion) {
      const yes = document.createElement("button");
      yes.textContent = "YES, I'M IN";
      yes.style.background = "var(--mint)";
      yes.addEventListener("click", () => { tw.choose(0); play("pop"); });
      const no = document.createElement("button");
      no.textContent = "NO";
      no.disabled = true;
      no.title = "Raymond doesn't accept no";
      no.style.background = "#ccc";
      btns.appendChild(yes); btns.appendChild(no);
    } else {
      const b = document.createElement("button");
      b.textContent = "NEXT ▶";
      b.addEventListener("click", () => { tw.advance(); play("pop"); });
      btns.appendChild(b);
    }
  }
  tw.onChange(() => { if (gsm.is("intro")) renderIntro(); });

  const CREW_UNLOCK_CUTSCENE = [
    "Two weeks in and you haven't quit. That's two weeks longer than most, kid.",
    "You understand the spread now: bank pennies at face value, copper sold into a market that forgot how to calm down.",
    "The table is too small. Bank rolls stay our bread and butter, but a real copper operation needs pipes, old fittings, whatever the walls are hiding.",
    "Bring me copper pipes. Pipes hire assistants. Assistants mean more rolls opened before the market cools off.",
    "Each assistant gets a name, a bank-roll assignment, a budget, and an energy bar. You fund them, they buy packs, they open them at day end.",
    "If they run out of budget, they stop. If they run out of energy, they stop. Buy them drinks or let them sleep it off.",
    `I am giving you ${CREW_UNLOCK_PIPE_GRANT} pipes to start. Open the CREW tab and build me a copper operation.`,
  ];

  function showCrewUnlockCutscene(onDone) {
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap";
    let step = 0;
    const render = () => {
      const last = step === CREW_UNLOCK_CUTSCENE.length - 1;
      wrap.innerHTML = `
        <div class="paper-bg pixel-border" style="max-width:38rem;width:100%;padding:1.25rem;">
          <div style="display:flex;gap:1rem;align-items:flex-start;flex-wrap:wrap;">
            ${pixelIcon("raymond", 5)}
            <div style="flex:1;min-width:14rem;color:#2a1a0f;">
              <div style="font-family:'Press Start 2P';font-size:0.75rem;margin-bottom:0.75rem;">RAYMOND THE BEAR</div>
              <div style="font-family:'VT323';font-size:1.45rem;line-height:1.25;min-height:7rem;">"${CREW_UNLOCK_CUTSCENE[step]}"</div>
              <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;flex-wrap:wrap;margin-top:0.875rem;">
                <div style="font-family:'Press Start 2P';font-size:0.5rem;opacity:.65;">${step + 1} / ${CREW_UNLOCK_CUTSCENE.length}</div>
                <div style="display:flex;gap:0.5rem;align-items:center;">
                  ${last ? "" : `<button id="crew-cutscene-skip" style="background:#ccc;color:#1a0f08;">SKIP ⏭</button>`}
                  <button id="crew-cutscene-next" style="background:${last ? "var(--accent)" : "var(--mint)"};color:${last ? "white" : "#1a0f08"};">${last ? "OPEN CREW ▶" : "NEXT ▶"}</button>
                </div>
              </div>
            </div>
          </div>
        </div>`;
      paintIcons(wrap);
      const finish = () => { wrap.remove(); if (onDone) onDone(); };
      wrap.querySelector("#crew-cutscene-next").addEventListener("click", () => {
        play("pop");
        if (!last) { step += 1; render(); return; }
        finish();
      });
      const skipBtn = wrap.querySelector("#crew-cutscene-skip");
      if (skipBtn) skipBtn.addEventListener("click", () => { play("pop"); finish(); });
    };
    render();
    overlayRoot.appendChild(wrap);
  }

  // -------------------------------------------------------------------------
  // Raymond's weekly cut (engine countdown timer) + market hype drift
  // -------------------------------------------------------------------------
  function fullDrinkAvailable() { return G.week > 1 || G.day >= 3; }
  function redPenniesOnReset() { return Math.floor(Math.sqrt(Math.max(0, G.lifetimeEarned) / 25000)); }

  function refreshAll() {
    renderTopbar(); renderTabs();
    if (gsm.is("counter")) renderCounter();
    if (gsm.is("run")) renderTree();
    if (gsm.is("open")) renderOpen();
    if (gsm.is("collection")) renderCollection();
    if (gsm.is("items")) renderItems();
    if (gsm.is("shop")) renderShop();
    if (gsm.is("crew")) renderCrew();
    if (gsm.is("debt")) renderDebt();
    if (gsm.is("market")) renderMarket();
    if (gsm.is("settings")) renderSettings();
  }

  function shouldRunRaymondDuel() {
    return G.week > 0
      && G.week % RAYMOND_DUEL_INTERVAL === 0
      && G.day >= DAYS_PER_WEEK
      && G.raymondDuelLastWeek !== G.week;
  }

  function raymondDuelPackKeys() {
    const keys = Object.keys(PACKS).filter((key) => {
      const pk = PACKS[key];
      return pk && packCurrency(key) === "cash" && G.week >= pk.unlockWeek;
    });
    return keys.length ? keys : ["standard", "lucky", "premium"];
  }

  function makeRaymondDuelTable() {
    const keys = raymondDuelPackKeys();
    return Array.from({ length: RAYMOND_DUEL_TABLE_PACKS }, (_, index) => {
      const packKey = keys[Math.floor(marketRng.random() * keys.length)] || "standard";
      const seed = rollRng.int(1, 2 ** 31 - 1);
      const value = generateRoll(seed, G.upgrades, packKey).reduce((sum, penny) => sum + finalPennyValue(penny), 0);
      return { index, packKey, value, owner: "" };
    });
  }

  function showRaymondDuel(onDone) {
    G.raymondDuelLastResult = null;

    const table = makeRaymondDuelTable();
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap";
    let playerPicks = 0;
    let revealed = false;

    const render = () => {
      const playerTotal = table.filter((slot) => slot.owner === "player").reduce((sum, slot) => sum + slot.value, 0);
      const raymondTotal = table.filter((slot) => slot.owner === "raymond").reduce((sum, slot) => sum + slot.value, 0);
      const pot = playerTotal + raymondTotal;
      const result = revealed
        ? playerTotal > raymondTotal ? "YOU WIN THE POT" : "RAYMOND WINS"
        : `PICK ${RAYMOND_DUEL_PICK_COUNT - playerPicks} MORE`;
      const resultCopy = revealed
        ? playerTotal > raymondTotal
          ? `${fmt$(pot)} added to your cash.`
          : `Next week's goal doubles. Raymond keeps the ${fmt$(pot)} pot.`
        : "All packs have the same back. The money is inside.";
      wrap.innerHTML = `
        <div class="paper-bg pixel-border" style="width:min(38rem,calc(100vw - 2rem));padding:1rem;color:#1a0f08;">
          <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;flex-wrap:wrap;">
            <div>
              <div style="font-family:'Press Start 2P';font-size:0.75rem;">RAYMOND'S FIVE-WEEK TABLE</div>
              <div style="font-family:'VT323';font-size:1.15rem;margin-top:0.25rem;color:#5a2a0f;">You pick three packs. Raymond picks three. Bigger total wins the pot.</div>
            </div>
            <div class="chip" style="background:#1a0f08;color:#f4e4bc;">WEEK ${G.week}</div>
          </div>
          <div style="margin:0.875rem 0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0.5rem;">
            ${table.map((slot) => {
              const pk = PACKS[slot.packKey] || PACKS.standard;
              const picked = !!slot.owner;
              const faceStyle = revealed && picked ? `background:linear-gradient(135deg, ${pk.colors[0]}, ${pk.colors[1]});color:#f4e4bc;` : "background:#2a1a0f;color:#f4e4bc;";
              const label = revealed && picked
                ? `${slot.owner === "player" ? "YOU" : "RAYMOND"}<br><b>${fmt$(slot.value)}</b><small>${escapeHtml(pk.name)}</small>`
                : picked
                  ? `${slot.owner === "player" ? "YOUR PICK" : "RAYMOND"}<br><b>SEALED</b>`
                  : `${icon("pack", "spr-lg")}<br><b>SEALED</b>`;
              return `<button data-duel-pack="${slot.index}" ${revealed || picked || playerPicks >= RAYMOND_DUEL_PICK_COUNT ? "disabled" : ""} class="pixel-border" style="${faceStyle}min-height:6.75rem;padding:0.5rem;font-family:'Press Start 2P';font-size:0.55rem;line-height:1.45;text-align:center;">
                ${label}
              </button>`;
            }).join("")}
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0.5rem;margin-bottom:0.875rem;">
            <div class="pixel-border" style="background:#fff;padding:0.5rem;text-align:center;"><div style="font-family:'Press Start 2P';font-size:0.5rem;">YOU</div><b style="font-family:'VT323';font-size:1.5rem;">${revealed ? fmt$(playerTotal) : `${playerPicks}/${RAYMOND_DUEL_PICK_COUNT}`}</b></div>
            <div class="pixel-border" style="background:#fff;padding:0.5rem;text-align:center;"><div style="font-family:'Press Start 2P';font-size:0.5rem;">POT</div><b style="font-family:'VT323';font-size:1.5rem;">${revealed ? fmt$(pot) : "HIDDEN"}</b></div>
            <div class="pixel-border" style="background:#fff;padding:0.5rem;text-align:center;"><div style="font-family:'Press Start 2P';font-size:0.5rem;">RAYMOND</div><b style="font-family:'VT323';font-size:1.5rem;">${revealed ? fmt$(raymondTotal) : "WAITING"}</b></div>
          </div>
          <div style="font-family:'Press Start 2P';font-size:0.7rem;text-align:center;color:${revealed && playerTotal <= raymondTotal ? "#cc3322" : "#1a0f08"};">${result}</div>
          <div style="font-family:'VT323';font-size:1.15rem;text-align:center;margin-top:0.375rem;color:#5a2a0f;">${resultCopy}</div>
          <div style="display:flex;justify-content:center;margin-top:0.875rem;">
            <button id="duel-continue" ${revealed ? "" : "disabled"} style="background:var(--accent);color:white;">CONTINUE TO WEEK SUMMARY</button>
          </div>
        </div>`;
      paintIcons(wrap);
      wrap.querySelectorAll("[data-duel-pack]").forEach((button) => {
        button.addEventListener("click", () => {
          const slot = table[Number(button.dataset.duelPack)];
          if (!slot || slot.owner || revealed || playerPicks >= RAYMOND_DUEL_PICK_COUNT) return;
          slot.owner = "player";
          playerPicks += 1;
          play("pop");
          if (playerPicks >= RAYMOND_DUEL_PICK_COUNT) {
            const remaining = table.filter((entry) => !entry.owner);
            for (let i = 0; i < RAYMOND_DUEL_PICK_COUNT && remaining.length; i++) {
              const pickIndex = Math.floor(marketRng.random() * remaining.length);
              remaining.splice(pickIndex, 1)[0].owner = "raymond";
            }
            revealed = true;
            const finalPlayerTotal = table.filter((entry) => entry.owner === "player").reduce((sum, entry) => sum + entry.value, 0);
            const finalRaymondTotal = table.filter((entry) => entry.owner === "raymond").reduce((sum, entry) => sum + entry.value, 0);
            const finalPot = finalPlayerTotal + finalRaymondTotal;
            const playerWon = finalPlayerTotal > finalRaymondTotal;
            if (playerWon) {
              G.cash += finalPot;
              G.lifetimeEarned += finalPot;
              G.stats = normalizeStats(G.stats);
              G.stats.totalEarnedCents += finalPot;
              if (G.debt > 0) G.stats.cutThroatRaymondWin = true;
              G.raymondDuelGoalMultiplier = 1;
              play("win"); moneyBurst();
            } else {
              G.raymondDuelGoalMultiplier = 2;
              play("thud"); shake();
            }
            G.raymondDuelLastWeek = G.week;
            G.raymondDuelLastResult = {
              week: G.week,
              playerTotal: finalPlayerTotal,
              raymondTotal: finalRaymondTotal,
              pot: finalPot,
              won: playerWon,
            };
            checkAchievements(true);
            scheduleSave();
          }
          render();
        });
      });
      wrap.querySelector("#duel-continue").addEventListener("click", () => {
        if (!revealed) return;
        wrap.remove();
        if (onDone) onDone();
      });
    };
    render();
    overlayRoot.appendChild(wrap);
  }

  function showCopperDraft(onDone) {
    if (!G.draftPending) { if (onDone) onDone(); return; }
    if (document.querySelector(".copper-draft-wrap")) return;
    const offers = ensureDraftOffers();
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap copper-draft-wrap";
    wrap.innerHTML = `
      <div class="copper-draft pixel-border">
        <div class="copper-draft-head">
          <div>${pixelIcon("raymond", 2.5)}</div>
          <div><span>WEEK ${G.week} PERMIT</span><h2>RAYMOND'S COPPER DRAFT</h2><p>Pick one. Stack it later or turn the run in a new direction.</p></div>
        </div>
        <div class="copper-draft-grid">${offers.map((key) => {
          const def = COPPER_DRAFT_DEFS[key];
          const current = runPerkLevel(key);
          return `<button data-draft-pick="${key}" class="copper-draft-card">
            <span>${escapeHtml(def.tag)}</span>
            <b>${escapeHtml(def.name)}</b>
            <small>${escapeHtml(def.desc)}</small>
            <em>${current ? `STACK ${current} → ${current + 1}` : "NEW BUILD PIECE"}</em>
          </button>`;
        }).join("")}</div>
        <div class="copper-draft-quote">"I made three good permits. Legally, one of them has to be yours."</div>
      </div>`;
    overlayRoot.appendChild(wrap);
    paintIcons(wrap);
    wrap.querySelectorAll("[data-draft-pick]").forEach((button) => {
      button.addEventListener("click", () => {
        const key = button.dataset.draftPick;
        if (!G.draftPending || !COPPER_DRAFT_DEFS[key]) return;
        const energyBefore = currentEnergyMax();
        G.runPerks = normalizeRunPerks(G.runPerks);
        G.runPerks[key] += 1;
        G.draftPending = false;
        G.draftOffers = [];
        const energyGain = currentEnergyMax() - energyBefore;
        if (energyGain > 0) G.energy = normalizeEnergy(G.energy + energyGain);
        G.weeklyGoal = calculateWeeklyGoal(G.week, G.cash);
        play("win"); moneyBurst();
        wrap.remove();
        toast(`${COPPER_DRAFT_DEFS[key].name} added to the run. Stack ${G.runPerks[key]}.`);
        scheduleSave();
        refreshAll();
        if (onDone) onDone();
      });
    });
  }

  let pendingWeekCarryover = null;
  let pendingWeekFullEnergy = null;
  function endDay() {
    if (G.openRoll && G.openRoll.phase !== "done") { toast("Finish the open roll first, kid."); gsm.setState("open"); return; }
    const carryover = energyCharmCarryover();
    const endedWithFullEnergy = G.energy >= currentEnergyMax();
    const dayStartHype = Math.max(0.75, Number(G.marketDayStartHype) || G.hype);
    let dayIncome = 0;
    if (G.printers > 0) {
      const minted = printerPenniesPerDay();
      const income = redDollarGain(minted * PRINTER_PENNY_VALUE);
      G.cash += income;
      dayIncome += income;
      G.lifetimeEarned += income;
      toast(`${icon("printer")} Printers made ${minted} pennies → Raymond paid ${fmt$(income)}`, { html: true });
    }
    if (G.factories > 0) {
      const income = redDollarGain(factoryDailyIncome());
      G.cash += income;
      dayIncome += income;
      G.lifetimeEarned += income;
      toast(`${icon("factory")} Factories processed copper contracts for ${fmt$(income)}.`, { html: true });
    }
    if (G.mines > 0) {
      const pipes = redDollarGain(mineDailyPipes());
      G.pipes += pipes;
      toast(`${icon("pick")} Mines pulled up ${icon("pipe")} ${pipes} copper pipe${pipes === 1 ? "" : "s"}.`, { html: true });
    }
    const crewReport = processPennyCrew();
    if (crewReport) {
      toast(`Crew opened ${crewReport.packs} pack${crewReport.packs === 1 ? "" : "s"} for ${fmt$(crewReport.earned)}${crewReport.red ? ` and found ${icon("redpenny2")} ${crewReport.red}` : ""}.`, { html: true });
    }
    if (marketBetActive()) {
      const bet = G.marketDirectionBet;
      const actualUp = G.hype >= dayStartHype;
      const correct = bet.direction === (actualUp ? "up" : "down");
      if (correct) {
        const bonus = Math.max(1, Math.round(dayIncome * 0.15));
        const paid = redDollarGain(bonus);
        G.cash += paid;
        G.lifetimeEarned += paid;
        toast(`${icon("briefcase")} Market call hit: +${fmt$(paid)}.`, { html: true });
      } else {
        const payout = redDollarGain(10000);
        G.cash += payout;
        G.lifetimeEarned += payout;
        G.printers += 1;
        toast(`${icon("briefcase")} Market call missed: ${fmt$(payout)} and a free copper printer.`, { html: true });
      }
      G.marketDirectionBet = null;
    }
    play("thud");
    if (G.day >= DAYS_PER_WEEK) {
      pendingWeekCarryover = carryover;
      pendingWeekFullEnergy = endedWithFullEnergy;
      if (shouldRunRaymondDuel()) showRaymondDuel(endWeek);
      else endWeek();
      return;
    }
    track("day_end", { week: G.week, day: G.day, cash: G.cash });
    G.day += 1;
    resetDailySupplies();
    setNextDayDollarBonus(endedWithFullEnergy);
    refillEnergy(carryover);
    if (packMasteryUpgradeHas("suedForGlizzies")) awardSmudgePenny("sleep");
    if (packMasteryUpgradeHas("smudgeGlizzy") && recentSmudgeSeen()) {
      G.glizzyCredits += 1;
      toast(`${icon("drink")} Smudge Glizzy: +1 free glizzy credit today.`, { html: true });
    }
    recoverPennyWorkers();
    processDollarTreeDaily();
    processPackMasteryDaily();
    ensureContracts(true);
    G.marketDayStartHype = G.hype;
    if (G.day === 3 && G.week === 1) toast(`${icon("drink")} FULL ENERGY DRINKS now in the shop!`, { html: true });
    toast(`${icon("moon")} Day ${G.day} begins. Energy back to ${G.energy}${icon("energy")}${carryover ? ` (${carryover} carried)` : ""}.`, { html: true });
    scheduleSave();
    // Always land on a freshly rendered counter. END DAY can be pressed from the
    // TOO TIRED modal or the Ledger while gsm is still on the open/debt screen;
    // switching state here guarantees the player sees the refilled energy on the
    // table instead of a stale screen. setState triggers the counter's show().
    if (gsm.is("counter")) refreshAll();
    else gsm.setState("counter");
  }

  function weeklyRent() { return G.weeklyGoal || calculateWeeklyGoal(G.week, G.cash); }

  function endWeek() {
    const carryover = pendingWeekCarryover == null ? energyCharmCarryover() : pendingWeekCarryover;
    const endedWithFullEnergy = pendingWeekFullEnergy == null ? G.energy >= currentEnergyMax() : pendingWeekFullEnergy;
    pendingWeekCarryover = null;
    pendingWeekFullEnergy = null;
    const s = G.weekStats;
    G.stats = normalizeStats(G.stats);
    // Law Suit losses may push cash below zero. Convert that overdraft into
    // explicit debt before calculating payments so the summary never reports
    // a negative payment or increases cash by "paying" a negative cut.
    const cashDeficit = Math.max(0, -G.cash);
    if (cashDeficit > 0) G.cash = 0;
    const previousDebt = G.debt;
    const debtPayment = Math.min(G.cash, previousDebt);
    if (debtPayment > 0) {
      G.cash -= debtPayment;
      G.debt -= debtPayment;
    }
    const remainingPreviousDebt = G.debt;
    const owed = weeklyRent();
    const cut = Math.min(G.cash, owed);
    const shortfall = owed - cut + cashDeficit;
    G.cash -= cut;
    G.stats.raymondPaidCents += debtPayment + cut;
    if (shortfall > 0) G.debt += shortfall;
    const debtReliefPack = shortfall > 0 && previousDebt <= 0 ? grantDebtReliefPack() : "";
    if (G.debt > 0) G.debtWeeks += 1;
    else G.debtWeeks = 0;
    G.stats.debtAlternationPattern = normalizeDebtPattern([...G.stats.debtAlternationPattern, G.debt > 0 ? "debt" : "clear"]);
    checkAchievements(true);
    if (G.debtWeeks >= 2) {
      G.lost = true;
      G.openRoll = null; G.current = null;
      track("game_over", { week: G.week, lifetimeCents: G.lifetimeEarned });
      play("thud"); shake(); flash();
      scheduleSave();
      gsm.setState("lost");
      renderTopbar(); renderTabs();
      return;
    }
    const finishedWeek = G.week;
    const earnedRed = Math.max(0, Math.floor(s.earned / WEEKLY_RED_EARN_RATE));
    const weeklyRed = finishedWeek;
    const red = earnedRed + weeklyRed;
    G.redPennies += red;
    if (G.debt > 0 && packMasteryUpgradeHas("redGoalRisk") && marketRng.random() < 0.70) {
      G.packMasteryUpgrades.redGoalRisk = 0;
      G.weeklyGoal = calculateWeeklyGoal(G.week, G.cash);
      toast(`${icon("redpenny2")} Debt knocked RED DOLLAR SAFETY CLAUSE off the table. Rebuy it if you want the bonus back.`, { html: true });
    }
    const completedMarketChange = marketChangeSummary(G.hype, G.marketWeekStartHype, finishedWeek);
    const crewUnlockedNow = !G.crewUnlocked && finishedWeek >= crewUnlockWeek();
    if (crewUnlockedNow) {
      G.crewUnlocked = true;
      G.pipes += CREW_UNLOCK_PIPE_GRANT;
      // Seed the Industry tree so its first node is affordable the moment the
      // crew exists, instead of making the player grind MP before it does anything.
      G.packMasteryPoints += CREW_UNLOCK_MASTERY_GRANT;
    }
    track("week_end", { week: finishedWeek, hitGoal: shortfall <= 0, cash: G.cash, debt: G.debt });
    G.week += 1; G.day = 1;
    G.marketWeekStartHype = G.hype;
    resetDailySupplies();
    G.draftPending = true;
    G.draftOffers = [];
    // Goal is 15% of the cash you START the week with, so this must run after
    // debt and Raymond's cut have already come out of G.cash.
    const duelGoalMultiplier = Math.max(1, Number(G.raymondDuelGoalMultiplier) || 1);
    G.weeklyGoal = Math.max(1, Math.round(calculateWeeklyGoal(G.week, G.cash) * duelGoalMultiplier));
    G.raymondDuelGoalMultiplier = 1;
    // Marketing prices reset every Monday.
    G.pressReleasesThisWeek = 0;
    G.trumpsThisWeek = 0;
    G.irFirmsThisWeek = 0;
    G.marketSeason = rollMarketSeason();
    ensureContracts(true);
    setNextDayDollarBonus(endedWithFullEnergy);
    refillEnergy(carryover);
    recoverPennyWorkers();
    G.weekStats = { earned: 0, opened: 0, rolls: 0, keys: 0, errors: 0, smudges: 0, best: 0 };
    processDollarTreeDaily();
    processPackMasteryDaily();
    if (shortfall <= 0 && packMasteryUpgradeHas("glizzyGentry")) {
      G.glizzyCredits += 2;
      toast(`${icon("drink")} Glizzy Gentry: +2 free glizzy credits for a clean weekly summary.`, { html: true });
    }
    play("win"); shake(); flash();

    const goalPct = Math.min(100, Math.max(0, owed > 0 ? (cut / owed) * 100 : 100));
    const resultState = shortfall > 0 ? "IN DEBT" : "GOAL HIT";
    const resultClass = shortfall > 0 ? "debt" : "success";
    const packGift = debtReliefPack ? PACKS[debtReliefPack] : null;
    const packGiftStyle = packGift ? `background:linear-gradient(135deg, ${packGift.colors[0]}, ${packGift.colors[1]});` : "";
    const duelResult = G.raymondDuelLastResult && G.raymondDuelLastResult.week === finishedWeek ? G.raymondDuelLastResult : null;
    const unlockRows = [
      G.week === 2 ? ["redpenny2", "WEEK 2 UNLOCKS", "Red Packs + Penny Printers"] : null,
      G.week === 3 ? ["card", "WEEK 3 PACKS", "Lucky Stars + Moldy Old Pennies"] : null,
      G.week === 4 ? ["card", "NEW PACK", "ChippedCoins Certified"] : null,
      G.week === 5 ? ["pack", "NEW PACK", "Estate Jar"] : null,
      G.week === 6 ? ["briefcase", "NEW PACK", "CEO Pack"] : null,
      G.week === 8 ? ["briefcase", "NEW PACK", "Law Suit Pack"] : null,
      crewUnlockedNow ? ["briefcase", "NEW OPERATION", "Raymond has a crew pitch"] : null,
    ].filter(Boolean).map(([iconKey, label, text]) => `
      <div class="week-unlock pixel-border">
        ${icon(iconKey, "spr-lg")}
        <div>
          <div>${label}</div>
          <span>${text}</span>
        </div>
      </div>
    `).join("");
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap";
    wrap.innerHTML = `
      <div class="paper-bg pixel-border week-summary">
        <div class="week-summary-hero">
          <div class="week-raymond">${pixelIcon("raymond", 4)}</div>
          <div class="week-summary-title">
            <div class="week-kicker">WEEK ${finishedWeek} COMPLETE</div>
            <div class="week-status ${resultClass}">${resultState}</div>
          </div>
        </div>

        <div class="week-stat-grid">
          <div class="week-stat pixel-border">${icon("pack", "spr-lg")}<div><span>PENNIES</span><b>${s.opened}</b><small>${s.rolls} rolls</small></div></div>
          <div class="week-stat pixel-border">${icon("cash", "spr-lg")}<div><span>EARNED</span><b>${fmt$(s.earned)}</b><small>this week</small></div></div>
          <div class="week-stat pixel-border">${icon("calendar", "spr-lg")}<div><span>KEY DATES</span><b>${s.keys}</b><small>${s.errors} marked · ${s.smudges || 0} Smudge</small></div></div>
          <div class="week-stat pixel-border">${icon("trophy", "spr-lg")}<div><span>BEST FIND</span><b>${fmt$(s.best)}</b><small>single penny</small></div></div>
        </div>

        <div class="week-goal pixel-border">
          <div class="week-goal-head">
            <div>${icon("goal")} RAYMOND'S GOAL</div>
            <b>${fmt$(cut)} / ${fmt$(owed)}</b>
          </div>
          <div class="week-goal-bar"><div style="width:${goalPct}%;"></div></div>
          <div class="week-goal-foot">
            <span>${shortfall > 0 ? `${fmt$(shortfall)} short` : "Paid in full"}</span>
            ${previousDebt > 0 ? `<span>Previous debt paid: ${fmt$(debtPayment)}${remainingPreviousDebt > 0 ? ` / ${fmt$(remainingPreviousDebt)} remained` : ""}</span>` : `<span>${Math.round(goalPct)}%</span>`}
          </div>
        </div>

        <div class="week-card-row">
          ${shortfall > 0 ? `
            <div class="week-debt-card pixel-border">
              <span>DEBT ADDED</span>
              <b>${fmt$(shortfall)}</b>
              <small>Debt streak ${G.debtWeeks}/2. Ledger can clear it with cash or Red Pennies.</small>
            </div>` : ""}
          ${packGift ? `
            <div class="week-pack-gift pixel-border" style="${packGiftStyle}">
              <span>RAYMOND GAVE YOU</span>
              <b>${escapeHtml(packGift.name)}</b>
              <small>+1 free pack</small>
            </div>` : ""}
          ${duelResult ? `
            <div class="week-red-card pixel-border ${duelResult.won ? "hot" : ""}">
              ${icon("pack", "spr-lg")}
              <div><span>FIVE-WEEK TABLE</span><b>${duelResult.won ? `+${fmt$(duelResult.pot)}` : "GOAL x2"}</b><small>You ${fmt$(duelResult.playerTotal)} · Raymond ${fmt$(duelResult.raymondTotal)}</small></div>
            </div>` : ""}
          <div class="week-red-card pixel-border ${red > 0 ? "hot" : ""}">
            ${icon("redpenny2", "spr-lg")}
            <div><span>RED PENNIES</span><b>+${red}</b><small>${weeklyRed} week bonus${earnedRed > 0 ? ` + ${earnedRed} earnings bonus` : ""}</small></div>
          </div>
        </div>

        ${unlockRows ? `<div class="week-unlocks">${unlockRows}</div>` : ""}

        <div class="week-next pixel-border">
          <div><span>NEXT GOAL</span><b>${fmt$(G.weeklyGoal)}</b></div>
          <div><span>MARKET</span><b>${currentSeason().name}</b><small class="market-change ${completedMarketChange.direction}">${completedMarketChange.text} ${completedMarketChange.label}</small></div>
        </div>

        <div class="week-quote">"${red > 0 ? "Not bad, kid. Keep the red ones. They remember." : shortfall > 0 ? "Debt is just motivation with teeth." : "Copper was warm this week. Keep moving."}"</div>
        <button id="week-continue" class="week-continue">${crewUnlockedNow ? "HEAR RAYMOND OUT" : `START WEEK ${G.week}`}</button>
      </div>`;
    overlayRoot.appendChild(wrap);
    paintIcons(wrap);
    wrap.querySelector("#week-continue").addEventListener("click", () => {
      wrap.remove();
      play("pop");
      if (crewUnlockedNow) {
        showCopperDraft(() => showCrewUnlockCutscene(() => { gsm.setState("crew"); refreshAll(); }));
        return;
      }
      // Land on the counter, exactly like endDay() does. END WEEK can be pressed
      // from the Ledger while gsm is still on the open screen, and endWeek() has
      // already cleared G.openRoll — staying put would drop the player on the open
      // screen's "NO ROLL CRACKED" empty state instead of the new week's table.
      showCopperDraft(() => {
        if (gsm.is("counter")) refreshAll();
        else gsm.setState("counter");
      });
    });
    scheduleSave();
    renderTopbar();
  }

  function buyDrink(full) {
    const d = full ? FULL_DRINK : HALF_DRINK;
    const cost = drinkCost(d);
    const energy = drinkEnergy(d);
    G.energy = normalizeEnergy();
    G.supplyUses = normalizeSupplyUses(G.supplyUses);
    if (G.cash < cost || G.energy >= currentEnergyMax() || !canUseCup() || (full && !fullDrinkAvailable())) return false;
    const before = G.energy;
    G.cash -= cost;
    G.supplyUses.cups += 1;
    G.energy = normalizeEnergy(G.energy + energy);
    grantFreeRedDrinkPack();
    awardSmudgePenny("coffee");
    play("buy");
    toast(`${icon("drink")} ${full ? "FULL" : "HALF"} ENERGY DRINK: +${G.energy - before}${icon("energy")}`, { html: true });
    scheduleSave();
    refreshAll();
    return true;
  }

  function buyGlizzy() {
    if (supplyUpgradeLevel("grizlyGrill") <= 0) { gsm.setState("run"); return false; }
    G.supplyUses = normalizeSupplyUses(G.supplyUses);
    const cost = glizzyCost();
    const freeCredit = G.glizzyCredits > 0;
    if (!freeCredit && (G.cash < cost || G.supplyUses.glizzies >= dailyGlizzyLimit())) return false;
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
    play("buy"); moneyBurst();
    toast(packMasteryUpgradeHas("suedForGlizzies")
      ? `${icon("drink")} SUED FOR GLIZZIES: converted into pipes and smudge.`
      : `${icon("drink")} GRIZLY GLIZZY: +${G.energy - before}${icon("energy")} and no energy cap today.`, { html: true });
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
    play("cash"); moneyBurst();
    toast(G.debt > 0 ? `Paid ${fmt$(paid)} debt. ${fmt$(G.debt)} still owed.` : `Debt cleared with ${fmt$(paid)} cash.`);
    checkAchievements(true);
    scheduleSave();
    refreshAll();
  }

  function buyBedding(level) {
    const item = BEDDING_UPGRADES.find((entry) => entry.level === level);
    if (!item || G.beddingLevel >= item.level || G.week < item.unlockWeek || G.cash < item.cost) return;
    G.cash -= item.cost;
    G.beddingLevel = item.level;
    refillEnergy();
    play("buy"); moneyBurst();
    toast(`${escapeHtml(item.name)}: max energy is now ${item.energyMax}${icon("energy")}.`, { html: true });
    scheduleSave();
    refreshAll();
  }

  function buyRedPackDailyAccess(currency) {
    if (G.redPackDaily) return;
    if (currency === "red") {
      if (G.redPennies < RED_PACK_DAILY_RED_COST) return;
      G.redPennies -= RED_PACK_DAILY_RED_COST;
    } else {
      if (G.cash < RED_PACK_DAILY_CASH_COST) return;
      G.cash -= RED_PACK_DAILY_CASH_COST;
    }
    G.redPackDaily = true;
    play("buy"); moneyBurst();
    toast(`${icon("redpenny2")} Red Packs are now available once per day.`, { html: true });
    scheduleSave();
    refreshAll();
  }

  // Press release. Cost escalates within the week. Once you have already run
  // PRESS_RELEASE_RISK_AFTER of them, the market gets suspicious: each further
  // release either dips copper 5% or pumps it 20%, averaging about +10%.
  // (0.6 × +20% + 0.4 × -5% = +10%.)
  const PRESS_RISK_PUMP_CHANCE = 0.6;
  const PRESS_RISK_PUMP = 0.20;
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
      pushHype(G.hype * (1 + pct));
      G.quote = pump
        ? "Another press release. Against all reason, copper went up again."
        : "The market has read four of these this week. It is no longer impressed.";
      toast(`${icon("megaphone")} PRESS RELEASE ${pump ? "HIT" : "BACKFIRED"} (${pump ? "+" : ""}${Math.round(pct * 100)}%): hype ${G.hype.toFixed(2)}x`, { html: true });
      play(pump ? "cash" : "thud");
      if (pump) moneyBurst();
    } else {
      const success = marketRng.random() < 0.7;
      if (success) {
        const bump = (0.25 + marketRng.random() * 0.4) * (1 + prestigeLevel("marketLies") * 0.06) * pressBoost;
        G.marketPulse = Math.max(G.marketPulse, 3 + marketRng.int(0, 3));
        pushHype(Math.max(G.hype + bump, 1.35 + marketRng.random() * 0.35));
        G.quote = "Bull Stuff Marketing LLC says copper is the best buy. Somehow, people listened.";
        toast(`${icon("megaphone")} PRESS RELEASE HIT: copper hype ${G.hype.toFixed(2)}x`, { html: true });
        play("cash"); moneyBurst();
      } else {
        pushHype(G.hype + marketRng.random() * 0.08);
        G.quote = "Bull Stuff Marketing LLC used too many exclamation marks. The market barely moved.";
        toast(`${icon("megaphone")} Press release fizzled. Copper twitched, then stared back.`, { html: true });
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
  const IR_FIRM_GOOD = 0.20;
  const IR_FIRM_BAD = -2.00;

  function hireIrFirm() {
    if (G.week < IR_FIRM_UNLOCK_WEEK) return;
    const cost = irFirmCost();
    if (G.cash < cost) return;
    markMarketActionDiscountUsed();
    G.cash -= cost;
    G.irFirmsThisWeek += 1;

    const good = marketRng.random() < IR_FIRM_GOOD_CHANCE;
    const pct = good ? IR_FIRM_GOOD : IR_FIRM_BAD;
    pushHype(G.hype * (1 + pct));
    if (good) {
      G.marketPulse = Math.max(G.marketPulse, 2 + marketRng.int(0, 3));
      G.quote = "The investor relations firm said nothing of substance, beautifully. Copper is up.";
      toast(`${icon("briefcase")} IR FIRM: +20% hype → ${G.hype.toFixed(2)}x`, { html: true });
      play("cash"); moneyBurst();
    } else {
      G.quote = "The investor relations firm went on television and told the truth. Copper has not recovered.";
      toast(`${icon("briefcase")} IR FIRM IMPLODED: hype collapsed to ${G.hype.toFixed(2)}x`, { html: true });
      play("thud"); shake(); flash();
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
      const bump = (0.45 + marketRng.random() * 0.55) * (1 + prestigeLevel("marketLies") * 0.06);
      G.marketPulse = Math.max(G.marketPulse, 4 + marketRng.int(0, 3));
      pushHype(G.hype + bump);
      G.quote = "He held up a penny. He called it the greatest penny. Copper exploded.";
      toast(`🇺🇸 TRUMP LIED ABOUT COPPER: hype ${G.hype.toFixed(2)}x`);
      play("cash"); moneyBurst();
    } else {
      pushHype(G.hype * 0.92);
      G.quote = "He got distracted halfway through and talked about a boat. Copper drifted down.";
      toast("🇺🇸 The copper line never came. Hype slipped.");
      play("thud");
    }
    scheduleSave();
    refreshAll();
  }

  function bailOutCost() { return Math.max(1, Math.ceil((G.debt / 2) / CASH_OUT_RATE)); }

  function bailOut() {
    if (G.debt <= 0) return;
    const cost = bailOutCost();
    if (G.redPennies < cost) { toast(`Need ${icon("redpenny2")} ${cost} to bail out.`, { html: true }); return; }
    if (!confirm(`Trade 🔴 ${cost} Red Pennies to clear your ${fmt$(G.debt)} debt? Raymond forgives the other half. He likes the red ones.`)) return;
    G.redPennies -= cost;
    G.debt = 0;
    G.debtWeeks = 0;
    play("cash"); moneyBurst();
    toast(`${icon("redpenny2")} DEBT CLEARED. Raymond pockets the reds and says nothing.`, { html: true });
    scheduleSave(); refreshAll();
  }

  function buyRecharge() {
    G.energy = normalizeEnergy();
    if (G.redPennies < RED_RECHARGE_COST || G.energy >= currentEnergyMax()) return;
    G.redPennies -= RED_RECHARGE_COST;
    refillEnergy();
    awardSmudgePenny("recharge");
    play("buy");
    toast(`${icon("energy")} FULL RECHARGE for ${icon("redpenny2")} ${RED_RECHARGE_COST}.`, { html: true });
    renderTopbar(); renderShop(); scheduleSave();
  }

  function buyPrinter() {
    const count = Math.max(0, G.printers || 0);
    const cost = printerCost(count);
    if (G.week < 2 || G.cash < cost) return;
    G.cash -= cost;
    G.printers = count + 1;
    play("buy"); moneyBurst();
    toast(`${icon("printer")} ${G.printers} penny printer${G.printers === 1 ? "" : "s"}. ${printerPenniesPerDay()} pennies a night, ${PRINTER_PENNY_VALUE}¢ each.`, { html: true });
    renderTopbar(); renderShop(); scheduleSave();
  }

  function buyPrinterTune() {
    const tune = Math.max(0, G.printerTune || 0);
    const cost = printerTuneCost(tune);
    if (G.week < 2 || G.printers <= 0 || G.cash < cost) return;
    G.cash -= cost;
    G.printerTune = tune + 1;
    play("buy"); moneyBurst();
    toast(`${icon("printer")} Printers tuned to level ${G.printerTune}. ${printerPenniesPerDay()} pennies a night.`, { html: true });
    renderTopbar(); renderShop(); scheduleSave();
  }

  function buyFactory() {
    if (!factoryUnlocked()) { toast(`Factories unlock after ${fmt$(FACTORY_UNLOCK_EARNED)} lifetime earned.`); return; }
    const cost = factoryCost();
    if (G.cash < cost) return;
    G.cash -= cost;
    G.factories += 1;
    play("buy"); moneyBurst();
    toast(`Factory online. Daily output: ${fmt$(factoryDailyIncome())}.`);
    scheduleSave(); refreshAll();
  }

  function upgradeFactory() {
    if (G.factories <= 0) return;
    const cost = factoryUpgradeCost();
    if (G.cash < cost) return;
    G.cash -= cost;
    G.factoryLevel += 1;
    play("buy"); moneyBurst();
    toast(`Factory upgrade ${G.factoryLevel}. Daily output: ${fmt$(factoryDailyIncome())}.`);
    scheduleSave(); refreshAll();
  }

  function buyMine() {
    if (!mineUnlocked()) { toast("Mines unlock after your first factory."); return; }
    const cost = mineCost();
    if (G.pipes < cost) return;
    G.pipes -= cost;
    G.mines += 1;
    play("buy"); moneyBurst();
    toast(`Mine opened. Daily pipes: ${icon("pipe")} ${mineDailyPipes()}.`, { html: true });
    scheduleSave(); refreshAll();
  }

  function upgradeMine() {
    if (G.mines <= 0) return;
    const cost = mineUpgradeCost();
    if (G.pipes < cost) return;
    G.pipes -= cost;
    G.mineLevel += 1;
    play("buy"); moneyBurst();
    toast(`Mine upgrade ${G.mineLevel}. Daily pipes: ${icon("pipe")} ${mineDailyPipes()}.`, { html: true });
    scheduleSave(); refreshAll();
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
    if (key === "raymondCredit") G.weeklyGoal = calculateWeeklyGoal(G.week, G.cash);
    play("buy"); moneyBurst();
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
    play("buy"); moneyBurst();
    toast(`${escapeHtml(def.name)} ${def.max ? "unlocked" : `stack ${G.supplyUpgrades[key]}`}.`);
    scheduleSave();
    refreshAll();
  }

  function resetRun() {
    if (G.debt > 0) {
      toast(`Clear ${fmt$(G.debt)} debt before resetting.`);
      return;
    }
    const red = redPenniesOnReset();
    if (!confirm(`Walk away and reset? You keep Red Pennies, Items, the Dollar Tree, Pennypedia and album tiers, gain 🔴 ${red}, and receive three new Raymond terms. Run cash, collection and industry reset.`)) return;
    track("run_reset", { week: G.week, redGained: red, lifetimeCents: G.lifetimeEarned });
    G.redPennies += red;
    G.cash = STARTING_CASH; G.debt = 0; G.debtWeeks = 0; G.lost = false; G.weeklyGoal = calculateWeeklyGoal(1, STARTING_CASH);
    G.pipes = 0; G.crewUnlocked = false; G.pennyWorkers = []; G.nextWorkerId = 1;
    const packMemory = prestigeLevel("packMemory");
    G.packs = { standard: 3, lucky: packMemory >= 1 ? 1 : 0, premium: packMemory >= 2 ? 1 : 0, certified: 0, lawsuit: 0, estate: 0, bankbox: 0, mold: 0, auction: 0, red: 0 };
    G.collection = [];
    G.setCounts = collectionModel.normalizeCollection({});
    colCache.rebuild();
    G.albums = normalizeAlbums(G.albums);
    G.pennypedia = normalizePennypedia(G.pennypedia);
    G.runTerms = rollRunTerms();
    G.packMastery = normalizePackMastery(G.packMastery);
    G.runPerks = normalizeRunPerks({});
    G.supplyUpgrades = normalizeSupplyUpgrades({});
    resetDailySupplies();
    G.draftOffers = [];
    G.draftPending = true;
    G.contracts = [];
    G.contractStats = { completed: 0, tier: 1, generatedWeek: 0, generatedDay: 0 };
    G.stats = resetRunStats(G.stats);
    G.upgrades = { magnifier: 0, gloves: 0, grader: 0, radar: 0 };
    G.bestFind = 0; G.totalOpened = 0; G.lifetimeEarned = 0;
    G.week = 1; G.day = 1; G.printers = 0; G.printerTune = 0; G.factories = 0; G.factoryLevel = 0; G.mines = 0; G.mineLevel = 0; G.beddingLevel = 0; refillEnergy();
    // After the week reset — see the same note in startOverAfterLoss(). A prestige
    // reset always happens late in a run, so computing this first would give every
    // fresh run a goal inflated by the terms the player just walked away from.
    G.weeklyGoal = calculateWeeklyGoal(1, STARTING_CASH);
    G.redPackDaily = false; G.redPackLastBought = { week: 0, day: 0 };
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
    G.raymondDuelLastWeek = 0; G.raymondDuelGoalMultiplier = 1; G.raymondDuelLastResult = null;
    G.marketPulse = 0;
    G.marketSeason = "steady";
    G.hype = 1; G.marketWeekStartHype = 1; G.hypeHistory = Array.from({ length: 24 }, () => 1);
    ensureContracts(true);
    G.pressReleasesThisWeek = 0; G.trumpsThisWeek = 0; G.irFirmsThisWeek = 0;
    G.weekStats = { earned: 0, opened: 0, rolls: 0, keys: 0, errors: 0, smudges: 0, best: 0 };
    G.openRoll = null; G.current = null;
    processDollarTreeDaily();
    play("thud"); flash(); shake();
    toast(`${icon("redpenny2")} FRESH RUN. Raymond changed the terms. Items, Dollar Tree, Pennypedia and album tiers retained.`, { html: true });
    scheduleSave();
    gsm.setState("counter");
    refreshAll();
  }

  function startOverAfterLoss() {
    const settings = Object.assign({}, G.settings);
    G.cash = STARTING_CASH; G.debt = 0; G.debtWeeks = 0; G.lost = false; G.weeklyGoal = calculateWeeklyGoal(1, STARTING_CASH);
    G.pipes = 0; G.crewUnlocked = false; G.pennyWorkers = []; G.nextWorkerId = 1;
    G.packs = { standard: 3, lucky: 0, premium: 0, certified: 0, lawsuit: 0, estate: 0, bankbox: 0, mold: 0, auction: 0, red: 0 };
    G.collection = [];
    G.setCounts = collectionModel.normalizeCollection({});
    colCache.rebuild();
    G.albums = normalizeAlbums({});
    G.pennypedia = normalizePennypedia({});
    G.runTerms = rollRunTerms();
    G.packMastery = normalizePackMastery({});
    G.packMasteryPoints = 0;
    G.packMasteryUpgrades = normalizePackMasteryUpgrades({});
    G.packMasteryInvestments = normalizePackMasteryInvestments({});
    G.industryUpgrades = normalizeIndustryUpgrades({});
    G.energyOverflow = 0;
    G.charms = normalizeCharms({});
    G.dollars = [];
    G.wallet = Array.from({ length: WALLET_SIZE }, () => null);
    G.nextItemId = 1;
    G.dollarTree = normalizeDollarTree({});
    G.gumballRolls = 0;
    G.gumballHistory = [];
    G.gumballLastResult = null;
    G.dollarValueBonus = 1;
    G.neverWorkLastGrant = { week: 0, day: 0 };
    G.runPerks = normalizeRunPerks({});
    G.supplyUpgrades = normalizeSupplyUpgrades({});
    resetDailySupplies();
    G.draftOffers = [];
    G.draftPending = true;
    G.upgrades = { magnifier: 0, gloves: 0, grader: 0, radar: 0 };
    G.bestFind = 0; G.totalOpened = 0; G.lifetimeEarned = 0;
    G.week = 1; G.day = 1; G.redPennies = 0; G.printers = 0; G.printerTune = 0; G.factories = 0; G.factoryLevel = 0; G.mines = 0; G.mineLevel = 0; G.beddingLevel = 0; refillEnergy();
    // Must come after the week reset: calculateWeeklyGoal() takes the week as an
    // argument but its run-term multiplier reads the live G.week through
    // activeRunTerms(). Computed any earlier, a player who lost on week 3+ would
    // start the new run with the old run's terms still active and a 25% harder
    // week-1 goal than someone who lost on week 2.
    G.weeklyGoal = calculateWeeklyGoal(1, STARTING_CASH);
    G.redPackDaily = false; G.redPackLastBought = { week: 0, day: 0 };
    G.redDrinkBonusLastGranted = { week: 0, day: 0 };
    G.freeCoffeeLastGranted = { week: 0, day: 0 };
    G.smudgeLastSeen = { week: 0, day: 0 };
    G.glizzyCredits = 0;
    G.marketSupplyHidden = false;
    G.marketDirectionBet = null;
    G.marketDayStartHype = 1;
    G.marketActionDiscountLast = { week: 0, day: 0 };
    G.raymondDuelLastWeek = 0; G.raymondDuelGoalMultiplier = 1; G.raymondDuelLastResult = null;
    G.marketPulse = 0;
    G.marketSeason = "steady";
    G.hype = 1; G.marketWeekStartHype = 1; G.hypeHistory = Array.from({ length: 24 }, () => 1);
    G.contracts = [];
    G.contractStats = { completed: 0, tier: 1, generatedWeek: 0, generatedDay: 0 };
    G.prestige = normalizePrestige({});
    G.achievements = normalizeAchievements({});
    G.stats = normalizeStats({});
    G.pressReleasesThisWeek = 0; G.trumpsThisWeek = 0; G.irFirmsThisWeek = 0;
    G.weekStats = { earned: 0, opened: 0, rolls: 0, keys: 0, errors: 0, smudges: 0, best: 0 };
    G.openRoll = null; G.current = null;
    G.settings = settings;
    G.settings.tutorialSeen = false;
    play("thud");
    scheduleSave();
    hasSave = true;
    gsm.setState("intro");
    startIntro();
  }

  const QUOTES = [
    "The Mint quit. Raymond did not.",
    "Copper is the future, kid. Banks are still selling it for a cent.",
    "Zinc is a government scam. Trust copper.",
    "I saw a 1909-S in a parking lot once. Never forgot.",
    "Raymond's gut says hype is up. Raymond's gut is 90% starbux fruit cups and anger.",
    "Hoard the brown metal. They are not making more cents.",
    "Face value at the bank. More than face value in my paws.",
    "That penny smells like 1955. Or tuna.",
    "My cousin knows a guy who knows copper.",
  ];
  setInterval(() => {
    const pulse = G.marketPulse > 0 ? 0.18 + marketRng.random() * 0.22 : 0;
    if (G.marketPulse > 0) G.marketPulse -= 1;
    const activity = 1 + marketActivityBonus();
    const noise = (marketRng.random() - 0.5) * 2 * HYPE_NOISE * runTermTotal("volatility", 1) * activity;
    const reverted = G.hype + (HYPE_BASELINE - G.hype) * HYPE_REVERSION;
    pushHype(reverted + noise + pulse + (currentSeason().hypeDrift || 0));
    G.quote = QUOTES[Math.floor(marketRng.random() * QUOTES.length)];
    if (gsm.is("market") || gsm.is("shop") || gsm.is("crew")) refreshAll();
  }, 8000);

  // -------------------------------------------------------------------------
  // Master loop: particles, sprites, typewriter, timer chip
  // -------------------------------------------------------------------------
  let lastT = performance.now();
  const spriteTickBuf = [];
  function loop(t) {
    const dt = Math.min(100, t - lastT); lastT = t;
    fx.update(dt); drawFx();
    // Tick sprite players via a reused snapshot buffer — players self-remove
    // during tick(), so we can't iterate the live Set, but we also don't want
    // to allocate a fresh array every frame when it's usually empty.
    if (spritePlayers.size) {
      spriteTickBuf.length = 0;
      for (const p of spritePlayers) spriteTickBuf.push(p);
      for (let i = 0; i < spriteTickBuf.length; i++) spriteTickBuf[i].tick(dt);
    }
    tw.update(dt / 1000);
    requestAnimationFrame(loop);
  }

  // -------------------------------------------------------------------------
  // Keyboard: Space/Enter = keep or advance dialogue, A = collect all
  // -------------------------------------------------------------------------
  addEventListener("keydown", (e) => {
    if (e.repeat) return;
    if (e.code === "Space" || e.code === "Enter") {
      if (gsm.is("intro")) {
        e.preventDefault();
        if (!tw.getSnapshot().isFullyTyped) tw.advance();
        else if (tw.current && tw.current.choices.length) tw.choose(0);
        else tw.advance();
      } else if (gsm.is("open") && G.openRoll && G.openRoll.phase === "reveal") {
        e.preventDefault();
        keepCurrent();
      }
    } else if (e.code === "KeyA" && gsm.is("open")) {
      collectAllAndContinue();
    }
  });

  // -------------------------------------------------------------------------
  // Boot
  // -------------------------------------------------------------------------
  initBootSplash();
  const STATES = ["menu", "intro", "counter", "run", "open", "collection", "items", "shop", "market", "crew", "debt", "settings", "lost"];
  for (const st of STATES) gsm.addState(st);
  gsm.onChange((_from, to) => {
    document.body.dataset.state = to;
    screensRoot.setAttribute("aria-label", `${to.replace(/^\w/, (ch) => ch.toUpperCase())} screen`);
    screensCtl.onStateChange(to);
    renderTabs();
  });

  let hasSave = loadSave();
  G.prestige = normalizePrestige(G.prestige);
  G.albums = normalizeAlbums(G.albums);
  G.pennypedia = normalizePennypedia(G.pennypedia);
  G.runTerms = normalizeRunTerms(G.runTerms);
  G.packMastery = normalizePackMastery(G.packMastery);
  G.packMasteryUpgrades = normalizePackMasteryUpgrades(G.packMasteryUpgrades);
  G.packMasteryInvestments = normalizePackMasteryInvestments(G.packMasteryInvestments);
  G.packMasteryPoints = Math.max(0, Math.floor(Number(G.packMasteryPoints) || 0));
  G.runPerks = normalizeRunPerks(G.runPerks);
  G.draftOffers = normalizeDraftOffers(G.draftOffers);
  if (G.runTerms.length < 3) G.runTerms = rollRunTerms();
  G.achievements = normalizeAchievements(G.achievements);
  G.stats = normalizeStats(G.stats);
  G.charms = normalizeCharms(G.charms);
  G.dollars = normalizeDollars(G.dollars);
  G.wallet = normalizeWallet(G.wallet, G.dollars);
  G.dollarTree = normalizeDollarTree(G.dollarTree);
  G.gumballHistory = normalizeGumballHistory(G.gumballHistory);
  colCache.rebuild(); // seed slot tallies + value sum from the loaded collection
  refreshAlbumCompletion(false);
  checkAchievements(false);
  ensureContracts(false);
  applySettings();
  gsm.setState("menu");
  // Intro must remain a legal destination for first launch and every full restart.
  // No normal navigation control targets it, so it is still effectively one-way.
  gsm.setTransitionRules({ "*": ["menu", "intro", "open"].concat(TABS.map(tabState), "lost") });
  track("session_start", {
    returning: !!hasSave,
    week: G.week,
    pwa: (new URLSearchParams(location.search).get("source") === "pwa") || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches),
  });

  // Dev/demo hook: index.html?demo=counter|open|collection|shop|market|debt
  // jumps straight to a state with sample data. Never touches your save.
  const demoState = new URLSearchParams(location.search).get("demo");
  if (demoState && (STATES.includes(demoState) || demoState === "reveal")) {
    saveDisabled = true;
    tw.close();
    G.cash = 2000; G.packs.standard = 3;
    if (demoState === "crew") { G.crewUnlocked = true; G.pipes = 12; }
    if (demoState === "collection" || demoState === "market") {
      for (const p of generateRoll(424242, G.upgrades).slice(0, 12)) collectPenny(p);
    }
    if (demoState === "open") crackRoll();
    else if (demoState === "reveal") {
      crackRoll();
      G.openRoll.phase = "reveal";
      revealPenny(0);
      renderOpen();
    } else gsm.setState(demoState);
    // tw.close() may have already landed on "counter" with pre-demo values;
    // re-run the active screen's show() so it renders the demo state.
    screensCtl.onStateChange(gsm.getState());
  }

  // ==== TEST HOOK ===========================================================
  // The whole game is one IIFE, so nothing inside it is reachable from a test.
  // When window.PQ_TEST is set (only ever by the Jest harness, never by
  // index.html), publish the pure-logic surface and a handle on G so the suite
  // can exercise the real shipped code instead of grepping this file for
  // substrings. No-op in the browser.
  if (window.PQ_TEST) {
    window.PQ_TEST.core = {
      // state handle
      G,
      // constants
      GRADES, AUTHS, ERRORS, PACKS, UPGRADE_EFFECTS, UPGRADE_COSTS,
      UPGRADE_LEVEL_SOFTCAP, UPGRADE_COST_RATIO,
      ROLL_SIZE, ENERGY_MAX, RED_PENNY_VALUE, WEEKLY_RED_EARN_RATE,
      FIRST_WEEK_GOAL, WEEKLY_GOAL_BASE, WEEKLY_GOAL_PER_WEEK, WEEKLY_GOAL_RATE,
      PREMIUM_ROLL_MIN, PREMIUM_ROLL_MAX, PACK_MASTERY_THRESHOLDS,
      CHARM_DEFS, DOLLAR_DEFS, DOLLAR_TREE_DEFS, WALLET_SIZE,
      GUMBALL_COST_MP, ENERGY_CHARM_CARRY_RATE, SMUDGE_CHARM_MARK_CHANCE,
      // economy
      upgradeCost, calculateWeeklyGoal, weeklyRent, redPenniesOnReset,
      finalPennyValue, redPennyValueMult, redDollarGain, packCost, packUnlocked,
      // rolls
      generateRoll, generateWelcomeRoll, generatePenny, computeBreakdown, rollTypeFor,
      certifiedRollTarget, lawsuitRollTarget, premiumRollTarget,
      pennyMarks, pennyHasMark, pennyMarkCount, addPennyMark, applyDollarRollEffects,
      // save/load
      loadSave, saveNow, saveApi,
      normalizeSavedPenny, normalizeContracts, normalizeContractStats,
      normalizeAlbums, normalizePennypedia, normalizePackMastery, normalizeStats,
      normalizeAchievements, normalizePackInventory, normalizeWeekStats,
      normalizeCharms, normalizeDollars, normalizeWallet, normalizeDollarTree,
      finiteNumber, escapeHtml,
      // progression
      resetRun, startOverAfterLoss,
      RUN_TERM_DEFS, runTermTotal, rollRunTerms, TERMS_START_WEEK,
      // week / debt / economy actions
      endWeek, payDebtWithCash, bailOut, bailOutCost, buyDrink, buyUpgrade,
      collectPenny, buyPack, buyPackBox, crackRoll, openPackBatch, processPennyCrew, copperGodOpen,
      pushHype, publishPressRelease, hireIrFirm, buyTrumpLie, pressReleaseCost,
      gsm, screensCtl, endDay, collectAllAndContinue, finishRoll, showRollSummary,
      buyPackMasteryUpgrade, masteryUpgradeCost, packSaveChance, trainSelectedPack, checkAchievements,
      packEnergyCost, processPackMasteryDaily, recordPackOpen, packMasteryUpgradeLevel,
      PACK_MASTERY_UPGRADES,
      grantCharm, grantDollar, createDollar, placeDollarInWallet, removeDollarFromWallet,
      walletDollars, walletDollarCount, hasWalletDollar,
      gumballOdds, gumballOutcomeForRoll, rollGumball,
      dollarTreeLevel, dollarTreeCost, dollarTreeUnlocked, buyDollarTreeUpgrade,
      processDollarTreeDaily, packBuyingLocked, applyPrincessDollarAuto, usePrincessDollarMark,
      ensureContracts, contractProgress, grantDebtReliefPack,
      albumProgress, albumBonuses, achievementProgress,
      normalizeEnergy, refillEnergy, energyCharmCarryover, setNextDayDollarBonus, endDay,
      HALF_DRINK, FULL_DRINK, CASH_OUT_RATE, STARTING_CASH, DAYS_PER_WEEK,
      CRACK_ENERGY, ROLL_COST, PACK_MASTERY_UPGRADES, ACHIEVEMENT_DEFS,
    };
  }
  // ==== TEST HOOK END =======================================================

  renderTopbar(); renderTabs();
  finishBootSplash();
  requestAnimationFrame(loop);
})();
