  // ---- CREW screen ----
  screensCtl.registerScreen("crew", {
    validStates: ["crew"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `<div class="table-bg" style="padding:1rem;min-height:70vh;"><div id="crew-body" style="max-width:61.25rem;margin:0 auto;"></div></div>`;
      return s;
    },
    show() { renderCrew(); },
  });

  let crewTab = "workers";
  let openWorkerPackMenu = 0;

  function renderCrew() {
    const scr = screensCtl.screens.crew; if (!scr || !scr.container) return;
    const body = scr.container.el.querySelector("#crew-body");
    const packOptions = crewPackKeys();
    const readyCount = G.pennyWorkers.filter((worker) => {
      const pk = PACKS[worker.packKey] || PACKS.standard;
      return worker.enabled && worker.budget >= packCost(worker.packKey) && worker.energy >= pk.energy;
    }).length;
    const totalBudget = G.pennyWorkers.reduce((sum, worker) => sum + worker.budget, 0);
    const rows = G.pennyWorkers.map((worker) => {
      if (!packOptions.includes(worker.packKey)) worker.packKey = packOptions[0] || "standard";
      const pk = PACKS[worker.packKey] || PACKS.standard;
      const cost = packCost(worker.packKey);
      const canWork = worker.enabled && worker.budget >= cost && worker.energy >= pk.energy;
      const energyPct = Math.min(100, (worker.energy / workerMaxEnergy()) * 100);
      const xpPct = Math.min(100, ((worker.xp || 0) / 50) * 100);
      const selectedPack = PACKS[worker.packKey] || PACKS.standard;
      const packTiles = packOptions.map((key) => {
        const pack = PACKS[key];
        const selected = worker.packKey === key;
        return `
          <button class="crew-pack-tile ${selected ? "selected" : ""}" data-worker-pack-pick="${worker.id}" data-pack="${key}" title="${pack.desc}">
            ${packMiniIcon(key)}
            <span class="crew-pack-copy">
              <b>${pack.name}</b>
              <small>${fmt$(packCost(key))} · ${pack.energy}${icon("energy")}</small>
            </span>
          </button>`;
      }).join("");
      const specOptions = [`<option value="">Pick at 50 XP</option>`].concat(Object.entries(WORKER_SPECS).map(([key, spec]) => `<option value="${key}" ${worker.specialization === key ? "selected" : ""}>${spec.name} · ${spec.desc}</option>`)).join("");
      const status = !worker.enabled ? "PAUSED" : canWork ? "READY" : worker.budget < cost ? "NEEDS BUDGET" : "NEEDS ENERGY";
      const statusBg = !worker.enabled ? "#5a2a0f" : canWork ? "var(--mint)" : "#ffb000";
      const spriteFrame = (worker.id + G.day) % 3;
      return `
        <div class="crew-worker-card pixel-border">
          <div class="crew-worker-main">
            <div class="crew-worker-sprite sprite-${spriteFrame}">
              ${pixelIcon("monkey", 4)}
              <div class="crew-worker-shadow"></div>
            </div>
            <div class="crew-worker-info">
              <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                <div style="font-family:'Press Start 2P';font-size:0.6875rem;">${escapeHtml(worker.name)}</div>
                <span style="font-family:'Press Start 2P';font-size:0.5rem;background:${statusBg};color:#1a0f08;padding:0.25rem 0.375rem;border:0.125rem solid #000;">${status}</span>
              </div>
              <div style="font-family:'VT323';font-size:1rem;opacity:.82;margin-top:0.25rem;">${worker.specialization ? WORKER_SPECS[worker.specialization].name : "No specialty"} · ${worker.packsOpened} packs · ${worker.opened} pennies · ${fmt$(worker.earned)} earned</div>
            </div>
            <div style="display:flex;gap:0.375rem;flex-wrap:wrap;">
              <button class="crew-action-btn ${worker.enabled ? "good" : "dark"}" data-worker-toggle="${worker.id}">${worker.enabled ? "ON" : "OFF"}</button>
              <button class="crew-action-btn" data-worker-rename="${worker.id}">NAME</button>
            </div>
          </div>
          <div class="crew-worker-grid">
            <div class="crew-panel-block assignment">
              <div style="font-family:'Press Start 2P';font-size:0.5rem;">ASSIGNMENT</div>
              <div class="crew-pack-dropdown">
                <button class="crew-pack-current" data-worker-pack-menu="${worker.id}">
                  ${packMiniIcon(worker.packKey)}
                  <span class="crew-pack-copy">
                    <b>${selectedPack.name}</b>
                    <small>${fmt$(cost)} · ${selectedPack.energy}${icon("energy")}</small>
                  </span>
                  <span class="crew-pack-arrow">${openWorkerPackMenu === worker.id ? "▲" : "▼"}</span>
                </button>
                ${openWorkerPackMenu === worker.id ? `<div class="crew-pack-menu">${packTiles}</div>` : ""}
              </div>
              <select data-worker-spec="${worker.id}" ${worker.xp >= 50 || worker.specialization ? "" : "disabled"} style="width:100%;margin-top:0.375rem;font-family:'VT323';font-size:1.125rem;">${specOptions}</select>
            </div>
            <div class="crew-panel-block">
              <div style="font-family:'Press Start 2P';font-size:0.5rem;">BUDGET</div>
              <div style="font-family:'Press Start 2P';font-size:0.75rem;margin-top:0.375rem;">${fmt$(worker.budget)}</div>
              <div style="font-family:'VT323';font-size:1rem;margin-top:0.25rem;">Next pack: ${fmt$(cost)}</div>
            </div>
            <div class="crew-panel-block">
              <div style="display:flex;justify-content:space-between;gap:0.5rem;">
                <span style="font-family:'Press Start 2P';font-size:0.5rem;">ENERGY</span>
                <span style="font-family:'Press Start 2P';font-size:0.5rem;">${worker.energy}/${workerMaxEnergy()}${icon("energy")}</span>
              </div>
              <div style="height:0.75rem;background:#1a0f08;border:0.125rem solid #000;margin-top:0.375rem;"><div style="height:100%;width:${energyPct}%;background:${worker.energy < pk.energy ? "#ff4444" : "var(--mint)"};"></div></div>
              <div style="font-family:'VT323';font-size:1rem;margin-top:0.25rem;">Needs ${pk.energy}${icon("energy")}</div>
            </div>
            <div class="crew-panel-block">
              <div style="display:flex;justify-content:space-between;gap:0.5rem;">
                <span style="font-family:'Press Start 2P';font-size:0.5rem;">XP</span>
                <span style="font-family:'Press Start 2P';font-size:0.5rem;">${worker.xp || 0}</span>
              </div>
              <div style="height:0.75rem;background:#1a0f08;border:0.125rem solid #000;margin-top:0.375rem;"><div style="height:100%;width:${xpPct}%;background:${worker.xp >= 50 ? "var(--mint)" : "var(--accent)"};"></div></div>
              <div style="font-family:'VT323';font-size:1rem;margin-top:0.25rem;">${worker.specialization ? "Specialized" : worker.xp >= 50 ? "Ready to specialize" : `${50 - (worker.xp || 0)} XP to specialty`}</div>
            </div>
          </div>
          <div class="crew-budget-row">
            <span style="font-family:'Press Start 2P';font-size:0.5rem;opacity:.75;margin-right:0.25rem;">BUDGET</span>
            <button class="crew-action-btn" data-worker-fund="${worker.id}" data-amount="50" ${G.cash < 50 ? "disabled" : ""}>+50¢</button>
            <button class="crew-action-btn" data-worker-fund="${worker.id}" data-amount="500" ${G.cash < 500 ? "disabled" : ""}>+$5</button>
            <button class="crew-action-btn warn" data-worker-reclaim="${worker.id}" ${worker.budget <= 0 ? "disabled" : ""}>RECLAIM</button>
            <button class="crew-action-btn" data-worker-drink="${worker.id}" ${worker.budget < WORKER_DRINK_COST || worker.energy >= workerMaxEnergy() ? "disabled" : ""}>DRINK ${fmt$(WORKER_DRINK_COST)}</button>
          </div>
        </div>`;
    }).join("");
    const crewNav = [
      ["workers", "WORKERS"],
      ["factories", factoryUnlocked() ? "FACTORIES" : "FACTORIES LOCKED"],
      ["mines", mineUnlocked() ? "MINES" : "MINES LOCKED"],
    ].map(([key, label]) => `<button class="crew-side-btn ${crewTab === key ? "active" : ""}" data-crew-tab="${key}">${label}</button>`).join("");
    const factoriesPanel = `
      <div class="paper-bg pixel-border crew-scale-panel">
        <div class="crew-scale-title">COPPER FACTORIES</div>
        <div class="crew-scale-copy">${factoryUnlocked() ? "Factories turn Raymond's operation into an industrial pipeline. They pay cash every night before crew opens packs." : `Unlocks after ${fmt$(FACTORY_UNLOCK_EARNED)} lifetime earned.`}</div>
        <div class="crew-scale-stats">
          <div class="crew-panel-block"><b>OWNED</b><span>${G.factories}</span></div>
          <div class="crew-panel-block"><b>UPGRADE</b><span>Lvl ${G.factoryLevel}</span></div>
          <div class="crew-panel-block"><b>DAILY</b><span>${fmt$(factoryDailyIncome())}</span></div>
        </div>
        <div class="crew-scale-actions">
          <button class="crew-action-btn big" data-buy-factory ${!factoryUnlocked() || G.cash < factoryCost() ? "disabled" : ""}>BUY FACTORY ${fmt$(factoryCost())}</button>
          <button class="crew-action-btn big" data-upgrade-factory ${G.factories <= 0 || G.cash < factoryUpgradeCost() ? "disabled" : ""}>UPGRADE ${fmt$(factoryUpgradeCost())}</button>
        </div>
      </div>`;
    const minesPanel = `
      <div class="paper-bg pixel-border crew-scale-panel">
        <div class="crew-scale-title">COPPER MINES</div>
        <div class="crew-scale-copy">${mineUnlocked() ? "Mines produce pipes every night. Pipes hire workers, open mines, and feed the late-game operation." : "Unlocks after your first factory."}</div>
        <div class="crew-scale-stats">
          <div class="crew-panel-block"><b>OPEN</b><span>${G.mines}</span></div>
          <div class="crew-panel-block"><b>UPGRADE</b><span>Lvl ${G.mineLevel}</span></div>
          <div class="crew-panel-block"><b>DAILY</b><span>${icon("pipe")} ${mineDailyPipes()}</span></div>
        </div>
        <div class="crew-scale-actions">
          <button class="crew-action-btn big" data-buy-mine ${!mineUnlocked() || G.pipes < mineCost() ? "disabled" : ""}>OPEN MINE ${icon("pipe")} ${mineCost()}</button>
          <button class="crew-action-btn big" data-upgrade-mine ${G.mines <= 0 || G.pipes < mineUpgradeCost() ? "disabled" : ""}>UPGRADE ${icon("pipe")} ${mineUpgradeCost()}</button>
        </div>
      </div>`;
    const activePanel = crewTab === "factories" ? factoriesPanel : crewTab === "mines" ? minesPanel : `
      <div style="display:grid;gap:0.75rem;">
        ${rows || `<div class="pixel-border" style="background:#1a0f08;color:#f4e4bc;padding:1rem;text-align:center;font-family:'VT323';font-size:1.25rem;">No crew yet. Bring Raymond enough pipes and hire your first penny monkey.</div>`}
      </div>`;

    body.innerHTML = `
      <div class="paper-bg pixel-border" style="padding:0.875rem;color:#1a0f08;margin-bottom:0.75rem;">
        <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;flex-wrap:wrap;">
          <div>
            <div style="font-family:'Press Start 2P';font-size:0.75rem;">PENNY CREW</div>
            <div style="font-family:'VT323';font-size:1.125rem;margin-top:0.25rem;">They open assigned packs at day end. Fund budgets now; tired workers recover overnight.</div>
          </div>
          <div style="display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap;">
            <div class="chip">${icon("pipe")} ${G.pipes}</div>
            <div class="chip">READY ${readyCount}/${G.pennyWorkers.length}</div>
            <div class="chip">BUDGET ${fmt$(totalBudget)}</div>
            <button class="crew-action-btn" id="crew-explain">RAYMOND EXPLAINS</button>
            <button class="crew-action-btn big" id="crew-hire" ${G.pipes < WORKER_HIRE_PIPE_COST ? "disabled" : ""}>HIRE · ${icon("pipe")} ${WORKER_HIRE_PIPE_COST}</button>
          </div>
        </div>
      </div>
      <div class="crew-layout">
        <aside class="crew-side-nav">${crewNav}</aside>
        <section class="crew-panel">${activePanel}</section>
      </div>`;
    body.querySelectorAll("[data-crew-tab]").forEach((b) => b.addEventListener("click", () => { crewTab = b.dataset.crewTab; play("pop"); renderCrew(); }));
    const hire = body.querySelector("#crew-hire"); if (hire) hire.addEventListener("click", hirePennyWorker);
    const explain = body.querySelector("#crew-explain"); if (explain) explain.addEventListener("click", () => showCrewUnlockCutscene(() => refreshAll()));
    body.querySelectorAll("[data-worker-pack-menu]").forEach((b) => b.addEventListener("click", () => {
      const id = Number(b.dataset.workerPackMenu);
      openWorkerPackMenu = openWorkerPackMenu === id ? 0 : id;
      play("pop");
      renderCrew();
    }));
    body.querySelectorAll("[data-worker-toggle]").forEach((b) => b.addEventListener("click", () => togglePennyWorker(Number(b.dataset.workerToggle))));
    body.querySelectorAll("[data-worker-rename]").forEach((b) => b.addEventListener("click", () => renamePennyWorker(Number(b.dataset.workerRename))));
    body.querySelectorAll("[data-worker-pack-pick]").forEach((b) => b.addEventListener("click", () => {
      openWorkerPackMenu = 0;
      setWorkerPack(Number(b.dataset.workerPackPick), b.dataset.pack);
    }));
    body.querySelectorAll("[data-worker-spec]").forEach((sel) => sel.addEventListener("change", () => setWorkerSpec(Number(sel.dataset.workerSpec), sel.value)));
    body.querySelectorAll("[data-worker-fund]").forEach((b) => b.addEventListener("click", () => fundPennyWorker(Number(b.dataset.workerFund), Number(b.dataset.amount))));
    body.querySelectorAll("[data-worker-reclaim]").forEach((b) => b.addEventListener("click", () => reclaimWorkerBudget(Number(b.dataset.workerReclaim))));
    body.querySelectorAll("[data-worker-drink]").forEach((b) => b.addEventListener("click", () => buyWorkerDrink(Number(b.dataset.workerDrink))));
    const bf = body.querySelector("[data-buy-factory]"); if (bf) bf.addEventListener("click", buyFactory);
    const uf = body.querySelector("[data-upgrade-factory]"); if (uf) uf.addEventListener("click", upgradeFactory);
    const bm = body.querySelector("[data-buy-mine]"); if (bm) bm.addEventListener("click", buyMine);
    const um = body.querySelector("[data-upgrade-mine]"); if (um) um.addEventListener("click", upgradeMine);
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
    });
    play("buy"); moneyBurst();
    toast("Crew hired. Give them a budget before day end.");
    grantBeerBoyDrink();
    scheduleSave(); refreshAll();
  }

  function renamePennyWorker(id) {
    const worker = findPennyWorker(id); if (!worker) return;
    const next = prompt("Name this penny monkey:", worker.name);
    if (next == null) return;
    const clean = next.trim().slice(0, 24);
    if (!clean) return;
    worker.name = clean;
    play("pop");
    scheduleSave(); renderCrew();
  }

  function togglePennyWorker(id) {
    const worker = findPennyWorker(id); if (!worker) return;
    worker.enabled = !worker.enabled;
    play("pop");
    scheduleSave(); refreshAll();
  }

  function setWorkerPack(id, packKey) {
    const worker = findPennyWorker(id); if (!worker) return;
    if (!PACKS[packKey] || packCurrency(packKey) !== "cash" || !packUnlocked(packKey)) return;
    worker.packKey = packKey;
    play("pop");
    scheduleSave(); renderCrew();
  }

  function setWorkerSpec(id, specKey) {
    const worker = findPennyWorker(id); if (!worker) return;
    if (specKey && !WORKER_SPECS[specKey]) return;
    if (!worker.specialization && (worker.xp || 0) < 50) return;
    worker.specialization = specKey;
    play("pop");
    toast(worker.specialization ? `${worker.name} is now a ${WORKER_SPECS[worker.specialization].name}.` : `${worker.name} forgot their specialty.`);
    scheduleSave(); renderCrew();
  }

  function fundPennyWorker(id, amount) {
    const worker = findPennyWorker(id); if (!worker) return;
    const cents = Math.max(0, Math.floor(Number(amount) || 0));
    if (cents <= 0 || G.cash < cents) return;
    G.cash -= cents;
    worker.budget += cents;
    play("cash");
    scheduleSave(); refreshAll();
  }

  function reclaimWorkerBudget(id) {
    const worker = findPennyWorker(id); if (!worker || worker.budget <= 0) return;
    G.cash += worker.budget;
    worker.budget = 0;
    play("cash");
    scheduleSave(); refreshAll();
  }

  function buyWorkerDrink(id) {
    const worker = findPennyWorker(id); if (!worker) return;
    const maxEnergy = workerMaxEnergy();
    if (worker.budget < WORKER_DRINK_COST || worker.energy >= maxEnergy) return;
    worker.budget -= WORKER_DRINK_COST;
    worker.energy = Math.min(maxEnergy, worker.energy + WORKER_DRINK_ENERGY);
    play("buy");
    scheduleSave(); renderCrew();
  }

