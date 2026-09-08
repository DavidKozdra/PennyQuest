// ---- SETTINGS screen ----
const SETTINGS_TABS = [
  ["game", "settings.tab.game"],
  ["sound", "settings.tab.sound"],
  ["visuals", "settings.tab.visuals"],
  ["access", "settings.tab.access"],
  ["language", "settings.tab.language"],
];
let settingsTab = "game";
screensCtl.registerScreen("settings", {
  validStates: ["settings"],
  create() {
    const s = makeScreen(screensRoot);
    s.el.innerHTML = `<div class="table-bg settings-screen" style="padding:1rem;min-height:70vh;">
        <button id="settings-translation" class="main-menu-translate settings-translate" type="button" aria-label=""></button>
        <div id="settings-body" style="max-width:61.25rem;margin:0 auto;"></div>
      </div>`;
    s.el
      .querySelector("#settings-translation")
      .addEventListener("click", showTranslationModal);
    return s;
  },
  show() {
    renderSettings();
  },
});

// Filter ids double as their i18n key stem: filter.<id> / filter.<id>.desc
const VISUAL_FILTERS = [
  "film",
  "crt",
  "pixel",
  "dither",
  "loupe",
  "museum",
  "auction",
  "macro",
  "collector",
  "off",
];
const filterLabel = (id) => t(`filter.${id}`);
const filterDesc = (id) => t(`filter.${id}.desc`);
function saveBackupFilename() {
  return `pennyquest-save-${new Date().toISOString().slice(0, 10)}.json`;
}

function downloadSaveBackup() {
  try {
    const json = `${JSON.stringify(createSaveBackup(), null, 2)}\n`;
    const url = window.URL.createObjectURL(
      new window.Blob([json], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = saveBackupFilename();
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => window.URL.revokeObjectURL(url), 0);
    play("cash");
    toast(t("settings.exportSuccess"));
  } catch (_error) {
    play("thud");
    toast(t("settings.exportFailed"));
  }
}

async function importSaveBackupFile(file) {
  if (!file) return;
  if (file.size > SAVE_BACKUP_MAX_BYTES) {
    play("thud");
    toast(t("settings.importInvalid"));
    return;
  }
  try {
    const save = parseSaveBackup(await file.text());
    if (!confirm(t("settings.importConfirm"))) return;
    installSaveBackup(save);
    play("win");
    location.reload();
  } catch (_error) {
    play("thud");
    toast(t("settings.importInvalid"));
  }
}

function settingsToggleRow(id, checked, label, hint) {
  return `<label class="settings-toggle-row">
        <input class="settings-toggle-input" id="${id}" type="checkbox" ${checked ? "checked" : ""}>
        <span class="settings-toggle-box" aria-hidden="true"></span>
        <span class="settings-toggle-copy">
          <strong>${escapeHtml(label)}</strong>
          ${hint ? `<small>${escapeHtml(hint)}</small>` : ""}
        </span>
      </label>`;
}

function updateSettingsRange(input) {
  if (!input) return;
  const min = Number(input.min) || 0;
  const max = Number(input.max) || 100;
  const value = Number(input.value) || 0;
  const progress = max > min ? ((value - min) / (max - min)) * 100 : 0;
  input.style.setProperty("--settings-range-progress", `${progress}%`);
}

function renderSettings() {
  const scr = screensCtl.screens.settings;
  if (!scr || !scr.container) return;
  const body = scr.container.el.querySelector("#settings-body");
  renderTranslationButton(
    scr.container.el.querySelector("#settings-translation"),
  );
  const visualFilter = VISUAL_FILTERS.includes(G.settings.visualFilter)
    ? G.settings.visualFilter
    : "film";

  const gamePanel = `
      <div style="font-family:'VT323';font-size:1.125rem;line-height:1.3;">
        ${escapeHtml(t("settings.redPennies"))} <b style="color:#cc3322;">${icon("redpenny2")} ${G.redPennies}</b> ${escapeHtml(t("settings.redPenniesNote", { mult: redPennyValueMult().toFixed(2) }))}<br>
        ${escapeHtml(t("settings.resetBonus"))} <b style="color:#cc3322;">${icon("redpenny2")} ${redPenniesOnReset()}</b>${G.debt > 0 ? escapeHtml(t("settings.clearDebtFirst", { amount: fmt$(G.debt) })) : ""}
      </div>
      <div style="margin-top:0.5rem;display:flex;gap:0.5rem;flex-wrap:wrap;">
        <button id="set-reset" ${G.debt > 0 ? "disabled" : ""} style="background:#ff4444;color:white;">${escapeHtml(t("settings.resetRun"))} ${icon("redpenny2")} (+${redPenniesOnReset()})</button>
        <button id="set-tutorial">${escapeHtml(t("settings.playTutorial"))} ${icon("book")}</button>
      </div>

      <div class="pixel-border" style="margin-top:0.875rem;padding:0.625rem;background:#fff;">
        <div style="font-family:'Press Start 2P';font-size:0.5625rem;">${escapeHtml(t("settings.saveData"))}</div>
        <div style="font-family:'VT323';font-size:1rem;line-height:1.2;margin-top:0.375rem;color:#5a2a0f;">${escapeHtml(t("settings.saveDataHint"))}</div>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.5rem;">
          <button id="set-export-save" type="button">${escapeHtml(t("settings.exportSave"))}</button>
          <button id="set-import-save" type="button">${escapeHtml(t("settings.importSave"))}</button>
          <input id="set-import-file" type="file" accept=".json,application/json" hidden>
        </div>
      </div>

      <div style="font-family:'Press Start 2P';font-size:0.625rem;margin:1rem 0 0.375rem;">${escapeHtml(t("settings.redPerks"))}</div>
      <div style="display:grid;gap:0.5rem;">
        ${Object.entries(PRESTIGE_PERKS)
          .map(([key, perk]) => {
            const lvl = prestigeLevel(key);
            const maxed = lvl >= perk.max;
            const cost = perk.cost(lvl);
            return `<div class="pixel-border" style="background:#fff;padding:0.5rem;">
            <div style="display:flex;justify-content:space-between;gap:0.5rem;align-items:center;flex-wrap:wrap;">
              <div style="flex:1;min-width:12rem;">
                <div style="font-family:'Press Start 2P';font-size:0.5625rem;">${escapeHtml(t(`perk.${key}.name`))} [${lvl}/${perk.max}]</div>
                <div style="font-family:'VT323';font-size:1rem;margin-top:0.25rem;">${escapeHtml(t(`perk.${key}.desc`))}</div>
              </div>
              <button data-prestige="${key}" ${maxed || G.redPennies < cost ? "disabled" : ""} style="background:#7a1010;color:white;">${maxed ? escapeHtml(t("settings.max")) : `${icon("redpenny2")} ${cost}`}</button>
            </div>
          </div>`;
          })
          .join("")}
      </div>`;

  const soundPanel = `
      <div style="font-family:'Press Start 2P';font-size:0.625rem;margin:0 0 0.375rem;">${escapeHtml(t("settings.volume"))}</div>
      <div style="display:flex;align-items:center;gap:0.625rem;">
        <input class="settings-range" id="set-volume" type="range" min="0" max="100" value="${Math.round((G.settings.volume ?? 0.2) * 100)}">
        <span class="settings-range-value" id="set-volume-num">${Math.round((G.settings.volume ?? 0.2) * 100)}%</span>
      </div>
      ${settingsToggleRow("set-mute", G.settings.muteSfx, t("settings.muteSfx"), t("settings.muteSfxHint"))}

      <div style="font-family:'Press Start 2P';font-size:0.625rem;margin:1rem 0 0.375rem;">${escapeHtml(t("settings.musicVolume"))}</div>
      <div style="display:flex;align-items:center;gap:0.625rem;">
        <input class="settings-range" id="set-music-volume" type="range" min="0" max="100" value="${Math.round((G.settings.musicVolume ?? 0.2) * 100)}">
        <span class="settings-range-value" id="set-music-volume-num">${Math.round((G.settings.musicVolume ?? 0.2) * 100)}%</span>
      </div>
      ${settingsToggleRow("set-mute-music", G.settings.muteMusic, t("settings.muteMusic"), t("settings.muteMusicHint"))}

      <div style="font-family:'Press Start 2P';font-size:0.625rem;margin:1rem 0 0.375rem;">${escapeHtml(t("settings.soundTest"))}</div>
      <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
        <button data-sound-test="pop">${escapeHtml(t("settings.soundClick"))}</button>
        <button data-sound-test="cash">${escapeHtml(t("settings.soundCash"))}</button>
        <button data-sound-test="win">${escapeHtml(t("settings.soundWin"))}</button>
      </div>`;

  const visualsPanel = `
      <div style="font-family:'Press Start 2P';font-size:0.625rem;margin:0 0 0.375rem;">${escapeHtml(t("settings.uiScale"))}</div>
      <div style="display:flex;align-items:center;gap:0.75rem;">
        <input class="settings-range" id="set-scale" type="range" min="100" max="250" step="25" value="${Math.round((G.settings.uiScale ?? 1.5) * 100)}">
        <span class="settings-range-value" id="set-scale-num">${Math.round((G.settings.uiScale ?? 1.5) * 100)}%</span>
      </div>

      <label class="pixel-field-label" for="set-filter" style="margin-top:1rem;">
        <span>${escapeHtml(t("settings.visualFilter"))}</span>
        <span class="pixel-select-wrap">
          <select class="pixel-select" id="set-filter">
            ${VISUAL_FILTERS.map((id) => `<option value="${id}" ${visualFilter === id ? "selected" : ""}>${escapeHtml(filterLabel(id))}</option>`).join("")}
          </select>
          <span class="pixel-select-arrow" aria-hidden="true">▼</span>
        </span>
      </label>
      <div id="set-filter-desc" style="font-family:'VT323';font-size:1.05rem;line-height:1.2;margin-top:0.375rem;color:#5a2a0f;">${escapeHtml(filterDesc(visualFilter))}</div>`;

  const accessPanel = `
      ${settingsToggleRow("set-flash", G.settings.reduceFlash, t("settings.reduceFlash"))}
      ${settingsToggleRow("set-motion", G.settings.reduceMotion, t("settings.reduceMotion"), t("settings.reduceMotionHint"))}
      ${settingsToggleRow("set-particles", G.settings.reduceParticles, t("settings.reduceParticles"), t("settings.reduceParticlesHint"))}
      ${settingsToggleRow("set-contrast", G.settings.highContrast, t("settings.highContrast"), t("settings.highContrastHint"))}
      ${settingsToggleRow("set-largetext", G.settings.largeText, t("settings.largeText"), t("settings.largeTextHint"))}
      ${settingsToggleRow("set-analytics-optout", G.settings.analyticsOptOut, t("settings.analyticsOptOut"), t("settings.analyticsOptOutHint"))}`;

  const activeLang = currentLocale();
  const languagePanel = `
      <div class="language-grid">
        ${Object.entries(LOCALES)
          .map(
            ([code, data]) => `
          <button data-lang="${code}" type="button" class="${code === activeLang ? "active" : ""}" aria-pressed="${code === activeLang ? "true" : "false"}">
            <span>${escapeHtml(data.name)}</span>
            <small>${code === activeLang ? escapeHtml(t("menu.active")) : code.toUpperCase()}</small>
          </button>
        `,
          )
          .join("")}
      </div>
      <p style="font-family:'VT323';font-size:1.05rem;line-height:1.2;margin-top:0.5rem;color:#5a2a0f;">${escapeHtml(t("menu.languageFoot"))}</p>`;

  const panelByTab = {
    game: gamePanel,
    sound: soundPanel,
    visuals: visualsPanel,
    access: accessPanel,
    language: languagePanel,
  };
  const activeKey = (SETTINGS_TABS.find(([key]) => key === settingsTab) ||
    SETTINGS_TABS[0])[1];
  const tabNav = SETTINGS_TABS.map(
    ([key, labelKey]) => `
      <button data-settings-tab="${key}" class="${settingsTab === key ? "active" : ""}" style="width:100%;text-align:left;background:${settingsTab === key ? "var(--accent)" : "#1a0f08"};color:#f4e4bc;">${escapeHtml(t(labelKey))}</button>
    `,
  ).join("");

  body.innerHTML = `
      <div style="display:grid;grid-template-columns:minmax(8.75rem,12rem) minmax(0,1fr);gap:0.875rem;align-items:start;">
        <div class="paper-bg pixel-border" style="padding:0.75rem;">
          <div style="text-align:center;font-size:2.25rem;">${icon("book")}</div>
          <div style="font-family:'Press Start 2P';font-size:0.625rem;text-align:center;color:#1a0f08;margin:0.375rem 0 0.625rem;">${escapeHtml(t("settings.options"))}</div>
          <div style="display:grid;gap:0.375rem;">${tabNav}</div>
        </div>
        <div class="paper-bg pixel-border" style="padding:0.875rem;min-width:0;color:#1a0f08;">
          <div style="font-family:'Press Start 2P';font-size:0.75rem;color:#1a0f08;margin-bottom:0.875rem;">${escapeHtml(t(activeKey))}</div>
          <div>${panelByTab[settingsTab] || panelByTab.game}</div>
        </div>
      </div>`;

  body.querySelectorAll("[data-lang]").forEach((b) =>
    b.addEventListener("click", () => {
      play("pop");
      setLanguage(b.dataset.lang);
    }),
  );

  body.querySelectorAll("[data-settings-tab]").forEach((b) =>
    b.addEventListener("click", () => {
      settingsTab = b.dataset.settingsTab;
      play("pop");
      renderSettings();
    }),
  );

  const reset = body.querySelector("#set-reset");
  if (reset) reset.addEventListener("click", requestResetRun);
  const tut = body.querySelector("#set-tutorial");
  if (tut) tut.addEventListener("click", showTutorial);
  const exportSave = body.querySelector("#set-export-save");
  if (exportSave) exportSave.addEventListener("click", downloadSaveBackup);
  const importSave = body.querySelector("#set-import-save");
  const importFile = body.querySelector("#set-import-file");
  if (importSave && importFile) {
    importSave.addEventListener("click", () => {
      importFile.value = "";
      importFile.click();
    });
    importFile.addEventListener("change", () => {
      void importSaveBackupFile(importFile.files?.[0]);
    });
  }
  body
    .querySelectorAll("[data-prestige]")
    .forEach((b) =>
      b.addEventListener("click", () => buyPrestige(b.dataset.prestige)),
    );
  body
    .querySelectorAll("[data-sound-test]")
    .forEach((b) =>
      b.addEventListener("click", () => play(b.dataset.soundTest)),
    );
  body.querySelectorAll(".settings-range").forEach(updateSettingsRange);

  const vol = body.querySelector("#set-volume");
  if (vol) {
    vol.addEventListener("input", () => {
      G.settings.volume = vol.value / 100;
      body.querySelector("#set-volume-num").textContent = `${vol.value}%`;
      updateSettingsRange(vol);
      scheduleSave();
    });
    vol.addEventListener("change", () => play("pop"));
  }
  const mute = body.querySelector("#set-mute");
  if (mute)
    mute.addEventListener("change", (e) => {
      G.settings.muteSfx = e.target.checked;
      scheduleSave();
      if (!e.target.checked) play("pop");
    });

  const musicVol = body.querySelector("#set-music-volume");
  if (musicVol) {
    musicVol.addEventListener("input", () => {
      G.settings.musicVolume = musicVol.value / 100;
      body.querySelector("#set-music-volume-num").textContent =
        `${musicVol.value}%`;
      updateSettingsRange(musicVol);
      applyMusicVolume();
      scheduleSave();
    });
  }
  const muteMusic = body.querySelector("#set-mute-music");
  if (muteMusic)
    muteMusic.addEventListener("change", (e) => {
      G.settings.muteMusic = e.target.checked;
      applyMusicVolume();
      scheduleSave();
    });

  const sc = body.querySelector("#set-scale");
  if (sc)
    sc.addEventListener("input", () => {
      G.settings.uiScale = Number(sc.value) / 100;
      body.querySelector("#set-scale-num").textContent = `${sc.value}%`;
      updateSettingsRange(sc);
      applySettings();
      scheduleSave();
    });
  const filter = body.querySelector("#set-filter");
  if (filter)
    filter.addEventListener("change", (e) => {
      const next = VISUAL_FILTERS.includes(e.target.value)
        ? e.target.value
        : VISUAL_FILTERS[0];
      G.settings.visualFilter = next;
      body.querySelector("#set-filter-desc").textContent = filterDesc(next);
      applySettings();
      scheduleSave();
      play("pop");
    });

  const flash = body.querySelector("#set-flash");
  if (flash)
    flash.addEventListener("change", (e) => {
      G.settings.reduceFlash = e.target.checked;
      scheduleSave();
    });
  const motion = body.querySelector("#set-motion");
  if (motion)
    motion.addEventListener("change", (e) => {
      G.settings.reduceMotion = e.target.checked;
      applySettings();
      scheduleSave();
    });
  const particles = body.querySelector("#set-particles");
  if (particles)
    particles.addEventListener("change", (e) => {
      G.settings.reduceParticles = e.target.checked;
      scheduleSave();
    });
  const contrast = body.querySelector("#set-contrast");
  if (contrast)
    contrast.addEventListener("change", (e) => {
      G.settings.highContrast = e.target.checked;
      applySettings();
      scheduleSave();
    });
  const largetext = body.querySelector("#set-largetext");
  if (largetext)
    largetext.addEventListener("change", (e) => {
      G.settings.largeText = e.target.checked;
      applySettings();
      scheduleSave();
    });
  const analyticsOptOut = body.querySelector("#set-analytics-optout");
  if (analyticsOptOut)
    analyticsOptOut.addEventListener("change", (e) => {
      G.settings.analyticsOptOut = e.target.checked;
      scheduleSave();
    });
}
