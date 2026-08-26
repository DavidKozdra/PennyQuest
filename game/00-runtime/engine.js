(function () {
  "use strict";

  // -------------------------------------------------------------------------
  // Classic-script boundary and engine handles
  //
  // build-game.js concatenates every source fragment inside this IIFE. Keep
  // shared handles local to that closure rather than publishing more globals.
  // -------------------------------------------------------------------------
  const KE = window.KozEngine;
  if (!KE || !KE.Core || !KE.Core.gameStateManager) {
    document.getElementById("boot-error").hidden = false;
    return;
  }
  const { GameStateManager } = KE.Core.gameStateManager;
  const { UIScreenController } = KE.Core.uiScreenController;
  const { SeededRNG, SeededStream, fnv1a } = KE.World.seededRng;
  const { SaveAPI } = KE.SaveLoad.saveApi;
  const { createLocalStorageDriver } = KE.SaveLoad.storageDrivers;
  const { computeStageCosts } = KE.Economy.stagedAcquisition;
  const itemFactory = KE.Items.itemFactory;
  const collectionModel           = KE.Card.collectionModel;
  const { ParticleSystemCore }    = KE.VisualFX.particleSystemCore;
  const { TypewriterDialogueManager } = KE.UI.typewriterDialogue;
  const { createSoundRegistry }   = KE.Audio.soundRegistry;
