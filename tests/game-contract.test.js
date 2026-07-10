const { readFileSync } = require("node:fs");
const { spawnSync } = require("node:child_process");
const { join } = require("node:path");

const root = join(__dirname, "..");
const gamePath = join(root, "game.js");

describe("game contract", () => {
  test("main browser script passes Node syntax validation", () => {
    const result = spawnSync(process.execPath, ["--check", gamePath], {
      cwd: root,
      encoding: "utf8",
    });

    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });

  test("five-week Raymond duel is wired into week-end progression", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toContain("const RAYMOND_DUEL_INTERVAL = 5;");
    expect(source).toContain("const RAYMOND_DUEL_PICK_COUNT = 3;");
    expect(source).toContain("function shouldRunRaymondDuel()");
    expect(source).toContain("showRaymondDuel(endWeek)");
    expect(source).toContain("G.raymondDuelGoalMultiplier = 2;");
  });

  test("Raymond duel applies a one-week goal multiplier and then clears it", () => {
    const source = readFileSync(gamePath, "utf8");

    expect(source).toMatch(/calculateWeeklyGoal\(G\.week, G\.cash\) \* duelGoalMultiplier/);
    expect(source).toContain("G.raymondDuelGoalMultiplier = 1;");
    expect(source).toContain("raymondDuelLastWeek: G.raymondDuelLastWeek");
    expect(source).toContain("raymondDuelLastResult: G.raymondDuelLastResult");
  });

  test("pre-commit hook is project-owned and runs the Jest suite", () => {
    const hook = readFileSync(join(root, ".githooks/pre-commit"), "utf8");

    expect(hook).toContain("npm test");
  });
});
