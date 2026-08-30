/** Guards source composition and the public headless API exposed by game.js. */
const { readFileSync } = require("node:fs");
const { spawnSync } = require("node:child_process");
const { join } = require("node:path");

const root = join(__dirname, "..");
const gamePath = join(root, "game.js");
const indexPath = join(root, "index.html");

// Source-contract assertions care about tokens and ordering, not a formatter's
// choice to wrap an expression. Collapse whitespace before comparing snippets
// that legitimately span multiple lines.
function compactSource(source) {
  return source
    .replace(/\s+/g, "")
    .replace(/,([)\]}])/g, "$1")
    .trim();
}

describe("game contract", () => {
  test("main browser script passes Node syntax validation", () => {
    const result = spawnSync(process.execPath, ["--check", gamePath], {
      cwd: root,
      encoding: "utf8",
    });

    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });

  test("gameplay ambient rotation includes RedChip Is A Bad Company", () => {
    const source = readFileSync(gamePath, "utf8");
    const audio = readFileSync(
      join(root, "assets", "audio", "RedChip_Is_A_BAD_COMPANY.mp3"),
    );

    expect(source).toContain(
      'const REDCHIP_GAMEPLAY_TRACK = "assets/audio/RedChip_Is_A_BAD_COMPANY.mp3"',
    );
    expect(source).toContain(
      "const AMBIENT_MUSIC_TRACKS = [...MENU_MUSIC_TRACKS, REDCHIP_GAMEPLAY_TRACK]",
    );
    expect(source).toContain(
      'return state === "menu" ? MENU_MUSIC_TRACKS : AMBIENT_MUSIC_TRACKS',
    );
    expect(source).toContain("playNextAmbientTrack(to)");
    expect(source).toContain(
      'to === "menu" && activeAmbientTrack === REDCHIP_GAMEPLAY_TRACK',
    );
    expect(source).toContain("const AMBIENT_SILENCE_CHANCE = 0.25");
    expect(source).toContain("const AMBIENT_SILENCE_MS = 50_000");
    expect(source).toContain(
      "playCutsceneMusic(track, { loop: false, onEnded: scheduleNextAmbientTrack })",
    );
    expect(audio.length).toBeGreaterThan(0);
  });

  test("Raymond intro is reachable on first launch and every full restart", () => {
    const source = readFileSync(gamePath, "utf8");
    const fullRestart = source.slice(
      source.indexOf("function startOverAfterLoss()"),
      source.indexOf("const QUOTES"),
    );

    expect(source).toContain(
      '["menu", "intro", "open", "duel"].concat(TABS.map((tab) => tab.state), "lost")',
    );
    expect(compactSource(source)).toContain(
      compactSource(
        'if (G.openRoll && G.openRoll.phase !== "done") { gsm.setState("open"); return; }',
      ),
    );
    expect(fullRestart).toContain("G.settings.tutorialSeen = false;");
    expect(fullRestart).toContain('gsm.setState("intro");');
    expect(fullRestart).toContain("startIntro();");
    expect(fullRestart).not.toContain('gsm.setState("counter");');
  });

  test("first service-worker claim does not trigger an update reload", () => {
    const source = readFileSync(indexPath, "utf8");

    expect(source).toContain(
      "let controllerWasPresent = !!navigator.serviceWorker.controller;",
    );
    expect(source).toContain("if (!controllerWasPresent) {");
    expect(source).toContain("controllerWasPresent = true;");
  });

  test("opening Raymond cutscene has a right-aligned full skip", () => {
    const source = readFileSync(gamePath, "utf8");
    const intro = source.slice(
      source.indexOf("// ---- INTRO overlay"),
      source.indexOf("const CREW_UNLOCK_CUTSCENE"),
    );

    expect(intro).toContain("function skipIntro()");
    expect(intro).toContain("tw.close();");
    expect(intro).toContain('id="intro-skip"');
    expect(intro).toContain("SKIP CUTSCENE");
    expect(intro).toContain("margin-left:auto");
    expect(intro).toContain(
      's.el.querySelector("#intro-skip").addEventListener("click", skipIntro);',
    );

    // renderIntro() re-runs on every revealed character. A button rebuilt in that
    // path is destroyed between mousedown and mouseup, so the browser never emits
    // a click and the button only works once the line has finished typing. SKIP,
    // and the advance/yes/no controls, must all live in the static markup and be
    // wired once, in create() — renderIntro() may only toggle them.
    expect(intro).toContain('id="intro-advance"');
    expect(intro).toContain('id="intro-yes"');
    expect(intro).toContain('id="intro-no"');
    expect(intro).toContain(
      's.el.querySelector("#intro-advance").addEventListener("click"',
    );
    expect(intro).toContain(
      's.el.querySelector("#intro-yes").addEventListener("click"',
    );
    const render = intro.slice(intro.indexOf("function renderIntro()"));
    expect(render).not.toContain("intro-skip");
    expect(render).not.toContain('createElement("button")');
    expect(render).not.toContain('el.querySelector("#intro-actions")');
    expect(render).toContain('el.querySelector("#intro-advance")');
  });

  test("full restart clears permanent progress while run reset retains it", () => {
    const source = readFileSync(gamePath, "utf8");
    const runReset = source.slice(
      source.indexOf("function resetRun()"),
      source.indexOf("function startOverAfterLoss()"),
    );
    const fullRestart = source.slice(
      source.indexOf("function startOverAfterLoss()"),
      source.indexOf("const QUOTES"),
    );

    expect(runReset).toContain("G.albums = normalizeAlbums(G.albums);");
    expect(runReset).toContain(
      "G.packMastery = normalizePackMastery(G.packMastery);",
    );
    expect(fullRestart).toContain("G.albums = normalizeAlbums({});");
    expect(fullRestart).toContain("G.pennypedia = normalizePennypedia({});");
    expect(fullRestart).toContain("G.packMastery = normalizePackMastery({});");
    expect(fullRestart).toContain("G.packMasteryPoints = 0;");
    expect(fullRestart).toContain(
      "G.achievements = normalizeAchievements({});",
    );
    expect(fullRestart).toContain("G.stats = normalizeStats({});");
  });

  test("automated pack opening obeys fixed losses and unlock gates", () => {
    const source = readFileSync(gamePath, "utf8");
    const compact = compactSource(source);

    expect(source).toContain("const v = (p.fixedValue || p.isRed) ? baseValue");
    expect(compact).toContain(
      compactSource("|| !packUnlocked(worker.packKey))"),
    );
    expect(compact).toContain(compactSource("|| !packUnlocked(key)) return;"));
    expect(compact).toContain(
      compactSource("|| !packUnlocked(packKey)) return;"),
    );
    expect(source).toContain(
      "const earnedRed = Math.max(0, Math.floor(s.earned / WEEKLY_RED_EARN_RATE));",
    );
  });

  test("save loading normalizes core state and legacy collection records", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("function finiteNumber(value, fallback = 0)");
    expect(source).toContain(
      "function normalizePackInventory(value, fallback)",
    );
    expect(source).toContain("function normalizeWeekStats(value)");
    expect(source).toContain("function normalizeSavedPenny(value, index)");
    expect(compactSource(source)).toContain(
      compactSource(
        "data.collection.map(normalizeSavedPenny).filter(Boolean).slice(0, COLLECTION_MAX)",
      ),
    );
    expect(source).toContain("while (usedIds.has(id)) id += 1;");
  });

  test("lawsuit overdrafts become debt without negative payments", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("const cashDeficit = Math.max(0, -G.cash);");
    expect(source).toContain("if (cashDeficit > 0) G.cash = 0;");
    expect(source).toContain("const shortfall = owed - cut + cashDeficit;");
    expect(source).toContain(
      'return `${safe < 0 ? "-" : ""}$${(Math.abs(safe) / 100).toFixed(2)}`;',
    );
  });

  test("five-week Raymond duel is wired into week-end progression", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("const RAYMOND_DUEL_INTERVAL = 9;");
    expect(source).toContain("const RAYMOND_DUEL_PICK_COUNT = 3;");
    expect(source).toContain("function shouldRunRaymondDuel()");
    expect(source).toContain("showRaymondDuel(endWeek)");
    expect(source).toContain("G.raymondDuelGoalMultiplier = 2;");
  });

  test("multiplayer Raymond duels are backed by per-lobby Durable Objects", () => {
    const source = readFileSync(gamePath, "utf8");
    const worker = readFileSync(
      join(root, "worker", "raymond-duel.js"),
      "utf8",
    );
    const routes = readFileSync(join(root, "worker", "index.js"), "utf8");
    const wrangler = readFileSync(join(root, "wrangler.toml"), "utf8");

    expect(worker).toContain(
      "export class RaymondDuelLobby extends DurableObject",
    );
    expect(worker).toContain(
      "export class RaymondDuelMatchmaker extends DurableObject",
    );
    expect(worker).toContain("const ROUNDS_TO_WIN = 2;");
    expect(worker).toContain('visibility === "public" ? "public" : "private"');
    expect(worker).toContain("this.env.RAYMOND_DUELS.getByName");
    expect(worker).toContain("roundHistory");
    expect(worker).toContain("opponentPicks");
    expect(worker).toContain("this.ctx.acceptWebSocket(server)");
    expect(worker).toContain("already locked by your opponent");
    expect(worker).toContain("round.number !== roundNumber");
    expect(routes).toContain('url.pathname.startsWith("/api/duels")');
    expect(routes).toContain('parts[3] === "leave"');
    expect(routes).toContain("payload.roundNumber");
    expect(wrangler).toContain('name = "RAYMOND_DUELS"');
    expect(wrangler).toContain(
      'new_sqlite_classes = ["RaymondDuelLobby", "RaymondDuelMatchmaker"]',
    );
    const tabs = source.slice(
      source.indexOf("const TABS = ["),
      source.indexOf("const tabIsActive"),
    );
    expect(tabs).not.toContain('state: "duel"');
    expect(source).toContain('id="menu-duel"');
    expect(source).toContain("YOU PICKED");
    expect(source).toContain("pastRound.yourTotal");
    expect(source).toContain("connectMultiplayerDuelSocket");
    expect(source).toContain("opponentPicks.has(pack.index)");
    expect(compactSource(source)).toContain(
      compactSource("roundNumber, picks"),
    );
    expect(source).toContain("multiplayerDuel.submitting");
    expect(source).toContain("return `${DUEL_API}${path}`;");
    expect(source).not.toContain(":8787${DUEL_API}");
  });

  test("Raymond duel persists its one-week goal multiplier through recalculation", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("function calculateCurrentWeeklyGoal()");
    expect(source).toContain("const nextDuelGoalMultiplier");
    expect(source).toContain("G.weeklyGoal = calculateCurrentWeeklyGoal();");
    expect(source).toContain("raymondDuelLastWeek: G.raymondDuelLastWeek");
    expect(source).toContain(
      "raymondDuelPendingWeek: G.raymondDuelPendingWeek",
    );
    expect(source).toContain("raymondDuelLastResult: G.raymondDuelLastResult");
  });

  test("market is available through the shop tab instead of the main tab row", () => {
    const source = readFileSync(gamePath, "utf8");
    const tabs = source.slice(
      source.indexOf("const TABS = ["),
      source.indexOf("const tabIsActive"),
    );

    expect(tabs).not.toContain('state: "market"');
    expect(tabs).toMatch(
      /\{\s*id: "shop", state: "shop", key: "tab\.shop"[^}]*\}/,
    );
    expect(source).toContain('state === "counter" && gsm.is("open")');
    expect(source).toContain('["market", "MARKET"]');
    expect(source).toContain('const marketPanel = marketPanelHtml("shop");');
  });

  test("market summaries show persisted red or green weekly percentage changes", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("function marketChangeSummary(");
    expect(source).toContain(
      'label: week === 1 ? "SINCE START" : "SINCE LAST WEEK"',
    );
    expect(source).toContain('class="chip market-change ${change.direction}"');
    expect(source).toContain("marketWeekStartHype: G.marketWeekStartHype");
    expect(source).toContain("G.marketWeekStartHype = G.hype;");
  });

  test("achievement system defines the requested collection achievements", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("const ACHIEVEMENT_DEFS = {");
    expect(source).toContain('title: "Two Yachts Money !"');
    expect(source).toContain('"Every penny your family has is mine"');
    expect(source).toContain(
      'requirement: "Be in debt every other week until you have 5 debt weeks"',
    );
    expect(source).toContain('title: "Monkey business"');
    expect(source).toContain(
      'requirement: "Earn 1,000,000 pennies from penny monkeys"',
    );
    expect(source).toContain('requirement: "Earn 2,000,000 pennies total"');
    expect(source).toContain('title: "EVERY PENNY"');
    expect(source).toContain('title: "Pack"');
    expect(source).toContain('"I am teaching you " - Moron');
    expect(source).toContain(
      '" I am cut throat I am from new york " - real thing an adult man told me',
    );
    expect(source).toContain('title: "RedShit Losers"');
  });

  test("achievement progress is persisted and exposed through the collection tab", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("achievements: G.achievements");
    expect(source).toContain("stats: G.stats");
    expect(source).toContain(
      "G.achievements = normalizeAchievements(data.achievements);",
    );
    expect(source).toContain("G.stats = normalizeStats(data.stats);");
    expect(compactSource(source)).toContain(
      compactSource('[ "achievements", `${t("col.achievements")}'),
    );
    expect(source).toContain("renderAchievementsInto(panel)");
  });

  test("free samples are gated on the pack being unlocked, and pack opens count all run", () => {
    const source = readFileSync(gamePath, "utf8");

    // A sample is the reward for unlocking a tier, so it must never be offered
    // for a locked pack, and it is claimable once per pack per run.
    expect(source).toContain("function packSampleAvailable(key)");
    expect(source).toContain(
      "if (!PACKS[key] || !packUnlocked(key)) return false;",
    );
    expect(source).toContain("G.stats.packSamplesClaimedThisRun[key] = true;");

    // The Pack achievement counts opens at any week: late tiers (Estate wk5,
    // CEO wk6, Auction wk7, Lawsuit wk8) unlock after the old week-5 cutoff and
    // would otherwise be uncountable.
    expect(source).not.toContain(
      "if (G.week < 5) G.stats.packTypesOpenedThisRun[key] = true;",
    );
    expect(source).toContain("G.stats.packTypesOpenedThisRun[key] = true;");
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
    expect(source).toContain(
      "G.pennypedia = normalizePennypedia(data.pennypedia);",
    );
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

    expect(source).toContain(
      "const PACK_MASTERY_THRESHOLDS = [10, 50, 250, 1000];",
    );
    expect(source).toContain("function recordPackOpen(key, announce)");
    expect(source).toContain("recordPackOpen(key, true);");
    expect(source).toContain("recordPackOpen(worker.packKey, false);");
    expect(source).toContain("packMastery: G.packMastery");
    expect(source).toContain(
      'packMasteryLevel(penny.sourcePack || "standard")',
    );
  });

  test("new certified and lawsuit distributions are goal-aware and bounded", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain('name: "LAW SUIT PACK"');
    expect(source).toContain("function certifiedRollTarget(rollSeed)");
    // Certified scales off the goal at both ends, like LAW SUIT. An absolute
    // ceiling made the pack unwinnable and then perfectly flat late-game.
    expect(source).toContain("const CERTIFIED_GOAL_MIN");
    expect(source).toContain("const CERTIFIED_GOAL_MAX");
    expect(source).toContain("CERTIFIED_GOAL_MAX * goal");
    expect(source).toContain("function lawsuitRollTarget(rollSeed)");
    expect(source).toContain("const minimum = LAWSUIT_GOAL_MIN * goal;");
    expect(source).toContain("const maximum = LAWSUIT_GOAL_MAX * goal;");
    expect(source).toContain("Math.pow(rng.random(), LAWSUIT_CURVE)");
    expect(source).toContain("if (penny.fixedValue)");
  });

  test("spendable pack mastery tree drives bundled and automated pack opening", () => {
    const source = readFileSync(gamePath, "utf8");

    for (const name of [
      "RUBBER BANDS",
      "BOX",
      "UBER FOR COPPER",
      "AMAZON FOR COPPER",
      "COPPER IS HIS GOD !!!",
    ]) {
      expect(source).toContain(`name: "${name}"`);
    }
    expect(source).toContain(
      "G.packMasteryPoints += 1 + bonusMasteryPoints();",
    );
    expect(source).toContain("function buyPackMasteryUpgrade(key)");
    expect(source).toContain("function openPackBatch(packKey, requested)");
    expect(source).toContain("Math.floor(G.energy / packEnergyCost(key))");
    expect(source).toContain("function processPackMasteryDaily()");
    expect(source).toContain('class="chip chip-packs"');
  });

  test("rubber bands are a passive pack save, not a second open button", () => {
    const source = readFileSync(gamePath, "utf8");

    // The save chance rides on the ordinary crack instead of getting its own
    // button, so BAND OPEN must stay gone from the counter.
    expect(source).not.toContain('id="btn-box-open"');
    expect(source).not.toContain('id="btn-buy-box"');
    expect(source).not.toContain("function buyPackBox(key)");
    expect(source).not.toContain("BAND OPEN");
    expect(source).toContain("function consumePack(key)");
    expect(source).toContain("function packSaveChance()");
    expect(source).toContain("const RUBBER_BAND_SAVE_CHANCE = 0.08;");

    // Both open paths spend packs through the one helper that can save them.
    const crackRoll = source.slice(
      source.indexOf("function crackRoll(packKey)"),
      source.indexOf("function collectWorkerPenny(p, worker)"),
    );
    expect(crackRoll).toContain("const saved = consumePack(key);");
    const batchOpen = source.slice(
      source.indexOf("function openPackBatch(packKey, requested)"),
      source.indexOf("function copperGodOpen(key)"),
    );
    expect(batchOpen).toContain("if (consumePack(key)) saved += 1;");
    expect(source).not.toContain("G.packs[key] -= 1;");

    // The owned count gets its own badge on the pack card.
    expect(source).toContain('id="pack-owned"');
  });

  test("mastery upgrade prices route through the escalating cost helper", () => {
    const source = readFileSync(gamePath, "utf8");
    expect(source).toContain("function masteryUpgradeCost(key)");

    // A stale `def.cost` read would quote the base price forever, so the buy path
    // and the tree label must both ask the helper.
    const buy = source.slice(
      source.indexOf("function buyPackMasteryUpgrade(key)"),
      source.indexOf("function normalizeRunPerks(value)"),
    );
    expect(buy).toContain("const mpCost = masteryUpgradeCost(key);");
    expect(buy).not.toContain("def.cost");

    const tree = source.slice(
      source.indexOf("function renderMasteryTree(root, only, header)"),
      source.indexOf("function renderClauseTree(root)"),
    );
    expect(tree).toContain("const mpCost = masteryUpgradeCost(key);");
    expect(tree).not.toContain("def.cost");
  });

  test("collection pack lab spends mastery points on a selected pack", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain(
      '["pack-mastery", `${t("col.packMastery")} (${G.packMasteryPoints} MP)`]',
    );
    expect(source).toContain("function renderPackMasteryInto(root)");
    expect(source).toContain("function trainSelectedPack(key)");
    expect(source).toContain("function packTrainingCost(key, level)");
    expect(source).toContain(
      'pack.currency === "red" ? pack.cost * CASH_OUT_RATE : pack.cost',
    );
    expect(source).toContain(
      "packMasteryInvestments: G.packMasteryInvestments",
    );
    expect(source).toContain(
      "return earnedPackMasteryLevel(key) + packMasteryInvestmentLevel(key);",
    );
    expect(source).toContain('id="train-selected-pack"');
  });

  test("collection sections render as a side navigation workspace", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain('class="collection-workspace"');
    expect(source).toContain('class="collection-sidebar pixel-border"');
    expect(source).toContain('class="collection-side-tabs"');
    expect(source).toContain('class="collection-panel"');
    expect(source).toContain(
      'b.className = collectionTab === key ? "active" : "";',
    );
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
    const counterMarkup = source.slice(
      source.indexOf("// ---- COUNTER screen ----"),
      source.indexOf("const TUTORIAL_STEPS"),
    );

    expect(source).toContain('screensCtl.registerScreen("run"');
    expect(source).toContain("function renderTree()");
    expect(source).toContain('class="tree-workspace"');
    expect(source).toContain('id="tree-category-tabs"');
    expect(source).toContain('id="tree-category-panel"');
    expect(source).toContain("function renderSupplyTree(root)");
    expect(source).toContain("function renderMasteryTree(root, only, header)");
    expect(counterMarkup).not.toContain('id="run-terms"');
    expect(counterMarkup).not.toContain('id="run-build"');
  });

  describe("mastery branches render as trees, not straight lines", () => {
    const source = readFileSync(gamePath, "utf8");
    const block = source.slice(
      source.indexOf("const PACK_MASTERY_UPGRADES = {"),
    );
    const defs = [
      ...block
        .slice(0, block.indexOf("\n};"))
        .matchAll(/^\s{2}(\w+): \{\n([\s\S]*?)^\s{2}\},$/gm),
    ].map(([, key, body]) => {
      const pick = (re) => (body.match(re) || [])[1];
      const all = pick(/requiresAll: \[([^\]]+)\]/);
      return {
        key,
        tier: pick(/tier: "([^"]+)"/),
        branch: pick(/branch: "([^"]+)"/) || "automation",
        requires: all
          ? all
              .split(",")
              .map((s) => s.trim().replace(/"/g, ""))
              .filter(Boolean)
          : [pick(/requires: "([^"]+)"/)].filter(Boolean),
      };
    });
    const byKey = Object.fromEntries(defs.map((d) => [d.key, d]));
    const lane = (tier) => tier[0];
    const depth = (tier) => Number(tier.split(".")[1] || 1);

    test("every branch is reachable from a tree tab", () => {
      // A branch with no tab renders nowhere — the bug that hid the market tree.
      const tabbed = [
        ...source.matchAll(/renderMasteryTree\(\s*panel,\s*\[([^\]]+)\]/g),
      ].flatMap(([, list]) =>
        list
          .split(",")
          .map((s) => s.trim().replace(/"/g, ""))
          .filter(Boolean),
      );
      expect(new Set(tabbed)).toEqual(new Set(defs.map((d) => d.branch)));
    });

    test("prerequisites never point at a missing or self node", () => {
      for (const def of defs) {
        expect(def.requires).not.toContain(def.key);
        for (const req of def.requires) expect(byKey[req]).toBeDefined();
      }
    });

    test("a single-prerequisite node stays in its own lane, one row up", () => {
      // Zigzagging letters (A -> B -> A.2) is what collapsed these into a line.
      for (const def of defs.filter((d) => d.requires.length === 1 && d.tier)) {
        const parent = byKey[def.requires[0]];
        if (!parent.tier || depth(def.tier) === 1) continue; // row-1 nodes fan out to open a lane
        expect({
          node: def.tier,
          parent: parent.tier,
          lane: lane(parent.tier),
        }).toEqual({
          node: def.tier,
          parent: parent.tier,
          lane: lane(def.tier),
        });
      }
    });

    test("each branch forks instead of forming one chain", () => {
      for (const branch of new Set(defs.map((d) => d.branch))) {
        const nodes = defs.filter((d) => d.branch === branch);
        if (nodes.length < 3) continue;
        const kids = {};
        for (const def of nodes) {
          if (def.requires.length === 1)
            kids[def.requires[0]] = (kids[def.requires[0]] || 0) + 1;
        }
        const lanes = new Set(nodes.map((d) => d.tier && lane(d.tier)));
        expect({
          branch,
          forks: Object.values(kids).some((n) => n > 1) || lanes.size > 1,
        }).toEqual({ branch, forks: true });
      }
    });
  });

  test("saved contracts are normalized and their strings are escaped at render", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("function normalizeContracts(value, index)");
    expect(source).toContain("function normalizeContractStats(value)");
    expect(source).toContain("function normalizeContractReward(value)");
    // req drives contractMatches(); a non-object entry must be dropped.
    expect(source).toContain(
      'if (!raw.req || typeof raw.req !== "object") return null;',
    );
    expect(source).toContain(
      "G.contracts = normalizeContracts(data.contracts);",
    );
    expect(source).toContain(
      "G.contractStats = normalizeContractStats(data.contractStats);",
    );
    // Save-controlled title + id must be escaped into innerHTML / attributes.
    expect(source).toContain("${escapeHtml(contract.title)}");
    expect(source).toContain('data-contract="${escapeHtml(contract.id)}"');
  });

  test("contract and achievement progress bars guard divide-by-zero / NaN", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain(
      "const count = Math.max(1, finiteNumber(contract.count, 1));",
    );
    expect(source).toContain(
      "const pct = Math.max(0, Math.min(100, (have / count) * 100));",
    );
    expect(source).toContain(
      "const target = finiteNumber(progress.target, 0);",
    );
    expect(compactSource(source)).toContain(
      compactSource(
        "target > 0 ? Math.max(0, Math.min(100, (progress.value / target) * 100))",
      ),
    );
  });

  test("penny year/mint sinks are escaped on the live penny face and roll summary", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("<div>${escapeHtml(p.year)}</div>");
    expect(source).toContain('${escapeHtml(p.mint || "•")}');
    expect(source).toContain(
      '${escapeHtml(t("summary.best"))}</span><b>${escapeHtml(b.best.year)}',
    );
    expect(source).toContain(
      "const foundAt = finiteNumber(entry.firstFoundAt, 0);",
    );
  });

  test("red pennies scale in value and read the same for player and crew", () => {
    const source = readFileSync(gamePath, "utf8");

    // Toast advertises the real (scaled) value, not a flat $1.
    expect(source).toContain(
      "RED PENNY! Worth ${fmt$(v)} — and Raymond can't take these.",
    );
    // Crew reds scale like a hand-collected red without the worker bonus stacked on.
    expect(source).toContain(
      "const v = (p.fixedValue || p.isRed) ? baseValue : Math.max(1, Math.round(baseValue * (1 + (up.workerValue || 0)) * monkeyLuckWorkerValueMult()));",
    );
  });

  test("lawsuit losses cannot drag lifetime totals below crossed thresholds", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("G.lifetimeEarned += Math.max(0, v);");
    expect(source).toContain("G.stats.totalEarnedCents += Math.max(0, v);");
    expect(source).toContain("G.stats.crewEarnedCents += Math.max(0, v);");
  });

  test("debt loss streak cannot be dodged by a mid-week cash payoff", () => {
    const source = readFileSync(gamePath, "utf8");
    const payDebt = source.slice(
      source.indexOf("function payDebtWithCash()"),
      source.indexOf("function bailOutCost()"),
    );

    // endWeek is the sole authority on debtWeeks; the cash payoff must not zero it.
    expect(payDebt).toContain("if (G.debt < 1) G.debt = 0;");
    expect(payDebt).not.toContain("G.debtWeeks = 0");
  });

  test("auto-buy and counter render guard against bad pack data", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain(
      "if (!(cost > 0) || !(packEnergyCost(key) > 0)) return;",
    );
    expect(source).toContain(
      'if (!avail.includes(selPack)) selPack = avail[0] || "standard";',
    );
    expect(source).toContain("const pk = PACKS[selPack] || PACKS.standard;");
  });

  test("energy costs and pack-type tracking stay consistent across open paths", () => {
    const source = readFileSync(gamePath, "utf8");
    const compact = compactSource(source);
    const crew = source.slice(
      source.indexOf("function processPennyCrew()"),
      source.indexOf("function recoverPennyWorkers()"),
    );
    const workerDrink = source.slice(
      source.indexOf("function buyWorkerDrink(id)"),
      source.indexOf("// ---- DEBT screen"),
    );
    const copperGod = source.slice(
      source.indexOf("function copperGodOpen(key)"),
      source.indexOf("function processPackMasteryDaily()"),
    );

    expect(source).toContain("energy: COPPER_GOLD_ENERGY");
    expect(compact).toContain(
      compactSource(
        'name: "ESTATE JAR", cost: 250, currency: "cash", size: 25, energy: 10',
      ),
    );
    expect(source).toContain("function minimumOwnedPackEnergy()");
    expect(source).toContain("G.energy < minimumOwnedPackEnergy()");
    expect(source).toContain(
      "Cracking a Copper Gold roll costs <b>${COPPER_GOLD_ENERGY}",
    );
    expect(crew).toContain("worker.energy -= energy;");
    expect(crew).toContain("const cost = workerPackCost(worker.packKey);");
    expect(crew).toContain(
      "G.stats.packTypesOpenedThisRun[worker.packKey] = true;",
    );
    expect(workerDrink).toContain("const maxEnergy = workerMaxEnergy();");
    expect(workerDrink).not.toContain("Math.min(WORKER_MAX_ENERGY");
    expect(copperGod).toContain(
      'if (G.openRoll && G.openRoll.phase !== "done") return;',
    );
  });

  test("batch opening settles collection work and notifications once", () => {
    const source = readFileSync(gamePath, "utf8");
    const batchOpen = source.slice(
      source.indexOf("function openPackBatch(packKey, requested)"),
      source.indexOf("function copperGodOpen(key)"),
    );

    expect(source).toContain("function collectPenny(p, batch = null)");
    expect(batchOpen).toContain(
      "const batch = { collected: [], setDeltas: [], red: 0, pipes: 0 };",
    );
    expect(batchOpen).toContain(
      "G.collection.unshift(...batch.collected.reverse());",
    );
    expect(batchOpen).toContain(
      "collectionModel.applyDelta(G.setCounts, batch.setDeltas)",
    );
    expect(
      (batchOpen.match(/refreshAlbumCompletion\(true\)/g) || []).length,
    ).toBe(1);
    expect((batchOpen.match(/checkAchievements\(true\)/g) || []).length).toBe(
      1,
    );
    expect((batchOpen.match(/toast\(/g) || []).length).toBe(1);
  });

  test("crew settlement batches collection-wide work at end day", () => {
    const source = readFileSync(gamePath, "utf8");
    const crew = source.slice(
      source.indexOf("function processPennyCrew()"),
      source.indexOf("function recoverPennyWorkers()"),
    );

    expect(crew).toContain("const batch = { collected: [], setDeltas: [] };");
    expect(crew).toContain("collectWorkerPenny(penny, worker, batch)");
    expect(crew).toContain(
      "G.collection.unshift(...batch.collected.reverse());",
    );
    expect(crew).toContain(
      "collectionModel.applyDelta(G.setCounts, batch.setDeltas)",
    );
    expect((crew.match(/refreshAlbumCompletion\(true\)/g) || []).length).toBe(
      1,
    );
    expect((crew.match(/checkAchievements\(true\)/g) || []).length).toBe(1);
  });

  test("industry tree previews every node before the crew unlock", () => {
    const source = readFileSync(gamePath, "utf8");
    const industryTree = source.slice(
      source.indexOf("function renderIndustryTree(root)"),
      source.indexOf("function renderMasteryTree(root)"),
    );

    expect(industryTree).not.toContain("if (!G.crewUnlocked) {");
    expect(industryTree).toContain(
      'class="unlock-tree-root ${G.crewUnlocked ? "owned" : "locked"}',
    );
    expect(industryTree).toContain('data-industry-node="${key}"');
    expect(industryTree).toContain('class="industry-tree-map"');
    expect(industryTree).toContain(
      't("tree.bankWeekCrew", { week: crewUnlockWeek() })',
    );
  });

  test("market manipulation tree mechanics match their node promises", () => {
    const source = readFileSync(gamePath, "utf8");
    const compact = compactSource(source);

    expect(compact).toContain(
      compactSource('kuntsButton: { name: "KUNT\'S BUTTON", cost: 2'),
    );
    expect(compact).toContain(
      compactSource('smudgeGlizzy: { name: "SMUDGE GLIZZY", cost: 100'),
    );
    expect(compact).toContain(
      compactSource(
        'requiresAll: [ "kuntsButton", "freeCoffee", "hideSupply", "coffeeRaymond6", "smudgeGlizzy", "irFriends", "marketSetPrice", "suedForGlizzies", ]',
      ),
    );
    expect(source).toContain("Math.max(0, G.totalOpened) / 5000");
    expect(compact).toContain(
      compactSource(
        "function hideSupplyCost() { return Math.floor(Math.max(0, G.cash) * 0.5);",
      ),
    );
    expect(source).toContain("const hiddenCost = hideSupplyCost();");
    expect(source).toContain('grantFreeCoffee("six in the pack");');
    expect(source).toContain("const payout = redDollarGain(10000);");
    expect(source).toContain(
      'packMasteryUpgradeHas("smudgeGlizzy") && recentSmudgeSeen()',
    );
    expect(source).toContain(
      'packMasteryUpgradeHas("glizzyGentry") && G.supplyUses.glizzies === 1',
    );
  });

  test("weekly summary grants the completed week count as guaranteed red pennies", () => {
    const source = readFileSync(gamePath, "utf8");
    const endWeek = source.slice(
      source.indexOf("function endWeek()"),
      source.indexOf("function buyDrink(full)"),
    );

    expect(endWeek).toContain("const weeklyRed = finishedWeek;");
    expect(compactSource(endWeek)).toContain(
      compactSource(
        "const red = Math.max(0, Math.round((earnedRed + weeklyRed) * difficultyDef().rewardMult));",
      ),
    );
    expect(endWeek).toContain("${weeklyRed} week bonus");
  });

  test("save loading survives missing and malformed payloads", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("if (!data) return false;");
    expect(source).toContain(
      "collection: G.collection.slice(0, COLLECTION_MAX)",
    );
  });
});
