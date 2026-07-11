  function treeNode(state, eyebrow, name, desc, action, attrs = "") {
    return `<article class="unlock-node ${state}" ${attrs}><span class="unlock-node-state">${state === "owned" ? "UNLOCKED" : state === "available" ? "AVAILABLE" : "LOCKED"}</span><small>${escapeHtml(eyebrow)}</small><b>${escapeHtml(name)}</b><p>${escapeHtml(desc)}</p>${action || ""}</article>`;
  }

  function renderTree() {
    const scr = screensCtl.screens.run; if (!scr || !scr.container) return;
    const el = scr.container.el;
    const owned = normalizePackMasteryUpgrades(G.packMasteryUpgrades);
    const ownedInBranches = (branches) => Object.keys(owned)
      .filter((key) => owned[key] > 0 && branches.includes(PACK_MASTERY_UPGRADES[key].branch || "automation")).length;
    const counts = {
      draft: Object.values(normalizeRunPerks(G.runPerks)).filter((level) => level > 0).length,
      supplies: Object.values(normalizeSupplyUpgrades(G.supplyUpgrades)).filter((level) => level > 0).length,
      mastery: ownedInBranches(["automation"]),
      red: ownedInBranches(["red"]),
      dollars: Object.values(normalizeDollarTree(G.dollarTree)).filter((level) => level > 0).length,
      market: ownedInBranches(["market"]),
      industry: Object.values(normalizeIndustryUpgrades(G.industryUpgrades)).filter((level) => level > 0).length,
      clauses: activeRunTerms().length,
    };
    el.querySelector("#tree-category-tabs").innerHTML = TREE_CATEGORIES.map(([key, label]) => `<button data-tree-category="${key}" class="${treeCategory === key ? "active" : ""}"><span>${label}</span><b>${counts[key]}</b></button>`).join("");
    const panel = el.querySelector("#tree-category-panel");
    if (treeCategory === "supplies") renderSupplyTree(panel);
    else if (treeCategory === "mastery") renderMasteryTree(panel, ["automation"]);
    else if (treeCategory === "red") renderMasteryTree(panel, ["red"], ["PERMANENT BRANCH", "RED PENNY TREE", "Expensive, and paid in red pennies. Grows red value and red supply until Raymond stops pretending this is a normal tree."]);
    else if (treeCategory === "dollars") renderDollarTree(panel);
    else if (treeCategory === "market") renderMasteryTree(panel, ["market"], ["PERMANENT BRANCH", "MARKET MANIPULATION TREE", "Press releases, coffee leverage, the copper desk, and the glizzy economics that follow."]);
    else if (treeCategory === "industry") renderIndustryTree(panel);
    else if (treeCategory === "clauses") renderClauseTree(panel);
    else renderDraftTree(panel);
  }

  function treeHeader(kicker, title, copy, currency = "") {
    return `<header class="tree-panel-head"><div><span>${escapeHtml(kicker)}</span><h2>${escapeHtml(title)}</h2><p>${escapeHtml(copy)}</p></div>${currency ? `<strong>${escapeHtml(currency)}</strong>` : ""}</header>`;
  }

  function renderDraftTree(root) {
    const perks = normalizeRunPerks(G.runPerks);
    const nodes = Object.entries(COPPER_DRAFT_DEFS).map(([key, perk]) => {
      const level = perks[key] || 0;
      return treeNode(level ? "owned" : G.draftPending ? "available" : "locked", perk.tag, `${perk.name}${level ? ` ×${level}` : ""}`, perk.desc, "");
    }).join("");
    root.innerHTML = `${treeHeader("WEEKLY ROUTE", "COPPER DRAFT TREE", "Choose one of three permits each week. Owned permits stack into the current run.", `WEEK ${G.week}`)}
      <div class="unlock-tree-root owned"><b>RAYMOND'S PERMIT DESK</b><span>${G.draftPending ? "A choice is waiting" : "Filed for this week"}</span>${G.draftPending ? `<button id="btn-run-draft">CHOOSE PERMIT</button>` : ""}</div>
      <div class="unlock-tree-grid branch-grid">${nodes}</div>`;
  }

  function renderSupplyTree(root) {
    G.supplyUpgrades = normalizeSupplyUpgrades(G.supplyUpgrades);
    const nodes = Object.entries(SUPPLY_UPGRADE_DEFS).map(([key, def]) => {
      const level = supplyUpgradeLevel(key);
      const unlocked = supplyUpgradeUnlocked(key);
      const maxed = !!def.max && level >= def.max;
      const cost = supplyUpgradeCost(key);
      const needs = treeRequirementText(def, SUPPLY_UPGRADE_DEFS, "Starts at Raymond's counter");
      const state = level ? "owned" : unlocked ? "available" : "locked";
      const action = `<button data-supply-upgrade="${key}" ${maxed || !unlocked || G.cash < cost ? "disabled" : ""}>${maxed ? "OWNED" : fmt$(cost)}</button>`;
      return treeNode(state, def.tag, `${def.name}${level ? ` [${level}]` : ""}`, unlocked ? def.desc : `Requires ${needs}`, action, treeConnectionAttrs(key, def, `data-run-supply-key="${key}"`));
    }).join("");
    root.innerHTML = `${treeHeader("CASH BRANCH", "SUPPLY UNLOCK TREE", "Follow prerequisite lines to expand cups, capacity, glizzies, and Raymond's industrial appetite.", fmt$(G.cash))}<div class="unlock-tree-grid supply-tree-grid" data-tree-connections>${nodes}</div>`;
    drawTreeConnections(root);
  }

  function renderIndustryTree(root) {
    G.industryUpgrades = normalizeIndustryUpgrades(G.industryUpgrades);
    const nodes = Object.entries(INDUSTRY_UPGRADE_DEFS).map(([key, def]) => {
      const level = industryUpgradeLevel(key);
      const unlocked = industryUpgradeUnlocked(key);
      const maxed = !!def.max && level >= def.max;
      const cost = industryUpgradeCost(key);
      const state = level ? "owned" : unlocked ? "available" : "locked";
      const need = !G.crewUnlocked
        ? `Bank week ${crewUnlockWeek()} to unlock the crew. `
        : !unlocked ? `Requires ${treeRequirementText(def, INDUSTRY_UPGRADE_DEFS)}. ` : "";
      const action = `<button data-industry-upgrade="${key}" ${maxed || !unlocked || G.packMasteryPoints < cost ? "disabled" : ""}>${maxed ? "OWNED" : `${cost} MP`}</button>`;
      return treeNode(state, def.tag, `${def.name}${level ? ` [${level}]` : ""}`, `${need}${def.desc}`, action, treeConnectionAttrs(key, def, `data-industry-node="${key}"`));
    }).join("");
    root.innerHTML = `${treeHeader("CREW BRANCH", "INDUSTRY TREE", "Spend mastery points on the monkeys, the printers, and the machines that outlive any single run.", `${G.packMasteryPoints} MP`)}
      <div class="unlock-tree-root ${G.crewUnlocked ? "owned" : "locked"}">
        <b>${G.crewUnlocked ? "RAYMOND'S SHOP FLOOR" : "CREW MILESTONE"}</b>
        <span>${G.crewUnlocked
          ? `${G.pennyWorkers.length} monkey${G.pennyWorkers.length === 1 ? "" : "s"} · ${workerMaxEnergy()} max energy each`
          : `Bank week ${crewUnlockWeek()} to hire monkeys and reveal the shop floor. Raymond includes ${CREW_UNLOCK_MASTERY_GRANT} starter MP.`}</span>
      </div>
      <div class="industry-tree-map" data-tree-connections>${nodes}</div>`;
    drawTreeConnections(root);
  }

  function dollarChoiceName(key) {
    const def = DOLLAR_TREE_DEFS[key];
    if (!def || !def.choiceGroup) return "";
    const picked = Object.keys(DOLLAR_TREE_DEFS).find((candidate) => candidate !== key && DOLLAR_TREE_DEFS[candidate].choiceGroup === def.choiceGroup && dollarTreeHas(candidate));
    return picked ? DOLLAR_TREE_DEFS[picked].name : "";
  }

  function renderDollarTree(root) {
    G.dollarTree = normalizeDollarTree(G.dollarTree);
    const renderNode = (key) => {
      const def = DOLLAR_TREE_DEFS[key];
      const level = dollarTreeLevel(key);
      const blockedBy = dollarChoiceName(key);
      const requirementsMet = dollarTreeUnlocked(key);
      const maxed = !!def.max && level >= def.max;
      const state = level ? "owned" : requirementsMet ? "available" : "locked";
      const cost = dollarTreeCost(key);
      let copy = def.desc;
      if (blockedBy) copy = `OR choice locked by ${blockedBy}.`;
      else if (def.requiresAny && !def.requiresAny.some(dollarTreeHas)) copy = `Requires either ${def.requiresAny.map((needed) => DOLLAR_TREE_DEFS[needed].name).join(" or ")}. ${copy}`;
      if (def.quote) copy = `“${def.quote}” — ${copy}`;
      const label = maxed ? (def.max > 1 ? "MAX 5" : "OWNED") : `${cost} MP`;
      const action = `<button data-dollar-upgrade="${key}" ${maxed || !requirementsMet || G.packMasteryPoints < cost ? "disabled" : ""}>${label}</button>`;
      return treeNode(state, `BRANCH ${def.branch}${def.choiceGroup ? " · OR" : ""}`, `${def.name}${level ? ` [${level}${def.max > 1 ? `/${def.max}` : ""}]` : ""}`, copy, action, `data-dollar-tree-node="${key}"`);
    };
    const odds = gumballOdds();
    root.innerHTML = `${treeHeader("PERMANENT BRANCH", "DOLLAR TREE", "OR nodes are irreversible choices. Dollar effects count the six bills placed in your Items wallet.", `${G.packMasteryPoints} MP`)}
      <div class="unlock-tree-root ${G.dollars.length ? "owned" : "available"}"><b>SIX-SLOT WALLET</b><span>${G.dollars.length} owned · ${walletDollarCount()} active · Gumball Dollar chance ${Math.round(odds.dollar * 100)}%</span></div>
      <section class="dollar-tree-section pixel-border"><header><span>BRANCH A · PICK ONE</span><b>ACQUISITION OR MARKS</b></header><div class="dollar-tree-choice">${renderNode("makeItRain")}${renderNode("dollarsOverPennies")}</div></section>
      <section class="dollar-tree-section pixel-border"><header><span>BRANCH B · PICK ONE</span><b>THE SPECIALISTS OR RETIREMENT</b></header><div class="dollar-tree-choice">${renderNode("raymondSmudge")}${renderNode("neverWorkAgain")}</div><div class="dollar-tree-tier-label">BRANCH B.1 · PICK ONE CAPSTONE</div><div class="dollar-tree-choice capstone">${renderNode("georgeWashington")}${renderNode("oopsAllSmudge")}</div></section>`;
  }

  // Tier codes carry the tree's shape: the letter is the lane (A/B/C run in
  // parallel) and the trailing number is the depth (A -> A.2 -> A.3 -> A.4).
  // Turning them into grid coordinates is what makes the tree render as a tree
  // instead of one long column.
  const MASTERY_LANES = ["A", "B", "C", "D", "E"];
  function masteryTierCoords(tier) {
    const match = /^([A-E])(?:\.(\d+))?$/.exec(String(tier || "").trim());
    if (!match) return null;
    const lane = MASTERY_LANES.indexOf(match[1]);
    if (lane < 0) return null;
    return { col: lane + 1, row: Number(match[2] || 1) };
  }

  function drawTreeConnections(root) {
    root.querySelectorAll("[data-tree-connections]").forEach((tree) => {
      tree.querySelector(".tree-connections")?.remove();
      const nodes = Object.fromEntries([...tree.querySelectorAll("[data-tree-key]")]
        .map((node) => [node.dataset.treeKey, node]));
      const edges = [...tree.querySelectorAll("[data-tree-requires]")].flatMap((target) =>
        target.dataset.treeRequires.split(",").filter(Boolean).map((key) => [nodes[key], target])
      ).filter(([source]) => source);
      if (!edges.length) return;

      const bounds = tree.getBoundingClientRect();
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.classList.add("tree-connections");
      svg.setAttribute("viewBox", `0 0 ${bounds.width} ${bounds.height}`);
      svg.setAttribute("aria-hidden", "true");
      edges.forEach(([source, target]) => {
        const from = source.getBoundingClientRect();
        const to = target.getBoundingClientRect();
        const x1 = from.left - bounds.left + from.width / 2;
        const y1 = from.bottom - bounds.top;
        const x2 = to.left - bounds.left + to.width / 2;
        const y2 = to.top - bounds.top;
        const middle = y1 + (y2 - y1) / 2;
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", `M ${x1} ${y1} V ${middle} H ${x2} V ${y2}`);
        svg.appendChild(path);
      });
      tree.prepend(svg);
    });
  }

  // `only` limits the render to a subset of branches so a branch can own its
  // own tab instead of being buried at the bottom of one long column.
  function renderMasteryTree(root, only, header) {
    G.packMasteryUpgrades = normalizePackMasteryUpgrades(G.packMasteryUpgrades);
    const grouped = Object.entries(PACK_MASTERY_UPGRADES).reduce((acc, [key, def]) => {
      const branch = def.branch || "automation";
      if (!acc[branch]) acc[branch] = [];
      acc[branch].push([key, def]);
      return acc;
    }, {});
    const branchOrder = Object.keys(PACK_MASTERY_BRANCHES).filter((branch) => !only || only.includes(branch));
    const sections = branchOrder.map((branch) => {
      const meta = PACK_MASTERY_BRANCHES[branch];
      const nodes = (grouped[branch] || []).map(([key, def]) => {
        const level = packMasteryUpgradeLevel(key);
        const unlocked = masteryUpgradeUnlocked(key);
        const maxed = !!def.max && level >= def.max;
        const state = level ? "owned" : unlocked ? "available" : "locked";
        const reqText = treeRequirementText(def, PACK_MASTERY_UPGRADES);
        const redCost = masteryUpgradeRedCost(def);
        const mpCost = masteryUpgradeCost(key);
        const buttonLabel = maxed
          ? "OWNED"
          : `${mpCost} MP${redCost ? ` + ${icon("redpenny2")} ${redCost}` : ""}`;
        const action = `<button data-mastery-upgrade="${key}" ${maxed || !unlocked || G.packMasteryPoints < mpCost || G.redPennies < redCost ? "disabled" : ""}>${buttonLabel}</button>`;
        const at = masteryTierCoords(def.tier);
        const placement = at ? ` style="grid-column:${at.col};grid-row:${at.row};"` : "";
        const attrs = treeConnectionAttrs(key, def, placement);
        return treeNode(state, def.branch ? def.branch.toUpperCase() : "SYSTEM", `${def.name}${level ? ` [${level}]` : ""}`, unlocked ? def.desc : `Requires ${reqText}.`, action, attrs);
      }).join("");
      // Lanes = how many letters this branch actually uses, so a 2-lane branch
      // doesn't render with a dead third column.
      const lanes = Math.max(1, ...(grouped[branch] || []).map(([, def]) => {
        const at = masteryTierCoords(def.tier);
        return at ? at.col : 1;
      }));
      return `
        <section class="pixel-border" style="background:#f4e4bc;padding:0.75rem;">
          <div style="font-family:'Press Start 2P';font-size:0.625rem;color:#1a0f08;margin-bottom:0.625rem;">${meta.title}</div>
          <div style="font-family:'VT323';font-size:1rem;color:#5a2a0f;margin-bottom:0.75rem;">${meta.copy}</div>
          <div class="unlock-tree-grid mastery-tree" data-tree-connections style="--mastery-lanes:${lanes};">${nodes}</div>
        </section>`;
    }).join("");
    const head = header || ["PERMANENT BRANCH", "PACK AUTOMATION TREE", "Spend mastery points from opened packs to open more packs, faster."];
    root.innerHTML = `${treeHeader(head[0], head[1], head[2], `${G.packMasteryPoints} MP`)}<div style="display:grid;gap:0.75rem;">${sections}</div>`;
    drawTreeConnections(root);
  }

  function renderClauseTree(root) {
    const active = new Set(activeRunTerms());
    const available = G.week >= TERMS_START_WEEK;
    const nodes = Object.entries(RUN_TERM_DEFS).map(([key, term]) => treeNode(active.has(key) ? "owned" : available ? "available" : "locked", term.bad ? "PRESSURE" : "ANGLE", term.name, active.has(key) ? term.desc : available ? "Not filed in this run." : `Unlocks week ${TERMS_START_WEEK}.`, "")).join("");
    root.innerHTML = `${treeHeader("RUN RULES", "RAYMOND'S CLAUSE TREE", "Three clauses are filed into each run. Green angles help; red pressure changes the rules against you.", `${active.size}/3 ACTIVE`)}<div class="unlock-tree-grid clause-tree-grid">${nodes}</div>`;
  }

