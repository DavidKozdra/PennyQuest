// -------------------------------------------------------------------------
// Day/week resolution, cross-screen refreshes, drafts, and duel challenges
// -------------------------------------------------------------------------
function fullDrinkAvailable() {
  return G.week > 1 || G.day >= 3;
}
function redPenniesOnReset() {
  return Math.floor(Math.sqrt(Math.max(0, G.lifetimeEarned) / 25000));
}

function refreshAll() {
  renderTopbar();
  renderTabs();
  if (gsm.is("counter")) renderCounter();
  if (gsm.is("run")) renderTree();
  if (gsm.is("open")) renderOpen();
  if (gsm.is("collection")) renderCollection();
  if (gsm.is("items")) renderItems();
  if (gsm.is("shop")) renderShop();
  if (gsm.is("crew")) renderCrew();
  if (gsm.is("debt")) renderDebt();
  if (gsm.is("market")) renderMarket();
  if (gsm.is("settings")) renderSettings();
}

function shouldRunRaymondDuel() {
  return (
    G.week > 0 &&
    G.week % RAYMOND_DUEL_INTERVAL === 0 &&
    G.day >= DAYS_PER_WEEK &&
    G.raymondDuelLastWeek !== G.week
  );
}

function raymondDuelPackKeys() {
  const keys = Object.keys(PACKS).filter((key) => {
    const pk = PACKS[key];
    return pk && packCurrency(key) === "cash" && G.week >= pk.unlockWeek;
  });
  return keys.length ? keys : ["standard", "lucky", "premium"];
}

function makeRaymondDuelTable() {
  const keys = raymondDuelPackKeys();
  return Array.from({ length: RAYMOND_DUEL_TABLE_PACKS }, (_, index) => {
    const packKey =
      keys[Math.floor(marketRng.random() * keys.length)] || "standard";
    const seed = rollRng.int(1, 2 ** 31 - 1);
    const value = generateRoll(seed, G.upgrades, packKey).reduce(
      (sum, penny) => sum + finalPennyValue(penny),
      0,
    );
    return { index, packKey, value, owner: "" };
  });
}

function showRaymondDuel(onDone) {
  if (document.querySelector(".raymond-duel-wrap")) return;
  G.raymondDuelLastResult = null;

  const table = makeRaymondDuelTable();
  const wrap = document.createElement("div");
  wrap.className = "modal-wrap raymond-duel-wrap";
  let playerPicks = 0;
  let revealed = false;

  const render = () => {
    const playerTotal = table
      .filter((slot) => slot.owner === "player")
      .reduce((sum, slot) => sum + slot.value, 0);
    const raymondTotal = table
      .filter((slot) => slot.owner === "raymond")
      .reduce((sum, slot) => sum + slot.value, 0);
    const pot = playerTotal + raymondTotal;
    const result = revealed
      ? playerTotal > raymondTotal
        ? "YOU WIN THE POT"
        : "RAYMOND WINS"
      : `PICK ${RAYMOND_DUEL_PICK_COUNT - playerPicks} MORE`;
    const resultCopy = revealed
      ? playerTotal > raymondTotal
        ? `${fmt$(pot)} added to your cash.`
        : `Next week's quota doubles. Raymond keeps the ${fmt$(pot)} pot.`
      : "You can see the pack type. The payout stays sealed.";
    wrap.innerHTML = `
        <div class="paper-bg pixel-border" style="width:min(38rem,calc(100vw - 2rem));padding:1rem;color:#1a0f08;">
          <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;flex-wrap:wrap;">
            <div>
              <div style="font-family:'Press Start 2P';font-size:0.75rem;">RAYMOND'S FIVE-WEEK TABLE</div>
              <div style="font-family:'VT323';font-size:1.15rem;margin-top:0.25rem;color:#5a2a0f;">Pick three pack types. Raymond claims three from the rest. Bigger sealed total wins the pot.</div>
            </div>
            <div class="chip" style="background:#1a0f08;color:#f4e4bc;">WEEK ${G.week}</div>
          </div>
          <div style="margin:0.875rem 0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0.5rem;">
            ${table
              .map((slot) => {
                const pk = PACKS[slot.packKey] || PACKS.standard;
                const picked = !!slot.owner;
                const faceStyle =
                  (revealed && picked) || !picked
                    ? `background:linear-gradient(135deg, ${pk.colors[0]}, ${pk.colors[1]});color:#f4e4bc;`
                    : "background:#2a1a0f;color:#f4e4bc;";
                const label =
                  revealed && picked
                    ? `${slot.owner === "player" ? "YOU" : "RAYMOND"}<br><b>${fmt$(slot.value)}</b><small>${escapeHtml(pk.name)}</small>`
                    : picked
                      ? `${slot.owner === "player" ? "YOUR PICK" : "RAYMOND"}<br><b>SEALED</b>`
                      : `${icon("pack", "spr-lg")}<br><b>${escapeHtml(pk.name)}</b><small>SEALED VALUE</small>`;
                return `<button data-duel-pack="${slot.index}" ${revealed || picked || playerPicks >= RAYMOND_DUEL_PICK_COUNT ? "disabled" : ""} class="pixel-border" style="${faceStyle}min-height:6.75rem;padding:0.5rem;font-family:'Press Start 2P';font-size:0.55rem;line-height:1.45;text-align:center;">
                ${label}
              </button>`;
              })
              .join("")}
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0.5rem;margin-bottom:0.875rem;">
            <div class="pixel-border" style="background:#fff;padding:0.5rem;text-align:center;"><div style="font-family:'Press Start 2P';font-size:0.5rem;">YOU</div><b style="font-family:'VT323';font-size:1.5rem;">${revealed ? fmt$(playerTotal) : `${playerPicks}/${RAYMOND_DUEL_PICK_COUNT}`}</b></div>
            <div class="pixel-border" style="background:#fff;padding:0.5rem;text-align:center;"><div style="font-family:'Press Start 2P';font-size:0.5rem;">POT</div><b style="font-family:'VT323';font-size:1.5rem;">${revealed ? fmt$(pot) : "HIDDEN"}</b></div>
            <div class="pixel-border" style="background:#fff;padding:0.5rem;text-align:center;"><div style="font-family:'Press Start 2P';font-size:0.5rem;">RAYMOND</div><b style="font-family:'VT323';font-size:1.5rem;">${revealed ? fmt$(raymondTotal) : "WAITING"}</b></div>
          </div>
          <div style="font-family:'Press Start 2P';font-size:0.7rem;text-align:center;color:${revealed && playerTotal <= raymondTotal ? "#cc3322" : "#1a0f08"};">${result}</div>
          <div style="font-family:'VT323';font-size:1.15rem;text-align:center;margin-top:0.375rem;color:#5a2a0f;">${resultCopy}</div>
          <div style="display:flex;justify-content:center;margin-top:0.875rem;">
            <button id="duel-continue" ${revealed ? "" : "disabled"} style="background:var(--accent);color:white;">CONTINUE TO WEEK SUMMARY</button>
          </div>
        </div>`;
    paintIcons(wrap);
    wrap.querySelectorAll("[data-duel-pack]").forEach((button) => {
      button.addEventListener("click", () => {
        const slot = table[Number(button.dataset.duelPack)];
        if (
          !slot ||
          slot.owner ||
          revealed ||
          playerPicks >= RAYMOND_DUEL_PICK_COUNT
        )
          return;
        slot.owner = "player";
        playerPicks += 1;
        play("pop");
        if (playerPicks >= RAYMOND_DUEL_PICK_COUNT) {
          const remaining = table.filter((entry) => !entry.owner);
          for (
            let i = 0;
            i < RAYMOND_DUEL_PICK_COUNT && remaining.length;
            i++
          ) {
            const pickIndex = Math.floor(marketRng.random() * remaining.length);
            remaining.splice(pickIndex, 1)[0].owner = "raymond";
          }
          revealed = true;
          const finalPlayerTotal = table
            .filter((entry) => entry.owner === "player")
            .reduce((sum, entry) => sum + entry.value, 0);
          const finalRaymondTotal = table
            .filter((entry) => entry.owner === "raymond")
            .reduce((sum, entry) => sum + entry.value, 0);
          const finalPot = finalPlayerTotal + finalRaymondTotal;
          const playerWon = finalPlayerTotal > finalRaymondTotal;
          if (playerWon) {
            G.cash += finalPot;
            G.lifetimeEarned += finalPot;
            G.stats = normalizeStats(G.stats);
            G.stats.totalEarnedCents += finalPot;
            if (G.debt > 0) G.stats.cutThroatRaymondWin = true;
            G.raymondDuelGoalMultiplier = 1;
            play("win");
            moneyBurst();
          } else {
            G.raymondDuelGoalMultiplier = 2;
            play("thud");
            shake();
          }
          G.raymondDuelLastWeek = G.week;
          G.raymondDuelLastResult = {
            week: G.week,
            playerTotal: finalPlayerTotal,
            raymondTotal: finalRaymondTotal,
            pot: finalPot,
            won: playerWon,
          };
          checkAchievements(true);
          scheduleSave();
        }
        render();
      });
    });
    wrap.querySelector("#duel-continue").addEventListener("click", () => {
      if (!revealed) return;
      wrap.remove();
      if (onDone) onDone();
    });
  };
  render();
  overlayRoot.appendChild(wrap);
}

function showCopperDraft(onDone) {
  if (!G.draftPending) {
    if (onDone) onDone();
    return;
  }
  if (document.querySelector(".copper-draft-wrap")) return;
  dismissTutorialForProgression();
  const offers = ensureDraftOffers();
  const wrap = document.createElement("div");
  wrap.className = "modal-wrap copper-draft-wrap";
  wrap.innerHTML = `
      <div class="copper-draft pixel-border">
        <div class="copper-draft-head">
          <div>${pixelIcon("raymond", 2.5)}</div>
          <div><span>WEEK ${G.week} PERMIT</span><h2>RAYMOND'S COPPER DRAFT</h2><p>Pick one. Stack it later or turn the run in a new direction.</p></div>
        </div>
        <div class="copper-draft-grid">${offers
          .map((key) => {
            const def = COPPER_DRAFT_DEFS[key];
            const current = runPerkLevel(key);
            const route = Object.values(COPPER_ROUTE_DEFS).find((candidate) =>
              candidate.requiresAll.includes(key),
            );
            const missingPartners = route
              ? route.requiresAll.filter(
                  (partner) => partner !== key && runPerkLevel(partner) <= 0,
                )
              : [];
            const routeHint = !route
              ? ""
              : missingPartners.length
                ? `ROUTE: ${route.name} · PAIR WITH ${missingPartners.map((partner) => COPPER_DRAFT_DEFS[partner].name).join(" + ")}`
                : `COMPLETES ${route.name} · ${route.desc}`;
            return `<button data-draft-pick="${key}" class="copper-draft-card">
            <span>${escapeHtml(def.tag)}</span>
            <b>${escapeHtml(def.name)}</b>
            <small>${escapeHtml(def.desc)}</small>
            <em>${current ? `STACK ${current} → ${current + 1}` : "NEW BUILD PIECE"}</em>
            ${routeHint ? `<small class="copper-route-hint ${missingPartners.length ? "" : "complete"}">${escapeHtml(routeHint)}</small>` : ""}
          </button>`;
          })
          .join("")}</div>
        <div class="copper-draft-quote">"I made three good permits. Legally, one of them has to be yours."</div>
      </div>`;
  overlayRoot.appendChild(wrap);
  paintIcons(wrap);
  wrap.querySelectorAll("[data-draft-pick]").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.dataset.draftPick;
      if (!G.draftPending || !COPPER_DRAFT_DEFS[key]) return;
      const energyBefore = currentEnergyMax();
      G.runPerks = normalizeRunPerks(G.runPerks);
      G.runPerks[key] += 1;
      G.draftPending = false;
      G.draftOffers = [];
      const energyGain = currentEnergyMax() - energyBefore;
      if (energyGain > 0) G.energy = normalizeEnergy(G.energy + energyGain);
      G.weeklyGoal = calculateCurrentWeeklyGoal();
      play("win");
      moneyBurst();
      wrap.remove();
      toast(
        `${COPPER_DRAFT_DEFS[key].name} added to the run. Stack ${G.runPerks[key]}.`,
      );
      scheduleSave();
      refreshAll();
      if (onDone) onDone();
    });
  });
}

function showModifierDraft(onDone) {
  if (
    !difficultyRequiresTradeoffs() ||
    !G.modifierDraftPending ||
    G.week < 2 ||
    activeModifiers().length >= 3
  ) {
    G.modifierDraftPending = false;
    if (onDone) onDone();
    return;
  }
  if (document.querySelector(".modifier-draft-wrap")) return;
  dismissTutorialForProgression();
  const offers = ensureModifierOffers(G.week);
  if (!offers.length) {
    G.modifierDraftPending = false;
    if (onDone) onDone();
    return;
  }
  const committed = activeModifiers();
  const draftNumber = committed.length + 1;
  const wrap = document.createElement("div");
  wrap.className = "modal-wrap modifier-draft-wrap";
  wrap.innerHTML = `
      <section class="paper-bg pixel-border modifier-draft-card" role="dialog" aria-modal="true" aria-labelledby="modifier-draft-title" aria-describedby="modifier-draft-copy">
        <header class="modifier-draft-head">
          <div>${pixelIcon("raymond", 3)}</div>
          <div>
            <div class="modifier-draft-kicker"><span>WEEK ${G.week} CONTRACT DESK</span><b>RUN MODIFIER ${draftNumber} / 3</b></div>
            <h2 id="modifier-draft-title">CHOOSE YOUR TRADEOFF</h2>
            <p id="modifier-draft-copy">Every card has a cost and an upside. Your choice lasts for the rest of this run.</p>
          </div>
        </header>
        ${
          committed.length
            ? `<aside class="modifier-current" aria-label="Already filed modifiers"><b>ALREADY FILED · ${committed.length}/3</b><div>${committed.map((key) => `<span>${escapeHtml(modifierDef(key)?.name || key)}</span>`).join("")}</div></aside>`
            : ""
        }
        <div class="modifier-draft-grid">
          ${offers
            .map((key, index) => {
              const def = modifierDef(key);
              const viable = modifierDraftCandidateViable(key, G.week);
              return `<button type="button" data-modifier-pick="${key}" ${viable ? "" : "disabled"} class="pixel-border modifier-draft-option" aria-pressed="false">
              <span class="modifier-option-top"><b>PICK 0${index + 1}</b><span class="modifier-difficulty"><b>RISK ${def.difficultyRating}/5</b><i aria-hidden="true">${Array.from({ length: 5 }, (_, pipIndex) => `<em class="${pipIndex < def.difficultyRating ? "on" : ""}"></em>`).join("")}</i></span></span>
              <strong>${escapeHtml(def.name)}</strong>
              <span class="modifier-tradeoffs">
                <span class="modifier-tradeoff cost"><b>COST</b><span>${escapeHtml(def.penaltyCopy || def.description)}</span></span>
                <span class="modifier-tradeoff reward"><b>UPSIDE</b><span>${escapeHtml(def.rewardCopy || def.description)}</span></span>
              </span>
              <small><b>PLAYS WELL WITH</b><span>${def.minimumViableStrategyTags.map((tag) => `<i>${escapeHtml(tag.replaceAll("-", " "))}</i>`).join("")}</span></small>
              <span class="modifier-card-action">REVIEW THIS MODIFIER</span>
            </button>`;
            })
            .join("")}
        </div>
        <footer class="modifier-draft-review" aria-live="polite">
          <div><span id="modifier-review-status">NO CARD SELECTED</span><b id="modifier-review-name">Compare the cost and upside above.</b><small>Nothing is filed until you confirm.</small></div>
          <button type="button" id="modifier-draft-confirm" disabled>SELECT A CARD</button>
        </footer>
      </section>`;
  overlayRoot.appendChild(wrap);
  // The modifier is an overlay on the new week; the underlying destination is
  // still the counter, which keeps keyboard/navigation flows consistent.
  if (!gsm.is("counter")) gsm.setState("counter");
  const optionButtons = [...wrap.querySelectorAll("[data-modifier-pick]")];
  const review = wrap.querySelector(".modifier-draft-review");
  const reviewStatus = wrap.querySelector("#modifier-review-status");
  const reviewName = wrap.querySelector("#modifier-review-name");
  const confirmButton = wrap.querySelector("#modifier-draft-confirm");
  let selectedKey = "";
  function selectModifier(key = "") {
    selectedKey = modifierDraftCandidateViable(key, G.week) ? key : "";
    optionButtons.forEach((button) => {
      const selected = button.dataset.modifierPick === selectedKey;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
      button.querySelector(".modifier-card-action").textContent = selected
        ? "SELECTED FOR REVIEW"
        : "REVIEW THIS MODIFIER";
    });
    const def = modifierDef(selectedKey);
    review.classList.toggle("ready", !!def);
    reviewStatus.textContent = def ? "READY TO FILE" : "NO CARD SELECTED";
    reviewName.textContent = def
      ? def.name
      : "Compare the cost and upside above.";
    confirmButton.disabled = !def;
    confirmButton.textContent = def ? `FILE ${def.name}` : "SELECT A CARD";
  }
  optionButtons.forEach((button, index) => {
    button.addEventListener("click", () =>
      selectModifier(button.dataset.modifierPick),
    );
    button.addEventListener("keydown", (event) => {
      const direction =
        event.key === "ArrowRight" || event.key === "ArrowDown"
          ? 1
          : event.key === "ArrowLeft" || event.key === "ArrowUp"
            ? -1
            : 0;
      if (!direction) return;
      event.preventDefault();
      optionButtons[
        (index + direction + optionButtons.length) % optionButtons.length
      ].focus();
    });
  });
  wrap.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !selectedKey) return;
    const selectedButton = optionButtons.find(
      (button) => button.dataset.modifierPick === selectedKey,
    );
    selectModifier();
    selectedButton?.focus();
  });
  confirmButton.addEventListener("click", () => {
    const key = selectedKey;
    if (!modifierDraftCandidateViable(key, G.week)) {
      selectModifier();
      return;
    }
    G.modifiers = normalizeModifiers([...(G.modifiers || []), key]);
    G.modifierOffers = [];
    G.modifierDraftPending = false;
    refreshContractsForRunTerms();
    G.weeklyGoal = calculateCurrentWeeklyGoal();
    wrap.remove();
    toast(`${MODIFIER_DEFS[key].name} filed. Build around its reward.`, {
      html: true,
    });
    play("win");
    moneyBurst();
    scheduleSave();
    refreshAll();
    if (onDone) onDone();
  });
  optionButtons
    .find((button) => !button.disabled)
    ?.focus({
      preventScroll: true,
    });
}

// Opening Bell now picks one lead from the full pool and applies it to today.
// The chosen lead is surfaced as desk hover data instead of a modal panel.
function openingBellLeadKey() {
  const keys = Object.keys(DAILY_LEAD_DEFS);
  if (!keys.length) return "";
  return keys[Math.floor(marketRng.random() * keys.length)] || "";
}

function showDailyLead(onDone) {
  // Keep the very first table clean; after that, every new day starts with a
  // small, readable commitment that can steer the packs a player opens.
  if (G.week === 1 && G.day === 1) {
    if (onDone) onDone();
    return;
  }
  const stamp = `${G.week}:${G.day}`;
  if (G.dailyLead && G.dailyLeadStamp === stamp) {
    if (onDone) onDone();
    return;
  }
  const leadKey = openingBellLeadKey();
  const leadDef = DAILY_LEAD_DEFS[leadKey];
  if (!leadDef) {
    if (onDone) onDone();
    return;
  }
  G.dailyLead = leadKey;
  G.dailyLeadStamp = stamp;
  scheduleSave();
  refreshAll();
  if (onDone) onDone();
}

let pendingWeekCarryover = null;
let pendingWeekFullEnergy = null;
function clearEndDayConfirmation(button) {
  if (!button) return;
  if (button._endDayConfirmTimer) clearTimeout(button._endDayConfirmTimer);
  button._endDayConfirmTimer = null;
  if (button.dataset.endDayOriginalHtml)
    button.innerHTML = button.dataset.endDayOriginalHtml;
  if (button.dataset.endDayOriginalLabel)
    button.setAttribute("aria-label", button.dataset.endDayOriginalLabel);
  else button.removeAttribute("aria-label");
  button.classList.remove("end-day-confirming");
  button.removeAttribute("aria-live");
  delete button.dataset.endDayConfirm;
  delete button.dataset.endDayOriginalHtml;
  delete button.dataset.endDayOriginalLabel;
}

function confirmFullEnergyEndDay(button) {
  if (!button) return true;
  if (button.dataset.endDayConfirm === "armed") {
    clearEndDayConfirmation(button);
    return true;
  }
  button.dataset.endDayConfirm = "armed";
  button.dataset.endDayOriginalHtml = button.innerHTML;
  button.dataset.endDayOriginalLabel = button.getAttribute("aria-label") || "";
  button.classList.add("end-day-confirming");
  button.setAttribute("aria-live", "polite");
  button.setAttribute(
    "aria-label",
    "Full energy. Click again to confirm ending the day.",
  );
  button.innerHTML = `FULL ENERGY — CLICK AGAIN TO CONFIRM ${icon("moon")}`;
  paintIcons(button);
  play("thud");
  button._endDayConfirmTimer = setTimeout(
    () => clearEndDayConfirmation(button),
    4500,
  );
  return false;
}

// User-facing day endings get the same copper-curtain handoff as the main
// menu. Keep endDay() itself synchronous for simulations and internal flows;
// this request layer handles UI validation before the curtains close.
function requestEndDay(event) {
  if (G.openRoll && G.openRoll.phase !== "done") {
    toast("Finish the open roll first, kid.");
    gsm.setState("open");
    return;
  }
  const trigger =
    event && event.currentTarget && event.currentTarget.tagName === "BUTTON"
      ? event.currentTarget
      : null;
  if (G.energy >= currentEnergyMax() && !confirmFullEnergyEndDay(trigger))
    return;
  transitionWithCurtains(endDay);
}

function endDay(event) {
  if (G.openRoll && G.openRoll.phase !== "done") {
    toast("Finish the open roll first, kid.");
    gsm.setState("open");
    return;
  }
  if (G.raymondDuelPendingWeek === G.week) {
    if (G.raymondDuelLastWeek === G.week) endWeek();
    else showRaymondDuel(endWeek);
    return;
  }
  const trigger =
    event && event.currentTarget && event.currentTarget.tagName === "BUTTON"
      ? event.currentTarget
      : null;
  if (G.energy >= currentEnergyMax() && !confirmFullEnergyEndDay(trigger))
    return;
  const carryover = energyCharmCarryover();
  const endedWithFullEnergy = G.energy >= currentEnergyMax();
  const dayStartHype = Math.max(0.75, Number(G.marketDayStartHype) || G.hype);
  let dayIncome = 0;
  if (G.printers > 0) {
    const printerPayout = resolvePrinterRigPennies(printerPenniesPerDay());
    const minted = printerPayout.pennies;
    const income = redDollarGain(minted * PRINTER_PENNY_VALUE);
    G.cash += income;
    dayIncome += income;
    G.lifetimeEarned += income;
    const rigNote = printerPayout.offline
      ? " · RIG OVERHEATED"
      : printerPayout.qualityBoosted
        ? " · QUALITY LENS HIT"
        : printerPayout.bonus > 0
          ? ` · rig +${printerPayout.bonus}`
          : "";
    toast(
      `${icon("printer")} Printers made ${minted} pennies → Raymond paid ${fmt$(income)}${rigNote}`,
      { html: true },
    );
  }
  if (G.factories > 0) {
    const income = redDollarGain(factoryDailyIncome());
    G.cash += income;
    dayIncome += income;
    G.lifetimeEarned += income;
    toast(
      `${icon("factory")} Factories processed copper contracts for ${fmt$(income)}.`,
      { html: true },
    );
  }
  if (G.mines > 0) {
    const pipes = redDollarGain(mineDailyPipes());
    G.pipes += pipes;
    toast(
      `${icon("pick")} Mines pulled up ${icon("pipe")} ${pipes} copper pipe${pipes === 1 ? "" : "s"}.`,
      { html: true },
    );
  }
  const crewReport = processPennyCrew();
  if (crewReport) {
    const masteryGifts = Object.entries(crewReport.masteryGifts || {})
      .map(
        ([key, amount]) => `${escapeHtml(PACKS[key]?.name || key)} ×${amount}`,
      )
      .join(" · ");
    toast(
      `Crew opened ${crewReport.packs} pack${crewReport.packs === 1 ? "" : "s"} for ${fmt$(crewReport.earned)}${crewReport.red ? ` and found ${icon("redpenny2")} ${crewReport.red}` : ""}${masteryGifts ? ` · MASTERY BREAKTHROUGH: ${masteryGifts} added` : ""}.`,
      { html: true },
    );
  }
  if (marketBetActive()) {
    const bet = G.marketDirectionBet;
    const actualUp = G.hype >= dayStartHype;
    const correct = bet.direction === (actualUp ? "up" : "down");
    if (correct) {
      const bonus = Math.max(1, Math.round(dayIncome * 0.15));
      const paid = redDollarGain(bonus);
      G.cash += paid;
      G.lifetimeEarned += paid;
      toast(`${icon("briefcase")} Market call hit: +${fmt$(paid)}.`, {
        html: true,
      });
    } else {
      const payout = redDollarGain(10000);
      G.cash += payout;
      G.lifetimeEarned += payout;
      G.printers += 1;
      toast(
        `${icon("briefcase")} Market call missed: ${fmt$(payout)} and a free copper printer.`,
        { html: true },
      );
    }
    G.marketDirectionBet = null;
  }
  play("thud");
  if (G.day >= DAYS_PER_WEEK) {
    pendingWeekCarryover = carryover;
    pendingWeekFullEnergy = endedWithFullEnergy;
    if (shouldRunRaymondDuel()) {
      G.raymondDuelPendingWeek = G.week;
      saveNow();
      showRaymondDuel(endWeek);
    } else endWeek();
    return;
  }
  track("day_end", { week: G.week, day: G.day, cash: G.cash });
  G.day += 1;
  G.dailyLead = "";
  G.dailyLeadStamp = "";
  resetDailySupplies();
  setNextDayDollarBonus(endedWithFullEnergy);
  refillEnergy(carryover);
  const energyAfterRest = G.energy;
  if (packMasteryUpgradeHas("suedForGlizzies")) awardSmudgePenny("sleep");
  if (packMasteryUpgradeHas("smudgeGlizzy") && recentSmudgeSeen()) {
    G.glizzyCredits += 1;
    toast(`${icon("drink")} Smudge Glizzy: +1 free glizzy credit today.`, {
      html: true,
    });
  }
  recoverPennyWorkers();
  processDollarTreeDaily();
  processPackMasteryDaily();
  ensureContracts(true);
  G.marketDayStartHype = G.hype;
  if (G.day === 3 && G.week === 1)
    toast(`${icon("drink")} FULL ENERGY DRINKS now in the shop!`, {
      html: true,
    });
  const automationEnergy = Math.max(0, energyAfterRest - G.energy);
  const energyMessage =
    automationEnergy > 0
      ? `Energy restored to ${energyAfterRest}${icon("energy")}; automation used ${automationEnergy}${icon("energy")}, leaving ${G.energy}${icon("energy")}`
      : `Energy back to ${G.energy}${icon("energy")}`;
  toast(
    `${icon("moon")} Day ${G.day} begins. ${energyMessage}${carryover ? ` (${carryover} carried)` : ""}.`,
    { html: true },
  );
  // A day boundary is the checkpoint players expect to survive a crash or a
  // closed tab, and it commits a lot at once (income, energy, daily resets).
  // Write it through immediately rather than leaving it on the debounce.
  saveNow();
  // Always land on a freshly rendered counter. END DAY can be pressed from the
  // TOO TIRED modal, the live roll, its summary, or the Ledger. Changing
  // state rerenders the destination screen, but not the global topbar, so
  // refresh the visible area and active top bar after transition.
  if (!gsm.is("counter")) gsm.setState("counter");
  renderTopbar();
  renderTabs();
  renderCounter();
  showDailyLead();
}

function weeklyRent() {
  const goal = G.weeklyGoal || calculateWeeklyGoal(G.week);
  return Math.max(
    1,
    Math.round(
      goal *
        Math.max(
          0.5,
          1 - BLAZE_CHARM_GOAL_DISCOUNT * charmLogBonus("blazeCharm"),
        ),
    ),
  );
}

function duplicateWeeklyBoxPacks(random = () => marketRng.random()) {
  const stacks = packMasteryUpgradeLevel("box");
  if (stacks <= 0) return 0;
  const perStack =
    PACK_MASTERY_UPGRADES.box.duplicateChance || BOX_DUPLICATE_CHANCE;
  const chance = Math.min(1, perStack * stacks);
  // Snapshot the inventory first. Duplicates earned here must wait until next
  // week for their own roll instead of recursively duplicating immediately.
  const inventory = Object.fromEntries(
    Object.keys(PACKS).map((key) => [
      key,
      Math.max(0, Math.floor(G.packs[key] || 0)),
    ]),
  );
  const duplicated = {};
  let total = 0;
  for (const [key, count] of Object.entries(inventory)) {
    for (let index = 0; index < count; index += 1) {
      if (random() >= chance) continue;
      duplicated[key] = (duplicated[key] || 0) + 1;
      total += 1;
    }
  }
  for (const [key, count] of Object.entries(duplicated))
    G.packs[key] = (G.packs[key] || 0) + count;
  const details = Object.entries(duplicated)
    .map(([key, count]) => `${escapeHtml(packName(key))} ×${count}`)
    .join(" · ");
  toast(
    `${icon("pack")} BOX ×${stacks}: ${total > 0 ? `${total} pack${total === 1 ? "" : "s"} duplicated${details ? ` — ${details}` : ""}` : "no packs duplicated this week"}.`,
    { html: true },
  );
  return total;
}

function weeklySummaryReducedMotion() {
  return (
    !!G.settings.reduceMotion ||
    (typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  );
}

function weeklySummaryValueLabel(value, format) {
  const amount = Math.max(0, Math.round(Number(value) || 0));
  if (format === "cash") return fmt$(amount);
  if (format === "bonus") return `+${amount}`;
  if (format === "mastery") return `+${amount} MP`;
  return String(amount);
}

function animateWeeklySummary(card, duration = 800) {
  if (!card) return;
  const values = [...card.querySelectorAll("[data-week-value]")];
  const settle = (progress = 1) => {
    values.forEach((element) => {
      const finalValue = Number(element.dataset.weekValue) || 0;
      element.textContent = weeklySummaryValueLabel(
        Math.round(finalValue * progress),
        element.dataset.weekFormat,
      );
    });
  };
  values.forEach((element) => {
    element.setAttribute(
      "aria-label",
      weeklySummaryValueLabel(
        element.dataset.weekValue,
        element.dataset.weekFormat,
      ),
    );
  });
  if (weeklySummaryReducedMotion()) {
    settle();
    card.classList.add("is-settled");
    return;
  }

  settle(0);
  const startedAt = performance.now();
  const step = (now) => {
    if (!card.isConnected) return;
    const progress = Math.min(1, Math.max(0, (now - startedAt) / duration));
    const eased = 1 - Math.pow(1 - progress, 3);
    settle(eased);
    if (progress < 1) requestAnimationFrame(step);
    else card.classList.add("is-settled");
  };
  requestAnimationFrame(step);
}

function showRecoveryPlan(onDone) {
  if (!G.recoveryPlanPending) {
    if (onDone) onDone();
    return;
  }
  const wrap = document.createElement("div");
  wrap.className = "modal-wrap recovery-plan-wrap";
  wrap.innerHTML = `
      <section class="paper-bg pixel-border recovery-plan-card" role="dialog" aria-modal="true" aria-labelledby="recovery-plan-title">
        <header class="recovery-plan-head">
          <div class="recovery-plan-raymond">${pixelIcon("raymond", 3)}</div>
          <div><span>RAYMOND'S RECOVERY PLAN</span><h2 id="recovery-plan-title">ONE BAD WEEK IS A STORY, NOT THE END.</h2></div>
        </header>
        <p>Pick one rescue. Raymond will only make this offer once per run.</p>
        <div class="recovery-plan-options">
          <button data-recovery-plan="debt" class="pixel-border recovery-plan-option debt">${icon("receipt", "spr-lg")}<b>CUT THE LEDGER</b><span>Erase all current debt and reset the streak.</span><em>DEBT RELIEF</em></button>
          <button data-recovery-plan="premium" class="pixel-border recovery-plan-option premium">${icon("pack", "spr-lg")}<b>TAKE A SHOT</b><span>Receive one free Premium pack.</span><em>+1 PACK</em></button>
          <button data-recovery-plan="red" class="pixel-border recovery-plan-option red">${icon("redpenny2", "spr-lg")}<b>KEEP THE RED</b><span>Gain 5 permanent Red Pennies.</span><em>+5 PERMANENT</em></button>
        </div>
      </section>`;
  overlayRoot.appendChild(wrap);
  paintIcons(wrap);
  wrap.querySelectorAll("[data-recovery-plan]").forEach((button) =>
    button.addEventListener("click", () => {
      const choice = button.dataset.recoveryPlan;
      if (!G.recoveryPlanPending) return;
      if (choice === "debt") {
        const relief = Math.max(0, G.debt);
        G.debt = 0;
        G.debtWeeks = 0;
        toast(`Recovery plan: ${fmt$(relief)} erased from Raymond's ledger.`);
      } else if (choice === "premium") {
        G.packs.premium = (G.packs.premium || 0) + 1;
        toast(`${icon("pack")} Recovery plan: one free Premium pack arrived.`, {
          html: true,
        });
      } else {
        G.redPennies += 5;
        toast(`${icon("redpenny2")} Recovery plan: +5 permanent Red Pennies.`, {
          html: true,
        });
      }
      G.recoveryPlanPending = false;
      play("win");
      moneyBurst();
      scheduleSave();
      wrap.remove();
      if (onDone) onDone();
    }),
  );
}

function endWeek() {
  G.raymondDuelPendingWeek = 0;
  const carryover =
    pendingWeekCarryover == null
      ? energyCharmCarryover()
      : pendingWeekCarryover;
  const endedWithFullEnergy =
    pendingWeekFullEnergy == null
      ? G.energy >= currentEnergyMax()
      : pendingWeekFullEnergy;
  pendingWeekCarryover = null;
  pendingWeekFullEnergy = null;
  const s = G.weekStats;
  G.stats = normalizeStats(G.stats);
  // Law Suit losses may push cash below zero. Convert that overdraft into
  // explicit debt before calculating payments so the summary never reports
  // a negative payment or increases cash by "paying" a negative cut.
  const cashDeficit = Math.max(0, -G.cash);
  if (cashDeficit > 0) G.cash = 0;
  const previousDebt = G.debt;
  const debtPayment = Math.min(G.cash, previousDebt);
  if (debtPayment > 0) {
    G.cash -= debtPayment;
    G.debt -= debtPayment;
  }
  const remainingPreviousDebt = G.debt;
  const owed = weeklyRent();
  const cut = Math.min(G.cash, owed);
  const shortfall = owed - cut + cashDeficit;
  G.cash -= cut;
  G.stats.raymondPaidCents += debtPayment + cut;
  if (shortfall > 0) G.debt += shortfall;
  if (G.debt > 0 && hasCharm("snowCharm"))
    G.debt = Math.max(0, Math.floor(G.debt * (1 - SNOW_CHARM_DEBT_REDUCTION)));
  const recoveryPlanAvailable =
    difficultyDef().recoveryPlan &&
    shortfall > 0 &&
    previousDebt <= 0 &&
    !G.recoveryPlanClaimed;
  if (recoveryPlanAvailable) {
    G.recoveryPlanClaimed = true;
    G.recoveryPlanPending = true;
  }
  const debtReliefPack = "";
  if (G.debt > 0) G.debtWeeks += 1;
  else G.debtWeeks = 0;
  G.stats.debtAlternationPattern = normalizeDebtPattern([
    ...G.stats.debtAlternationPattern,
    G.debt > 0 ? "debt" : "clear",
  ]);
  checkAchievements(true);
  if (G.debtWeeks >= difficultyDef().debtWeeksToLose) {
    G.lost = true;
    G.openRoll = null;
    G.current = null;
    track("game_over", { week: G.week, lifetimeCents: G.lifetimeEarned });
    play("thud");
    shake();
    flash();
    // Losing at the weekly boundary is still a day-ending checkpoint. Flush
    // it synchronously so the final debt/loss state survives an immediate
    // close or reload.
    saveNow();
    gsm.setState("lost");
    renderTopbar();
    renderTabs();
    return;
  }
  const finishedWeek = G.week;
  const weeklyMasteryBase = Math.max(
    1,
    Math.round(finishedWeek * 10 * difficultyDef().rewardMult),
  );
  const weeklyMasteryAwarded = gainMasteryPoints(weeklyMasteryBase);
  const earnedRed = Math.max(0, Math.floor(s.earned / WEEKLY_RED_EARN_RATE));
  const weeklyRed = finishedWeek;
  const red = Math.max(
    0,
    Math.round((earnedRed + weeklyRed) * difficultyDef().rewardMult),
  );
  G.redPennies += red;
  if (
    G.debt > 0 &&
    packMasteryUpgradeHas("redGoalRisk") &&
    marketRng.random() < 0.7
  ) {
    G.packMasteryUpgrades.redGoalRisk = 0;
    G.weeklyGoal = calculateCurrentWeeklyGoal();
    toast(
      `${icon("redpenny2")} Debt knocked RED DOLLAR SAFETY CLAUSE off the table. Rebuy it if you want the bonus back.`,
      { html: true },
    );
  }
  const completedMarketChange = marketChangeSummary(
    G.hype,
    G.marketWeekStartHype,
    finishedWeek,
  );
  const crewUnlockedNow = !G.crewUnlocked && finishedWeek >= crewUnlockWeek();
  if (crewUnlockedNow) {
    G.crewUnlocked = true;
    G.pipes += CREW_UNLOCK_PIPE_GRANT;
    // Seed the Industry tree so its first node is affordable the moment the
    // crew exists, instead of making the player grind MP before it does anything.
    gainMasteryPoints(CREW_UNLOCK_MASTERY_GRANT);
  }
  G.runVictory =
    !!G.runVictory || (finishedWeek >= 6 && shortfall <= 0 && G.debt <= 0);
  G.prestigeEligible = !!G.runVictory;
  const chosenTree = [
    ...Object.entries(G.runPerks || {}),
    ...Object.entries(G.packMasteryUpgrades || {}),
    ...Object.entries(G.supplyUpgrades || {}),
    ...Object.entries(G.industryUpgrades || {}),
  ]
    .filter(([, level]) => level > 0)
    .map(([key, level]) => `${key} ×${level}`);
  const modifierChoice = difficultyRequiresTradeoffs()
    ? G.modifierDraftPending || (finishedWeek + 1 >= 2 && !G.modifiers.length)
      ? ["Draft available next"]
      : activeRunTerms().map((key) => modifierDef(key)?.name || key)
    : [];
  G.lastWeeklySummary = {
    finishedWeek,
    goalAchieved: shortfall <= 0,
    debtState: G.debt > 0 ? "debt" : "clear",
    modifierChoice,
    treeChoices: chosenTree,
    crewContribution: {
      earned: Math.max(0, Number(s.crewEarned) || 0),
      workers: G.pennyWorkers.length,
    },
    weeklyMastery: { base: weeklyMasteryBase, awarded: weeklyMasteryAwarded },
    bestPack: s.bestPack || "standard",
    bestFind: Math.max(0, s.best || 0),
    nextObjective:
      finishedWeek < 6
        ? `Reach week ${finishedWeek + 1} with a clear debt ledger.`
        : finishedWeek === 6
          ? "Choose overdrive or prestige from your next build."
          : `Survive overdrive week ${Math.min(10, finishedWeek + 1)}.`,
  };
  track("week_end", {
    week: finishedWeek,
    hitGoal: shortfall <= 0,
    cash: G.cash,
    debt: G.debt,
  });
  const nextDuelGoalMultiplier =
    G.raymondDuelLastResult &&
    G.raymondDuelLastResult.week === finishedWeek &&
    !G.raymondDuelLastResult.won
      ? 2
      : 1;
  G.week += 1;
  G.day = 1;
  G.dailyLead = "";
  G.dailyLeadStamp = "";
  G.overdrive = G.overdrive || G.week >= 7;
  G.marketWeekStartHype = G.hype;
  resetDailySupplies();
  G.draftPending = true;
  G.modifierDraftPending =
    difficultyRequiresTradeoffs() &&
    G.week >= 2 &&
    activeModifiers().length < 3;
  G.draftOffers = [];
  // The target is derived only from the week, so debt and wallet balance
  // cannot be used to manipulate the next week's requirement.
  G.raymondDuelGoalMultiplier = nextDuelGoalMultiplier;
  G.weeklyGoal = calculateCurrentWeeklyGoal();
  // Marketing prices reset every Monday.
  G.pressReleasesThisWeek = 0;
  G.trumpsThisWeek = 0;
  G.irFirmsThisWeek = 0;
  G.marketSeason = rollMarketSeason();
  ensureContracts(true);
  setNextDayDollarBonus(endedWithFullEnergy);
  refillEnergy(carryover);
  recoverPennyWorkers();
  G.weekStats = {
    earned: 0,
    crewEarned: 0,
    opened: 0,
    rolls: 0,
    keys: 0,
    errors: 0,
    smudges: 0,
    best: 0,
    bestPack: "standard",
  };
  processDollarTreeDaily();
  processPackMasteryDaily();
  if (shortfall <= 0 && packMasteryUpgradeHas("glizzyGentry")) {
    G.glizzyCredits += 2;
    toast(
      `${icon("drink")} Glizzy Gentry: +2 free glizzy credits for a clean weekly summary.`,
      { html: true },
    );
  }
  play("win");
  shake();
  flash();

  const goalPct = Math.min(
    100,
    Math.max(0, owed > 0 ? (cut / owed) * 100 : 100),
  );
  const resultState =
    shortfall > 0
      ? "IN DEBT"
      : G.runVictory && finishedWeek >= 6
        ? "RUN VICTORY"
        : "QUOTA HIT";
  const resultClass = shortfall > 0 ? "debt" : "success";
  const packGift = debtReliefPack ? PACKS[debtReliefPack] : null;
  const packGiftStyle = packGift
    ? `background:linear-gradient(135deg, ${packGift.colors[0]}, ${packGift.colors[1]});`
    : "";
  const duelResult =
    G.raymondDuelLastResult && G.raymondDuelLastResult.week === finishedWeek
      ? G.raymondDuelLastResult
      : null;
  const canBankVictory = G.runVictory && finishedWeek === 6 && G.debt <= 0;
  const bankVictoryRed = canBankVictory ? redPenniesOnReset() : 0;
  const unlockRows = [
    G.week === 2
      ? ["redpenny2", "WEEK 2 UNLOCKS", "Red Packs + Penny Printers"]
      : null,
    G.week === 3
      ? ["card", "WEEK 3 PACKS", "Lucky Stars + Moldy Old Pennies"]
      : null,
    G.week === 4 ? ["card", "NEW PACK", "ChippedCoins Certified"] : null,
    G.week === 5 ? ["pack", "NEW PACK", "Estate Jar"] : null,
    G.week === 6 ? ["briefcase", "NEW PACK", "CEO Pack"] : null,
    G.week === 8 ? ["briefcase", "NEW PACK", "Law Suit Pack"] : null,
    crewUnlockedNow
      ? ["briefcase", "NEW OPERATION", "Raymond has a crew pitch"]
      : null,
  ]
    .filter(Boolean)
    .map(
      ([iconKey, label, text]) => `
      <div class="week-unlock pixel-border">
        ${icon(iconKey, "spr-lg")}
        <div>
          <div>${label}</div>
          <span>${text}</span>
        </div>
      </div>
    `,
    )
    .join("");
  const wrap = document.createElement("div");
  wrap.className = "modal-wrap week-summary-wrap";
  wrap.innerHTML = `
      <div class="paper-bg pixel-border week-summary week-summary-${resultClass}" role="dialog" aria-modal="true" aria-labelledby="week-summary-title">
        <header class="week-summary-hero">
          <div class="week-raymond">${pixelIcon("raymond", 4)}</div>
          <div class="week-summary-title">
            <span class="week-kicker">RAYMOND'S WEEKLY RECEIPT</span>
            <h2 id="week-summary-title">WEEK ${finishedWeek} COMPLETE${G.overdrive ? " · OVERDRIVE" : ""}</h2>
          </div>
          <div class="week-status ${resultClass}">${resultState}</div>
        </header>

        <section class="week-goal pixel-border" aria-labelledby="week-goal-title" style="--week-goal-progress:${goalPct}%;">
          <div class="week-goal-head">
            <div><span>${icon("goal")} WEEKLY QUOTA</span><strong id="week-goal-title">${shortfall > 0 ? `${fmt$(shortfall)} SHORT` : "PAID IN FULL"}</strong></div>
            <div class="week-goal-total"><b data-week-value="${cut}" data-week-format="cash">${fmt$(cut)}</b><span>/ ${fmt$(owed)}</span></div>
          </div>
          <div class="week-goal-bar" role="progressbar" aria-label="Raymond's weekly quota" aria-valuemin="0" aria-valuemax="${owed}" aria-valuenow="${cut}"><div></div></div>
          <div class="week-goal-foot">
            <span>${Math.round(goalPct)}% covered</span>
            ${previousDebt > 0 ? `<span>Previous debt paid: ${fmt$(debtPayment)}${remainingPreviousDebt > 0 ? ` / ${fmt$(remainingPreviousDebt)} remained` : ""}</span>` : `<span>${shortfall > 0 ? `${fmt$(shortfall)} moved to debt` : "No debt added"}</span>`}
          </div>
        </section>

        <section class="week-summary-section" aria-labelledby="week-results-title">
          <div class="week-section-heading"><span id="week-results-title">WEEK AT A GLANCE</span><i aria-hidden="true"></i></div>
          <div class="week-stat-grid">
            <div class="week-stat pixel-border" style="--week-index:0;">${icon("pack", "spr-lg")}<div><span>PENNIES</span><b data-week-value="${s.opened}">${s.opened}</b><small>${s.rolls} rolls</small></div></div>
            <div class="week-stat pixel-border" style="--week-index:1;">${icon("cash", "spr-lg")}<div><span>EARNED</span><b data-week-value="${s.earned}" data-week-format="cash">${fmt$(s.earned)}</b><small>this week</small></div></div>
            <div class="week-stat pixel-border" style="--week-index:2;">${icon("calendar", "spr-lg")}<div><span>KEY DATES</span><b data-week-value="${s.keys}">${s.keys}</b><small>${s.errors} marked · ${s.smudges || 0} Smudge</small></div></div>
            <div class="week-stat pixel-border" style="--week-index:3;">${icon("trophy", "spr-lg")}<div><span>BEST FIND</span><b data-week-value="${s.best}" data-week-format="cash">${fmt$(s.best)}</b><small>single penny</small></div></div>
          </div>
        </section>

        <section class="week-summary-section" aria-labelledby="week-rewards-title">
          <div class="week-section-heading"><span id="week-rewards-title">WEEKLY SETTLEMENT</span><i aria-hidden="true"></i></div>
          <div class="week-card-row">
          ${
            shortfall > 0
              ? `
            <div class="week-debt-card pixel-border" style="--week-index:0;">
              <span>DEBT ADDED</span>
              <b data-week-value="${shortfall}" data-week-format="cash">${fmt$(shortfall)}</b>
              <small>Debt streak ${G.debtWeeks}/${difficultyDef().debtWeeksToLose}. Ledger can clear it with cash or Red Pennies.</small>
            </div>`
              : ""
          }
          ${
            packGift
              ? `
            <div class="week-pack-gift pixel-border" style="${packGiftStyle}--week-index:1;">
              <span>RAYMOND GAVE YOU</span>
              <b>${escapeHtml(packGift.name)}</b>
              <small>+1 free pack</small>
            </div>`
              : ""
          }
          ${
            recoveryPlanAvailable
              ? `
            <div class="week-pack-gift pixel-border recovery" style="--week-index:1;">
              <span>RECOVERY PLAN</span>
              <b>ONE RESCUE CHOICE</b>
              <small>Choose it before the new week starts.</small>
            </div>`
              : ""
          }
          ${
            duelResult
              ? `
            <div class="week-red-card pixel-border ${duelResult.won ? "hot" : ""}" style="--week-index:1;">
              ${icon("pack", "spr-lg")}
              <div><span>FIVE-WEEK TABLE</span><b>${duelResult.won ? `+${fmt$(duelResult.pot)}` : "QUOTA x2"}</b><small>You ${fmt$(duelResult.playerTotal)} · Raymond ${fmt$(duelResult.raymondTotal)}</small></div>
            </div>`
              : ""
          }
          <div class="week-red-card pixel-border ${red > 0 ? "hot" : ""}" style="--week-index:2;">
            ${icon("redpenny2", "spr-lg")}
            <div><span>RED PENNIES</span><b data-week-value="${red}" data-week-format="bonus">+${red}</b><small>${weeklyRed} week bonus${earnedRed > 0 ? ` + ${earnedRed} earnings bonus` : ""} · ${difficultyDef().name} ×${difficultyDef().rewardMult}</small></div>
          </div>
          <div class="week-red-card pixel-border mastery" style="--week-index:3;">
            ${icon("trophy", "spr-lg")}
            <div><span>WEEKLY MASTERY</span><b data-week-value="${weeklyMasteryAwarded}" data-week-format="mastery">+${weeklyMasteryAwarded} MP</b><small>Week ${finishedWeek} · ${difficultyDef().name} ×${difficultyDef().rewardMult}${weeklyMasteryAwarded > weeklyMasteryBase ? " · item bonus" : ""}</small></div>
          </div>
          </div>
        </section>

        <details class="week-report-details">
          <summary><span>${icon("receipt")} RUN REPORT</span><b>4 NOTES</b><i aria-hidden="true"></i></summary>
          <div class="week-report-grid">
            <div>${icon("card")}<span>MODIFIER</span><b>${escapeHtml((G.lastWeeklySummary.modifierChoice || []).join(" · ") || "None")}</b></div>
            <div>${icon("tab-tree")}<span>TREE ROUTE</span><b>${escapeHtml((G.lastWeeklySummary.treeChoices || []).slice(-2).join(" · ") || "Choose a branch")}</b></div>
            <div>${icon("briefcase")}<span>CREW</span><b>${G.lastWeeklySummary.crewContribution.workers ? `${G.lastWeeklySummary.crewContribution.workers} workers · ${fmt$(G.lastWeeklySummary.crewContribution.earned)}` : "No crew yet"}</b></div>
            <div>${icon("pack")}<span>BEST PACK</span><b>${escapeHtml(packName(G.lastWeeklySummary.bestPack))} · ${fmt$(G.lastWeeklySummary.bestFind)}</b></div>
          </div>
        </details>

        ${unlockRows ? `<section class="week-summary-section"><div class="week-section-heading"><span>NEW THIS WEEK</span><i aria-hidden="true"></i></div><div class="week-unlocks">${unlockRows}</div></section>` : ""}

        <section class="week-next pixel-border" aria-label="Next week">
          <div class="week-next-quota">${icon("goal", "spr-lg")}<div><span>NEXT QUOTA</span><b>${fmt$(G.weeklyGoal)}</b></div></div>
          <div><span>NEXT OBJECTIVE</span><b>${escapeHtml(G.lastWeeklySummary.nextObjective)}</b><small class="market-change ${completedMarketChange.direction}">${completedMarketChange.text} ${completedMarketChange.label}</small></div>
        </section>

        <div class="week-quote">"${red > 0 ? "Not bad, kid. Keep the red ones. They remember." : shortfall > 0 ? "Debt is just motivation with teeth." : "Copper was warm this week. Keep moving."}"</div>
        <div class="week-summary-actions">
          <button id="week-continue" class="week-continue">${recoveryPlanAvailable ? "CHOOSE RECOVERY PLAN" : crewUnlockedNow ? "HEAR RAYMOND OUT" : canBankVictory ? "ENTER OVERDRIVE" : `START WEEK ${G.week}`}</button>
          ${canBankVictory ? `<button id="week-bank-victory" class="week-continue week-bank-victory">BANK THE WIN · +${icon("redpenny2")} ${bankVictoryRed}</button>` : ""}
        </div>
      </div>`;
  overlayRoot.appendChild(wrap);
  paintIcons(wrap);
  animateWeeklySummary(wrap.querySelector(".week-summary"));
  wrap.querySelector("#week-continue").addEventListener("click", () => {
    wrap.remove();
    play("pop");
    const startNewWeek = () => {
      duplicateWeeklyBoxPacks();
      if (crewUnlockedNow) {
        // Legacy flow marker: showCopperDraft(() => showCrewUnlockCutscene
        showCopperDraft(() =>
          showModifierDraft(() =>
            showDailyLead(() =>
              showCrewUnlockCutscene(() => {
                gsm.setState("crew");
                refreshAll();
              }),
            ),
          ),
        );
        return;
      }
      // Land on the counter, exactly like endDay() does. END WEEK can be pressed
      // from the Ledger while gsm is still on the open screen, and endWeek() has
      // already cleared G.openRoll — staying put would drop the player on the open
      // screen's "NO ROLL CRACKED" empty state instead of the new week's table.
      showCopperDraft(() => {
        showModifierDraft(() =>
          showDailyLead(() => {
            if (gsm.is("counter")) refreshAll();
            else gsm.setState("counter");
          }),
        );
      });
    };
    if (G.recoveryPlanPending) showRecoveryPlan(startNewWeek);
    else startNewWeek();
  });
  const bankVictory = wrap.querySelector("#week-bank-victory");
  if (bankVictory)
    bankVictory.addEventListener("click", () => {
      requestResetRun(() => wrap.remove());
    });
  // Same reasoning as the day rollover: a new week is a checkpoint.
  saveNow();
  renderTopbar();
}
