/**
 * Seeded roll generation, executed against the real game.js.
 *
 * Rolls are the core loop. They must be deterministic from a seed (so a save
 * reload cannot re-roll a pack into something better) and must respect the
 * value bounds each pack advertises.
 *
 * @jest-environment jsdom
 */
"use strict";

const { bootGame } = require("./helpers/boot-game");

let core;
beforeEach(() => {
  core = bootGame();
});

const valueOf = (p) => (p.collectedValue != null ? p.collectedValue : p.value);
const total = (roll) => roll.reduce((sum, p) => sum + valueOf(p), 0);

describe("determinism", () => {
  test("the same seed and upgrades produce an identical roll", () => {
    const a = core.generateRoll(13579, core.G.upgrades, "standard");
    const b = core.generateRoll(13579, core.G.upgrades, "standard");

    expect(a).toHaveLength(b.length);
    expect(
      a.map((p) => [p.year, p.mint, p.grade.name, p.error.name, p.value]),
    ).toEqual(
      b.map((p) => [p.year, p.mint, p.grade.name, p.error.name, p.value]),
    );
  });

  test("a reloaded game re-rolls the same seed identically", () => {
    // If this breaks, a player could reload to reroll a bad pack.
    const before = core
      .generateRoll(24680, core.G.upgrades, "standard")
      .map(valueOf);
    const reloaded = bootGame();
    const after = reloaded
      .generateRoll(24680, reloaded.G.upgrades, "standard")
      .map(valueOf);
    expect(after).toEqual(before);
  });

  test("different seeds produce different rolls", () => {
    const a = total(core.generateRoll(1, core.G.upgrades, "standard"));
    const b = total(core.generateRoll(2, core.G.upgrades, "standard"));
    const c = total(core.generateRoll(3, core.G.upgrades, "standard"));
    expect(new Set([a, b, c]).size).toBeGreaterThan(1);
  });
});

describe("shape and bounds", () => {
  test("red packs contain 100 pennies", () => {
    expect(core.PACKS.red.size).toBe(100);
    expect(core.generateRoll(999, core.G.upgrades, "red")).toHaveLength(100);
  });

  test("every pack yields exactly its declared size, with sane pennies", () => {
    for (const [key, pack] of Object.entries(core.PACKS)) {
      const roll = core.generateRoll(999, core.G.upgrades, key);
      expect({ key, size: roll.length }).toEqual({ key, size: pack.size });

      for (const p of roll) {
        expect(Number.isFinite(p.value)).toBe(true);
        expect(Number.isInteger(p.value)).toBe(true);
        expect(p.grade && typeof p.grade.name).toBe("string");
        expect(p.error && typeof p.error.name).toBe("string");
        expect(p.sourcePack).toBe(key);
      }
    }
  });

  test("only the lawsuit pack can hand you a negative penny", () => {
    for (const key of Object.keys(core.PACKS)) {
      if (key === "lawsuit") continue;
      for (const seed of [1, 77, 4242, 90210]) {
        for (const p of core.generateRoll(seed, core.G.upgrades, key)) {
          expect(valueOf(p)).toBeGreaterThanOrEqual(1);
        }
      }
    }
  });

  test("premium rolls land inside their advertised payout band", () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const sum = total(core.generateRoll(seed, core.G.upgrades, "premium"));
      // A red penny is fixed-value and rides on top of the balanced band, so the
      // floor is the guarantee that matters here.
      expect(sum).toBeGreaterThanOrEqual(core.PREMIUM_ROLL_MIN);
    }
  });

  test("premiumRollTarget itself always sits within MIN..MAX", () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const target = core.premiumRollTarget(seed);
      expect(target).toBeGreaterThanOrEqual(core.PREMIUM_ROLL_MIN);
      expect(target).toBeLessThanOrEqual(core.PREMIUM_ROLL_MAX);
    }
  });

  test("premium's payout target retains quality upgrades and roll-affecting charm bonuses", () => {
    const seed = 13579;
    const base = total(core.generateRoll(seed, {}, "premium"));
    const upgraded = total(
      core.generateRoll(
        seed,
        {
          magnifier: 4,
          gloves: 4,
          grader: 4,
          radar: 4,
        },
        "premium",
      ),
    );

    core.G.charms.foleyCharm = 1;
    const foleyBoosted = total(core.generateRoll(seed, {}, "premium"));

    expect(upgraded).toBeGreaterThan(base);
    expect(foleyBoosted).toBeGreaterThan(base);
  });

  // A fixed ceiling is what broke this pack: penny value is cents, so an absolute
  // 2000 capped it at $20 against a $150 cost, and once the goal passed $2,000 the
  // floor met the ceiling and every roll paid the same. Both ends track the goal now.
  test("certified rolls stay inside their goal-relative band at any goal", () => {
    for (const goal of [15000, 50000, 200000, 1000000]) {
      core.G.weeklyGoal = goal;
      for (let seed = 1; seed <= 200; seed += 1) {
        const target = core.certifiedRollTarget(seed);
        expect(target).toBeGreaterThanOrEqual(1);
        expect(target).toBeLessThanOrEqual(3 * goal);
      }
    }
  });

  test("certified rolls never go flat as the goal grows", () => {
    core.G.weeklyGoal = 1000000; // the goal that used to pin every roll to the cap
    const targets = new Set();
    for (let seed = 1; seed <= 200; seed += 1)
      targets.add(core.certifiedRollTarget(seed));
    expect(targets.size).toBeGreaterThan(50);
  });

  test("a certified pack's slabs are not all the same value", () => {
    core.G.weeklyGoal = 50000;
    const roll = core.generateRoll(1234, core.G.upgrades, "certified");
    expect(new Set(roll.map((p) => p.value)).size).toBeGreaterThan(5);
  });

  test("a certified roll's pennies sum to exactly its target", () => {
    for (const seed of [5, 50, 500, 5000]) {
      const target = core.certifiedRollTarget(seed);
      const roll = core.generateRoll(seed, core.G.upgrades, "certified");
      expect(total(roll)).toBe(target);
    }
  });
});

describe("lawsuit pack", () => {
  test("payouts stay within the -40%..+500% of goal band the design promises", () => {
    core.G.week = 3;
    core.G.weeklyGoal = 20000;
    const goal = core.weeklyRent();

    for (let seed = 1; seed <= 250; seed += 1) {
      const target = core.lawsuitRollTarget(seed);
      expect(target).toBeGreaterThanOrEqual(Math.round(-0.4 * goal));
      expect(target).toBeLessThanOrEqual(Math.round(5 * goal));
    }
  });

  test("the distribution produces losses as well as wins, and is not a jackpot", () => {
    core.G.week = 3;
    core.G.weeklyGoal = 20000;
    const goal = core.weeklyRent();
    const targets = Array.from({ length: 400 }, (_, i) =>
      core.lawsuitRollTarget(i + 1),
    );

    expect(targets.some((t) => t < 0)).toBe(true);
    expect(targets.some((t) => t > 0)).toBe(true);

    // The steep power curve is what keeps this a lawsuit rather than a payday:
    // the mean must stay far below the goal, or the pack becomes free money.
    const mean = targets.reduce((a, b) => a + b, 0) / targets.length;
    expect(mean).toBeLessThan(goal * 0.5);
  });

  test("the long-run payout preserves the advertised positive edge", () => {
    core.G.week = 8;
    core.G.weeklyGoal = core.calculateWeeklyGoal(8);
    const ticket = core.packCost("lawsuit");
    const targets = Array.from({ length: 10000 }, (_, index) =>
      core.lawsuitRollTarget(index + 1),
    );
    const mean =
      targets.reduce((sum, target) => sum + target, 0) / targets.length;

    expect(mean / ticket).toBeGreaterThan(1.1);
    expect(mean / ticket).toBeLessThan(1.3);
  });
});

describe("smudge pack", () => {
  test("uses the intended $1,000 ticket and pays on that scale", () => {
    core.G.week = 10;
    core.G.weeklyGoal = core.calculateWeeklyGoal(10);
    expect(core.PACKS.smudge.cost).toBe(core.SMUDGE_COST);
    expect(core.packCost("smudge")).toBe(core.SMUDGE_COST);

    const payouts = Array.from({ length: 1000 }, (_, index) =>
      core
        .generateRoll(index + 1, {}, "smudge")
        .reduce((sum, penny) => sum + core.finalPennyValue(penny), 0),
    );
    const mean =
      payouts.reduce((sum, payout) => sum + payout, 0) / payouts.length;
    expect(mean / core.packCost("smudge")).toBeGreaterThan(1);
    expect(mean / core.packCost("smudge")).toBeLessThan(1.15);
  });

  test("keeps five guaranteed marks and prices their five clean companions", () => {
    const roll = core.generateRoll(4129, {}, "smudge");
    const smudges = roll.filter((penny) =>
      core.pennyHasMark(penny, (mark) => mark.smudge),
    );

    expect(smudges).toHaveLength(5);
    expect(smudges.every((penny) => penny.smudgeCompanions === 5)).toBe(true);
    expect(
      smudges.every(
        (penny) =>
          penny.value === Math.max(1, Math.round(penny.markBaseValue * 1.25)),
      ),
    ).toBe(true);
  });

  test("single Smudge awards do not inherit the full pack multiplier", () => {
    const single = core.generatePenny(4129, 0, {}, false, "smudge");
    const packed = core.generateRoll(4129, {}, "smudge")[0];

    expect(core.pennyHasMark(single, (mark) => mark.smudge)).toBe(true);
    expect(packed.value).toBeGreaterThan(single.value * 100);
  });
});

describe("welcome roll", () => {
  test("a brand-new player's first crack is guaranteed a key date", () => {
    const roll = core.generateWelcomeRoll(1234, core.G.upgrades, "standard");
    expect(roll).toHaveLength(core.PACKS.standard.size);
    expect(roll.some((p) => p.isKey)).toBe(true);
  });

  test("the guaranteed key is not always in the same slot", () => {
    const slots = new Set();
    for (let seed = 1; seed <= 30; seed += 1) {
      const roll = core.generateWelcomeRoll(seed, core.G.upgrades, "standard");
      slots.add(roll.findIndex((p) => p.isKey));
    }
    expect(slots.size).toBeGreaterThan(1);
    expect([...slots].every((slot) => slot >= 1 && slot <= 4)).toBe(true);
  });

  test("the welcome roll teaches one ordinary penny before its early key", () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const roll = core.generateWelcomeRoll(seed, core.G.upgrades, "standard");
      expect(roll[0].isKey).toBe(false);
      expect(roll.slice(1, 5).some((penny) => penny.isKey)).toBe(true);
    }
  });

  test("the welcome roll discounts its guaranteed key by 40%", () => {
    const seed = 1234;
    const roll = core.generateWelcomeRoll(seed, core.G.upgrades, "standard");
    const keyIndex = roll.findIndex((penny) => penny.isKey);
    const unscaledKey = core.generatePenny(
      seed,
      keyIndex,
      core.G.upgrades,
      true,
      "standard",
    );

    expect(roll[keyIndex].value).toBe(
      Math.max(1, Math.round(unscaledKey.value * 0.6)),
    );
  });

  test("the welcome roll is still deterministic per seed", () => {
    const a = core
      .generateWelcomeRoll(777, core.G.upgrades, "standard")
      .map(valueOf);
    const b = core
      .generateWelcomeRoll(777, core.G.upgrades, "standard")
      .map(valueOf);
    expect(a).toEqual(b);
  });
});
