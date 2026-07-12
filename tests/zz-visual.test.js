/** @jest-environment jsdom */
const { bootGame } = require("./helpers/boot-game");
test("leak scan", () => {
  const core = bootGame();
  core.G.cash = 500000; core.G.crewUnlocked = true; core.G.packs.standard = 5;
  core.setLanguage("ja");
  const states = ["counter","run","collection","items","shop","crew","debt","settings"];
  for (const st of states) {
    core.gsm.setState(st);
    const el = document.querySelector("#screens .screen.on");
    const txt = el ? el.textContent : "";
    // Any run of 4+ latin letters is untranslated copy (numbers/$ are fine).
    const words = [...new Set((txt.match(/[A-Za-z][A-Za-z'’-]{3,}/g) || []))]
      .filter(w => !/^(Raymond|Smudge|Koontz|Chen|Strayer|RedCoins|BinThereDoneThat|Grizly|Glizzy|PENNY|QUEST|MAX|BIE|MP|CRT)$/i.test(w));
    console.log(`${st.padEnd(11)} ${words.length} leaks: ${words.slice(0,14).join(" ")}`);
  }
});
