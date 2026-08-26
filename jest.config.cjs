// Keep the default environment lightweight; browser-facing suites opt into
// jsdom through the shared boot helper only when they need the DOM.
module.exports = {
  testEnvironment: "node",
  testMatch: ["<rootDir>/tests/**/*.test.js"],
  collectCoverageFrom: [
    "game/engine-compat/**/*.js",
    "tools/**/*.js",
    "game.js",
    "!assets/**",
  ],
  clearMocks: true,
};
