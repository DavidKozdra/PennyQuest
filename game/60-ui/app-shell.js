  // -------------------------------------------------------------------------
  // State machine + screens
  // -------------------------------------------------------------------------
  const gsm = new GameStateManager();
  const screensCtl = new UIScreenController(console);
  const screensRoot = document.getElementById("screens");
  const overlayRoot = document.getElementById("overlay-root");

  const TABS = ["OPEN PACKS", "TREE", "COLLECTION", "SHOP", "CREW", "DEBT", "SETTINGS"];
  TABS.splice(3, 0, "ITEMS");
  const tabState = (label) => label === "OPEN PACKS" ? "counter" : label === "TREE" ? "run" : label.toLowerCase();
  const tabIsActive = (state) => gsm.is(state) || (state === "counter" && gsm.is("open"));
  const MENU_TRANSLATIONS = {
    en: {
      name: "English",
      kicker: "RAYMOND PRESENTS",
      title: "PENNY QUEST",
      subtitle: "COPPER IS LIFE // BANK ROLLS ARE OPEN // RAYMOND IS WATCHING",
      continue: "CONTINUE",
      start: "START",
      restart: "RESTART",
      credits: "CREDITS",
      translation: "TRANSLATION",
      settings: "SETTINGS",
      active: "Active",
      selectLanguage: "LANGUAGE SELECT",
      foot: "Language selection updates the main menu UI.",
      noSave: "No save found. Continue starts Raymond's intro.",
      saveFound: (week, day) => `Save found: Week ${week}, Day ${day}. Continue returns to the counter.`,
    },
    es: {
      name: "Español",
      kicker: "RAYMOND PRESENTA",
      title: "PENNY QUEST",
      subtitle: "EL COBRE ES VIDA // LOS ROLLOS ESTÁN ABIERTOS // RAYMOND VIGILA",
      continue: "CONTINUAR",
      start: "EMPEZAR",
      restart: "REINICIAR",
      credits: "CRÉDITOS",
      translation: "IDIOMA",
      settings: "AJUSTES",
      active: "Activo",
      selectLanguage: "SELECCIONAR IDIOMA",
      foot: "La selección de idioma actualiza el menú principal.",
      noSave: "No hay partida guardada. Continuar inicia la introducción de Raymond.",
      saveFound: (week, day) => `Partida encontrada: Semana ${week}, Día ${day}. Continuar vuelve al mostrador.`,
    },
    fr: {
      name: "Français",
      kicker: "RAYMOND PRÉSENTE",
      title: "PENNY QUEST",
      subtitle: "LE CUIVRE C'EST LA VIE // LES ROULEAUX SONT OUVERTS // RAYMOND REGARDE",
      continue: "CONTINUER",
      start: "COMMENCER",
      restart: "RECOMMENCER",
      credits: "CRÉDITS",
      translation: "LANGUE",
      settings: "RÉGLAGES",
      active: "Actif",
      selectLanguage: "CHOIX DE LANGUE",
      foot: "Le choix de langue met à jour le menu principal.",
      noSave: "Aucune sauvegarde. Continuer lance l'introduction de Raymond.",
      saveFound: (week, day) => `Sauvegarde trouvée : Semaine ${week}, Jour ${day}. Continuer revient au comptoir.`,
    },
    de: {
      name: "Deutsch",
      kicker: "RAYMOND PRÄSENTIERT",
      title: "PENNY QUEST",
      subtitle: "KUPFER IST LEBEN // BANKROLLEN SIND OFFEN // RAYMOND SCHAUT ZU",
      continue: "WEITER",
      start: "STARTEN",
      restart: "NEUSTART",
      credits: "CREDITS",
      translation: "SPRACHE",
      settings: "OPTIONEN",
      active: "Aktiv",
      selectLanguage: "SPRACHE WÄHLEN",
      foot: "Die Sprachwahl aktualisiert das Hauptmenü.",
      noSave: "Kein Speicherstand gefunden. Weiter startet Raymonds Intro.",
      saveFound: (week, day) => `Speicherstand gefunden: Woche ${week}, Tag ${day}. Weiter kehrt zum Tresen zurück.`,
    },
    ja: {
      name: "日本語",
      kicker: "レイモンド提供",
      title: "PENNY QUEST",
      subtitle: "銅こそ命 // 銀行ロール開封中 // レイモンド監視中",
      continue: "続ける",
      start: "はじめる",
      restart: "再スタート",
      credits: "クレジット",
      translation: "言語",
      settings: "設定",
      active: "選択中",
      selectLanguage: "言語選択",
      foot: "言語選択はメインメニューに反映されます。",
      noSave: "セーブがありません。続けるとレイモンドの導入が始まります。",
      saveFound: (week, day) => `セーブあり: 週 ${week}・${day}日目。続けるとカウンターへ戻ります。`,
    },
  };

  function currentMenuText() {
    return MENU_TRANSLATIONS[G.settings.language] || MENU_TRANSLATIONS.en;
  }

  function makeScreen(parent) {
    const el = document.createElement("div");
    el.className = "screen";
    el.setAttribute("role", "region");
    el.setAttribute("tabindex", "-1");
    el.setAttribute("aria-hidden", "true");
    parent.appendChild(el);
    return {
      el,
      show() {
        el.classList.add("on");
        el.setAttribute("aria-hidden", "false");
      },
      hide() {
        el.classList.remove("on");
        el.setAttribute("aria-hidden", "true");
      },
    };
  }

  // ---- Topbar / tabs ----
  const topbar = document.getElementById("topbar");
  const tabrow = document.getElementById("tabrow");

