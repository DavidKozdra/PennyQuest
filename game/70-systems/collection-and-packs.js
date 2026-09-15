// Pack and collection orchestration. These functions bridge penny-domain rules
// with mutable inventory, mastery progress, analytics, and screen refreshes.
function trimCollection() {
  if (G.collection.length > COLLECTION_MAX)
    G.collection.length = COLLECTION_MAX;
}

function collectPenny(p, batch = null) {
  const v = finalPennyValue(p);
  const kept = Object.assign({}, p, { value: v, collectedValue: v });
  if (!batch) G.stats = normalizeStats(G.stats);
  G.cash += v;
  if (v > G.bestFind) G.bestFind = v;
  // First "wow" find (>= $5) of this install — the moment we want to correlate
  // with retention. Fires once; BIG_FIND_CENTS is the same feel-good threshold.
  const BIG_FIND_CENTS = 500;
  if (v >= BIG_FIND_CENTS && !G.stats.firstBigFindTracked) {
    G.stats.firstBigFindTracked = true;
    track("first_big_find", {
      cents: v,
      year: p.year || "",
      key: !!p.isKey,
      red: !!p.isRed,
    });
  }
  G.totalOpened += 1;
  const foundSmudge = pennyHasMark(p, ERROR_SMUDGE);
  if (foundSmudge) {
    G.smudgeLastSeen = { week: G.week, day: G.day };
  }
  const batchTracksPack =
    !!batch && Number.isFinite(Number(batch.packCollectedCount));
  const rollCollectedCount = batchTracksPack
    ? (batch.packCollectedCount =
        Math.max(0, Number(batch.packCollectedCount) || 0) + 1)
    : // A no-batch collection counts as part of the open roll only when it is
      // the penny actually on the table. Side awards (coffee Smudges, bucket
      // returns) must not masquerade as another penny in that pack.
      G.openRoll && G.current === p
      ? G.openRoll.collected.length + 1
      : 0;
  if (
    packMasteryUpgradeHas("coffeeRaymond6") &&
    rollCollectedCount > 0 &&
    rollCollectedCount % 6 === 0
  ) {
    grantFreeCoffee("six in the pack");
  }
  if (p.isRed) {
    G.redPennies += 1;
    G.stats.redPenniesFound += 1;
    if (batch) batch.red += 1;
    else
      toast(
        `${icon("redpenny2")} RED PENNY! Worth ${fmt$(v)} — and Raymond can't take these.`,
        { html: true },
      );
  }
  // Lawsuit pennies carry a negative value; don't let a loss drag lifetime
  // totals back below thresholds the player has already crossed.
  G.lifetimeEarned += Math.max(0, v);
  G.stats.totalEarnedCents += Math.max(0, v);
  G.stats.uniquePennyTypesLifetime[pennyTypeKey(kept)] = true;
  G.weekStats.earned += v;
  G.weekStats.opened += 1;
  if (v >= (G.weekStats.best || 0))
    G.weekStats.bestPack = p.sourcePack || "standard";
  if (p.isKey) G.weekStats.keys += 1;
  if (pennyMarkCount(p) > 0) G.weekStats.errors += 1;
  if (foundSmudge)
    G.weekStats.smudges = Math.max(0, Number(G.weekStats.smudges) || 0) + 1;
  if (v > G.weekStats.best) G.weekStats.best = v;
  if (
    G.crewUnlocked &&
    pipeRng.random() <
      PIPE_FIND_CHANCE * (p.isCopper ? 1.35 : 1) * (p.isKey ? 2 : 1)
  ) {
    G.pipes += 1;
    if (batch) batch.pipes += 1;
    else toast(`${icon("pipe")} Copper pipe found.`, { html: true });
  }
  if (batch) batch.collected.push(kept);
  else {
    G.collection.unshift(kept);
    trimCollection();
  }
  if (batch) recordNormalizedPennypedia(kept);
  else recordPennypedia(kept);
  colCache.apply(kept, 1);
  if (batch) batch.setDeltas.push({ cardId: setCardIdFor(p), count: 1 });
  else {
    G.setCounts = collectionModel.applyDelta(G.setCounts, [
      { cardId: setCardIdFor(p), count: 1 },
    ]);
    refreshAlbumCompletion(true);
    checkAchievements(true);
  }
  return kept;
}

function processAutoCharm(now = Date.now()) {
  if (!hasCharm("autoCharm")) return false;
  const current = Math.max(0, Number(now) || Date.now());
  const last = Math.max(0, Number(G.autoCharmLastOpenedAt) || current);
  const cycles = Math.min(
    10,
    Math.floor((current - last) / AUTO_CHARM_INTERVAL_MS),
  );
  if (cycles < 1) return false;
  // Consume the whole elapsed window. Otherwise repeatedly reloading at the
  // same timestamp replays the ten-cycle catch-up cap indefinitely.
  G.autoCharmLastOpenedAt = current;
  const batch = { collected: [], setDeltas: [], red: 0, pipes: 0 };
  for (let cycle = 0; cycle < cycles; cycle += 1) {
    const seed = rollRng.int(1, 2 ** 31 - 1);
    generateRoll(seed, G.upgrades, "standard")
      .slice(0, 3)
      .forEach((penny) => collectPenny(penny, batch));
  }
  G.collection.unshift(...batch.collected.reverse());
  trimCollection();
  G.setCounts = collectionModel.applyDelta(G.setCounts, batch.setDeltas);
  refreshAlbumCompletion(true);
  checkPennypediaMilestones(false);
  checkAchievements(true);
  const earned = batch.collected.reduce(
    (sum, penny) =>
      sum +
      Math.max(
        0,
        Number(
          penny.collectedValue != null ? penny.collectedValue : penny.value,
        ) || 0,
      ),
    0,
  );
  if (earned >= AUTO_CHARM_TOAST_CENTS) {
    toast(
      `${icon("pack")} AUTO CHARM opened ${batch.collected.length} pennies for ${fmt$(earned)}.`,
      { html: true },
    );
  }
  scheduleSave();
  refreshAll();
  return true;
}

function keepCurrent() {
  const roll = G.openRoll;
  if (!roll || !G.current || roll.phase !== "reveal") return;
  // Keyboard input can arrive twice before the reveal timer advances. The
  // button is disabled visually, but keyboard handlers do not honor that DOM
  // state, so reject a penny that is already in this roll's collected list.
  if (roll.collected.some((penny) => penny && penny.id === G.current.id))
    return;
  const el = openEls().el;
  el.querySelector("#btn-keep").disabled = true;
  const kept = collectPenny(G.current);
  roll.collected.push(kept);
  roll.collectedCents += kept.value;
  play("cash");
  burstAtEl(el.querySelector("#pcard"), {
    count: 14,
    color: "#00ff9d",
    speed: 150,
    size: 11,
    glyph: "¢",
  });
  renderTopbar();
  renderTabs();
  scheduleSave();

  const next = roll.index + 1;
  if (next >= roll.pennies.length) {
    finishRoll();
    return;
  }
  // Persist the paid position immediately. The old card can stay visible for
  // the short transition, but a reload must resume on the unpaid card.
  roll.index = next;
  renderLiveTally();
  clearTimeout(advanceTimer);
  advanceTimer = setTimeout(() => {
    if (G.openRoll === roll && roll.phase === "reveal") revealPenny(next);
  }, revealDelayMs());
}

function collectAllAndContinue(showSummary = true, options = {}) {
  const { forEndDay = false } = options || {};
  const roll = G.openRoll;
  if (!roll || roll.phase !== "reveal") return;
  clearTimeout(advanceTimer);
  const alreadyCollected = new Set(
    roll.collected.map((penny) => penny && penny.id).filter(Boolean),
  );
  const batch = {
    collected: [],
    setDeltas: [],
    red: 0,
    pipes: 0,
    packCollectedCount: alreadyCollected.size,
  };
  G.stats = normalizeStats(G.stats);
  G.pennypedia = normalizePennypedia(G.pennypedia);
  // IDs are the payment ledger. Sweep every unpaid entry so a stale save index
  // can neither skip an earlier penny nor pay the current penny twice.
  for (let i = 0; i < roll.pennies.length; i++) {
    if (alreadyCollected.has(roll.pennies[i].id)) continue;
    const kept = collectPenny(roll.pennies[i], batch);
    roll.collected.push(kept);
    roll.collectedCents += kept.value;
  }
  announceKeyDateFound(roll);
  // Match repeated unshift ordering while settling the expensive
  // collection-wide work once for the entire roll.
  G.collection.unshift(...batch.collected.reverse());
  trimCollection();
  G.setCounts = collectionModel.applyDelta(G.setCounts, batch.setDeltas);
  if (showSummary) {
    refreshAlbumCompletion(true);
    checkPennypediaMilestones(true);
    checkAchievements(true);
    const finds = [
      batch.red ? `${icon("redpenny2")} ${batch.red}` : "",
      batch.pipes ? `${icon("pipe")} ${batch.pipes}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    if (finds) toast(finds, { html: true });
    play("win");
    shake();
    flash();
    copperExplosion(openEls().el.querySelector("#pcard"));
    renderTopbar();
    renderTabs();
  } else if (forEndDay) {
    setTimeout(() => {
      refreshAlbumCompletion(false);
      checkPennypediaMilestones(false);
      checkAchievements(false);
      scheduleSave();
    }, 0);
  } else {
    refreshAlbumCompletion(true);
    checkPennypediaMilestones(true);
    checkAchievements(true);
  }
  finishRoll(showSummary, { skipSave: forEndDay && !showSummary });
}

function finishRoll(showSummary = true, options = {}) {
  const { skipSave = false } = options || {};
  const roll = G.openRoll;
  if (!roll) return;
  roll.phase = "done";
  const packKey = roll.pack;
  G.openRoll = null;
  G.current = null;
  if (!showSummary) {
    if (!skipSave) scheduleSave();
    return;
  }
  const breakdown = computeBreakdown(roll.collected);
  const previousBest = Math.max(0, Number(roll.bestFindBefore) || 0);
  const rollBest = breakdown.best
    ? Math.max(
        0,
        Number(
          breakdown.best.collectedValue != null
            ? breakdown.best.collectedValue
            : breakdown.best.value,
        ) || 0,
      )
    : 0;
  const newTableRecord = rollBest > previousBest;
  showRollSummary(breakdown, packKey, newTableRecord);
  scheduleSave();
}

function rollSummaryReducedMotion() {
  return (
    !!G.settings.reduceMotion ||
    (typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  );
}

function animateRollSummaryTotal(element, total, duration = 700) {
  if (!element) return;
  const finalValue = Math.round(Number(total) || 0);
  const finalLabel = fmt$(finalValue);
  element.setAttribute("aria-label", finalLabel);
  if (rollSummaryReducedMotion() || !finalValue) {
    element.textContent = finalLabel;
    element.closest(".roll-summary-card")?.classList.add("is-settled");
    return;
  }

  const startedAt = performance.now();
  const step = (now) => {
    if (!element.isConnected) return;
    const progress = Math.min(1, Math.max(0, (now - startedAt) / duration));
    const eased = 1 - Math.pow(1 - progress, 3);
    element.textContent = fmt$(Math.round(finalValue * eased));
    if (progress < 1) requestAnimationFrame(step);
    else element.closest(".roll-summary-card")?.classList.add("is-settled");
  };
  step(startedAt);
}

function showRollSummary(b, packKey = selPack, newTableRecord = false) {
  const typeId =
    b.total <= 49
      ? "bad"
      : b.total <= 65
        ? "normal"
        : b.total <= 125
          ? "good"
          : "rare";
  const type = t(`summary.type.${typeId}`);
  const quip = t(`summary.quip.${typeId}`);
  const nextPack = PACKS[packKey] ? packKey : selPack;
  const bestValue = b.best
    ? b.best.collectedValue != null
      ? b.best.collectedValue
      : b.best.value
    : 0;
  const gradeRows = GRADES.filter((g) => b.byGrade[g.name])
    .map((g, index) => {
      const count = b.byGrade[g.name];
      const share = b.count > 0 ? Math.max(4, (count / b.count) * 100) : 0;
      const color = g.color === "#f4e4bc" ? "#8d5a2b" : g.color;
      return `
      <div class="roll-summary-grade" style="--grade-color:${color};--grade-share:${share}%;--summary-index:${index};">
        <div class="roll-summary-grade-line"><span class="roll-summary-grade-swatch" aria-hidden="true"></span><span>${escapeHtml(gradeName(g))}</span><b>×${count}</b></div>
        <div class="roll-summary-grade-track" aria-hidden="true"><i></i></div>
      </div>`;
    })
    .join("");
  const keyDateDetails = b.keys.length
    ? `<details class="roll-summary-key-details">
        <summary><span>${icon("calendar")} ${escapeHtml(t("summary.keyDates"))}</span><b>×${b.keys.length}</b><i aria-hidden="true"></i></summary>
        <div class="roll-summary-key-list">${b.keys.map((keyDate) => `<span>${escapeHtml(keyDate)}</span>`).join("")}</div>
      </details>`
    : "";
  // A completed roll already has the matching pennies in the collection.
  // Surface the nearest buyer here, at the moment that progress feels earned,
  // and only add the turn-in action once it is actually available.
  ensureContracts(false);
  const buyerTarget =
    G.contracts
      .map((contract) => {
        const have = contractProgress(contract);
        const count = Math.max(1, Math.floor(Number(contract.count) || 1));
        return {
          id: contract.id,
          title: contractTitle(contract),
          have,
          count,
          ready: have >= count,
        };
      })
      .sort(
        (a, b) =>
          Number(b.ready) - Number(a.ready) ||
          b.have / b.count - a.have / a.count,
      )[0] || null;
  const buyerSummary = buyerTarget
    ? `
      <div class="roll-summary-buyer${buyerTarget.ready ? " is-ready" : ""}">
        <span class="roll-summary-buyer-icon" aria-hidden="true">${icon("receipt")}</span>
        <div><b>${escapeHtml(t(buyerTarget.ready ? "summary.buyerReady" : "summary.buyerBoard"))}</b>
        <span>${escapeHtml(buyerTarget.title)} · ${Math.min(buyerTarget.have, buyerTarget.count)}/${buyerTarget.count}</span></div>
      </div>`
    : "";

  const wrap = document.createElement("div");
  wrap.className = "modal-wrap roll-summary-wrap";
  wrap.innerHTML = `
      <div class="paper-bg pixel-border roll-summary-card summary-tier-${typeId}" role="dialog" aria-modal="true" aria-labelledby="roll-summary-title">
        <header class="roll-summary-head">
          <div class="roll-summary-pack-art">${packMiniIcon(nextPack, "width:4.5rem;height:3.12rem;")}</div>
          <div class="roll-summary-heading"><span>${icon("receipt")} ${escapeHtml(t("summary.title"))}</span><h2 id="roll-summary-title">${escapeHtml(packName(nextPack))}</h2></div>
          <div class="roll-summary-tier-stamp">${type.toUpperCase()}</div>
        </header>
        <section class="roll-summary-value-panel">
          <span>${escapeHtml(t("summary.totalValue"))}</span>
          <b id="sum-total-value" aria-label="${escapeHtml(fmt$(b.total))}">${fmt$(rollSummaryReducedMotion() ? b.total : 0)}</b>
          <small>${escapeHtml(t("summary.pennyCount", { count: b.count }))}</small>
        </section>
        ${newTableRecord ? `<div class="roll-summary-record">${icon("trophy")}<span>${escapeHtml(t("summary.newRecord"))} · <b>${fmt$(bestValue)}</b></span></div>` : ""}
        <section class="roll-summary-grades" aria-label="${escapeHtml(t("summary.title"))}">${gradeRows}</section>
        <div class="roll-summary-stat-grid">
          <div class="roll-summary-stat roll-summary-marked"><span>${icon("penny")} ${escapeHtml(t("summary.marked"))}</span><b>${b.errors}</b></div>
          ${b.best ? `<div class="roll-summary-stat roll-summary-best"><span>${icon("trophy")} ${escapeHtml(t("summary.best"))}</span><b>${escapeHtml(b.best.year)}${b.best.mint ? " " + escapeHtml(b.best.mint) : ""}</b><em>${fmt$(bestValue)}</em></div>` : ""}
        </div>
        ${keyDateDetails}
        ${buyerSummary}
        <div class="roll-summary-quip">“${escapeHtml(quip)}”</div>
        <div class="roll-summary-actions">
          <button id="sum-continue" class="roll-summary-continue">${escapeHtml(t("summary.continue"))}</button>
          <button id="sum-again" class="roll-summary-again">${escapeHtml(t("summary.crackAnother"))} ${icon("pack")}</button>
          <button id="sum-endday" class="roll-summary-endday">${escapeHtml(t("open.endDay"))} ${icon("moon")} (${escapeHtml(t("summary.refill"))} ${icon("energy")})</button>
        </div>
      </div>`;
  overlayRoot.appendChild(wrap);
  paintPackIcons(wrap);
  animateRollSummaryTotal(wrap.querySelector("#sum-total-value"), b.total);
  const nextOwned = G.packs[nextPack] || 0;
  const nextEnergy = packEnergyCost(nextPack);
  const again = wrap.querySelector("#sum-again");
  const tooTired = nextOwned > 0 && G.energy < nextEnergy;
  again.disabled = nextOwned <= 0 || tooTired;
  again.innerHTML = tooTired
    ? `${escapeHtml(t("summary.crackAnother"))} — ${escapeHtml(t("summary.needs"))} ${nextEnergy}${icon("energy")}`
    : `${escapeHtml(t("summary.crackAnother"))} ${icon("pack")}`;
  again.style.opacity = tooTired ? "0.85" : "1";
  // When they can't afford another crack, surface END DAY right here so the
  // obvious next action isn't a dimmed button that pops yet another modal.
  const endday = wrap.querySelector("#sum-endday");
  // REST solves an energy shortage. Having no pack in hand is an inventory
  // problem, so at usable energy CONTINUE should send the player to buy one.
  const stuck = G.energy < minimumOwnedPackEnergy();
  endday.style.display = stuck ? "inline-block" : "none";
  wrap.querySelector("#sum-continue").addEventListener("click", () => {
    wrap.remove();
    play("pop");
    gsm.setState("counter");
    renderCounter();
  });
  again.addEventListener("click", () => {
    wrap.remove();
    crackRoll(nextPack);
  });
  endday.addEventListener("click", () => {
    wrap.remove();
    requestEndDay();
  });
}

// ---- actions from counter/shop ----
let selPack = "standard";
function availablePacks() {
  // Owned packs stay in the carousel even while locked, otherwise a pack held
  // across a run-term block vanishes and can never be cracked.
  return Object.keys(PACKS).filter(
    (k) => packUnlocked(k) || (G.packs[k] || 0) > 0,
  );
}
function cyclePack(dir) {
  const avail = availablePacks();
  const i = Math.max(0, avail.indexOf(selPack));
  selPack = avail[(i + dir + avail.length) % avail.length];
  play("pop");
  renderCounter();
}

function buyPack(key) {
  const pk = PACKS[key];
  const cost = pk ? packCost(key) : 0;
  const sample = pk && packSampleOffered(key);
  if (!pk || (!packUnlocked(key) && !sample)) {
    toast(
      pk ? `${pk.name} is locked — ${packLockLabel(key)}.` : "Unknown pack.",
    );
    return;
  }
  if (sample) {
    G.stats = normalizeStats(G.stats);
    G.stats.packSamplesClaimedThisRun[key] = true;
    G.packs[key] = (G.packs[key] || 0) + 1;
    play("buy");
    moneyBurst();
    toast(`${icon("pack")} Sample pack claimed: ${escapeHtml(pk.name)}.`, {
      html: true,
    });
    renderTopbar();
    renderCounter();
    scheduleSave();
    return;
  }
  if (packBuyingLocked()) {
    toast(
      "NEVER WORK AGAIN locked pack buying forever. Free packs still arrive.",
    );
    return;
  }
  if (key === "red" && !redPackAvailable()) {
    toast(
      `${icon("redpenny2")} Red Pack is ${escapeHtml(redPackLimitLabel())}; ${escapeHtml(redPackCooldownLabel())}.`,
      { html: true },
    );
    return;
  }
  if (packCurrency(key) === "red") {
    if (G.redPennies < cost) return;
    G.redPennies -= cost;
  } else {
    if (G.cash < cost) return;
    G.cash -= cost;
  }
  G.packs[key] = (G.packs[key] || 0) + 1;
  if (key === "red") G.redPackLastBought = { week: G.week, day: G.day };
  play("buy");
  moneyBurst();
  renderTopbar();
  renderCounter();
  scheduleSave();
}

// RUBBER BANDS: each stack is a flat 8% chance the band holds and the pack
// survives the open. Uncapped on purpose — 13 stacks is 100% and packs stop
// being consumed at all, which is the whole point of the node.
const RUBBER_BAND_SAVE_CHANCE = 0.08;
function packSaveChance() {
  return Math.max(
    0,
    packMasteryUpgradeLevel("rubberBands") * RUBBER_BAND_SAVE_CHANCE,
  );
}
// Spend one pack for an open. Returns true when the band held and the pack was
// NOT consumed, so callers can tell the player they got that open for free.
function consumePack(key) {
  if (rollRng.chance(packSaveChance())) return true;
  G.packs[key] = Math.max(0, (G.packs[key] || 0) - 1);
  return false;
}

function openPackBatch(packKey, requested) {
  const key = PACKS[packKey] ? packKey : "standard";
  const pk = PACKS[key];
  if (G.openRoll && G.openRoll.phase !== "done") return 0;
  const count = Math.max(
    0,
    Math.min(
      Math.floor(Number(requested) || 0),
      G.packs[key] || 0,
      Math.floor(G.energy / packEnergyCost(key)),
    ),
  );
  if (!count) return 0;
  let total = 0;
  let saved = 0;
  const batch = { collected: [], setDeltas: [], red: 0, pipes: 0 };
  batch.packKey = key;
  batch.packCollectedCount = 0;
  const masteryGifts = {};
  G.stats = normalizeStats(G.stats);
  for (let opened = 0; opened < count; opened += 1) {
    batch.packCollectedCount = 0;
    G.energy = normalizeEnergy(G.energy - energySpent(packEnergyCost(key)));
    maybeAutoCoffee(`pack ${PACKS[key].name}`);
    if (consumePack(key)) saved += 1;
    G.weekStats.rolls += 1;
    G.stats = normalizeStats(G.stats);
    G.stats.packTypesOpenedThisRun[key] = true;
    if (recordPackOpen(key, false))
      masteryGifts[key] = (masteryGifts[key] || 0) + 1;
    const seed = rollRng.int(1, 2 ** 31 - 1);
    const pennies = generateRoll(seed, G.upgrades, key);
    applyPrincessDollarAuto(pennies, seed);
    for (const penny of pennies) total += collectPenny(penny, batch).value;
  }
  // Apply collection-wide work once per batch. Reversing preserves the same
  // newest-first order produced by repeated unshift calls in manual opening.
  G.collection.unshift(...batch.collected.reverse());
  trimCollection();
  G.setCounts = collectionModel.applyDelta(G.setCounts, batch.setDeltas);
  refreshAlbumCompletion(true);
  checkPennypediaMilestones(true);
  checkAchievements(true);
  play("win");
  const finds = [
    batch.red ? `${icon("redpenny2")} ${batch.red}` : "",
    batch.pipes ? `${icon("pipe")} ${batch.pipes}` : "",
    saved ? `${icon("pack")} ${saved} saved` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const masteryGiftLabel = Object.entries(masteryGifts)
    .map(([giftKey, amount]) => `${escapeHtml(PACKS[giftKey].name)} ×${amount}`)
    .join(" · ");
  toast(
    `${escapeHtml(PACKS[key].name)}: ${count} pack${count === 1 ? "" : "s"} opened for ${fmt$(total)}${finds ? ` · ${finds}` : ""}${masteryGiftLabel ? ` · MASTERY BREAKTHROUGH: ${masteryGiftLabel} added` : ""}.`,
    { html: true },
  );
  scheduleSave();
  refreshAll();
  return count;
}

function copperGodOpen(key) {
  const pk = PACKS[key];
  if (packBuyingLocked()) return;
  if (!pk || packCurrency(key) !== "cash" || !packUnlocked(key)) return;
  if (G.openRoll && G.openRoll.phase !== "done") return;
  const cost = packCost(key);
  if (!(cost > 0) || !(packEnergyCost(key) > 0)) return;
  const count = Math.min(
    Math.floor(G.cash / cost),
    Math.floor(G.energy / packEnergyCost(key)),
  );
  if (count <= 0) return;
  G.cash -= count * cost;
  G.packs[key] = (G.packs[key] || 0) + count;
  openPackBatch(key, count);
}

// Energy the day-start auto-opens must leave behind: enough to still crack the
// cheapest pack the player owns, so a fresh day is never handed over unplayable.
function dailyAutoOpenReserve() {
  return minimumOwnedPackEnergy();
}

function processPackMasteryDaily() {
  if (G.openRoll && G.openRoll.phase !== "done") return;
  // These auto-opens fire the instant the day rolls over, so they spend the
  // energy END DAY just handed back. Left uncapped they can eat the whole
  // refill (PRE OPEN x3 wants 6 packs = 90 energy against a 60 max), and the
  // player lands on a brand-new day already at 0 — reading as "END DAY didn't
  // refresh my energy". Keep them to the surplus above a playable reserve.
  const spendable = () => Math.max(0, G.energy - dailyAutoOpenReserve());
  if (
    packMasteryUpgradeLevel("uber") > 0 &&
    spendable() >= packEnergyCost("standard")
  ) {
    G.packs.standard = (G.packs.standard || 0) + 1;
    openPackBatch("standard", 1);
  }
  // These are "arrives pre-opened" perks, so grant only what today's energy can
  // actually crack. Handing over the full stack and letting openPackBatch cap
  // itself would strand the remainder as free unopened packs in inventory — a
  // cash-free stockpile the player never bought.
  const grantAndOpen = (key, wanted) => {
    const perPack = packEnergyCost(key);
    const affordable = perPack > 0 ? Math.floor(spendable() / perPack) : 0;
    const count = Math.max(0, Math.min(wanted, affordable));
    if (count <= 0) return;
    G.packs[key] = (G.packs[key] || 0) + count;
    openPackBatch(key, count);
  };
  // PRE OPEN stacks on top of UBER's single pack rather than replacing it.
  const preOpenStacks = packMasteryUpgradeLevel("preOpen");
  if (preOpenStacks > 0) {
    grantAndOpen(
      "standard",
      preOpenStacks * (PACK_MASTERY_UPGRADES.preOpen.freeStandardPerStack || 0),
    );
  }
  // SUPPLIER ON SPEED DIAL: the type is rolled once per day, so a stack is a
  // real gamble on which pack shows up rather than an average across all of them.
  const anyStacks = packMasteryUpgradeLevel("anyPackOpen");
  if (anyStacks > 0) {
    const pool = Object.keys(PACKS).filter(
      (k) => packCurrency(k) === "cash" && packUnlocked(k),
    );
    if (pool.length) {
      const pick = pool[Math.floor(marketRng.random() * pool.length)];
      grantAndOpen(
        pick,
        anyStacks * (PACK_MASTERY_UPGRADES.anyPackOpen.freeRandomPerStack || 0),
      );
    }
  }
  if (packMasteryUpgradeLevel("amazon") <= 0 || packBuyingLocked()) return;
  for (const key of Object.keys(PACKS)) {
    const pk = PACKS[key];
    if (
      packCurrency(key) !== "cash" ||
      !packUnlocked(key) ||
      spendable() < packEnergyCost(key)
    )
      continue;
    const cost = packCost(key);
    if (G.cash < cost) continue;
    G.cash -= cost;
    G.packs[key] = (G.packs[key] || 0) + 1;
    openPackBatch(key, 1);
  }
}

function crackRoll(packKey) {
  const key = PACKS[packKey] ? packKey : "standard";
  const pk = PACKS[key];
  G.energy = normalizeEnergy();
  if (G.openRoll && G.openRoll.phase !== "done") {
    toast(`${icon("pack")} Finish your open pack first.`, { html: true });
    gsm.setState("open");
    return;
  }
  if ((G.packs[key] || 0) <= 0) return;
  if (G.energy < packEnergyCost(key)) {
    showTiredModal(key);
    return;
  }
  G.energy = normalizeEnergy(G.energy - energySpent(packEnergyCost(key)));
  maybeAutoCoffee(`pack ${pk.name}`);
  G.stats = normalizeStats(G.stats);
  G.stats.packTypesOpenedThisRun[key] = true;
  G.weekStats.rolls += 1;
  const saved = consumePack(key);
  recordPackOpen(key, true);
  const seed = rollRng.int(1, 2 ** 31 - 1);
  // Guarantee a memorable first crack (see generateWelcomeRoll). totalOpened is
  // still 0 here — it's incremented per revealed penny below/in the open screen.
  const firstEverCrack = (G.totalOpened || 0) === 0 && !G.stats.welcomeRollUsed;
  if (firstEverCrack) {
    G.stats.welcomeRollUsed = true;
    track("first_crack", { pack: key });
  }
  const magnetChance =
    MAGNET_CHARM_EXTRA_PENNY_CHANCE * charmLogBonus("magnetCharm");
  const magnetAdded =
    packCurrency(key) === "cash" &&
    magnetChance > 0 &&
    itemRng.random() < Math.min(0.5, magnetChance);
  const rollOptions = { keyHunt: true, magnetBonus: magnetAdded };
  const pennies = firstEverCrack
    ? generateWelcomeRoll(seed, G.upgrades, key, rollOptions)
    : generateRoll(seed, G.upgrades, key, rollOptions);
  if (applyPendingCharmToManualRoll(pennies, seed)) {
    toast(`${icon("receipt")} RUBBER STAMP marked every penny in this pack.`, {
      html: true,
    });
  }
  const huntStreak = advanceKeyHunt(pennies);
  if (huntStreak > 0)
    toast(
      `${icon("magnifier")} HUNT HEAT ${huntStreak}/${KEY_HUNT_STREAK_MAX}: next manual pack has +${(huntStreak * KEY_HUNT_STREAK_BONUS * 100).toFixed(1)}% key chance per penny.`,
      { html: true },
    );
  const keyDateFound = pennies.some((penny) => penny.isKey);
  if (magnetAdded) {
    toast(`${icon("penny")} MAGNET CHARM pulled in one extra penny.`, {
      html: true,
    });
  }
  const part = tryFindPrinterPart({
    manual: true,
    paid: packCurrency(key) === "cash",
  });
  if (part)
    toast(
      `${icon("printer")} PRINTER PART FOUND: ${PRINTER_PART_DEFS[part.type].name}.`,
      { html: true },
    );
  G.openRoll = {
    seed,
    pack: key,
    pennies,
    index: 0,
    collected: [],
    collectedCents: 0,
    phase: "crack",
    princessUsed: false,
    keyDateToastPending: keyDateFound,
    welcomeCoachStep: firstEverCrack ? "next" : "",
    bestFindBefore: Math.max(0, Number(G.bestFind) || 0),
  };
  play("buy");
  if (saved)
    toast(
      `${icon("pack")} RUBBER BANDS held — free ${escapeHtml(pk.name)} pack.`,
      { html: true },
    );
  checkAchievements(true);
  renderTopbar();
  scheduleSave();
  if (gsm.is("open")) renderOpen();
  else gsm.setState("open");
}

function collectWorkerPenny(p, worker, batch = null) {
  const up = effectiveWorkerUpgrades(worker);
  const baseValue = finalPennyValue(p);
  // Red pennies scale with the market like a player-collected red, but the
  // worker value bonus must NOT apply on top or crew reds outvalue hand reds.
  // Legacy baseline expression retained conceptually; crew modifiers append to it.
  // const v = (p.fixedValue || p.isRed) ? baseValue : Math.max(1, Math.round(baseValue * (1 + (up.workerValue || 0)) * monkeyLuckWorkerValueMult()));
  const charmEfficiency = hasCharm("bananaCharm")
    ? 1 + BANANA_CHARM_EFFICIENCY
    : 1;
  const v =
    p.fixedValue || p.isRed
      ? baseValue
      : Math.max(
          1,
          Math.round(
            baseValue *
              (1 + (up.workerValue || 0)) *
              monkeyLuckWorkerValueMult() *
              charmEfficiency *
              runTermTotal("crewIncome", 1),
          ),
        );
  const kept = Object.assign({}, p, {
    value: v,
    collectedValue: v,
    workerId: worker.id,
    workerName: worker.name,
  });
  if (!batch) G.stats = normalizeStats(G.stats);
  G.cash += v;
  worker.earned += v;
  worker.opened += 1;
  if (v > G.bestFind) G.bestFind = v;
  G.totalOpened += 1;
  if (p.isRed) {
    G.redPennies += 1;
    G.stats.redPenniesFound += 1;
  }
  worker.xp = (worker.xp || 0) + 1 + prestigeLevel("crewUnion");
  G.lifetimeEarned += Math.max(0, v);
  G.stats.totalEarnedCents += Math.max(0, v);
  G.stats.crewEarnedCents += Math.max(0, v);
  G.stats.uniquePennyTypesLifetime[pennyTypeKey(kept)] = true;
  G.weekStats.earned += v;
  G.weekStats.crewEarned = Math.max(0, Number(G.weekStats.crewEarned) || 0) + v;
  G.weekStats.opened += 1;
  G.weekStats.bestPack =
    v >= (G.weekStats.best || 0)
      ? p.sourcePack || worker.packKey || "standard"
      : G.weekStats.bestPack || "standard";
  if (p.isKey) G.weekStats.keys += 1;
  if (pennyMarkCount(p) > 0) G.weekStats.errors += 1;
  if (pennyHasMark(p, ERROR_SMUDGE)) {
    G.weekStats.smudges = Math.max(0, Number(G.weekStats.smudges) || 0) + 1;
    G.smudgeLastSeen = { week: G.week, day: G.day };
  }
  if (v > G.weekStats.best) G.weekStats.best = v;
  // A crew crack is still a real pack crack. Keep the player's normal pipe
  // find rate, then layer the worker's Scrapper bonus on top of it.
  if (
    pipeRng.random() <
    (PIPE_FIND_CHANCE + (up.pipeBonus || 0)) *
      (p.isCopper ? 1.35 : 1) *
      (p.isKey ? 2 : 1)
  )
    G.pipes += 1;
  if (batch) batch.collected.push(kept);
  else {
    G.collection.unshift(kept);
    trimCollection();
  }
  if (batch) recordNormalizedPennypedia(kept);
  else recordPennypedia(kept);
  colCache.apply(kept, 1);
  if (batch) batch.setDeltas.push({ cardId: setCardIdFor(p), count: 1 });
  else {
    G.setCounts = collectionModel.applyDelta(G.setCounts, [
      { cardId: setCardIdFor(p), count: 1 },
    ]);
    refreshAlbumCompletion(true);
    checkAchievements(true);
  }
  return { value: v, red: p.isRed ? 1 : 0 };
}

function processPennyCrew() {
  if (!G.crewUnlocked || !G.pennyWorkers.length) return null;
  if (packBuyingLocked()) return null;
  // Apes strong together: pool budgets before anyone shops, so the evening's
  // packs get bought instead of stranded in one monkey's pocket.
  balanceCrewBudgets();
  const report = { packs: 0, opened: 0, earned: 0, red: 0, masteryGifts: {} };
  const batch = { collected: [], setDeltas: [] };
  G.stats = normalizeStats(G.stats);
  G.pennypedia = normalizePennypedia(G.pennypedia);
  for (const worker of G.pennyWorkers) {
    if (!worker.enabled) continue;
    if (
      !PACKS[worker.packKey] ||
      packCurrency(worker.packKey) !== "cash" ||
      !packUnlocked(worker.packKey)
    ) {
      worker.packKey = "standard";
    }
    const pk = PACKS[worker.packKey];
    const cost = workerPackCost(worker.packKey);
    const energy = packEnergyCost(worker.packKey);
    if (worker.budget < cost || worker.energy < energy) continue;
    worker.budget -= cost;
    worker.energy -= energy;
    const retainedEnergy = energy - energySpent(energy);
    if (retainedEnergy > 0) worker.energy += retainedEnergy;
    worker.packsOpened += 1;
    G.stats.packTypesOpenedThisRun[worker.packKey] = true;
    const masteryBefore = earnedPackMasteryLevel(worker.packKey);
    recordPackOpen(worker.packKey, false);
    if (earnedPackMasteryLevel(worker.packKey) > masteryBefore) {
      report.masteryGifts[worker.packKey] =
        (report.masteryGifts[worker.packKey] || 0) + 1;
    }
    G.weekStats.rolls += 1;
    report.packs += 1;
    const seed = rollRng.int(1, 2 ** 31 - 1);
    const pennies = generateRoll(
      seed,
      effectiveWorkerUpgrades(worker),
      worker.packKey,
    );
    const monkeyLuckChance = monkeyLuckMarkChance();
    if (monkeyLuckChance > 0) {
      const monkeyLuckRng = new SeededStream(
        (seed >>> 0) ^ fnv1a("monkey-luck"),
      );
      for (const penny of pennies) {
        if (monkeyLuckRng.random() < monkeyLuckChance)
          addPennyMark(penny, randomBonusMark(monkeyLuckRng, penny));
      }
      balanceSmudgeRoll(pennies);
    }
    applyPrincessDollarAuto(pennies, seed);
    for (const penny of pennies) {
      const kept = collectWorkerPenny(penny, worker, batch);
      report.opened += 1;
      report.earned += kept.value;
      report.red += kept.red;
    }
  }
  if (batch.collected.length) {
    // Match repeated unshift ordering while settling the expensive
    // collection-wide work once for the entire crew shift.
    G.collection.unshift(...batch.collected.reverse());
    trimCollection();
    G.setCounts = collectionModel.applyDelta(G.setCounts, batch.setDeltas);
    refreshAlbumCompletion(true);
    checkPennypediaMilestones(false);
    checkAchievements(true);
  }
  return report.packs > 0 ? report : null;
}

function recoverPennyWorkers() {
  if (!G.crewUnlocked) return;
  for (const worker of G.pennyWorkers) {
    worker.energy = Math.min(
      workerMaxEnergy(),
      worker.energy + WORKER_DAILY_RECOVERY,
    );
  }
}

function buyUpgrade(key) {
  const lvl = G.upgrades[key];
  const cost = upgradeCost(lvl);
  if (!Number.isFinite(cost) || G.cash < cost) return;
  G.cash -= cost;
  G.upgrades[key] += 1;
  play("buy");
  moneyBurst();
  renderTopbar();
  renderShop();
  scheduleSave();
}
