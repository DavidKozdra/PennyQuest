  // ---- MAIN MENU screen ----
  screensCtl.registerScreen("menu", {
    validStates: ["menu"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `
        <section class="main-menu" id="main-menu-root">
          <div class="penny-rain" id="menu-penny-rain" aria-hidden="true"></div>
          <button id="menu-translation" class="main-menu-translate" type="button" aria-label=""></button>
          <div class="main-menu-stack">
            <div class="main-menu-card pixel-border">
              <div class="main-menu-kicker" id="menu-kicker"></div>
              <h1 class="main-menu-title brand-wave" id="menu-title"></h1>
              <nav class="main-menu-actions" id="main-menu-actions">
                <button id="menu-continue" type="button"></button>
                <button id="menu-duel" type="button"></button>
                <button id="menu-restart" type="button"></button>
                <button id="menu-credits" type="button"></button>
                <button id="menu-settings" type="button"></button>
              </nav>
            </div>
            <div id="menu-save-note" class="main-menu-note"></div>
          </div>
          <div class="main-menu-marquee" aria-hidden="true">
            <div class="main-menu-marquee-track" id="menu-marquee-track"></div>
          </div>
        </section>`;
      s.el.querySelector("#menu-continue").addEventListener("click", continueFromMenu);
      s.el.querySelector("#menu-duel").addEventListener("click", () => {
        play("pop");
        transitionWithCurtains(() => gsm.setState("duel"));
      });
      s.el.querySelector("#menu-restart").addEventListener("click", restartFromMenu);
      s.el.querySelector("#menu-credits").addEventListener("click", showCreditsModal);
      s.el.querySelector("#menu-translation").addEventListener("click", showTranslationModal);
      s.el.querySelector("#menu-settings").addEventListener("click", () => {
        play("pop");
        transitionWithCurtains(() => gsm.setState("settings"));
      });
      return s;
    },
    show() { menuWantsTileBg = Math.random() >= 0.2; renderMenu(); },
  });

  // Rolled once per menu visit (not per render) so toggling settings mid-visit
  // doesn't shuffle the backdrop out from under the player.
  let menuWantsTileBg = true;

  // The scrolling icon-tile pattern is the default backdrop; menuWantsTileBg
  // is false on roughly one in five visits, showing the falling-penny rain
  // instead. Reduce-motion always forces the tile off the GIF and onto the
  // (freezable) rain markup — a GIF's own animation can't be paused via CSS,
  // unlike the DOM/CSS-driven penny rain, so under reduce-motion we always
  // render the rain container (CSS then dims/freezes it, same as elsewhere).
  function renderMenuBackground() {
    const scr = screensCtl.screens.menu; if (!scr || !scr.container) return;
    const el = scr.container.el;
    const section = el.querySelector(".main-menu");
    const rainEl = el.querySelector("#menu-penny-rain");
    if (!section || !rainEl) return;
    const useTile = menuWantsTileBg && !G.settings.reduceMotion;
    section.classList.toggle("main-menu-tiled", useTile);
    if (useTile) {
      rainEl.innerHTML = "";
      return;
    }
    rainEl.innerHTML = Array.from({ length: 64 }, (_, i) => {
      const left = (i * 37) % 100;
      const delay = -((i * 0.29) % 7.5).toFixed(2);
      const duration = (5.5 + (i % 9) * 0.42).toFixed(2);
      const size = (0.72 + (i % 5) * 0.13).toFixed(2);
      const drift = ((i % 11) - 5) * 0.45;
      // Roughly one in seven drops is a red penny — a rare-pull nod, same
      // sprite sheet, just a different atlas offset (see .penny-rain-coin).
      const isRed = i % 7 === 3;
      const spriteX = isRed ? "-17.4rem" : "-15.95rem";
      return `<i class="penny-rain-coin spr ${isRed ? "spr-redpenny2" : "spr-penny"}" style="--x:${left}%;--d:${delay}s;--t:${duration}s;--s:${size};--r:${(i * 41) % 360}deg;--dx:${drift}rem;--sprite-x:${spriteX};"></i>`;
    }).join("");
  }

  // Per-letter spans drive the title's staggered wave animation.
  function menuTitleLetters(title) {
    let index = 0;
    return title.split(" ").map((word) => {
      const letters = [...word].map((ch) => {
        const delay = (index * 0.075).toFixed(3);
        index += 1;
        return `<span style="--i:${index};animation-delay:${delay}s;">${escapeHtml(ch)}</span>`;
      }).join("");
      return `<span class="main-menu-title-word">${letters}</span>`;
    }).join("");
  }

  function renderMenu() {
    const scr = screensCtl.screens.menu; if (!scr || !scr.container) return;
    const el = scr.container.el;
    renderMenuBackground();
    el.querySelector("#main-menu-root").setAttribute("aria-label", t("menu.aria"));
    el.querySelector("#main-menu-actions").setAttribute("aria-label", t("menu.actionsAria"));
    el.querySelector("#menu-title").setAttribute("aria-label", t("menu.title"));
    el.querySelector("#menu-title").innerHTML = menuTitleLetters(t("menu.title"));
    el.querySelector("#menu-kicker").textContent = t("menu.kicker");
    const marqueeTrack = el.querySelector("#menu-marquee-track");
    if (marqueeTrack) {
      const messages = [
        ...t("menu.subtitle").split("//").map((message) => message.trim()).filter(Boolean),
        t("menu.marquee.attack"),
        t("menu.marquee.sue"),
        t("menu.marquee.copper"),
        t("menu.marquee.watching"),
        t("menu.marquee.ir"),
        t("menu.marquee.parody"),
      ];
      const sequence = `<div class="main-menu-marquee-sequence">${messages.map((message, index) => `<span style="--word-delay:${index * 140}ms">${escapeHtml(message)}</span>`).join("")}</div>`;
      marqueeTrack.innerHTML = `${sequence}${sequence}`;
    }
    el.querySelector("#menu-continue").textContent = hasSave ? t("menu.continue") : t("menu.start");
    el.querySelector("#menu-duel").textContent = t("menu.duel");
    el.querySelector("#menu-restart").textContent = t("menu.restart");
    el.querySelector("#menu-credits").textContent = t("menu.credits");
    renderTranslationButton(el.querySelector("#menu-translation"));
    el.querySelector("#menu-settings").textContent = t("menu.settings");
    const note = scr.container.el.querySelector("#menu-save-note");
    if (note) {
      note.textContent = hasSave
        ? t("menu.saveFound", { week: G.week, day: G.day })
        : t("menu.noSave");
    }
  }

  // Pull two copper curtain panels across the menu, change scenes behind them,
  // then part the panels to reveal the destination. Transition events drive
  // the handoff; timers are only fallbacks for background tabs that throttle
  // CSS events. Reduced Motion keeps the same routing with no curtain.
  function transitionWithCurtains(enterScene) {
    if (typeof enterScene !== "function") return;
    if (G.settings.reduceMotion) {
      enterScene();
      return;
    }
    if (overlayRoot.querySelector(".menu-scene-transition")) return;
    const curtain = document.createElement("div");
    curtain.className = "menu-scene-transition";
    curtain.setAttribute("aria-hidden", "true");
    curtain.innerHTML = `
      <i class="menu-scene-curtain menu-scene-curtain-left"></i>
      <i class="menu-scene-curtain menu-scene-curtain-right"></i>`;
    overlayRoot.appendChild(curtain);
    const leadPanel = curtain.querySelector(".menu-scene-curtain-left");

    let coverTimer = null;
    let revealTimer = null;
    let isRevealing = false;
    const cleanup = () => {
      if (coverTimer) clearTimeout(coverTimer);
      if (revealTimer) clearTimeout(revealTimer);
      curtain.remove();
    };
    const reveal = () => {
      if (isRevealing) return;
      isRevealing = true;
      if (coverTimer) clearTimeout(coverTimer);
      enterScene();
      curtain.classList.remove("is-covering");
      curtain.classList.add("is-revealing");
      revealTimer = setTimeout(cleanup, 800);
    };
    leadPanel.addEventListener("transitionend", (event) => {
      if (event.propertyName && event.propertyName !== "transform") return;
      if (!isRevealing) reveal(); else cleanup();
    });
    // Force the transparent first frame to be committed before beginning the
    // cover, otherwise the browser can coalesce both styles into a hard cut.
    void curtain.offsetWidth;
    curtain.classList.add("is-covering");
    coverTimer = setTimeout(reveal, 400);
  }

  function continueFromMenu() {
    play("pop");
    transitionWithCurtains(() => {
      if (G.lost) { gsm.setState("lost"); return; }
      if (hasSave) {
        // A page reload can interrupt the crack animation or a reveal. The
        // consumed pack and its roll are already saved, so return to the live
        // opening screen instead of sending the player to a counter with no
        // owned pack left to press.
        if (G.openRoll && G.openRoll.phase !== "done") { gsm.setState("open"); return; }
        gsm.setState("counter");
        return;
      }
      gsm.setState("intro");
      startIntro();
    });
  }

  function restartFromMenu() {
    play("pop");
    if (!confirm(t("menu.restartConfirm"))) return;
    transitionWithCurtains(startOverAfterLoss);
  }

  function showCreditsModal() {
    play("pop");
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap credits-modal";
    wrap.innerHTML = `
      <div class="paper-bg pixel-border menu-modal-card credits-modal-card" role="dialog" aria-modal="true" aria-labelledby="credits-title">
        <div class="menu-modal-head">
          <div>
            <div class="menu-modal-kicker">${escapeHtml(t("menu.credits"))}</div>
            <h2 id="credits-title">${escapeHtml(t("menu.creditsTitle"))}</h2>
          </div>
          <button id="credits-close" type="button" aria-label="${escapeHtml(t("menu.closeCredits"))}">×</button>
        </div>
        <div class="menu-modal-body credits-modal-body">
          <p class="credits-lede">${escapeHtml(t("menu.creditsLede"))}</p>
          <p class="credits-quote">“${escapeHtml(t("menu.creditsQuote"))}”</p>
          <p class="credits-statement">${escapeHtml(t("menu.creditsStatement1"))}</p>
          <p class="credits-statement">${escapeHtml(t("menu.creditsStatement2"))}</p>
          <p class="credits-byline">${escapeHtml(t("menu.creditsByline"))} <span id="redacted-text" class="redacted" role="img" aria-label="${escapeHtml(t("menu.creditsRedactedAria"))}" title="${escapeHtml(t("menu.creditsRedactedAria"))}">${escapeHtml(t("menu.creditsRedacted"))}</span></p>
          <p class="credits-coda">${escapeHtml(t("menu.creditsCoda"))}</p>
        </div>
      </div>`;
    overlayRoot.appendChild(wrap);
    wrap.addEventListener("click", (e) => { if (e.target === wrap) wrap.remove(); });
    wrap.querySelector("#credits-close").addEventListener("click", () => wrap.remove());
  }

  function showTranslationModal() {
    play("pop");
    const activeLang = currentLocale();
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap";
    wrap.innerHTML = `
      <div class="paper-bg pixel-border menu-modal-card">
        <div class="menu-modal-head">
          <div>
            <div class="menu-modal-kicker">${escapeHtml(t("menu.translation"))}</div>
            <h2>${escapeHtml(t("menu.selectLanguage"))}</h2>
          </div>
          <button id="translation-close" type="button" aria-label="${escapeHtml(t("menu.closeTranslation"))}">×</button>
        </div>
        <div class="language-grid">
          ${Object.entries(LOCALES).map(([code, data]) => `
            <button data-lang="${code}" type="button" class="${code === activeLang ? "active" : ""}" aria-pressed="${code === activeLang ? "true" : "false"}">
              <span>${escapeHtml(data.name)}</span>
              <small>${code === activeLang ? escapeHtml(t("menu.active")) : code.toUpperCase()}</small>
            </button>
          `).join("")}
        </div>
        <p class="menu-modal-foot">${escapeHtml(t("menu.languageFoot"))}</p>
      </div>`;
    overlayRoot.appendChild(wrap);
    wrap.addEventListener("click", (e) => { if (e.target === wrap) wrap.remove(); });
    wrap.querySelector("#translation-close").addEventListener("click", () => wrap.remove());
    wrap.querySelectorAll("[data-lang]").forEach((b) => b.addEventListener("click", () => {
      setLanguage(b.dataset.lang);
      toast(t("menu.languageSelected", { language: LOCALES[currentLocale()].name }));
      wrap.remove();
    }));
  }

  function renderTranslationButton(button) {
    if (!button) return;
    button.innerHTML = `<span aria-hidden="true">🌐</span><small>${escapeHtml(currentLocale().split("-")[0].toUpperCase())}</small>`;
    button.setAttribute("aria-label", t("menu.translation"));
    button.title = t("menu.translation");
  }

  // ---- TREE unlock screen ----
  // Second element is the i18n key; ids drive routing.
  const TREE_CATEGORIES = [
    ["draft", "tree.cat.draft"],
    ["bucket", "tree.cat.bucket"],
    ["supplies", "tree.cat.supplies"],
    ["mastery", "tree.cat.mastery"],
    ["red", "tree.cat.red"],
    ["dollars", "tree.cat.dollars"],
    ["market", "tree.cat.market"],
    ["industry", "tree.cat.industry"],
    ["clauses", "tree.cat.clauses"],
  ];
  let treeCategory = "draft";

  screensCtl.registerScreen("run", {
    validStates: ["run"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `
        <div class="tree-screen">
         
          <div class="tree-workspace">
            <aside class="tree-sidebar pixel-border"><div class="tree-sidebar-title" id="tree-sidebar-title"></div><nav id="tree-category-tabs"></nav></aside>
            <section id="tree-category-panel" class="tree-category-panel pixel-border"></section>
          </div>
        </div>`;
      s.el.addEventListener("click", (event) => {
        const categoryButton = event.target.closest("[data-tree-category]");
        if (categoryButton) { treeCategory = categoryButton.dataset.treeCategory; play("pop"); renderTree(); return; }
        if (event.target.closest("[data-go-supply-coffee]")) { treeCategory = "market"; play("pop"); renderTree(); return; }
        if (event.target.closest("#btn-run-draft")) showCopperDraft();
        const supplyButton = event.target.closest("[data-supply-upgrade]");
        if (supplyButton) buySupplyUpgrade(supplyButton.dataset.supplyUpgrade);
        const masteryButton = event.target.closest("[data-mastery-upgrade]");
        if (masteryButton) buyPackMasteryUpgrade(masteryButton.dataset.masteryUpgrade);
        const industryButton = event.target.closest("[data-industry-upgrade]");
        if (industryButton) buyIndustryUpgrade(industryButton.dataset.industryUpgrade);
        const dollarButton = event.target.closest("[data-dollar-upgrade]");
        if (dollarButton) buyDollarTreeUpgrade(dollarButton.dataset.dollarUpgrade);
        const bucketButton = event.target.closest("[data-bucket-upgrade]");
        if (bucketButton) buyCopperBucketUpgrade(bucketButton.dataset.bucketUpgrade);
      });
      return s;
    },
    show() { renderTree(); },
  });
