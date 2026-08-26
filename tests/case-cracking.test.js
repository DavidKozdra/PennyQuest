/**
 * Balance and state regressions in the manual pack-cracking flow.
 *
 * @jest-environment jsdom
 */
"use strict";

const { bootGame } = require("./helpers/boot-game");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");

const SAVE_KEY = "raymond-quest-koz-v1";

function forceNextItemRoll(core, state = 1) {
  const rng = core.rngState();
  rng.streams.items = state;
  core.restoreRngState(rng);
}

function startReveal(core, pack = "standard") {
  core.G.stats.welcomeRollUsed = true;
  core.G.totalOpened = Math.max(1, core.G.totalOpened);
  core.G.packs[pack] = Math.max(1, core.G.packs[pack] || 0);
  core.G.energy = 100;
  core.crackRoll(pack);
  core.G.openRoll.phase = "reveal";
  core.G.openRoll.index = 0;
  core.G.current = core.G.openRoll.pennies[0];
  core.gsm.setState("open");
  return core.G.openRoll;
}

describe("cracked-roll progress is transactional", () => {
  test("Next advances persisted progress before the reveal delay", () => {
    jest.useFakeTimers();
    try {
      const core = bootGame();
      const roll = startReveal(core);

      window.dispatchEvent(
        new window.KeyboardEvent("keydown", { code: "Space" }),
      );

      expect(roll.collected).toHaveLength(1);
      expect(roll.index).toBe(1);
    } finally {
      jest.clearAllTimers();
      jest.useRealTimers();
    }
  });

  test("loading a stale transition resumes at the first unpaid penny", () => {
    const core = bootGame();
    const roll = startReveal(core);
    const paid = Object.assign({}, roll.pennies[0], {
      collectedValue: 37,
      value: 37,
    });
    roll.collected = [paid];
    roll.collectedCents = 1;
    roll.index = 0;
    core.saveNow();

    const reloaded = bootGame({
      localStorage: { [SAVE_KEY]: window.localStorage.getItem(SAVE_KEY) },
    });

    expect(reloaded.G.openRoll.index).toBe(1);
    expect(reloaded.G.current.id).toBe(reloaded.G.openRoll.pennies[1].id);
  });

  test("loading a roll derives its tally from the paid pennies", () => {
    const core = bootGame();
    const roll = startReveal(core);
    const paid = Object.assign({}, roll.pennies[0], {
      collectedValue: 37,
      value: 37,
    });
    roll.collected = [paid];
    roll.collectedCents = 999999;
    roll.index = 0;
    core.saveNow();

    const reloaded = bootGame({
      localStorage: { [SAVE_KEY]: window.localStorage.getItem(SAVE_KEY) },
    });

    expect(reloaded.G.openRoll.collectedCents).toBe(37);
  });

  test("Collect All never pays an already-collected roll entry again", () => {
    const core = bootGame();
    const roll = startReveal(core);
    const paid = Object.assign({}, roll.pennies[0], {
      value: core.finalPennyValue(roll.pennies[0]),
      collectedValue: core.finalPennyValue(roll.pennies[0]),
    });
    roll.collected = [paid];
    roll.collectedCents = paid.collectedValue;
    roll.index = 0;
    core.G.collection = [paid];
    const cashBefore = core.G.cash;
    const openedBefore = core.G.totalOpened;

    core.collectAllAndContinue(false);

    expect(core.G.totalOpened - openedBefore).toBe(roll.pennies.length - 1);
    expect(
      core.G.collection.filter((penny) => penny.id === paid.id),
    ).toHaveLength(1);
    expect(core.G.cash - cashBefore).toBe(
      roll.pennies
        .slice(1)
        .reduce((sum, penny) => sum + core.finalPennyValue(penny), 0),
    );
  });

  test("collect all end-day flow defers async milestone/achievement work with toasts off", () => {
    const source = readFileSync(
      resolve(__dirname, "../game/70-systems/collection-and-packs.js"),
      "utf8",
    );
    const fnBlockMatch = source.match(
      /function collectAllAndContinue[\s\S]*?(?=\nfunction finishRoll\()/,
    );
    expect(fnBlockMatch).not.toBeNull();
    const block = fnBlockMatch[0];
    const branchMatch =
      /\}\s*else if \(\s*forEndDay\s*\)\s*\{([\s\S]*?)\n\s*\}\s*else\s*\{/m.exec(
        block,
      );
    expect(branchMatch).not.toBeNull();
    const branch = branchMatch[1];
    expect(branch).toContain("setTimeout(() => {");
    expect(branch).toContain("refreshAlbumCompletion(false)");
    expect(branch).toContain("checkPennypediaMilestones(false)");
    expect(branch).toContain("checkAchievements(false)");
    expect(branch).not.toContain("refreshAlbumCompletion(true)");
    expect(branch).not.toContain("checkPennypediaMilestones(true)");
    expect(branch).not.toContain("checkAchievements(true)");
  });
});

describe("per-pack rewards do not leak across collection paths", () => {
  test("Collect All grants FREE COFFEE ON SIX at real six-penny boundaries", () => {
    const core = bootGame();
    const roll = startReveal(core);
    core.G.packMasteryUpgrades.freeCoffee = 1;
    core.G.packMasteryUpgrades.coffeeRaymond6 = 1;
    core.G.supplyUses.freeCoffees = 0;
    core.G.energy = 0;

    core.collectAllAndContinue(false);

    expect(roll.pennies.length).toBeGreaterThanOrEqual(18);
    expect(core.G.supplyUses.freeCoffees).toBe(3);
  });

  test("separate Auto Charm cycles do not combine into a fake six-penny pack", () => {
    const core = bootGame();
    core.G.charms.autoCharm = 1;
    core.G.packMasteryUpgrades.freeCoffee = 1;
    core.G.packMasteryUpgrades.coffeeRaymond6 = 1;
    core.G.supplyUses.freeCoffees = 0;
    core.G.energy = 0;
    core.G.autoCharmLastOpenedAt = 1_000;

    core.processAutoCharm(1_000 + core.AUTO_CHARM_INTERVAL_MS * 2);

    expect(core.G.supplyUses.freeCoffees).toBe(0);
  });
});

describe("marks cannot create duplicate-value exploits", () => {
  test("the same mark cannot be stacked twice on one penny", () => {
    const core = bootGame();
    const penny = core.generatePenny(91, 0, {}, false, "standard");
    penny.marks = [];
    const first = core.addPennyMark(penny, "Double Die Obverse");
    const valueAfterFirst = penny.value;

    expect(first).toBe(true);
    expect(core.addPennyMark(penny, "Double Die Obverse")).toBe(false);
    expect(
      core
        .pennyMarks(penny)
        .filter((mark) => mark.name === "Double Die Obverse"),
    ).toHaveLength(1);
    expect(penny.value).toBe(valueAfterFirst);
  });

  test("Princess offers only marks the current penny does not already carry", () => {
    const core = bootGame();
    core.grantDollar("princess", []);
    const roll = startReveal(core);
    const goodMarks = core.ERRORS.filter(
      (mark) => mark.name !== "None" && !mark.bad,
    );
    for (const mark of goodMarks.slice(0, -1))
      core.addPennyMark(core.G.current, mark);

    const options = core.princessDollarOptions(roll);

    expect(options).toEqual([goodMarks[goodMarks.length - 1].name]);
  });

  test("Princess rejects an invalid mark payload without throwing", () => {
    const core = bootGame();
    core.grantDollar("princess", []);
    startReveal(core);

    expect(() => core.usePrincessDollarMark("not-a-real-mark")).not.toThrow();
    expect(core.usePrincessDollarMark("not-a-real-mark")).toBe(false);
  });
});

describe("crack-time bonus effects preserve pack balance", () => {
  test("Magnet adds an ordinary penny instead of duplicating a lawsuit settlement", () => {
    const core = bootGame();
    core.G.week = 8;
    core.G.charms.magnetCharm = 1;
    core.G.packs.lawsuit = 1;
    core.G.energy = 100;
    core.G.stats.welcomeRollUsed = true;
    core.G.totalOpened = 1;
    forceNextItemRoll(core);

    core.crackRoll("lawsuit");

    expect(core.G.openRoll.pennies).toHaveLength(core.PACKS.lawsuit.size + 1);
    expect(core.G.openRoll.pennies[0].sourcePack).toBe("lawsuit");
    expect(core.G.openRoll.pennies[1].sourcePack).toBe("standard");
    expect(core.G.openRoll.pennies[1].fixedValue).not.toBe(true);
  });

  test("Rubber Stamp also marks a Magnet bonus penny", () => {
    const core = bootGame();
    core.G.charms.magnetCharm = 1;
    core.grantCharm("rubberStampCharm");
    core.activateCharm("rubberStampCharm");
    core.G.stats.welcomeRollUsed = true;
    core.G.totalOpened = 1;
    core.G.packs.standard = 1;
    core.G.energy = 100;
    forceNextItemRoll(core);

    core.crackRoll("standard");

    expect(core.G.openRoll.pennies).toHaveLength(core.PACKS.standard.size + 1);
    expect(
      core.G.openRoll.pennies.every((penny) => core.pennyMarkCount(penny) > 0),
    ).toBe(true);
  });

  test("Energy Charm retention rolls do not change which pack seed is opened", () => {
    const plain = bootGame();
    plain.G.stats.welcomeRollUsed = true;
    plain.G.totalOpened = 1;
    plain.G.packs.standard = 1;
    plain.G.energy = 100;
    const rng = plain.rngState();
    plain.crackRoll("standard");
    const plainSeed = plain.G.openRoll.seed;

    const charmed = bootGame();
    charmed.restoreRngState(rng);
    charmed.G.stats.welcomeRollUsed = true;
    charmed.G.totalOpened = 1;
    charmed.G.charms.energyCharm = 1;
    charmed.G.packs.standard = 1;
    charmed.G.energy = 100;
    charmed.crackRoll("standard");

    expect(charmed.G.openRoll.seed).toBe(plainSeed);
  });

  test("Rubber Stamp does not reroll the following pack", () => {
    const plain = bootGame();
    plain.G.stats.welcomeRollUsed = true;
    plain.G.totalOpened = 1;
    plain.G.packs.standard = 2;
    plain.G.energy = 100;
    const rng = plain.rngState();
    plain.crackRoll("standard");
    plain.G.openRoll = null;
    plain.G.current = null;
    plain.crackRoll("standard");
    const plainSecondSeed = plain.G.openRoll.seed;

    const stamped = bootGame();
    stamped.restoreRngState(rng);
    stamped.G.stats.welcomeRollUsed = true;
    stamped.G.totalOpened = 1;
    stamped.G.packs.standard = 2;
    stamped.G.energy = 100;
    stamped.grantCharm("rubberStampCharm");
    stamped.activateCharm("rubberStampCharm");
    stamped.crackRoll("standard");
    stamped.G.openRoll = null;
    stamped.G.current = null;
    stamped.crackRoll("standard");

    expect(stamped.G.openRoll.seed).toBe(plainSecondSeed);
  });
});

describe("roll summary actions reflect real affordability", () => {
  test("CRACK ANOTHER is disabled when the held pack costs too much energy", () => {
    const core = bootGame();
    const penny = core.generateRoll(11, {}, "standard")[0];
    core.G.packs.standard = 1;
    core.G.energy = 0;

    core.showRollSummary(core.computeBreakdown([penny]), "standard");

    expect(document.querySelector("#sum-again").disabled).toBe(true);
    expect(document.querySelector("#sum-endday").style.display).toBe(
      "inline-block",
    );
  });

  test("REST is not offered when a different owned pack is affordable", () => {
    const core = bootGame();
    const penny = core.generateRoll(12, {}, "certified")[0];
    core.G.packs.certified = 0;
    core.G.packs.lucky = 1;
    core.G.energy = core.packEnergyCost("lucky");

    core.showRollSummary(core.computeBreakdown([penny]), "certified");

    expect(document.querySelector("#sum-again").disabled).toBe(true);
    expect(document.querySelector("#sum-endday").style.display).toBe("none");
  });

  test("REST is not offered at full energy merely because no pack is held", () => {
    const core = bootGame();
    const penny = core.generateRoll(13, {}, "standard")[0];
    for (const key of Object.keys(core.G.packs)) core.G.packs[key] = 0;
    core.G.energy = core.ENERGY_MAX;

    core.showRollSummary(core.computeBreakdown([penny]), "standard");

    expect(document.querySelector("#sum-again").disabled).toBe(true);
    expect(document.querySelector("#sum-endday").style.display).toBe("none");
  });
});
