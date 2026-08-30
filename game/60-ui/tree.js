// Render and bind the category-based progression tree. Rule modules decide
// whether nodes are affordable or unlocked; this file only presents them and
// dispatches the corresponding purchase action.
const TREE_NODE_VISUALS = {
  draft: {
    key_hole: "pick",
    mint_whisperer: "trophy",
    error_desk: "receipt",
    red_signal: "redpenny2",
    bank_friend: "handshake",
    floor_mattress: "bed",
    fake_receipts: "receipt",
    raw_pipeline: "pipe",
    wrapper_twice: "pack",
  },
  bucket: {
    biggerBucket: "bucket",
    copperLid: "lid",
    pennyMagnet: "magnet",
    nightShift: "moon",
  },
  supplies: {
    koontzCups: "cup",
    chenCup: "cup",
    cupPrinter: "printer",
    refillBottoms: "drink",
    grizlyGrill: "grill",
    glizzyUpdates: "hotdog",
    gentryGoon: "goon",
    copperGrail: "grail",
  },
  industry: {
    printerGuy: "printer",
    bananas: "banana",
    monkeyLuck: "monkey",
    industrialist: "factory",
    doctorGenius: "book",
    beerBoy: "beer",
    superEnergyMan: "energy",
  },
  mastery: {
    rubberBands: "rubber-band",
    box: "pack",
    uber: "delivery",
    amazon: "delivery",
    copperGod: "hammer",
    electricBands: "energy",
    studentBands: "book",
    preOpen: "pack",
    anyPackOpen: "phone",
    redValue1: "redpenny2",
    redPackOdds: "pack",
    redValue2: "redpenny2",
    freeRedDrinkPack: "drink",
    redValue3: "redpenny2",
    breakTheGame: "button",
    redGoalRisk: "goal",
    redDollar: "dollar",
    kuntsButton: "button",
    freeCoffee: "coffee",
    hideSupply: "briefcase",
    coffeeRaymond6: "coffee",
    coffeePunchCard: "card",
    smudgeGlizzy: "hotdog",
    irFriends: "handshake",
    marketSetPrice: "chart",
    suedForGlizzies: "receipt",
    glizzyGentry: "hotdog",
  },
  dollars: {
    makeItRain: "rain",
    dollarsOverPennies: "dollar",
    raymondSmudge: "smudge",
    neverWorkAgain: "sleep",
    georgeWashington: "house",
    oopsAllSmudge: "smudge",
  },
  clauses: {
    bank_markup: "cash",
    raymonds_share: "goal",
    sealed_premium: "lock",
    hype_seizure: "chart",
    error_hunt: "pick",
    red_weather: "redpenny2",
    copper_crazed: "penny",
    raymonds_friend: "handshake",
    raw_deal: "penny",
  },
};

function treeNodeVisual(group, key) {
  return TREE_NODE_VISUALS[group]?.[key] || "penny";
}

function treeNode(
  state,
  eyebrow,
  name,
  desc,
  action,
  attrs = "",
  visual = "penny",
) {
  return `<article class="unlock-node ${state}" ${attrs}><div class="unlock-node-top"><span class="unlock-node-state">${escapeHtml(state === "owned" ? t("tree.unlocked") : state === "available" ? t("tree.available") : t("tree.locked"))}</span><span class="unlock-node-visual" aria-hidden="true">${icon(visual, "spr-lg")}</span><small class="unlock-node-top-eyebrow">${escapeHtml(eyebrow)}</small><b class="unlock-node-top-title">${escapeHtml(name)}</b></div><p>${escapeHtml(desc)}</p>${action || ""}</article>`;
}

function renderTree() {
  const scr = screensCtl.screens.run;
  if (!scr || !scr.container) return;
  const el = scr.container.el;
  const owned = normalizePackMasteryUpgrades(G.packMasteryUpgrades);
  const ownedInBranches = (branches) =>
    Object.keys(owned).filter(
      (key) =>
        owned[key] > 0 &&
        branches.includes(PACK_MASTERY_UPGRADES[key].branch || "automation"),
    ).length;
  const counts = {
    draft: Object.values(normalizeRunPerks(G.runPerks)).filter(
      (level) => level > 0,
    ).length,
    bucket: Object.values(
      normalizeCopperBucket(G.copperBucket).upgrades,
    ).filter((level) => level > 0).length,
    supplies: Object.values(normalizeSupplyUpgrades(G.supplyUpgrades)).filter(
      (level) => level > 0,
    ).length,
    mastery: ownedInBranches(["automation"]),
    red: ownedInBranches(["red"]),
    dollars: Object.values(normalizeDollarTree(G.dollarTree)).filter(
      (level) => level > 0,
    ).length,
    market: ownedInBranches(["market"]),
    industry: Object.values(
      normalizeIndustryUpgrades(G.industryUpgrades),
    ).filter((level) => level > 0).length,
    clauses: activeRunTerms().length,
  };
  el.querySelector("#tree-sidebar-title").textContent = t("tree.categories");
  const categoryTabs = el.querySelector("#tree-category-tabs");
  categoryTabs.innerHTML = TREE_CATEGORIES.map(
    ([key, labelKey]) =>
      `<button data-tree-category="${key}" class="${treeCategory === key ? "active" : ""}"><span>${escapeHtml(t(labelKey))}</span><b>${counts[key]}</b></button>`,
  ).join("");
  bindHorizontalScrollCues(
    categoryTabs,
    categoryTabs.closest(".tree-sidebar"),
    "tree-nav",
    "(max-width: 700px)",
  );
  const panel = el.querySelector("#tree-category-panel");
  if (treeCategory === "bucket") renderCopperBucketTree(panel);
  else if (treeCategory === "supplies") renderSupplyTree(panel);
  else if (treeCategory === "mastery") renderMasteryTree(panel, ["automation"]);
  else if (treeCategory === "red")
    renderMasteryTree(
      panel,
      ["red"],
      [t("tree.permanentBranch"), t("tree.redTitle"), t("tree.redCopy")],
    );
  else if (treeCategory === "dollars") renderDollarTree(panel);
  else if (treeCategory === "market")
    renderMasteryTree(
      panel,
      ["market"],
      [t("tree.permanentBranch"), t("tree.marketTitle"), t("tree.marketCopy")],
    );
  else if (treeCategory === "industry") renderIndustryTree(panel);
  else if (treeCategory === "clauses") renderClauseTree(panel);
  else renderDraftTree(panel);
}

function treeHeader(kicker, title, copy, currency = "") {
  return `<header class="tree-panel-head"><div><span>${escapeHtml(kicker)}</span><h2>${escapeHtml(title)}</h2><p>${escapeHtml(copy)}</p></div>${currency ? `<strong>${escapeHtml(currency)}</strong>` : ""}</header>`;
}

function renderCopperBucketTree(root) {
  G.copperBucket = normalizeCopperBucket(G.copperBucket);
  const stats = copperBucketStats();
  const nodes = Object.entries(COPPER_BUCKET_UPGRADE_DEFS)
    .map(([key, def]) => {
      const level = copperBucketLevel(key);
      const unlocked = copperBucketUpgradeUnlocked(key);
      const maxed = level >= def.max;
      const cost = copperBucketUpgradeCost(key);
      const state = level ? "owned" : unlocked ? "available" : "locked";
      const requirements = treeRequirementText(
        def,
        COPPER_BUCKET_UPGRADE_DEFS,
        "Copper Bucket",
      );
      const desc = unlocked
        ? def.desc
        : `Requires ${requirements}. ${def.desc}`;
      const action = `<button data-bucket-upgrade="${key}" ${maxed || !unlocked || G.packMasteryPoints < cost ? "disabled" : ""}>${escapeHtml(maxed ? "MAXED" : `${cost} MP`)}</button>`;
      return treeNode(
        state,
        def.tag,
        `${def.name}${level ? ` [${level}/${def.max}]` : ""}`,
        desc,
        action,
        treeConnectionAttrs(key, def),
        treeNodeVisual("bucket", key),
      );
    })
    .join("");
  root.innerHTML = `${treeHeader("AWAY EARNINGS", "COPPER BUCKET", "Free pennies collect while the game is closed or in the background. It is capped, predictable, and never replaces cracking packs.", `${G.packMasteryPoints} MP`)}
      <div class="copper-bucket-dashboard pixel-border">
        <div class="copper-bucket-mini" aria-hidden="true">¢</div>
        <div><b>${stats.penniesPerMinute.toFixed(2)}¢ / MINUTE</b><span>${formatBucketDuration(stats.capacityMinutes)} capacity · ${fmt$(stats.capacityPennies)} when full · week ${G.week} rate ×${stats.quotaScale.toFixed(2)}</span></div>
        <small>LIFETIME ${fmt$(G.copperBucket.lifetimeCollected)}</small>
      </div>
      <div class="unlock-tree-grid bucket-tree-grid" data-tree-connections>${nodes}</div>`;
  drawTreeConnections(root);
}

function renderDraftTree(root) {
  const perks = normalizeRunPerks(G.runPerks);
  const routes = activeCopperRoutes();
  const nodes = Object.entries(COPPER_DRAFT_DEFS)
    .map(([key, perk]) => {
      const level = perks[key] || 0;
      return treeNode(
        level ? "owned" : G.draftPending ? "available" : "locked",
        t(`draft.${key}.tag`),
        `${t(`draft.${key}.name`)}${level ? ` ×${level}` : ""}`,
        t(`draft.${key}.desc`),
        "",
        "",
        treeNodeVisual("draft", key),
      );
    })
    .join("");
  root.innerHTML = `${treeHeader(t("tree.weeklyRoute"), t("tree.draftTitle"), t("tree.draftCopy"), t("shop.week", { n: G.week }))}
      <div class="permit-desk-panel ${G.draftPending ? "waiting" : "filed"}"><b>${escapeHtml(t("tree.permitDesk"))}</b><span>${escapeHtml(G.draftPending ? t("tree.choiceWaiting") : t("tree.filedThisWeek"))}</span>${G.draftPending ? `<button id="btn-run-draft">${escapeHtml(t("tree.choosePermit"))}</button>` : ""}</div>
      ${routes.length ? `<section class="pixel-border" style="margin:.75rem 0;padding:.75rem;background:#1a0f08;color:#f4e4bc;"><span style="font-family:'Press Start 2P';font-size:.48rem;color:#ffd166;">ACTIVE COPPER ROUTE${routes.length > 1 ? "S" : ""}</span>${routes.map((route) => `<div style="margin-top:.45rem;"><b style="font-family:'Press Start 2P';font-size:.58rem;">${escapeHtml(route.name)}</b><span style="display:block;margin-top:.2rem;font-family:VT323,monospace;font-size:1.1rem;">${escapeHtml(route.desc)}</span></div>`).join("")}</section>` : ""}
      <div class="unlock-tree-grid branch-grid">${nodes}</div>`;
}

function renderSupplyTree(root) {
  G.supplyUpgrades = normalizeSupplyUpgrades(G.supplyUpgrades);
  const coffeeUnlocked = packMasteryUpgradeHas("freeCoffee");
  const coffeeGateway = `${t("tree.cat.market")} · ${t("mastery.up.freeCoffee.name")}`;
  const nodes = Object.entries(SUPPLY_UPGRADE_DEFS)
    .map(([key, def]) => {
      const level = supplyUpgradeLevel(key);
      const unlocked = supplyUpgradeUnlocked(key);
      const maxed = !!def.max && level >= def.max;
      const cost = supplyUpgradeCost(key);
      const localNeeds = treeRequirementText(
        def,
        SUPPLY_UPGRADE_DEFS,
        t("tree.startsAtCounter"),
      );
      const needs = coffeeUnlocked
        ? localNeeds
        : `${coffeeGateway} + ${localNeeds}`;
      const state = level ? "owned" : unlocked ? "available" : "locked";
      const action = `<button data-supply-upgrade="${key}" ${maxed || !unlocked || G.cash < cost ? "disabled" : ""}>${escapeHtml(maxed ? t("shop.owned") : fmt$(cost))}</button>`;
      return treeNode(
        state,
        t(`supply.${key}.tag`),
        `${t(`supply.${key}.name`)}${level ? ` [${level}]` : ""}`,
        unlocked ? t(`supply.${key}.desc`) : t("shop.requires", { req: needs }),
        action,
        treeConnectionAttrs(key, def, `data-run-supply-key="${key}"`),
        treeNodeVisual("supplies", key),
      );
    })
    .join("");
  root.innerHTML = `${treeHeader(t("tree.cashBranch"), t("tree.supplyTitle"), t("tree.supplyCopy"), fmt$(G.cash))}
      <div class="unlock-tree-root ${coffeeUnlocked ? "owned" : "locked"}">
        <div class="tree-root-visual" aria-hidden="true">${icon("coffee", "spr-lg")}</div>
        <b>${escapeHtml(coffeeGateway)}</b>
        <span>${escapeHtml(t("mastery.up.freeCoffee.desc"))}</span>
        ${coffeeUnlocked ? "" : `<button data-go-supply-coffee>${escapeHtml(t("tree.cat.market"))}</button>`}
      </div>
      <div class="unlock-tree-grid supply-tree-grid" data-tree-connections>${nodes}</div>`;
  drawTreeConnections(root);
}

function renderIndustryTree(root) {
  G.industryUpgrades = normalizeIndustryUpgrades(G.industryUpgrades);
  const nodes = Object.entries(INDUSTRY_UPGRADE_DEFS)
    .map(([key, def]) => {
      const level = industryUpgradeLevel(key);
      const unlocked = industryUpgradeUnlocked(key);
      const maxed = !!def.max && level >= def.max;
      const cost = industryUpgradeCost(key);
      const state = level ? "owned" : unlocked ? "available" : "locked";
      const need = !G.crewUnlocked
        ? `${t("tree.bankWeekCrew", { week: crewUnlockWeek() })} `
        : !unlocked
          ? `${t("shop.requires", { req: treeRequirementText(def, INDUSTRY_UPGRADE_DEFS) })}. `
          : "";
      const action = `<button data-industry-upgrade="${key}" ${maxed || !unlocked || G.packMasteryPoints < cost ? "disabled" : ""}>${escapeHtml(maxed ? t("shop.owned") : `${cost} MP`)}</button>`;
      return treeNode(
        state,
        t(`industry.${key}.tag`),
        `${t(`industry.${key}.name`)}${level ? ` [${level}]` : ""}`,
        `${need}${t(`industry.${key}.desc`)}`,
        action,
        treeConnectionAttrs(key, def, `data-industry-node="${key}"`),
        treeNodeVisual("industry", key),
      );
    })
    .join("");
  root.innerHTML = `${treeHeader(t("tree.crewBranch"), t("tree.industryTitle"), t("tree.industryCopy"), `${G.packMasteryPoints} MP`)}
      <div class="unlock-tree-root ${G.crewUnlocked ? "owned" : "locked"}">
        <div class="tree-root-visual" aria-hidden="true">${icon("monkey", "spr-lg")}</div>
        <b>${escapeHtml(G.crewUnlocked ? t("tree.shopFloor") : t("tree.crewMilestone"))}</b>
        <span>${escapeHtml(
          G.crewUnlocked
            ? t("tree.crewStats", {
                n: G.pennyWorkers.length,
                energy: workerMaxEnergy(),
              })
            : t("tree.crewLockedCopy", {
                week: crewUnlockWeek(),
                mp: CREW_UNLOCK_MASTERY_GRANT,
              }),
        )}</span>
      </div>
      <div class="industry-tree-map" data-tree-connections>${nodes}</div>`;
  drawTreeConnections(root);
}

function dollarChoiceName(key) {
  const def = DOLLAR_TREE_DEFS[key];
  if (!def || !def.choiceGroup) return "";
  const picked = Object.keys(DOLLAR_TREE_DEFS).find(
    (candidate) =>
      candidate !== key &&
      DOLLAR_TREE_DEFS[candidate].choiceGroup === def.choiceGroup &&
      dollarTreeHas(candidate),
  );
  return picked ? t(`dollarTree.${picked}.name`) : "";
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
    let copy = t(`dollarTree.${key}.desc`);
    if (blockedBy) copy = t("tree.orLockedBy", { name: blockedBy });
    else if (def.requiresAny && !def.requiresAny.some(dollarTreeHas))
      copy = `${t("tree.requiresEither", { list: def.requiresAny.map((needed) => t(`dollarTree.${needed}.name`)).join(t("tree.or")) })} ${copy}`;
    if (def.quote) copy = `“${t(`dollarTree.${key}.quote`)}” — ${copy}`;
    const label = maxed
      ? def.max > 1
        ? t("tree.max5")
        : t("shop.owned")
      : `${cost} MP`;
    const action = `<button data-dollar-upgrade="${key}" ${maxed || !requirementsMet || G.packMasteryPoints < cost ? "disabled" : ""}>${escapeHtml(label)}</button>`;
    return treeNode(
      state,
      `${t("tree.branch")} ${def.branch}${def.choiceGroup ? ` · ${t("tree.orShort")}` : ""}`,
      `${t(`dollarTree.${key}.name`)}${level ? ` [${level}${def.max > 1 ? `/${def.max}` : ""}]` : ""}`,
      copy,
      action,
      `data-dollar-tree-node="${key}"`,
      treeNodeVisual("dollars", key),
    );
  };
  const odds = gumballOdds();
  root.innerHTML = `${treeHeader(t("tree.permanentBranch"), t("tree.cat.dollars"), t("tree.dollarCopy"), `${G.packMasteryPoints} MP`)}
      <div class="unlock-tree-root ${G.dollars.length ? "owned" : "available"}"><div class="tree-root-visual" aria-hidden="true">${icon("dollar", "spr-lg")}</div><b>${escapeHtml(t("tree.sixSlotWallet"))}</b><span>${escapeHtml(t("tree.walletStats", { owned: G.dollars.length, active: walletDollarCount(), pct: Math.round(odds.dollar * 100) }))}</span></div>
      <section class="dollar-tree-section pixel-border"><header><span>${escapeHtml(t("tree.branchAPick"))}</span><b>${escapeHtml(t("tree.branchATitle"))}</b></header><div class="dollar-tree-choice">${renderNode("makeItRain")}${renderNode("dollarsOverPennies")}</div></section>
      <section class="dollar-tree-section pixel-border"><header><span>${escapeHtml(t("tree.branchBPick"))}</span><b>${escapeHtml(t("tree.branchBTitle"))}</b></header><div class="dollar-tree-choice">${renderNode("raymondSmudge")}${renderNode("neverWorkAgain")}</div><div class="dollar-tree-tier-label">${escapeHtml(t("tree.branchB1"))}</div><div class="dollar-tree-choice capstone">${renderNode("georgeWashington")}${renderNode("oopsAllSmudge")}</div></section>`;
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
    const nodes = Object.fromEntries(
      [...tree.querySelectorAll("[data-tree-key]")].map((node) => [
        node.dataset.treeKey,
        node,
      ]),
    );
    const edges = [...tree.querySelectorAll("[data-tree-requires]")]
      .flatMap((target) =>
        target.dataset.treeRequires
          .split(",")
          .filter(Boolean)
          .map((key) => [nodes[key], target]),
      )
      .filter(([source]) => source);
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
      const path = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path",
      );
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
  const grouped = Object.entries(PACK_MASTERY_UPGRADES).reduce(
    (acc, [key, def]) => {
      const branch = def.branch || "automation";
      if (!acc[branch]) acc[branch] = [];
      acc[branch].push([key, def]);
      return acc;
    },
    {},
  );
  const branchOrder = Object.keys(PACK_MASTERY_BRANCHES).filter(
    (branch) => !only || only.includes(branch),
  );
  const sections = branchOrder
    .map((branch) => {
      const meta = PACK_MASTERY_BRANCHES[branch];
      const nodes = (grouped[branch] || [])
        .map(([key, def]) => {
          const level = packMasteryUpgradeLevel(key);
          const unlocked = masteryUpgradeUnlocked(key);
          const maxed = !!def.max && level >= def.max;
          const state = level ? "owned" : unlocked ? "available" : "locked";
          const reqText = treeRequirementText(def, PACK_MASTERY_UPGRADES);
          const redCost = masteryUpgradeRedCost(def);
          const mpCost = masteryUpgradeCost(key);
          const buttonLabel = maxed
            ? escapeHtml(t("shop.owned"))
            : `${mpCost} MP${redCost ? ` + ${icon("redpenny2")} ${redCost}` : ""}`;
          const action = `<button data-mastery-upgrade="${key}" ${maxed || !unlocked || G.packMasteryPoints < mpCost || G.redPennies < redCost ? "disabled" : ""}>${buttonLabel}</button>`;
          const at = masteryTierCoords(def.tier);
          const placement = at
            ? ` style="grid-column:${at.col};grid-row:${at.row};"`
            : "";
          const attrs = treeConnectionAttrs(key, def, placement);
          const name = `${t(`mastery.up.${key}.name`)}${key === "freeCoffee" ? ` → ${t("tree.cat.supplies")}` : ""}${level ? ` [${level}]` : ""}`;
          return treeNode(
            state,
            def.branch ? def.branch.toUpperCase() : t("tree.system"),
            name,
            unlocked
              ? t(`mastery.up.${key}.desc`)
              : `${t("shop.requires", { req: reqText })}.`,
            action,
            attrs,
            treeNodeVisual("mastery", key),
          );
        })
        .join("");
      // Lanes = how many letters this branch actually uses, so a 2-lane branch
      // doesn't render with a dead third column.
      const lanes = Math.max(
        1,
        ...(grouped[branch] || []).map(([, def]) => {
          const at = masteryTierCoords(def.tier);
          return at ? at.col : 1;
        }),
      );
      return `
        <section class="pixel-border" style="background:#f4e4bc;padding:0.75rem;">
          <div style="font-family:'Press Start 2P';font-size:0.625rem;color:#1a0f08;margin-bottom:0.625rem;">${escapeHtml(t(`branch.${branch}.title`))}</div>
          <div style="font-family:'VT323';font-size:1rem;color:#5a2a0f;margin-bottom:0.75rem;">${escapeHtml(t(`branch.${branch}.copy`))}</div>
          <div class="unlock-tree-grid mastery-tree" data-tree-connections style="--mastery-lanes:${lanes};">${nodes}</div>
        </section>`;
    })
    .join("");
  const head = header || [
    t("tree.permanentBranch"),
    t("tree.automationTitle"),
    t("tree.automationCopy"),
  ];
  root.innerHTML = `${treeHeader(head[0], head[1], head[2], `${G.packMasteryPoints} MP`)}<div style="display:grid;gap:0.75rem;">${sections}</div>`;
  drawTreeConnections(root);
}

function renderClauseTree(root) {
  const active = new Set(activeRunTerms());
  const termsStartWeek = difficultyDef().termsStartWeek;
  const available = G.week >= termsStartWeek;
  // RUN_TERM_DEFS (legacy random clauses) and MODIFIER_DEFS (drafted cards)
  // can share the same key with different effects/costs (e.g. bank_markup).
  // When a clause is active, activeTermDef() resolves to whichever definition
  // is actually in play — the drafted modifier if the player picked one,
  // otherwise the legacy term — so its own desc/description is shown instead
  // of always reading the legacy term's i18n copy regardless of which is live.
  const nodes = Object.entries(RUN_TERM_DEFS)
    .map(([key, term]) => {
      const liveDef = active.has(key) ? activeTermDef(key) || term : term;
      const desc = active.has(key)
        ? liveDef.desc || liveDef.description || t(`term.${key}.desc`)
        : available
          ? t("tree.notFiled")
          : t("tree.unlocksWeek", { week: termsStartWeek });
      return treeNode(
        active.has(key) ? "owned" : available ? "available" : "locked",
        term.bad ? t("tree.pressure") : t("tree.angle"),
        t(`term.${key}.name`),
        desc,
        "",
        "",
        treeNodeVisual("clauses", key),
      );
    })
    .join("");
  root.innerHTML = `${treeHeader(t("tree.runRules"), t("tree.clauseTitle"), t("tree.clauseCopy"), t("tree.activeCount", { n: active.size }))}<div class="unlock-tree-grid clause-tree-grid">${nodes}</div>`;
}
