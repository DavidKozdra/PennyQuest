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
