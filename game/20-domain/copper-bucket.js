  // -------------------------------------------------------------------------
  // Copper Bucket: fair, capped away-time progression
  // -------------------------------------------------------------------------
  function normalizeCopperBucket(value, now = Date.now()) {
    const source = value && typeof value === "object" ? value : {};
    const upgrades = source.upgrades && typeof source.upgrades === "object" ? source.upgrades : {};
    return {
      upgrades: Object.fromEntries(Object.entries(COPPER_BUCKET_UPGRADE_DEFS).map(([key, def]) => [
        key,
        Math.min(def.max || Infinity, Math.max(0, Math.floor(Number(upgrades[key]) || 0))),
      ])),
      lastActiveAt: Math.max(0, Math.floor(Number(source.lastActiveAt) || now)),
      lifetimeCollected: Math.max(0, Math.floor(Number(source.lifetimeCollected) || 0)),
    };
  }

  function copperBucketLevel(key) {
    return Math.max(0, Math.floor(Number(G.copperBucket?.upgrades?.[key]) || 0));
  }

  function copperBucketStats() {
    const bigger = copperBucketLevel("biggerBucket");
    const lid = copperBucketLevel("copperLid");
    const magnet = copperBucketLevel("pennyMagnet");
    const night = copperBucketLevel("nightShift");
    // Away earnings need to remain relevant as weekly quotas grow, but must
    // grow slower than those quotas so a bucket never becomes the main loop.
    // Square-root scaling gives a fully built bucket a useful return after a
    // break while its share of each later quota naturally declines.
    const baseGoal = Math.max(1, weeklyGoalForWeek(1));
    const quotaScale = Math.max(1, Math.sqrt(weeklyGoalForWeek(G.week) / baseGoal));
    const upgradeRate = COPPER_BUCKET_BASE_RATE * (1 + lid * 0.25 + magnet * 0.5 + night * 0.25);
    const rate = upgradeRate * quotaScale;
    const baseMinutes = COPPER_BUCKET_BASE_CAPACITY_MINUTES + bigger * 4 * 60;
    return {
      penniesPerMinute: rate,
      quotaScale,
      capacityMinutes: baseMinutes * (night ? 2 : 1),
      capacityPennies: Math.floor(rate * baseMinutes * (night ? 2 : 1)),
    };
  }

  function copperBucketUpgradeUnlocked(key) {
    const def = COPPER_BUCKET_UPGRADE_DEFS[key];
    return !!def && treeRequirementsMet(def, copperBucketLevel);
  }

  function copperBucketUpgradeCost(key) {
    const def = COPPER_BUCKET_UPGRADE_DEFS[key];
    if (!def) return 0;
    return Math.floor(def.cost * Math.pow(def.ratio || 1, copperBucketLevel(key)));
  }

  function buyCopperBucketUpgrade(key) {
    const def = COPPER_BUCKET_UPGRADE_DEFS[key];
    const level = copperBucketLevel(key);
    if (!def || level >= def.max || !copperBucketUpgradeUnlocked(key)) return false;
    const cost = copperBucketUpgradeCost(key);
    if (G.packMasteryPoints < cost) return false;
    G.packMasteryPoints -= cost;
    G.copperBucket.upgrades[key] = level + 1;
    play("buy");
    toast(`${def.name} ${level + 1}/${def.max} installed.`);
    scheduleSave();
    refreshAll();
    return true;
  }

  function calculateCopperBucketAccrual(from, to = Date.now()) {
    const stats = copperBucketStats();
    const elapsedMs = Math.max(0, Number(to) - Number(from));
    const elapsedMinutes = Math.min(stats.capacityMinutes, elapsedMs / 60000);
    return {
      pennies: Math.max(0, Math.floor(elapsedMinutes * stats.penniesPerMinute)),
      elapsedMs,
      creditedMinutes: elapsedMinutes,
      capped: elapsedMs / 60000 >= stats.capacityMinutes,
      stats,
    };
  }

  // A bucket payout is a compact bundle rather than one record per minute: a
  // full 48-hour bucket still fits in the collection, while every entry is a
  // real penny with the normal marks, grades, and album progress.
  function copperBucketPennyCount(creditedMinutes) {
    return Math.min(50, Math.max(1, Math.ceil(Math.max(0, creditedMinutes) / 30)));
  }

  function generateCopperBucketPennies(seed, targetCents, creditedMinutes) {
    const count = copperBucketPennyCount(creditedMinutes);
    const target = Math.max(count, Math.floor(Number(targetCents) || 0));
    const live = Array.from({ length: count }, (_, index) => generatePenny(seed, index, G.upgrades, false, "standard"));
    // Scale from an unmodified roll with the same seed. That preserves normal
    // penny variety while allowing shop tools and roll charms to improve the
    // result instead of normalizing their bonuses away.
    const baseline = Array.from({ length: count }, (_, index) => generatePenny(
      seed, index, {}, false, "standard", { rollCharms: false }
    ));
    const baselineTotal = Math.max(1, baseline.reduce((sum, penny) => sum + Math.max(1, Number(penny.value) || 0), 0));
    const scale = target / baselineTotal;
    let rawTotal = 0;
    for (const penny of live) {
      penny.value = Math.max(1, Math.floor((Number(penny.value) || 0) * scale));
      penny.sourcePack = "bucket";
      rawTotal += penny.value;
    }
    // A neutral build receives at least the advertised bucket value. Stronger
    // items may produce more, exactly as they do in an ordinary pack.
    if (rawTotal < target) live[0].value += target - rawTotal;
    return live;
  }

  function collectCopperBucket(now = Date.now()) {
    G.copperBucket = normalizeCopperBucket(G.copperBucket, now);
    const result = calculateCopperBucketAccrual(G.copperBucket.lastActiveAt, now);
    G.copperBucket.lastActiveAt = now;
    if (!result.pennies) return result;
    const seed = rollRng.int(1, 2 ** 31 - 1);
    const batch = { collected: [], setDeltas: [], red: 0, pipes: 0 };
    G.stats = normalizeStats(G.stats);
    const pennies = generateCopperBucketPennies(seed, result.pennies, result.creditedMinutes);
    let collectedCents = 0;
    for (const penny of pennies) collectedCents += collectPenny(penny, batch).value;
    G.collection.unshift(...batch.collected.reverse());
    trimCollection();
    G.setCounts = collectionModel.applyDelta(G.setCounts, batch.setDeltas);
    refreshAlbumCompletion(true);
    checkPennypediaMilestones(false);
    checkAchievements(true);
    result.collectedCents = collectedCents;
    result.collectedPennies = batch.collected.length;
    result.red = batch.red;
    result.pipes = batch.pipes;
    G.copperBucket.lifetimeCollected += collectedCents;
    scheduleSave();
    refreshAll();
    return result;
  }

  function formatBucketDuration(minutes) {
    const total = Math.max(1, Math.floor(minutes));
    const hours = Math.floor(total / 60);
    const mins = total % 60;
    return hours ? `${hours}h ${mins}m` : `${mins}m`;
  }

  function showCopperBucketReturn(result) {
    if (!result || result.pennies <= 0) return;
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap copper-bucket-wrap";
    wrap.innerHTML = `
      <section class="copper-bucket-return pixel-border" role="dialog" aria-modal="true" aria-labelledby="bucket-return-title">
        <div class="bucket-coin-rain" aria-hidden="true">¢ ¢ ¢</div>
        <div class="copper-bucket-art" aria-hidden="true"><span>¢</span><span>¢</span><span>¢</span></div>
        <div class="bucket-return-kicker">WELCOME BACK</div>
        <h2 id="bucket-return-title">THE COPPER BUCKET WAS BUSY</h2>
        <strong>+${fmt$(result.collectedCents || result.pennies)}</strong>
        <p>It found ${result.collectedPennies || 0} collectible penn${result.collectedPennies === 1 ? "y" : "ies"} over ${formatBucketDuration(result.creditedMinutes)} away.${result.capped ? " The bucket filled up—upgrade its capacity in the Tree." : ""}</p>
        <div class="bucket-return-stats"><span>${result.stats.penniesPerMinute.toFixed(2)}¢ / min</span><span>${formatBucketDuration(result.stats.capacityMinutes)} capacity</span>${result.red ? `<span>${result.red} red</span>` : ""}${result.pipes ? `<span>${result.pipes} pipe${result.pipes === 1 ? "" : "s"}</span>` : ""}</div>
        <div class="bucket-return-actions">
          <button id="bucket-claim" type="button">POCKET THE PENNIES</button>
          <button id="bucket-tree" type="button">VIEW UPGRADES</button>
        </div>
      </section>`;
    overlayRoot.appendChild(wrap);
    const close = () => { play("coin"); wrap.remove(); };
    wrap.querySelector("#bucket-claim").addEventListener("click", close);
    wrap.querySelector("#bucket-tree").addEventListener("click", () => {
      wrap.remove();
      treeCategory = "bucket";
      gsm.setState("run");
    });
  }
