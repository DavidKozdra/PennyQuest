/**
 * The pack automation branch of the mastery tree, executed against the real game.
 *
 * @jest-environment jsdom
 */
"use strict";

const { bootGame } = require("./helpers/boot-game");

let core;
beforeEach(() => {
  core = bootGame();
});

/** Cost of `key` at each stack level, without permanently mutating state. */
function costCurve(key, levels = 5) {
  const out = [];
  for (let lv = 0; lv < levels; lv += 1) {
    core.G.packMasteryUpgrades[key] = lv;
    out.push(core.masteryUpgradeCost(key));
  }
  core.G.packMasteryUpgrades[key] = 0;
  return out;
}

describe("cost curves", () => {
  test("each new node doubles (or x5s) from its base, with the first stack at base", () => {
    expect(costCurve("electricBands")).toEqual([50, 100, 200, 400, 800]);
    expect(costCurve("studentBands")).toEqual([10, 50, 250, 1250, 6250]);
    expect(costCurve("preOpen")).toEqual([15, 30, 60, 120, 240]);
    expect(costCurve("anyPackOpen")).toEqual([150, 300, 600, 1200, 2400]);
    expect(costCurve("freeCoffee")).toEqual([5, 10, 20, 40, 80]);
    expect(costCurve("coffeePunchCard")).toEqual([25, 50, 100, 200, 400]);
  });

  test("a flat-cost node is untouched by the ratio curve", () => {
    expect(costCurve("uber")).toEqual([100, 100, 100, 100, 100]);
  });

  test("buying actually charges the escalating price", () => {
    core.G.packMasteryUpgrades.rubberBands = 1; // prerequisite
    core.G.packMasteryPoints = 50 + 100 + 200;

    core.buyPackMasteryUpgrade("electricBands");
    expect(core.packMasteryUpgradeLevel("electricBands")).toBe(1);
    expect(core.G.packMasteryPoints).toBe(300);

    core.buyPackMasteryUpgrade("electricBands");
    expect(core.G.packMasteryPoints).toBe(200);

    core.buyPackMasteryUpgrade("electricBands");
    expect(core.G.packMasteryPoints).toBe(0);

    // Fourth stack costs 400 and is unaffordable — must be a no-op.
    core.buyPackMasteryUpgrade("electricBands");
    expect(core.packMasteryUpgradeLevel("electricBands")).toBe(3);
    expect(core.G.packMasteryPoints).toBe(0);
  });

  test("FREE COFFEE keeps its first stack cheap, then doubles each purchase", () => {
    core.G.packMasteryUpgrades.kuntsButton = 1;
    core.G.packMasteryPoints = 5 + 10 + 20;

    core.buyPackMasteryUpgrade("freeCoffee");
    expect(core.packMasteryUpgradeLevel("freeCoffee")).toBe(1);
    expect(core.G.packMasteryPoints).toBe(30);

    core.buyPackMasteryUpgrade("freeCoffee");
    expect(core.packMasteryUpgradeLevel("freeCoffee")).toBe(2);
    expect(core.G.packMasteryPoints).toBe(20);

    core.buyPackMasteryUpgrade("freeCoffee");
    expect(core.packMasteryUpgradeLevel("freeCoffee")).toBe(3);
    expect(core.G.packMasteryPoints).toBe(0);
  });
});

describe("free coffee daily cap", () => {
  beforeEach(() => {
    core.G.packMasteryUpgrades.freeCoffee = 1;
    core.G.noEnergyCapToday = true;
    core.G.energy = 0;
  });

  test("all free-coffee sources share a base cap of three", () => {
    expect(core.freeCoffeeDailyLimit()).toBe(3);
    expect(core.grantFreeCoffee("test one")).toBe(true);
    expect(core.grantFreeCoffee("test two")).toBe(true);
    expect(core.grantFreeCoffee("test three")).toBe(true);
    expect(core.grantFreeCoffee("blocked")).toBe(false);
    expect(core.G.supplyUses.freeCoffees).toBe(3);
  });

  test("COFFEE PUNCH CARD adds one daily use per stack and caps at five stacks", () => {
    core.G.packMasteryUpgrades.coffeePunchCard = 2;
    expect(core.freeCoffeeDailyLimit()).toBe(5);
    for (let i = 0; i < 5; i += 1)
      expect(core.grantFreeCoffee(`upgrade ${i}`)).toBe(true);
    expect(core.grantFreeCoffee("blocked")).toBe(false);

    core.G.packMasteryUpgrades = core.normalizePackMasteryUpgrades({
      coffeePunchCard: 99,
    });
    expect(core.packMasteryUpgradeLevel("coffeePunchCard")).toBe(5);
    expect(core.freeCoffeeDailyLimit()).toBe(8);
  });
});

describe("Free Coffee supplies gateway", () => {
  test("Free Coffee is required before the Supplies tree opens", () => {
    expect(core.supplyUpgradeUnlocked("koontzCups")).toBe(false);
    core.G.packMasteryUpgrades.freeCoffee = 1;
    core.G.cash = 500000;
    expect(core.supplyUpgradeUnlocked("koontzCups")).toBe(true);

    core.gsm.setState("run");
    document.querySelector('[data-tree-category="supplies"]').click();
    expect(document.querySelector(".unlock-tree-root").textContent).toContain(
      "FREE COFFEE",
    );
    expect(
      document.querySelector('[data-supply-upgrade="koontzCups"]').disabled,
    ).toBe(false);
    document.querySelector('[data-tree-category="market"]').click();
    expect(
      document
        .querySelector('[data-mastery-upgrade="freeCoffee"]')
        .closest(".unlock-node").textContent,
    ).toContain("SUPPLY TREE");
  });
});

describe("weekly Mastery rewards", () => {
  test("each weekly summary grants the finished week times ten MP", () => {
    core.G.week = 3;
    core.G.cash = 1_000_000;
    core.G.crewUnlocked = true;
    core.G.packMasteryPoints = 0;
    core.endWeek();
    expect(core.G.packMasteryPoints).toBe(30);
    expect(core.G.lastWeeklySummary.weeklyMastery).toEqual({
      base: 30,
      awarded: 30,
    });
  });
});

describe("ELECTRIC RUBBER BANDS", () => {
  test("shaves 15% of pack energy per stack, floored at 1 and never zero", () => {
    const base = core.PACKS.standard.energy;
    expect(core.packEnergyCost("standard")).toBe(base);

    const seen = [];
    for (let lv = 1; lv <= 10; lv += 1) {
      core.G.packMasteryUpgrades.electricBands = lv;
      seen.push(core.packEnergyCost("standard"));
    }

    // Monotonically cheaper, never below 1.
    for (let i = 1; i < seen.length; i += 1)
      expect(seen[i]).toBeLessThanOrEqual(seen[i - 1]);
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(1);
    expect(seen[0]).toBe(Math.round(base * 0.85));
  });

  test("the discount reaches the affordability gate, not just the spend", () => {
    // 15 energy standard pack. With 3 stacks it costs 8, so 10 energy is enough.
    core.G.packs.standard = 1;
    core.G.energy = 10;
    core.G.packMasteryUpgrades.electricBands = 3;

    expect(core.packEnergyCost("standard")).toBeLessThanOrEqual(10);
    expect(core.openPackBatch("standard", 1)).toBe(1);
  });
});

describe("STUDENT BANDS", () => {
  test("no stacks means exactly one MP per pack opened", () => {
    core.G.packMasteryPoints = 0;
    for (let i = 0; i < 100; i += 1) core.recordPackOpen("standard", false);
    expect(core.G.packMasteryPoints).toBe(100);
  });

  test("stacks add bonus MP on top of the base point", () => {
    core.G.packMasteryUpgrades.studentBands = 5; // 5 independent 20% rolls
    core.G.packMasteryPoints = 0;
    for (let i = 0; i < 400; i += 1) core.recordPackOpen("standard", false);

    // Base 400, plus ~20% x 5 = ~1 bonus per open. Generous bounds: this is
    // random, but it must clearly beat the no-stack baseline and stay sane.
    expect(core.G.packMasteryPoints).toBeGreaterThan(400);
    expect(core.G.packMasteryPoints).toBeLessThan(400 + 400 * 5);
  });
});

describe("pack mastery breakthroughs", () => {
  test("a rank-up grants exactly one held copy of that pack", () => {
    core.G.packMastery.standard = core.PACK_MASTERY_THRESHOLDS[0] - 1;
    core.G.packs.standard = 0;

    expect(core.recordPackOpen("standard", true)).toBe(true);
    expect(core.G.packs.standard).toBe(1);
    expect(document.querySelector("#toasts").textContent).toContain(
      "one free COPPER GOLD pack set aside",
    );
    expect(core.recordPackOpen("standard", true)).toBe(false);
    expect(core.G.packs.standard).toBe(1);
  });

  test("batch and crew openings receive the same finite rank reward without extra toasts", () => {
    core.G.packMastery.standard = core.PACK_MASTERY_THRESHOLDS[0] - 1;
    core.G.packs.standard = 1;
    core.G.energy = core.packEnergyCost("standard");
    expect(core.openPackBatch("standard", 1)).toBe(1);
    expect(core.G.packs.standard).toBe(1);
    expect(document.querySelector("#toasts").textContent).toContain(
      "MASTERY BREAKTHROUGH: COPPER GOLD ×1 added",
    );

    core.G.crewUnlocked = true;
    core.G.week = 3;
    core.G.pennyWorkers = [
      {
        id: 1,
        name: "Test Monkey",
        enabled: true,
        packKey: "mold",
        budget: core.workerPackCost("mold"),
        energy: core.packEnergyCost("mold"),
        earned: 0,
        opened: 0,
        packsOpened: 0,
        xp: 0,
        specialization: "",
        preset: "safe",
      },
    ];
    core.G.packMastery.mold = core.PACK_MASTERY_THRESHOLDS[0] - 1;
    const report = core.processPennyCrew();
    expect(report.masteryGifts).toEqual({ mold: 1 });
    expect(core.G.packs.mold).toBe(1);
  });
});

describe("daily pre-opening", () => {
  test("PRE OPEN grants 2 packs per stack on top of UBER's one", () => {
    core.G.packMasteryUpgrades.uber = 1;
    core.G.packMasteryUpgrades.preOpen = 2; // 4 extra + 1 from uber = 5
    // Energy must not be the constraint under test. A big G.energy alone will not
    // do it — every open re-runs normalizeEnergy, which clamps back to the bedding
    // cap. noEnergyCapToday is the game's own "raw value stands" switch.
    core.G.noEnergyCapToday = true;
    core.G.energy = 10000;
    core.G.collection = [];

    core.processPackMasteryDaily();

    expect(core.G.collection).toHaveLength(5 * core.PACKS.standard.size);
  });

  test("free packs are never stranded unopened when energy runs out", () => {
    // The perk is "arrives pre-opened" — granting packs the day's energy cannot
    // crack would hand the player a free unopened stockpile they never bought.
    core.G.packMasteryUpgrades.preOpen = 5; // wants 10 packs
    core.G.energy = 30; // affords 2
    core.G.packs.standard = 0;

    core.processPackMasteryDaily();

    expect(core.G.packs.standard).toBe(0);
  });

  test("SUPPLIER grants 4 packs of one unlocked cash type per stack", () => {
    core.G.week = 10;
    core.G.packMasteryUpgrades.anyPackOpen = 1;
    core.G.noEnergyCapToday = true;
    core.G.energy = 100000;
    core.G.collection = [];
    core.G.packs = Object.fromEntries(
      Object.keys(core.PACKS).map((k) => [k, 0]),
    );

    core.processPackMasteryDaily();

    // Four packs of a single type were opened, and none were left behind.
    expect(core.G.collection.length).toBeGreaterThan(0);
    expect(Object.values(core.G.packs).every((n) => n === 0)).toBe(true);
  });

  test("no automation nodes means no free packs at all", () => {
    core.G.energy = 10000;
    core.G.collection = [];

    core.processPackMasteryDaily();

    expect(core.G.collection).toHaveLength(0);
  });
});

describe("AUTO CHARM", () => {
  test("opens pennies silently so background automation does not flood toasts", () => {
    core.G.charms.autoCharm = 1;
    const now = core.AUTO_CHARM_INTERVAL_MS * 2;
    core.G.autoCharmLastOpenedAt = now - core.AUTO_CHARM_INTERVAL_MS;

    expect(core.processAutoCharm(now)).toBe(true);

    expect(core.G.collection).toHaveLength(3);
    expect(document.querySelector("#toasts .toast")).toBeNull();
  });

  test("reports one exceptional catch-up batch without restoring penny or pipe spam", () => {
    core.G.charms.autoCharm = 1;
    core.G.hype = 10000;
    const now = core.AUTO_CHARM_INTERVAL_MS * 2;
    core.G.autoCharmLastOpenedAt = now - core.AUTO_CHARM_INTERVAL_MS;

    expect(core.processAutoCharm(now)).toBe(true);

    const toasts = [...document.querySelectorAll("#toasts .toast")];
    expect(toasts).toHaveLength(1);
    expect(toasts[0].textContent).toContain("AUTO CHARM opened 3 pennies");
    expect(toasts[0].textContent).toContain("for $");
    expect(toasts[0].textContent).not.toContain("Copper pipe");
  });
});

describe("BOX weekly duplication", () => {
  test("each owned pack gets one 5%-per-stack duplication roll", () => {
    core.G.packMasteryUpgrades.box = 2;
    core.G.packs = Object.fromEntries(
      Object.keys(core.PACKS).map((key) => [key, 0]),
    );
    core.G.packs.standard = 2;
    core.G.packs.lucky = 1;
    let rolls = 0;

    const duplicated = core.duplicateWeeklyBoxPacks(() => {
      rolls += 1;
      return 0;
    });

    expect(duplicated).toBe(3);
    expect(rolls).toBe(3);
    expect(core.G.packs.standard).toBe(4);
    expect(core.G.packs.lucky).toBe(2);
  });

  test("duplication runs only after the week summary is dismissed", () => {
    core.G.packMasteryUpgrades.box = 1;
    core.G.cash = core.weeklyRent();

    core.endWeek();
    expect(document.querySelector("#toasts").textContent).not.toContain(
      "BOX ×1",
    );

    document.querySelector("#week-continue").click();
    expect(document.querySelector("#toasts").textContent).toContain("BOX ×1");
  });

  test("does not expose the retired bulk-buy button", () => {
    core.G.packMasteryUpgrades.box = 4;
    core.gsm.setState("counter");

    expect(document.querySelector("#btn-buy-box")).toBeNull();
  });
});

describe("MONKEY LUCK worker pack discount", () => {
  test("preset value bonuses are part of the live worker payout upgrades", () => {
    const safe = {
      packKey: "standard",
      preset: "safe",
      specialization: "",
      xp: 0,
    };
    const profit = { ...safe, preset: "profit" };

    expect(core.effectiveWorkerUpgrades(safe).workerValue).toBe(0);
    expect(core.effectiveWorkerUpgrades(profit).workerValue).toBeCloseTo(0.05);
    expect(
      core.effectiveWorkerUpgrades({ ...safe, preset: "keyHunt" }).workerValue,
    ).toBeCloseTo(0.12);

    // Keep the estimate aligned with the collector: the preset multiplier is
    // supplied by effectiveWorkerUpgrades, not layered on a second time.
    const profile = core.PACKS.standard;
    const reference = core.packEconomyReport("standard", {
      week: core.G.week,
      goal: core.weeklyRent(),
    }).cost;
    const expected = Math.round(reference * profile.expectedReturnRatio * 1.05);
    expect(core.projectedWorkerEconomy(profit).expectedPayout).toBe(expected);
  });

  test("improves the worker projection instead of shrinking its expected payout", () => {
    const worker = {
      packKey: "standard",
      preset: "safe",
      specialization: "",
      xp: 0,
    };
    const baseline = core.projectedWorkerEconomy(worker);

    core.G.industryUpgrades.monkeyLuck = 1;
    const boosted = core.projectedWorkerEconomy(worker);

    expect(boosted.dailyCost).toBeLessThan(baseline.dailyCost);
    expect(boosted.expectedPayout).toBeGreaterThan(baseline.expectedPayout);
    expect(boosted.netPerPack).toBeGreaterThan(baseline.netPerPack);
  });

  test("reduces each monkey's assigned pack cost by 15% per stack", () => {
    const wholesale = Math.round(core.packCost("standard") * 0.75);
    expect(core.workerPackCost("standard")).toBe(wholesale);
    core.G.industryUpgrades.monkeyLuck = 1;
    expect(core.workerPackCost("standard")).toBe(
      Math.round(core.packCost("standard") * 0.75 * 0.85),
    );
    core.G.industryUpgrades.monkeyLuck = 2;
    expect(core.workerPackCost("standard")).toBe(
      Math.round(core.packCost("standard") * 0.75 * 0.7),
    );
    core.G.industryUpgrades.monkeyLuck = 7;
    expect(core.workerPackCost("standard")).toBe(
      Math.round(core.packCost("standard") * 0.75 * 0.1),
    );
  });

  test("worker processing and its budget use the discounted cost", () => {
    core.G.crewUnlocked = true;
    core.G.industryUpgrades.monkeyLuck = 1;
    const cost = core.workerPackCost("standard");
    core.G.pennyWorkers = [
      {
        id: 1,
        name: "Test Monkey",
        enabled: true,
        packKey: "standard",
        budget: cost,
        energy: 15,
        earned: 0,
        opened: 0,
        packsOpened: 0,
        xp: 0,
        specialization: "",
      },
    ];

    const report = core.processPennyCrew();

    expect(report.packs).toBe(1);
    expect(core.G.pennyWorkers[0].budget).toBe(0);
    expect(core.G.pennyWorkers[0].energy).toBe(0);
  });
});

describe("crew pack-opening carry-over", () => {
  function readyWorker(packKey = "standard") {
    const cost = core.workerPackCost(packKey);
    core.G.crewUnlocked = true;
    core.G.week = Math.max(3, core.G.week);
    core.G.pennyWorkers = [
      {
        id: 1,
        name: "Test Monkey",
        enabled: true,
        packKey,
        budget: cost,
        energy: core.packEnergyCost(packKey),
        earned: 0,
        opened: 0,
        packsOpened: 0,
        xp: 0,
        specialization: "",
        preset: "safe",
      },
    ];
  }

  test("crew opens advance the assigned pack's mastery and weekly pack totals", () => {
    readyWorker("mold");
    const masteryBefore = core.G.packMastery.mold || 0;
    const rollsBefore = core.G.weekStats.rolls;

    const report = core.processPennyCrew();

    expect(report.packs).toBe(1);
    expect(core.G.packMastery.mold).toBe(masteryBefore + 1);
    expect(core.G.weekStats.rolls).toBe(rollsBefore + 1);
    expect(core.G.weekStats.opened).toBe(core.PACKS.mold.size);
    expect(core.G.stats.packTypesOpenedThisRun.mold).toBe(true);
  });

  test("global error-rate perks apply to pennies from crew-opened packs", () => {
    readyWorker("standard");
    // ERROR DESK is a player-wide pack perk. Enough stacks make the error roll
    // deterministic, so this regression test does not depend on seeded luck.
    core.G.runPerks.error_desk = 30;

    const report = core.processPennyCrew();

    expect(report.opened).toBe(core.PACKS.standard.size);
    expect(core.G.weekStats.errors).toBe(core.PACKS.standard.size);
    expect(
      core.G.collection.every((penny) => core.pennyMarkCount(penny) > 0),
    ).toBe(true);
  });
});
