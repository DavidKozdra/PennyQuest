/**
 * Charms, Dollars, the wallet, Gumball Machine and Dollar Tree.
 *
 * @jest-environment jsdom
 */
"use strict";

const { bootGame } = require("./helpers/boot-game");

let core;
beforeEach(() => {
  core = bootGame();
  window.confirm = () => true;
});

describe("Gumball Machine", () => {
  test("uses Common, Rare, and GOD LEVEL Dollar pools on Dollar outcomes", () => {
    expect(core.DOLLAR_GUMBALL_RARITY_ODDS).toEqual({
      COMMON: 0.65,
      RARE: 0.3,
      "GOD LEVEL": 0.05,
    });
    expect(core.dollarGumballRarityForRoll(0.649)).toBe("COMMON");
    expect(core.dollarGumballRarityForRoll(0.65)).toBe("RARE");
    expect(core.dollarGumballRarityForRoll(0.95)).toBe("GOD LEVEL");
    expect(core.dollarRarity(core.nextDollarType(() => 0.99))).toBe(
      "GOD LEVEL",
    );
  });

  test("uses the requested 48/20/22/10 base table and charges 5 MP", () => {
    expect(core.gumballOdds()).toEqual({
      item: 0.48,
      bundle: 0.2,
      dollar: 0.22,
      nothing: 0.1,
    });
    expect(core.gumballOutcomeForRoll(0.47)).toBe("item");
    expect(core.gumballOutcomeForRoll(0.5)).toBe("bundle");
    expect(core.gumballOutcomeForRoll(0.7)).toBe("dollar");
    expect(core.gumballOutcomeForRoll(0.9)).toBe("nothing");

    core.G.packMasteryPoints = 5;
    expect(core.rollGumball(0.75).outcome).toBe("dollar");
    expect(core.G.packMasteryPoints).toBe(0);
    expect(core.G.dollars).toHaveLength(1);
    expect(core.walletDollarCount()).toBe(1);
  });

  test("Make It Rain shifts five points per stack from items to Dollars", () => {
    core.G.dollarTree.makeItRain = 5;
    const odds = core.gumballOdds();
    expect(odds.item).toBeCloseTo(0.23, 8);
    expect(odds.bundle).toBeCloseTo(0.2, 8);
    expect(odds.dollar).toBeCloseTo(0.47, 8);
    expect(odds.nothing).toBeCloseTo(0.1, 8);
  });

  test("an empty pull refunds MP and protects the following pull from another dud", () => {
    core.G.packMasteryPoints = 5;
    const miss = core.rollGumball(0.95);
    expect(miss.outcome).toBe("nothing");
    expect(core.G.packMasteryPoints).toBe(core.GUMBALL_MISS_REFUND_MP);
    expect(core.G.gumballPity).toBe(true);

    core.G.packMasteryPoints = 5;
    const protectedPull = core.rollGumball(0.95);
    expect(protectedPull.outcome).not.toBe("nothing");
    expect(core.G.gumballPity).toBe(false);
  });

  test("renders as a Shop side tab with the four advertised outcomes", () => {
    core.gsm.setState("shop");
    document.querySelector('[data-shop-tab="gumball"]').click();
    expect(document.querySelector("#shop-gumball-roll")).not.toBeNull();
    const odds = document.querySelector(".gumball-odds").textContent;
    expect(odds).toContain("CHARM ITEM");
    expect(odds).toContain("FREE PACK BUNDLE");
    expect(odds).toContain("DOLLAR");
    expect(odds).toContain("NOTHING");
  });

  test("plays the machine sprite before resolving a shop roll", () => {
    core.G.packMasteryPoints = 5;
    core.gsm.setState("shop");
    document.querySelector('[data-shop-tab="gumball"]').click();

    const button = document.querySelector("#shop-gumball-roll");
    const machine = document.querySelector("#gumball-machine-visual");
    button.click();

    expect(button.disabled).toBe(true);
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(machine.classList.contains("gumball-machine-visual--spin")).toBe(
      true,
    );
    expect(core.G.gumballRolls).toBe(0);

    machine.dispatchEvent(new Event("animationend"));

    expect(core.G.gumballRolls).toBe(1);
    expect(core.G.packMasteryPoints).toBeLessThan(5);
    expect(document.querySelector(".gumball-result")).not.toBeNull();
  });

  test("uses distinct existing visuals for Dollar and pack-bundle drops", () => {
    core.gsm.setState("shop");
    document.querySelector('[data-shop-tab="gumball"]').click();
    core.G.packMasteryPoints = 10;

    core.rollGumball(0.75);
    expect(
      document.querySelector(".gumball-result.dollar .gumball-dollar-visual"),
    ).not.toBeNull();

    core.rollGumball(0.55);
    expect(
      document.querySelector(".gumball-result.bundle .spr-pack"),
    ).not.toBeNull();
    expect(
      document.querySelector(
        ".gumball-ledger-row.dollar .gumball-dollar-visual",
      ),
    ).not.toBeNull();
  });

  test("explains the actual Charm effect in the latest gumball result", () => {
    core.gsm.setState("shop");
    document.querySelector('[data-shop-tab="gumball"]').click();
    core.G.packMasteryPoints = 5;
    const result = core.rollGumball(0);
    expect(result.itemKind).toBe("charm");
    expect(core.CHARM_DEFS[result.itemType]).toBeDefined();
    expect(
      document.querySelector(".gumball-result small").textContent,
    ).toContain(core.CHARM_DEFS[result.itemType].desc);
    expect(
      document.querySelector(".gumball-result-visual .spr"),
    ).not.toBeNull();
  });
});

describe("wallet and Charms", () => {
  test("the charm catalog includes the new passive charms", () => {
    expect(Object.keys(core.CHARM_DEFS)).toEqual(
      expect.arrayContaining([
        "energyCharm",
        "smudgeCharm",
        "errorCharm",
        "bananaCharm",
        "snowCharm",
        "foleyCharm",
        "packPrincessCharm",
        "autoCharm",
        "blazeCharm",
        "redChippedCharm",
        "masteryCharm",
      ]),
    );
    for (const key of ["errorCharm", "bananaCharm", "snowCharm", "foleyCharm"])
      core.grantCharm(key);
    core.gsm.setState("items");
    document.querySelector('[data-items-tab="charms"]').click();
    const text = document.querySelector(".charms-panel").textContent;
    expect(text).toContain("ERROR CHARM");
    expect(text).toContain("BANANA CHARM");
    expect(text).toContain("SNOW CHARM");
    expect(text).toContain("FOLEY CHARM");
  });

  test("duplicate charm bonuses use logarithmic stacking", () => {
    core.G.charms.packPrincessCharm = 1;
    const one = core.charmLogBonus("packPrincessCharm");
    core.G.charms.packPrincessCharm = 3;
    expect(core.charmLogBonus("packPrincessCharm")).toBeCloseTo(2, 8);
    expect(core.charmLogBonus("packPrincessCharm")).toBeGreaterThan(one);
  });

  test("consumable charms create a deliberate rescue or pack-setup decision", () => {
    core.grantCharm("rubberStampCharm");
    expect(core.activateCharm("rubberStampCharm")).toBe(true);
    expect(core.pendingCharmEffect()).toBe("rubberStampCharm");
    core.crackRoll("standard");
    expect(core.pendingCharmEffect()).toBe("");
    expect(
      core.G.openRoll.pennies.every((penny) => core.pennyMarkCount(penny) > 0),
    ).toBe(true);

    core.grantCharm("panicButtonCharm");
    core.G.debt = 1000;
    expect(core.activateCharm("panicButtonCharm")).toBe(true);
    expect(core.G.debt).toBe(750);

    core.grantCharm("internCharm");
    core.G.energy = 1;
    expect(core.activateCharm("internCharm")).toBe(true);
    expect(core.G.energy).toBe(core.ENERGY_MAX);
  });

  test("Mastery Charm and equipped Mastery Dollars can add one bonus MP", () => {
    expect(core.masteryItemBonus(() => 0)).toBe(0);

    core.grantCharm("masteryCharm");
    expect(core.masteryItemBonus(() => 0.09)).toBe(1);
    expect(core.masteryItemBonus(() => 0.1)).toBe(0);

    core.grantDollar("masteryDollar", []);
    expect(core.masteryItemBonus(() => 0.18)).toBe(1);
    expect(core.masteryItemBonus(() => 0.19)).toBe(0);

    core.G.packMasteryPoints = 0;
    expect(core.gainMasteryPoints(3, () => 0)).toBe(4);
    expect(core.G.packMasteryPoints).toBe(4);
  });

  test("auto-places only six Dollars and supports remove/place editing", () => {
    const dollars = Array.from({ length: 7 }, () =>
      core.grantDollar("plainSimple", []),
    );
    expect(core.walletDollarCount()).toBe(6);
    expect(core.G.wallet).toHaveLength(6);
    expect(core.G.wallet).not.toContain(dollars[6].id);

    expect(core.removeDollarFromWallet(0)).toBe(true);
    expect(core.placeDollarInWallet(dollars[6].id, 0)).toBe(true);
    expect(core.G.wallet[0]).toBe(dollars[6].id);
    expect(new Set(core.G.wallet).size).toBe(6);
  });

  test("Princess is GOD LEVEL and GOD LEVEL Dollars can be active together", () => {
    const princess = core.grantDollar("princess", []);
    const allWork = core.grantDollar("allWork", []);
    expect(core.dollarRarity(princess.type)).toBe("GOD LEVEL");
    expect(core.G.wallet).toContain(princess.id);
    expect(core.G.wallet).toContain(allWork.id);
    expect(core.placeDollarInWallet(allWork.id, 1)).toBe(true);
    expect(core.G.wallet).toContain(princess.id);
  });

  test("Energy Charm carries 75% of above-cap energy into tomorrow", () => {
    core.grantCharm("energyCharm");
    core.G.energy = 100;
    expect(core.energyCharmCarryover()).toBe(30);
    core.endDay();
    expect(core.G.day).toBe(2);
    expect(core.G.energy).toBe(90);
  });

  test("Smudge Charm makes Smudge Marks possible in week one", () => {
    core.grantCharm("smudgeCharm");
    core.G.week = 1;
    let smudges = 0;
    for (let seed = 1; seed <= 30; seed += 1) {
      smudges += core
        .generateRoll(seed, core.G.upgrades, "standard")
        .filter((penny) => core.pennyHasMark(penny, "Smudge Mark")).length;
    }
    expect(smudges).toBeGreaterThan(0);

    core.gsm.setState("items");
    document.querySelector('[data-items-tab="charms"]').click();
    expect(document.querySelector(".charms-panel").textContent).toContain(
      "5% Smudge Mark chance is live on every penny",
    );
  });

  test("Items is a routed screen with Wallet and Charms side tabs", () => {
    core.gsm.setState("items");
    expect(core.gsm.is("items")).toBe(true);
    expect(document.querySelector("#items-tabs").textContent).toContain(
      "WALLET",
    );
    expect(document.querySelector("#items-tabs").textContent).toContain(
      "CHARMS",
    );
    expect(document.querySelectorAll("[data-wallet-slot]")).toHaveLength(6);
  });

  test("Charms, marked Dollars, wallet placement and Dollar Tree survive reload", () => {
    core.grantCharm("smudgeCharm");
    const dollar = core.grantDollar("princess", [
      "Smudge Mark",
      "Raymond Mark",
    ]);
    core.G.dollarTree.raymondSmudge = 1;
    core.saveNow();
    const payload = window.localStorage.getItem("raymond-quest-koz-v1");
    const reloaded = bootGame({
      localStorage: { "raymond-quest-koz-v1": payload },
    });

    expect(reloaded.G.charms.smudgeCharm).toBe(1);
    expect(reloaded.G.dollars).toHaveLength(1);
    expect(reloaded.G.dollars[0].marks.map((mark) => mark.name)).toEqual([
      "Smudge Mark",
      "Raymond Mark",
    ]);
    expect(reloaded.G.wallet).toContain(dollar.id);
    expect(reloaded.G.dollarTree.raymondSmudge).toBe(1);
  });
});

describe("Printer Parts", () => {
  test("printers and their tuning levels produce twice the previous flat output", () => {
    expect(core.printerPenniesPerPrinter(0)).toBe(6);
    expect(core.printerPenniesPerPrinter(1)).toBe(13);
  });

  test("Printer Guy adds 40% output per stack", () => {
    core.G.industryUpgrades.printerGuy = 1;
    expect(core.printerPenniesPerPrinter(0)).toBe(8);
    core.G.industryUpgrades.printerGuy = 2;
    expect(core.printerPenniesPerPrinter(0)).toBe(11);
  });

  test("only core-connected parts contribute to a rig, and conditional heads need an Intake", () => {
    core.G.printers = 1;
    const intake = core.grantPrinterPart("intake");
    const motor = core.grantPrinterPart("motor");
    const head = core.grantPrinterPart("printHead");
    const looseCoil = core.grantPrinterPart("copperCoil");
    expect(core.placePrinterPart(intake.id, 1)).toBe(true);
    expect(core.placePrinterPart(motor.id, 3)).toBe(true);
    expect(core.placePrinterPart(head.id, 0)).toBe(true);
    expect(core.placePrinterPart(looseCoil.id, 8)).toBe(true);

    const stats = core.printerRigStats();
    expect(stats.activeCount).toBe(3);
    expect(stats.output).toBeCloseTo(0.35, 8);
    expect(stats.flatPennies).toBe(0);
    expect(core.previewPrinterRigPennies(2).raw).toBeCloseTo(2.7, 8);
  });

  test("Heat can shut down the rig, and scrapping removes an installed part", () => {
    core.G.printers = 1;
    const motors = Array.from({ length: 4 }, () =>
      core.grantPrinterPart("motor"),
    );
    [1, 3, 5, 7].forEach((slot, index) =>
      core.placePrinterPart(motors[index].id, slot),
    );
    expect(core.printerRigStats().offline).toBe(true);
    expect(core.resolvePrinterRigPennies(10, () => 1).pennies).toBe(0);
    expect(core.scrapPrinterPart(motors[0].id).type).toBe("motor");
    expect(core.G.printerScrap).toBe(2);
    expect(core.G.printerRig).not.toContain(motors[0].id);
  });

  test("Copper Coils add the doubled flat nightly output", () => {
    core.G.printers = 1;
    const coil = core.grantPrinterPart("copperCoil");
    expect(core.placePrinterPart(coil.id, 1)).toBe(true);
    expect(core.printerRigStats().flatPennies).toBe(2);
    expect(core.previewPrinterRigPennies(6).raw).toBe(8);
  });

  test("parts only drop from eligible manual paid packs and Blueprint Charm raises the chance", () => {
    core.G.printers = 1;
    expect(
      core.tryFindPrinterPart({ manual: false, paid: true, random: () => 0 }),
    ).toBeNull();
    expect(
      core.tryFindPrinterPart({ manual: true, paid: false, random: () => 0 }),
    ).toBeNull();
    expect(core.printerPartFindChance()).toBeCloseTo(0.05, 8);
    core.grantCharm("blueprintCharm");
    expect(core.printerPartFindChance()).toBeCloseTo(0.08, 8);
    expect(
      core.tryFindPrinterPart({ manual: true, paid: true, random: () => 0 }),
    ).not.toBeNull();
  });
});

describe("Dollar effects", () => {
  test("new Dollars discount markets and trees, boost reds, and improve printers", () => {
    const marketCost = core.pressReleaseCost();
    core.grantDollar("trumpDollar", []);
    expect(core.pressReleaseCost()).toBe(Math.round(marketCost * 0.7));

    core.grantDollar("redDollar", []);
    expect(
      core.finalPennyValue({ fixedValue: true, isRed: true, value: 100 }),
    ).toBe(120);

    core.grantDollar("treeDollar", []);
    expect(core.dollarTreeCost("makeItRain")).toBe(0);

    const printedBase = core.printerCost(0);
    core.grantDollar("printedDollar", []);
    expect(core.printerCost(0)).toBe(Math.round(printedBase * 0.8));
    expect(core.printerPenniesPerPrinter(1)).toBe(16);
  });

  test("All Work and No Play primes the next day's 1.5 value bonus", () => {
    core.grantDollar("allWork", []);
    core.setNextDayDollarBonus(true);
    expect(core.G.dollarValueBonus).toBe(1.5);
    expect(
      core.finalPennyValue({
        fixedValue: true,
        value: 100,
        isCopper: true,
        sourcePack: "standard",
      }),
    ).toBe(150);
    core.setNextDayDollarBonus(false);
    expect(core.G.dollarValueBonus).toBe(1);
  });

  test("Dollar of Smudge adds one percent of copper price per weekly find", () => {
    core.grantDollar("smudgeDollar", []);
    core.G.weekStats.smudges = 7;
    expect(
      core.finalPennyValue({
        fixedValue: true,
        value: 100,
        isCopper: true,
        sourcePack: "standard",
      }),
    ).toBe(107);
  });

  test("Princess offers three random marks and adds one chosen option only once in a manual pack", () => {
    core.grantDollar("princess", []);
    core.G.packs.standard += 1;
    core.G.energy = 100;
    core.crackRoll("standard");
    core.G.openRoll.phase = "reveal";
    core.G.current = core.G.openRoll.pennies[0];
    const options = core.princessDollarOptions();
    expect(options).toHaveLength(3);
    expect(new Set(options).size).toBe(3);
    const before = core.pennyMarkCount(core.G.current);
    expect(core.usePrincessDollarMark(options[0])).toBe(true);
    expect(core.pennyMarkCount(core.G.current)).toBe(before + 1);
    expect(core.usePrincessDollarMark(options[1])).toBe(false);
  });

  test("OOPS makes Smudge the first mark on every penny", () => {
    core.G.dollarTree.oopsAllSmudge = 1;
    const roll = core.generateRoll(4242, core.G.upgrades, "standard");
    expect(roll.every((penny) => penny.error.name === "Smudge Mark")).toBe(
      true,
    );
  });

  test("George Washington adds one mark per wallet Dollar to every penny", () => {
    core.grantDollar("plainSimple", []);
    core.grantDollar("smudgeDollar", []);
    core.G.dollarTree.georgeWashington = 1;
    const roll = core.generateRoll(88, core.G.upgrades, "lucky");
    expect(roll.every((penny) => core.pennyMarkCount(penny) >= 2)).toBe(true);
  });

  test("Raymond & Smudge adds 20% and a free mark at four carried marks", () => {
    const penny = core.generatePenny(
      101,
      0,
      core.G.upgrades,
      false,
      "standard",
    );
    penny.marks = [];
    penny.error = core.ERRORS[core.ERRORS.length - 1];
    core.addPennyMark(penny, "Raymond Mark");
    core.addPennyMark(penny, "Double Die Obverse");
    core.addPennyMark(penny, "Off-Center 25%");
    core.addPennyMark(penny, "Repunched Mint Mark");
    const marksBefore = core.pennyMarkCount(penny);
    const valueBefore = penny.value;
    core.G.dollarTree.raymondSmudge = 1;
    core.applyDollarRollEffects([penny], 101);
    expect(core.pennyMarkCount(penny)).toBe(marksBefore + 1);
    expect(penny.value).toBeGreaterThanOrEqual(Math.round(valueBefore * 1.2));
  });
});

describe("Dollar Tree", () => {
  test("Make It Rain costs 1 then +5 per stack and locks its OR choice", () => {
    core.G.packMasteryPoints = 100;
    const costs = [];
    for (let level = 0; level < 5; level += 1) {
      costs.push(core.dollarTreeCost("makeItRain"));
      expect(core.buyDollarTreeUpgrade("makeItRain")).toBe(true);
    }
    expect(costs).toEqual([1, 6, 11, 16, 21]);
    expect(core.dollarTreeUnlocked("dollarsOverPennies")).toBe(false);
    expect(core.buyDollarTreeUpgrade("dollarsOverPennies")).toBe(false);
  });

  test("Never Work Again grants five CEO packs once daily and reduces goals 5%", () => {
    core.G.week = 4;
    core.G.day = 2;
    core.G.weeklyGoal = 20_000;
    const ordinaryGoal = core.calculateWeeklyGoal(4, 10_000);
    core.G.packMasteryPoints = 500;
    expect(core.buyDollarTreeUpgrade("neverWorkAgain")).toBe(true);
    expect(core.packBuyingLocked()).toBe(true);
    expect(core.G.packs.bankbox).toBe(5);
    expect(core.processDollarTreeDaily()).toBe(false);
    expect(core.G.weeklyGoal).toBe(19_000);
    expect(core.calculateWeeklyGoal(4, 10_000)).toBe(
      Math.round(ordinaryGoal * 0.95),
    );
    expect(
      core.finalPennyValue({
        fixedValue: true,
        value: 100,
        isCopper: true,
        sourcePack: "bankbox",
      }),
    ).toBe(300);

    core.G.stats.packSamplesClaimedThisRun.standard = true;
    core.G.cash = 1_000_000;
    const before = core.G.packs.standard;
    core.buyPack("standard");
    expect(core.G.packs.standard).toBe(before);
  });

  test("renders all six nodes in its own Tree category", () => {
    core.gsm.setState("run");
    document.querySelector('[data-tree-category="dollars"]').click();
    expect(document.querySelectorAll("[data-dollar-tree-node]")).toHaveLength(
      6,
    );
    expect(
      document.querySelector("#tree-category-panel").textContent,
    ).toContain("OOPS! ALL SMUDGE PENNIES");
  });
});
