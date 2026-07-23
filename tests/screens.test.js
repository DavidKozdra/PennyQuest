/**
 * Screen/state routing, driven through the real DOM.
 *
 * The "open" screen is a sub-screen of the counter: it only makes sense while a
 * roll is live. Every path that clears G.openRoll must also get the player off
 * it, or they land on its "NO ROLL CRACKED" empty state.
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

/** Advance a freshly cracked roll to the point where it can be collected. */
function crackAndReveal(pack = "standard") {
  core.G.packs[pack] = (core.G.packs[pack] || 0) + 1;
  core.G.energy = 100;
  core.crackRoll(pack);
  core.G.openRoll.phase = "reveal";
  core.G.openRoll.index = 0;
}

describe("the open screen is never left showing an empty roll", () => {
  test("the Shop tab highlights at $50 until the player opens it", () => {
    core.G.cash = core.SHOP_PROMPT_CASH - 1;
    core.gsm.setState("counter");
    expect(document.querySelector('[data-tab="shop"]').classList).not.toContain("shop-attention");

    core.G.cash = core.SHOP_PROMPT_CASH;
    core.gsm.setState("collection");
    const shopTab = document.querySelector('[data-tab="shop"]');
    expect(shopTab.classList).toContain("shop-attention");
    expect(core.G.shopVisited).toBe(false);

    shopTab.click();
    expect(core.gsm.getState()).toBe("shop");
    expect(core.G.shopVisited).toBe(true);
    expect(document.querySelector('[data-tab="shop"]').classList).not.toContain("shop-attention");
  });

  test("the Tree tab highlights at 10 MP until the player opens it", () => {
    core.G.packMasteryPoints = core.TREE_PROMPT_MP;
    core.gsm.setState("collection");
    const treeTab = document.querySelector('[data-tab="tree"]');
    expect(treeTab.classList).toContain("tree-attention");
    expect(core.G.treeVisited).toBe(false);

    treeTab.click();
    expect(core.gsm.getState()).toBe("run");
    expect(core.G.treeVisited).toBe(true);
    expect(document.querySelector('[data-tab="tree"]').classList).not.toContain("tree-attention");
  });

  test("Crew and Items use the notifier for unresolved work", () => {
    core.G.crewUnlocked = true;
    core.gsm.setState("counter");
    expect(document.querySelector('[data-tab="crew"]').classList).toContain("tab-notifier");

    document.querySelector('[data-tab="crew"]').click();
    expect(document.querySelector('[data-tab="crew"]').classList).not.toContain("tab-notifier");

    core.G.pennyWorkers = [{ enabled: true, packKey: "standard", budget: 0 }];
    core.gsm.setState("collection");
    expect(document.querySelector('[data-tab="crew"]').classList).toContain("tab-notifier");

    core.G.pennyWorkers = [];
    core.grantDollar("plainSimple", []);
    core.G.wallet = Array.from({ length: core.WALLET_SIZE }, () => null);
    core.gsm.setState("items");
    expect(document.querySelector('[data-tab="items"]').classList).toContain("tab-notifier");
  });

  test("the main-menu music pool excludes the gameplay-only RedChip song", () => {
    expect(core.ambientTracksForState("menu")).not.toContain(core.REDCHIP_GAMEPLAY_TRACK);
    expect(core.ambientTracksForState("counter")).toContain(core.REDCHIP_GAMEPLAY_TRACK);
  });

  test("progression cutscenes replace the tutorial instead of stacking behind it", () => {
    core.gsm.setState("counter");
    expect(document.querySelector("#tut-next")).not.toBeNull();

    core.showCrewUnlockCutscene(() => {});

    expect(document.querySelector("#tut-next")).toBeNull();
    expect(document.querySelectorAll(".modal-wrap")).toHaveLength(1);
    expect(document.querySelector(".crew-unlock-cutscene")).not.toBeNull();
  });

  test("finishing a roll shows the summary, and CONTINUE returns to the counter", () => {
    crackAndReveal();
    expect(core.gsm.is("open")).toBe(true);

    core.collectAllAndContinue();
    expect(core.G.openRoll).toBeNull();

    const summary = document.querySelector("#sum-continue");
    expect(summary).not.toBeNull();

    summary.click();
    expect(core.gsm.getState()).toBe("counter");
  });

  test("ending the week from the open screen lands on the counter, not NO ROLL CRACKED", () => {
    // Regression: endWeek() clears G.openRoll but the #week-continue handler only
    // called setState on the crew-unlock branch. A normal week-end left gsm on
    // "open" with no roll, so the player was dumped on the empty state.
    core.G.week = 2;
    core.G.cash = 10_000_000; // clear the goal so this is the ordinary path
    core.gsm.setState("open");
    expect(core.G.openRoll).toBeNull();

    core.endWeek();
    document.querySelector("#week-continue").click();

    const draft = document.querySelector(".copper-draft-wrap");
    if (draft) {
      const pick = draft.querySelector("button");
      if (pick) pick.click();
    }

    expect(core.gsm.getState()).toBe("counter");
  });

  test("ending the day from the open screen also lands on the counter", () => {
    core.gsm.setState("open");
    expect(core.G.openRoll).toBeNull();

    core.endDay();

    expect(core.gsm.getState()).toBe("counter");
  });

  test("ending at full energy requires a second click on the same button", () => {
    core.G.settings.tutorialSeen = true;
    core.G.energy = core.ENERGY_MAX;
    core.gsm.setState("counter");
    const endDayButton = document.querySelector("#btn-end-day");

    endDayButton.click();

    expect(core.G.day).toBe(1);
    expect(endDayButton.textContent).toContain("FULL ENERGY — CLICK AGAIN TO CONFIRM");
    expect(endDayButton.classList.contains("end-day-confirming")).toBe(true);

    endDayButton.click();

    expect(core.G.day).toBe(2);
    expect(endDayButton.classList.contains("end-day-confirming")).toBe(false);
  });

  test("resting refills energy and day-start automation leaves a playable reserve", () => {
    // Regression: PRE OPEN used to consume all of a rest's refill before the
    // counter rendered, making it look as though REST had not restored energy.
    core.G.energy = 0;
    core.G.packs.standard = 1;
    core.G.packMasteryUpgrades.preOpen = 5;

    core.endDay();

    expect(core.G.day).toBe(2);
    expect(core.G.energy).toBeGreaterThanOrEqual(core.packEnergyCost("standard"));
    expect(core.gsm.getState()).toBe("counter");
    expect(document.querySelector("#toasts").textContent).toContain("Energy restored to 60");
    expect(document.querySelector("#toasts").textContent).toContain("automation used");
  });

  test("the Ledger REST button refreshes the global energy display", () => {
    core.G.energy = 0;
    core.gsm.setState("debt");
    expect(document.querySelector("#topbar").textContent).toContain("0/60");

    document.querySelector("#btn-end-day-2").click();

    expect(core.G.energy).toBe(core.ENERGY_MAX);
    expect(core.gsm.getState()).toBe("counter");
    expect(document.querySelector("#topbar").textContent).toContain("60/60");
  });

  test("the live-roll END DAY button refreshes the global energy display", () => {
    core.G.packs.standard = 2;
    core.G.energy = core.packEnergyCost("standard");
    core.crackRoll("standard");
    core.G.openRoll.phase = "reveal";
    core.G.openRoll.index = 0;
    core.G.current = core.G.openRoll.pennies[0];
    core.gsm.setState("counter");
    core.gsm.setState("open");

    const rest = document.querySelector("#btn-open-endday");
    expect(rest.style.display).toBe("inline-block");
    expect(document.querySelector("#topbar").textContent).toContain("0/60");

    rest.click();

    expect(core.G.energy).toBe(core.ENERGY_MAX);
    expect(core.gsm.getState()).toBe("counter");
    expect(document.querySelector("#topbar").textContent).toContain("60/60");
  });

  test("the roll summary uses the effective energy cost when offering REST", () => {
    core.G.packMasteryUpgrades.electricBands = 1;
    core.G.packs.standard = 2;
    core.G.energy = 100;
    core.crackRoll("standard");
    core.G.openRoll.phase = "reveal";
    core.G.openRoll.index = 0;
    core.G.current = core.G.openRoll.pennies[0];
    core.G.energy = core.packEnergyCost("standard");

    core.collectAllAndContinue();

    expect(core.packEnergyCost("standard")).toBeLessThan(core.PACKS.standard.energy);
    expect(document.querySelector("#sum-again").textContent).toContain("CRACK ANOTHER");
    expect(document.querySelector("#sum-again").textContent).not.toContain("NEEDS");
    expect(document.querySelector("#sum-endday").style.display).toBe("none");
  });

  test("end day is refused while a roll is still live", () => {
    crackAndReveal();
    core.G.openRoll.phase = "crack";

    core.endDay();

    // Still mid-roll: the player is kept on the open screen with the roll intact.
    expect(core.gsm.is("open")).toBe(true);
    expect(core.G.openRoll).not.toBeNull();
  });
});

describe("Collection sorting tray", () => {
  function openSortingTray() {
    core.gsm.setState("collection");
    const tab = document.querySelector('[data-collection-tab="sorting-tray"]');
    expect(tab).not.toBeNull();
    tab.click();
    const frame = document.querySelector("#sorting-tray-frame");
    expect(frame).not.toBeNull();
    expect(frame.getAttribute("src")).toBe("puzzle/game.html?embed=collection");
    return frame;
  }

  test("renders as a Collection section and charges main-game cash for moves", () => {
    const frame = openSortingTray();
    core.G.cash = 20;
    const tray = core.G.patternShift;

    core.handlePatternShiftMessage({
      origin: window.location.origin,
      source: frame.contentWindow,
      data: {
        source: "pattern-shift",
        version: 1,
        type: "pattern-shift:buy-moves",
        sessionId: tray.sessionId,
      },
    });

    expect(core.G.cash).toBe(10);
    expect(core.G.patternShift.movesLeft).toBe(8);
    expect(core.G.patternShift.purchases).toBe(1);
  });

  test("awards a clean daily clear once and rejects duplicate rewards", () => {
    const frame = openSortingTray();
    const tray = core.G.patternShift;
    const clearBoard = Array.from({ length: 49 }, (_, index) => (
      (Math.floor(index / 7) + index % 7) % 4
    ));
    const startingMp = core.G.packMasteryPoints;
    const completion = {
      origin: window.location.origin,
      source: frame.contentWindow,
      data: {
        source: "pattern-shift",
        version: 1,
        type: "pattern-shift:complete",
        sessionId: tray.sessionId,
        board: clearBoard,
        movesLeft: 1,
      },
    };

    core.handlePatternShiftMessage(completion);
    expect(core.G.packMasteryPoints).toBe(startingMp + 3);
    expect(core.G.patternShift.rewardClaimed).toBe(true);
    expect(core.patternBoardClear(clearBoard)).toBe(true);

    core.handlePatternShiftMessage(completion);
    expect(core.G.packMasteryPoints).toBe(startingMp + 3);
  });
});
