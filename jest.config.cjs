module.exports = {
  testEnvironment: "node",
  testMatch: ["<rootDir>/tests/**/*.test.js"],
  collectCoverageFrom: [
    "Koz_Engine_Lib/**/*.js",
    "tools/**/*.js",
    "game.js",
    "!assets/**",
  ],
  clearMocks: true,
};
