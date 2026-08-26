// ---- ITEMS screen ----
screensCtl.registerScreen("items", {
  validStates: ["items"],
  create() {
    const s = makeScreen(screensRoot);
    s.el.innerHTML = `
        <div class="table-bg collection-screen items-screen">
          <div class="collection-workspace">
            <aside class="collection-sidebar pixel-border" aria-label="Item sections">
              <div class="collection-sidebar-head items-sidebar-head"><span id="items-head-kicker"></span><b id="items-head-title"></b></div>
              <nav id="items-tabs" class="collection-side-tabs" aria-label="Item sections"></nav>
            </aside>
            <div id="items-panel" class="collection-panel"></div>
          </div>
        </div>`;
    return s;
  },
  show() {
    renderItems();
  },
});

let itemsTab = "wallet";
let selectedDollarId = "";
let selectedPrinterPartId = "";
// The inventory shows one fixed 3-across, 2-down page of cards at a time.
const DOLLAR_PAGE_SIZE = 6;
let dollarPage = 1;

function itemMarkBadges(marks) {
  const list = normalizeDollarMarks(marks);
  return list.length
    ? list
        .map(
          (mark) =>
            `<span class="item-mark ${mark.smudge ? "smudge" : mark.raymond ? "raymond" : ""}">${escapeHtml(errorName(mark))}</span>`,
        )
        .join("")
    : `<span class="item-mark clean">${escapeHtml(t("items.clean"))}</span>`;
}

function renderItems() {
  const scr = screensCtl.screens.items;
  if (!scr || !scr.container) return;
  G.charms = normalizeCharms(G.charms);
  G.dollars = normalizeDollars(G.dollars);
  G.wallet = normalizeWallet(G.wallet, G.dollars);
  G.printerParts = normalizePrinterParts(G.printerParts);
  G.printerRig = normalizePrinterRig(G.printerRig, G.printerParts);
  if (itemsTab === "printer" && !printerRigUnlocked()) itemsTab = "wallet";
  if (
    selectedDollarId &&
    !G.dollars.some(
      (dollar) =>
        dollar.id === selectedDollarId && !G.wallet.includes(dollar.id),
    )
  )
    selectedDollarId = "";
  const el = scr.container.el;
  el.querySelector("#items-head-kicker").textContent = t("items.headKicker");
  el.querySelector("#items-head-title").textContent = t("items.headTitle");
  const charmCount = Object.values(G.charms).reduce(
    (sum, count) => sum + count,
    0,
  );
  const tabs = [
    ["wallet", `${t("items.wallet")} (${walletDollarCount()}/${WALLET_SIZE})`],
    ["charms", `${t("items.charms")} (${charmCount})`],
    ...(printerRigUnlocked()
      ? [["printer", `PRINTER RIG (${G.printerParts.length})`]]
      : []),
  ];
  el.querySelector("#items-tabs").innerHTML = tabs
    .map(
      ([key, label]) =>
        `<button data-items-tab="${key}" class="${itemsTab === key ? "active" : ""}" aria-current="${itemsTab === key ? "page" : "false"}">${label}</button>`,
    )
    .join("");
  el.querySelectorAll("[data-items-tab]").forEach((button) =>
    button.addEventListener("click", () => {
      itemsTab = button.dataset.itemsTab;
      selectedDollarId = "";
      selectedPrinterPartId = "";
      dollarPage = 1;
      play("pop");
      renderItems();
    }),
  );
  const panel = el.querySelector("#items-panel");
  if (itemsTab === "charms") renderCharmsInto(panel);
  else if (itemsTab === "printer") renderPrinterRigInto(panel);
  else renderWalletInto(panel);
  paintIcons(el);
}

function renderWalletInto(root) {
  if (!root) return;
  const dollars = normalizeDollars(G.dollars);
  const byId = Object.fromEntries(dollars.map((dollar) => [dollar.id, dollar]));
  const wallet = normalizeWallet(G.wallet, dollars);
  const unlocked = dollars.length > 0;
  const slots = wallet
    .map((id, index) => {
      const dollar = id && byId[id];
      if (!dollar)
        return `<button class="wallet-slot empty" data-wallet-slot="${index}" ${unlocked ? "" : "disabled"}><span>${escapeHtml(t("items.slot", { n: index + 1 }))}</span><b>${escapeHtml(selectedDollarId ? t("items.placeHere") : t("items.empty"))}</b><small>${escapeHtml(selectedDollarId ? t("items.clickToEquip") : t("items.winFromGumball"))}</small></button>`;
      const rarity = dollarRarity(dollar.type);
      return `<button class="wallet-slot filled rarity-${rarity.toLowerCase().replace(/\s+/g, "-")}" data-wallet-slot="${index}" data-wallet-dollar="${escapeHtml(dollar.id)}" draggable="true">
        <span>${escapeHtml(t("items.slotActive", { n: index + 1 }))} · ${escapeHtml(rarity)}</span><b>${escapeHtml(dollarName(dollar.type))}</b><div class="wallet-bill">$1</div><small>${escapeHtml(dollarDesc(dollar.type))}</small><div class="item-marks">${itemMarkBadges(dollar.marks)}</div><em>${escapeHtml(selectedDollarId ? t("items.clickToReplace") : t("items.clickToRemove"))}</em>
      </button>`;
    })
    .join("");
  const totalPages = Math.max(1, Math.ceil(dollars.length / DOLLAR_PAGE_SIZE));
  dollarPage = Math.min(Math.max(1, dollarPage), totalPages);
  const pageStart = (dollarPage - 1) * DOLLAR_PAGE_SIZE;
  const pageDollars = dollars.slice(pageStart, pageStart + DOLLAR_PAGE_SIZE);
  const inventory = pageDollars
    .map((dollar) => {
      const slot = wallet.indexOf(dollar.id);
      const selected = selectedDollarId === dollar.id;
      const rarity = dollarRarity(dollar.type);
      const badge =
        slot >= 0
          ? t("items.activeSlot", { n: slot + 1 })
          : selected
            ? t("items.selectASlot")
            : t("items.inventory");
      const hint =
        slot >= 0
          ? t("items.clickToUnequip")
          : selected
            ? t("items.clickAWalletSlot")
            : t("items.clickToPlace");
      return `<button class="dollar-inventory-card rarity-${rarity.toLowerCase().replace(/\s+/g, "-")} ${slot >= 0 ? "equipped" : ""} ${selected ? "selected" : ""}" data-dollar-pick="${escapeHtml(dollar.id)}" draggable="true">
        <span>${escapeHtml(badge)} · ${escapeHtml(rarity)}</span>
        <div class="dollar-card-head"><div class="mini-dollar">$1</div><b>${escapeHtml(dollarName(dollar.type))}</b></div>
        <q>${escapeHtml(dollarQuote(dollar.type))}</q><p>${escapeHtml(dollarDesc(dollar.type))}</p>
        <div class="item-marks">${itemMarkBadges(dollar.marks)}</div>
        <small>${escapeHtml(t("items.raymondValue"))} · ${escapeHtml(hint)}</small>
      </button>`;
    })
    .join("");
  const smudgeBoost = hasWalletDollar("smudgeDollar")
    ? Math.max(0, Number(G.weekStats.smudges) || 0)
    : 0;
  root.innerHTML = `
      <section class="wallet-panel pixel-border">
        <header><div><span>${escapeHtml(t("items.sixSlots"))}</span><h2>${escapeHtml(t("items.dollarWallet"))}</h2><p>${escapeHtml(t("items.walletBlurb"))}</p></div><strong>${wallet.filter(Boolean).length}/${WALLET_SIZE}</strong></header>
        <div class="wallet-status-row">
          <span>${escapeHtml(t("items.nextDayValue"))} <b>${Number(G.dollarValueBonus) === 1.5 ? escapeHtml(t("items.bonusActive")) : "1.0x"}</b></span>
          <span>${escapeHtml(t("items.smudgeBoost"))} <b>+${smudgeBoost}%</b></span>
          <span>${escapeHtml(t("items.dollarMarks"))} <b>${escapeHtml(t("items.raymondPaysZero"))}</b></span>
        </div>
        <div class="wallet-grid ${unlocked ? "" : "locked"}">${slots}</div>
        ${unlocked ? "" : `<div class="wallet-locked-note">${escapeHtml(t("items.walletLocked"))}</div>`}
      </section>
      <section class="dollar-inventory pixel-border" data-wallet-inventory-drop>
        <header><div><span>${escapeHtml(t("items.ownedDollars"))}</span><h2>${escapeHtml(t("items.walletInventory"))}</h2></div><strong>${dollars.length}</strong></header>
        <div class="dollar-inventory-grid">${inventory || `<div class="items-empty">${escapeHtml(t("items.noDollars"))}</div>`}</div>
        ${
          totalPages > 1
            ? `<div class="dollar-inventory-pager">
          <button type="button" data-dollar-page="prev" ${dollarPage <= 1 ? "disabled" : ""}>PREV</button>
          <span>PAGE ${dollarPage} / ${totalPages}</span>
          <button type="button" data-dollar-page="next" ${dollarPage >= totalPages ? "disabled" : ""}>NEXT</button>
        </div>`
            : ""
        }
      </section>`;

  const finishEdit = () => {
    selectedDollarId = "";
    play("pop");
    scheduleSave();
    renderItems();
    renderTopbar();
  };
  root.querySelectorAll("[data-dollar-page]").forEach((button) => {
    button.addEventListener("click", () => {
      dollarPage += button.dataset.dollarPage === "next" ? 1 : -1;
      play("pop");
      renderItems();
    });
  });
  root.querySelectorAll("[data-dollar-pick]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.dollarPick;
      const at = G.wallet.indexOf(id);
      if (at >= 0) {
        removeDollarFromWallet(at);
        finishEdit();
        return;
      }
      const empty = G.wallet.findIndex((current) => !current);
      if (empty >= 0) {
        placeDollarInWallet(id, empty);
        finishEdit();
        return;
      }
      selectedDollarId = selectedDollarId === id ? "" : id;
      play("pop");
      renderItems();
    });
    button.addEventListener(
      "dragstart",
      (event) =>
        event.dataTransfer &&
        event.dataTransfer.setData("text/plain", button.dataset.dollarPick),
    );
  });
  root.querySelectorAll("[data-wallet-slot]").forEach((button) => {
    const slot = Number(button.dataset.walletSlot);
    button.addEventListener("dragover", (event) => event.preventDefault());
    button.addEventListener("drop", (event) => {
      event.preventDefault();
      const id = event.dataTransfer && event.dataTransfer.getData("text/plain");
      if (id && placeDollarInWallet(id, slot)) finishEdit();
    });
    button.addEventListener("dragstart", (event) => {
      const id = button.dataset.walletDollar;
      if (id && event.dataTransfer)
        event.dataTransfer.setData("text/plain", id);
    });
    button.addEventListener("click", () => {
      if (selectedDollarId) {
        placeDollarInWallet(selectedDollarId, slot);
        finishEdit();
      } else if (G.wallet[slot]) {
        removeDollarFromWallet(slot);
        finishEdit();
      }
    });
  });
  const inventoryDrop = root.querySelector("[data-wallet-inventory-drop]");
  inventoryDrop.addEventListener("dragover", (event) => event.preventDefault());
  inventoryDrop.addEventListener("drop", (event) => {
    event.preventDefault();
    const id = event.dataTransfer && event.dataTransfer.getData("text/plain");
    const slot = G.wallet.indexOf(id);
    if (slot >= 0) {
      removeDollarFromWallet(slot);
      finishEdit();
    }
  });
}

function renderPrinterRigInto(root) {
  if (!root) return;
  G.printerParts = normalizePrinterParts(G.printerParts);
  G.printerRig = normalizePrinterRig(G.printerRig, G.printerParts);
  if (
    selectedPrinterPartId &&
    !G.printerParts.some((part) => part.id === selectedPrinterPartId)
  )
    selectedPrinterPartId = "";
  const unlocked = printerRigUnlocked();
  const byId = Object.fromEntries(
    G.printerParts.map((part) => [part.id, part]),
  );
  const stats = printerRigStats();
  const preview = previewPrinterRigPennies();
  const slots = Array.from({ length: PRINTER_RIG_SIZE }, (_, index) => {
    if (index === PRINTER_RIG_CORE_SLOT)
      return `<div class="printer-rig-slot core"><span>CORE</span><b>${icon("printer", "spr-lg")}</b><small>CONNECT PARTS</small></div>`;
    const id = G.printerRig[index];
    const part = byId[id];
    const def = part && PRINTER_PART_DEFS[part.type];
    const functional = stats.functionalSlots.has(index);
    return `<button class="printer-rig-slot ${part ? "filled" : "empty"} ${part && !functional ? "inactive" : ""}" data-printer-slot="${index}" ${unlocked ? "" : "disabled"} ${part ? `draggable="true" data-printer-part="${escapeHtml(part.id)}"` : ""}>
        ${part ? `<span>${escapeHtml(def.rarity)}${functional ? "" : " · INACTIVE"}</span><b>${icon(def.icon, "spr-lg")} ${escapeHtml(def.name)}</b><small>${escapeHtml(def.desc)}</small>` : `<span>SLOT ${index + 1}</span><b>${escapeHtml(selectedPrinterPartId ? "INSTALL HERE" : "EMPTY")}</b><small>${escapeHtml(selectedPrinterPartId ? "Click or drop selected part" : "Drop a part here")}</small>`}
      </button>`;
  }).join("");
  const parts = G.printerParts
    .map((part) => {
      const def = PRINTER_PART_DEFS[part.type];
      const slot = G.printerRig.indexOf(part.id);
      const selected = selectedPrinterPartId === part.id;
      return `<article class="printer-part-card ${slot >= 0 ? "installed" : ""} ${selected ? "selected" : ""}" data-printer-pick="${escapeHtml(part.id)}" draggable="true">
        <span>${escapeHtml(def.rarity)}${slot >= 0 ? ` · GRID ${slot + 1}` : ""}</span><h3>${icon(def.icon)} ${escapeHtml(def.name)}</h3><p>${escapeHtml(def.desc)}</p><small>Scrap: ${def.scrap}</small><button data-printer-scrap="${escapeHtml(part.id)}">SCRAP</button>
      </article>`;
    })
    .join("");
  root.innerHTML = `
      <section class="printer-rig-panel pixel-border ${unlocked ? "" : "locked"}">
        <header><div><span>PACK-BUILT INDUSTRY</span><h2>PRINTER RIG</h2><p>${unlocked ? "Drag parts into the grid. Only parts connected to the Core work; Heat can throttle or shut down tonight's payout." : "Buy your first copper printer in the Shop to unlock the rig."}</p></div><strong>${unlocked ? `${stats.activeCount}/8` : "LOCKED"}</strong></header>
        <div class="printer-rig-status"><span>Tonight: <b>${preview.offline ? "OFFLINE" : `${preview.pennies}+ pennies`}</b></span><span>Output: <b>+${Math.round(stats.output * 100)}%</b></span><span>Heat: <b class="${stats.offline ? "danger" : stats.throttled ? "warning" : ""}">${stats.heat}/8</b></span><span>Scrap: <b>${G.printerScrap || 0}</b></span></div>
        <div class="printer-rig-grid">${slots}</div>
        <p class="printer-rig-note">5+ Heat: −10% output. 8+ Heat: offline. Fractional output is saved for future nights.</p>
      </section>
      <section class="printer-part-inventory pixel-border" data-printer-inventory-drop>
        <header><div><span>PART LOCKER</span><h2>PRINTER PARTS</h2><p>Manual paid packs can find parts. Scrap duplicates to craft a Common replacement.</p></div><button data-printer-craft ${G.printerScrap >= 10 ? "" : "disabled"}>CRAFT COMMON · 10 SCRAP</button></header>
        <div class="printer-part-grid">${parts || `<div class="items-empty">No parts yet. Keep cracking paid packs.</div>`}</div>
      </section>`;
  const finish = () => {
    selectedPrinterPartId = "";
    play("pop");
    scheduleSave();
    renderItems();
  };
  root.querySelectorAll("[data-printer-pick]").forEach((card) => {
    card.addEventListener("click", (event) => {
      if (event.target.closest("[data-printer-scrap]")) return;
      const id = card.dataset.printerPick;
      const slot = G.printerRig.indexOf(id);
      if (slot >= 0) {
        removePrinterPartFromRig(slot);
        finish();
        return;
      }
      selectedPrinterPartId = selectedPrinterPartId === id ? "" : id;
      play("pop");
      renderItems();
    });
    card.addEventListener(
      "dragstart",
      (event) =>
        event.dataTransfer &&
        event.dataTransfer.setData(
          "application/x-pq-printer-part",
          card.dataset.printerPick,
        ),
    );
  });
  root.querySelectorAll("[data-printer-scrap]").forEach((button) =>
    button.addEventListener("click", () => {
      const part = scrapPrinterPart(button.dataset.printerScrap);
      if (part) {
        toast(`Scrapped ${PRINTER_PART_DEFS[part.type].name}.`);
        finish();
      }
    }),
  );
  root.querySelectorAll("[data-printer-slot]").forEach((slot) => {
    const index = Number(slot.dataset.printerSlot);
    slot.addEventListener("dragover", (event) => event.preventDefault());
    slot.addEventListener("drop", (event) => {
      event.preventDefault();
      const id =
        event.dataTransfer &&
        event.dataTransfer.getData("application/x-pq-printer-part");
      if (id && placePrinterPart(id, index)) finish();
    });
    slot.addEventListener("dragstart", (event) => {
      const id = slot.dataset.printerPart;
      if (id && event.dataTransfer)
        event.dataTransfer.setData("application/x-pq-printer-part", id);
    });
    slot.addEventListener("click", () => {
      if (
        selectedPrinterPartId &&
        placePrinterPart(selectedPrinterPartId, index)
      )
        finish();
      else if (G.printerRig[index]) {
        removePrinterPartFromRig(index);
        finish();
      }
    });
  });
  root.querySelector("[data-printer-craft]").addEventListener("click", () => {
    const part = craftCommonPrinterPart();
    if (part) {
      toast(`Crafted ${PRINTER_PART_DEFS[part.type].name}.`);
      finish();
    }
  });
  const drop = root.querySelector("[data-printer-inventory-drop]");
  drop.addEventListener("dragover", (event) => event.preventDefault());
  drop.addEventListener("drop", (event) => {
    event.preventDefault();
    const id =
      event.dataTransfer &&
      event.dataTransfer.getData("application/x-pq-printer-part");
    const slot = G.printerRig.indexOf(id);
    if (slot >= 0) {
      removePrinterPartFromRig(slot);
      finish();
    }
  });
}

function renderCharmsInto(root) {
  if (!root) return;
  const cards = charmRegistry
    .entries()
    .map(([key, def]) => {
      const count = Math.max(0, Number(G.charms[key]) || 0);
      const owned = count > 0;
      const live = !owned
        ? t("charm.notFound")
        : key === "energyCharm"
          ? t("charm.energyLive", { energy: energyCharmCarryover() })
          : key === "smudgeCharm"
            ? t("charm.smudgeLive")
            : charmDesc(key);
      const badge = owned
        ? `${t("charm.owned")}${count > 1 ? ` ×${count}` : ""}`
        : t("charm.notFound");
      const armed = pendingCharmEffect() === key;
      const action =
        def.consumable && owned
          ? `<button data-activate-charm="${key}" ${armed || (key === "internCharm" && G.energy >= currentEnergyMax()) ? "disabled" : ""}>${armed ? "ARMED FOR NEXT PACK" : "USE NOW"}</button>`
          : "";
      return `<article class="charm-card pixel-border ${owned ? "owned" : "locked"}">
        <div class="charm-icon">${icon(def.icon, "spr-lg")}</div><div><span>${escapeHtml(badge)}</span><h2>${escapeHtml(charmName(key))}</h2><p>${escapeHtml(charmDesc(key))}</p><small>${escapeHtml(live)}</small>${action}</div>
      </article>`;
    })
    .join("");
  root.innerHTML = `<section class="charms-panel"><header class="items-panel-head pixel-border"><div><span>${escapeHtml(t("charm.gumballItems"))}</span><h2>${escapeHtml(t("items.charms"))}</h2><p>${escapeHtml(t("charm.blurb"))}</p></div><strong>${Object.values(G.charms).filter((count) => count > 0).length}/${Object.keys(CHARM_DEFS).length}</strong></header><div class="charm-grid">${cards}</div></section>`;
  root
    .querySelectorAll("[data-activate-charm]")
    .forEach((button) =>
      button.addEventListener("click", () =>
        activateCharm(button.dataset.activateCharm),
      ),
    );
}

function renderAlbumsInto(root) {
  if (!root) return;
  refreshAlbumCompletion(false);
  const rows = Object.entries(ALBUM_DEFS)
    .map(([key, def]) => {
      const progress = albumProgress(key);
      const savedTier = (G.albums[key] && G.albums[key].tier) || 0;
      const nextTier = ALBUM_TIERS[Math.min(savedTier, ALBUM_TIERS.length - 1)];
      const slots = progress.slots
        .map((slot) => {
          const target = Math.ceil(slot.count * nextTier.requirement);
          const shown = Math.min(16, target);
          const filled = Math.round(Math.min(1, slot.have / target) * shown);
          return `
          <div class="album-page">
            <div class="album-slot-head">
              <span>${slot.label}</span><span>${Math.min(slot.have, target)}/${target}</span>
            </div>
            <div class="album-stickers">${Array.from({ length: shown }, (_, index) => `<span class="album-sticker ${index < filled ? "found" : ""}">${index < filled ? "1¢" : "?"}</span>`).join("")}</div>
          </div>`;
        })
        .join("");
      return `
        <div class="paper-bg pixel-border" style="padding:0.875rem;">
          <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;flex-wrap:wrap;">
            <div>
              <div style="font-family:'Press Start 2P';font-size:0.75rem;color:#1a0f08;">${def.name}</div>
              <div style="font-family:'VT323';font-size:1.125rem;color:#5a2a0f;margin-top:0.25rem;">${def.rewardText}</div>
            </div>
            <div class="album-tier-stack">${ALBUM_TIERS.map((tier, index) => `<span class="${index < savedTier ? "earned" : index === savedTier ? "next" : ""}">${tier.name}</span>`).join("")}</div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(13rem,1fr));gap:0.5rem;margin-top:0.75rem;">${slots}</div>
        </div>`;
    })
    .join("");
  root.innerHTML = `
      <div class="paper-bg pixel-border" style="padding:0.875rem;margin-bottom:0.75rem;color:#1a0f08;">
        <div style="font-family:'Press Start 2P';font-size:0.75rem;">COLLECTION ALBUMS</div>
        <div style="font-family:'VT323';font-size:1.125rem;margin-top:0.25rem;">Fill the coin holes like a real book. Five permanent tiers amplify each reward and survive every reset.</div>
      </div>
      <div style="display:grid;gap:0.75rem;">${rows}</div>`;
}

function renderPennypediaInto(root) {
  if (!root) return;
  G.pennypedia = normalizePennypedia(G.pennypedia);
  const entries = Object.values(G.pennypedia.entries).sort(
    (a, b) => (b.firstFoundAt || 0) - (a.firstFoundAt || 0),
  );
  const pediaProgress = pennypediaMilestoneProgress();
  const foundCatalog = pediaProgress.found;
  const groups = [...new Set(PEDIA_CATALOG.map((entry) => entry.group))];
  const museum = groups
    .map(
      (group) => `
      <section class="pedia-shelf">
        <h3>${group}</h3>
        <div class="pedia-grid">${PEDIA_CATALOG.filter(
          (entry) => entry.group === group,
        )
          .map((entry) => {
            const found = !!G.pennypedia.catalog[entry.id];
            return `<div class="pedia-specimen ${found ? "found" : "missing"}"><span class="pedia-coin">${found ? "1¢" : "?"}</span><b>${found ? escapeHtml(entry.name) : "UNKNOWN"}</b><small>${found ? "CATALOGED" : "MISSING SILHOUETTE"}</small></div>`;
          })
          .join("")}</div>
      </section>`,
    )
    .join("");
  const records = entries
    .slice(0, 120)
    .map((entry) => {
      const pack = PACKS[entry.sourcePack] || PACKS.standard;
      const foundAt = finiteNumber(entry.firstFoundAt, 0);
      const date =
        foundAt > 0 ? new Date(foundAt).toLocaleDateString() : "Unknown";
      return `<div class="pedia-record"><span class="pedia-record-coin">1¢</span><div><b>${escapeHtml(entry.name)}</b><small>${escapeHtml(entry.bestGrade)} · best ${fmt$(entry.bestValue)} · ×${entry.count}</small><small>First found ${date} (${escapeHtml(entry.firstFoundWeek)}) · ${escapeHtml(pack.name)}</small><em>${escapeHtml(entry.lore)}</em></div></div>`;
    })
    .join("");
  root.innerHTML = `
      <div class="pedia-header pixel-border"><div><h2>PENNYPEDIA</h2><p>Raymond's permanent museum. Exact variants remember their first find, best grade, value and source pack.</p></div><div class="pedia-count"><b>${foundCatalog}/${PEDIA_CATALOG.length}</b><span>SPECIMENS</span><small>${pediaProgress.next ? `NEXT CURATOR MILESTONE ${foundCatalog}/${pediaProgress.next.target} · +${pediaProgress.next.masteryPoints} MP` : "CATALOG COMPLETE · EVERY CURATOR MILESTONE CLAIMED"}</small><small>${entries.length.toLocaleString()} exact variants</small></div></div>
      <div class="pedia-book">${museum}</div>
      <div class="pedia-records"><h2>DISCOVERY LEDGER</h2>${records || `<p class="pedia-empty">The cases are empty. Raymond says that makes them easier to insure.</p>`}</div>`;
}

function renderAchievementsInto(root) {
  if (!root) return;
  G.achievements = normalizeAchievements(G.achievements);
  G.stats = normalizeStats(G.stats);
  checkAchievements(false);
  const completed = Object.values(G.achievements).filter(
    (entry) => entry.completed,
  ).length;
  const rows = Object.entries(ACHIEVEMENT_DEFS)
    .map(([key, def]) => {
      const progress = achievementProgress(key);
      const done = G.achievements[key] && G.achievements[key].completed;
      const rewardMp = Math.max(0, Math.floor(Number(def.masteryPoints) || 0));
      const target = finiteNumber(progress.target, 0);
      const pct =
        target > 0
          ? Math.max(0, Math.min(100, (progress.value / target) * 100))
          : done
            ? 100
            : 0;
      return `
        <div class="paper-bg pixel-border" style="padding:0.875rem;color:#1a0f08;">
          <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:flex-start;flex-wrap:wrap;">
            <div style="flex:1;min-width:14rem;">
              <div style="font-family:'Press Start 2P';font-size:0.75rem;line-height:1.35;">${escapeHtml(def.title)}</div>
              <div style="font-family:'VT323';font-size:1.125rem;color:#5a2a0f;margin-top:0.25rem;">${escapeHtml(def.requirement)}</div>
            </div>
            <div style="display:flex;gap:0.4rem;align-items:center;flex-wrap:wrap;justify-content:flex-end;">
              <div class="chip" style="background:var(--copper);color:#1a0f08;">+${rewardMp} MP</div>
              <div class="chip" style="background:${done ? "var(--mint)" : "#1a0f08"};color:${done ? "#1a0f08" : "#f4e4bc"};">${done ? "COMPLETE" : def.scope.toUpperCase()}</div>
            </div>
          </div>
          <div style="display:flex;justify-content:space-between;font-family:'Press Start 2P';font-size:0.5625rem;margin-top:0.625rem;">
            <span>PROGRESS</span><span>${progress.label}</span>
          </div>
          <div style="height:0.75rem;background:#1a0f08;border:0.125rem solid #000;margin-top:0.375rem;"><div style="height:100%;width:${pct}%;background:${done ? "var(--mint)" : "var(--accent)"};"></div></div>
        </div>`;
    })
    .join("");
  root.innerHTML = `
      <div class="paper-bg pixel-border" style="padding:0.875rem;margin-bottom:0.75rem;color:#1a0f08;">
        <div style="font-family:'Press Start 2P';font-size:0.75rem;">ACHIEVEMENTS</div>
        <div style="font-family:'VT323';font-size:1.125rem;margin-top:0.25rem;">${completed}/${Object.keys(ACHIEVEMENT_DEFS).length} complete. Each achievement pays its listed one-time permanent MP reward. Run achievements reset their setup on a fresh run; lifetime achievements keep counting.</div>
      </div>
      <div style="display:grid;gap:0.75rem;">${rows}</div>`;
}

function rewardLabel(reward) {
  const parts = [];
  if (reward.cash) parts.push(fmt$(reward.cash));
  if (reward.red) parts.push(`${icon("redpenny2")} ${reward.red}`);
  if (reward.pipes) parts.push(`${icon("pipe")} ${reward.pipes}`);
  if (reward.mastery) parts.push(`+${reward.mastery} MP`);
  if (reward.hype)
    parts.push(`+${Math.round(finiteNumber(reward.hype, 0) * 100)}% hype`);
  return parts.join(" · ") || "Raymond nods";
}

function renderContractsInto(root) {
  if (!root) return;
  ensureContracts(false);
  const rows = G.contracts
    .map((contract) => {
      const have = contractProgress(contract);
      const count = Math.max(1, finiteNumber(contract.count, 1));
      const ready = have >= count;
      const pct = Math.max(0, Math.min(100, (have / count) * 100));
      const heldBonus =
        Math.max(0, Number(contract.pinnedDays) || 0) *
        Math.round(CONTRACT_PIN_DAILY_BONUS * 100);
      const cashSettlement = contractSettlementReward(contract, "cash");
      const masterySettlement = contractSettlementReward(contract, "mastery");
      const localizedTitle = contractTitle(contract);
      // Unknown titles can come from an old or malformed save. Keep the raw
      // fallback explicitly escaped even while known title ids localize.
      const displayTitle =
        localizedTitle === contract.title
          ? `${escapeHtml(contract.title)}`
          : escapeHtml(localizedTitle);
      return `
        <div class="paper-bg pixel-border" style="padding:0.875rem;color:#1a0f08;">
          <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;flex-wrap:wrap;">
            <div>
              <div style="font-family:'Press Start 2P';font-size:0.75rem;">${displayTitle}${contract.pinned ? ` <span style="color:var(--accent);">• PINNED${heldBonus ? ` +${heldBonus}%` : ""}</span>` : ""}</div>
              <div style="font-family:'VT323';font-size:1.125rem;color:#5a2a0f;margin-top:0.25rem;">Cash out for ${rewardLabel(cashSettlement)}, or bank ${rewardLabel(masterySettlement)}.</div>
            </div>
            <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
              <button data-pin-contract="${escapeHtml(contract.id)}" style="background:${contract.pinned ? "#1a0f08" : "var(--copper)"};color:#f4e4bc;">${contract.pinned ? "UNPIN" : "PIN FOR TOMORROW"}</button>
              <button data-contract="${escapeHtml(contract.id)}" data-contract-settlement="cash" ${ready ? "" : "disabled"} style="background:${ready ? "var(--mint)" : "#aaa"};color:#1a0f08;">CASH OUT</button>
              <button data-contract="${escapeHtml(contract.id)}" data-contract-settlement="mastery" ${ready ? "" : "disabled"} style="background:${ready ? "var(--accent)" : "#aaa"};color:#fff;">BANK MP</button>
            </div>
          </div>
          <div style="display:flex;justify-content:space-between;font-family:'Press Start 2P';font-size:0.5625rem;margin-top:0.625rem;">
            <span>PROGRESS</span><span>${Math.min(have, count)}/${count}</span>
          </div>
          <div style="height:0.75rem;background:#1a0f08;border:0.125rem solid #000;margin-top:0.375rem;"><div style="height:100%;width:${pct}%;background:${ready ? "var(--mint)" : "var(--accent)"};"></div></div>
        </div>`;
    })
    .join("");
  root.innerHTML = `
      <div class="paper-bg pixel-border" style="padding:0.875rem;margin-bottom:0.75rem;color:#1a0f08;">
        <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;flex-wrap:wrap;">
          <div>
            <div style="font-family:'Press Start 2P';font-size:0.75rem;">BUYER CONTRACTS</div>
            <div style="font-family:'VT323';font-size:1.125rem;margin-top:0.25rem;">Contracts consume collection pennies. Pin one buyer to keep it tomorrow; each overnight hold adds +${Math.round(CONTRACT_PIN_DAILY_BONUS * 100)}% cash, up to +${Math.round(CONTRACT_PIN_DAILY_BONUS * CONTRACT_PIN_MAX_DAYS * 100)}%. ${escapeHtml(t("contract.sweepReward"))} Tier ${G.contractStats.tier} · ${G.contractStats.completed} completed.</div>
          </div>
          <div class="chip" style="background:#1a0f08;color:#f4e4bc;">Day ${G.day}/${DAYS_PER_WEEK}</div>
        </div>
      </div>
      <div style="display:grid;gap:0.75rem;">${rows || `<div class="pixel-border" style="background:#1a0f08;color:#f4e4bc;padding:1rem;text-align:center;font-family:'VT323';font-size:1.25rem;">No buyers left today. New offers arrive tomorrow.</div>`}</div>`;
  root
    .querySelectorAll("[data-contract]")
    .forEach((b) =>
      b.addEventListener("click", () =>
        completeContract(b.dataset.contract, b.dataset.contractSettlement),
      ),
    );
  root
    .querySelectorAll("[data-pin-contract]")
    .forEach((b) =>
      b.addEventListener("click", () => pinContract(b.dataset.pinContract)),
    );
}
