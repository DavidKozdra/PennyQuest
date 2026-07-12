/** @jest-environment jsdom */
const { bootGame } = require("./helpers/boot-game");
test("ctx", () => {
  const core = bootGame();
  core.G.cash = 500000;
  core.setLanguage("ja");
  core.gsm.setState("shop");
  const txt = document.querySelector("#screens .screen.on").textContent.replace(/\s+/g, " ");
  const i = txt.indexOf("Copper");
  console.log("CTX:", JSON.stringify(txt.slice(Math.max(0, i - 90), i + 90)));
});
