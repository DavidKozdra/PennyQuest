"use strict";

// PennyQuest consumes focused package subpaths so the browser bundle contains
// only the engine systems the game actually uses. Compatibility modules are
// temporary host-owned fixes for APIs that are absent or older in 0.1.0; see
// engine-compat/README.md.
globalThis.KozEngine = {
  packageVersion: require("koz-engine-lib/package.json").version,
  Core: {
    gameStateManager: require("koz-engine-lib/Core/gameStateManager"),
    uiScreenController: require("koz-engine-lib/Core/uiScreenController"),
  },
  World: {
    seededRng: require("./engine-compat/seededRng"),
  },
  SaveLoad: {
    storageDrivers: require("koz-engine-lib/SaveLoad/storageDrivers"),
    saveApi: require("koz-engine-lib/SaveLoad/saveApi"),
  },
  Economy: {
    stagedAcquisition: require("koz-engine-lib/Economy/stagedAcquisition"),
  },
  Card: {
    cardSchema: require("./engine-compat/cardSchema"),
    collectionModel: require("./engine-compat/collectionModel"),
  },
  Items: {
    itemFactory: require("koz-engine-lib/Items/itemFactory"),
  },
  VisualFX: {
    particleSystemCore: require("./engine-compat/particleSystemCore"),
  },
  UI: {
    typewriterDialogue: require("./engine-compat/typewriterDialogue"),
  },
  Audio: {
    soundRegistry: require("./engine-compat/soundRegistry"),
  },
};
