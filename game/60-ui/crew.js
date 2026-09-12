// ---- CREW screen ----
screensCtl.registerScreen("crew", {
  validStates: ["crew"],
  create() {
    const s = makeScreen(screensRoot);
    s.el.innerHTML = `<div class="table-bg" style="padding:1rem;min-height:70vh;"><div id="crew-body" style="max-width:61.25rem;margin:0 auto;"></div></div>`;
    return s;
  },
  show() {
    renderCrew();
  },
});

let crewTab = "workers";
let openWorkerPackMenu = 0;

function renderCrew() {
  const scr = screensCtl.screens.crew;
  if (!scr || !scr.container) return;
  const body = scr.container.el.querySelector("#crew-body");
  const packOptions = crewPackKeys();
  const readyCount = G.pennyWorkers.filter((worker) => {
    const pk = PACKS[worker.packKey] || PACKS.standard;
    return (
      worker.enabled &&
      worker.budget >= workerPackCost(worker.packKey) &&
      worker.energy >= packEnergyCost(worker.packKey)
    );
  }).length;
  const totalBudget = G.pennyWorkers.reduce(
    (sum, worker) => sum + worker.budget,
    0,
  );
  const rows = G.pennyWorkers
    .map((worker) => {
      if (!packOptions.includes(worker.packKey))
        worker.packKey = packOptions[0] || "standard";
      const pk = PACKS[worker.packKey] || PACKS.standard;
      const cost = workerPackCost(worker.packKey);
      const onePackShortfall = Math.max(0, cost - worker.budget);
      const energy = packEnergyCost(worker.packKey);
      const projection = projectedWorkerEconomy(worker);
      const canWork =
        worker.enabled && worker.budget >= cost && worker.energy >= energy;
      const energyPct = Math.min(
        100,
        (worker.energy / workerMaxEnergy()) * 100,
      );
      const nextBellRecovery = Math.max(
        0,
        Math.min(workerMaxEnergy(), worker.energy + WORKER_DAILY_RECOVERY) -
          worker.energy,
      );
      const xpPct = Math.min(100, ((worker.xp || 0) / 50) * 100);
      const selectedPack = PACKS[worker.packKey] || PACKS.standard;
      const packTiles = packOptions
        .map((key) => {
          const pack = PACKS[key];
          const selected = worker.packKey === key;
          return `
          <button class="crew-pack-tile ${selected ? "selected" : ""}" data-worker-pack-pick="${worker.id}" data-pack="${key}" title="${escapeHtml(packDesc(key))}">
            ${packMiniIcon(key)}
            <span class="crew-pack-copy">
              <b>${escapeHtml(packName(key))}</b>
              <small>${fmt$(workerPackCost(key))} · ${packEnergyCost(key)}${icon("energy")}</small>
            </span>
          </button>`;
        })
        .join("");
      const specOptions = [
        `<option value="">${escapeHtml(t("crew.pickAt50"))}</option>`,
      ]
        .concat(
          Object.entries(WORKER_SPECS).map(
            ([key]) =>
              `<option value="${key}" ${worker.specialization === key ? "selected" : ""}>${escapeHtml(t(`spec.${key}.name`))} · ${escapeHtml(t(`spec.${key}.desc`))}</option>`,
          ),
        )
        .join("");
      const status = !worker.enabled
        ? t("crew.paused")
        : canWork
          ? t("crew.ready")
          : worker.budget < cost
            ? t("crew.needsBudget")
            : t("crew.needsEnergy");
      const statusBg = !worker.enabled
        ? "#5a2a0f"
        : canWork
          ? "var(--mint)"
          : "#ffb000";
      const spriteFrame = (worker.id + G.day) % 3;
      const monkeySprite = ["monkey", "monkey-penny", "monkey-roll"][
        spriteFrame
      ];
      return `
        <div class="crew-worker-card pixel-border">
          <div class="crew-worker-main">
            <div class="crew-worker-sprite sprite-${spriteFrame}">
              ${pixelIcon(monkeySprite, 4)}
              <div class="crew-worker-shadow"></div>
            </div>
            <div class="crew-worker-info">
              <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                <div style="font-family:'Press Start 2P';font-size:0.6875rem;">${escapeHtml(worker.name)}</div>
                <span style="font-family:'Press Start 2P';font-size:0.5rem;background:${statusBg};color:#1a0f08;padding:0.25rem 0.375rem;border:0.125rem solid #000;">${escapeHtml(status)}</span>
              </div>
              <div style="font-family:'VT323';font-size:1rem;opacity:.82;margin-top:0.25rem;">${escapeHtml(worker.specialization ? t(`spec.${worker.specialization}.name`) : t("crew.noSpecialty"))} · ${escapeHtml(t("crew.metaLine", { packs: worker.packsOpened, pennies: worker.opened, earned: fmt$(worker.earned) }))}</div>
            </div>
            <div style="display:flex;gap:0.375rem;flex-wrap:wrap;">
              <button type="button" class="crew-action-btn ${worker.enabled ? "good" : "dark"}" data-worker-toggle="${worker.id}" aria-pressed="${worker.enabled ? "true" : "false"}">${escapeHtml(worker.enabled ? t("crew.on") : t("crew.off"))}</button>
              <button type="button" class="crew-action-btn" data-worker-rename="${worker.id}">${escapeHtml(t("crew.name"))}</button>
            </div>
          </div>
          <div class="crew-worker-grid">
            <div class="crew-panel-block assignment">
              <label class="pixel-field-label" for="worker-preset-${worker.id}">
                <span>${escapeHtml(t("crew.assignment"))}</span>
                <span class="pixel-select-wrap">
                  <select class="pixel-select" id="worker-preset-${worker.id}" data-worker-preset="${worker.id}">
                    ${Object.entries(WORKER_PRESETS)
                      .map(
                        ([key, preset]) =>
                          `<option value="${key}" ${worker.preset === key ? "selected" : ""}>${escapeHtml(preset.name)} · ${escapeHtml(preset.tag)}</option>`,
                      )
                      .join("")}
                  </select>
                  <span class="pixel-select-arrow" aria-hidden="true">▼</span>
                </span>
              </label>
              <div class="crew-pack-dropdown">
                <button class="crew-pack-current" data-worker-pack-menu="${worker.id}">
                  ${packMiniIcon(worker.packKey)}
                  <span class="crew-pack-copy">
                  <b>${escapeHtml(packName(worker.packKey))}</b>
                  <small>${fmt$(cost)} · ${energy}${icon("energy")}</small>
                  </span>
                  <span class="crew-pack-arrow">${openWorkerPackMenu === worker.id ? "▲" : "▼"}</span>
                </button>
                ${openWorkerPackMenu === worker.id ? `<div class="crew-pack-menu">${packTiles}</div>` : ""}
              </div>
              <label class="pixel-field-label crew-specialization-field" for="worker-spec-${worker.id}">
                <span>${escapeHtml(t("crew.specialization"))}</span>
                <span class="pixel-select-wrap">
                  <select class="pixel-select" id="worker-spec-${worker.id}" data-worker-spec="${worker.id}" ${worker.xp >= 50 || worker.specialization ? "" : "disabled"}>${specOptions}</select>
                  <span class="pixel-select-arrow" aria-hidden="true">▼</span>
                </span>
              </label>
            </div>
            <div class="crew-panel-block">
              <div style="font-family:'Press Start 2P';font-size:0.5rem;">${escapeHtml(t("crew.budget"))}</div>
              <div style="font-family:'Press Start 2P';font-size:0.75rem;margin-top:0.375rem;">${fmt$(worker.budget)}</div>
              <div style="font-family:'VT323';font-size:1rem;margin-top:0.25rem;">${escapeHtml(t("crew.nextPack", { cost: fmt$(cost) }))}</div>
              <div style="font-family:'VT323';font-size:1rem;margin-top:.25rem;color:${projection.netPerPack >= 0 ? "#146b48" : "#a32b1d"};">Projected ${fmt$(projection.expectedPayout)} · ${projection.netPerPack >= 0 ? "+" : "−"}${fmt$(Math.abs(projection.netPerPack))} net · break-even ${projection.breakEvenPacks} pack${projection.breakEvenPacks === 1 ? "" : "s"}</div>
            </div>
            <div class="crew-panel-block">
              <div style="display:flex;justify-content:space-between;gap:0.5rem;">
                <span style="font-family:'Press Start 2P';font-size:0.5rem;">${escapeHtml(t("crew.energy"))}</span>
                <span style="font-family:'Press Start 2P';font-size:0.5rem;">${worker.energy}/${workerMaxEnergy()}${icon("energy")}</span>
              </div>
              <div style="height:0.75rem;background:#1a0f08;border:0.125rem solid #000;margin-top:0.375rem;"><div style="height:100%;width:${energyPct}%;background:${worker.energy < energy ? "#ff4444" : "var(--mint)"};"></div></div>
              <div style="font-family:'VT323';font-size:1rem;margin-top:0.25rem;">${escapeHtml(t("crew.needs"))} ${energy}${icon("energy")} · ${escapeHtml(t("crew.nextBellRecovery", { energy: nextBellRecovery }))}${icon("energy")}</div>
            </div>
            <div class="crew-panel-block">
              <div style="display:flex;justify-content:space-between;gap:0.5rem;">
                <span style="font-family:'Press Start 2P';font-size:0.5rem;">XP</span>
                <span style="font-family:'Press Start 2P';font-size:0.5rem;">${worker.xp || 0}</span>
              </div>
              <div style="height:0.75rem;background:#1a0f08;border:0.125rem solid #000;margin-top:0.375rem;"><div style="height:100%;width:${xpPct}%;background:${worker.xp >= 50 ? "var(--mint)" : "var(--accent)"};"></div></div>
              <div style="font-family:'VT323';font-size:1rem;margin-top:0.25rem;">${escapeHtml(worker.specialization ? t("crew.specialized") : worker.xp >= 50 ? t("crew.readyToSpec") : t("crew.xpToSpec", { xp: 50 - (worker.xp || 0) }))}</div>
            </div>
          </div>
          <div class="crew-budget-row">
            <span style="font-family:'Press Start 2P';font-size:0.5rem;opacity:.75;margin-right:0.25rem;">${escapeHtml(t("crew.budget"))}</span>
            <button class="crew-action-btn good" data-worker-fund="${worker.id}" data-amount="${onePackShortfall}" ${onePackShortfall <= 0 || G.cash < onePackShortfall ? "disabled" : ""}>1 PACK +${fmt$(onePackShortfall)}</button>
            <button class="crew-action-btn" data-worker-fund="${worker.id}" data-amount="50" ${G.cash < 50 ? "disabled" : ""}>+50¢</button>
            <button class="crew-action-btn" data-worker-fund="${worker.id}" data-amount="500" ${G.cash < 500 ? "disabled" : ""}>+$5</button>
            <button class="crew-action-btn warn" data-worker-reclaim="${worker.id}" ${worker.budget <= 0 ? "disabled" : ""}>${escapeHtml(t("crew.reclaim"))}</button>
            <button class="crew-action-btn" data-worker-drink="${worker.id}" ${worker.budget < WORKER_DRINK_COST || worker.energy >= workerMaxEnergy() ? "disabled" : ""}>${escapeHtml(t("crew.drink"))} ${fmt$(WORKER_DRINK_COST)}</button>
          </div>
        </div>`;
    })
    .join("");
  const crewNav = [
    ["workers", t("crew.workers")],
    [
      "factories",
      factoryUnlocked() ? t("crew.factories") : t("crew.factoriesLocked"),
    ],
    ["mines", mineUnlocked() ? t("crew.mines") : t("crew.minesLocked")],
  ]
    .map(
      ([key, label]) =>
        `<button class="crew-side-btn ${crewTab === key ? "active" : ""}" data-crew-tab="${key}">${escapeHtml(label)}</button>`,
    )
    .join("");
  const factoriesPanel = `
      <div class="paper-bg pixel-border crew-scale-panel">
        <div class="crew-scale-title">${escapeHtml(t("crew.copperFactories"))}</div>
        <div class="crew-scale-copy">${escapeHtml(factoryUnlocked() ? t("crew.factoryBlurb") : t("crew.factoryLocked", { amount: fmt$(FACTORY_UNLOCK_EARNED) }))}</div>
        <div class="crew-scale-stats">
          <div class="crew-panel-block"><b>${escapeHtml(t("crew.owned"))}</b><span>${G.factories}</span></div>
          <div class="crew-panel-block"><b>${escapeHtml(t("crew.upgrade"))}</b><span>${escapeHtml(t("crew.lvl"))} ${G.factoryLevel}</span></div>
          <div class="crew-panel-block"><b>${escapeHtml(t("crew.daily"))}</b><span>${fmt$(factoryDailyIncome())}</span></div>
        </div>
        <div class="crew-scale-actions">
          <button class="crew-action-btn big" data-buy-factory ${!factoryUnlocked() || G.cash < factoryCost() ? "disabled" : ""}>${escapeHtml(t("crew.buyFactory"))} ${fmt$(factoryCost())}</button>
          <button class="crew-action-btn big" data-upgrade-factory ${G.factories <= 0 || G.cash < factoryUpgradeCost() ? "disabled" : ""}>${escapeHtml(t("crew.upgrade"))} ${fmt$(factoryUpgradeCost())}</button>
        </div>
      </div>`;
  const minesPanel = `
      <div class="paper-bg pixel-border crew-scale-panel">
        <div class="crew-scale-title">${escapeHtml(t("crew.copperMines"))}</div>
        <div class="crew-scale-copy">${escapeHtml(mineUnlocked() ? t("crew.mineBlurb") : t("crew.mineLocked"))}</div>
        <div class="crew-scale-stats">
          <div class="crew-panel-block"><b>${escapeHtml(t("crew.open"))}</b><span>${G.mines}</span></div>
          <div class="crew-panel-block"><b>${escapeHtml(t("crew.upgrade"))}</b><span>${escapeHtml(t("crew.lvl"))} ${G.mineLevel}</span></div>
          <div class="crew-panel-block"><b>${escapeHtml(t("crew.daily"))}</b><span>${icon("pipe")} ${mineDailyPipes()}</span></div>
        </div>
        <div class="crew-scale-actions">
          <button class="crew-action-btn big" data-buy-mine ${!mineUnlocked() || G.pipes < mineCost() ? "disabled" : ""}>${escapeHtml(t("crew.openMine"))} ${icon("pipe")} ${mineCost()}</button>
          <button class="crew-action-btn big" data-upgrade-mine ${G.mines <= 0 || G.pipes < mineUpgradeCost() ? "disabled" : ""}>${escapeHtml(t("crew.upgrade"))} ${icon("pipe")} ${mineUpgradeCost()}</button>
        </div>
      </div>`;
  const activePanel =
    crewTab === "factories"
      ? factoriesPanel
      : crewTab === "mines"
        ? minesPanel
        : `
      <div style="display:grid;gap:0.75rem;">
        ${rows || `<div class="pixel-border" style="background:#1a0f08;color:#f4e4bc;padding:1rem;text-align:center;font-family:'VT323';font-size:1.25rem;">${escapeHtml(t("crew.noCrew"))}</div>`}
      </div>`;

  body.innerHTML = `
      <div class="paper-bg pixel-border" style="padding:0.875rem;color:#1a0f08;margin-bottom:0.75rem;">
        <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;flex-wrap:wrap;">
          <div>
            <div style="font-family:'Press Start 2P';font-size:0.75rem;">${escapeHtml(t("crew.pennyCrew"))}</div>
            <div style="font-family:'VT323';font-size:1.125rem;margin-top:0.25rem;">${escapeHtml(t("crew.crewBlurb"))}</div>
          </div>
          <div class="crew-header-actions" style="display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap;">
            <div class="chip">${icon("pipe")} ${G.pipes}</div>
            <div class="chip">${escapeHtml(t("crew.ready"))} ${readyCount}/${G.pennyWorkers.length}</div>
            <div class="chip">${escapeHtml(t("crew.budget"))} ${fmt$(totalBudget)}</div>
            <button class="crew-action-btn" id="crew-explain">${escapeHtml(t("crew.raymondExplains"))}</button>
            <button class="crew-action-btn big" id="crew-hire" ${G.pipes < WORKER_HIRE_PIPE_COST ? "disabled" : ""}>${escapeHtml(t("crew.hire"))} · ${icon("pipe")} ${WORKER_HIRE_PIPE_COST}</button>
          </div>
        </div>
      </div>
      <div class="crew-layout">
        <aside class="crew-side-nav">${crewNav}</aside>
        <section class="crew-panel">${activePanel}</section>
      </div>`;
  body.querySelectorAll("[data-crew-tab]").forEach((b) =>
    b.addEventListener("click", () => {
      crewTab = b.dataset.crewTab;
      play("pop");
      renderCrew();
    }),
  );
  const hire = body.querySelector("#crew-hire");
  if (hire) hire.addEventListener("click", hirePennyWorker);
  const explain = body.querySelector("#crew-explain");
  if (explain)
    explain.addEventListener("click", () =>
      showCrewUnlockCutscene(() => refreshAll()),
    );
  body.querySelectorAll("[data-worker-pack-menu]").forEach((b) =>
    b.addEventListener("click", () => {
      const id = Number(b.dataset.workerPackMenu);
      openWorkerPackMenu = openWorkerPackMenu === id ? 0 : id;
      play("pop");
      renderCrew();
    }),
  );
  body
    .querySelectorAll("[data-worker-toggle]")
    .forEach((b) =>
      b.addEventListener("click", () =>
        togglePennyWorker(Number(b.dataset.workerToggle)),
      ),
    );
  body
    .querySelectorAll("[data-worker-rename]")
    .forEach((b) =>
      b.addEventListener("click", () =>
        renamePennyWorker(Number(b.dataset.workerRename)),
      ),
    );
  body.querySelectorAll("[data-worker-pack-pick]").forEach((b) =>
    b.addEventListener("click", () => {
      openWorkerPackMenu = 0;
      setWorkerPack(Number(b.dataset.workerPackPick), b.dataset.pack);
    }),
  );
  body
    .querySelectorAll("[data-worker-spec]")
    .forEach((sel) =>
      sel.addEventListener("change", () =>
        setWorkerSpec(Number(sel.dataset.workerSpec), sel.value),
      ),
    );
  body
    .querySelectorAll("[data-worker-preset]")
    .forEach((sel) =>
      sel.addEventListener("change", () =>
        setWorkerPreset(Number(sel.dataset.workerPreset), sel.value),
      ),
    );
  body
    .querySelectorAll("[data-worker-fund]")
    .forEach((b) =>
      b.addEventListener("click", () =>
        fundPennyWorker(Number(b.dataset.workerFund), Number(b.dataset.amount)),
      ),
    );
  body
    .querySelectorAll("[data-worker-reclaim]")
    .forEach((b) =>
      b.addEventListener("click", () =>
        reclaimWorkerBudget(Number(b.dataset.workerReclaim)),
      ),
    );
  body
    .querySelectorAll("[data-worker-drink]")
    .forEach((b) =>
      b.addEventListener("click", () =>
        buyWorkerDrink(Number(b.dataset.workerDrink)),
      ),
    );
  const bf = body.querySelector("[data-buy-factory]");
  if (bf) bf.addEventListener("click", buyFactory);
  const uf = body.querySelector("[data-upgrade-factory]");
  if (uf) uf.addEventListener("click", upgradeFactory);
  const bm = body.querySelector("[data-buy-mine]");
  if (bm) bm.addEventListener("click", buyMine);
  const um = body.querySelector("[data-upgrade-mine]");
  if (um) um.addEventListener("click", upgradeMine);
  paintIcons(body);
  paintPackIcons(body);
}

function findPennyWorker(id) {
  return G.pennyWorkers.find((worker) => worker.id === id) || null;
}

function hirePennyWorker() {
  if (!G.crewUnlocked || G.pipes < WORKER_HIRE_PIPE_COST) return;
  const id = G.nextWorkerId++;
  G.pipes -= WORKER_HIRE_PIPE_COST;
  G.pennyWorkers.push({
    id,
    name: `Penny Monkey ${id}`,
    enabled: true,
    packKey: "standard",
    budget: 0,
    energy: workerMaxEnergy(),
    earned: 0,
    opened: 0,
    packsOpened: 0,
    xp: 0,
    specialization: "",
    preset: "safe",
  });
  play("buy");
  moneyBurst();
  toast("Crew hired. Give them a budget before day end.");
  grantBeerBoyDrink();
  scheduleSave();
  refreshAll();
}

function renamePennyWorker(id) {
  const worker = findPennyWorker(id);
  if (!worker) return;
  const existing = overlayRoot.querySelector(".crew-rename-modal");
  if (existing) existing.remove();
  const wrap = document.createElement("div");
  wrap.className = "modal-wrap crew-rename-modal";
  wrap.innerHTML = `
    <div class="paper-bg pixel-border menu-modal-card" role="dialog" aria-modal="true" aria-labelledby="crew-rename-title">
      <div class="menu-modal-head">
        <div>
          <div class="menu-modal-kicker">${escapeHtml(t("crew.name"))}</div>
          <h2 id="crew-rename-title">${escapeHtml(t("crew.renameTitle"))}</h2>
        </div>
        <button type="button" data-crew-rename-cancel aria-label="${escapeHtml(t("crew.cancel"))}">×</button>
      </div>
      <form class="crew-rename-form">
        <label class="pixel-field-label" for="crew-rename-input">
          <span>${escapeHtml(t("crew.renameHint"))}</span>
          <input class="pixel-input" id="crew-rename-input" maxlength="24" value="${escapeHtml(worker.name)}" autocomplete="off" required>
        </label>
        <div class="crew-rename-actions">
          <button type="button" data-crew-rename-cancel>${escapeHtml(t("crew.cancel"))}</button>
          <button type="submit" class="crew-action-btn good">${escapeHtml(t("crew.saveName"))}</button>
        </div>
      </form>
    </div>`;
  const close = () => wrap.remove();
  wrap.addEventListener("click", (event) => {
    if (event.target === wrap) close();
  });
  wrap.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });
  wrap
    .querySelectorAll("[data-crew-rename-cancel]")
    .forEach((button) => button.addEventListener("click", close));
  wrap.querySelector("form").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = wrap.querySelector("#crew-rename-input");
    const clean = input.value.trim().slice(0, 24);
    if (!clean) {
      input.setCustomValidity(t("crew.renameRequired"));
      input.reportValidity();
      return;
    }
    worker.name = clean;
    close();
    play("pop");
    scheduleSave();
    renderCrew();
  });
  overlayRoot.appendChild(wrap);
  const input = wrap.querySelector("#crew-rename-input");
  input.focus();
  input.select();
}

function togglePennyWorker(id) {
  const worker = findPennyWorker(id);
  if (!worker) return;
  worker.enabled = !worker.enabled;
  play("pop");
  scheduleSave();
  refreshAll();
}

function setWorkerPack(id, packKey) {
  const worker = findPennyWorker(id);
  if (!worker) return;
  if (
    !PACKS[packKey] ||
    packCurrency(packKey) !== "cash" ||
    !packUnlocked(packKey)
  )
    return;
  worker.packKey = packKey;
  play("pop");
  scheduleSave();
  renderCrew();
}

function setWorkerPreset(id, presetKey) {
  const worker = findPennyWorker(id);
  const preset = WORKER_PRESETS[presetKey];
  if (!worker || !preset) return;
  worker.preset = presetKey;
  const preferred = preset.packKey;
  if (
    PACKS[preferred] &&
    packCurrency(preferred) === "cash" &&
    packUnlocked(preferred)
  )
    worker.packKey = preferred;
  play("pop");
  toast(
    `${worker.name}: ${preset.name} preset. ${projectedWorkerEconomy(worker).expectedPayout}¢ projected per pack.`,
  );
  scheduleSave();
  refreshAll();
}

function setWorkerSpec(id, specKey) {
  const worker = findPennyWorker(id);
  if (!worker) return;
  if (specKey && !WORKER_SPECS[specKey]) return;
  if (!worker.specialization && (worker.xp || 0) < 50) return;
  worker.specialization = specKey;
  play("pop");
  toast(
    worker.specialization
      ? `${worker.name} is now a ${WORKER_SPECS[worker.specialization].name}.`
      : `${worker.name} forgot their specialty.`,
  );
  scheduleSave();
  renderCrew();
}

function fundPennyWorker(id, amount) {
  const worker = findPennyWorker(id);
  if (!worker) return;
  const cents = Math.max(0, Math.floor(Number(amount) || 0));
  if (cents <= 0 || G.cash < cents) return;
  G.cash -= cents;
  worker.budget += cents;
  play("cash");
  scheduleSave();
  refreshAll();
}

function reclaimWorkerBudget(id) {
  const worker = findPennyWorker(id);
  if (!worker || worker.budget <= 0) return;
  G.cash += worker.budget;
  worker.budget = 0;
  play("cash");
  scheduleSave();
  refreshAll();
}

function buyWorkerDrink(id) {
  const worker = findPennyWorker(id);
  if (!worker) return;
  const maxEnergy = workerMaxEnergy();
  if (worker.budget < WORKER_DRINK_COST || worker.energy >= maxEnergy) return;
  worker.budget -= WORKER_DRINK_COST;
  worker.energy = Math.min(maxEnergy, worker.energy + WORKER_DRINK_ENERGY);
  play("buy");
  scheduleSave();
  renderCrew();
}
