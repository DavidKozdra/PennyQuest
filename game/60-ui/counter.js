  // ---- COUNTER screen ----
  let counterIdleSprite = null;
  screensCtl.registerScreen("counter", {
    validStates: ["counter"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `
        <div class="table-bg counter-screen">
          <div class="grid-paper pixel-border counter-sheet">
            <header class="counter-head">
              <div id="counter-title" class="counter-title"></div>
              <div id="counter-stats-line" class="counter-stats"></div>
              <div class="counter-head-badges">
                <div id="counter-hunt" class="counter-hunt"></div>
                <button id="btn-buyer-board" class="counter-buyer"></button>
                <button id="btn-opening-bell" class="counter-bell" aria-label=""></button>
              </div>
            </header>
            <div class="counter-stage">
              <canvas id="counter-sprite" width="256" height="176" role="img" aria-label="Raymond waiting at the penny counter" class="counter-sprite"></canvas>
              <div class="pack-picker">
                <button id="pack-prev" class="pack-nav" aria-label="Previous penny roll pack">◀</button>
                <div id="pack-card" class="pixel-border pack-card">
                  <span id="pack-owned" class="pack-owned" aria-label="Packs owned">0</span>
                  <div id="pack-mastery" class="pack-mastery" aria-label="Pack mastery progress"></div>
                  <div id="pack-name" class="pack-card-name"></div>
                  <div id="pack-count" class="pack-card-count"></div>
                  <div id="pack-lock" class="pack-card-lock"></div>
                  <div id="pack-desc" class="pack-card-desc"></div>
                </div>
                <button id="pack-next" class="pack-nav" aria-label="Next penny roll pack">▶</button>
              </div>
              <div class="counter-actions">
                <button id="btn-buy-pack"></button>
                <button id="btn-crack" class="counter-act-crack"></button>
                <button id="btn-copper-god" class="counter-act-god"></button>
                <button id="btn-end-day" class="counter-act-end"></button>
              </div>
            </div>
          </div>
        </div>`;
      s.el.querySelector("#pack-prev").addEventListener("click", () => cyclePack(-1));
      s.el.querySelector("#pack-next").addEventListener("click", () => cyclePack(1));
      s.el.querySelector("#btn-buy-pack").addEventListener("click", () => buyPack(selPack));
      s.el.querySelector("#btn-crack").addEventListener("click", () => crackRoll(selPack));
      s.el.querySelector("#btn-copper-god").addEventListener("click", () => copperGodOpen(selPack));
      s.el.querySelector("#btn-end-day").addEventListener("click", endDay);
      s.el.querySelector("#btn-buyer-board").addEventListener("click", openCollectionContracts);
      s.el.querySelector("#btn-opening-bell").addEventListener("click", showOpeningBellPanel);
      return s;
    },
    show() {
      renderCounter();
      if (!G.settings.tutorialSeen) showTutorial();
    },
    hide() { if (counterIdleSprite) { counterIdleSprite.stop(); counterIdleSprite = null; } },
  });

  const TUTORIAL_STEPS = [
    [`${icon("bear")} RAYMOND'S COPPER PLAY`, "The government stopped printing pennies, so Raymond is obsessed with copper cents like his nose candy habit. Banks still hand them out at face value. Old copper can sell for more than one cent."],
    [`${icon("pack")} BANK ROLLS`, `Buy penny rolls for <b>$0.50</b> and crack them open. Cracking a Copper Gold roll costs <b>${COPPER_GOLD_ENERGY}${icon("energy")}</b>. Other roll types show their own energy cost. When you're out of energy, END DAY and start fresh.`],
    [`${icon("penny")} READING PENNIES`, "Every penny has a Year, Grade, one or more Marks, an Authenticator and market Demand. Read them one by one, or hit <b>COLLECT ALL</b> to skip ahead."],
    [`${icon("cash")} COPPER SPREAD`, "You pay the bank one cent per penny. Raymond sells the copper, key dates, marks, and hype for more. Bad rolls can flop; hot copper turns trash into margin."],
    [`${icon("house")} RAYMOND'S QOUTA`, `Raymond sets a weekly copper haul qouta, then takes his cut at week's end. Miss it and the shortfall becomes debt you can repay with cash or Red Pennies ${icon("redpenny2")}.`],
    [`${icon("redpenny2")} RED PENNIES`, "Rare finds worth $1 each. They boost all penny values, survive resets, and buy special stuff in the shop. Raymond says he can't take these. Mostly."],
  ];

  let activeTutorialWrap = null;
  function dismissTutorialForProgression() {
    if (!activeTutorialWrap) return false;
    activeTutorialWrap.remove();
    activeTutorialWrap = null;
    // Reaching a weekly progression beat is enough context that the opening
    // tutorial no longer needs to reclaim the counter on the next transition.
    G.settings.tutorialSeen = true;
    scheduleSave();
    return true;
  }

  function showTiredModal(packKey) {
    if (document.querySelector(".modal-wrap")) return;
    play("thud");
    const pk = PACKS[packKey] || PACKS.standard;
    const canHalf = G.cash >= drinkCost(HALF_DRINK) && canUseCup();
    const canFull = fullDrinkAvailable() && G.cash >= drinkCost(FULL_DRINK) && canUseCup();
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap";
    wrap.innerHTML = `
      <div class="paper-bg pixel-border" style="padding:1.125rem;max-width:24rem;width:100%;text-align:center;">
        <div>${icon("sleep", "spr-lg")}</div>
        <div style="font-family:'Press Start 2P';font-size:0.75rem;margin-bottom:0.625rem;color:#1a0f08;">TOO TIRED</div>
        <div style="font-family:'VT323';font-size:1.25rem;line-height:1.3;color:#3a2510;">
          <b>${pk.name}</b> needs <b>${packEnergyCost(packKey)}${icon("energy")}</b> — you have <b>${G.energy}${icon("energy")}</b>.<br>Sleep it off, or chug something.
        </div>
        <div style="margin-top:0.875rem;display:grid;gap:0.5rem;">
          <button id="tired-sleep" style="background:#1a0f08;color:#f4e4bc;">END DAY ${icon("moon")}</button>
          ${canHalf ? `<button id="tired-half" style="background:var(--mint);color:#1a0f08;">HALF DRINK — ${fmt$(drinkCost(HALF_DRINK))} · ${G.energy}${icon("energy")} → ${Math.min(currentEnergyMax(), G.energy + drinkEnergy(HALF_DRINK))}${icon("energy")}</button>` : ``}
          ${canFull ? `<button id="tired-full" style="background:#00c97d;color:#1a0f08;">FULL DRINK — ${fmt$(drinkCost(FULL_DRINK))} · ${G.energy}${icon("energy")} → ${Math.min(currentEnergyMax(), G.energy + drinkEnergy(FULL_DRINK))}${icon("energy")}</button>` : ``}
          <button id="tired-cancel">KEEP BROWSING</button>
        </div>
      </div>`;
    overlayRoot.appendChild(wrap);
    wrap.querySelector("#tired-sleep").addEventListener("click", () => { wrap.remove(); endDay(); });
    const drink = (full) => {
      wrap.remove();
      if (!buyDrink(full)) return;
      if (G.energy >= packEnergyCost(packKey)) crackRoll(packKey); // auto-retry the crack they wanted
      else showTiredModal(packKey);
    };
    const dh = wrap.querySelector("#tired-half");
    if (dh) dh.addEventListener("click", () => drink(false));
    const df = wrap.querySelector("#tired-full");
    if (df) df.addEventListener("click", () => drink(true));
    wrap.querySelector("#tired-cancel").addEventListener("click", () => { wrap.remove(); play("pop"); });
  }

  function showTutorial() {
    if (activeTutorialWrap || document.querySelector(".modal-wrap")) return;
    let step = 0;
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap";
    activeTutorialWrap = wrap;
    const render = () => {
      const [title, body] = TUTORIAL_STEPS[step];
      const last = step === TUTORIAL_STEPS.length - 1;
      wrap.innerHTML = `
        <div class="paper-bg pixel-border" style="padding:1.125rem;max-width:26rem;width:100%;text-align:center;">
          <div style="font-family:'Press Start 2P';font-size:0.75rem;margin-bottom:0.75rem;color:#1a0f08;">${title}</div>
          <div style="font-family:'VT323';font-size:1.25rem;line-height:1.35;color:#3a2510;text-align:left;">${body.replace("${CRACK_ENERGY}", String(CRACK_ENERGY))}</div>
          <div style="font-family:'Press Start 2P';font-size:0.5rem;margin-top:0.75rem;opacity:.6;">${step + 1} / ${TUTORIAL_STEPS.length}</div>
          <div style="margin-top:0.875rem;display:flex;gap:0.5rem;justify-content:center;">
            <button id="tut-skip">SKIP</button>
            <button id="tut-next" style="background:var(--accent);color:white;">${last ? `LET'S GO ${icon("hammer")}` : "NEXT ▶"}</button>
          </div>
        </div>`;
      wrap.querySelector("#tut-skip").addEventListener("click", done);
      wrap.querySelector("#tut-next").addEventListener("click", () => {
        play("pop");
        if (last) done(); else { step += 1; render(); }
      });
    };
    const done = () => {
      wrap.remove();
      if (activeTutorialWrap === wrap) activeTutorialWrap = null;
      G.stats = normalizeStats(G.stats);
      G.stats.tutorialCompletionsThisRun += 1;
      G.settings.tutorialSeen = true;
      checkAchievements(true);
      scheduleSave();
    };
    render();
    overlayRoot.appendChild(wrap);
  }

  function showOpeningBellPanel() {
    if (document.querySelector(".daily-lead-wrap")) return;
    const activeLead = dailyLeadDef();
    const leadCopy = activeLead
      ? `${escapeHtml(t("counter.dailyLead"))}: ${escapeHtml(activeLead.name)}${icon("megaphone")}`
      : t("counter.dailyLead");
    const leadDesc = activeLead
      ? escapeHtml(activeLead.desc)
      : "No lead selected yet today.";
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap daily-lead-wrap";
    wrap.innerHTML = `
      <div class="paper-bg pixel-border" style="width:min(36rem,calc(100vw - 2rem));padding:1rem;color:#1a0f08;">
        <div style="display:flex;align-items:center;gap:.65rem;flex-wrap:wrap;">
          ${icon("megaphone", "spr-lg")}
          <div>
            <div style="font-family:'Press Start 2P';font-size:.72rem;">OPENING BELL · W${G.week}D${G.day}</div>
            <div style="font-family:'VT323';font-size:1.2rem;color:#5a2a0f;margin-top:.25rem;">${leadCopy}</div>
          </div>
        </div>
        <p style="margin-top:.9rem;font-family:'VT323';font-size:1.15rem;line-height:1.25;">${leadDesc}</p>
        <div style="margin-top:.8rem;display:flex;justify-content:center;">
          <button id="daily-lead-close" style="background:var(--dark);color:var(--paper);">CLOSE</button>
        </div>
      </div>`;
    overlayRoot.appendChild(wrap);
    paintIcons(wrap);
    const close = wrap.querySelector("#daily-lead-close");
    if (close) close.addEventListener("click", () => wrap.remove());
  }

  function renderCounter() {
    const scr = screensCtl.screens.counter; if (!scr || !scr.container) return;
    const el = scr.container.el;
    const avg = G.totalOpened > 0
      ? Math.round(colCache.valueSum / Math.max(1, Math.floor(G.totalOpened / ROLL_SIZE) || 1))
      : 0;
    el.querySelector("#counter-title").textContent = t("counter.table");
    el.querySelector("#btn-copper-god").textContent = t("counter.copperGod");
    el.querySelector("#btn-end-day").innerHTML = `${escapeHtml(t("counter.endDay"))} ${icon("moon")}`;
    el.querySelector("#counter-stats-line").textContent = t("counter.stats", { opened: G.totalOpened, avg: fmt$(avg) });
    const huntBadge = el.querySelector("#counter-hunt");
    const huntStreak = Math.max(0, Math.floor(Number(G.keyHuntStreak) || 0));
    huntBadge.innerHTML = huntStreak
      ? `${icon("magnifier")} ${escapeHtml(t("counter.huntHeat", { streak: huntStreak, max: KEY_HUNT_STREAK_MAX, bonus: (keyHuntBonus() * 100).toFixed(1) }))}`
      : "";
    huntBadge.classList.toggle("is-hidden", !huntStreak);
    const desk = el.querySelector("#counter-sprite");
    const activeLead = dailyLeadDef();
    const deskLeadText = activeLead ? `${t("counter.dailyLead")} · ${activeLead.name} — ${activeLead.desc}` : "";
    const bell = el.querySelector("#btn-opening-bell");
    const leadText = activeLead ? deskLeadText : t("counter.dailyLead");
  if (bell) {
      const leadIconLabel = `Opening Bell · ${leadText}`;
      bell.innerHTML = icon("megaphone", "spr-lg");
      bell.title = leadIconLabel;
      bell.setAttribute("aria-label", leadIconLabel);
    }
    if (desk) {
      desk.title = deskLeadText;
      desk.setAttribute("aria-label", deskLeadText || "Raymond waiting at the penny counter");
    }
    ensureContracts(false);
  const buyerBoard = el.querySelector("#btn-buyer-board");
  const buyerReady = G.contracts.filter((contract) => contractProgress(contract) >= contract.count).length;
  const buyerNext = G.contracts
    .map((contract) => ({ title: contractTitle(contract), have: contractProgress(contract), count: contract.count }))
    .sort((a, b) => (b.have / Math.max(1, b.count)) - (a.have / Math.max(1, a.count)))[0] || { title: "", have: 0, count: 0 };
  const buyerProgress = escapeHtml(t("counter.buyerNext", { have: Math.min(buyerNext.have, buyerNext.count), count: buyerNext.count }));
  const buyerTradableText = `Tradable: ${buyerReady}`;
  const buyerText = `${t("counter.buyerBoard")} · ${buyerReady
      ? t("counter.buyerReady", { ready: buyerReady, total: G.contracts.length })
      : `${buyerNext.title ? `${buyerNext.title} · ` : ""}${buyerProgress}` } · ${buyerTradableText}`;
  buyerBoard.innerHTML = `${icon("briefcase", "spr-lg")}<span class="counter-buyer-count" aria-hidden="true">${escapeHtml(String(buyerReady))}</span>`;
  buyerBoard.title = buyerText;
  buyerBoard.setAttribute("aria-label", buyerText);
  buyerBoard.classList.toggle("ready", buyerReady > 0);
    const avail = availablePacks();
    if (!avail.includes(selPack)) selPack = avail[0] || "standard";
    // Week 1 has only Copper Gold: arrows that cycle back to the same pack are
    // dead controls, so the carousel only appears once there's somewhere to go.
    const carousel = avail.length > 1;
    el.querySelector("#pack-prev").classList.toggle("is-hidden", !carousel);
    el.querySelector("#pack-next").classList.toggle("is-hidden", !carousel);
    const pk = PACKS[selPack] || PACKS.standard;
    const owned = G.packs[selPack] || 0;
    el.querySelector("#pack-card").style.background = `linear-gradient(135deg, ${pk.colors[0]}, ${pk.colors[1]})`;
    el.querySelector("#pack-name").textContent = packName(selPack);
    const ownedBadge = el.querySelector("#pack-owned");
    ownedBadge.textContent = String(owned);
    ownedBadge.classList.toggle("empty", owned <= 0);
    el.querySelector("#pack-count").innerHTML = `${escapeHtml(t("counter.packCount", { size: pk.size }))}${packEnergyCost(selPack)}${icon("energy")} ${escapeHtml(t("counter.toCrack"))}`;
    const masteryOpened = Math.max(0, Number(G.packMastery && G.packMastery[selPack]) || 0);
    const masteryLevel = earnedPackMasteryLevel(selPack);
    const trainedLevel = packMasteryInvestmentLevel(selPack);
    const nextMastery = PACK_MASTERY_THRESHOLDS[masteryLevel];
    const previousTarget = masteryLevel ? PACK_MASTERY_THRESHOLDS[masteryLevel - 1] : 0;
    const masteryPct = nextMastery ? Math.min(100, ((masteryOpened - previousTarget) / (nextMastery - previousTarget)) * 100) : 100;
    const masteryBar = el.querySelector("#pack-mastery");
    const masteryLabel = `${t("counter.mastery")} ${masteryLevel}/4${trainedLevel ? ` + ${trainedLevel} ${t("counter.trained")}` : ""} · ${nextMastery ? `${masteryOpened}/${nextMastery}` : t("counter.opened")}`;
    masteryBar.setAttribute("aria-label", masteryLabel);
    masteryBar.title = masteryLabel;
    masteryBar.innerHTML = `<i><b style="width:${masteryPct}%"></b></i>`;
    el.querySelector("#pack-card").dataset.mastery = String(masteryLevel);
    const buy = el.querySelector("#btn-buy-pack");
    const cost = packCost(selPack);
    const packMoney = packCurrency(selPack);
    // The Red-tree capstone deliberately changes this pack's currency. Replace
    // its usual “Paid in red” copy at the same compact decision point so the
    // price change is a visible build pivot rather than a surprise.
    el.querySelector("#pack-desc").textContent = selPack === "red" && packMoney === "cash"
      ? t("counter.redCashCapstone", { price: fmt$(cost) })
      : packDesc(selPack);
    const priceLabel = packMoney === "red" ? `${icon("redpenny2")} ${cost}` : fmt$(cost);
    const affordable = packMoney === "red" ? G.redPennies >= cost : G.cash >= cost;
    const packAvailable = selPack !== "red" || redPackAvailable();
    const unlocked = packUnlocked(selPack);
    const sample = packSampleOffered(selPack);
    const lock = el.querySelector("#pack-lock");
    lock.innerHTML = sample
      ? escapeHtml(t("counter.freeSampleShort"))
      : !unlocked ? escapeHtml(t("counter.locked", { reason: packLockLabel(selPack) })) : "";
    lock.classList.toggle("is-hidden", !(sample || !unlocked));
    const buyingLocked = packBuyingLocked();
    const canBuy = unlocked && affordable && packAvailable && !buyingLocked;
    buy.innerHTML = sample
      ? `${icon("pack")} ${escapeHtml(t("counter.claimSample"))}`
      : buyingLocked ? escapeHtml(t("counter.buyingLocked"))
      : !unlocked ? escapeHtml(t("counter.lockedShort"))
      : selPack === "red" && !packAvailable ? escapeHtml(t("counter.buy", { price: redPackCooldownLabel() }))
      : t("counter.buy", { price: priceLabel });
    buy.disabled = !sample && !canBuy;
    buy.title = !sample && buyingLocked ? t("counter.buyingLockedTitle")
      : !sample && !unlocked ? packLockLabel(selPack) : "";
    buy.classList.toggle("ready", sample || canBuy);
    const crack = el.querySelector("#btn-crack");
    const tooTired = owned > 0 && G.energy < packEnergyCost(selPack);
    // When too tired the CRACK button stays clickable (it opens the TOO TIRED
    // modal that offers END DAY / drinks), but say so plainly so it doesn't read
    // as a dead button.
    crack.innerHTML = tooTired
      ? `${icon("sleep")} ${escapeHtml(t("counter.tooTired", { energy: packEnergyCost(selPack) }))}${icon("energy")}`
      : `${escapeHtml(t("counter.crack", { owned }))} ${icon("hammer")}`;
    crack.disabled = owned <= 0;
    crack.title = tooTired ? t("counter.tooTiredTitle") : "";
    crack.classList.toggle("tired", tooTired);
    const god = el.querySelector("#btn-copper-god");
    god.classList.toggle("is-hidden", !(packMasteryUpgradeLevel("copperGod") > 0 && !buyingLocked && packCurrency(selPack) === "cash"));
    god.disabled = G.energy < packEnergyCost(selPack) || G.cash < cost;
    // Nudge the player toward END DAY whenever nothing they own is crackable OR
    // the selected pack is too pricey in energy to crack right now.
    const cheapest = minimumOwnedPackEnergy();
    const endDayBtn = el.querySelector("#btn-end-day");
    const nudgeEndDay = tooTired || G.energy < cheapest;
    endDayBtn.style.animation = nudgeEndDay ? "rollShake 0.8s infinite" : "";
    endDayBtn.innerHTML = nudgeEndDay ? `END DAY ${icon("moon")} (refill ${icon("energy")})` : `END DAY ${icon("moon")}`;

    if (counterIdleSprite && counterIdleSprite.pack !== selPack) { counterIdleSprite.stop(); counterIdleSprite = null; }
    if (!counterIdleSprite) {
      counterIdleSprite = playSprite(el.querySelector("#counter-sprite"), { from: 0, to: 3, fps: selPack === "lucky" ? 8 : 6, loop: true, sheet: getRollSheet(selPack) });
      counterIdleSprite.pack = selPack;
    }
  }
