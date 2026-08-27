/**
 * Save/load round-trips and hostile-save handling, against the real game.js.
 *
 * Saves live in localStorage, which the player can edit. So a save is untrusted
 * input: these tests feed malformed, hostile, and legacy payloads through the
 * real loadSave() and assert the game comes up sane instead of corrupting a run.
 *
 * @jest-environment jsdom
 */
"use strict";

const { bootGame } = require("./helpers/boot-game");

const SAVE_KEY = "raymond-quest-koz-v1";

/** Boot with `data` already sitting in localStorage as the save payload. */
function bootWithSave(data) {
  return bootGame({ localStorage: { [SAVE_KEY]: JSON.stringify(data) } });
}

describe("round trip", () => {
  test("an older Pennypedia catalog receives its one-time curator catch-up reward on load", () => {
    const core = bootWithSave({
      pennypedia: {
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
      },
    });

    expect(core.G.pennypedia.milestones["5"]).toBe(true);
    expect(core.G.packMasteryPoints).toBe(1);
  });

  test("core progress survives a save → load cycle", () => {
    const core = bootGame();
    core.G.cash = 123456;
    core.G.week = 7;
    core.G.day = 2;
    core.G.debt = 4200;
    core.G.debtWeeks = 2;
    core.G.redPennies = 33;
    core.G.difficulty = "redchip";
    core.G.lifetimeEarned = 987654;
    core.G.crewUnlocked = true;
    core.G.shopVisited = true;
    core.G.treeVisited = true;
    core.G.crewVisited = true;
    core.G.patternShift = core.normalizePatternShift({
      stamp: "7:2",
      sessionId: "tray-session",
      seed: 42,
      board: Array.from(
        { length: 49 },
        (_, index) => (Math.floor(index / 7) + (index % 7)) % 4,
      ),
      movesLeft: 2,
      round: 4,
      purchases: 1,
    });
    core.G.patternShiftStreak = 2;
    core.G.dailyLead = "qualityDesk";
    core.G.dailyLeadStamp = "7:2";
    core.G.gumballPity = true;
    core.saveNow();

    // Fresh boot reading the save we just wrote.
    const reloaded = bootGame({
      localStorage: { [SAVE_KEY]: window.localStorage.getItem(SAVE_KEY) },
    });

    expect(reloaded.G.cash).toBe(123456);
    expect(reloaded.G.week).toBe(7);
    expect(reloaded.G.debt).toBe(4200);
    expect(reloaded.G.debtWeeks).toBe(2);
    expect(reloaded.G.redPennies).toBe(33);
    expect(reloaded.G.difficulty).toBe("redchip");
    expect(reloaded.G.lifetimeEarned).toBe(987654);
    expect(reloaded.G.crewUnlocked).toBe(true);
    expect(reloaded.G.shopVisited).toBe(true);
    expect(reloaded.G.treeVisited).toBe(true);
    expect(reloaded.G.crewVisited).toBe(true);
    expect(reloaded.G.patternShift.sessionId).toBe("tray-session");
    expect(reloaded.G.patternShift.board).toHaveLength(49);
    expect(reloaded.G.patternShift.movesLeft).toBe(2);
    expect(reloaded.G.patternShift.purchases).toBe(1);
    expect(reloaded.G.patternShiftStreak).toBe(2);
    expect(reloaded.G.dailyLead).toBe("qualityDesk");
    expect(reloaded.G.dailyLeadStamp).toBe("7:2");
    expect(reloaded.G.gumballPity).toBe(true);
  });

  test("ending a day writes the new day to the save immediately", () => {
    const core = bootGame();
    core.G.energy = 0;

    core.endDay();

    const saved = JSON.parse(window.localStorage.getItem(SAVE_KEY));
    expect(saved.day).toBe(2);
    expect(saved.energy).toBe(core.G.energy);
  });

  test("reloading a pending Raymond duel cannot replay week-end income", () => {
    const core = bootGame();
    core.G.week = 9;
    core.G.day = core.DAYS_PER_WEEK;
    core.G.energy = 0;
    core.G.cash = 0;
    core.G.factories = 1;
    core.G.weeklyGoal = core.calculateWeeklyGoal(core.G.week);

    core.endDay();

    const settledCash = core.G.cash;
    const saved = window.localStorage.getItem(SAVE_KEY);
    expect(settledCash).toBeGreaterThan(0);
    expect(core.G.raymondDuelPendingWeek).toBe(9);
    expect(document.querySelectorAll(".raymond-duel-wrap")).toHaveLength(1);

    const reloaded = bootGame({ localStorage: { [SAVE_KEY]: saved } });
    reloaded.endDay();

    expect(reloaded.G.cash).toBe(settledCash);
    expect(reloaded.G.day).toBe(reloaded.DAYS_PER_WEEK);
    expect(reloaded.G.raymondDuelPendingWeek).toBe(9);
    expect(document.querySelectorAll(".raymond-duel-wrap")).toHaveLength(1);
  });

  test("a stale or unknown daily lead cannot survive save loading", () => {
    const core = bootWithSave({
      week: 3,
      day: 2,
      dailyLead: "not-real",
      dailyLeadStamp: "3:2",
    });
    expect(core.G.dailyLead).toBe("");
    expect(core.G.dailyLeadStamp).toBe("");

    const stale = bootWithSave({
      week: 3,
      day: 2,
      dailyLead: "cashRoute",
      dailyLeadStamp: "3:1",
    });
    expect(stale.G.dailyLead).toBe("");
    expect(stale.G.dailyLeadStamp).toBe("");
  });

  test("a legacy post-win save enters mechanical Overdrive on week seven", () => {
    const core = bootWithSave({
      week: 7,
      day: 1,
      runVictory: true,
      overdrive: false,
    });
    expect(core.G.overdrive).toBe(true);
  });

  test("legacy and hostile difficulty values fall back to Meh", () => {
    expect(bootWithSave({ difficulty: "not-a-contract" }).G.difficulty).toBe(
      "meh",
    );
    expect(bootWithSave({}).G.difficulty).toBe("meh");
  });

  test("an old early-week quota is migrated down to the reachable current curve", () => {
    const core = bootWithSave({ week: 2, day: 1, weeklyGoal: 12000 });
    expect(core.G.weeklyGoal).toBe(core.weeklyGoalForWeek(2));
  });

  test("a collected penny survives the round trip with its value intact", () => {
    const core = bootGame();
    const penny = core.generateRoll(4242, core.G.upgrades, "standard")[0];
    penny.collectedValue = 777;
    core.G.collection = [penny];
    core.saveNow();

    const reloaded = bootGame({
      localStorage: { [SAVE_KEY]: window.localStorage.getItem(SAVE_KEY) },
    });

    expect(reloaded.G.collection).toHaveLength(1);
    const back = reloaded.G.collection[0];
    expect(back.collectedValue).toBe(777);
    expect(back.year).toBe(penny.year);
    expect(back.grade.name).toBe(penny.grade.name);
  });

  test("loadSave reports false when there is no save at all", () => {
    const core = bootGame();
    window.localStorage.clear();
    expect(core.loadSave()).toBe(false);
  });

  test("week-6 saves are raised to the current weekly-goal floor", () => {
    const core = bootWithSave({ v: 1, week: 6, cash: 0, weeklyGoal: 16_000 });

    expect(core.G.weeklyGoal).toBe(core.WEEKLY_GOAL_WEEK_SIX_MINIMUM);
  });
});

describe("save backup transfer", () => {
  test("an exported backup replaces the local save without a pagehide overwrite", () => {
    const core = bootGame();
    core.G.cash = 123456;
    core.G.week = 7;
    core.G.day = 3;

    const backup = core.createSaveBackup();
    expect(backup).toMatchObject({
      format: core.SAVE_BACKUP_FORMAT,
      version: core.SAVE_BACKUP_VERSION,
      save: { cash: 123456, week: 7, day: 3 },
    });

    core.G.cash = 1;
    const imported = core.parseSaveBackup(JSON.stringify(backup));
    expect(core.installSaveBackup(imported)).toBe(true);
    core.saveNow();

    const installed = window.localStorage.getItem(SAVE_KEY);
    expect(JSON.parse(installed).cash).toBe(123456);
    const reloaded = bootGame({ localStorage: { [SAVE_KEY]: installed } });
    expect(reloaded.G.cash).toBe(123456);
    expect(reloaded.G.week).toBe(7);
    expect(reloaded.G.day).toBe(3);
  });

  test("rejects unbranded, unsupported, and malformed backup files", () => {
    const core = bootGame();
    const valid = core.createSaveBackup();

    expect(() => core.parseSaveBackup("{")).toThrow("valid JSON");
    expect(() =>
      core.parseSaveBackup(JSON.stringify({ save: valid.save })),
    ).toThrow("format or version");
    expect(() =>
      core.parseSaveBackup(
        JSON.stringify({ ...valid, version: valid.version + 1 }),
      ),
    ).toThrow("format or version");
    expect(() =>
      core.parseSaveBackup(JSON.stringify({ ...valid, save: { v: 1 } })),
    ).toThrow("valid Penny Quest save");
  });

  test("settings exposes file-based export and import controls", () => {
    const core = bootGame();
    core.gsm.setState("settings");

    expect(document.querySelector("#set-export-save")).not.toBeNull();
    expect(document.querySelector("#set-import-save")).not.toBeNull();
    expect(document.querySelector("#set-import-file")).toMatchObject({
      type: "file",
      accept: ".json,application/json",
    });
  });
});

describe("hostile and malformed saves", () => {
  test("a save that is not an object does not throw", () => {
    for (const payload of ['"nope"', "42", "null", "[]", "{{{"]) {
      expect(() =>
        bootGame({ localStorage: { [SAVE_KEY]: payload } }),
      ).not.toThrow();
    }
  });

  test("garbage numeric fields fall back instead of poisoning state with NaN", () => {
    const core = bootWithSave({
      v: 1,
      cash: "not-a-number",
      week: NaN, // serializes to null
      debt: undefined,
      redPennies: "∞",
      lifetimeEarned: {},
      hype: [],
    });

    for (const key of [
      "cash",
      "week",
      "debt",
      "redPennies",
      "lifetimeEarned",
      "hype",
    ]) {
      expect(Number.isFinite(core.G[key])).toBe(true);
    }
    // Week must land on a real week, not 0 or NaN — the goal formula depends on it.
    expect(core.G.week).toBeGreaterThanOrEqual(1);
    expect(
      Number.isFinite(core.calculateWeeklyGoal(core.G.week, core.G.cash)),
    ).toBe(true);
  });

  test("negative money in a save cannot become negative debt or cash", () => {
    const core = bootWithSave({
      v: 1,
      debt: -99999,
      debtWeeks: -5,
      redPennies: -10,
      pipes: -3,
    });

    expect(core.G.debt).toBeGreaterThanOrEqual(0);
    expect(core.G.debtWeeks).toBeGreaterThanOrEqual(0);
    expect(core.G.pipes).toBeGreaterThanOrEqual(0);
  });

  test("a junk collection array drops bad entries instead of crashing", () => {
    const core = bootWithSave({
      v: 1,
      collection: [null, "penny", 42, {}, { value: "x" }, undefined],
    });

    // Entries that are not objects are dropped; the survivors are normalized.
    for (const p of core.G.collection) {
      expect(p).toBeTruthy();
      expect(typeof p).toBe("object");
      expect(Number.isFinite(p.collectedValue ?? p.value)).toBe(true);
      expect(p.grade && typeof p.grade.name).toBe("string");
    }
  });

  test("an oversized collection is capped at 400 entries", () => {
    const huge = Array.from({ length: 900 }, (_, i) => ({
      value: i + 1,
      year: 1990,
    }));
    const core = bootWithSave({ v: 1, collection: huge });
    expect(core.G.collection.length).toBeLessThanOrEqual(400);
  });

  test("duplicate crew worker ids in a save are made unique", () => {
    // Worker ids ARE lookup keys (workerById does `find(w => w.id === id)`), so
    // a save with colliding ids would make two monkeys resolve to one. Collection
    // pennies are only ever filtered by predicate, never keyed by id, so they are
    // deliberately not deduped — don't "fix" that.
    const core = bootWithSave({
      v: 1,
      crewUnlocked: true,
      pennyWorkers: Array.from({ length: 5 }, () => ({
        id: 1,
        packKey: "standard",
      })),
    });

    const ids = core.G.pennyWorkers.map((w) => w.id);
    expect(ids.length).toBe(5);
    expect(new Set(ids).size).toBe(5);
  });

  test("a contract with a non-object req is dropped, not loaded", () => {
    const core = bootWithSave({
      v: 1,
      contracts: [
        { id: "bad", title: "Bad", req: "not-an-object", count: 1 },
        { id: "alsobad", title: "Also", req: null, count: 1 },
      ],
    });
    // contractMatches() would throw on a string req — these must not survive load.
    for (const c of core.G.contracts) {
      expect(c.req && typeof c.req).toBe("object");
    }
  });

  test("a malformed sorting tray snapshot cannot poison the embedded puzzle", () => {
    const core = bootWithSave({
      v: 1,
      patternShift: {
        stamp: { bad: true },
        sessionId: "x".repeat(500),
        seed: Infinity,
        board: Array.from({ length: 49 }, () => 99),
        movesLeft: -40,
        round: "never",
        purchases: 9999,
      },
    });

    expect(core.G.patternShift.board).toEqual([]);
    expect(core.G.patternShift.movesLeft).toBe(0);
    expect(core.G.patternShift.round).toBe(1);
    expect(core.G.patternShift.purchases).toBe(99);
    expect(core.G.patternShift.sessionId.length).toBeLessThanOrEqual(96);
    expect(Number.isFinite(core.G.patternShift.seed)).toBe(true);
  });
});

describe("save-controlled strings are escaped, not executed", () => {
  test("escapeHtml neutralizes every HTML-significant character", () => {
    const core = bootGame();
    expect(core.escapeHtml(`<img src=x onerror="alert(1)">`)).toBe(
      "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;",
    );
    expect(core.escapeHtml("a & b")).toBe("a &amp; b");
    expect(core.escapeHtml("it's")).toBe("it&#39;s");
    // Non-strings must not blow up — saves can hold anything.
    expect(core.escapeHtml(null)).toBe("null");
    expect(core.escapeHtml(undefined)).toBe("undefined");
    expect(core.escapeHtml(123)).toBe("123");
  });

  test("a script payload smuggled through a save's penny year renders inert", () => {
    const payload = '<img src=x onerror="window.__pwned=1">';
    const core = bootWithSave({
      v: 1,
      collection: [{ id: "x", value: 10, year: payload, mint: payload }],
    });

    const saved = core.G.collection[0];
    // The value survives as data...
    expect(String(saved.year)).toContain("<img");
    // ...but escaping it makes it safe for the innerHTML sinks that render it.
    const rendered = core.escapeHtml(saved.year);
    expect(rendered).not.toContain("<img");
    expect(rendered).toContain("&lt;img");

    document.body.innerHTML = `<div>${rendered}</div>`;
    expect(document.querySelector("img")).toBeNull();
    expect(window.__pwned).toBeUndefined();
  });

  test("the live collection never exceeds what the save can hold", () => {
    // Regression: collectPenny/openPackBatch grew G.collection without bound while
    // saveNow() only persisted the first 400. Twenty batched packs left 1000
    // pennies on screen and 400 in the save — 600 vanished on the next reload.
    const core = bootGame();
    core.G.packs.standard = 20;
    core.G.energy = 100000;
    core.openPackBatch("standard", 20);

    const inMemory = core.G.collection.length;
    expect(inMemory).toBe(400);

    core.saveNow();
    const reloaded = bootGame({
      localStorage: { [SAVE_KEY]: window.localStorage.getItem(SAVE_KEY) },
    });

    // What you saw is what you keep.
    expect(reloaded.G.collection).toHaveLength(inMemory);
    const value = (list) =>
      list.reduce((sum, p) => sum + (p.collectedValue ?? p.value), 0);
    expect(value(reloaded.G.collection)).toBe(value(core.G.collection));
  });

  test("single-penny collecting also respects the cap", () => {
    const core = bootGame();
    for (const p of core.generateRoll(7, core.G.upgrades, "standard"))
      core.collectPenny(p);
    core.G.collection = new Array(399)
      .fill(null)
      .map((_, i) => ({ id: `x${i}`, value: 1, year: 1999 }));
    for (const p of core.generateRoll(9, core.G.upgrades, "standard"))
      core.collectPenny(p);
    expect(core.G.collection.length).toBeLessThanOrEqual(400);
  });
});
