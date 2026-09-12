/**
 * Economy math, executed against the real game.js.
 *
 * These replace the string-matching "contract" tests for the same areas: they
 * call the shipped functions and assert on returned values, so breaking the
 * formula fails the test even if the source text still looks right.
 *
 * @jest-environment jsdom
 */
"use strict";

const { bootGame } = require("./helpers/boot-game");

let core;
beforeEach(() => {
  core = bootGame();
});

describe("weekly goal", () => {
  test("difficulty changes quotas, energy, prices, and hostile-term timing", () => {
    core.G.runTerms = ["raymonds_share"];
    core.G.modifiers = [];
    core.G.week = 1;

    core.G.difficulty = "easy";
    expect(core.calculateWeeklyGoal(1)).toBe(
      Math.round(core.FIRST_WEEK_GOAL * 0.75),
    );
    expect(core.currentEnergyMax()).toBe(75);
    expect(core.packCost("standard")).toBe(Math.round(core.ROLL_COST * 0.9));
    expect(core.runTermTotal("goal", 1)).toBe(1);

    core.G.difficulty = "hard";
    expect(core.calculateWeeklyGoal(1)).toBe(
      Math.round(core.FIRST_WEEK_GOAL * 1.25),
    );
    expect(core.currentEnergyMax()).toBe(55);
    expect(core.packCost("standard")).toBe(Math.round(core.ROLL_COST * 1.1));
    expect(core.runTermTotal("goal", 1)).toBe(1);

    core.G.difficulty = "redchip";
    expect(core.currentEnergyMax()).toBe(45);
    expect(core.packCost("standard")).toBe(Math.round(core.ROLL_COST * 1.2));
    expect(core.runTermTotal("goal", 1)).toBeCloseTo(1.25, 10);
  });
  test("opening curve keeps the week-one quota within a normal welcome-roll route", () => {
    const values = Array.from({ length: 400 }, (_, seed) =>
      core
        .generateWelcomeRoll(seed + 1, core.G.upgrades, "standard")
        .reduce((sum, penny) => sum + core.finalPennyValue(penny), 0),
    );
    const ordered = [...values].sort((a, b) => a - b);
    const median = ordered[Math.floor(ordered.length / 2)];
    const upperQuartile = ordered[Math.floor(ordered.length * 0.75)];
    // The welcome key-date creates a volatile opening, but half of ordinary
    // starts should still fund a meaningful first-week route; a high roll is a
    // thrilling runway, not the only way to survive.
    expect(median).toBeGreaterThanOrEqual(core.FIRST_WEEK_GOAL * 0.4);
    expect(upperQuartile).toBeGreaterThanOrEqual(core.FIRST_WEEK_GOAL);
  });
  test("week 1 is the fixed opening goal", () => {
    expect(core.calculateWeeklyGoal(1)).toBe(core.FIRST_WEEK_GOAL);
  });

  test("week 6 starts at $10,000 and earned goal discounts remain effective", () => {
    expect(core.weeklyGoalForWeek(6)).toBe(core.WEEKLY_GOAL_WEEK_SIX_MINIMUM);
    expect(core.calculateWeeklyGoal(6)).toBe(core.WEEKLY_GOAL_WEEK_SIX_MINIMUM);
    core.G.prestige.raymondCredit = 10;
    expect(core.calculateWeeklyGoal(6)).toBe(
      Math.round(core.WEEKLY_GOAL_WEEK_SIX_MINIMUM * 0.7),
    );
  });

  test("the target doubles from the week-5 late-game checkpoint", () => {
    expect([1, 2, 3, 4, 5, 6].map(core.weeklyGoalForWeek)).toEqual([
      5000, 5000, 25000, 60000, 500000, 1000000,
    ]);
    expect(core.weeklyGoalForWeek(7)).toBe(2000000);
  });

  test("the goal rises with the week number", () => {
    const goals = [2, 3, 4, 5, 10, 20].map((w) => core.calculateWeeklyGoal(w));
    for (let i = 1; i < goals.length; i += 1)
      expect(goals[i]).toBeGreaterThan(goals[i - 1]);
  });

  test("cash on hand does not affect the weekly target", () => {
    expect(core.calculateWeeklyGoal(5, 100000)).toBe(
      core.calculateWeeklyGoal(5, 0),
    );
  });

  test("goal is a positive integer across the range the game can reach", () => {
    // loadSave() clamps week/cash through finiteNumber(), so these are the only
    // shapes a real save can produce — including a corrupted one.
    for (const [week, cash] of [
      [0, 0],
      [-5, -500],
      [1, -1],
      [1, 0],
      [1e6, 1e9],
    ]) {
      const goal = core.calculateWeeklyGoal(week, cash);
      expect(Number.isFinite(goal)).toBe(true);
      expect(goal).toBeGreaterThanOrEqual(1);
      expect(Number.isInteger(goal)).toBe(true);
    }
  });

  test("invalid week and cash inputs fall back to a finite opening goal", () => {
    expect(core.calculateWeeklyGoal(NaN)).toBe(core.FIRST_WEEK_GOAL);
  });

  test("a Raymond duel loss stays doubled through the mandatory Copper Draft", () => {
    core.G.week = 9;
    core.G.day = core.DAYS_PER_WEEK;
    core.G.cash = Number.MAX_SAFE_INTEGER;
    core.G.weeklyGoal = core.calculateWeeklyGoal(core.G.week);
    core.G.raymondDuelGoalMultiplier = 2;
    core.G.raymondDuelLastResult = {
      week: 9,
      won: false,
      playerTotal: 1,
      raymondTotal: 2,
      pot: 3,
    };

    core.endWeek();

    expect(core.G.week).toBe(10);
    expect(core.G.raymondDuelGoalMultiplier).toBe(2);
    expect(core.G.weeklyGoal).toBe(core.calculateWeeklyGoal(core.G.week) * 2);

    document.querySelector("#week-continue").click();
    const draft = document.querySelector("[data-draft-pick]");
    expect(draft).not.toBeNull();
    draft.click();

    expect(core.G.raymondDuelGoalMultiplier).toBe(2);
    expect(core.G.weeklyGoal).toBe(core.calculateCurrentWeeklyGoal());
    expect(core.G.weeklyGoal).toBe(core.calculateWeeklyGoal(core.G.week) * 2);
  });

  test("the Raymond duel penalty expires after its one affected week", () => {
    core.G.week = 10;
    core.G.day = core.DAYS_PER_WEEK;
    core.G.cash = Number.MAX_SAFE_INTEGER;
    core.G.raymondDuelGoalMultiplier = 2;
    core.G.raymondDuelLastResult = {
      week: 9,
      won: false,
      playerTotal: 1,
      raymondTotal: 2,
      pot: 3,
    };
    core.G.weeklyGoal = core.calculateCurrentWeeklyGoal();

    core.endWeek();

    expect(core.G.week).toBe(11);
    expect(core.G.raymondDuelGoalMultiplier).toBe(1);
    expect(core.G.weeklyGoal).toBe(core.calculateWeeklyGoal(core.G.week));
  });
});

describe("energy drink pricing", () => {
  test("adds $25 to every drink for each completed week", () => {
    core.G.supplyUses = { cups: 0 };

    core.G.week = 1;
    expect(core.drinkCost(core.HALF_DRINK)).toBe(25);
    expect(core.drinkCost(core.FULL_DRINK)).toBe(200);

    core.G.week = 2;
    expect(core.drinkCost(core.HALF_DRINK)).toBe(2525);
    expect(core.drinkCost(core.FULL_DRINK)).toBe(2700);

    core.G.week = 5;
    expect(core.drinkCost(core.HALF_DRINK)).toBe(10025);
    expect(core.drinkCost(core.FULL_DRINK)).toBe(10200);
  });

  test.each([
    ["easy", 0.5, 38],
    ["meh", 0.7, 43],
    ["hard", 0.9, 48],
    ["redchip", 1.1, 53],
  ])(
    "%s compounds drink prices by its per-use difficulty rate",
    (difficulty, growth, secondHalfDrinkCost) => {
      core.G.difficulty = difficulty;
      core.G.supplyUses = { cups: 0 };
      expect(core.drinkPriceGrowth()).toBeCloseTo(growth, 10);
      expect(core.drinkCost(core.HALF_DRINK)).toBe(25);

      core.G.supplyUses.cups = 1;
      expect(core.drinkCost(core.HALF_DRINK)).toBe(secondHalfDrinkCost);
    },
  );

  test("half and full drinks share the same daily use escalation", () => {
    core.G.difficulty = "meh";
    core.G.supplyUses = { cups: 1 };
    expect(core.drinkCost(core.HALF_DRINK)).toBe(43);
    expect(core.drinkCost(core.FULL_DRINK)).toBe(340);

    core.G.supplyUses.cups = 2;
    expect(core.drinkCost(core.HALF_DRINK)).toBe(72);
    expect(core.drinkCost(core.FULL_DRINK)).toBe(578);
  });

  test("a successful purchase immediately raises the next displayed price", () => {
    core.G.difficulty = "meh";
    core.G.cash = 1000;
    core.G.energy = 0;
    core.G.supplyUses = { cups: 0 };

    expect(core.buyDrink(false)).toBe(true);
    expect(core.G.cash).toBe(975);
    expect(core.G.supplyUses.cups).toBe(1);
    expect(core.drinkCost(core.HALF_DRINK)).toBe(43);
  });
});

describe("achievement rewards", () => {
  test("awards KING OF COPPER only after 60 continuously verified seconds at #1", () => {
    const originalFetch = global.fetch;
    global.fetch = jest.fn(() => new Promise(() => {}));
    try {
      core.gsm.setState("leaderboard");
      const verifiedFirst = {
        writable: true,
        playerRank: 1,
        playerRankVerified: true,
      };

      for (let seconds = 0; seconds <= 60; seconds += 10)
        core.recordLeaderboardStanding(verifiedFirst, seconds * 1000);

      expect(core.G.stats.leaderboardTopSeconds).toBe(60);
      expect(core.G.achievements.king_of_copper).toMatchObject({
        completed: true,
        rewardClaimed: true,
      });
      expect(document.querySelector("#toasts").textContent).toContain(
        core.ACHIEVEMENT_DEFS.king_of_copper.requirement,
      );
    } finally {
      core.gsm.setState("counter");
      global.fetch = originalFetch;
    }
  });

  test("combines a fresh unlock and its payout into one toast", () => {
    const yachts = core.ACHIEVEMENT_DEFS.two_yachts_money;
    core.G.stats.raymondPaidCents = yachts.target;

    core.checkAchievements(true);

    const toasts = [...document.querySelectorAll("#toasts .toast")];
    expect(toasts).toHaveLength(1);
    expect(toasts[0].classList.contains("toast-achievement")).toBe(true);
    expect(toasts[0].textContent).toContain("ACHIEVEMENT UNLOCKED");
    expect(toasts[0].textContent).toContain("Two Yachts Money !");
    expect(toasts[0].textContent).toContain("COMPLETED");
    expect(toasts[0].textContent).toContain(yachts.requirement);
    expect(toasts[0].textContent).toContain(
      `+${yachts.masteryPoints} MASTERY POINTS`,
    );
  });

  test("pays each achievement's permanent MP reward exactly once", () => {
    const yachts = core.ACHIEVEMENT_DEFS.two_yachts_money;
    const monkey = core.ACHIEVEMENT_DEFS.monkey_business;
    core.G.stats.raymondPaidCents = yachts.target;

    core.checkAchievements(false);
    expect(core.G.achievements.two_yachts_money).toMatchObject({
      completed: true,
      rewardClaimed: true,
    });
    expect(core.G.packMasteryPoints).toBe(yachts.masteryPoints);

    core.checkAchievements(false);
    expect(core.G.packMasteryPoints).toBe(yachts.masteryPoints);

    // Older saves that completed an achievement before rewards existed receive
    // its payout on load, then record that claim for future checks.
    core.G.achievements.monkey_business = { completed: true, completedAt: 1 };
    core.checkAchievements(false);
    expect(core.G.achievements.monkey_business).toMatchObject({
      rewardClaimed: true,
    });
    expect(core.G.packMasteryPoints).toBe(
      yachts.masteryPoints + monkey.masteryPoints,
    );

    core.checkAchievements(false);
    expect(core.G.packMasteryPoints).toBe(
      yachts.masteryPoints + monkey.masteryPoints,
    );
  });

  test("shows the listed MP prize on achievement cards", () => {
    core.gsm.setState("collection");
    document.querySelector('[data-collection-tab="achievements"]').click();

    expect(document.querySelector("#collection-panel").textContent).toContain(
      `+${core.ACHIEVEMENT_DEFS.two_yachts_money.masteryPoints} MP`,
    );
  });
});

describe("Copper Draft routes", () => {
  test("paired permits activate visible cross-system build rewards", () => {
    const keyPenny = {
      value: 100,
      isKey: true,
      isRed: false,
      isCopper: true,
      fixedValue: false,
      marks: [],
      error: core.ERRORS[core.ERRORS.length - 1],
      grade: core.GRADES[2],
      authenticator: core.AUTHS[0],
      sourcePack: "standard",
    };
    const normalKeyValue = core.finalPennyValue(keyPenny);
    const normalEnergy = core.packEnergyCost("standard");
    const normalCost = core.packCost("standard");

    core.G.runPerks.key_hole = 1;
    core.G.runPerks.mint_whisperer = 1;
    core.G.runPerks.bank_friend = 1;
    core.G.runPerks.floor_mattress = 1;

    expect(core.activeCopperRoutes().map((route) => route.key)).toEqual(
      expect.arrayContaining(["curatorsCabinet", "nightShiftRoute"]),
    );
    expect(core.finalPennyValue(keyPenny)).toBeGreaterThan(normalKeyValue);
    expect(core.packEnergyCost("standard")).toBeLessThan(normalEnergy);
    expect(core.packCost("standard")).toBeLessThan(normalCost);

    core.G.runPerks.error_desk = 1;
    core.G.runPerks.red_signal = 1;
    expect(core.copperRouteMultiplier("markedRedChance", 1)).toBe(2);
  });

  test("an unfinished route receives one partner offer without crowding out other choices", () => {
    core.G.runPerks.key_hole = 1;
    core.G.draftOffers = [];
    const offers = core.ensureDraftOffers();

    expect(core.draftRoutePartnerKeys()).toContain("mint_whisperer");
    expect(offers).toContain("mint_whisperer");
    expect(new Set(offers).size).toBe(3);
  });
});

describe("daily Opening Bell leads", () => {
  test("the cash lead changes real generated-roll value and expires with its day stamp", () => {
    const baseline = Array.from({ length: 80 }, (_, index) =>
      core.generateRoll(index + 100, {}, "standard", { dailyLead: false }),
    ).reduce(
      (sum, roll) =>
        sum + roll.reduce((rollSum, penny) => rollSum + penny.value, 0),
      0,
    );

    core.G.dailyLead = "cashRoute";
    core.G.dailyLeadStamp = `${core.G.week}:${core.G.day}`;
    expect(core.dailyLeadDef()).toEqual(core.DAILY_LEAD_DEFS.cashRoute);
    const boosted = Array.from({ length: 80 }, (_, index) =>
      core.generateRoll(index + 100, {}, "standard"),
    ).reduce(
      (sum, roll) =>
        sum + roll.reduce((rollSum, penny) => rollSum + penny.value, 0),
      0,
    );

    expect(boosted).toBeGreaterThan(baseline * 1.05);
    core.G.day += 1;
    expect(core.dailyLeadDef()).toBeNull();
    expect(core.dailyLeadBonus("valueMult")).toBe(1);
  });

  test("each lead is a meaningful boost without becoming a runaway money route", () => {
    const rollTotal = () =>
      Array.from({ length: 160 }, (_, index) =>
        core.generateRoll(index + 900, {}, "standard"),
      ).reduce(
        (sum, roll) =>
          sum + roll.reduce((rollSum, penny) => rollSum + penny.value, 0),
        0,
      );
    const baseline = rollTotal();

    for (const key of Object.keys(core.DAILY_LEAD_DEFS)) {
      core.G.dailyLead = key;
      core.G.dailyLeadStamp = `${core.G.week}:${core.G.day}`;
      const led = rollTotal();
      expect(led).toBeGreaterThan(baseline * 1.05);
      expect(led).toBeLessThan(baseline * 1.35);
    }
  });

  test("Overdrive doubles the chosen lead's effect without doubling whole penny payouts", () => {
    core.G.overdrive = true;
    core.G.dailyLead = "cashRoute";
    core.G.dailyLeadStamp = `${core.G.week}:${core.G.day}`;

    expect(core.dailyLeadEffectMultiplier()).toBe(
      core.OVERDRIVE_DAILY_LEAD_MULT,
    );
    expect(core.dailyLeadBonus("valueMult")).toBeCloseTo(1.2, 8);
    core.G.dailyLead = "qualityDesk";
    expect(core.dailyLeadBonus("gradeRoll")).toBeCloseTo(0.16, 8);
    core.G.dailyLead = "keyScout";
    expect(core.dailyLeadBonus("keyChance")).toBeCloseTo(0.002, 8);
  });
});

describe("Pennypedia milestones", () => {
  const firstFiveSpecimens = [
    "grade:Mint",
    "grade:Mid",
    "grade:Meh",
    "grade:Mediocre",
    "grade:GOD DAMN IT GOD DAMN IT",
  ];

  test("awards each permanent catalog milestone once and exposes the next target", () => {
    core.G.pennypedia = {
      entries: {},
      catalog: Object.fromEntries(firstFiveSpecimens.map((id) => [id, true])),
    };

    expect(core.checkPennypediaMilestones(false)).toEqual([
      { target: 5, mastery: 1 },
    ]);
    expect(core.G.packMasteryPoints).toBe(1);
    expect(core.G.pennypedia.milestones["5"]).toBe(true);
    expect(core.checkPennypediaMilestones(false)).toEqual([]);
    expect(core.G.packMasteryPoints).toBe(1);
    expect(core.pennypediaMilestoneProgress()).toMatchObject({
      found: 5,
      next: { target: 10, masteryPoints: 2 },
    });
  });
});

describe("contract rewards", () => {
  test("a ready buyer can trade part of its cash payout for its fixed mastery settlement", () => {
    const penny = core.generateRoll(18, {}, "standard")[0];
    penny.isCopper = true;
    core.G.collection = [penny];
    core.G.contracts = [
      {
        id: "mastery",
        title: "Old Copper Buyer",
        req: { copper: true },
        count: 1,
        reward: { cash: 100 },
        masteryReward: 2,
        pinned: false,
        pinnedDays: 0,
      },
      {
        id: "tomorrow",
        title: "Old Copper Buyer",
        req: { copper: true },
        count: 99,
        reward: { cash: 100 },
        masteryReward: 1,
        pinned: false,
        pinnedDays: 0,
      },
    ];
    core.G.contractStats.generatedWeek = core.G.week;
    core.G.contractStats.generatedDay = core.G.day;
    const beforeCash = core.G.cash;
    const beforeMp = core.G.packMasteryPoints;

    expect(
      core.contractSettlementReward(core.G.contracts[0], "mastery"),
    ).toMatchObject({ cash: 65, mastery: 2 });
    expect(core.completeContract("mastery", "mastery")).toBe(true);
    expect(core.G.cash).toBe(beforeCash + 65);
    expect(core.G.packMasteryPoints).toBe(beforeMp + 2);
    expect(document.querySelector("#toasts").textContent).toContain(
      "+2 MP banked",
    );
  });

  test("legacy contracts gain the safe one-MP settlement default when loaded", () => {
    expect(
      core.normalizeContracts([
        {
          id: "legacy",
          title: "Old Copper Buyer",
          req: { copper: true },
          count: 1,
          reward: { cash: 100 },
        },
      ])[0].masteryReward,
    ).toBe(1);
  });

  test("clearing the last Buyer Board contract awards one mastery point and waits for tomorrow", () => {
    const penny = core.generateRoll(17, {}, "standard")[0];
    penny.isCopper = true;
    core.G.collection = [penny];
    core.G.contracts = [
      {
        id: "sweep",
        title: "Old Copper Buyer",
        req: { copper: true },
        count: 1,
        reward: { cash: 100 },
        pinned: false,
        pinnedDays: 0,
      },
    ];
    core.G.contractStats.generatedWeek = core.G.week;
    core.G.contractStats.generatedDay = core.G.day;
    const before = core.G.packMasteryPoints;

    expect(core.completeContract("sweep")).toBe(true);
    expect(core.G.packMasteryPoints).toBe(before + 1);
    expect(core.G.contracts).toEqual([]);
    expect(document.querySelector("#toasts").textContent).toContain(
      "BUYER BOARD SWEPT",
    );

    core.ensureContracts(false);
    expect(core.G.contracts).toEqual([]);
  });

  test("Raymond's Share pays its advertised 50% bonus once terms are active", () => {
    core.G.difficulty = "hard";
    core.G.week = core.TERMS_START_WEEK;
    core.G.modifiers = ["raymonds_share"];
    core.G.contractStats.tier = 1;

    expect(core.contractRewardMult()).toBeCloseTo(1.5, 8);
  });

  test("a new contract modifier immediately reprices today's unpinned board", () => {
    core.G.difficulty = "hard";
    core.G.week = core.TERMS_START_WEEK;
    core.ensureContracts(true);
    const before = core.G.contracts.map((contract) => ({
      id: contract.id,
      cash: contract.reward.cash,
    }));

    core.G.modifiers = ["raymonds_share"];
    core.refreshContractsForRunTerms();

    expect(core.G.contracts).toHaveLength(3);
    for (const entry of before) {
      const repriced = core.G.contracts.find(
        (contract) => contract.id === entry.id,
      );
      expect(repriced.reward.cash).toBeGreaterThan(entry.cash);
    }
  });

  test("one pinned buyer carries into tomorrow with a capped escalating payout", () => {
    core.ensureContracts(true);
    const original = core.G.contracts[0];
    const originalCash = original.reward.cash;

    expect(core.pinContract(original.id)).toBe(true);
    expect(core.G.contracts.filter((contract) => contract.pinned)).toHaveLength(
      1,
    );

    core.G.day += 1;
    core.ensureContracts(true);
    const carried = core.G.contracts.find(
      (contract) => contract.id === original.id,
    );
    expect(core.G.contracts).toHaveLength(3);
    expect(carried).toMatchObject({ pinned: true, pinnedDays: 1 });
    expect(carried.reward.cash).toBe(
      Math.round(originalCash * (1 + core.CONTRACT_PIN_DAILY_BONUS)),
    );

    core.G.day += 1;
    core.ensureContracts(true);
    const twiceHeld = core.G.contracts.find(
      (contract) => contract.id === original.id,
    );
    expect(twiceHeld.pinnedDays).toBe(core.CONTRACT_PIN_MAX_DAYS);
    expect(twiceHeld.reward.cash).toBe(
      Math.round(carried.reward.cash * (1 + core.CONTRACT_PIN_DAILY_BONUS)),
    );
  });

  test("a pinned buyer survives a save reload", () => {
    core.ensureContracts(true);
    const contract = core.G.contracts[0];
    core.pinContract(contract.id);
    core.saveNow();

    const reloaded = bootGame({
      localStorage: {
        "raymond-quest-koz-v1": window.localStorage.getItem(
          "raymond-quest-koz-v1",
        ),
      },
    });
    expect(
      reloaded.G.contracts.find((entry) => entry.id === contract.id),
    ).toMatchObject({ pinned: true, pinnedDays: 0 });
  });
});

describe("modifier card payoffs", () => {
  beforeEach(() => {
    core.G.difficulty = "hard";
  });

  test("persistent modifier drafts never offer a duplicate or a fake fourth card", () => {
    core.G.week = 4;
    core.G.modifiers = ["bank_markup"];
    core.G.modifierOffers = ["bank_markup", "zinc_panic", "raymonds_share"];

    const rerolled = core.ensureModifierOffers(4);
    expect(rerolled).not.toContain("bank_markup");
    expect(
      rerolled.every((key) => core.modifierDraftCandidateViable(key, 4)),
    ).toBe(true);

    core.G.modifiers = ["bank_markup", "zinc_panic", "raymonds_share"];
    core.G.modifierOffers = ["energy_crunch", "hungry_crew", "red_weather"];
    expect(core.ensureModifierOffers(5)).toEqual([]);
    expect(core.modifierDraftCandidateViable("energy_crunch", 5)).toBe(false);
  });

  test("Energy Crunch makes purchased bedding stronger while keeping the lower base-energy tradeoff", () => {
    core.G.week = core.TERMS_START_WEEK;
    core.G.beddingLevel = 1;
    const normalMax = core.currentEnergyMax();

    core.G.modifiers = ["energy_crunch"];
    const crunchedMax = core.currentEnergyMax();

    expect(crunchedMax).toBeLessThan(normalMax);
    expect(crunchedMax).toBeGreaterThan(Math.round(normalMax * 0.8));
  });

  test("Auction Heat unlocks its route early and widens both ends of auction outcomes", () => {
    core.G.week = 6;
    expect(core.packUnlocked("auction")).toBe(false);
    const baseline = Array.from({ length: 200 }, (_, seed) =>
      core
        .generateRoll(seed + 1, core.G.upgrades, "auction")
        .reduce((sum, penny) => sum + penny.value, 0),
    );

    core.G.modifiers = ["auction_heat"];
    expect(core.packUnlocked("auction")).toBe(true);
    const heated = Array.from({ length: 200 }, (_, seed) =>
      core
        .generateRoll(seed + 1, core.G.upgrades, "auction")
        .reduce((sum, penny) => sum + penny.value, 0),
    );

    expect(Math.min(...heated)).toBeLessThan(Math.min(...baseline));
    expect(Math.max(...heated)).toBeGreaterThan(Math.max(...baseline));
  });
});

describe("recovery plan", () => {
  test("the first missed quota queues a recovery choice before week two", () => {
    core.G.cash = 0;
    core.G.week = 1;
    core.G.weeklyGoal = core.FIRST_WEEK_GOAL;
    core.endWeek();

    expect(core.G.recoveryPlanClaimed).toBe(true);
    expect(core.G.recoveryPlanPending).toBe(true);
    expect(document.querySelector("#week-continue").textContent).toContain(
      "CHOOSE RECOVERY PLAN",
    );
  });

  test("first-debt recovery offers one persistent, player-chosen rescue", () => {
    core.G.debt = 1000;
    core.G.debtWeeks = 1;
    core.G.recoveryPlanClaimed = true;
    core.G.recoveryPlanPending = true;
    core.showRecoveryPlan();
    const button = document.querySelector('[data-recovery-plan="debt"]');
    expect(button).not.toBeNull();
    button.click();

    expect(core.G.debt).toBe(0);
    expect(core.G.debtWeeks).toBe(0);
    expect(core.G.recoveryPlanPending).toBe(false);
    expect(core.G.recoveryPlanClaimed).toBe(true);

    core.G.recoveryPlanPending = true;
    core.showRecoveryPlan();
    document.querySelector('[data-recovery-plan="premium"]').click();
    expect(core.G.packs.premium).toBe(1);
  });

  test("an unclaimed recovery choice survives a reload", () => {
    core.G.recoveryPlanClaimed = true;
    core.G.recoveryPlanPending = true;
    core.saveNow();
    const raw = window.localStorage.getItem("raymond-quest-koz-v1");
    const reloaded = bootGame({
      localStorage: { "raymond-quest-koz-v1": raw },
    });

    expect(reloaded.G.recoveryPlanClaimed).toBe(true);
    expect(reloaded.G.recoveryPlanPending).toBe(true);
  });
});

describe("Hunt Heat", () => {
  test("dry manual packs build a capped key-date bonus that resets on a key", () => {
    expect(core.advanceKeyHunt([{ isKey: false }])).toBe(1);
    expect(core.keyHuntBonus()).toBeCloseTo(core.KEY_HUNT_STREAK_BONUS, 8);
    for (let index = 0; index < 10; index += 1)
      core.advanceKeyHunt([{ isKey: false }]);
    expect(core.G.keyHuntStreak).toBe(core.KEY_HUNT_STREAK_MAX);
    expect(core.keyHuntBonus()).toBeCloseTo(
      core.KEY_HUNT_STREAK_MAX * core.KEY_HUNT_STREAK_BONUS,
      8,
    );
    expect(core.advanceKeyHunt([{ isKey: true }])).toBe(0);
  });

  test("Hunt Heat raises real key rolls and survives reload", () => {
    const countKeys = () =>
      Array.from(
        { length: 400 },
        (_, seed) =>
          core.generatePenny(seed + 1, 0, core.G.upgrades, false, "standard", {
            keyHunt: true,
          }).isKey,
      ).filter(Boolean).length;
    const baseline = countKeys();
    core.G.keyHuntStreak = core.KEY_HUNT_STREAK_MAX;
    const boosted = countKeys();
    expect(boosted).toBeGreaterThan(baseline);

    core.saveNow();
    const raw = window.localStorage.getItem("raymond-quest-koz-v1");
    const reloaded = bootGame({
      localStorage: { "raymond-quest-koz-v1": raw },
    });
    expect(reloaded.G.keyHuntStreak).toBe(reloaded.KEY_HUNT_STREAK_MAX);
  });
});

describe("upgrade costs", () => {
  test("starts at 1¢, then $1, then doubles forever", () => {
    expect([0, 1, 2, 3, 4, 5].map(core.upgradeCost)).toEqual([
      1, 100, 200, 400, 800, 1600,
    ]);
  });

  test("cost strictly increases with level and never goes non-positive", () => {
    let prev = 0;
    for (let lvl = 0; lvl < 20; lvl += 1) {
      const cost = core.upgradeCost(lvl);
      expect(Number.isFinite(cost)).toBe(true);
      expect(cost).toBeGreaterThan(prev);
      prev = cost;
    }
  });

  test("levels past the staged softcap keep compounding at the cost ratio", () => {
    const { UPGRADE_LEVEL_SOFTCAP: cap, UPGRADE_COST_RATIO: ratio } = core;
    const atCap = core.upgradeCost(cap - 1);
    expect(core.upgradeCost(cap)).toBe(Math.round(atCap * ratio));
    expect(core.upgradeCost(cap + 2)).toBe(
      Math.round(atCap * Math.pow(ratio, 3)),
    );
  });

  test("negative and fractional levels clamp to level 0", () => {
    expect(core.upgradeCost(-3)).toBe(core.upgradeCost(0));
    expect(core.upgradeCost(0.9)).toBe(core.upgradeCost(0));
  });
});

describe("endless automation scale", () => {
  test("factory purchases use the halved base-price curve", () => {
    expect(core.factoryCost(0)).toBe(12500000);
    expect(core.factoryCost(1)).toBe(30625000);
  });

  test("extreme imported levels stay finite and inside the safe-integer range", () => {
    const values = [
      core.printerCost(1e6),
      core.printerTuneCost(1e6),
      core.printerPenniesPerPrinter(1e6),
      core.printerPenniesPerDay(1e6, 1e6),
      core.factoryCost(1e6),
      core.factoryUpgradeCost(1e6),
      core.factoryDailyIncome(1e6, 1e6),
      core.mineCost(1e6),
      core.mineUpgradeCost(1e6),
      core.mineDailyPipes(1e6, 1e6),
      core.pressReleaseCost(1e6),
    ];

    for (const value of values) {
      expect(Number.isFinite(value)).toBe(true);
      expect(Number.isSafeInteger(value)).toBe(true);
      expect(value).toBeGreaterThan(0);
    }
  });
});

describe("prestige payout", () => {
  test("red pennies on reset scale with the square root of lifetime earnings", () => {
    core.G.lifetimeEarned = 25000;
    expect(core.redPenniesOnReset()).toBe(1);
    core.G.lifetimeEarned = 25000 * 100; // sqrt(100) = 10
    expect(core.redPenniesOnReset()).toBe(10);
  });

  test("a losing run with no earnings pays out nothing, never negative", () => {
    core.G.lifetimeEarned = 0;
    expect(core.redPenniesOnReset()).toBe(0);
    core.G.lifetimeEarned = -999999;
    expect(core.redPenniesOnReset()).toBe(0);
  });

  test("payout is monotonic in lifetime earnings", () => {
    const at = (earned) => {
      core.G.lifetimeEarned = earned;
      return core.redPenniesOnReset();
    };
    let prev = -1;
    for (const earned of [0, 25000, 100000, 1e6, 1e7, 1e8]) {
      const payout = at(earned);
      expect(payout).toBeGreaterThanOrEqual(prev);
      prev = payout;
    }
  });
});

describe("roll grading", () => {
  test("thresholds bucket totals into the advertised tiers", () => {
    expect(core.rollTypeFor(0)).toBe("Bad roll");
    expect(core.rollTypeFor(49)).toBe("Bad roll");
    expect(core.rollTypeFor(50)).toBe("Normal roll");
    expect(core.rollTypeFor(65)).toBe("Normal roll");
    expect(core.rollTypeFor(66)).toBe("Good roll");
    expect(core.rollTypeFor(125)).toBe("Good roll");
    expect(core.rollTypeFor(126)).toBe("Rare roll");
    expect(core.rollTypeFor(1e9)).toBe("Rare roll");
  });

  test("the tiers are distinct — a broken threshold collapses them", () => {
    const tiers = new Set([0, 60, 100, 500].map(core.rollTypeFor));
    expect(tiers.size).toBe(4);
  });
});

describe("breakdown", () => {
  test("totals values, counts errors, and finds the best penny", () => {
    const g = core.GRADES;
    const pennies = [
      {
        value: 10,
        grade: g[0],
        error: { name: "None" },
        isKey: false,
        year: 1999,
      },
      {
        value: 90,
        grade: g[2],
        error: { name: "BIE Error" },
        isKey: true,
        year: 1914,
      },
      {
        value: 5,
        grade: g[2],
        error: { name: "None" },
        isKey: false,
        year: 2001,
      },
    ];
    const b = core.computeBreakdown(pennies);

    expect(b.total).toBe(105);
    expect(b.count).toBe(3);
    expect(b.errors).toBe(1);
    expect(b.keys).toEqual([1914]);
    expect(b.best.value).toBe(90);
    expect(b.byGrade[g[0].name]).toBe(1);
    expect(b.byGrade[g[2].name]).toBe(2);
  });

  test("collectedValue wins over value when present", () => {
    const g = core.GRADES;
    const b = core.computeBreakdown([
      {
        value: 1,
        collectedValue: 500,
        grade: g[0],
        error: { name: "None" },
        isKey: false,
        year: 1943,
      },
    ]);
    expect(b.total).toBe(500);
    expect(b.best.collectedValue).toBe(500);
  });

  test("an empty roll does not crash or produce NaN", () => {
    const b = core.computeBreakdown([]);
    expect(b.total).toBe(0);
    expect(b.count).toBe(0);
    expect(b.best).toBeNull();
  });
});

describe("pack unlock schedule", () => {
  test("each pack becomes available exactly on its unlock week", () => {
    // Run terms can block packs (sealed_premium), so clear them to test the
    // schedule itself rather than this run's modifiers.
    core.G.runTerms = [];

    for (const [key, pack] of Object.entries(core.PACKS)) {
      const week = pack.unlockWeek;
      core.G.week = week - 1;
      const before = core.packUnlocked(key);
      core.G.week = week;
      const atUnlock = core.packUnlocked(key);

      expect({
        key,
        week,
        before: week > 1 ? before : false,
        atUnlock,
      }).toEqual({ key, week, before: false, atUnlock: true });
    }
  });

  test("premium is buyable from week 1 and certified from week 4", () => {
    core.G.runTerms = [];

    core.G.week = 1;
    expect(core.packUnlocked("premium")).toBe(true);
    expect(core.packUnlocked("certified")).toBe(false);

    core.G.week = 3;
    expect(core.packUnlocked("certified")).toBe(false);

    core.G.week = 4;
    expect(core.packUnlocked("certified")).toBe(true);
  });

  test("lock labels reflect Pack Memory's earlier effective unlock week", () => {
    core.G.prestige.packMemory = 2;

    expect(core.packUnlockWeek("smudge")).toBe(8);
    expect(core.packLockLabel("smudge")).toBe("Unlocks week 8");
  });

  test("Certified Slabs are one heavy, goal-priced bet per day", () => {
    core.G.week = 4;
    core.G.weeklyGoal = core.calculateWeeklyGoal(4);

    expect(core.packCost("certified")).toBe(
      Math.round(core.G.weeklyGoal * core.CERTIFIED_GOAL_COST_RATE),
    );
    expect(core.packEnergyCost("certified")).toBe(40);
    expect(Math.floor(core.ENERGY_MAX / core.packEnergyCost("certified"))).toBe(
      1,
    );
  });

  test("BREAK THE GAME BUTTON converts Red Packs to their real cash capstone price", () => {
    core.G.week = 2;
    core.G.packMasteryUpgrades.breakTheGame = 1;
    core.G.stats.packSamplesClaimedThisRun.red = true;

    const price = core.RED_PREMIUM_COST * 500000;
    expect(core.packCurrency("red")).toBe("cash");
    expect(core.packCost("red")).toBe(price);

    core.G.cash = price;
    core.G.redPennies = 999;
    core.buyPack("red");
    expect(core.G.cash).toBe(0);
    expect(core.G.redPennies).toBe(999);
    expect(core.G.packs.red).toBe(1);
  });

  test("a neutral Certified week-four route can buy into week five", () => {
    core.G.runTerms = [];
    core.G.week = 4;
    core.G.weeklyGoal = core.calculateWeeklyGoal(4);
    const ticket = core.packCost("certified");
    const averagePayout =
      Array.from({ length: 200 }, (_, seed) =>
        core
          .generateRoll(seed + 1, core.G.upgrades, "certified")
          .reduce((sum, penny) => sum + core.finalPennyValue(penny), 0),
      ).reduce((sum, payout) => sum + payout, 0) / 200;
    // One free first slab plus six daily purchases must both pay the $2.5k
    // week-four quota and leave enough cash to take the $5k Certified ticket.
    const closingCash =
      averagePayout + 6 * (averagePayout - ticket) - core.G.weeklyGoal;

    core.G.week = 5;
    core.G.weeklyGoal = core.calculateWeeklyGoal(5);
    expect(closingCash).toBeGreaterThanOrEqual(core.packCost("certified"));
  });

  test("the exported economy report stays in lockstep with Certified's live ticket price", () => {
    const report = core.packEconomyReport("certified", {
      week: 4,
      goal: core.weeklyGoalForWeek(4),
    });
    expect(report.cost).toBe(
      Math.round(core.weeklyGoalForWeek(4) * core.CERTIFIED_GOAL_COST_RATE),
    );
  });

  test("specialty penny packs are viable routes instead of price-scale traps", () => {
    const routes = [
      [1, "standard"],
      [1, "premium"],
      [3, "lucky"],
      [3, "mold"],
      [5, "estate"],
      [6, "bankbox"],
      [7, "auction"],
      [10, "smudge"],
    ];
    for (const [week, key] of routes) {
      core.G.week = week;
      core.G.weeklyGoal = core.calculateWeeklyGoal(week);
      const expectedValue =
        Array.from({ length: 160 }, (_, seed) =>
          core
            .generateRoll(seed + 1, core.G.upgrades, key)
            .reduce((sum, penny) => sum + core.finalPennyValue(penny), 0),
        ).reduce((sum, value) => sum + value, 0) / 160;
      expect(expectedValue).toBeGreaterThanOrEqual(core.packCost(key) * 0.9);
    }
  });

  test("Law Suit tickets scale with the weekly target rather than becoming a late-game free roll", () => {
    core.G.week = 8;
    core.G.weeklyGoal = core.calculateWeeklyGoal(8);
    expect(core.packCost("lawsuit")).toBe(
      Math.round(core.G.weeklyGoal * core.LAWSUIT_GOAL_COST_RATE),
    );
    expect(
      core.packEconomyReport("lawsuit", { week: 8, goal: core.G.weeklyGoal })
        .cost,
    ).toBe(core.packCost("lawsuit"));
  });

  test("the sealed_premium run term still blocks premium and certified", () => {
    core.G.difficulty = "hard";
    core.G.runTerms = ["sealed_premium"];
    core.G.week = 5; // past both unlock weeks and past TERMS_START_WEEK

    expect(core.packUnlocked("premium")).toBe(false);
    expect(core.packUnlocked("certified")).toBe(false);
    expect(core.packUnlocked("standard")).toBe(true);
  });
});
