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

  test("Raymond intro is reachable on first launch and every full restart", () => {
    const source = readFileSync(gamePath, "utf8");
    const fullRestart = source.slice(source.indexOf("function startOverAfterLoss()"), source.indexOf("const QUOTES"));

    expect(source).toContain('["menu", "intro"].concat(TABS.map(tabState), "lost")');
    expect(source).toContain('if (hasSave) { gsm.setState("counter"); return; }');
    expect(fullRestart).toContain('G.settings.tutorialSeen = false;');
    expect(fullRestart).toContain('gsm.setState("intro");');
    expect(fullRestart).toContain("startIntro();");
    expect(fullRestart).not.toContain('gsm.setState("counter");');
  });

  test("full restart clears permanent progress while run reset retains it", () => {
    const source = readFileSync(gamePath, "utf8");
    const runReset = source.slice(source.indexOf("function resetRun()"), source.indexOf("function startOverAfterLoss()"));
    const fullRestart = source.slice(source.indexOf("function startOverAfterLoss()"), source.indexOf("const QUOTES"));

    expect(runReset).toContain("G.albums = normalizeAlbums(G.albums);");
    expect(runReset).toContain("G.packMastery = normalizePackMastery(G.packMastery);");
    expect(fullRestart).toContain("G.albums = normalizeAlbums({});");
    expect(fullRestart).toContain("G.pennypedia = normalizePennypedia({});");
    expect(fullRestart).toContain("G.packMastery = normalizePackMastery({});");
    expect(fullRestart).toContain("G.packMasteryPoints = 0;");
    expect(fullRestart).toContain("G.achievements = normalizeAchievements({});");
    expect(fullRestart).toContain("G.stats = normalizeStats({});");
  });

  test("automated pack opening obeys fixed losses and unlock gates", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("const v = p.fixedValue ? baseValue");
    expect(source).toContain('|| !packUnlocked(worker.packKey))');
    expect(source).toContain('|| !packUnlocked(key)) return;');
    expect(source).toContain('|| !packUnlocked(packKey)) return;');
    expect(source).toContain("const red = Math.max(0, Math.floor(s.earned / WEEKLY_RED_EARN_RATE));");
  });

  test("save loading normalizes core state and legacy collection records", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("function finiteNumber(value, fallback = 0)");
    expect(source).toContain("function normalizePackInventory(value, fallback)");
    expect(source).toContain("function normalizeWeekStats(value)");
    expect(source).toContain("function normalizeSavedPenny(value, index)");
    expect(source).toContain("data.collection.map(normalizeSavedPenny).filter(Boolean).slice(0, 400)");
    expect(source).toContain("while (usedIds.has(id)) id += 1;");
  });

  test("lawsuit overdrafts become debt without negative payments", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("const cashDeficit = Math.max(0, -G.cash);");
    expect(source).toContain("if (cashDeficit > 0) G.cash = 0;");
    expect(source).toContain("const shortfall = owed - cut + cashDeficit;");
    expect(source).toContain('return `${safe < 0 ? "-" : ""}$${(Math.abs(safe) / 100).toFixed(2)}`;');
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

    expect(source).toContain('const TABS = ["COUNTER", "TREE", "OPEN", "COLLECTION", "SHOP", "CREW", "DEBT", "SETTINGS"];');
    expect(source).toContain('["market", "MARKET"]');
    expect(source).toContain('const marketPanel = marketPanelHtml("shop");');
  });

  test("market summaries show persisted red or green weekly percentage changes", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("function marketChangeSummary(");
    expect(source).toContain('label: week === 1 ? "SINCE START" : "SINCE LAST WEEK"');
    expect(source).toContain('class="chip market-change ${change.direction}"');
    expect(source).toContain("marketWeekStartHype: G.marketWeekStartHype");
    expect(source).toContain("G.marketWeekStartHype = G.hype;");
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

  test("pre-commit hook is project-owned and runs tests plus the dist build", () => {
    const hook = readFileSync(join(root, ".githooks/pre-commit"), "utf8");
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

    // The hook delegates to the `precommit` script so the enforced checks live
    // in one place (package.json), and that script must run both the Jest suite
    // and the static bundle build.
    expect(hook).toContain("npm run precommit");
    expect(pkg.scripts.precommit).toContain("npm test");
    expect(pkg.scripts.precommit).toContain("npm run build");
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

  test("new certified and lawsuit distributions are goal-aware and bounded", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain('name: "LAW SUIT PACK"');
    expect(source).toContain('unlockWeek: 4');
    expect(source).toContain("function certifiedRollTarget(rollSeed)");
    expect(source).toContain("Math.round(weeklyRent() * 0.01)");
    expect(source).toContain("function lawsuitRollTarget(rollSeed)");
    expect(source).toContain("const minimum = -0.4 * goal;");
    expect(source).toContain("const maximum = 5 * goal;");
    expect(source).toContain("if (penny.fixedValue)");
  });

  test("spendable pack mastery tree drives bundled and automated pack opening", () => {
    const source = readFileSync(gamePath, "utf8");

    for (const name of ["RUBBER BANDS", "BOX", "UBER FOR COPPER", "AMAZON FOR COPPER", "COPPER IS HIS GOD !!!"]) {
      expect(source).toContain(`name: "${name}"`);
    }
    expect(source).toContain("G.packMasteryPoints += 1;");
    expect(source).toContain("function buyPackMasteryUpgrade(key)");
    expect(source).toContain("function openPackBatch(packKey, requested)");
    expect(source).toContain("Math.floor(G.energy / pk.energy)");
    expect(source).toContain("function processPackMasteryDaily()");
    expect(source).toContain('class="chip chip-packs"');
  });

  test("collection pack lab spends mastery points on a selected pack", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain('["pack-mastery", `PACK MASTERY (${G.packMasteryPoints} MP)`]');
    expect(source).toContain("function renderPackMasteryInto(root)");
    expect(source).toContain("function trainSelectedPack(key)");
    expect(source).toContain("packMasteryInvestments: G.packMasteryInvestments");
    expect(source).toContain("return earnedPackMasteryLevel(key) + packMasteryInvestmentLevel(key);");
    expect(source).toContain('id="train-selected-pack"');
  });

  test("collection sections render as a side navigation workspace", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain('class="collection-workspace"');
    expect(source).toContain('class="collection-sidebar pixel-border"');
    expect(source).toContain('class="collection-side-tabs"');
    expect(source).toContain('class="collection-panel"');
    expect(source).toContain('b.className = collectionTab === key ? "active" : "";');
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

  test("run systems live in a categorized unlock Tree screen", () => {
    const source = readFileSync(gamePath, "utf8");
    const counterMarkup = source.slice(source.indexOf('// ---- COUNTER screen ----'), source.indexOf('const TUTORIAL_STEPS'));

    expect(source).toContain('screensCtl.registerScreen("run"');
    expect(source).toContain('function renderTree()');
    expect(source).toContain('class="tree-workspace"');
    expect(source).toContain('id="tree-category-tabs"');
    expect(source).toContain('id="tree-category-panel"');
    expect(source).toContain('function renderSupplyTree(root)');
    expect(source).toContain('function renderMasteryTree(root)');
    expect(counterMarkup).not.toContain('id="run-terms"');
    expect(counterMarkup).not.toContain('id="run-build"');
  });
});
