/**
 * Regression tests for defects found during the bug audit.
 *
 * @jest-environment jsdom
 */
"use strict";

const { bootGame } = require("./helpers/boot-game");

const SAVE_KEY = "raymond-quest-koz-v1";

function bootWithSave(data) {
  return bootGame({ localStorage: { [SAVE_KEY]: JSON.stringify(data) } });
}

describe("bug-hunt regressions", () => {
  test("key-date catalog is generated from realistic Lincoln cent specimens", () => {
    const core = bootGame();
    const expected = [
      "1909-S",
      "1909-S VDB",
      "1914-D",
      "1922 No D",
      "1931-S",
      "1917 DDO",
      "1936 DDO",
      "1943-D Bronze",
      "1944 Steel",
      "1955 DDO",
      "1969-S DDO",
      "1970-S Small Date",
      "1971 DDO",
      "1972 DDO",
      "1992 Close AM",
    ];

    expect(Object.keys(core.KEY_DATE_DEFS)).toEqual(
      expect.arrayContaining(expected),
    );
    expect(
      Object.values(core.KEY_DATE_DEFS).every(
        (specimen) =>
          specimen.label &&
          Number.isInteger(specimen.year) &&
          specimen.baseValue > 0 &&
          specimen.rarity > 0,
      ),
    ).toBe(true);
    expect(core.KEY_DATE_DEFS["1943-D Bronze"].ultra).toBe(true);
    expect(core.KEY_DATE_DEFS["1943-D Bronze"].tags).toEqual(["key", "ultra"]);
  });

  test("an in-progress roll survives a save and reload", () => {
    const core = bootGame();
    core.G.packs.standard = 1;
    core.G.energy = 60;
    core.crackRoll("standard");
    core.saveNow();

    const reloaded = bootGame({
      localStorage: { [SAVE_KEY]: window.localStorage.getItem(SAVE_KEY) },
    });

    expect(reloaded.G.openRoll).toEqual(
      expect.objectContaining({ pack: "standard", phase: "crack" }),
    );
    expect(reloaded.G.openRoll.pennies).toHaveLength(
      reloaded.PACKS.standard.size,
    );
  });

  test("Continue resumes a saved roll on the opening screen", () => {
    const core = bootGame();
    core.G.packs.standard = 1;
    core.G.energy = 60;
    core.crackRoll("standard");
    core.saveNow();

    const reloaded = bootGame({
      localStorage: { [SAVE_KEY]: window.localStorage.getItem(SAVE_KEY) },
    });
    document.querySelector("#menu-continue").click();
    document
      .querySelector(".menu-scene-curtain-left")
      .dispatchEvent(new Event("transitionend"));

    expect(reloaded.gsm.is("open")).toBe(true);
  });

  test("navigation silently collects an active roll before opening the requested tab", () => {
    const core = bootGame();
    core.G.packs.standard = 1;
    core.G.energy = 60;
    core.crackRoll("standard");
    const pennyCount = core.G.openRoll.pennies.length;
    const expectedCash =
      core.G.cash +
      core.G.openRoll.pennies.reduce(
        (total, penny) => total + core.finalPennyValue(penny),
        0,
      );
    const cashLabelBefore = document.querySelector(".chip-cash").textContent;

    document.querySelector('[data-tab="collection"]').click();

    expect(core.gsm.is("collection")).toBe(true);
    expect(core.G.openRoll).toBeNull();
    expect(core.G.cash).toBe(expectedCash);
    expect(core.G.collection).toHaveLength(pennyCount);
    expect(document.querySelector(".chip-cash").textContent).not.toBe(
      cashLabelBefore,
    );
    expect(document.querySelector("#sum-continue")).toBeNull();
  });

  test("named RNG streams resume at the saved positions", () => {
    const core = bootGame();
    for (const name of ["rolls", "market", "pipes", "items"])
      core.rngNext(name);
    core.saveNow();
    const saved = window.localStorage.getItem(SAVE_KEY);
    const expected = ["rolls", "market", "pipes", "items"].map((name) =>
      core.rngNext(name),
    );

    const reloaded = bootGame({ localStorage: { [SAVE_KEY]: saved } });
    const actual = ["rolls", "market", "pipes", "items"].map((name) =>
      reloaded.rngNext(name),
    );

    expect(actual).toEqual(expected);
  });

  test("prestige reset clears active printer parts and industry progress", () => {
    const core = bootGame();
    window.confirm = () => true;
    core.G.printerParts = [{ id: "part-1", type: "motor" }];
    core.G.printerRig[1] = "part-1";
    core.G.printerScrap = 7;
    core.G.industryUpgrades = { printerGuy: 2 };
    core.G.energyOverflow = 20;

    expect(core.resetRun()).toBe(true);

    expect(core.G.printerParts).toEqual([]);
    expect(core.G.printerRig.every((part) => part == null)).toBe(true);
    expect(core.G.printerScrap).toBe(0);
    expect(
      Object.values(core.G.industryUpgrades).every((level) => level === 0),
    ).toBe(true);
    expect(core.G.energyOverflow).toBe(0);
  });

  test("prestige reset clears industry upgrades and overflow independently", () => {
    const core = bootGame();
    window.confirm = () => true;
    core.G.industryUpgrades = { printerGuy: 2 };
    core.G.energyOverflow = 20;

    expect(core.resetRun()).toBe(true);

    expect(
      Object.values(core.G.industryUpgrades).every((level) => level === 0),
    ).toBe(true);
    expect(core.G.energyOverflow).toBe(0);
  });

  test("loss restart does not carry active printer parts into the new run", () => {
    const core = bootGame();
    core.G.lost = true;
    core.G.printerParts = [{ id: "part-1", type: "motor" }];
    core.G.printerRig[1] = "part-1";
    core.G.printerScrap = 9;

    core.startOverAfterLoss();

    expect(core.G.printerParts).toEqual([]);
    expect(core.G.printerRig.every((part) => part == null)).toBe(true);
    expect(core.G.printerScrap).toBe(0);
  });

  test("worker energy is normalized after saved industry upgrades are loaded", () => {
    const core = bootWithSave({
      v: 1,
      crewUnlocked: true,
      industryUpgrades: { bananas: 1, superEnergyMan: 1 },
      energyOverflow: 100,
      pennyWorkers: [{ id: 1, energy: 200, budget: 0 }],
    });

    expect(core.G.pennyWorkers[0].energy).toBe(200);
  });

  test("Red Dollar applies its positive-value multiplier once", () => {
    const core = bootGame();
    const penny = {
      value: 10,
      fixedValue: false,
      isCopper: true,
      isRed: false,
      marks: [],
      authenticator: core.AUTHS[3],
      sourcePack: "standard",
    };

    const base = core.finalPennyValue(penny);
    core.G.packMasteryUpgrades.redDollar = 1;

    expect(core.finalPennyValue(penny)).toBe(base * 10);
  });

  test("batch pack opening triggers the six-penny free-coffee reward", () => {
    const core = bootGame();
    core.G.packMasteryUpgrades.freeCoffee = 1;
    core.G.packMasteryUpgrades.coffeeRaymond6 = 1;
    core.G.packs.standard = 1;
    core.G.energy = 60;
    core.G.supplyUses.freeCoffees = 0;

    core.openPackBatch("standard", 1);

    expect(core.G.supplyUses.freeCoffees).toBeGreaterThan(0);
  });

  test("auto-charm catch-up cannot be farmed by repeating the same timestamp", () => {
    const core = bootGame();
    core.G.charms.autoCharm = 1;
    core.G.autoCharmLastOpenedAt = 1_000;
    const now = 1_000 + core.AUTO_CHARM_INTERVAL_MS * 20;

    expect(core.processAutoCharm(now)).toBe(true);
    const opened = core.G.totalOpened;

    expect(core.processAutoCharm(now)).toBe(false);
    expect(core.G.totalOpened).toBe(opened);
  });

  test("repeated keep input cannot collect the same revealed penny twice", () => {
    jest.useFakeTimers();
    try {
      const core = bootGame();
      core.G.packs.standard = 1;
      core.G.energy = 60;
      core.crackRoll("standard");
      core.G.openRoll.phase = "reveal";
      core.G.current = core.G.openRoll.pennies[0];

      window.dispatchEvent(
        new window.KeyboardEvent("keydown", { code: "Space" }),
      );
      window.dispatchEvent(
        new window.KeyboardEvent("keydown", { code: "Space" }),
      );

      expect(core.G.openRoll.collected).toHaveLength(1);
      expect(core.G.collection).toHaveLength(1);
    } finally {
      jest.clearAllTimers();
      jest.useRealTimers();
    }
  });

  test("bucket pennies retain their virtual source after saving", () => {
    const core = bootGame();
    const penny = core.generateRoll(1234, core.G.upgrades, "standard")[0];
    penny.sourcePack = "bucket";
    penny.collectedValue = penny.value;
    core.G.collection = [penny];
    core.saveNow();

    const reloaded = bootGame({
      localStorage: { [SAVE_KEY]: window.localStorage.getItem(SAVE_KEY) },
    });

    expect(reloaded.G.collection[0].sourcePack).toBe("bucket");
  });
});
