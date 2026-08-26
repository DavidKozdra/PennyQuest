#!/usr/bin/env node
/*
 * One-way migration from the legacy executable world-map format to the
 * editor's JSON content pack. The VM supplies only the globals required by the
 * old map factory, keeping migration code isolated from the current runtime.
 */
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");
const context = vm.createContext({
  console,
  TILE_SIZE: 32,
  TILE: Object.freeze({
    GRASS: 0,
    PATH: 1,
    WATER: 2,
    WOOD: 3,
    STONE: 4,
    FLOWERS: 5,
  }),
});

for (const relative of ["utils/mapUtils.js", "data/worldMaps.js"]) {
  const filename = path.join(ROOT, relative);
  vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
}

const runtimeMaps = vm.runInContext("createWorldMaps()", context);
const tileNames = ["grass", "path", "water", "wood", "stone", "flowers"];
const dialogues = [];
let elementId = 1;

function dialogueForNpc(npc) {
  if (!Array.isArray(npc.lines) || !npc.lines.length) return null;
  const id = `${npc.id}-dialogue`;
  dialogues.push({
    schemaVersion: 1,
    id,
    name: `${npc.name} Dialogue`,
    startNodeId: "line-1",
    nodes: npc.lines.map(function makeNode(text, index) {
      return {
        id: `line-${index + 1}`,
        speaker: npc.name,
        text,
        nextId: index + 1 < npc.lines.length ? `line-${index + 2}` : null,
        choices: [],
        conditions: [],
        effects: [],
        meta: {},
      };
    }),
    meta: {},
  });
  return id;
}

function serializeNpc(npc) {
  const tileX = Math.floor(npc.x / 32);
  const tileY = Math.floor(npc.y / 32);
  const dialogueId = dialogueForNpc(npc);
  return {
    id: elementId++,
    kind: "npc",
    x: tileX,
    y: tileY,
    npc: {
      schemaVersion: 1,
      id: npc.id,
      name: npc.name,
      sprite: npc.sprite || "hero",
      portrait: null,
      x: tileX,
      y: tileY,
      direction: npc.direction || "down",
      color: npc.color || "#caa350",
      dialogueId,
      route: (npc.route || []).map(function routePoint(point) {
        return { x: Math.floor(point.x / 32), y: Math.floor(point.y / 32) };
      }),
      schedule: {
        start: (npc.active || [0, 24])[0],
        end: (npc.active || [0, 24])[1],
      },
      tags: npc.role ? [npc.role] : [],
      meta: npc.role ? { role: npc.role } : {},
    },
  };
}

const levels = Object.values(runtimeMaps).map(function serializeMap(map) {
  return {
    id: map.id,
    name: map.name,
    tileSize: 32,
    world: {
      cols: map.width,
      rows: map.height,
      offsetX: 0,
      offsetY: 0,
      defaultCell: "grass",
      grid: map.ground.map(function row(tiles) {
        return tiles.map(function tile(value) {
          return tileNames[value] || "grass";
        });
      }),
      elements: map.npcs.map(serializeNpc),
      meta: {
        collision: map.collision,
        objects: map.objects,
        spawns: map.spawns,
      },
    },
  };
});

const content = {
  schemaVersion: 1,
  kind: "excalibur-game-content",
  activeLevelId: "town",
  levels,
  dialogues,
  updatedAt: new Date().toISOString(),
};

const destination = path.join(ROOT, "data", "game-content.json");
fs.writeFileSync(destination, `${JSON.stringify(content, null, 2)}\n`, "utf8");
console.log(
  `Migrated ${levels.length} levels and ${dialogues.length} dialogues to ${destination}`,
);
