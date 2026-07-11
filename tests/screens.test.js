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

  test("end day is refused while a roll is still live", () => {
    crackAndReveal();
    core.G.openRoll.phase = "crack";

    core.endDay();

    // Still mid-roll: the player is kept on the open screen with the roll intact.
    expect(core.gsm.is("open")).toBe(true);
    expect(core.G.openRoll).not.toBeNull();
  });
});
