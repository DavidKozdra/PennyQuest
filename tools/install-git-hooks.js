// Install the repository-owned hooks without replacing a developer's custom
// hooksPath. This script runs from npm's prepare lifecycle.
const { spawnSync } = require("node:child_process");
const { existsSync } = require("node:fs");
const { join } = require("node:path");

const root = join(__dirname, "..");
const hookDir = join(root, ".githooks");

if (!existsSync(join(root, ".git")) || !existsSync(hookDir)) {
  process.exit(0);
}

const result = spawnSync("git", ["config", "core.hooksPath", ".githooks"], {
  cwd: root,
  stdio: "inherit",
});

if (result.status !== 0) {
  process.exit(result.status || 1);
}
