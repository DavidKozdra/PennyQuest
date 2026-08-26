"use strict";

// Normalize editor content packs at storage/import boundaries. This module is
// CommonJS-only because the browser consumes it through engine-browser-entry.js.

const CURRENT_VERSION = 1;

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function normalizeContentPack(value) {
  const source =
    value && typeof value === "object" && !Array.isArray(value)
      ? clone(value)
      : {};
  source.schemaVersion = Number.isInteger(source.schemaVersion)
    ? source.schemaVersion
    : CURRENT_VERSION;
  source.kind =
    typeof source.kind === "string" && source.kind
      ? source.kind
      : "koz-content-pack";
  source.levels = Array.isArray(source.levels)
    ? source.levels
    : source.level
      ? [source.level]
      : [];
  source.dialogues = Array.isArray(source.dialogues) ? source.dialogues : [];
  source.quests = Array.isArray(source.quests) ? source.quests : [];
  source.sceneTransitions = Array.isArray(source.sceneTransitions)
    ? source.sceneTransitions
    : [];
  source.cutscenes = Array.isArray(source.cutscenes) ? source.cutscenes : [];
  source.cardSystem =
    source.cardSystem &&
    typeof source.cardSystem === "object" &&
    !Array.isArray(source.cardSystem)
      ? source.cardSystem
      : {};
  source.cards = Array.isArray(source.cards) ? source.cards : [];
  source.decks = Array.isArray(source.decks)
    ? source.decks
    : Array.isArray(source.deckTemplates)
      ? source.deckTemplates
      : [];
  delete source.deckTemplates;
  if (!source.activeLevelId && source.levels[0]?.id)
    source.activeLevelId = source.levels[0].id;
  return source;
}

function validateContentPack(value, options) {
  const opts = options || {};
  const data =
    value && typeof value === "object" && !Array.isArray(value) ? value : null;
  if (!data) return ["Content must be a JSON object."];
  const errors = [];
  if (opts.kind && data.kind !== opts.kind)
    errors.push(`kind must be ${opts.kind}.`);
  if (!Array.isArray(data.levels) || !data.levels.length)
    errors.push("levels must be a non-empty array.");
  if (!Array.isArray(data.dialogues))
    errors.push("dialogues must be an array.");
  if (data.quests !== undefined && !Array.isArray(data.quests))
    errors.push("quests must be an array when provided.");
  if (data.cutscenes !== undefined && !Array.isArray(data.cutscenes))
    errors.push("cutscenes must be an array when provided.");
  if (
    data.sceneTransitions !== undefined &&
    !Array.isArray(data.sceneTransitions)
  )
    errors.push("sceneTransitions must be an array when provided.");
  if (
    data.cardSystem !== undefined &&
    (!data.cardSystem ||
      typeof data.cardSystem !== "object" ||
      Array.isArray(data.cardSystem))
  ) {
    errors.push("cardSystem must be an object when provided.");
  }
  if (data.cards !== undefined && !Array.isArray(data.cards))
    errors.push("cards must be an array when provided.");
  if (data.decks !== undefined && !Array.isArray(data.decks))
    errors.push("decks must be an array when provided.");

  const ids = new Set();
  for (const level of Array.isArray(data.levels) ? data.levels : []) {
    if (!level || typeof level.id !== "string" || !level.id) {
      errors.push("Every level requires an id.");
      continue;
    }
    if (ids.has(level.id)) errors.push(`Duplicate level id: ${level.id}.`);
    ids.add(level.id);
    const world = level.world;
    if (
      !world ||
      !Number.isInteger(world.cols) ||
      !Number.isInteger(world.rows) ||
      !Array.isArray(world.grid)
    ) {
      errors.push(
        `Level "${level.id}" requires integer world cols/rows and a grid.`,
      );
      continue;
    }
    if (
      world.grid.length !== world.rows ||
      world.grid.some((row) => !Array.isArray(row) || row.length !== world.cols)
    ) {
      errors.push(
        `Level "${level.id}" grid dimensions do not match cols/rows.`,
      );
    }
    if (level.map !== undefined) {
      if (
        !level.map ||
        typeof level.map !== "object" ||
        Array.isArray(level.map)
      ) {
        errors.push(`Level "${level.id}" map must be an object when provided.`);
      } else {
        if (typeof level.map.onMap !== "boolean")
          errors.push(`Level "${level.id}" map.onMap must be boolean.`);
        if (
          level.map.onMap &&
          (!Number.isFinite(Number(level.map.x)) ||
            !Number.isFinite(Number(level.map.y)))
        ) {
          errors.push(
            `Level "${level.id}" mapped locations require numeric map.x and map.y.`,
          );
        }
        if (
          level.map.label !== undefined &&
          typeof level.map.label !== "string"
        ) {
          errors.push(`Level "${level.id}" map.label must be a string.`);
        }
      }
    }
  }
  if (data.activeLevelId && !ids.has(data.activeLevelId)) {
    errors.push("activeLevelId must reference an existing level.");
  }
  return errors;
}

module.exports = { CURRENT_VERSION, normalizeContentPack, validateContentPack };
