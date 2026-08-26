// Game content belongs here; game.js only coordinates the resulting maps.
function createWorldMaps(content) {
  if (
    content &&
    content.kind === "excalibur-game-content" &&
    Array.isArray(content.levels) &&
    content.levels.length
  ) {
    return deserializeWorldMaps(content);
  }
  return createLegacyWorldMaps();
}

function deserializeWorldMaps(content) {
  const tileCodes = {
    grass: TILE.GRASS,
    path: TILE.PATH,
    water: TILE.WATER,
    wood: TILE.WOOD,
    stone: TILE.STONE,
    flowers: TILE.FLOWERS,
  };
  const result = {};
  for (const level of content.levels) {
    if (!level || !level.world || !level.id) continue;
    const worldSpace = KozEngine.Project.projectAdapters.projectToWorldSpace(
      KozEngine.World.worldSpace.createWorldSpace,
      level.world,
    );
    const world = worldSpace.serialize();
    const metadata = world.meta || {};
    const objects = cloneContent(metadata.objects || []);
    // Buildings are solid by default, matching addBuilding() in legacy maps.
    // Explicit collider objects remain available for custom invisible geometry.
    const collisionObjects = objects
      .filter((object) => ["building", "collider"].includes(object.type))
      .map(
        (object, index) =>
          new KozEngine.Core.gameObject.GameObject(
            object.type,
            object.x * TILE_SIZE,
            object.y * TILE_SIZE,
            {
              id: object.id || `${level.id}-collider-${index}`,
              shape: "rect",
              width: (Number(object.w) || 1) * TILE_SIZE,
              height: (Number(object.h) || 1) * TILE_SIZE,
              tags: ["solid"],
              meta: { authoredObject: object },
            },
          ),
      );
    const collision = cloneGrid(
      metadata.collision,
      world.cols,
      world.rows,
      false,
    );
    // Counters are shop/inn service counters: the keeper stands behind them and
    // the player talks across. A full-tile block leaves the player a tile+radius
    // short of the keeper (~57px) — just past talk range. Collide only the back
    // half (the keeper's side) so the player can lean into the front and reach,
    // while still being blocked from walking behind the counter.
    objects
      .filter((object) => object.type === "counter")
      .forEach((object, index) => {
        const w = Number(object.w) || 1,
          h = Number(object.h) || 1;
        const backDepth = (h * TILE_SIZE) / 2;
        collisionObjects.push(
          new KozEngine.Core.gameObject.GameObject(
            "counter",
            object.x * TILE_SIZE,
            object.y * TILE_SIZE,
            {
              id: object.id || `${level.id}-counter-${index}`,
              shape: "rect",
              width: w * TILE_SIZE,
              height: backDepth,
              tags: ["solid"],
              meta: { authoredObject: object },
            },
          ),
        );
        // Clear the counter's own tiles from the grid so the front half is walkable.
        for (let ty = object.y; ty < object.y + h; ty++) {
          for (let tx = object.x; tx < object.x + w; tx++) {
            if (collision[ty]?.[tx] !== undefined) collision[ty][tx] = false;
          }
        }
      });
    const map = {
      id: level.id,
      name: level.name || level.id,
      width: world.cols,
      height: world.rows,
      ground: (world.grid || []).map((row) =>
        row.map((tile) => tileCodes[tile] ?? TILE.GRASS),
      ),
      collision,
      objects,
      collisionObjects,
      spawns: cloneContent(metadata.spawns || {}),
      npcs: (world.elements || [])
        .filter((element) => element && element.kind === "npc")
        .map(deserializeNpcElement),
      worldSpace,
    };
    result[map.id] = map;
  }
  return result;
}

function deserializeNpcElement(element) {
  const authored = element.npc || {};
  const tileX = Number.isFinite(element.x) ? element.x : authored.x || 0;
  const tileY = Number.isFinite(element.y) ? element.y : authored.y || 0;
  const schedule = authored.schedule || {};
  return {
    type: "npc",
    id: authored.id || `npc-${element.id}`,
    name: authored.name || "NPC",
    x: (tileX + 0.5) * TILE_SIZE,
    y: (tileY + 0.5) * TILE_SIZE,
    color: authored.color || "#caa350",
    route: (authored.route || []).map((point) => ({
      x: (point.x + 0.5) * TILE_SIZE,
      y: (point.y + 0.5) * TILE_SIZE,
    })),
    routeIndex: 0,
    direction: authored.direction || "down",
    walkTime: 0,
    sprite: authored.sprite || "hero",
    portrait: authored.portrait || authored.sprite || "hero",
    active: [Number(schedule.start ?? 0), Number(schedule.end ?? 24)],
    availability:
      authored.availability && typeof authored.availability === "object"
        ? cloneContent(authored.availability)
        : null,
    conditions: Array.isArray(authored.conditions)
      ? cloneContent(authored.conditions)
      : [],
    dialogueId: authored.dialogueId || null,
    dialogueRoutes: Array.isArray(authored.dialogueRoutes)
      ? cloneContent(authored.dialogueRoutes)
      : [],
    lines: Array.isArray(authored.lines) ? cloneContent(authored.lines) : [],
    role:
      authored.meta?.role ||
      (authored.tags || []).find((tag) => tag === "mira") ||
      null,
  };
}

function buildDialogueLookup(content) {
  return Object.fromEntries(
    (content?.dialogues || [])
      .filter((entry) => entry?.id)
      .map((entry) => [entry.id, cloneContent(entry)]),
  );
}

function buildQuestLookup(content) {
  return Object.fromEntries(
    (content?.quests || [])
      .filter((entry) => entry?.id)
      .map((entry) => [entry.id, cloneContent(entry)]),
  );
}

function cloneGrid(source, width, height, fallback) {
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) =>
      Boolean(source?.[y]?.[x] ?? fallback),
    ),
  );
}

function cloneContent(value) {
  return JSON.parse(JSON.stringify(value));
}

function createLegacyWorldMaps() {
  const town = makeMap("town", "Oakvale", 64, 48);
  addBorder(town);
  paintRect(town, 0, 0, 10, town.height, TILE.WATER);
  solidRect(town, 0, 0, 10, town.height);
  paintRect(town, 0, 23, 15, 5, TILE.PATH);
  solidRect(town, 1, 23, 14, 5, false);
  paintRect(town, 29, 1, 6, 46, TILE.PATH);
  paintRect(town, 10, 23, 53, 5, TILE.PATH);
  paintRect(town, 25, 19, 14, 13, TILE.PATH);
  paintRect(town, 27, 21, 10, 9, TILE.STONE);

  addBuilding(town, {
    x: 15,
    y: 8,
    w: 9,
    h: 7,
    doorX: 19,
    name: "Mira's Cottage",
    targetMap: "cottage",
    color: "blue",
  });
  addBuilding(town, {
    x: 39,
    y: 7,
    w: 11,
    h: 9,
    doorX: 44,
    name: "The Silver Stag",
    targetMap: "inn",
    color: "red",
  });
  addBuilding(town, {
    x: 42,
    y: 32,
    w: 10,
    h: 8,
    doorX: 47,
    name: "Oakvale Goods",
    targetMap: "shop",
    color: "green",
  });
  addBuilding(town, {
    x: 14,
    y: 33,
    w: 9,
    h: 7,
    doorX: 18,
    name: "Old Mill",
    targetMap: "mill",
    color: "brown",
  });
  addBuilding(town, {
    x: 54,
    y: 17,
    w: 8,
    h: 7,
    doorX: 58,
    name: "Town Hall",
    targetMap: "hall",
    color: "gold",
  });

  town.spawns.start = { x: 32, y: 34 };
  town.spawns.cottage = { x: 19, y: 15 };
  town.spawns.inn = { x: 44, y: 16 };
  town.spawns.shop = { x: 47, y: 40 };
  town.spawns.mill = { x: 18, y: 40 };
  town.spawns.hall = { x: 58, y: 24 };

  const treeSpots = [
    [12, 5],
    [14, 5],
    [26, 5],
    [37, 3],
    [53, 5],
    [57, 6],
    [60, 7],
    [12, 18],
    [16, 19],
    [21, 20],
    [49, 20],
    [52, 22],
    [12, 30],
    [25, 36],
    [28, 39],
    [36, 37],
    [39, 42],
    [54, 42],
    [58, 39],
    [61, 34],
  ];
  for (const [x, y] of treeSpots) {
    town.objects.push({ type: "tree", x, y });
    town.collision[y][x] = true;
  }
  for (let x = 11; x < 63; x += 3) {
    if (x < 27 || x > 37) {
      town.objects.push({ type: "flowers", x, y: 2 + (x % 2) });
      town.ground[2 + (x % 2)][x] = TILE.FLOWERS;
    }
  }

  town.objects.push(
    {
      type: "sign",
      x: 13,
      y: 25,
      label: "Read sign",
      text: "OAKVALE — River Road west • Market east • Mind the geese.",
    },
    {
      type: "sign",
      x: 40,
      y: 28,
      label: "Read notice",
      text: "NOTICE: Moonflowers bloom beside running water. The apothecary pays well for them.",
    },
    {
      type: "item",
      id: "moonflower",
      name: "Moonflower",
      x: 11,
      y: 18,
      label: "Pick Moonflower",
    },
    { type: "chest", id: "town_chest", x: 60, y: 29, label: "Open chest" },
  );

  town.npcs = [
    createNpc(
      "mira-town",
      "Mira",
      31,
      22,
      "#a86bd1",
      [
        [31, 22],
        [35, 22],
        [35, 28],
        [29, 28],
      ],
      { active: [6, 20], role: "mira" },
    ),
    createNpc(
      "guard",
      "Rowan",
      27,
      24,
      "#6e88b8",
      [
        [27, 24],
        [27, 29],
      ],
      {
        active: [0, 24],
        lines: ["Evening or morning, Oakvale's gate stays watched."],
      },
    ),
    createNpc(
      "fisher",
      "Old Finn",
      12,
      25,
      "#c58b52",
      [
        [12, 25],
        [13, 25],
      ],
      {
        active: [5, 19],
        lines: ["The river remembers every storm. Fish do too, I reckon."],
      },
    ),
    createNpc(
      "child",
      "Pip",
      37,
      25,
      "#e0a64b",
      [
        [37, 25],
        [39, 28],
        [36, 30],
        [33, 27],
      ],
      {
        active: [8, 20],
        lines: ["Race you around the fountain! ...No? Maybe tomorrow."],
      },
    ),
    createNpc(
      "merchant",
      "Tamsin",
      45,
      29,
      "#55a979",
      [
        [45, 29],
        [49, 29],
      ],
      {
        active: [7, 18],
        lines: [
          "Fresh bread, lamp oil, and adventuring supplies—once the shop opens properly.",
        ],
      },
    ),
    createNpc(
      "bard",
      "Elian",
      34,
      20,
      "#d86f7b",
      [
        [34, 20],
        [38, 20],
      ],
      {
        active: [17, 24],
        lines: ["At sunset, even a small town has an epic hiding in it."],
      },
    ),
  ];

  const cottage = createInterior("cottage", "Mira's Cottage");
  cottage.objects.push({
    type: "chest",
    id: "cottage_chest",
    x: 3,
    y: 3,
    label: "Open chest",
  });
  cottage.npcs.push(
    createNpc(
      "mira-home",
      "Mira",
      7,
      5,
      "#a86bd1",
      [
        [7, 5],
        [10, 5],
      ],
      { active: [20, 6], role: "mira" },
    ),
  );

  const inn = createInterior("inn", "The Silver Stag");
  placeCounter(inn, { x: 3, y: 3, w: 8, h: 1 });
  inn.npcs.push(
    createNpc("innkeeper", "Bram", 7, 2, "#bb6948", [], {
      active: [0, 24],
      lines: [
        "A room is ten gold. The first story is free.",
        "They say Excalibur was last seen beyond the northern ridge.",
      ],
    }),
  );

  const shop = createInterior("shop", "Oakvale Goods", TILE.STONE);
  placeCounter(shop, { x: 3, y: 3, w: 9, h: 1 });
  shop.npcs.push(
    createNpc("shopkeep", "Tamsin", 7, 2, "#55a979", [], {
      active: [0, 24],
      lines: [
        "The shelves are still being stocked. Come back after the next caravan.",
      ],
    }),
  );

  const mill = createInterior("mill", "Old Mill");
  mill.objects.push({
    type: "sign",
    x: 4,
    y: 4,
    label: "Inspect machinery",
    text: "The ancient millstone is covered in sword-shaped markings.",
  });

  const hall = createInterior("hall", "Town Hall", TILE.STONE);
  hall.npcs.push(
    createNpc(
      "mayor",
      "Mayor Aldren",
      8,
      4,
      "#d1af5b",
      [
        [8, 4],
        [10, 4],
      ],
      {
        active: [0, 24],
        lines: [
          "Oakvale needs people willing to help, not merely heroes chasing legends.",
        ],
      },
    ),
  );

  return { town, cottage, inn, shop, mill, hall };
}

function createNpc(id, name, tx, ty, color, route, extra = {}) {
  return {
    type: "npc",
    id,
    name,
    x: (tx + 0.5) * TILE_SIZE,
    y: (ty + 0.5) * TILE_SIZE,
    color,
    route: route.map(([x, y]) => ({
      x: (x + 0.5) * TILE_SIZE,
      y: (y + 0.5) * TILE_SIZE,
    })),
    routeIndex: 0,
    direction: "down",
    walkTime: 0,
    sprite: npcSpriteForId(id),
    ...extra,
  };
}

function npcSpriteForId(id) {
  if (id.startsWith("mira") || id === "bard") return "herbalist";
  if (id === "guard" || id === "mayor") return "guard";
  if (["merchant", "shopkeep", "fisher", "innkeeper"].includes(id))
    return "merchant";
  return "hero";
}
