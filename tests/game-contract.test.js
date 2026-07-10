const { readFileSync } = require("node:fs");
const { spawnSync } = require("node:child_process");
const { join } = require("node:path");

const root = join(__dirname, "..");
const gamePath = join(root, "game.js");

describe("game contract", () => {
  test("main browser script passes Node syntax validation", () => {
    const result = spawnSync(process.execPath, ["--check", gamePath], {
      cwd: root,
      encoding: "utf8",
    });

    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });

  test("five-week Raymond duel is wired into week-end progression", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("const RAYMOND_DUEL_INTERVAL = 5;");
    expect(source).toContain("const RAYMOND_DUEL_PICK_COUNT = 3;");
    expect(source).toContain("function shouldRunRaymondDuel()");
    expect(source).toContain("showRaymondDuel(endWeek)");
    expect(source).toContain("G.raymondDuelGoalMultiplier = 2;");
  });

  test("Raymond duel applies a one-week goal multiplier and then clears it", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toMatch(/calculateWeeklyGoal\(G\.week, G\.cash\) \* duelGoalMultiplier/);
    expect(source).toContain("G.raymondDuelGoalMultiplier = 1;");
    expect(source).toContain("raymondDuelLastWeek: G.raymondDuelLastWeek");
    expect(source).toContain("raymondDuelLastResult: G.raymondDuelLastResult");
  });

  test("market is available through the shop tab instead of the main tab row", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain('const TABS = ["COUNTER", "RUN", "OPEN", "COLLECTION", "SHOP", "CREW", "DEBT", "SETTINGS"];');
    expect(source).toContain('["market", "MARKET"]');
    expect(source).toContain('const marketPanel = marketPanelHtml("shop");');
  });

  test("achievement system defines the requested collection achievements", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("const ACHIEVEMENT_DEFS = {");
    expect(source).toContain('title: "Two Yachts Money !"');
    expect(source).toContain('title: "\\"Every penny your family has is mine\\""');
    expect(source).toContain('requirement: "Be in debt every other week until you have 5 debt weeks"');
    expect(source).toContain('title: "Monkey business"');
    expect(source).toContain('requirement: "Earn 1,000,000 pennies from penny monkeys"');
    expect(source).toContain('requirement: "Earn 2,000,000 pennies total"');
    expect(source).toContain('title: "EVERY PENNY"');
    expect(source).toContain('title: "Pack"');
    expect(source).toContain('title: "\\"I am teaching you \\" - Moron"');
    expect(source).toContain('title: "\\" I am cut throat I am from new york \\" - real thing an adult man told me"');
    expect(source).toContain('title: "RedShit Losers"');
  });

  test("achievement progress is persisted and exposed through the collection tab", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("achievements: G.achievements");
    expect(source).toContain("stats: G.stats");
    expect(source).toContain("G.achievements = normalizeAchievements(data.achievements);");
    expect(source).toContain("G.stats = normalizeStats(data.stats);");
    expect(source).toContain('["achievements", `ACHIEVEMENTS');
    expect(source).toContain("renderAchievementsInto(panel)");
  });

  test("pack achievement has pre-week-5 sample access and only counts early opens", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("function packSampleAvailable(key)");
    expect(source).toContain("G.week < 5");
    expect(source).toContain("G.stats.packSamplesClaimedThisRun[key] = true;");
    expect(source).toContain("if (G.week < 5) G.stats.packTypesOpenedThisRun[key] = true;");
  });

  test("pre-commit hook is project-owned and runs the Jest suite", () => {
    const hook = readFileSync(join(root, ".githooks/pre-commit"), "utf8");

    expect(hook).toContain("npm test");
  });

  test("Pennypedia discoveries are recorded, saved, loaded, and retained on reset", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("const PEDIA_CATALOG = [");
    expect(source).toContain("function recordPennypedia(penny)");
    expect(source).toContain("recordPennypedia(kept);");
    expect(source).toContain("pennypedia: G.pennypedia");
    expect(source).toContain("G.pennypedia = normalizePennypedia(data.pennypedia);");
    expect(source).toContain("Pennypedia and album tiers retained");
  });

  test("albums expose five permanent tiers and keep album state across run reset", () => {
    const source = readFileSync(gamePath, "utf8");

    for (const tier of ["Bronze", "Silver", "Gold", "Complete", "Insane"]) {
      expect(source).toContain(`name: "${tier}"`);
    }
    expect(source).toContain("G.albums = normalizeAlbums(G.albums);");
    expect(source).toContain("const tierMult = ALBUM_TIERS[tier - 1].reward;");
  });

  test("each run has three Raymond terms wired into strategic game effects", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("const RUN_TERM_DEFS = {");
    expect(source).toContain("while (picked.length < 3 && pool.length)");
    expect(source).toContain('runTermTotal("packCost", 1)');
    expect(source).toContain('runTermTotal("goal", 1)');
    expect(source).toContain('runTermTotal("volatility", 1)');
    expect(source).toContain("G.runTerms = rollRunTerms();");
  });

  test("pack mastery is permanent and improves pack-specific outcomes", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("const PACK_MASTERY_THRESHOLDS = [10, 50, 250, 1000];");
    expect(source).toContain("function recordPackOpen(key, announce)");
    expect(source).toContain("recordPackOpen(key, true);");
    expect(source).toContain("recordPackOpen(worker.packKey, false);");
    expect(source).toContain("packMastery: G.packMastery");
    expect(source).toContain('packMasteryLevel(penny.sourcePack || "standard")');
  });

  test("weekly Copper Draft offers three choices and stacks run perks", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("const COPPER_DRAFT_DEFS = {");
    expect(source).toContain("while (G.draftOffers.length < 3 && pool.length)");
    expect(source).toContain("function showCopperDraft(onDone)");
    expect(source).toContain("G.runPerks[key] += 1;");
    expect(source).toContain("G.draftPending = true;");
    expect(source).toContain("showCopperDraft(() => showCrewUnlockCutscene");
  });

  test("run terms and drafted build live on the dedicated Run screen", () => {
    const source = readFileSync(gamePath, "utf8");
    const counterMarkup = source.slice(source.indexOf('// ---- COUNTER screen ----'), source.indexOf('const TUTORIAL_STEPS'));

    expect(source).toContain('screensCtl.registerScreen("run"');
    expect(source).toContain('function renderRun()');
    expect(source).toContain('id="run-terms-panel"');
    expect(source).toContain('id="run-build-panel"');
    expect(source).toContain('id="run-mastery-panel"');
    expect(counterMarkup).not.toContain('id="run-terms"');
    expect(counterMarkup).not.toContain('id="run-build"');
  });
});
