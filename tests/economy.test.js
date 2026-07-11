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
  test("week 1 is the fixed opening goal, independent of cash", () => {
    expect(core.calculateWeeklyGoal(1, 0)).toBe(core.FIRST_WEEK_GOAL);
    expect(core.calculateWeeklyGoal(1, 999999)).toBe(core.FIRST_WEEK_GOAL);
  });

  test("later weeks charge the flat base plus a share of cash on hand", () => {
    const { WEEKLY_GOAL_BASE, WEEKLY_GOAL_PER_WEEK, WEEKLY_GOAL_RATE } = core;
    // No discounts/terms are active on a fresh save, so the raw formula applies.
    const expected = WEEKLY_GOAL_BASE + WEEKLY_GOAL_PER_WEEK * 2 + 10000 * WEEKLY_GOAL_RATE;
    expect(core.calculateWeeklyGoal(2, 10000)).toBe(Math.round(expected));
  });

  test("the goal rises with the week number", () => {
    const goals = [2, 3, 4, 5, 10, 20].map((w) => core.calculateWeeklyGoal(w, 0));
    for (let i = 1; i < goals.length; i += 1) expect(goals[i]).toBeGreaterThan(goals[i - 1]);
  });

  test("more cash on hand means a bigger cut for Raymond", () => {
    expect(core.calculateWeeklyGoal(5, 100000)).toBeGreaterThan(core.calculateWeeklyGoal(5, 0));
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

  test("a NaN week yields a NaN goal — callers must clamp before calling", () => {
    // Documents a real sharp edge: Math.max(1, Math.floor(NaN)) is NaN, so the
    // week is *not* self-guarding the way cash is. Nothing in the game hits this
    // today because loadSave() runs week through finiteNumber() first (game.js
    // line ~1284). If that guard is ever dropped, this test flips and tells you
    // exactly why the goal went NaN.
    expect(Number.isNaN(core.calculateWeeklyGoal(NaN, 0))).toBe(true);
    // Cash, by contrast, is clamped internally and stays safe.
    expect(Number.isFinite(core.calculateWeeklyGoal(1, NaN))).toBe(true);
  });
});

describe("upgrade costs", () => {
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
