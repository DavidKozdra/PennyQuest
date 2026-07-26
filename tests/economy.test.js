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
beforeEach(() => { core = bootGame(); });

describe("weekly goal", () => {
  test("opening curve keeps the week-one quota within a normal welcome-roll route", () => {
    const values = Array.from({ length: 400 }, (_, seed) => core.generateWelcomeRoll(seed + 1, core.G.upgrades, "standard")
      .reduce((sum, penny) => sum + core.finalPennyValue(penny), 0));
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

  test("week 6 has a $10,000 minimum, even with goal discounts", () => {
    expect(core.weeklyGoalForWeek(6)).toBe(core.WEEKLY_GOAL_WEEK_SIX_MINIMUM);
    expect(core.calculateWeeklyGoal(6)).toBe(core.WEEKLY_GOAL_WEEK_SIX_MINIMUM);
    core.G.prestige.raymondCredit = 10;
    expect(core.calculateWeeklyGoal(6)).toBe(core.WEEKLY_GOAL_WEEK_SIX_MINIMUM);
  });

  test("the target doubles from the week-4 late-game checkpoint", () => {
    expect([1, 2, 3, 4, 5, 6].map(core.weeklyGoalForWeek))
      .toEqual([3500, 44000, 83000, 250000, 500000, 1000000]);
    expect(core.weeklyGoalForWeek(7)).toBe(2000000);
  });

  test("the goal rises with the week number", () => {
    const goals = [2, 3, 4, 5, 10, 20].map((w) => core.calculateWeeklyGoal(w));
    for (let i = 1; i < goals.length; i += 1) expect(goals[i]).toBeGreaterThan(goals[i - 1]);
  });

  test("cash on hand does not affect the weekly target", () => {
    expect(core.calculateWeeklyGoal(5, 100000)).toBe(core.calculateWeeklyGoal(5, 0));
  });

  test("goal is a positive integer across the range the game can reach", () => {
    // loadSave() clamps week/cash through finiteNumber(), so these are the only
    // shapes a real save can produce — including a corrupted one.
    for (const [week, cash] of [[0, 0], [-5, -500], [1, -1], [1, 0], [1e6, 1e9]]) {
      const goal = core.calculateWeeklyGoal(week, cash);
      expect(Number.isFinite(goal)).toBe(true);
      expect(goal).toBeGreaterThanOrEqual(1);
      expect(Number.isInteger(goal)).toBe(true);
    }
  });

  test("invalid week and cash inputs fall back to a finite opening goal", () => {
    expect(core.calculateWeeklyGoal(NaN)).toBe(core.FIRST_WEEK_GOAL);
  });
});

describe("Copper Draft routes", () => {
  test("paired permits activate visible cross-system build rewards", () => {
    const keyPenny = {
      value: 100, isKey: true, isRed: false, isCopper: true, fixedValue: false,
      marks: [], error: core.ERRORS[core.ERRORS.length - 1], grade: core.GRADES[2], authenticator: core.AUTHS[0], sourcePack: "standard",
    };
    const normalKeyValue = core.finalPennyValue(keyPenny);
    const normalEnergy = core.packEnergyCost("standard");
    const normalCost = core.packCost("standard");

    core.G.runPerks.key_hole = 1;
    core.G.runPerks.mint_whisperer = 1;
    core.G.runPerks.bank_friend = 1;
    core.G.runPerks.floor_mattress = 1;

    expect(core.activeCopperRoutes().map((route) => route.key)).toEqual(expect.arrayContaining(["curatorsCabinet", "nightShiftRoute"]));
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

describe("contract rewards", () => {
  test("Raymond's Share pays its advertised 50% bonus once terms are active", () => {
    core.G.week = core.TERMS_START_WEEK;
    core.G.modifiers = ["raymonds_share"];
    core.G.contractStats.tier = 1;

    expect(core.contractRewardMult()).toBeCloseTo(1.5, 8);
  });

  test("one pinned buyer carries into tomorrow with a capped escalating payout", () => {
    core.ensureContracts(true);
    const original = core.G.contracts[0];
    const originalCash = original.reward.cash;

    expect(core.pinContract(original.id)).toBe(true);
    expect(core.G.contracts.filter((contract) => contract.pinned)).toHaveLength(1);

    core.G.day += 1;
    core.ensureContracts(true);
    const carried = core.G.contracts.find((contract) => contract.id === original.id);
    expect(core.G.contracts).toHaveLength(3);
    expect(carried).toMatchObject({ pinned: true, pinnedDays: 1 });
    expect(carried.reward.cash).toBe(Math.round(originalCash * (1 + core.CONTRACT_PIN_DAILY_BONUS)));

    core.G.day += 1;
    core.ensureContracts(true);
    const twiceHeld = core.G.contracts.find((contract) => contract.id === original.id);
    expect(twiceHeld.pinnedDays).toBe(core.CONTRACT_PIN_MAX_DAYS);
    expect(twiceHeld.reward.cash).toBe(Math.round(carried.reward.cash * (1 + core.CONTRACT_PIN_DAILY_BONUS)));
  });

  test("a pinned buyer survives a save reload", () => {
    core.ensureContracts(true);
    const contract = core.G.contracts[0];
    core.pinContract(contract.id);
    core.saveNow();

    const reloaded = bootGame({ localStorage: { "raymond-quest-koz-v1": window.localStorage.getItem("raymond-quest-koz-v1") } });
    expect(reloaded.G.contracts.find((entry) => entry.id === contract.id)).toMatchObject({ pinned: true, pinnedDays: 0 });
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
    expect(document.querySelector("#week-continue").textContent).toContain("CHOOSE RECOVERY PLAN");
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
    const reloaded = bootGame({ localStorage: { "raymond-quest-koz-v1": raw } });

    expect(reloaded.G.recoveryPlanClaimed).toBe(true);
    expect(reloaded.G.recoveryPlanPending).toBe(true);
  });
});

describe("Hunt Heat", () => {
  test("dry manual packs build a capped key-date bonus that resets on a key", () => {
    expect(core.advanceKeyHunt([{ isKey: false }])).toBe(1);
    expect(core.keyHuntBonus()).toBeCloseTo(core.KEY_HUNT_STREAK_BONUS, 8);
    for (let index = 0; index < 10; index += 1) core.advanceKeyHunt([{ isKey: false }]);
    expect(core.G.keyHuntStreak).toBe(core.KEY_HUNT_STREAK_MAX);
    expect(core.keyHuntBonus()).toBeCloseTo(core.KEY_HUNT_STREAK_MAX * core.KEY_HUNT_STREAK_BONUS, 8);
    expect(core.advanceKeyHunt([{ isKey: true }])).toBe(0);
  });

  test("Hunt Heat raises real key rolls and survives reload", () => {
    const countKeys = () => Array.from({ length: 400 }, (_, seed) => core.generatePenny(seed + 1, 0, core.G.upgrades, false, "standard", { keyHunt: true }).isKey)
      .filter(Boolean).length;
    const baseline = countKeys();
    core.G.keyHuntStreak = core.KEY_HUNT_STREAK_MAX;
    const boosted = countKeys();
    expect(boosted).toBeGreaterThan(baseline);

    core.saveNow();
    const raw = window.localStorage.getItem("raymond-quest-koz-v1");
    const reloaded = bootGame({ localStorage: { "raymond-quest-koz-v1": raw } });
    expect(reloaded.G.keyHuntStreak).toBe(reloaded.KEY_HUNT_STREAK_MAX);
  });
});

describe("upgrade costs", () => {
  test("starts at 1¢, then $1, then doubles forever", () => {
    expect([0, 1, 2, 3, 4, 5].map(core.upgradeCost)).toEqual([1, 100, 200, 400, 800, 1600]);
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
    expect(core.upgradeCost(cap + 2)).toBe(Math.round(atCap * Math.pow(ratio, 3)));
  });

  test("negative and fractional levels clamp to level 0", () => {
    expect(core.upgradeCost(-3)).toBe(core.upgradeCost(0));
    expect(core.upgradeCost(0.9)).toBe(core.upgradeCost(0));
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
    const at = (earned) => { core.G.lifetimeEarned = earned; return core.redPenniesOnReset(); };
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
      { value: 10, grade: g[0], error: { name: "None" }, isKey: false, year: 1999 },
      { value: 90, grade: g[2], error: { name: "BIE Error" }, isKey: true, year: 1914 },
      { value: 5, grade: g[2], error: { name: "None" }, isKey: false, year: 2001 },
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
      { value: 1, collectedValue: 500, grade: g[0], error: { name: "None" }, isKey: false, year: 1943 },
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

      expect({ key, week, before: week > 1 ? before : false, atUnlock })
        .toEqual({ key, week, before: false, atUnlock: true });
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

  test("the sealed_premium run term still blocks premium and certified", () => {
    core.G.runTerms = ["sealed_premium"];
    core.G.week = 5; // past both unlock weeks and past TERMS_START_WEEK

    expect(core.packUnlocked("premium")).toBe(false);
    expect(core.packUnlocked("certified")).toBe(false);
    expect(core.packUnlocked("standard")).toBe(true);
  });
});
