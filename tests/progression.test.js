/**
 * Run reset vs. full restart, executed against the real game.js.
 *
 * The whole meta-game hinges on one distinction: a voluntary prestige reset
 * KEEPS permanent progress (red pennies, albums, Pennypedia, pack mastery),
 * while starting over after a loss WIPES it. The old contract tests only grepped
 * for the normalize*() call names, which cannot tell those two apart. These run
 * the real functions and check the state that actually survives.
 *
 * @jest-environment jsdom
 */
"use strict";

const { bootGame } = require("./helpers/boot-game");

let core;
beforeEach(() => {
  core = bootGame();
  window.confirm = () => true; // resetRun() gates on a confirm dialog
});

/** Give the save some permanent progress and some run-local progress. */
function seedProgress(G) {
  G.redPennies = 40;
  G.lifetimeEarned = 25000 * 49; // sqrt(49) => 7 red on reset
  // Pennypedia is { entries, catalog } — discoveries live under .entries.
  G.pennypedia = {
    entries: { "1909-S VDB": { firstFoundAt: 1 } },
    catalog: {},
  };
  G.packMastery = { standard: 120 };
  G.packMasteryPoints = 5;
  // run-local
  G.cash = 999999;
  G.debt = 0;
  G.week = 12;
  G.crewUnlocked = true;
  G.pipes = 30;
  G.collection = [{ id: "p1", value: 500, year: 1943 }];
}

describe("prestige reset (resetRun)", () => {
  test("keeps permanent progress and pays out red pennies", () => {
    seedProgress(core.G);
    const before = { red: core.G.redPennies, payout: core.redPenniesOnReset() };
    expect(before.payout).toBe(7);

    core.resetRun();

    expect(core.G.redPennies).toBe(before.red + before.payout);
    // Permanent collections survive.
    expect(Object.keys(core.G.pennypedia.entries)).toContain("1909-S VDB");
    expect(core.G.packMastery.standard).toBe(120);
  });

  test("wipes the current run", () => {
    seedProgress(core.G);
    core.resetRun();

    expect(core.G.cash).toBeLessThan(999999);
    expect(core.G.collection).toHaveLength(0);
    expect(core.G.crewUnlocked).toBe(false);
    expect(core.G.pennyWorkers).toHaveLength(0);
    expect(core.G.pipes).toBe(0);
    expect(core.G.debt).toBe(0);
    expect(core.G.debtWeeks).toBe(0);
    expect(core.G.lost).toBe(false);
  });

  test("clears item progress while retaining purchased Tree upgrades", () => {
    core.G.charms.foleyCharm = 2;
    const dollar = core.grantDollar("plainSimple", []);
    core.G.dollarTree.makeItRain = 1;
    core.G.copperBucket.upgrades.biggerBucket = 2;
    core.G.supplyUpgrades.koontzCups = 1;
    core.G.industryUpgrades.printerGuy = 2;
    core.G.gumballRolls = 4;
    core.G.gumballHistory = [{ outcome: "dollar" }];
    core.G.gumballLastResult = { outcome: "dollar" };
    core.G.gumballPity = true;

    core.resetRun();

    expect(Object.values(core.G.charms).every((count) => count === 0)).toBe(
      true,
    );
    expect(core.G.dollars).toEqual([]);
    expect(core.G.wallet).toEqual(Array(core.WALLET_SIZE).fill(null));
    expect(core.G.wallet).not.toContain(dollar.id);
    expect(core.G.dollarTree.makeItRain).toBe(1);
    expect(core.G.copperBucket.upgrades.biggerBucket).toBe(2);
    expect(core.G.supplyUpgrades.koontzCups).toBe(1);
    expect(core.G.industryUpgrades.printerGuy).toBe(2);
    expect(core.G.gumballRolls).toBe(0);
    expect(core.G.gumballHistory).toEqual([]);
    expect(core.G.gumballLastResult).toBeNull();
    expect(core.G.gumballPity).toBe(false);
  });

  test("is refused while the player still owes Raymond", () => {
    seedProgress(core.G);
    core.G.debt = 5000;
    core.G.cash = 999999;

    core.resetRun();

    // Nothing happened: still in debt, still holding the run's cash.
    expect(core.G.debt).toBe(5000);
    expect(core.G.cash).toBe(999999);
  });

  test("is refused if the player cancels the confirm", () => {
    seedProgress(core.G);
    window.confirm = () => false;

    core.resetRun();

    expect(core.G.cash).toBe(999999);
    expect(core.G.collection).toHaveLength(1);
  });

  test("the week you prestiged on does not inflate the new run's week-1 goal", () => {
    // Same ordering bug as startOverAfterLoss(), and worse here: a prestige reset
    // is always taken late in a run, so *every* reset used to hand the player a
    // fresh run whose week-1 goal still carried the terms they just walked away
    // from (5000 -> 6250).
    const goals = [2, 3, 10, 20].map((week) => {
      const fresh = bootGame();
      window.confirm = () => true;
      fresh.G.week = week;
      fresh.G.debt = 0;
      fresh.G.lifetimeEarned = 25000 * 49;
      fresh.resetRun();
      return fresh.G.weeklyGoal;
    });

    expect(new Set(goals)).toEqual(new Set([core.FIRST_WEEK_GOAL]));
  });
});

describe("full restart (startOverAfterLoss)", () => {
  test("wipes permanent progress that a prestige reset would have kept", () => {
    seedProgress(core.G);

    core.startOverAfterLoss();

    expect(core.G.pennypedia.entries).toEqual({});
    // normalizePackMastery({}) yields every pack key at 0 rather than an empty
    // object, so the reset shows up as a zeroed count, not a missing key.
    expect(core.G.packMastery.standard).toBe(0);
    expect(core.G.packMasteryPoints).toBe(0);
    expect(core.G.collection).toHaveLength(0);
    expect(core.G.crewUnlocked).toBe(false);
  });

  test("resets the run to a playable week-1 state", () => {
    seedProgress(core.G);
    core.G.lost = true;

    core.startOverAfterLoss();

    expect(core.G.week).toBe(1);
    expect(core.G.day).toBe(1);
    expect(core.G.lost).toBe(false);
    expect(core.G.debt).toBe(0);
    expect(core.G.packs.standard).toBeGreaterThan(0); // you can actually play
    expect(core.G.packs.smudge).toBe(0);

    // Week 1 is inside the grace period: activeRunTerms() returns nothing until
    // TERMS_START_WEEK, so the restart goal is the plain opening goal even though
    // three terms have already been drawn.
    expect(core.G.runTerms).toHaveLength(3);
    expect(core.G.weeklyGoal).toBe(core.FIRST_WEEK_GOAL);
  });

  test("the week you lost on does not inflate the next run's week-1 goal", () => {
    // Regression. calculateWeeklyGoal() takes the week as an argument, but its
    // run-term multiplier reads the live G.week via activeRunTerms(). The goal
    // used to be computed before `G.week = 1`, so a player who lost on week 3+
    // (i.e. past TERMS_START_WEEK) started their next run with the *previous*
    // run's terms still active — a silent 25% harder opening goal than someone
    // who lost on week 2.
    const goals = [1, 2, 3, 8, 30].map((lostOn) => {
      const fresh = bootGame();
      window.confirm = () => true;
      fresh.G.week = lostOn;
      fresh.G.lost = true;
      fresh.startOverAfterLoss();
      return fresh.G.weeklyGoal;
    });

    expect(new Set(goals)).toEqual(new Set([core.FIRST_WEEK_GOAL]));
  });

  test("drawn tradeoffs only activate on Hard or higher", () => {
    core.G.lost = true;
    core.startOverAfterLoss();

    const goalMult = core.G.runTerms
      .map((key) => core.RUN_TERM_DEFS[key].goal)
      .filter((v) => typeof v === "number")
      .reduce((product, v) => product * v, 1);

    core.G.week = 10;
    for (const difficulty of ["easy", "meh"]) {
      core.G.difficulty = difficulty;
      expect(core.difficultyRequiresTradeoffs()).toBe(false);
      expect(core.runTermTotal("goal", 1)).toBe(1);
    }

    core.G.difficulty = "hard";
    expect(core.difficultyRequiresTradeoffs()).toBe(true);
    core.G.week = core.DIFFICULTY_DEFS.hard.termsStartWeek - 1;
    expect(core.runTermTotal("goal", 1)).toBe(1);

    core.G.week = core.DIFFICULTY_DEFS.hard.termsStartWeek;
    expect(core.runTermTotal("goal", 1)).toBeCloseTo(goalMult, 10);

    core.G.difficulty = "redchip";
    core.G.week = 1;
    expect(core.difficultyRequiresTradeoffs()).toBe(true);
    expect(core.runTermTotal("goal", 1)).toBeCloseTo(goalMult, 10);
  });

  test("replays the intro by clearing the tutorial flag", () => {
    core.G.settings.tutorialSeen = true;
    core.startOverAfterLoss();
    expect(core.G.settings.tutorialSeen).toBe(false);
  });

  test("the two resets differ precisely on permanent progress", () => {
    // The invariant the string-matching tests could never actually assert.
    const prestige = bootGame();
    window.confirm = () => true;
    seedProgress(prestige.G);
    prestige.resetRun();

    const restart = bootGame();
    seedProgress(restart.G);
    restart.startOverAfterLoss();

    expect(Object.keys(prestige.G.pennypedia.entries)).toContain("1909-S VDB");
    expect(Object.keys(restart.G.pennypedia.entries)).toHaveLength(0);

    expect(prestige.G.packMastery.standard).toBe(120);
    expect(restart.G.packMastery.standard).toBe(0);

    expect(prestige.G.redPennies).toBeGreaterThan(0);
    expect(restart.G.redPennies).toBe(0);
  });
});

describe("RUBBER BANDS (pack save chance)", () => {
  test("packs are never consumed at 13 stacks", () => {
    // 13 x 8% = 104%, so the band always holds. This is the intended top end of
    // an uncapped node: you keep opening, you stop paying.
    core.G.packMasteryUpgrades.rubberBands = 13;
    core.G.packs.standard = 5;
    core.G.energy = 100000;

    expect(core.openPackBatch("standard", 5)).toBe(5);
    expect(core.G.packs.standard).toBe(5);
  });

  test("every pack is consumed with no stacks", () => {
    core.G.packs.standard = 5;
    core.G.energy = 100000;

    expect(core.openPackBatch("standard", 5)).toBe(5);
    expect(core.G.packs.standard).toBe(0);
  });

  test("the save chance is 8% per stack", () => {
    expect(core.packSaveChance()).toBe(0);
    core.G.packMasteryUpgrades.rubberBands = 1;
    expect(core.packSaveChance()).toBeCloseTo(0.08);
    core.G.packMasteryUpgrades.rubberBands = 5;
    expect(core.packSaveChance()).toBeCloseTo(0.4);
  });
});

describe("escalating mastery upgrade cost", () => {
  test("RUBBER BANDS costs 5 MP more every 5 stacks", () => {
    expect(core.masteryUpgradeCost("rubberBands")).toBe(3);
    core.G.packMasteryUpgrades.rubberBands = 4;
    expect(core.masteryUpgradeCost("rubberBands")).toBe(3);
    core.G.packMasteryUpgrades.rubberBands = 5;
    expect(core.masteryUpgradeCost("rubberBands")).toBe(8);
    core.G.packMasteryUpgrades.rubberBands = 10;
    expect(core.masteryUpgradeCost("rubberBands")).toBe(13);
  });

  test("nodes without costStep keep their flat price", () => {
    expect(core.masteryUpgradeCost("box")).toBe(10);
    core.G.packMasteryUpgrades.box = 3;
    expect(core.masteryUpgradeCost("box")).toBe(10);
  });

  test("buying a stack spends the escalated price, not the base", () => {
    core.G.packMasteryUpgrades.rubberBands = 5;
    core.G.packMasteryPoints = 7; // one short of the level-5 price of 8
    core.buyPackMasteryUpgrade("rubberBands");
    expect(core.G.packMasteryUpgrades.rubberBands).toBe(5);
    expect(core.G.packMasteryPoints).toBe(7);

    core.G.packMasteryPoints = 8;
    core.buyPackMasteryUpgrade("rubberBands");
    expect(core.G.packMasteryUpgrades.rubberBands).toBe(6);
    expect(core.G.packMasteryPoints).toBe(0);
  });
});
