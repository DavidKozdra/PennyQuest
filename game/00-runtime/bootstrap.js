  // -------------------------------------------------------------------------
  // Application boot and classic-script closure
  // -------------------------------------------------------------------------
  initBootSplash();
  const STATES = [
    "menu",
    "intro",
    "counter",
    "run",
    "open",
    "collection",
    "items",
    "shop",
    "market",
    "crew",
    "debt",
    "leaderboard",
    "duel",
    "settings",
    "lost",
  ];
  const REDCHIP_GAMEPLAY_TRACK = "assets/audio/RedChip_Is_A_BAD_COMPANY.mp3";
  const MENU_MUSIC_TRACKS = [
    "assets/audio/PennyRainMainTheme.mp3",
    "assets/audio/laughing_rain.mp3",
  ];
  const AMBIENT_MUSIC_TRACKS = [...MENU_MUSIC_TRACKS, REDCHIP_GAMEPLAY_TRACK];
  const AMBIENT_SILENCE_CHANCE = 0.25;
  const AMBIENT_SILENCE_MS = 50_000;
  let lastAmbientTrack = null;
  let activeAmbientTrack = null;
  let ambientSilenceTimer = null;
  function clearAmbientSilence() {
    if (ambientSilenceTimer) clearTimeout(ambientSilenceTimer);
    ambientSilenceTimer = null;
  }
  function scheduleNextAmbientTrack() {
    activeAmbientTrack = null;
    if (gsm.is("intro")) return;
    if (Math.random() < AMBIENT_SILENCE_CHANCE) {
      ambientSilenceTimer = setTimeout(() => {
        ambientSilenceTimer = null;
        playNextAmbientTrack();
      }, AMBIENT_SILENCE_MS);
      return;
    }
    playNextAmbientTrack();
  }
  function ambientTracksForState(state) {
    return state === "menu" ? MENU_MUSIC_TRACKS : AMBIENT_MUSIC_TRACKS;
  }
  function playNextAmbientTrack(destinationState = gsm.getState()) {
    if (destinationState === "intro") return;
    const eligibleTracks = ambientTracksForState(destinationState);
    const choices = eligibleTracks.filter((track) => track !== lastAmbientTrack);
    const track = choices[Math.floor(Math.random() * choices.length)] || eligibleTracks[0];
    lastAmbientTrack = track;
    activeAmbientTrack = track;
    playCutsceneMusic(track, { loop: false, onEnded: scheduleNextAmbientTrack });
  }
  for (const st of STATES) gsm.addState(st);
  // Ambient music plays continuously across menu and gameplay screens rather
  // than restarting on every tab change; "intro" is the only state that owns
  // its own track (Raymond's Theme, started/stopped by intro.js), so ambient
  // music yields to it. Gameplay tracks rotate when each song ends and never
  // select the same track twice in a row. RedChip is gameplay-only; the main
  // menu keeps the two original tracks. Between tracks there is a one-in-four
  // chance of a 50-second quiet break.
  gsm.onChange((from, to) => {
    document.body.dataset.state = to;
    screensRoot.setAttribute("aria-label", `${to.replace(/^\w/, (ch) => ch.toUpperCase())} screen`);
    screensCtl.onStateChange(to);
    if (to === "shop" && !G.shopVisited) {
      G.shopVisited = true;
      scheduleSave();
    }
    if (to === "run" && !G.treeVisited) {
      G.treeVisited = true;
      scheduleSave();
    }
    if (to === "crew" && !G.crewVisited) {
      G.crewVisited = true;
      scheduleSave();
    }
    renderTabs();
    if (to === "intro") {
      clearAmbientSilence();
      stopCutsceneMusic();
      activeAmbientTrack = null;
    } else if (to === "menu" && activeAmbientTrack === REDCHIP_GAMEPLAY_TRACK) {
      clearAmbientSilence();
      stopCutsceneMusic();
      activeAmbientTrack = null;
      playNextAmbientTrack(to);
    } else if (from === "intro" || from == null) {
      clearAmbientSilence();
      playNextAmbientTrack(to);
    }
  });

  let hasSave = loadSave();
  if (!hasSave) G.settings.language = preferredLocale();
  G.prestige = normalizePrestige(G.prestige);
  G.albums = normalizeAlbums(G.albums);
  G.pennypedia = normalizePennypedia(G.pennypedia);
  G.runTerms = normalizeRunTerms(G.runTerms);
  G.modifiers = normalizeModifiers(G.modifiers);
  G.modifierOffers = normalizeModifierOffers(G.modifierOffers);
  G.packMastery = normalizePackMastery(G.packMastery);
  G.packMasteryUpgrades = normalizePackMasteryUpgrades(G.packMasteryUpgrades);
  G.packMasteryInvestments = normalizePackMasteryInvestments(G.packMasteryInvestments);
  G.packMasteryPoints = Math.max(0, Math.floor(Number(G.packMasteryPoints) || 0));
  G.runPerks = normalizeRunPerks(G.runPerks);
  G.draftOffers = normalizeDraftOffers(G.draftOffers);
  if (G.runTerms.length < 3) G.runTerms = rollRunTerms();
  G.achievements = normalizeAchievements(G.achievements);
  G.stats = normalizeStats(G.stats);
  G.charms = normalizeCharms(G.charms);
  G.pendingCharmEffect = normalizePendingCharmEffect(G.pendingCharmEffect);
  G.dollars = normalizeDollars(G.dollars);
  G.wallet = normalizeWallet(G.wallet, G.dollars);
  G.printerParts = normalizePrinterParts(G.printerParts);
  G.printerRig = normalizePrinterRig(G.printerRig, G.printerParts);
  G.dollarTree = normalizeDollarTree(G.dollarTree);
  G.copperBucket = normalizeCopperBucket(G.copperBucket, Date.now());
  G.gumballHistory = normalizeGumballHistory(G.gumballHistory);
  colCache.rebuild(); // seed slot tallies + value sum from the loaded collection
  refreshAlbumCompletion(false);
  checkPennypediaMilestones(false);
  checkAchievements(false);
  ensureContracts(false);
  applySettings();
  gsm.setState("menu");
  // Intro must remain a legal destination for first launch and every full restart.
  // No normal navigation control targets it, so it is still effectively one-way.
  gsm.setTransitionRules({ "*": ["menu", "intro", "open", "duel"].concat(TABS.map((tab) => tab.state), "lost") });
  track("session_start", {
    returning: !!hasSave,
    week: G.week,
    pwa: (new URLSearchParams(location.search).get("source") === "pwa") || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches),
  });

  // Dev/demo hook: index.html?demo=counter|open|collection|shop|market|debt
  // jumps straight to a state with sample data. Never touches your save.
  const demoState = new URLSearchParams(location.search).get("demo");
  if (demoState && (STATES.includes(demoState) || demoState === "reveal")) {
    saveDisabled = true;
    tw.close();
    G.cash = 2000; G.packs.standard = 3;
    if (demoState === "crew") { G.crewUnlocked = true; G.pipes = 12; }
    if (demoState === "collection" || demoState === "market") {
      for (const p of generateRoll(424242, G.upgrades).slice(0, 12)) collectPenny(p);
    }
    if (demoState === "open") crackRoll();
    else if (demoState === "reveal") {
      crackRoll();
      G.openRoll.phase = "reveal";
      revealPenny(0);
      renderOpen();
    } else gsm.setState(demoState);
    // tw.close() may have already landed on "counter" with pre-demo values;
    // re-run the active screen's show() so it renders the demo state.
    screensCtl.onStateChange(gsm.getState());
  }

  // ==== TEST HOOK ===========================================================
  // The whole game is one IIFE, so nothing inside it is reachable from a test.
  // When window.PQ_TEST is set (only ever by the Jest harness, never by
  // index.html), publish the pure-logic surface and a handle on G so the suite
  // can exercise the real shipped code instead of grepping this file for
  // substrings. No-op in the browser.
  if (window.PQ_TEST) {
    window.PQ_TEST.core = {
      // state handle
      G,
      // constants
      GRADES, AUTHS, ERRORS, PACKS, KEY_DATE_DEFS, UPGRADE_EFFECTS, UPGRADE_COSTS,
      UPGRADE_LEVEL_SOFTCAP, UPGRADE_COST_RATIO,
      ROLL_SIZE, ENERGY_MAX, RED_PENNY_VALUE, RED_PREMIUM_COST, WEEKLY_RED_EARN_RATE,
      FIRST_WEEK_GOAL, WEEKLY_GOAL_WEEK_TWO, WEEKLY_GOAL_WEEK_SIX_MINIMUM, WEEKLY_GOAL_WEEK_THREE, WEEKLY_GOAL_WEEK_FOUR, WEEKLY_GOAL_WEEK_FIVE_BASE, WEEKLY_GOAL_LATE_GROWTH,
      PREMIUM_ROLL_MIN, PREMIUM_ROLL_MAX, PACK_MASTERY_THRESHOLDS,
      CHARM_DEFS, DOLLAR_DEFS, DOLLAR_TREE_DEFS, PRINTER_PART_DEFS, COPPER_ROUTE_DEFS, WALLET_SIZE, PRINCESS_DOLLAR_CHOICES,
      GUMBALL_COST_MP, DOLLAR_GUMBALL_RARITY_ODDS, ENERGY_CHARM_CARRY_RATE, SMUDGE_CHARM_MARK_CHANCE, KEY_HUNT_STREAK_BONUS, KEY_HUNT_STREAK_MAX, CONTRACT_PIN_DAILY_BONUS, CONTRACT_PIN_MAX_DAYS, CONTRACT_MASTERY_CASH_RATE, CONTRACT_MASTERY_MP_MAX, CERTIFIED_GOAL_COST_RATE, LAWSUIT_GOAL_COST_RATE, LAWSUIT_EXPECTED_RETURN_RATIO, LAWSUIT_GOAL_MIN, LAWSUIT_GOAL_MAX, LAWSUIT_CURVE, SMUDGE_COST, SMUDGE_VALUE_SCALE, PEDIA_MILESTONES,
      // economy
      upgradeCost, calculateWeeklyGoal, calculateCurrentWeeklyGoal, activeRaymondDuelGoalMultiplier, weeklyGoalForWeek, weeklyRent, redPenniesOnReset,
      finalPennyValue, redPennyValueMult, redDollarValueMult, redDollarGain, packCost, packCurrency, packUnlocked, currentEnergyMax, drinkCost, drinkPriceGrowth,
      // rolls
      generateRoll, generateWelcomeRoll, generatePenny, computeBreakdown, rollTypeFor,
      certifiedRollTarget, lawsuitRollTarget, premiumRollTarget, premiumTargetMultiplier, auctionHeatProfile, balanceAuctionRoll,
      pennyMarks, pennyHasMark, pennyMarkCount, addPennyMark, applyDollarRollEffects, keyHuntBonus, advanceKeyHunt, dailyLeadDef, dailyLeadBonus, dailyLeadEffectMultiplier,
      // save/load
      loadSave, saveNow, saveApi, restoreRngState,
      createSaveBackup, parseSaveBackup, installSaveBackup,
      SAVE_BACKUP_FORMAT, SAVE_BACKUP_VERSION, SAVE_BACKUP_MAX_BYTES,
      rngState: () => SeededRNG.getState(),
      rngNext: (name) => SeededRNG.stream(name).random(),
      normalizeSavedPenny, normalizeContracts, normalizeContractStats, normalizeDailyLead, normalizeDailyLeadStamp,
      normalizePatternShift,
      normalizeAlbums, normalizePennypedia, normalizePackMastery, normalizePackMasteryUpgrades, normalizeStats, pennypediaCatalogCount, pennypediaMilestoneProgress, checkPennypediaMilestones,
      normalizeAchievements, normalizePackInventory, normalizeWeekStats, normalizePendingCharmEffect,
      normalizeCharms, normalizeDollars, normalizeWallet, normalizeDollarTree, dollarRarity, isGodLevelDollar,
      normalizePrinterParts, normalizePrinterRig, printerRigUnlocked, printerRigStats, previewPrinterRigPennies, resolvePrinterRigPennies,
      normalizeCopperBucket, copperBucketLevel, copperBucketStats,
      copperBucketUpgradeCost, copperBucketUpgradeUnlocked, buyCopperBucketUpgrade,
      calculateCopperBucketAccrual, copperBucketPennyCount, generateCopperBucketPennies, collectCopperBucket,
      finiteNumber, escapeHtml,
      patternBoardClear, ensurePatternShiftState, patternShiftStreak, handlePatternShiftMessage,
      openCollectionContracts,
      // progression
      resetRun, startOverAfterLoss,
      RUN_TERM_DEFS, MODIFIER_DEFS, RUN_MODIFIER_DEFS, runTermTotal, rollRunTerms, TERMS_START_WEEK, DAILY_LEAD_DEFS,
      DIFFICULTY_DEFS, normalizeDifficulty, difficultyDef, showDifficultySelection,
      normalizeModifiers, normalizeModifierOffers, activeModifiers, difficultyRequiresTradeoffs, modifierCardsForWeek, modifierViability, modifierDraftCandidateViable, ensureModifierOffers, ensureDraftOffers, activeCopperRoutes, copperRouteMultiplier, draftRoutePartnerKeys,
      // week / debt / economy actions
      endWeek, payDebtWithCash, bailOut, bailOutCost, buyDrink, buyUpgrade, buyRedPackDailyAccess,
      collectPenny, buyPack, crackRoll, openPackBatch, processPennyCrew, copperGodOpen, contractSettlementReward, recordPennypedia,
      WORKER_PRESETS, effectiveWorkerUpgrades, projectedWorkerEconomy,
      pushHype, publishPressRelease, hireIrFirm, buyTrumpLie, pressReleaseCost,
      HYPE_HISTORY_LEN, HYPE_TICK_MS, HYPE_BASELINE, normalizeHypeSamples, hypeChartGeometry, hypeAgoLabel, renderMarket,
      LEADERBOARD_TOP_HOLD_SECONDS, LEADERBOARD_POLL_MS, recordLeaderboardStanding, pollLeaderboardStanding,
      gsm, screensCtl, renderTopbar, endDay, duplicateWeeklyBoxPacks, showRecoveryPlan, showDailyLead, collectAllAndContinue, finishRoll, showRollSummary,
      showRaymondDuel, raymondDuelPackKeys, makeRaymondDuelTable, showCopperDraft, showModifierDraft,
      showTutorial, showCrewUnlockCutscene, dismissTutorialForProgression,
      buyPackMasteryUpgrade, masteryUpgradeCost, packSaveChance, trainSelectedPack, checkAchievements,
      packEnergyCost, workerPackCost, packUnlockWeek, packLockLabel, printerCost, printerTuneCost, printerPenniesPerPrinter, printerPenniesPerDay, factoryCost, factoryUpgradeCost, factoryDailyIncome, mineCost, mineUpgradeCost, mineDailyPipes, processPackMasteryDaily, recordPackOpen, packMasteryUpgradeLevel, masteryItemBonus, gainMasteryPoints,
      PACK_MASTERY_UPGRADES,
      grantCharm, activateCharm, pendingCharmEffect, applyPendingCharmToManualRoll, grantDollar, createDollar, placeDollarInWallet, removeDollarFromWallet, dollarGumballRarityForRoll, nextDollarType,
      grantPrinterPart, rollPrinterPart, tryFindPrinterPart, printerPartFindChance, placePrinterPart, removePrinterPartFromRig, scrapPrinterPart, craftCommonPrinterPart,
      supplyUpgradeUnlocked,
      walletDollars, walletDollarCount, hasWalletDollar,
      gumballOdds, gumballOutcomeForRoll, rollGumball,
      dollarTreeLevel, dollarTreeCost, dollarTreeUnlocked, buyDollarTreeUpgrade,
      processDollarTreeDaily, packBuyingLocked, applyPrincessDollarAuto, usePrincessDollarMark,
      princessDollarOptions,
      ensureContracts, refreshContractsForRunTerms, contractProgress, contractRewardMult, contractTitle, pinContract, completeContract, grantDebtReliefPack,
      grantFreeCoffee, freeCoffeeDailyLimit,
      albumProgress, albumBonuses, achievementProgress,
      normalizeEnergy, refillEnergy, energyCharmCarryover, setNextDayDollarBonus, redPackAvailable, redPackLimitLabel, redPackCooldownLabel,
      HALF_DRINK, FULL_DRINK, CASH_OUT_RATE, STARTING_CASH, SHOP_PROMPT_CASH, TREE_PROMPT_MP, DAYS_PER_WEEK, GUMBALL_MISS_REFUND_MP, RED_PACK_DAILY_CASH_COST, RED_PACK_DAILY_RED_COST,
      ENERGY_CHARM_RETAIN_CHANCE, ERROR_CHARM_CHANCE, BANANA_CHARM_EFFICIENCY, BANANA_CHARM_COST_DISCOUNT, OVERDRIVE_DAILY_LEAD_MULT,
      SNOW_CHARM_DEBT_REDUCTION, FOLEY_CHARM_DEMAND_BOOST, PACK_PRINCESS_CHARM_DISCOUNT,
      AUTO_CHARM_INTERVAL_MS, AUTO_CHARM_TOAST_CENTS, BLAZE_CHARM_GOAL_DISCOUNT, RED_CHIPPED_CHARM_CHANCE, MASTERY_CHARM_BONUS_CHANCE, MASTERY_DOLLAR_BONUS_CHANCE,
      MAGNET_CHARM_EXTRA_PENNY_CHANCE, BLUEPRINT_CHARM_PART_CHANCE, PRINTER_PART_FIND_CHANCE, PRINTER_RIG_SIZE, PRINTER_RIG_CORE_SLOT,
      energySpent, charmStacks, charmLogBonus, processAutoCharm,
      CRACK_ENERGY, ROLL_COST, ACHIEVEMENT_DEFS,
      packEconomyReport, simulateHeadlessBalance,
      // localization
      t, setLanguage, currentLocale, preferredLocale, LOCALES, STRINGS, TABS,
      ambientTracksForState, REDCHIP_GAMEPLAY_TRACK,
    };
  }
  // ==== TEST HOOK END =======================================================

  renderTopbar(); renderTabs();
  finishBootSplash(!!demoState);
  const bucketReturn = hasSave && !demoState ? collectCopperBucket(Date.now()) : null;
  if (bucketReturn && bucketReturn.pennies > 0) {
    setTimeout(() => showCopperBucketReturn(bucketReturn), 1250);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      G.copperBucket.lastActiveAt = Date.now();
      saveNow();
      return;
    }
    const result = collectCopperBucket(Date.now());
    if (result.pennies > 0) showCopperBucketReturn(result);
  });
  window.addEventListener("pagehide", () => {
    G.copperBucket.lastActiveAt = Date.now();
    saveNow();
  });
  requestAnimationFrame(loop);
})();
