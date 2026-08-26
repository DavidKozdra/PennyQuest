// ---- COLLECTION screen ----
screensCtl.registerScreen("collection", {
  validStates: ["collection"],
  create() {
    const s = makeScreen(screensRoot);
    s.el.innerHTML = `
        <div class="table-bg collection-screen">
          <div class="collection-workspace">
            <aside class="collection-sidebar pixel-border" aria-label="Collection sections">
              <div class="collection-sidebar-head"><span id="collection-head-kicker"></span><b id="collection-head-title"></b></div>
              <nav id="collection-tabs" class="collection-side-tabs" aria-label="Collection sections"></nav>
            </aside>
            <div id="collection-panel" class="collection-panel"></div>
          </div>
        </div>`;
    return s;
  },
  show() {
    renderCollection();
  },
});

let collectionTab =
  new URLSearchParams(location.search).get("collection") === "sorting-tray"
    ? "sorting-tray"
    : "pennies";
function openCollectionContracts() {
  collectionTab = "contracts";
  gsm.setState("collection");
}
let selectedMasteryPack = "standard";
const PATTERN_SHIFT_MESSAGE_VERSION = 1;
const PATTERN_SHIFT_MOVE_COST = 10;
const PATTERN_SHIFT_MOVE_PACK = 3;
const PATTERN_SHIFT_BASE_REWARD = 2;
const PATTERN_SHIFT_CLEAN_STREAK_MAX = 5;
let activePatternShiftFrame = null;

function patternShiftStamp() {
  return `${Math.max(1, G.week)}:${Math.max(1, G.day)}`;
}

function patternShiftDayIndex(stamp) {
  const [week, day] = String(stamp || "")
    .split(":")
    .map((value) => Math.floor(Number(value) || 0));
  return week > 0 && day > 0 ? (week - 1) * DAYS_PER_WEEK + day : 0;
}

function patternShiftStreak() {
  G.patternShiftStreak = Math.min(
    PATTERN_SHIFT_CLEAN_STREAK_MAX,
    Math.max(0, Math.floor(Number(G.patternShiftStreak) || 0)),
  );
  return G.patternShiftStreak;
}

function ensurePatternShiftState() {
  G.patternShift = normalizePatternShift(G.patternShift);
  const stamp = patternShiftStamp();
  if (G.patternShift.stamp === stamp && G.patternShift.sessionId)
    return G.patternShift;
  const elapsedDays =
    patternShiftDayIndex(stamp) - patternShiftDayIndex(G.patternShift.stamp);
  if (
    G.patternShift.stamp &&
    (!G.patternShift.rewardClaimed || elapsedDays > 1)
  )
    G.patternShiftStreak = 0;
  const seed =
    ((Date.now() >>> 0) ^
      Math.imul(G.week, 73856093) ^
      Math.imul(G.day, 19349663)) >>>
    0;
  G.patternShift = normalizePatternShift({
    stamp,
    sessionId: `${stamp}-${Date.now().toString(36)}-${seed.toString(36)}`,
    seed,
    movesLeft: 5,
    round: 1,
  });
  scheduleSave();
  return G.patternShift;
}

function validPatternShiftBoard(value) {
  return (
    Array.isArray(value) &&
    value.length === 49 &&
    value.every((piece) => Number.isInteger(piece) && piece >= 0 && piece <= 3)
  );
}

function patternBoardClear(value) {
  if (!validPatternShiftBoard(value)) return false;
  const size = 7;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const index = row * size + column;
      if (column < size - 1 && value[index] === value[index + 1]) return false;
      if (row < size - 1 && value[index] === value[index + size]) return false;
    }
  }
  return true;
}

function patternShiftTabLabel() {
  const tray = ensurePatternShiftState();
  return `${t("col.sortingTray")} ${tray.rewardClaimed ? "✓" : "•"}`;
}

function postToPatternShift(type, payload = {}) {
  const frameWindow =
    activePatternShiftFrame && activePatternShiftFrame.contentWindow;
  if (!frameWindow) return;
  frameWindow.postMessage(
    Object.assign(
      {
        source: "penny-quest",
        version: PATTERN_SHIFT_MESSAGE_VERSION,
        type,
      },
      payload,
    ),
    window.location.origin,
  );
}

function updatePatternShiftChrome() {
  const tray = ensurePatternShiftState();
  const status = document.querySelector("#sorting-tray-status");
  if (status) {
    status.textContent = `${tray.rewardClaimed ? t("col.sortingClaimed") : t("col.sortingAvailable")} · ×${patternShiftStreak()}/${PATTERN_SHIFT_CLEAN_STREAK_MAX}`;
    status.classList.toggle("claimed", tray.rewardClaimed);
  }
  const tab = document.querySelector('[data-collection-tab="sorting-tray"]');
  if (tab) tab.textContent = patternShiftTabLabel();
}

function renderSortingTrayInto(root) {
  const tray = ensurePatternShiftState();
  root.innerHTML = `
      <section class="sorting-tray-panel pixel-border">
        <header class="sorting-tray-head">
          <h2>${escapeHtml(t("col.sortingTray"))}</h2>
          <div class="sorting-tray-head-actions">
            <strong id="sorting-tray-status" class="${tray.rewardClaimed ? "claimed" : ""}">${escapeHtml(tray.rewardClaimed ? t("col.sortingClaimed") : t("col.sortingAvailable"))} · ×${patternShiftStreak()}/${PATTERN_SHIFT_CLEAN_STREAK_MAX}</strong>
            <a class="sorting-tray-popout" href="puzzle/game.html" target="_blank" rel="noopener" title="${escapeHtml(t("col.sortingOpen"))}" aria-label="${escapeHtml(t("col.sortingOpen"))}">↗</a>
          </div>
        </header>
        <iframe id="sorting-tray-frame" src="puzzle/game.html?embed=collection" title="${escapeHtml(t("col.sortingTray"))}"></iframe>
      </section>`;
  activePatternShiftFrame = root.querySelector("#sorting-tray-frame");
}

function handlePatternShiftMessage(event) {
  if (
    !activePatternShiftFrame ||
    event.source !== activePatternShiftFrame.contentWindow
  )
    return;
  if (
    window.location.origin !== "null" &&
    event.origin !== window.location.origin
  )
    return;
  const message = event.data;
  if (
    !message ||
    typeof message !== "object" ||
    message.source !== "pattern-shift" ||
    message.version !== PATTERN_SHIFT_MESSAGE_VERSION
  )
    return;
  const tray = ensurePatternShiftState();

  if (message.type === "pattern-shift:ready") {
    postToPatternShift("pattern-shift:init", {
      sessionId: tray.sessionId,
      seed: tray.seed,
      cash: Math.max(0, G.cash),
      locale: currentLocale(),
      reducedMotion: !!G.settings.reduceMotion,
      rewardClaimed: tray.rewardClaimed,
      saved: {
        board: tray.board.slice(),
        movesLeft: tray.movesLeft,
        round: tray.round,
        roundComplete: tray.roundComplete,
      },
    });
    return;
  }

  if (message.sessionId !== tray.sessionId) return;

  if (message.type === "pattern-shift:state") {
    if (!validPatternShiftBoard(message.board)) return;
    tray.board = message.board.slice();
    tray.movesLeft = Math.max(
      0,
      Math.min(99, Math.floor(Number(message.movesLeft) || 0)),
    );
    tray.round = Math.max(
      1,
      Math.min(999999, Math.floor(Number(message.round) || 1)),
    );
    tray.roundComplete =
      message.roundComplete === true && patternBoardClear(tray.board);
    scheduleSave();
    return;
  }

  if (message.type === "pattern-shift:buy-moves") {
    if (tray.roundComplete || G.cash < PATTERN_SHIFT_MOVE_COST) {
      postToPatternShift("pattern-shift:moves-denied", {
        sessionId: tray.sessionId,
        cash: Math.max(0, G.cash),
      });
      return;
    }
    G.cash -= PATTERN_SHIFT_MOVE_COST;
    tray.movesLeft = Math.min(99, tray.movesLeft + PATTERN_SHIFT_MOVE_PACK);
    tray.purchases += 1;
    saveNow();
    renderTopbar();
    play("buy");
    postToPatternShift("pattern-shift:moves-granted", {
      sessionId: tray.sessionId,
      cash: G.cash,
      movesAdded: PATTERN_SHIFT_MOVE_PACK,
    });
    return;
  }

  if (message.type === "pattern-shift:complete") {
    if (
      !validPatternShiftBoard(message.board) ||
      !patternBoardClear(message.board)
    )
      return;
    tray.board = message.board.slice();
    tray.roundComplete = true;
    tray.movesLeft = Math.max(
      0,
      Math.min(99, Math.floor(Number(message.movesLeft) || 0)),
    );
    let reward = 0;
    if (!tray.rewardClaimed) {
      const clean = tray.purchases === 0;
      G.patternShiftStreak = clean
        ? Math.min(PATTERN_SHIFT_CLEAN_STREAK_MAX, patternShiftStreak() + 1)
        : 0;
      reward = PATTERN_SHIFT_BASE_REWARD + (clean ? G.patternShiftStreak : 0);
      tray.rewardClaimed = true;
      gainMasteryPoints(reward);
      play("win");
      toast(
        `${t("col.sortingTray")}: +${reward} MP${clean ? ` · clean streak ×${G.patternShiftStreak}` : ""}.`,
      );
      renderTopbar();
    }
    saveNow();
    updatePatternShiftChrome();
    postToPatternShift("pattern-shift:reward", {
      sessionId: tray.sessionId,
      amount: reward,
      rewardClaimed: tray.rewardClaimed,
      masteryPoints: G.packMasteryPoints,
    });
  }
}

window.addEventListener("message", handlePatternShiftMessage);

function renderCollection() {
  const scr = screensCtl.screens.collection;
  if (!scr || !scr.container) return;
  const el = scr.container.el;
  el.querySelector("#collection-head-kicker").textContent = t("col.headKicker");
  el.querySelector("#collection-head-title").textContent = t("col.headTitle");
  activePatternShiftFrame = null;
  const tabs = [
    ["pennies", `${t("col.pennies")} (${G.collection.length})`],
    ["albums", t("col.albums")],
    ["pack-mastery", `${t("col.packMastery")} (${G.packMasteryPoints} MP)`],
    [
      "pennypedia",
      `${t("col.pennypedia")} (${Object.keys(normalizePennypedia(G.pennypedia).entries).length})`,
    ],
    ["sorting-tray", patternShiftTabLabel()],
    [
      "achievements",
      `${t("col.achievements")} (${Object.values(normalizeAchievements(G.achievements)).filter((a) => a.completed).length}/${Object.keys(ACHIEVEMENT_DEFS).length})`,
    ],
    ["contracts", `${t("col.contracts")} (${G.contracts.length})`],
  ];
  const tabRoot = el.querySelector("#collection-tabs");
  tabRoot.innerHTML = "";
  for (const [key, label] of tabs) {
    const b = document.createElement("button");
    b.textContent = label;
    b.type = "button";
    b.dataset.collectionTab = key;
    b.className = collectionTab === key ? "active" : "";
    b.setAttribute("aria-current", collectionTab === key ? "page" : "false");
    b.addEventListener("click", () => {
      collectionTab = key;
      play("pop");
      renderCollection();
    });
    tabRoot.appendChild(b);
  }
  const panel = el.querySelector("#collection-panel");
  if (collectionTab === "albums") {
    renderAlbumsInto(panel);
    return;
  }
  if (collectionTab === "pack-mastery") {
    renderPackMasteryInto(panel);
    return;
  }
  if (collectionTab === "pennypedia") {
    renderPennypediaInto(panel);
    return;
  }
  if (collectionTab === "sorting-tray") {
    renderSortingTrayInto(panel);
    return;
  }
  if (collectionTab === "achievements") {
    renderAchievementsInto(panel);
    return;
  }
  if (collectionTab === "contracts") {
    ensureContracts(false);
    renderContractsInto(panel);
    return;
  }
  panel.innerHTML = `<div id="col-filters" style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.75rem;"></div><div id="col-grid" class="cards-3d"></div>`;
  const filtered = G.collection.filter((p) => {
    if (G.filter === "KEY") return p.isKey;
    if (G.filter === "ERROR") return pennyMarkCount(p) > 0;
    if (G.filter === "MINT") return p.grade.name === "Mint";
    return true;
  });
  const uniqueSets = Object.keys(G.setCounts.cards).length;
  panel.querySelector("#col-filters").innerHTML = "";
  // G.filter persists these ids; only their labels localize.
  for (const f of ["ALL", "KEY", "ERROR", "MINT"]) {
    const b = document.createElement("button");
    b.textContent = t(`col.filter.${f}`);
    b.style.background = G.filter === f ? "var(--copper)" : "var(--paper)";
    b.style.color = G.filter === f ? "white" : "#1a0f08";
    b.addEventListener("click", () => {
      G.filter = f;
      play("pop");
      renderCollection();
    });
    panel.querySelector("#col-filters").appendChild(b);
  }
  const chip = document.createElement("div");
  chip.className = "chip";
  chip.textContent = t("col.summary", {
    pennies: filtered.length,
    sets: uniqueSets,
  });
  panel.querySelector("#col-filters").appendChild(chip);

  const grid = panel.querySelector("#col-grid");
  if (!filtered.length) {
    grid.innerHTML = `<div style="text-align:center;padding:2.5rem;font-family:'Press Start 2P';font-size:0.75rem;opacity:.7;">${escapeHtml(t("col.noMatch"))}</div>`;
    return;
  }
  grid.style.display = "grid";
  grid.style.gridTemplateColumns = "repeat(auto-fill,minmax(9.375rem,1fr))";
  grid.style.gap = "0.625rem";
  grid.innerHTML = "";
  for (const p of filtered.slice(0, 120)) {
    const dupes = collectionModel.count(G.setCounts, setCardIdFor(p));
    const card = document.createElement("div");
    card.className = "ccard pixel-border";
    card.innerHTML = `
        <div class="shine"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-family:'Press Start 2P';font-size:0.5625rem;">${escapeHtml(p.year)}</span>
          <span style="width:0.625rem;height:0.625rem;border-radius:50%;background:${p.grade.color};border:0.125rem solid #000;display:inline-block;"></span>
        </div>
        <div style="display:flex;justify-content:center;margin:0.5rem 0;position:relative;">
          <div class="penny-circle" style="width:3.5rem;height:3.5rem;font-size:0.375rem;">${escapeHtml(p.mint || "P")}</div>
          ${dupes > 1 ? `<span style="position:absolute;right:0.25rem;bottom:0;font-family:'Press Start 2P';font-size:0.5rem;background:#1a0f08;color:#f4e4bc;padding:0.125rem 0.25rem;">×${dupes}</span>` : ""}
        </div>
        <div style="font-family:'Press Start 2P';font-size:0.5625rem;text-align:center;">${fmt$(p.value)}</div>
        <div style="font-family:'VT323';font-size:0.875rem;text-align:center;opacity:.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(pennyMarkCount(p) ? markDisplayNames(p).join(" · ") : gradeName(p.grade))}</div>`;
    attachTilt(card, 16, 12);
    card.addEventListener("click", () => showPennyDetail(p));
    grid.appendChild(card);
  }
}

function renderPackMasteryInto(root) {
  if (!root) return;
  G.packMastery = normalizePackMastery(G.packMastery);
  G.packMasteryInvestments = normalizePackMasteryInvestments(
    G.packMasteryInvestments,
  );
  const available = Object.keys(PACKS).filter(
    (key) =>
      packUnlocked(key) ||
      (G.packs[key] || 0) > 0 ||
      (G.packMastery[key] || 0) > 0,
  );
  if (!available.includes(selectedMasteryPack))
    selectedMasteryPack = available[0] || "standard";
  const key = selectedMasteryPack;
  const pack = PACKS[key];
  const opened = G.packMastery[key] || 0;
  const earned = earnedPackMasteryLevel(key);
  const trained = packMasteryInvestmentLevel(key);
  const effective = packMasteryLevel(key);
  const nextCost = packTrainingCost(key, trained);
  const fixedDistribution = key === "certified" || key === "lawsuit";
  const selectors = Object.keys(PACKS)
    .map((packKey) => {
      const candidate = PACKS[packKey];
      const usable = available.includes(packKey);
      const candidateLevel = packMasteryInvestmentLevel(packKey);
      const candidateCost = packTrainingCost(packKey, candidateLevel);
      return `<button class="pack-training-pick ${packKey === key ? "selected" : ""}" data-training-pack="${packKey}" ${usable ? "" : "disabled"} style="--pack-a:${candidate.colors[0]};--pack-b:${candidate.colors[1]};">
        ${packMiniIcon(packKey)}<span><b>${escapeHtml(candidate.name)}</b><small>${usable ? `${G.packs[packKey] || 0} owned · +${candidateLevel} trained${candidateCost ? ` · next ${candidateCost} MP` : " · maxed"}` : `Unlocks week ${candidate.unlockWeek}`}</small></span>
      </button>`;
    })
    .join("");
  root.innerHTML = `
      <section class="pack-training pixel-border">
        <header><div><span>COLLECTION PACK LAB</span><h2>SELECT A PACK TO UPGRADE</h2></div><strong>${G.packMasteryPoints} MP</strong></header>
        <div class="pack-training-grid">${selectors}</div>
        <div class="pack-training-selected" style="--pack-a:${pack.colors[0]};--pack-b:${pack.colors[1]};">
          <div class="pack-training-title">${packMiniIcon(key)}<div><span>SELECTED PACK</span><h3>${escapeHtml(pack.name)}</h3><small>${opened} opened · earned mastery ${earned}/4 · trained ${trained}/4</small></div></div>
          <div class="pack-training-effects">
            <div><b>${fixedDistribution ? "FIXED" : `+${(effective * 2.5).toFixed(1)}%`}</b><span>VALUE</span></div>
            <div><b>${pack.currency === "cash" ? `${Math.min(20, effective * 2.5).toFixed(1)}%` : "FIXED"}</b><span>BANK DISCOUNT</span></div>
            <div><b>${fixedDistribution ? "FIXED" : `+${(effective * 0.15).toFixed(2)}%`}</b><span>KEY ODDS</span></div>
            <div><b>${fixedDistribution ? "FIXED" : `+${(effective * 0.6).toFixed(1)}%`}</b><span>ERROR ODDS</span></div>
          </div>
          <button id="train-selected-pack" ${!nextCost || G.packMasteryPoints < nextCost ? "disabled" : ""}>${nextCost ? `UPGRADE SELECTED PACK · ${nextCost} MP` : "SELECTED PACK MAXED"}</button>
          <p>Earned mastery and MP training stack permanently. Certified and Law Suit distributions keep their fixed payout bounds; training still improves their purchase discount.</p>
        </div>
      </section>`;
  paintPackIcons(root);
  root.querySelectorAll("[data-training-pack]").forEach((button) =>
    button.addEventListener("click", () => {
      selectedMasteryPack = button.dataset.trainingPack;
      play("pop");
      renderPackMasteryInto(root);
    }),
  );
  const upgrade = root.querySelector("#train-selected-pack");
  if (upgrade) upgrade.addEventListener("click", () => trainSelectedPack(key));
}

function showPennyDetail(p) {
  const wrap = document.createElement("div");
  wrap.className = "modal-wrap";
  wrap.innerHTML = `
      <div class="paper-bg pixel-border" style="max-width:32.5rem;width:100%;padding:0.875rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div style="font-family:'Press Start 2P';font-size:0.75rem;">${escapeHtml(p.year)} ${escapeHtml(p.mint || "")}</div>
          <button id="pd-x">X</button>
        </div>
        <div style="margin-top:0.75rem;display:flex;gap:0.75rem;flex-wrap:wrap;">
          <div class="penny-circle" style="width:6.875rem;height:6.875rem;">${escapeHtml(p.year)}</div>
          <div style="flex:1;min-width:12.5rem;font-family:'VT323';font-size:1.125rem;color:#1a0f08;">
            <div>${escapeHtml(t("penny.grade"))}: <b>${escapeHtml(gradeName(p.grade))}</b> (${p.grade.mult}x) — ${escapeHtml(gradeFlavor(p.grade))}</div>
            <div>${escapeHtml(t("penny.marks"))}: <b>${escapeHtml(markDisplayNames(p).join(", ") || t("error.None"))}</b>${
              pennyMarkCount(p)
                ? ` (${pennyMarks(p)
                    .reduce((mult, mark) => mult * (Number(mark.bonus) || 1), 1)
                    .toFixed(2)}x)`
                : ""
            }</div>
            <div>${escapeHtml(t("penny.auth"))}: ${escapeHtml(authName(p.authenticator))} (${p.authenticator.mult}x)</div>
            <div>${escapeHtml(t("penny.market"))}: ${p.marketDemand.toFixed(2)}x • ${escapeHtml(t("penny.rarity"))} ${p.rarityMod.toFixed(1)}x</div>
            <div style="margin-top:0.5rem;font-family:'Press Start 2P';font-size:0.875rem;">${escapeHtml(t("penny.value"))} ${fmt$(p.value)}</div>
          </div>
        </div>
      </div>`;
  wrap.addEventListener("click", (e) => {
    if (e.target === wrap) wrap.remove();
  });
  wrap.querySelector("#pd-x").addEventListener("click", () => wrap.remove());
  overlayRoot.appendChild(wrap);
}
