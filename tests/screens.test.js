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
const { ICON_SPRITES } = require("../data/iconSprites.js");

const SAVE_KEY = "raymond-quest-koz-v1";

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

function showCurrentReveal(pack = "standard") {
  crackAndReveal(pack);
  core.G.current = core.G.openRoll.pennies[0];
  // crackRoll already entered "open" while the roll was in its crack phase.
  // Route away and back so the real screen paints the forced reveal state.
  core.gsm.setState("counter");
  core.gsm.setState("open");
  return core.G.openRoll;
}

describe("the open screen is never left showing an empty roll", () => {
  test("multiplayer Raymond duel exposes public matchmaking and private lobbies", () => {
    expect(document.querySelector("#menu-duel").textContent).toContain(
      "RAYMOND DUELS",
    );
    document.querySelector("#menu-duel").click();
    document
      .querySelector(".menu-scene-curtain-left")
      ?.dispatchEvent(new Event("transitionend"));

    expect(core.gsm.is("duel")).toBe(true);
    expect(document.querySelector("#duel-public").textContent).toContain(
      "PUBLIC MATCH",
    );
    expect(document.querySelector("#duel-private").textContent).toContain(
      "PRIVATE LOBBY",
    );
    expect(document.querySelector("#duel-code").placeholder).toBe(
      "PRIVATE CODE",
    );
    expect(document.querySelector("#duel-code").classList).toContain(
      "pixel-input",
    );
    expect(
      document.querySelector("#duel-code").labels[0].textContent,
    ).toContain("PRIVATE LOBBY CODE");
    expect(
      document.querySelector("#multiplayer-duel-body").textContent,
    ).toContain("First to two round wins");
    expect(document.querySelector("#tab-duel")).toBeNull();
  });

  test("the main menu curtains close, then part to reveal the next scene", () => {
    document.querySelector("#menu-continue").click();

    expect(core.gsm.is("menu")).toBe(true);
    const curtain = document.querySelector(".menu-scene-transition");
    expect(curtain).not.toBeNull();
    expect(curtain.getAttribute("aria-hidden")).toBe("true");
    expect(curtain.classList.contains("is-covering")).toBe(true);
    const leftPanel = curtain.querySelector(".menu-scene-curtain-left");
    expect(leftPanel).not.toBeNull();

    leftPanel.dispatchEvent(new Event("transitionend"));
    expect(core.gsm.is("intro")).toBe(true);
    expect(curtain.classList.contains("is-revealing")).toBe(true);

    leftPanel.dispatchEvent(new Event("transitionend"));
    expect(document.querySelector(".menu-scene-transition")).toBeNull();
  });

  test("Reduce Motion skips the main-menu scene transition", () => {
    core.G.settings.reduceMotion = true;
    document.querySelector("#menu-continue").click();

    expect(core.gsm.is("intro")).toBe(true);
    expect(document.querySelector(".menu-scene-transition")).toBeNull();
  });

  test("the opening cutscene hands off to a required difficulty contract", () => {
    core.G.settings.reduceMotion = true;
    document.querySelector("#menu-continue").click();
    document.querySelector("#intro-skip").click();

    const modal = document.querySelector(".difficulty-selection");
    expect(modal).not.toBeNull();
    expect(core.gsm.is("intro")).toBe(true);
    expect(modal.querySelectorAll("[data-difficulty]")).toHaveLength(4);

    modal.querySelector('[data-difficulty="hard"]').click();
    expect(core.G.difficulty).toBe("hard");
    expect(core.G.weeklyGoal).toBe(Math.round(core.FIRST_WEEK_GOAL * 1.25));
    expect(core.G.energy).toBe(55);
    expect(core.gsm.is("counter")).toBe(true);
    expect(document.querySelector(".difficulty-selection")).toBeNull();
  });

  test("the quota meter reserves outstanding debt before declaring the goal covered", () => {
    core.G.cash = 5000;
    core.G.debt = 2000;
    core.G.weeklyGoal = 3500;
    core.renderTopbar();

    const goalbar = document.querySelector(".goalbar");
    expect(goalbar.classList.contains("met")).toBe(false);
    expect(
      parseFloat(goalbar.querySelector(".goalbar-fill").style.width),
    ).toBeCloseTo((3000 / 3500) * 100, 5);
    expect(document.querySelector(".chip-goal").title).toContain(
      "$20.00 debt is paid first",
    );
  });

  test("Raymond's ledger separates balances and shows debt-adjusted quota progress", () => {
    core.G.cash = 4200;
    core.G.debt = 1800;
    core.G.debtWeeks = 1;
    core.G.weeklyGoal = 5000;
    core.G.week = 4;
    core.G.day = 5;
    core.G.weekStats = { earned: 3650, opened: 82, rolls: 16 };

    core.gsm.setState("debt");

    const ledger = document.querySelector("#debt-body");
    expect(ledger.querySelectorAll(".debt-stat")).toHaveLength(4);
    expect(ledger.querySelector(".debt-quota-foot").textContent).toContain(
      "$24.00 available after debt",
    );
    expect(ledger.querySelector(".debt-quota-foot").textContent).toContain(
      "$26.00 still needed",
    );
    expect(ledger.querySelector(".debt-progress").style.width).toBe("");
    expect(ledger.querySelector(".debt-progress > span").style.width).toBe(
      "48%",
    );
    expect(ledger.querySelector(".debt-alert").textContent).toContain(
      "Debt streak 1/2",
    );
    expect(ledger.textContent).not.toContain("<b>");
  });

  test("the opening tutorial spotlights quota, MP, and Red Pennies in order", () => {
    core.gsm.setState("counter");

    const tutorial = document.querySelector(".tutorial-wrap");
    expect(tutorial).not.toBeNull();
    expect(tutorial.dataset.tutorialTarget).toBe("the weekly quota meter");
    expect(
      document.querySelector('[data-tutorial-target="quota"]'),
    ).not.toBeNull();

    document.querySelector("#tut-next").click();
    expect(tutorial.dataset.tutorialTarget).toBe(
      "the Pack Mastery Point counter",
    );
    expect(document.querySelector("#tutorial-body").textContent).toContain(
      "Every pack you open earns 1 MP",
    );

    document.querySelector("#tut-next").click();
    expect(tutorial.dataset.tutorialTarget).toBe("the Red Penny counter");
    expect(document.querySelector("#tutorial-body").textContent).toContain(
      "survives resets",
    );
  });

  test("the tutorial ends by cracking the selected first roll", () => {
    core.gsm.setState("counter");

    for (let step = 0; step < 6; step += 1)
      document.querySelector("#tut-next").click();

    const tutorial = document.querySelector(".tutorial-wrap");
    expect(tutorial.dataset.tutorialTarget).toBe("the CRACK button");
    expect(document.querySelector("#tut-next").textContent).toContain(
      "CRACK YOUR FIRST ROLL",
    );
    expect(core.G.openRoll).toBeNull();

    document.querySelector("#tut-next").click();

    expect(document.querySelector(".tutorial-wrap")).toBeNull();
    expect(core.gsm.is("open")).toBe(true);
    expect(core.G.openRoll.pack).toBe("standard");
    expect(core.G.openRoll.welcomeCoachStep).toBe("next");
    expect(core.G.packs.standard).toBe(2);
  });

  test("a welcome key-date notification waits for the key reveal", () => {
    const roll = showCurrentReveal();
    expect(roll.keyDateToastPending).toBe(true);
    expect(document.querySelector("#toasts").textContent).not.toContain(
      "KEY DATE FOUND",
    );
    expect(
      document
        .querySelector("#btn-keep")
        .classList.contains("welcome-action-coach"),
    ).toBe(true);

    const keyIndex = roll.pennies.findIndex((penny) => penny.isKey);
    roll.index = keyIndex;
    core.G.current = roll.pennies[keyIndex];
    core.gsm.setState("counter");
    core.gsm.setState("open");

    expect(document.querySelector("#toasts").textContent).toContain(
      "KEY DATE FOUND",
    );
    expect(roll.keyDateToastPending).toBe(false);
    expect(
      document
        .querySelector("#btn-collect-all")
        .classList.contains("welcome-action-coach"),
    ).toBe(true);
  });

  test("Play Tutorial works after the opening cutscene has been mounted", () => {
    core.G.settings.reduceMotion = true;
    document.querySelector("#menu-continue").click();
    document.querySelector("#intro-skip").click();
    document.querySelector('[data-difficulty="meh"]').click();

    // Finish the automatic first-run tutorial, then replay it from Settings.
    document.querySelector("#tut-skip").click();
    core.gsm.setState("settings");
    expect(
      document.querySelector(".screen:not(.on) .modal-wrap"),
    ).not.toBeNull();

    document.querySelector("#set-tutorial").click();
    expect(document.querySelector(".tutorial-wrap")).not.toBeNull();
    expect(document.querySelector("#tutorial-title").textContent).toContain(
      "WEEKLY QUOTA",
    );
  });

  test("accessibility settings use clear native checkbox controls", () => {
    core.gsm.setState("settings");
    document.querySelector('[data-settings-tab="access"]').click();

    const toggles = [...document.querySelectorAll(".settings-toggle-input")];
    expect(toggles).toHaveLength(6);
    for (const input of toggles) {
      expect(input.type).toBe("checkbox");
      expect(input.labels).toHaveLength(1);
      expect(input.labels[0].classList).toContain("settings-toggle-row");
      expect(input.nextElementSibling.classList).toContain(
        "settings-toggle-box",
      );
    }

    const motion = document.querySelector("#set-motion");
    expect(motion.checked).toBe(false);
    motion.labels[0].click();
    expect(motion.checked).toBe(true);
    expect(core.G.settings.reduceMotion).toBe(true);
    expect(document.body.classList).toContain("reduce-motion");
  });

  test("settings sliders expose and update their visual progress", () => {
    core.gsm.setState("settings");
    document.querySelector('[data-settings-tab="sound"]').click();

    const volume = document.querySelector("#set-volume");
    expect(volume.classList).toContain("settings-range");
    expect(volume.style.getPropertyValue("--settings-range-progress")).toBe(
      "20%",
    );

    volume.value = "70";
    volume.dispatchEvent(new Event("input"));

    expect(core.G.settings.volume).toBe(0.7);
    expect(volume.style.getPropertyValue("--settings-range-progress")).toBe(
      "70%",
    );
    expect(document.querySelector("#set-volume-num").textContent).toBe("70%");
  });

  test("player-facing text and select fields use persistent labels", () => {
    core.gsm.setState("settings");
    document.querySelector('[data-settings-tab="visuals"]').click();
    const filter = document.querySelector("#set-filter");
    expect(filter.classList).toContain("pixel-select");
    expect(filter.labels[0].textContent).toContain("VISUAL FILTER");

    core.gsm.setState("leaderboard");
    const playerName = document.querySelector("#leaderboard-name");
    expect(playerName.classList).toContain("pixel-input");
    expect(playerName.labels[0].textContent).toContain("PLAYER NAME");
  });

  test("polls online standing only while the leaderboard page is open", async () => {
    const originalFetch = global.fetch;
    jest.useFakeTimers();
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        scores: [],
        page: 1,
        totalPages: 1,
        total: 0,
        playerRank: null,
        playerRankVerified: false,
        writable: true,
      }),
    });
    try {
      expect(await core.pollLeaderboardStanding()).toBe(false);
      expect(global.fetch).not.toHaveBeenCalled();

      core.gsm.setState("leaderboard");
      await Promise.resolve();
      const initialQueries = global.fetch.mock.calls.length;
      expect(initialQueries).toBeGreaterThan(0);

      await jest.advanceTimersByTimeAsync(core.LEADERBOARD_POLL_MS);
      expect(global.fetch.mock.calls.length).toBeGreaterThan(initialQueries);

      core.gsm.setState("counter");
      const queriesAfterLeaving = global.fetch.mock.calls.length;
      await jest.advanceTimersByTimeAsync(core.LEADERBOARD_POLL_MS * 2);
      expect(global.fetch).toHaveBeenCalledTimes(queriesAfterLeaving);
    } finally {
      core.gsm.setState("counter");
      global.fetch = originalFetch;
      jest.useRealTimers();
    }
  });

  test("Crew fields are labeled and rename workers without a browser prompt", () => {
    core.G.crewUnlocked = true;
    core.G.day = 1;
    core.G.pennyWorkers = [
      {
        id: 1,
        name: "Penny Monkey 1",
        enabled: true,
        packKey: "standard",
        budget: 0,
        energy: 60,
        earned: 0,
        opened: 0,
        packsOpened: 0,
        xp: 0,
        specialization: "",
        preset: "safe",
      },
    ];
    core.gsm.setState("crew");

    expect(
      document.querySelector(".crew-worker-sprite canvas").dataset.icon,
    ).toBe("monkey-roll");
    const preset = document.querySelector("[data-worker-preset]");
    const specialty = document.querySelector("[data-worker-spec]");
    expect(preset.classList).toContain("pixel-select");
    expect(preset.labels[0].textContent).toContain("ASSIGNMENT");
    expect(specialty.labels[0].textContent).toContain("SPECIALIZATION");

    let toggle = document.querySelector("[data-worker-toggle]");
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    toggle.click();
    toggle = document.querySelector("[data-worker-toggle]");
    expect(toggle.getAttribute("aria-pressed")).toBe("false");

    document.querySelector("[data-worker-rename]").click();
    const dialog = document.querySelector(".crew-rename-modal [role=dialog]");
    const name = dialog.querySelector("#crew-rename-input");
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(document.activeElement).toBe(name);
    name.value = "Copper Scout";
    dialog.querySelector('button[type="submit"]').click();

    expect(core.G.pennyWorkers[0].name).toBe("Copper Scout");
    expect(document.querySelector(".crew-rename-modal")).toBeNull();
  });

  test("a new day auto-assigns one Opening Bell lead the player can review", () => {
    core.G.settings.tutorialSeen = true;
    core.gsm.setState("counter");
    core.G.energy = 0;

    core.endDay();
    expect(core.G.dailyLead).toBeTruthy();
    expect(core.G.dailyLeadStamp).toBe("1:2");
    expect(document.querySelector(".daily-lead-wrap")).toBeNull();

    document.querySelector("#btn-opening-bell").click();
    const panel = document.querySelector(".daily-lead-wrap");
    expect(panel).not.toBeNull();
    expect(panel.textContent).toContain(core.dailyLeadDef().name);

    document.querySelector("#daily-lead-close").click();
    expect(document.querySelector(".daily-lead-wrap")).toBeNull();
  });

  test("Opening Bell surfaces the assigned lead's name and description on the bell and desk", () => {
    core.G.day = 2;
    core.gsm.setState("counter");
    core.showDailyLead();
    const activeLead = core.dailyLeadDef();

    const bell = document.querySelector("#btn-opening-bell");
    expect(bell.title).toContain(activeLead.name);
    expect(bell.title).toContain(activeLead.desc);

    const desk = document.querySelector("#counter-sprite");
    expect(desk.title).toContain(activeLead.name);
    expect(desk.title).toContain(activeLead.desc);
  });

  test("Overdrive doubles the daily lead's effect multiplier", () => {
    core.G.week = 7;
    core.G.day = 2;
    core.G.overdrive = true;
    core.gsm.setState("counter");
    core.showDailyLead();

    expect(core.G.dailyLead).toBeTruthy();
    expect(core.dailyLeadEffectMultiplier()).toBe(
      core.OVERDRIVE_DAILY_LEAD_MULT,
    );
  });

  test("the Buyer Board localizes its daily sweep reward", () => {
    core.setLanguage("ja");
    core.openCollectionContracts();

    expect(document.querySelector("#collection-panel").textContent).toContain(
      "今日の買い手を全員達成すると +1 MP。",
    );
  });

  test("Pennypedia shows the next curator milestone instead of ending at the specimen count", () => {
    core.G.pennypedia = {
      entries: {},
      catalog: Object.fromEntries(
        [
          "grade:Mint",
          "grade:Mid",
          "grade:Meh",
          "grade:Mediocre",
          "grade:GOD DAMN IT GOD DAMN IT",
        ].map((id) => [id, true]),
      ),
    };
    core.checkPennypediaMilestones(false);
    core.gsm.setState("collection");
    document.querySelector('[data-collection-tab="pennypedia"]').click();

    expect(document.querySelector("#collection-panel").textContent).toContain(
      "NEXT CURATOR MILESTONE 5/10 · +2 MP",
    );
  });

  test("the Buyer Board makes the cash-versus-mastery settlement visible and actionable", () => {
    const penny = core.generateRoll(59, {}, "standard")[0];
    penny.isCopper = true;
    core.G.collection = [penny];
    core.G.contracts = [
      {
        id: "settlement-buyer",
        title: "Old Copper Buyer",
        req: { copper: true },
        count: 1,
        reward: { cash: 100 },
        masteryReward: 2,
        pinned: false,
        pinnedDays: 0,
      },
    ];
    core.G.contractStats.generatedWeek = core.G.week;
    core.G.contractStats.generatedDay = core.G.day;
    const beforeMp = core.G.packMasteryPoints;

    core.openCollectionContracts();

    const panel = document.querySelector("#collection-panel");
    expect(panel.textContent).toContain("CASH OUT");
    expect(panel.textContent).toContain("BANK MP");
    expect(panel.textContent).toContain("+2 MP");
    panel
      .querySelector(
        '[data-contract="settlement-buyer"][data-contract-settlement="mastery"]',
      )
      .click();
    expect(core.G.packMasteryPoints).toBe(beforeMp + 3); // 2 banked + the daily board sweep.
  });

  test("the counter keeps the pack choice compact during a free sample", () => {
    core.gsm.setState("counter");

    const stage = document.querySelector(".counter-stage");
    expect([...stage.children].map((child) => child.className)).toEqual([
      "counter-preview",
      "pack-picker",
      "counter-actions",
    ]);
    expect(
      stage.querySelector(".counter-preview > #counter-sprite"),
    ).not.toBeNull();
    expect(document.querySelector("#pack-route")).toBeNull();
    expect(document.querySelector("#pack-progress")).toBeNull();
    expect(
      document
        .querySelector("#pack-card")
        .contains(document.querySelector("#pack-mastery")),
    ).toBe(true);
    expect(document.querySelector("#pack-mastery i b").style.width).toBe("0%");
  });

  test("Hunt Heat streak still grants its key-odds bonus without a counter badge", () => {
    core.G.keyHuntStreak = 3;
    core.gsm.setState("counter");

    expect(document.querySelector("#counter-hunt")).toBeNull();
    expect(core.keyHuntBonus()).toBeCloseTo(0.009, 5);
  });

  test("the Red Pack card clearly swaps to its cash capstone after BREAK THE GAME BUTTON", () => {
    core.G.week = 2;
    core.G.packMasteryUpgrades.breakTheGame = 1;
    core.G.stats.packSamplesClaimedThisRun.red = true;
    core.gsm.setState("counter");

    for (
      let index = 0;
      index < 4 &&
      document.querySelector("#pack-name").textContent !== "RED PACK";
      index += 1
    ) {
      document.querySelector("#pack-next").click();
    }
    expect(document.querySelector("#pack-name").textContent).toBe("RED PACK");
    expect(document.querySelector("#pack-desc").textContent).toContain(
      "Cash capstone — $10000.00",
    );
  });

  test("the Shop cannot sell daily Red Pack access before Red Packs unlock", () => {
    core.G.week = 1;
    core.G.cash = core.RED_PACK_DAILY_CASH_COST;
    core.G.redPennies = core.RED_PACK_DAILY_RED_COST;
    core.gsm.setState("shop");
    document.querySelector('[data-shop-tab="red"]').click();

    expect(document.querySelector("#shop-red-pack").disabled).toBe(true);
    expect(document.querySelector("#shop-red-pack").textContent).toContain(
      "Unlocks week 2",
    );
    expect(document.querySelector("#shop-red-daily-cash").disabled).toBe(true);
    expect(document.querySelector("#shop-red-daily-red").disabled).toBe(true);
  });

  test("the counter surfaces buyer progress and opens the contract board directly", () => {
    core.G.settings.tutorialSeen = true;
    core.gsm.setState("counter");

    const nextBuyer = core.G.contracts
      .map((contract) => ({
        title: contract.title,
        have: core.contractProgress(contract),
        count: contract.count,
      }))
      .sort(
        (a, b) => b.have / Math.max(1, b.count) - a.have / Math.max(1, a.count),
      )[0];
    const buyerBoard = document.querySelector("#btn-buyer-board");
    expect(buyerBoard.title).toContain("BUYER BOARD");
    expect(buyerBoard.title).toContain(nextBuyer.title);
    buyerBoard.click();

    expect(core.gsm.is("collection")).toBe(true);
    expect(document.querySelector("#collection-panel").textContent).toContain(
      "BUYER CONTRACTS",
    );
    expect(document.querySelector("#collection-panel").textContent).toContain(
      "Sweep every buyer today for +1 MP",
    );
  });

  test("a completed roll surfaces a ready buyer without an inline turn-in", () => {
    const penny = core.generateRoll(41, {}, "standard")[0];
    penny.isCopper = true;
    core.G.collection = [penny];
    core.G.contracts = [
      {
        id: "summary-buyer",
        title: "Summary Copper Buyer",
        req: { copper: true },
        count: 1,
        reward: { cash: 321 },
        pinned: false,
        pinnedDays: 0,
      },
    ];
    core.G.contractStats.generatedWeek = core.G.week;
    core.G.contractStats.generatedDay = core.G.day;
    expect(core.contractProgress(core.G.contracts[0])).toBe(1);

    core.showRollSummary(core.computeBreakdown([penny]), "standard");
    expect(document.querySelector(".modal-wrap").textContent).toContain(
      "BUYER READY",
    );
    expect(document.querySelector(".modal-wrap").textContent).toContain(
      "Summary Copper Buyer",
    );
    // The turn-in moved to the Buyer Board: the summary reports readiness only,
    // so the contract stays open until the player claims it there.
    expect(document.querySelector("#sum-turn-in-buyer")).toBeNull();
    expect(core.G.contracts).toHaveLength(1);
    expect(core.G.contractStats.completed).toBe(0);
  });

  test("a manual roll summary celebrates a true new table record", () => {
    const penny = core.generateRoll(77, {}, "standard")[0];
    penny.collectedValue = 321;
    core.G.openRoll = {
      pack: "standard",
      collected: [penny],
      phase: "reveal",
      bestFindBefore: 320,
    };

    core.finishRoll();

    expect(document.querySelector(".modal-wrap").textContent).toContain(
      "NEW TABLE RECORD · $3.21",
    );
  });

  test("the roll summary renders as a collector receipt with pack art and staged stats", () => {
    const penny = core.generateRoll(78, {}, "premium")[0];
    penny.collectedValue = 321;
    core.G.settings.reduceMotion = true;

    core.showRollSummary(core.computeBreakdown([penny]), "premium");

    const wrap = document.querySelector(".roll-summary-wrap");
    const card = wrap.querySelector(".roll-summary-card");
    expect(card.classList).toContain("paper-bg");
    expect(card.classList).toContain("pixel-border");
    expect(card.classList).toContain("summary-tier-rare");
    expect(card.getAttribute("role")).toBe("dialog");
    expect(card.querySelector("#roll-summary-title").textContent).toBe(
      core.t("pack.premium.name"),
    );
    const packArt = card.querySelector('[data-pack-icon="premium"]');
    expect(packArt).not.toBeNull();
    expect(packArt.dataset.painted).toBe("1");
    expect(card.querySelector("#sum-total-value").textContent).toBe("$3.21");
    expect(
      card.querySelector("#sum-total-value").getAttribute("aria-label"),
    ).toBe("$3.21");
    expect(card.classList).toContain("is-settled");
    expect(card.querySelectorAll(".roll-summary-grade")).toHaveLength(1);
    expect(
      card
        .querySelector(".roll-summary-grade")
        .style.getPropertyValue("--grade-share"),
    ).toBe("100%");
    expect(card.querySelector(".roll-summary-best").textContent).toContain(
      "$3.21",
    );

    wrap.remove();
    core.G.settings.reduceMotion = false;
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = () => ({
      matches: true,
      addListener() {},
      removeListener() {},
    });
    core.showRollSummary(core.computeBreakdown([penny]), "premium");
    expect(document.querySelector("#sum-total-value").textContent).toBe(
      "$3.21",
    );
    expect(document.querySelector(".roll-summary-card").classList).toContain(
      "is-settled",
    );
    window.matchMedia = originalMatchMedia;
  });

  test("the roll total counts up and settles on the exact formatted value", () => {
    const penny = core.generateRoll(79, {}, "standard")[0];
    penny.collectedValue = 321;
    const frames = [];
    window.requestAnimationFrame = (callback) => {
      frames.push(callback);
      return frames.length;
    };

    core.showRollSummary(core.computeBreakdown([penny]), "standard");

    const total = document.querySelector("#sum-total-value");
    expect(total.textContent).toBe("$0.00");
    expect(total.getAttribute("aria-label")).toBe("$3.21");
    expect(frames).toHaveLength(1);

    frames.shift()(performance.now() + 350);
    expect(total.textContent).not.toBe("$0.00");
    expect(total.textContent).not.toBe("$3.21");

    frames.shift()(performance.now() + 1000);
    expect(total.textContent).toBe("$3.21");
    expect(total.closest(".roll-summary-card").classList).toContain(
      "is-settled",
    );
  });

  test("key dates stay compact in an expandable dropdown", () => {
    const keyDates = ["1909-S", "1914-D", "1922"];
    const pennies = keyDates.map((year, index) => {
      const penny = core.generateRoll(90 + index, {}, "premium")[0];
      penny.year = year;
      penny.isKey = true;
      return penny;
    });
    core.G.settings.reduceMotion = true;

    core.showRollSummary(core.computeBreakdown(pennies), "premium");

    const details = document.querySelector(".roll-summary-key-details");
    expect(details).not.toBeNull();
    expect(details.open).toBe(false);
    expect(details.querySelector("summary").textContent).toContain(
      core.t("summary.keyDates"),
    );
    expect(details.querySelector("summary").textContent).toContain("×3");
    expect(
      details.querySelectorAll(".roll-summary-key-list > span"),
    ).toHaveLength(3);

    details.querySelector("summary").click();
    expect(details.open).toBe(true);
    expect(
      details.querySelector(".roll-summary-key-list").textContent,
    ).toContain("1914-D");
  });

  test("an energy-starved crew member shows their next-bell recovery", () => {
    core.G.crewUnlocked = true;
    core.G.pennyWorkers = [
      {
        id: 1,
        name: "Rest Test",
        enabled: true,
        packKey: "standard",
        budget: 0,
        energy: 0,
        earned: 0,
        opened: 0,
        packsOpened: 0,
        xp: 0,
        specialization: "",
        preset: "safe",
      },
    ];
    core.gsm.setState("crew");

    expect(document.querySelector("#crew-body").textContent).toContain(
      "Next bell: +15",
    );
  });

  test("the five-week duel reveals pack types while keeping their values sealed", () => {
    core.G.week = 5;
    core.showRaymondDuel(() => {});

    const choices = [...document.querySelectorAll("[data-duel-pack]")];
    expect(choices).toHaveLength(9);
    expect(
      choices.every((choice) => choice.textContent.includes("SEALED VALUE")),
    ).toBe(true);
    expect(
      choices.some((choice) =>
        Object.values(core.PACKS).some((pack) =>
          choice.textContent.includes(pack.name),
        ),
      ),
    ).toBe(true);
  });

  test("the weekly summary reads as a compact settlement receipt", () => {
    core.G.settings.reduceMotion = true;
    core.G.week = 2;
    core.G.weeklyGoal = core.weeklyGoalForWeek(2);
    core.G.cash = core.weeklyRent();
    core.G.weekStats = {
      earned: 12_345,
      crewEarned: 0,
      opened: 87,
      rolls: 4,
      keys: 3,
      errors: 2,
      smudges: 1,
      best: 321,
      bestPack: "premium",
    };

    core.endWeek();

    const summary = document.querySelector(".week-summary");
    expect(summary).not.toBeNull();
    expect(summary.classList).toContain("paper-bg");
    expect(summary.classList).toContain("pixel-border");
    expect(summary.classList).toContain("week-summary-success");
    expect(summary.getAttribute("role")).toBe("dialog");
    expect(summary.querySelector("#week-summary-title").textContent).toContain(
      "WEEK 2 COMPLETE",
    );
    const paid = summary.querySelector(".week-goal-total b");
    expect(paid.textContent).toBe(paid.getAttribute("aria-label"));
    expect(summary.querySelector(".week-goal-bar").getAttribute("role")).toBe(
      "progressbar",
    );
    expect(summary.querySelector(".week-stat-grid").textContent).toContain(
      "$123.45",
    );
    expect(
      summary.querySelector(".week-red-card.mastery").textContent,
    ).toContain("+20 MP");
    expect(summary.classList).toContain("is-settled");

    const report = summary.querySelector(".week-report-details");
    expect(report.open).toBe(false);
    expect(report.querySelector("summary").textContent).toContain("4 NOTES");
    report.querySelector("summary").click();
    expect(report.open).toBe(true);
    expect(report.querySelectorAll(".week-report-grid > div")).toHaveLength(4);
    expect(report.textContent).toContain("BEST PACK");
    expect(summary.querySelector(".week-next").textContent).toContain(
      "NEXT OBJECTIVE",
    );
  });

  test("weekly receipt totals count up and keep their final accessible labels", () => {
    const frames = [];
    window.requestAnimationFrame = (callback) => {
      frames.push(callback);
      return frames.length;
    };
    core.G.weekStats.earned = 12_345;
    core.G.cash = core.weeklyRent();

    core.endWeek();

    const summary = document.querySelector(".week-summary");
    const earned = summary.querySelector(
      '.week-stat [data-week-format="cash"][data-week-value="12345"]',
    );
    expect(earned.textContent).toBe("$0.00");
    expect(earned.getAttribute("aria-label")).toBe("$123.45");
    expect(frames).toHaveLength(1);

    const now = performance.now();
    frames.shift()(now + 400);
    expect(earned.textContent).not.toBe("$0.00");
    expect(earned.textContent).not.toBe("$123.45");

    frames.shift()(now + 1_000);
    expect(earned.textContent).toBe("$123.45");
    expect(summary.classList).toContain("is-settled");
  });

  test("post-week decisions use the same visual card hierarchy", () => {
    core.G.recoveryPlanPending = true;
    core.showRecoveryPlan();

    const recovery = document.querySelector(".recovery-plan-card");
    expect(recovery.getAttribute("role")).toBe("dialog");
    expect(recovery.querySelectorAll(".recovery-plan-option")).toHaveLength(3);
    expect(
      [...recovery.querySelectorAll(".recovery-plan-option")].every(
        (option) => option.querySelector(".spr") !== null,
      ),
    ).toBe(true);

    recovery.closest(".modal-wrap").remove();
    core.G.difficulty = "hard";
    core.G.week = 3;
    core.G.modifierDraftPending = true;
    core.G.modifiers = [];
    core.G.modifierOffers = [];
    core.showModifierDraft();

    const modifier = document.querySelector(".modifier-draft-card");
    expect(modifier.getAttribute("role")).toBe("dialog");
    const choices = [...modifier.querySelectorAll(".modifier-draft-option")];
    expect(choices).toHaveLength(3);
    expect(
      choices.every(
        (choice) =>
          choice.querySelectorAll(".modifier-difficulty em").length === 5,
      ),
    ).toBe(true);
    expect(modifier.textContent).toContain(
      "Every card has a cost and an upside",
    );
    expect(modifier.querySelectorAll(".modifier-tradeoff.cost")).toHaveLength(
      3,
    );
    expect(modifier.querySelectorAll(".modifier-tradeoff.reward")).toHaveLength(
      3,
    );

    const confirm = modifier.querySelector("#modifier-draft-confirm");
    expect(confirm.disabled).toBe(true);
    const pickedKey = choices[0].dataset.modifierPick;
    choices[0].click();
    expect(choices[0].getAttribute("aria-pressed")).toBe("true");
    expect(confirm.disabled).toBe(false);
    expect(confirm.textContent).toContain(core.MODIFIER_DEFS[pickedKey].name);
    expect(core.G.modifiers).toEqual([]);
    expect(core.G.modifierDraftPending).toBe(true);

    confirm.click();
    expect(core.G.modifiers).toEqual([pickedKey]);
    expect(core.G.modifierDraftPending).toBe(false);
    expect(document.querySelector(".modifier-draft-card")).toBeNull();
  });

  test.each(["easy", "meh"])(
    "%s skips a pending tradeoff draft",
    (difficulty) => {
      core.G.difficulty = difficulty;
      core.G.week = 3;
      core.G.modifierDraftPending = true;
      const onDone = jest.fn();

      core.showModifierDraft(onDone);

      expect(core.G.modifierDraftPending).toBe(false);
      expect(document.querySelector(".modifier-draft-card")).toBeNull();
      expect(onDone).toHaveBeenCalledTimes(1);
    },
  );

  test("a clean week-six victory offers a visible choice to bank the run or enter overdrive", () => {
    core.G.week = 6;
    core.G.weeklyGoal = core.weeklyGoalForWeek(6);
    core.G.cash = core.weeklyRent();
    core.G.crewUnlocked = true;

    core.endWeek();

    expect(document.querySelector("#week-continue").textContent).toContain(
      "ENTER OVERDRIVE",
    );
    const bank = document.querySelector("#week-bank-victory");
    expect(bank).not.toBeNull();
    expect(bank.textContent).toContain("BANK THE WIN");
    expect(bank.textContent).toContain(String(core.redPenniesOnReset()));
  });

  test("Bank the Win resets the run while the curtains are closed", () => {
    core.G.week = 6;
    core.G.weeklyGoal = core.weeklyGoalForWeek(6);
    core.G.cash = core.weeklyRent();
    core.G.crewUnlocked = true;
    core.endWeek();

    const summary = document.querySelector(".week-summary");
    document.querySelector("#week-bank-victory").click();
    const curtain = document.querySelector(".menu-scene-transition");
    expect(curtain).not.toBeNull();
    expect(core.G.week).toBe(7);

    const leftPanel = curtain.querySelector(".menu-scene-curtain-left");
    leftPanel.dispatchEvent(new Event("transitionend"));
    expect(core.G.week).toBe(1);
    expect(core.gsm.is("counter")).toBe(true);
    expect(summary.isConnected).toBe(false);

    leftPanel.dispatchEvent(new Event("transitionend"));
  });

  test("the Settings prestige reset uses the curtain transition", () => {
    core.G.week = 8;
    core.G.debt = 0;
    core.G.settings.tutorialSeen = true;
    core.gsm.setState("settings");

    document.querySelector("#set-reset").click();
    const curtain = document.querySelector(".menu-scene-transition");
    expect(curtain).not.toBeNull();
    expect(core.G.week).toBe(8);

    const leftPanel = curtain.querySelector(".menu-scene-curtain-left");
    leftPanel.dispatchEvent(new Event("transitionend"));
    expect(core.G.week).toBe(1);
    expect(core.gsm.is("counter")).toBe(true);

    leftPanel.dispatchEvent(new Event("transitionend"));
  });

  test("Start Over after a loss resets behind the curtains", () => {
    core.G.lost = true;
    core.G.debt = 5000;
    core.gsm.setState("lost");

    document.querySelector("#lost-start-over").click();
    const curtain = document.querySelector(".menu-scene-transition");
    expect(curtain).not.toBeNull();
    expect(core.gsm.is("lost")).toBe(true);

    const leftPanel = curtain.querySelector(".menu-scene-curtain-left");
    leftPanel.dispatchEvent(new Event("transitionend"));
    expect(core.gsm.is("intro")).toBe(true);
    expect(core.G.lost).toBe(false);

    leftPanel.dispatchEvent(new Event("transitionend"));
  });

  test.each([
    ["easy", "Three debt weeks in a row", "extra time"],
    ["meh", "Two debt weeks in a row", "learning lesson"],
    ["hard", "tears up the contract", "performance management"],
    ["redchip", "One missed quota", "standard procedure"],
  ])(
    "the %s loss screen explains that contract",
    (difficulty, reason, lesson) => {
      core.G.difficulty = difficulty;
      core.G.lost = true;
      core.gsm.setState("lost");

      const copy = document.querySelector("#lost-body").textContent;
      expect(copy).toContain(core.DIFFICULTY_DEFS[difficulty].name);
      expect(copy).toContain(reason);
      expect(copy.toLowerCase()).toContain(lesson);
    },
  );

  test("the permit draft tells the player when an offer completes a route", () => {
    core.G.draftPending = true;
    core.G.runPerks.bank_friend = 1;
    core.G.draftOffers = ["floor_mattress", "key_hole", "red_signal"];

    core.showCopperDraft(() => {});

    const floorMattress = document.querySelector(
      '[data-draft-pick="floor_mattress"]',
    );
    expect(floorMattress.textContent).toContain("COMPLETES NIGHT SHIFT");
    expect(floorMattress.textContent).toContain("Paid packs cost 10% less");
  });

  test("the Shop tab highlights at $50 until the player opens it", () => {
    core.G.cash = core.SHOP_PROMPT_CASH - 1;
    core.gsm.setState("counter");
    expect(document.querySelector('[data-tab="shop"]').classList).not.toContain(
      "shop-attention",
    );

    core.G.cash = core.SHOP_PROMPT_CASH;
    core.gsm.setState("collection");
    const shopTab = document.querySelector('[data-tab="shop"]');
    expect(shopTab.classList).toContain("shop-attention");
    expect(core.G.shopVisited).toBe(false);

    shopTab.click();
    expect(core.gsm.getState()).toBe("shop");
    expect(core.G.shopVisited).toBe(true);
    expect(document.querySelector('[data-tab="shop"]').classList).not.toContain(
      "shop-attention",
    );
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
    expect(document.querySelector('[data-tab="tree"]').classList).not.toContain(
      "tree-attention",
    );
  });

  test("every upgrade-tree node renders a valid pixel-art visual", () => {
    core.G.settings.tutorialSeen = true;
    core.gsm.setState("run");

    for (const category of [
      "draft",
      "bucket",
      "supplies",
      "mastery",
      "red",
      "dollars",
      "market",
      "industry",
      "clauses",
    ]) {
      document.querySelector(`[data-tree-category="${category}"]`).click();
      const nodes = [
        ...document.querySelectorAll("#tree-category-panel .unlock-node"),
      ];
      expect(nodes.length).toBeGreaterThan(0);
      for (const node of nodes) {
        const title = node.querySelector(".unlock-node-top-title");
        expect(title).not.toBeNull();
        expect(title.tagName).toBe("B");
        expect(title.textContent.trim()).not.toBe("");
        const sprite = node.querySelector(".unlock-node-visual .spr-lg");
        expect(sprite).not.toBeNull();
        const iconClass = [...sprite.classList].find(
          (name) => name.startsWith("spr-") && name !== "spr-lg",
        );
        expect(
          ICON_SPRITES.frames[iconClass.replace(/^spr-/, "")],
        ).toBeTruthy();
      }
    }
  });

  test("Crew and Items use the notifier for unresolved work", () => {
    core.G.crewUnlocked = true;
    core.gsm.setState("counter");
    expect(document.querySelector('[data-tab="crew"]').classList).toContain(
      "tab-notifier",
    );

    document.querySelector('[data-tab="crew"]').click();
    expect(document.querySelector('[data-tab="crew"]').classList).not.toContain(
      "tab-notifier",
    );

    core.G.pennyWorkers = [{ enabled: true, packKey: "standard", budget: 0 }];
    core.gsm.setState("collection");
    expect(document.querySelector('[data-tab="crew"]').classList).toContain(
      "tab-notifier",
    );

    core.G.pennyWorkers = [];
    core.grantDollar("plainSimple", []);
    core.G.wallet = Array.from({ length: core.WALLET_SIZE }, () => null);
    core.gsm.setState("items");
    expect(document.querySelector('[data-tab="items"]').classList).toContain(
      "tab-notifier",
    );
  });

  test("the main-menu music pool excludes the gameplay-only RedChip song", () => {
    expect(core.ambientTracksForState("menu")).not.toContain(
      core.REDCHIP_GAMEPLAY_TRACK,
    );
    expect(core.ambientTracksForState("counter")).toContain(
      core.REDCHIP_GAMEPLAY_TRACK,
    );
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

  test("Raymond's inspection panel paints its portrait for each reveal", () => {
    showCurrentReveal();

    const inspection = document.querySelector("#raymond-inspection");
    const portrait = inspection.querySelector('canvas[data-icon="raymond"]');
    expect(portrait.dataset.painted).toBe("1");
    expect(inspection.dataset.tier).toBeTruthy();
    expect(
      document.querySelector("#raymond-inspection-line").textContent,
    ).not.toBe("");
  });

  test("NEXT pays one penny and immediately updates the visible cash balance", () => {
    jest.useFakeTimers();
    try {
      const roll = showCurrentReveal();
      const expectedValue = core.finalPennyValue(roll.pennies[0]);
      const cashBefore = core.G.cash;
      const labelBefore = document.querySelector(".chip-cash").textContent;

      document.querySelector("#btn-keep").click();

      expect(core.G.cash).toBe(cashBefore + expectedValue);
      expect(core.G.collection).toHaveLength(1);
      expect(roll.collected).toHaveLength(1);
      expect(roll.index).toBe(1);
      expect(document.querySelector(".chip-cash").textContent).not.toBe(
        labelBefore,
      );
    } finally {
      jest.clearAllTimers();
      jest.useRealTimers();
    }
  });

  test("the COLLECT ALL button pays the full roll, updates cash, and opens one summary", () => {
    const roll = showCurrentReveal();
    const expectedValue = roll.pennies.reduce(
      (sum, penny) => sum + core.finalPennyValue(penny),
      0,
    );
    const cashBefore = core.G.cash;
    const labelBefore = document.querySelector(".chip-cash").textContent;

    document.querySelector("#btn-collect-all").click();

    expect(core.G.cash).toBe(cashBefore + expectedValue);
    expect(core.G.collection).toHaveLength(roll.pennies.length);
    expect(core.G.openRoll).toBeNull();
    expect(document.querySelector(".chip-cash").textContent).not.toBe(
      labelBefore,
    );
    expect(document.querySelectorAll("#sum-continue")).toHaveLength(1);
  });

  test("leaving after NEXT collects only the unpaid pennies and reloads as complete", () => {
    jest.useFakeTimers();
    try {
      const roll = showCurrentReveal();
      const expectedValue = roll.pennies.reduce(
        (sum, penny) => sum + core.finalPennyValue(penny),
        0,
      );
      const cashBefore = core.G.cash;

      document.querySelector("#btn-keep").click();
      document.querySelector('[data-tab="collection"]').click();

      expect(core.G.cash).toBe(cashBefore + expectedValue);
      expect(core.G.collection).toHaveLength(roll.pennies.length);
      expect(new Set(core.G.collection.map((penny) => penny.id)).size).toBe(
        roll.pennies.length,
      );
      expect(core.G.openRoll).toBeNull();
      expect(document.querySelector("#sum-continue")).toBeNull();

      core.saveNow();
      const saved = window.localStorage.getItem(SAVE_KEY);
      const reloaded = bootGame({ localStorage: { [SAVE_KEY]: saved } });
      expect(reloaded.G.cash).toBe(cashBefore + expectedValue);
      expect(reloaded.G.collection).toHaveLength(roll.pennies.length);
      expect(reloaded.G.openRoll).toBeNull();
    } finally {
      jest.clearAllTimers();
      jest.useRealTimers();
    }
  });

  test("Collect All settles the whole roll in newest-first order", () => {
    crackAndReveal();
    const roll = core.G.openRoll;
    const expectedValues = roll.pennies
      .map((penny) => core.finalPennyValue(penny))
      .reverse();
    const startingCollectionSize = core.G.collection.length;
    const startingOpened = core.G.totalOpened;

    core.collectAllAndContinue(false);

    expect(core.G.openRoll).toBeNull();
    expect(core.G.totalOpened).toBe(startingOpened + roll.pennies.length);
    expect(core.G.collection.length).toBe(
      startingCollectionSize + roll.pennies.length,
    );
    expect(
      core.G.collection
        .slice(0, roll.pennies.length)
        .map((penny) => penny.collectedValue),
    ).toEqual(expectedValues);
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
    expect(endDayButton.textContent).toContain(
      "FULL ENERGY — CLICK AGAIN TO CONFIRM",
    );
    expect(endDayButton.classList.contains("end-day-confirming")).toBe(true);

    endDayButton.click();

    const endDayCurtain = document.querySelector(".menu-scene-transition");
    expect(endDayCurtain).not.toBeNull();
    expect(core.G.day).toBe(1);
    endDayCurtain
      .querySelector(".menu-scene-curtain-left")
      .dispatchEvent(new Event("transitionend"));
    expect(core.G.day).toBe(2);
    expect(endDayButton.classList.contains("end-day-confirming")).toBe(false);
    endDayCurtain
      .querySelector(".menu-scene-curtain-left")
      .dispatchEvent(new Event("transitionend"));
  });

  test("resting refills energy and day-start automation leaves a playable reserve", () => {
    // Regression: PRE OPEN used to consume all of a rest's refill before the
    // counter rendered, making it look as though REST had not restored energy.
    core.G.energy = 0;
    core.G.packs.standard = 1;
    core.G.packMasteryUpgrades.preOpen = 5;

    core.endDay();

    expect(core.G.day).toBe(2);
    expect(core.G.energy).toBeGreaterThanOrEqual(
      core.packEnergyCost("standard"),
    );
    expect(core.gsm.getState()).toBe("counter");
    expect(document.querySelector("#toasts").textContent).toContain(
      "Energy restored to 60",
    );
    expect(document.querySelector("#toasts").textContent).toContain(
      "automation used",
    );
  });

  test("the Ledger REST button refreshes the global energy display", () => {
    core.G.energy = 0;
    core.gsm.setState("debt");
    expect(document.querySelector("#topbar").textContent).toContain("0/60");

    document.querySelector("#btn-end-day-2").click();
    const ledgerCurtain = document.querySelector(".menu-scene-transition");
    expect(core.G.energy).toBe(0);
    ledgerCurtain
      .querySelector(".menu-scene-curtain-left")
      .dispatchEvent(new Event("transitionend"));

    expect(core.G.energy).toBe(core.ENERGY_MAX);
    expect(core.gsm.getState()).toBe("counter");
    expect(document.querySelector("#topbar").textContent).toContain("60/60");
    ledgerCurtain
      .querySelector(".menu-scene-curtain-left")
      .dispatchEvent(new Event("transitionend"));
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
    const roll = core.G.openRoll;
    const cashBefore = core.G.cash;
    const expectedRollValue = roll.pennies.reduce(
      (sum, penny) => sum + core.finalPennyValue(penny),
      0,
    );

    const rest = document.querySelector("#btn-open-endday");
    expect(rest.style.display).toBe("inline-block");
    expect(document.querySelector("#topbar").textContent).toContain("0/60");

    rest.click();
    const rollCurtain = document.querySelector(".menu-scene-transition");
    expect(core.G.energy).toBe(0);
    expect(core.G.openRoll).toBeNull();
    expect(core.G.collection).toHaveLength(roll.pennies.length);
    expect(core.G.cash).toBe(cashBefore + expectedRollValue);
    rollCurtain
      .querySelector(".menu-scene-curtain-left")
      .dispatchEvent(new Event("transitionend"));

    expect(core.G.energy).toBe(core.ENERGY_MAX);
    expect(core.gsm.getState()).toBe("counter");
    expect(document.querySelector("#topbar").textContent).toContain("60/60");
    const saved = JSON.parse(window.localStorage.getItem(SAVE_KEY));
    expect(saved.cash).toBe(cashBefore + expectedRollValue);
    expect(saved.collection).toHaveLength(roll.pennies.length);
    expect(saved.openRoll).toBeNull();
    expect(saved.day).toBe(2);
    rollCurtain
      .querySelector(".menu-scene-curtain-left")
      .dispatchEvent(new Event("transitionend"));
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

    expect(core.packEnergyCost("standard")).toBeLessThan(
      core.PACKS.standard.energy,
    );
    expect(document.querySelector("#sum-again").textContent).toContain(
      "CRACK ANOTHER",
    );
    expect(document.querySelector("#sum-again").textContent).not.toContain(
      "NEEDS",
    );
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
    const clearBoard = Array.from(
      { length: 49 },
      (_, index) => (Math.floor(index / 7) + (index % 7)) % 4,
    );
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
    expect(core.G.patternShiftStreak).toBe(1);
    expect(core.patternBoardClear(clearBoard)).toBe(true);

    core.handlePatternShiftMessage(completion);
    expect(core.G.packMasteryPoints).toBe(startingMp + 3);
  });

  test("a clean Sorting Tray streak grows on consecutive days and breaks when a day is missed", () => {
    const clearBoard = Array.from(
      { length: 49 },
      (_, index) => (Math.floor(index / 7) + (index % 7)) % 4,
    );
    const completeCurrentTray = () => {
      const frame = openSortingTray();
      const tray = core.G.patternShift;
      core.handlePatternShiftMessage({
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
      });
    };

    completeCurrentTray();
    core.G.day += 1;
    core.ensurePatternShiftState();
    completeCurrentTray();
    expect(core.G.patternShiftStreak).toBe(2);

    core.G.day += 2;
    core.ensurePatternShiftState();
    expect(core.G.patternShiftStreak).toBe(0);
  });
});

describe("Copper speculation chart", () => {
  const TICK = 8000;

  /** Build a run of evenly spaced samples ending now, newest last. */
  function seedSamples(values, { now = Date.now(), step = TICK } = {}) {
    return values.map((v, i) => ({
      t: now - (values.length - 1 - i) * step,
      v: typeof v === "number" ? v : v.v,
      cause: typeof v === "number" ? null : v.cause,
    }));
  }

  /**
   * Open the market the way a player does. The standalone "market" state has no
   * tab and no legal transition into it (see the rules in bootstrap.js), so the
   * shop's MARKET tab is the only route the chart is actually reached through.
   */
  function showMarket() {
    core.gsm.setState("counter");
    core.gsm.setState("shop");
    document.querySelector('[data-shop-tab="market"]').click();
    return document.querySelector('[data-hype-chart="shop"]');
  }

  test("the chart plots one point per market sample across the selected window", () => {
    core.G.hypeSamples = seedSamples([1.0, 1.2, 1.4, 1.6, 1.5]);
    const el = showMarket();

    const line = el.querySelector(".hype-line");
    expect(line).not.toBeNull();
    expect(line.getAttribute("points").trim().split(/\s+/)).toHaveLength(5);
  });

  test("a market with no history yet says so instead of drawing an empty frame", () => {
    core.G.hypeSamples = [];
    const el = showMarket();

    expect(el.querySelector(".hype-chart-empty")).not.toBeNull();
    expect(el.querySelector(".hype-line")).toBeNull();
  });

  test("the value axis labels the mean-reversion baseline the market drifts toward", () => {
    core.G.hypeSamples = seedSamples([1.0, 1.2, 1.4]);
    const el = showMarket();

    const baseline = el.querySelector(".hype-axis-v.baseline");
    expect(baseline).not.toBeNull();
    expect(baseline.textContent).toBe(core.HYPE_BASELINE.toFixed(2) + "x");
    expect(el.querySelector(".hype-grid.baseline")).not.toBeNull();
  });

  test("the time axis reports how long ago each sample landed", () => {
    core.G.hypeSamples = seedSamples([1.0, 1.2, 1.4, 1.6, 1.5]);
    const el = showMarket();

    const labels = [...el.querySelectorAll(".hype-axis-t")].map(
      (n) => n.textContent,
    );
    expect(labels[labels.length - 1]).toBe("now");
    // The oldest of five 8s-spaced samples is 32s back.
    expect(labels[0]).toBe("-32s");
  });

  test("a hype move the player paid for is marked on the line with its cause", () => {
    core.G.hypeSamples = seedSamples([1.0, 1.1, 1.2]);
    core.pushHype(2.4, "trump");
    const el = showMarket();

    const marker = el.querySelector('.hype-marker[data-cause="trump"]');
    expect(marker).not.toBeNull();
    expect(marker.title).toContain("TRUMP LIE");
    expect(el.querySelector(".hype-legend").textContent).toContain("TRUMP LIE");
  });

  test("an ordinary drift tick leaves no purchase marker", () => {
    core.G.hypeSamples = seedSamples([1.0, 1.1]);
    core.pushHype(1.15);
    const el = showMarket();

    expect(el.querySelector(".hype-marker")).toBeNull();
    expect(el.querySelector(".hype-legend")).toBeNull();
  });

  test("switching the range widens the window without touching the save payload", () => {
    // A continuous 6-minute run of ordinary ticks: 3m shows the recent half,
    // 8m reaches back over the whole thing.
    const ticks = 45;
    core.G.hypeSamples = seedSamples(
      Array.from({ length: ticks }, (_, i) => 1 + i * 0.01),
    );
    const within = (span) =>
      core.G.hypeSamples.filter((s) => Date.now() - s.t <= span).length;

    const el = showMarket();
    const plotted = (root) =>
      [...root.querySelectorAll(".hype-line")].reduce(
        (n, l) => n + l.getAttribute("points").trim().split(/\s+/).length,
        0,
      );
    const narrow = plotted(el);
    expect(narrow).toBe(within(3 * 60 * 1000));

    el.querySelector('[data-hype-range="8m"]').click();
    const wide = document.querySelector('[data-hype-chart="shop"]');
    expect(
      wide.querySelector('[data-hype-range="8m"]').getAttribute("aria-pressed"),
    ).toBe("true");
    expect(plotted(wide)).toBe(ticks);
    expect(plotted(wide)).toBeGreaterThan(narrow);

    core.saveNow();
    const saved = JSON.parse(window.localStorage.getItem(SAVE_KEY));
    expect(saved.hypeRange).toBeUndefined();
  });

  test("scrubbing the plot reads out the nearest sample's value and age", () => {
    core.G.hypeSamples = seedSamples([1.0, 1.2, 1.4, 1.6, 1.85]);
    const el = showMarket();
    const plot = el.querySelector("[data-hype-plot]");
    plot.getBoundingClientRect = () => ({
      left: 0,
      width: 320,
      top: 0,
      height: 120,
    });

    const move = new window.Event("pointermove", { bubbles: true });
    move.clientX = 320; // far right — the newest sample
    plot.dispatchEvent(move);

    const tip = el.querySelector(".hype-tooltip");
    expect(tip.hasAttribute("hidden")).toBe(false);
    expect(tip.querySelector("b").textContent).toBe("1.85x");
    expect(el.querySelector(".hype-cursor").hasAttribute("hidden")).toBe(false);

    plot.dispatchEvent(new window.Event("pointerleave", { bubbles: true }));
    expect(el.querySelector(".hype-tooltip").hasAttribute("hidden")).toBe(true);
  });

  test("a quiet stretch breaks the line instead of inventing a price move", () => {
    const now = Date.now();
    // A five-minute hole in the middle: the tab was backgrounded.
    core.G.hypeSamples = [
      { t: now - 400000, v: 1.0, cause: null },
      { t: now - 392000, v: 1.1, cause: null },
      { t: now - 92000, v: 1.3, cause: null },
      { t: now - 84000, v: 1.4, cause: null },
      { t: now, v: 1.45, cause: null },
    ];
    const el = showMarket();
    el.querySelector('[data-hype-range="all"]').click();

    const lines = document
      .querySelector('[data-hype-chart="shop"]')
      .querySelectorAll(".hype-line");
    expect(lines.length).toBe(2);
  });

  test("a save written before the chart existed still charts on load", () => {
    core.G.hypeHistory = Array.from(
      { length: core.HYPE_HISTORY_LEN },
      () => 1.3,
    );
    core.saveNow();
    const saved = JSON.parse(window.localStorage.getItem(SAVE_KEY));
    delete saved.hypeSamples;
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(saved));

    core.loadSave();
    expect(core.G.hypeSamples).toHaveLength(core.HYPE_HISTORY_LEN);
    // Backfilled at the normal tick rate, oldest first.
    expect(core.G.hypeSamples[0].t).toBeLessThan(
      core.G.hypeSamples[core.G.hypeSamples.length - 1].t,
    );
    expect(core.G.hypeSamples.every((s) => s.cause === null)).toBe(true);

    const el = showMarket();
    expect(el.querySelector(".hype-line")).not.toBeNull();
  });

  test("market history round-trips through a save with its timestamps and causes", () => {
    core.G.hypeSamples = seedSamples([1.0, 1.2]);
    core.pushHype(1.9, "press");
    const before = core.G.hypeSamples[core.G.hypeSamples.length - 1];

    core.saveNow();
    core.loadSave();

    const after = core.G.hypeSamples[core.G.hypeSamples.length - 1];
    expect(after.t).toBe(before.t);
    expect(after.v).toBeCloseTo(before.v, 5);
    expect(after.cause).toBe("press");
  });

  test("malformed sample entries are dropped rather than breaking the chart", () => {
    core.G.hypeSamples = seedSamples([1.0, 1.2]);
    core.saveNow();
    const saved = JSON.parse(window.localStorage.getItem(SAVE_KEY));
    saved.hypeSamples = [
      { t: Date.now() - 8000, v: 1.1, cause: "press" },
      { t: "not-a-time", v: 1.2, cause: null },
      null,
      { t: Date.now(), v: 1.3, cause: "made-up-cause" },
    ];
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(saved));

    core.loadSave();
    expect(core.G.hypeSamples).toHaveLength(2);
    expect(core.G.hypeSamples[0].cause).toBe("press");
    // An unrecognized cause degrades to an ordinary tick, not a bogus marker.
    expect(core.G.hypeSamples[1].cause).toBeNull();
  });

  test("the chart carries a screen-reader summary of value and direction", () => {
    core.G.hypeSamples = seedSamples([1.0, 1.2, 1.5]);
    const el = showMarket();

    const label = el
      .querySelector("[data-hype-plot]")
      .getAttribute("aria-label");
    expect(label).toContain("1.50x");
    expect(label).toContain("up");
  });

  test("history stays capped so a long session cannot grow the save forever", () => {
    core.G.hypeSamples = seedSamples(
      Array.from({ length: core.HYPE_HISTORY_LEN }, () => 1.2),
    );
    for (let i = 0; i < 10; i++) core.pushHype(1.3);

    expect(core.G.hypeSamples).toHaveLength(core.HYPE_HISTORY_LEN);
    expect(core.G.hypeHistory).toHaveLength(core.HYPE_HISTORY_LEN);
  });
});
