/** @jest-environment jsdom */
const { bootGame } = require("./helpers/boot-game");
test("resetRun goal by week", () => {
  for (const w of [2, 3, 10, 20]) {
    const core = bootGame(); window.confirm = () => true;
    core.G.week = w; core.G.debt = 0; core.G.lifetimeEarned = 25000*49;
    core.resetRun();
    console.log(`prestige on week ${String(w).padStart(2)} -> week ${core.G.week}, goal ${core.G.weeklyGoal}`);
  }
});
