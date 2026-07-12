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
    show() { renderCollection(); },
  });

  let collectionTab = "pennies";
  let selectedMasteryPack = "standard";

  function renderCollection() {
    const scr = screensCtl.screens.collection; if (!scr || !scr.container) return;
    const el = scr.container.el;
    el.querySelector("#collection-head-kicker").textContent = t("col.headKicker");
    el.querySelector("#collection-head-title").textContent = t("col.headTitle");
    const tabs = [
      ["pennies", `${t("col.pennies")} (${G.collection.length})`],
      ["albums", t("col.albums")],
      ["pack-mastery", `${t("col.packMastery")} (${G.packMasteryPoints} MP)`],
      ["pennypedia", `${t("col.pennypedia")} (${Object.keys(normalizePennypedia(G.pennypedia).entries).length})`],
      ["achievements", `${t("col.achievements")} (${Object.values(normalizeAchievements(G.achievements)).filter((a) => a.completed).length}/${Object.keys(ACHIEVEMENT_DEFS).length})`],
      ["contracts", `${t("col.contracts")} (${G.contracts.length})`],
    ];
    const tabRoot = el.querySelector("#collection-tabs");
    tabRoot.innerHTML = "";
    for (const [key, label] of tabs) {
      const b = document.createElement("button");
      b.textContent = label;
      b.type = "button";
      b.className = collectionTab === key ? "active" : "";
      b.setAttribute("aria-current", collectionTab === key ? "page" : "false");
      b.addEventListener("click", () => { collectionTab = key; play("pop"); renderCollection(); });
      tabRoot.appendChild(b);
    }
    const panel = el.querySelector("#collection-panel");
    if (collectionTab === "albums") { renderAlbumsInto(panel); return; }
    if (collectionTab === "pack-mastery") { renderPackMasteryInto(panel); return; }
    if (collectionTab === "pennypedia") { renderPennypediaInto(panel); return; }
    if (collectionTab === "achievements") { renderAchievementsInto(panel); return; }
    if (collectionTab === "contracts") { ensureContracts(false); renderContractsInto(panel); return; }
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
      b.addEventListener("click", () => { G.filter = f; play("pop"); renderCollection(); });
      panel.querySelector("#col-filters").appendChild(b);
    }
    const chip = document.createElement("div");
    chip.className = "chip";
    chip.textContent = t("col.summary", { pennies: filtered.length, sets: uniqueSets });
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
    G.packMasteryInvestments = normalizePackMasteryInvestments(G.packMasteryInvestments);
    const available = Object.keys(PACKS).filter((key) => packUnlocked(key) || (G.packs[key] || 0) > 0 || (G.packMastery[key] || 0) > 0);
    if (!available.includes(selectedMasteryPack)) selectedMasteryPack = available[0] || "standard";
    const key = selectedMasteryPack;
    const pack = PACKS[key];
    const opened = G.packMastery[key] || 0;
    const earned = earnedPackMasteryLevel(key);
    const trained = packMasteryInvestmentLevel(key);
    const effective = packMasteryLevel(key);
    const nextCost = packTrainingCost(key, trained);
    const fixedDistribution = key === "certified" || key === "lawsuit";
    const selectors = Object.keys(PACKS).map((packKey) => {
      const candidate = PACKS[packKey];
      const usable = available.includes(packKey);
      const candidateLevel = packMasteryInvestmentLevel(packKey);
      const candidateCost = packTrainingCost(packKey, candidateLevel);
      return `<button class="pack-training-pick ${packKey === key ? "selected" : ""}" data-training-pack="${packKey}" ${usable ? "" : "disabled"} style="--pack-a:${candidate.colors[0]};--pack-b:${candidate.colors[1]};">
        ${packMiniIcon(packKey)}<span><b>${escapeHtml(candidate.name)}</b><small>${usable ? `${G.packs[packKey] || 0} owned · +${candidateLevel} trained${candidateCost ? ` · next ${candidateCost} MP` : " · maxed"}` : `Unlocks week ${candidate.unlockWeek}`}</small></span>
      </button>`;
    }).join("");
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
    root.querySelectorAll("[data-training-pack]").forEach((button) => button.addEventListener("click", () => {
      selectedMasteryPack = button.dataset.trainingPack;
      play("pop"); renderPackMasteryInto(root);
    }));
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
            <div>${escapeHtml(t("penny.marks"))}: <b>${escapeHtml(markDisplayNames(p).join(", ") || t("error.None"))}</b>${pennyMarkCount(p) ? ` (${pennyMarks(p).reduce((mult, mark) => mult * (Number(mark.bonus) || 1), 1).toFixed(2)}x)` : ""}</div>
            <div>${escapeHtml(t("penny.auth"))}: ${escapeHtml(authName(p.authenticator))} (${p.authenticator.mult}x)</div>
            <div>${escapeHtml(t("penny.market"))}: ${p.marketDemand.toFixed(2)}x • ${escapeHtml(t("penny.rarity"))} ${p.rarityMod.toFixed(1)}x</div>
            <div style="margin-top:0.5rem;font-family:'Press Start 2P';font-size:0.875rem;">${escapeHtml(t("penny.value"))} ${fmt$(p.value)}</div>
          </div>
        </div>
      </div>`;
    wrap.addEventListener("click", (e) => { if (e.target === wrap) wrap.remove(); });
    wrap.querySelector("#pd-x").addEventListener("click", () => wrap.remove());
    overlayRoot.appendChild(wrap);
  }

