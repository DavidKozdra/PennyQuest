/**
 * @jest-environment jsdom
 */
"use strict";

const { bootGame } = require("./helpers/boot-game");

describe("localization", () => {
  test("every locale defines exactly the English key set", () => {
    const core = bootGame();
    const englishKeys = Object.keys(core.STRINGS.en).sort();

    for (const code of Object.keys(core.LOCALES)) {
      const keys = Object.keys(core.STRINGS[code]).sort();
      // A key present in en but missing here would silently fall back to
      // English; a key here but not in en is dead weight from a rename.
      expect({ code, keys }).toEqual({ code, keys: englishKeys });
    }
  });

  test("parameterized strings stay callable in every locale", () => {
    const core = bootGame();

    for (const code of Object.keys(core.LOCALES)) {
      core.setLanguage(code);
      expect(core.t("menu.saveFound", { week: 3, day: 2 })).toContain("3");
      expect(core.t("settings.clearDebtFirst", { amount: "$4.20" })).toContain(
        "$4.20",
      );
    }
  });

  test("an unknown key degrades to the key instead of undefined", () => {
    const core = bootGame();
    expect(core.t("nope.not.a.key")).toBe("nope.not.a.key");
  });

  test("an unknown language code falls back to English", () => {
    const core = bootGame();
    core.setLanguage("klingon");
    expect(core.currentLocale()).toBe("en");
    expect(core.G.settings.language).toBe("en");
  });

  test("switching language repaints the tab row, not just the menu", () => {
    const core = bootGame();
    core.gsm.setState("counter");

    const tabText = () => document.getElementById("tabrow").textContent;
    expect(tabText()).toContain("SHOP");

    core.setLanguage("de");
    expect(tabText()).toContain("LADEN");
    expect(tabText()).not.toContain("SHOP");

    core.setLanguage("ja");
    expect(tabText()).toContain("ショップ");
  });

  test("switching language repaints the live screen body", () => {
    const core = bootGame();
    core.gsm.setState("settings");

    // #screens stacks every registered screen; only the active one carries .on.
    // Reading the whole container would let this pass on a hidden screen's text.
    const bodyText = () =>
      document.querySelector("#screens .screen.on").textContent;
    expect(bodyText()).toContain("ACCESSIBILITY");

    core.setLanguage("fr");
    expect(bodyText()).toContain("ACCESSIBILITÉ");
    expect(bodyText()).not.toContain("ACCESSIBILITY");
  });

  // GRADES/AUTHS/ERRORS .name is persisted in saves and matched on by albums and
  // the pennypedia. If a language switch ever rewrote those, every existing save
  // would stop resolving its own pennies.
  test("grade, auth and error identity names stay English in every locale", () => {
    const core = bootGame();
    const identity = () => [
      ...core.GRADES.map((g) => g.name),
      ...core.AUTHS.map((a) => a.name),
      ...core.ERRORS.map((e) => e.name),
    ];
    const english = identity();

    for (const code of Object.keys(core.LOCALES)) {
      core.setLanguage(code);
      expect(identity()).toEqual(english);
    }
  });

  test("a penny collected in one language still resolves after switching", () => {
    const core = bootGame();
    core.setLanguage("ja");
    core.G.cash = 100000;
    core.crackRoll();
    const before = core.G.openRoll.pennies[0];

    core.setLanguage("de");
    // normalizeSavedPenny is the save-load path: it looks the grade back up by
    // its English name, so it must still find it after a language change.
    const round = core.normalizeSavedPenny(JSON.parse(JSON.stringify(before)));
    expect(round.grade.name).toBe(before.grade.name);
    expect(round.authenticator.name).toBe(before.authenticator.name);
  });

  test("language choice survives a save/load round trip", () => {
    const core = bootGame();
    core.setLanguage("es");
    core.saveNow();

    const reloaded = bootGame({ localStorage: { ...window.localStorage } });
    expect(reloaded.G.settings.language).toBe("es");
    expect(reloaded.t("tab.shop")).toBe("TIENDA");
  });

  // Untranslated-copy guard.
  //
  // Japanese shares no alphabet with English, so any run of Latin letters left
  // on a rendered screen is a string that never went through t(). This catches
  // the failure mode the key-parity test cannot: a hardcoded literal that was
  // never given a key at all.
  //
  // Proper nouns and unit labels legitimately stay Latin in every locale.
  const LATIN_ALLOWED = new RegExp(
    `^(${[
      // brand and character names
      "Raymond",
      "Raymonds",
      "Smudge",
      "Koontz",
      "Chen",
      "Strayer",
      "RedCoins",
      "BinThereDoneThat",
      "Grizly",
      "Glizzy",
      "Glizzies",
      "CHIPPEDCOINS",
      "PENNY",
      "QUEST",
      "Penny",
      "Monkey",
      "Kunt",
      // units, codes and abbreviations that are the same everywhere
      "MP",
      "XP",
      "BIE",
      "CRT",
      "MAX",
      "Lv",
      "lvl",
      "Wk",
      "D",
    ].join("|")})$`,
  );

  test.each([
    "counter",
    "run",
    "collection",
    "items",
    "shop",
    "crew",
    "debt",
    "settings",
  ])("the %s screen has no untranslated English left in it", (state) => {
    const core = bootGame();
    // Fund and unlock enough that the optional branches of each screen render.
    core.G.cash = 500000;
    core.G.crewUnlocked = true;
    core.G.packs.standard = 5;
    core.setLanguage("ja");

    core.gsm.setState(state);
    const screen = document.querySelector("#screens .screen.on");
    const words = (
      screen.textContent.match(/[A-Za-z][A-Za-z'’-]{3,}/g) || []
    ).filter((word) => !LATIN_ALLOWED.test(word));

    expect([...new Set(words)]).toEqual([]);
  });

  test("menu marquee text is locale-aware", () => {
    const core = bootGame();
    core.gsm.setState("menu");

    for (const code of Object.keys(core.LOCALES)) {
      core.setLanguage(code);
      const track = document.getElementById("menu-marquee-track");
      expect(track).toBeTruthy();
      expect(track.textContent).toContain(core.t("menu.marquee.attack"));
      expect(track.textContent).toContain(core.t("menu.marquee.sue"));
      expect(track.textContent).toContain(core.t("menu.marquee.parody"));
    }
  });

  test("open and roll summary use locale strings", () => {
    const core = bootGame();
    const roll = core.generateRoll(77, {}, "standard");

    core.setLanguage("fr");
    core.gsm.setState("open");
    let openBody = document.querySelector("#screens .screen.on");
    expect(openBody.textContent).toContain(core.t("open.noRoll"));
    expect(openBody.textContent).toContain(core.t("open.goCounter"));

    core.showRollSummary(core.computeBreakdown(roll), "standard", true);
    const summary = document.querySelector(".modal-wrap");
    expect(summary).not.toBeNull();
    expect(summary.textContent).toContain(core.t("summary.title"));
    expect(summary.textContent).toContain(core.t("summary.totalValue"));
  });
});
