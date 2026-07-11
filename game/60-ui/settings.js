  // ---- SETTINGS screen ----
  const SETTINGS_TABS = [
    ["game", "GAME"],
    ["sound", "SOUND"],
    ["visuals", "VISUALS"],
    ["access", "ACCESSIBILITY"],
  ];
  let settingsTab = "game";
  screensCtl.registerScreen("settings", {
    validStates: ["settings"],
    create() {
      const s = makeScreen(screensRoot);
      s.el.innerHTML = `<div class="table-bg" style="padding:1rem;min-height:70vh;"><div id="settings-body" style="max-width:61.25rem;margin:0 auto;"></div></div>`;
      return s;
    },
    show() { renderSettings(); },
  });

  const VISUAL_FILTERS = [
    ["film", "Film grain + pixel dither", "Default arcade texture with light grain and copper tint."],
    ["crt", "CRT scanlines", "Classic scanlines with heavier edge darkening."],
    ["pixel", "Pixel grid", "Visible pixel-grid overlay for a chunkier screen."],
    ["dither", "Dither only", "Patterned dither without scanline bands."],
    ["loupe", "Jeweler's Loupe", "Sharp detail, subtle edge darkening, metallic highlights, shallow depth of field."],
    ["museum", "Museum Display", "Neutral lighting with soft bloom on reflective surfaces."],
    ["auction", "Auction House", "Rich contrast, warm copper color grading, crisp details."],
    ["macro", "Macro Photography", "Tiny depth of field, specular highlights, high realism."],
    ["collector", "Coin Collector", "Slight paper texture, warm tones, very high sharpness, minimal post-processing."],
    ["off", "Off", "No overlay filter."],
  ];

  function settingsToggleRow(id, checked, label, hint) {
    return `<label style="display:flex;gap:0.5rem;align-items:flex-start;font-family:'VT323';font-size:1.1875rem;cursor:pointer;margin-top:0.375rem;line-height:1.15;">
        <input id="${id}" type="checkbox" ${checked ? "checked" : ""} style="margin-top:0.15rem;flex-shrink:0;">
        <span>${label}${hint ? `<br><small style="color:#5a2a0f;">${hint}</small>` : ""}</span>
      </label>`;
  }

  function renderSettings() {
    const scr = screensCtl.screens.settings; if (!scr || !scr.container) return;
    const body = scr.container.el.querySelector("#settings-body");
    const visualFilter = G.settings.visualFilter || "film";
    const currentFilter = VISUAL_FILTERS.find(([value]) => value === visualFilter) || VISUAL_FILTERS[0];

    const gamePanel = `
      <div style="font-family:'VT323';font-size:1.125rem;line-height:1.3;">
        Red Pennies: <b style="color:#cc3322;">${icon("redpenny2")} ${G.redPennies}</b> (${redPennyValueMult().toFixed(2)}x penny value, kept through resets)<br>
        Reset bonus: <b style="color:#cc3322;">${icon("redpenny2")} ${redPenniesOnReset()}</b>${G.debt > 0 ? ` — clear ${fmt$(G.debt)} debt first` : ""}
      </div>
      <div style="margin-top:0.5rem;display:flex;gap:0.5rem;flex-wrap:wrap;">
        <button id="set-reset" ${G.debt > 0 ? "disabled" : ""} style="background:#ff4444;color:white;">RESET RUN ${icon("redpenny2")} (+${redPenniesOnReset()})</button>
        <button id="set-tutorial">PLAY TUTORIAL ${icon("book")}</button>
      </div>

      <div style="font-family:'Press Start 2P';font-size:0.625rem;margin:1rem 0 0.375rem;">RED PERKS</div>
      <div style="display:grid;gap:0.5rem;">
        ${Object.entries(PRESTIGE_PERKS).map(([key, perk]) => {
          const lvl = prestigeLevel(key);
          const maxed = lvl >= perk.max;
          const cost = perk.cost(lvl);
          return `<div class="pixel-border" style="background:#fff;padding:0.5rem;">
            <div style="display:flex;justify-content:space-between;gap:0.5rem;align-items:center;flex-wrap:wrap;">
              <div style="flex:1;min-width:12rem;">
                <div style="font-family:'Press Start 2P';font-size:0.5625rem;">${perk.name} [${lvl}/${perk.max}]</div>
                <div style="font-family:'VT323';font-size:1rem;margin-top:0.25rem;">${perk.desc}</div>
              </div>
              <button data-prestige="${key}" ${maxed || G.redPennies < cost ? "disabled" : ""} style="background:#7a1010;color:white;">${maxed ? "MAX" : `${icon("redpenny2")} ${cost}`}</button>
            </div>
          </div>`;
        }).join("")}
      </div>`;

    const soundPanel = `
      <div style="font-family:'Press Start 2P';font-size:0.625rem;margin:0 0 0.375rem;">VOLUME</div>
      <div style="display:flex;align-items:center;gap:0.625rem;">
        <input id="set-volume" type="range" min="0" max="100" value="${Math.round((G.settings.volume ?? 1) * 100)}" style="flex:1;">
        <span id="set-volume-num" style="font-family:'Press Start 2P';font-size:0.625rem;min-width:2.75rem;text-align:right;">${Math.round((G.settings.volume ?? 1) * 100)}%</span>
      </div>
      ${settingsToggleRow("set-mute", G.settings.muteSfx, "Mute all sound effects", "Silences every click, crack and cash chime.")}

      <div style="font-family:'Press Start 2P';font-size:0.625rem;margin:1rem 0 0.375rem;">SOUND TEST</div>
      <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
        <button data-sound-test="pop">CLICK</button>
        <button data-sound-test="cash">CASH</button>
        <button data-sound-test="win">WIN</button>
      </div>`;

    const visualsPanel = `
      <div style="font-family:'Press Start 2P';font-size:0.625rem;margin:0 0 0.375rem;">UI SCALE</div>
      <div style="display:flex;align-items:center;gap:0.75rem;">
        <input id="set-scale" type="range" min="100" max="250" step="25" value="${Math.round((G.settings.uiScale ?? 2) * 100)}" style="flex:1;">
        <span id="set-scale-num" style="font-family:'Press Start 2P';font-size:0.625rem;min-width:2.75rem;text-align:right;">${Math.round((G.settings.uiScale ?? 2) * 100)}%</span>
      </div>

      <div style="font-family:'Press Start 2P';font-size:0.625rem;margin:1rem 0 0.375rem;">VISUAL FILTER</div>
      <select id="set-filter" style="width:100%;font-family:'VT323';font-size:1.25rem;padding:0.375rem;background:#fff;color:#1a0f08;border:0.1875rem solid #000;">
        ${VISUAL_FILTERS.map(([value, label]) => `<option value="${value}" ${visualFilter === value ? "selected" : ""}>${label}</option>`).join("")}
      </select>
      <div id="set-filter-desc" style="font-family:'VT323';font-size:1.05rem;line-height:1.2;margin-top:0.375rem;color:#5a2a0f;">${escapeHtml(currentFilter[2])}</div>`;

    const accessPanel = `
      ${settingsToggleRow("set-flash", G.settings.reduceFlash, "Reduce flashing & screen shake")}
      ${settingsToggleRow("set-motion", G.settings.reduceMotion, "Reduce motion", "Calm background, no holo shimmer.")}
      ${settingsToggleRow("set-particles", G.settings.reduceParticles, "Reduce particles", "Skips coin bursts and confetti effects.")}
      ${settingsToggleRow("set-contrast", G.settings.highContrast, "High contrast", "Darker text and heavier borders for readability.")}
      ${settingsToggleRow("set-largetext", G.settings.largeText, "Larger text", "Bumps up interface text size across the game.")}
      ${settingsToggleRow("set-analytics-optout", G.settings.analyticsOptOut, "Opt out of anonymous analytics", "No cookies or personal data are ever collected; this turns off the anonymous play-count pings entirely.")}`;

    const panelByTab = { game: gamePanel, sound: soundPanel, visuals: visualsPanel, access: accessPanel };
    const activeLabel = (SETTINGS_TABS.find(([key]) => key === settingsTab) || SETTINGS_TABS[0])[1];
    const tabNav = SETTINGS_TABS.map(([key, label]) => `
      <button data-settings-tab="${key}" class="${settingsTab === key ? "active" : ""}" style="width:100%;text-align:left;background:${settingsTab === key ? "var(--accent)" : "#1a0f08"};color:#f4e4bc;">${label}</button>
    `).join("");

    body.innerHTML = `
      <div style="display:grid;grid-template-columns:minmax(8.75rem,12rem) minmax(0,1fr);gap:0.875rem;align-items:start;">
        <div class="paper-bg pixel-border" style="padding:0.75rem;">
          <div style="text-align:center;font-size:2.25rem;">${icon("book")}</div>
          <div style="font-family:'Press Start 2P';font-size:0.625rem;text-align:center;color:#1a0f08;margin:0.375rem 0 0.625rem;">OPTIONS</div>
          <div style="display:grid;gap:0.375rem;">${tabNav}</div>
        </div>
        <div class="paper-bg pixel-border" style="padding:0.875rem;min-width:0;color:#1a0f08;">
          <div style="font-family:'Press Start 2P';font-size:0.75rem;color:#1a0f08;margin-bottom:0.875rem;">${activeLabel}</div>
          <div>${panelByTab[settingsTab] || panelByTab.game}</div>
        </div>
      </div>`;

    body.querySelectorAll("[data-settings-tab]").forEach((b) => b.addEventListener("click", () => { settingsTab = b.dataset.settingsTab; play("pop"); renderSettings(); }));

    const reset = body.querySelector("#set-reset"); if (reset) reset.addEventListener("click", resetRun);
    const tut = body.querySelector("#set-tutorial"); if (tut) tut.addEventListener("click", showTutorial);
    body.querySelectorAll("[data-prestige]").forEach((b) => b.addEventListener("click", () => buyPrestige(b.dataset.prestige)));
    body.querySelectorAll("[data-sound-test]").forEach((b) => b.addEventListener("click", () => play(b.dataset.soundTest)));

    const vol = body.querySelector("#set-volume");
    if (vol) {
      vol.addEventListener("input", () => {
        G.settings.volume = vol.value / 100;
        body.querySelector("#set-volume-num").textContent = `${vol.value}%`;
        scheduleSave();
      });
      vol.addEventListener("change", () => play("pop"));
    }
    const mute = body.querySelector("#set-mute");
    if (mute) mute.addEventListener("change", (e) => { G.settings.muteSfx = e.target.checked; scheduleSave(); if (!e.target.checked) play("pop"); });

    const sc = body.querySelector("#set-scale");
    if (sc) sc.addEventListener("input", () => {
      G.settings.uiScale = Number(sc.value) / 100;
      body.querySelector("#set-scale-num").textContent = `${sc.value}%`;
      applySettings(); scheduleSave();
    });
    const filter = body.querySelector("#set-filter");
    if (filter) filter.addEventListener("change", (e) => {
      G.settings.visualFilter = e.target.value;
      const nextFilter = VISUAL_FILTERS.find(([value]) => value === e.target.value) || VISUAL_FILTERS[0];
      body.querySelector("#set-filter-desc").textContent = nextFilter[2];
      applySettings(); scheduleSave(); play("pop");
    });

    const flash = body.querySelector("#set-flash");
    if (flash) flash.addEventListener("change", (e) => { G.settings.reduceFlash = e.target.checked; scheduleSave(); });
    const motion = body.querySelector("#set-motion");
    if (motion) motion.addEventListener("change", (e) => { G.settings.reduceMotion = e.target.checked; applySettings(); scheduleSave(); });
    const particles = body.querySelector("#set-particles");
    if (particles) particles.addEventListener("change", (e) => { G.settings.reduceParticles = e.target.checked; scheduleSave(); });
    const contrast = body.querySelector("#set-contrast");
    if (contrast) contrast.addEventListener("change", (e) => { G.settings.highContrast = e.target.checked; applySettings(); scheduleSave(); });
    const largetext = body.querySelector("#set-largetext");
    if (largetext) largetext.addEventListener("change", (e) => { G.settings.largeText = e.target.checked; applySettings(); scheduleSave(); });
    const analyticsOptOut = body.querySelector("#set-analytics-optout");
    if (analyticsOptOut) analyticsOptOut.addEventListener("change", (e) => { G.settings.analyticsOptOut = e.target.checked; scheduleSave(); });
  }

