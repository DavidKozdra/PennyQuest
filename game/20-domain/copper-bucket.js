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
    const rate = COPPER_BUCKET_BASE_RATE * (1 + lid * 0.25 + magnet * 0.5 + night * 0.25);
    const baseMinutes = COPPER_BUCKET_BASE_CAPACITY_MINUTES + bigger * 4 * 60;
    return {
      penniesPerMinute: rate,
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

  function collectCopperBucket(now = Date.now()) {
    G.copperBucket = normalizeCopperBucket(G.copperBucket, now);
    const result = calculateCopperBucketAccrual(G.copperBucket.lastActiveAt, now);
    G.copperBucket.lastActiveAt = now;
    if (!result.pennies) return result;
    G.cash += result.pennies;
    G.lifetimeEarned += result.pennies;
    G.copperBucket.lifetimeCollected += result.pennies;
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
        <strong>+${fmt$(result.pennies)}</strong>
        <p>It collected loose pennies for ${formatBucketDuration(result.creditedMinutes)} while you were away.${result.capped ? " The bucket filled up—upgrade its capacity in the Tree." : ""}</p>
        <div class="bucket-return-stats"><span>${result.stats.penniesPerMinute.toFixed(2)}¢ / min</span><span>${formatBucketDuration(result.stats.capacityMinutes)} capacity</span></div>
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
