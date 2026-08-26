/** Validates authored content independently from the browser editor. */
const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const root = join(__dirname, "..");

function readJson(relativePath) {
  return JSON.parse(readFileSync(join(root, relativePath), "utf8"));
}

describe("project content", () => {
  test("game-content.json is structurally valid and points at an active level", () => {
    const content = readJson("data/game-content.json");

    expect(content.schemaVersion).toBe(1);
    expect(content.kind).toBe("excalibur-game-content");
    expect(Array.isArray(content.levels)).toBe(true);
    expect(content.levels.length).toBeGreaterThan(0);
    expect(
      content.levels.some((level) => level.id === content.activeLevelId),
    ).toBe(true);
  });

  test("every level grid matches its declared dimensions", () => {
    const content = readJson("data/game-content.json");

    for (const level of content.levels) {
      expect(level.id).toEqual(expect.any(String));
      expect(level.name).toEqual(expect.any(String));
      expect(level.world.rows).toBeGreaterThan(0);
      expect(level.world.cols).toBeGreaterThan(0);
      expect(level.world.grid).toHaveLength(level.world.rows);
      for (const row of level.world.grid) {
        expect(row).toHaveLength(level.world.cols);
      }
    }
  });

  test("level thumbnails referenced by content exist", () => {
    const content = readJson("data/game-content.json");

    for (const level of content.levels) {
      if (!level.thumbnail) continue;
      const thumbnailPath = level.thumbnail.replace(/^\/+/, "");
      expect(existsSync(join(root, thumbnailPath))).toBe(true);
    }
  });

  test("generated icon atlas files are present", () => {
    for (const relativePath of [
      "assets/images/ui-icons.css",
      "assets/images/ui-icons.json",
      "assets/images/ui-icons.png",
    ]) {
      expect(existsSync(join(root, relativePath))).toBe(true);
    }
  });
});
