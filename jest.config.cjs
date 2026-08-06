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
