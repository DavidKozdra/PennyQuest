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
  G.pennypedia = { entries: { "1909-S VDB": { firstFoundAt: 1 } }, catalog: {} };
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

    // Week 1 is inside the grace period: activeRunTerms() returns nothing until
    // TERMS_START_WEEK, so the restart goal is the plain opening goal even though
    // three terms have already been drawn.
    expect(core.G.runTerms).toHaveLength(3);
    expect(core.G.weeklyGoal).toBe(core.FIRST_WEEK_GOAL);
  });

  test("drawn terms stay dormant until TERMS_START_WEEK, then bite", () => {
    // The grace period is the actual rule, and it is easy to break by moving the
    // week reset or the goal recompute. Pin both halves of it.
    core.G.lost = true;
    core.startOverAfterLoss();

    const goalMult = core.G.runTerms
      .map((key) => core.RUN_TERM_DEFS[key].goal)
      .filter((v) => typeof v === "number")
      .reduce((product, v) => product * v, 1);

    // Before the start week: dormant, whatever was drawn.
    core.G.week = core.TERMS_START_WEEK - 1;
    expect(core.runTermTotal("goal", 1)).toBe(1);

    // From the start week: the drawn multipliers apply.
    core.G.week = core.TERMS_START_WEEK;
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
