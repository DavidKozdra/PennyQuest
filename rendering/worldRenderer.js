// All p5 world presentation lives here; runtime state remains owned by the
// caller. Drawing helpers translate world coordinates through the shared camera.
function drawMenuBackdrop() {
  const time = millis() / 1000;
  const horizon = Math.floor(height * 0.43);

  background(12, 25, 38);
  noStroke();
  for (let y = 0; y < horizon; y += 8) {
    const amount = y / Math.max(horizon, 1);
    fill(lerpColor(color("#0b1828"), color("#426b72"), amount));
    rect(0, y, width, 8);
  }

  drawMenuHillLayer(horizon + 28, 18, time * 6, "#142f35");
  drawMenuHillLayer(horizon + 62, 30, time * 12, "#1b4038");

  const tileSize = Math.max(64, Math.min(96, Math.floor(width / 15)));
  const rowCount = Math.ceil((height - horizon) / tileSize) + 1;
  const columnCount = Math.ceil(width / tileSize) + 2;
  for (let row = 0; row < rowCount; row++) {
    const depth = row / Math.max(rowCount - 1, 1);
    const speed = 18 + depth * 62;
    const scroll = (time * speed) % tileSize;
    const y = horizon + row * tileSize;
    for (let column = -1; column < columnCount; column++) {
      const x = column * tileSize - scroll;
      const worldColumn = Math.floor(
        (column * tileSize + time * speed) / tileSize,
      );
      const flowers = menuBackdropHash(worldColumn, row) > 0.73;
      AtlasManager.draw(
        window,
        flowers ? "tile_flowers" : "tile_grass",
        x,
        y,
        tileSize + 1,
        tileSize + 1,
      );
    }
  }

  const heroSize = Math.max(150, Math.min(230, Math.floor(height * 0.25)));
  const heroX = width < 760 ? width * 0.18 : width * 0.25;
  const heroY = horizon + (height - horizon) * 0.47;
  const runFrame = Math.floor(time * 7) % 2;
  const bob = Math.sin(time * Math.PI * 7) * 4;
  fill(0, 0, 0, 65);
  ellipse(heroX, heroY + heroSize * 0.34, heroSize * 0.58, heroSize * 0.16);
  AtlasManager.draw(
    window,
    `hero_right_${runFrame}`,
    heroX - heroSize / 2,
    heroY - heroSize * 0.62 + bob,
    heroSize,
    heroSize,
  );

  const vignette = drawingContext.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.2,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.72,
  );
  vignette.addColorStop(0, "rgba(4, 8, 12, 0)");
  vignette.addColorStop(1, "rgba(4, 8, 12, .58)");
  drawingContext.fillStyle = vignette;
  rect(0, 0, width, height);
}

function drawMenuHillLayer(baseline, amplitude, scroll, hillColor) {
  fill(hillColor);
  beginShape();
  vertex(0, baseline + amplitude);
  for (let x = -80; x <= width + 80; x += 80) {
    const wave = Math.sin((x + scroll) * 0.009) * amplitude;
    vertex(x, baseline + wave);
  }
  vertex(width, height);
  vertex(0, height);
  endShape(CLOSE);
}

function menuBackdropHash(column, row) {
  const value = Math.sin(column * 127.1 + row * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function drawWorld() {
  const map = maps[currentMapId];
  background("#172331");
  const x0 = Math.max(0, Math.floor(camera.x / TILE_SIZE) - 1);
  const y0 = Math.max(0, Math.floor(camera.y / TILE_SIZE) - 1);
  const x1 = Math.min(
    map.width,
    Math.ceil((camera.x + width / worldZoom) / TILE_SIZE) + 1,
  );
  const y1 = Math.min(
    map.height,
    Math.ceil((camera.y + height / worldZoom) / TILE_SIZE) + 1,
  );
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) drawTile(map.ground[y][x], x, y);

  for (const obj of map.objects) {
    if (obj.type === "building") drawBuilding(obj);
    else if (obj.type === "rug" || obj.type === "counter") drawFurniture(obj);
  }
  const depth = [];
  for (const obj of map.objects)
    if (!["building", "rug", "counter", "door"].includes(obj.type))
      depth.push({ y: (obj.y + 1) * TILE_SIZE, obj });
  for (const n of map.npcs)
    if (isNpcAvailable(n)) depth.push({ y: n.y, npc: n });
  depth.push({ y: player.y, player: true });
  depth.sort((a, b) => a.y - b.y);
  for (const entry of depth) {
    if (entry.player) drawCharacter(player, "#d64f4f", true);
    else if (entry.npc) {
      drawCharacter(entry.npc, entry.npc.color, false);
      drawNpcMarker(entry.npc);
    } else drawObject(entry.obj);
  }
}

function sx(worldX) {
  return Math.round(worldX - camera.x);
}
function sy(worldY) {
  return Math.round(worldY - camera.y);
}

function drawTile(type, tx, ty) {
  const x = sx(tx * TILE_SIZE),
    y = sy(ty * TILE_SIZE);
  const frame =
    [
      "tile_grass",
      "tile_path",
      "tile_water",
      "tile_wood",
      "tile_stone",
      "tile_flowers",
    ][type] || "tile_grass";
  AtlasManager.draw(window, frame, x, y, TILE_SIZE, TILE_SIZE);
}

function drawBuilding(b) {
  const x = sx(b.x * TILE_SIZE),
    y = sy(b.y * TILE_SIZE),
    w = b.w * TILE_SIZE,
    h = b.h * TILE_SIZE;
  noStroke();
  fill(0, 0, 0, 45);
  rect(x + 7, y + 9, w, h, 5);
  for (let yy = 2; yy < b.h; yy++)
    for (let xx = 0; xx < b.w; xx++) {
      AtlasManager.draw(
        window,
        "building_wall",
        sx((b.x + xx) * TILE_SIZE),
        sy((b.y + yy) * TILE_SIZE),
        32,
        32,
      );
    }
  const roofFrame = `roof_${b.color || "brown"}`;
  for (let yy = 0; yy < 2; yy++)
    for (let xx = 0; xx < b.w; xx++) {
      AtlasManager.draw(
        window,
        roofFrame,
        sx((b.x + xx) * TILE_SIZE),
        sy((b.y + yy) * TILE_SIZE),
        32,
        32,
      );
    }
  const windowY = b.y + Math.min(3, b.h - 2);
  AtlasManager.draw(
    window,
    "building_window",
    sx((b.x + 1) * 32),
    sy(windowY * 32),
    32,
    32,
  );
  AtlasManager.draw(
    window,
    "building_window",
    sx((b.x + b.w - 2) * 32),
    sy(windowY * 32),
    32,
    32,
  );
  AtlasManager.draw(
    window,
    "building_door",
    sx(b.doorX * 32),
    sy((b.y + b.h - 1) * 32),
    32,
    32,
  );
  fill(255, 247, 218);
  textAlign(CENTER, TOP);
  textSize(11);
  stroke(30, 20, 15, 180);
  strokeWeight(3);
  text(b.name, x + w / 2, y + 8);
  noStroke();
}

function drawFurniture(o) {
  const x = sx(o.x * 32),
    y = sy(o.y * 32);
  if (o.type === "rug") {
    fill("#7f3942");
    rect(x, y, o.w * 32, o.h * 32, 5);
    stroke("#d3a657");
    noFill();
    rect(x + 5, y + 5, o.w * 32 - 10, o.h * 32 - 10, 4);
    noStroke();
  } else {
    fill("#5d3e29");
    rect(x, y, o.w * 32, o.h * 32);
    fill("#8b6440");
    rect(x, y, o.w * 32, 8);
  }
}

function drawObject(o) {
  if (o.id && collected.has(o.id)) return;
  const x = sx((o.x + 0.5) * 32),
    y = sy((o.y + 0.5) * 32);
  if (o.type === "tree")
    AtlasManager.draw(window, "object_tree", x - 24, y - 40, 48, 48);
  else if (o.type === "flowers")
    AtlasManager.draw(window, "object_flowers", x - 16, y - 16, 32, 32);
  else if (o.type === "sign")
    AtlasManager.draw(window, "object_sign", x - 16, y - 22, 32, 32);
  else if (o.type === "item") {
    const bob = Math.sin(frameCount * 0.08) * 2;
    AtlasManager.draw(
      window,
      itemDefinition(o.itemId, o.name).sprite,
      x - 16,
      y - 20 + bob,
      32,
      32,
    );
  } else if (o.type === "chest")
    AtlasManager.draw(window, "object_chest", x - 16, y - 18, 32, 32);
}

function drawCharacter(e, color, isPlayer) {
  const x = sx(e.x),
    y = sy(e.y);
  const walking = isPlayer ? e.moving : Boolean(e.moving || e.route?.length);
  const frameIndex = walking ? Math.floor(e.walkTime || 0) % 2 : 0;
  const sprite = isPlayer ? "hero" : e.sprite || "hero";
  const direction = ["down", "left", "right", "up"].includes(e.direction)
    ? e.direction
    : "down";
  const frameName = `${sprite}_${direction}_${frameIndex}`;
  noStroke();
  fill(0, 0, 0, 45);
  ellipse(x, y + 12, 21, 7);
  AtlasManager.draw(window, frameName, x - 16, y - 20, 32, 32);
}

function drawNpcMarker(npc) {
  if (typeof npcMarkerState !== "function") return;
  const marker = npcMarkerState(npc);
  if (!marker.quest && !marker.gift) return;
  const x = sx(npc.x),
    y = sy(npc.y) - 38;
  if (marker.quest) {
    noStroke();
    fill("#f1c84b");
    ellipse(x - (marker.gift ? 10 : 0), y, 18, 18);
    fill("#1a1206");
    textAlign(CENTER, CENTER);
    textSize(15);
    text("!", x - (marker.gift ? 10 : 0), y - 1);
  }
  if (marker.gift) {
    const gx = x + (marker.quest ? 12 : 0);
    fill(5, 9, 15, 185);
    noStroke();
    rect(gx - 10, y - 10, 20, 20, 5);
    AtlasManager.draw(
      window,
      itemDefinition(marker.giftSprite, "Gift").sprite,
      gx - 9,
      y - 11,
      18,
      18,
    );
  }
}

function renderDayNightOverlay(timeRadians) {
  const hour = (timeRadians / (Math.PI * 2)) * 24;
  let darkness = 0;
  if (hour < 5 || hour >= 21) darkness = 145;
  else if (hour < 7) darkness = map(hour, 5, 7, 145, 0);
  else if (hour >= 18) darkness = map(hour, 18, 21, 0, 145);
  if (darkness > 0) {
    noStroke();
    fill(10, 18, 54, darkness);
    rect(0, 0, width, height);
  }
  if ((hour >= 5 && hour < 7) || (hour >= 18 && hour < 20)) {
    const alpha =
      hour < 7
        ? Math.sin(map(hour, 5, 7, 0, Math.PI)) * 35
        : Math.sin(map(hour, 18, 20, 0, Math.PI)) * 35;
    fill(235, 112, 45, alpha);
    rect(0, 0, width, height);
  }
}

function drawHud() {
  const map = maps[currentMapId];
  noStroke();
  fill(8, 13, 21, 205);
  rect(12, 12, 245, 62, 9);
  stroke(202, 163, 80, 180);
  noFill();
  rect(12, 12, 245, 62, 9);
  noStroke();
  fill("#f1dfb0");
  textAlign(LEFT, TOP);
  textSize(18);
  text(
    `Day ${dayNight.getDaysElapsed() + 1}  •  ${dayNight.getTimeString()}`,
    26,
    22,
  );
  fill("#b9aa87");
  textSize(13);
  text(
    `${dayNight.getDayOfWeek()}  •  ${dayNight.getSeason()}  •  ${map.name}`,
    26,
    49,
  );
  fill(8, 13, 21, 195);
  rect(width - 168, 12, 156, 54, 9);
  fill("#f1dfb0");
  textAlign(RIGHT, TOP);
  textSize(15);
  text(`${player.gold} gold`, width - 26, 22);
  fill("#b9aa87");
  textSize(12);
  text("E interact  •  I bag", width - 26, 44);
  const quest = questText();
  if (quest) {
    textAlign(LEFT, BOTTOM);
    textSize(13);
    const tw = Math.min(430, textWidth(quest) + 28);
    fill(8, 13, 21, 190);
    rect(12, height - 48, tw, 36, 8);
    fill("#efd589");
    text(quest, 26, height - 24);
  }
}

function questText() {
  if (authoredObjective) return authoredObjective;
  const active = Object.values(questLog || {}).find(
    (entry) => entry?.state === "active",
  );
  if (active) {
    const definition = questDefinition(active.id);
    const objective = questObjective(definition, active.stageId);
    if (objective?.type === "bringItems") {
      const amount = Math.max(1, Math.floor(Number(objective.amount)) || 1);
      const item = itemDefinition(objective.itemId, "Item");
      const target = questNpcName(objective);
      if (objective.itemId && player.hasItem(objective.itemId, amount))
        return `Quest: Bring ${item.name} to ${target}`;
    }
    return `Quest: ${active.objective || definition?.description || definition?.name || active.id}`;
  }
  const complete = Object.values(questLog || {}).find(
    (entry) => entry?.state === "complete",
  );
  if (complete)
    return `Quest complete: ${questDefinition(complete.id)?.name || complete.id}`;
  return "";
}

function questNpcName(objective) {
  const npcId = objective?.npcId || objective?.npcIds?.[0] || "";
  for (const map of Object.values(maps || {})) {
    const npc = (map.npcs || []).find((entry) => entry.id === npcId);
    if (npc) return npc.name || npc.id;
  }
  return "the target";
}

function drawInteractionPrompt(target) {
  const worldX =
    target.type === "npc" ? target.x : (target.x + 0.5) * TILE_SIZE;
  const worldY =
    target.type === "npc" ? target.y : (target.y + 0.5) * TILE_SIZE;
  const label =
    target.label ||
    (["door", "transition"].includes(target.type)
      ? `Travel to ${maps[target.targetMap]?.name || target.targetMap || "destination"}`
      : `Talk to ${target.name}`);
  textSize(13);
  const promptWidth = textWidth(label) + 54;
  const x = sx(worldX),
    y = sy(worldY) - 42;
  noStroke();
  fill(5, 9, 15, 225);
  rectMode(CENTER);
  rect(x, y, promptWidth, 28, 8);
  rectMode(CORNER);
  fill("#e8bd59");
  ellipse(x - promptWidth / 2 + 17, y, 20, 20);
  fill("#19202b");
  textAlign(CENTER, CENTER);
  text("E", x - promptWidth / 2 + 17, y - 1);
  fill("#f3e7ca");
  textAlign(LEFT, CENTER);
  text(label, x - promptWidth / 2 + 34, y - 1);
}

function drawDialogue() {
  const snapshot = dialogue.getSnapshot();
  if (!snapshot.active) return;
  const choices = snapshot.choices || [];
  const panelWidth = Math.min(760, width - 40),
    panelHeight = 142 + choices.length * 34;
  const x = (width - panelWidth) / 2,
    y = height - panelHeight - 28;
  noStroke();
  fill(6, 10, 17, 235);
  rect(x, y, panelWidth, panelHeight, 12);
  stroke(202, 163, 80);
  strokeWeight(2);
  noFill();
  rect(x, y, panelWidth, panelHeight, 12);
  noStroke();
  const portraitWidth = snapshot.portrait ? 92 : 0;
  if (snapshot.portrait) {
    fill(18, 26, 36, 245);
    rect(x + 18, y + 18, 76, 92, 7);
    const portraitFrame = AtlasManager.has(snapshot.portrait)
      ? snapshot.portrait
      : `${snapshot.portrait}_down_0`;
    AtlasManager.draw(window, portraitFrame, x + 24, y + 22, 64, 64);
  }
  const textX = x + 26 + portraitWidth;
  fill("#e7bd62");
  textAlign(LEFT, TOP);
  textSize(18);
  text(snapshot.speaker || "Oakvale", textX, y + 20);
  fill("#f3ead8");
  textSize(17);
  textLeading(25);
  text(
    snapshot.visibleText,
    textX,
    y + 52,
    panelWidth - 52 - portraitWidth,
    64,
  );
  choices.forEach((choice, index) => {
    const cy = y + 116 + index * 34;
    fill(26, 34, 43, snapshot.choicesAvailable ? 245 : 150);
    stroke(202, 163, 80, snapshot.choicesAvailable ? 150 : 60);
    rect(textX, cy, panelWidth - (textX - x) - 22, 27, 5);
    noStroke();
    fill(snapshot.choicesAvailable ? "#f3ead8" : "#867f71");
    textAlign(LEFT, CENTER);
    textSize(14);
    text(`${index + 1}. ${choice.label}`, textX + 10, cy + 13);
  });
  fill("#9e9279");
  textAlign(RIGHT, BOTTOM);
  textSize(12);
  const prompt = choices.length
    ? snapshot.choicesAvailable
      ? "Choose an answer"
      : "E / SPACE to reveal, then choose"
    : snapshot.isFullyTyped
      ? "E / SPACE to continue"
      : "E / SPACE to reveal";
  text(prompt, x + panelWidth - 22, y + panelHeight - 14);
}

function dialogueChoiceAt(px, py) {
  const snapshot = dialogue.getSnapshot();
  const choices = snapshot.choices || [];
  if (!choices.length) return -1;
  const panelWidth = Math.min(760, width - 40),
    panelHeight = 142 + choices.length * 34;
  const x = (width - panelWidth) / 2,
    y = height - panelHeight - 28;
  const textX = x + 26 + (snapshot.portrait ? 92 : 0);
  return choices.findIndex(
    (_choice, index) =>
      px >= textX &&
      px <= x + panelWidth - 22 &&
      py >= y + 116 + index * 34 &&
      py <= y + 143 + index * 34,
  );
}

function drawCutsceneStatus() {
  const snapshot = cutsceneRunner?.getSnapshot();
  if (!snapshot?.active) return;
  fill(5, 9, 15, 190);
  noStroke();
  rect(width - 190, 78, 178, 32, 7);
  fill("#d7c291");
  textAlign(RIGHT, CENTER);
  textSize(12);
  text(snapshot.skippable ? "ESC skip cutscene" : "Cutscene", width - 24, 94);
}

function showToast(message, tone = "normal") {
  const type =
    tone === "gold" ? "success" : tone === "error" ? "error" : "info";
  notificationManager?.log(String(message), type, 2600);
  if (gameAudioContext && tone === "gold") playSound("notification");
}

// Maps an inventory item's display name to an atlas frame in the items sheet.
function itemDefinition(itemId, fallbackName) {
  const direct = itemRegistry?.get(itemId);
  if (direct) return Object.assign({ id: itemId }, direct);
  const named = itemRegistry
    ?.entries()
    .find((entry) => entry[1]?.name === fallbackName);
  if (named) return Object.assign({ id: named[0] }, named[1]);
  return {
    id: itemId || "item_moonflower",
    name: fallbackName || "Item",
    sprite: itemId || "item_moonflower",
  };
}
function itemSpriteFor(name) {
  return itemDefinition(null, name).sprite || "item_moonflower";
}

// Item-pickup notification: slides in at the top-left with the item's sprite,
// separate from the centered toast so both can coexist.
function showItemNotification(
  name,
  label = "added to your bag",
  sprite = null,
) {
  itemNotificationQueue.push({
    name,
    label,
    sprite: sprite || itemSpriteFor(name),
  });
  activateNextItemNotification();
}

function activateNextItemNotification() {
  if (itemNotification || !itemNotificationQueue.length) return;
  const now = millis();
  itemNotification = Object.assign(itemNotificationQueue.shift(), {
    shownAt: now,
    until: now + 3000,
  });
}

function clearItemNotifications() {
  itemNotification = null;
  itemNotificationQueue.length = 0;
}

function drawItemNotification() {
  if (itemNotification && millis() >= itemNotification.until) {
    itemNotification = null;
    activateNextItemNotification();
  }
  if (!itemNotification) return;
  const n = itemNotification;
  const fadeIn = Math.min(1, (millis() - n.shownAt) / 220);
  const fadeOut = Math.min(1, (n.until - millis()) / 400);
  const alpha = Math.min(fadeIn, fadeOut);
  const slide = (1 - fadeIn) * -18;

  // Anchored below the day/time HUD panel (which ends near y=74).
  const panelX = 12 + slide,
    panelY = 84,
    panelH = 56,
    iconSize = 40,
    pad = 8;
  textSize(15);
  const titleWidth = textWidth(n.name);
  textSize(12);
  const labelWidth = textWidth(n.label);
  const panelW = pad + iconSize + 10 + Math.max(titleWidth, labelWidth) + 16;

  noStroke();
  fill(8, 13, 21, 215 * alpha);
  rect(panelX, panelY, panelW, panelH, 9);
  stroke(202, 163, 80, 180 * alpha);
  noFill();
  rect(panelX, panelY, panelW, panelH, 9);
  noStroke();

  // Icon tile background + item sprite.
  const iconX = panelX + pad,
    iconY = panelY + (panelH - iconSize) / 2;
  fill(20, 28, 40, 220 * alpha);
  rect(iconX, iconY, iconSize, iconSize, 6);
  push();
  drawingContext.globalAlpha = alpha;
  AtlasManager.draw(
    window,
    n.sprite,
    iconX + 4,
    iconY + 4,
    iconSize - 8,
    iconSize - 8,
  );
  pop();

  const textX = iconX + iconSize + 10;
  fill(241, 201, 103, 255 * alpha);
  textAlign(LEFT, TOP);
  textSize(15);
  text(n.name, textX, panelY + 12);
  fill(185, 170, 135, 255 * alpha);
  textSize(12);
  text(n.label, textX, panelY + 33);
}

// --- Debug overlays --------------------------------------------------------
// Toggled with F1, or ?debug=1. Draws the collision and interaction geometry
// the game actually uses: the shapes come from map.collision/collisionObjects,
// and the reach test comes from interactionReach(), the same function interact()
// uses. The picture therefore cannot drift from the behaviour.

let debugOverlaysEnabled = false;

function debugOverlaysActive() {
  return debugOverlaysEnabled;
}

/** Set without side effects — safe to call during init, before toasts exist. */
function setDebugOverlays(enabled) {
  debugOverlaysEnabled = Boolean(enabled);
  return debugOverlaysEnabled;
}

function toggleDebugOverlays() {
  setDebugOverlays(!debugOverlaysEnabled);
  if (typeof showToast === "function") {
    showToast(
      debugOverlaysEnabled ? "Debug overlays on" : "Debug overlays off",
      "location",
    );
  }
  return debugOverlaysEnabled;
}

function drawDebugOverlays() {
  const map = maps[currentMapId];
  if (!map || !player) return;
  push();
  drawCollisionTiles(map);
  drawCollisionObjects(map);
  drawInteractionDebug();
  pop();
  noStroke();
}

function drawCollisionTiles(map) {
  // Cull to the viewport, matching drawWorld().
  const x0 = Math.max(0, Math.floor(camera.x / TILE_SIZE) - 1);
  const y0 = Math.max(0, Math.floor(camera.y / TILE_SIZE) - 1);
  const x1 = Math.min(
    map.width,
    Math.ceil((camera.x + width / worldZoom) / TILE_SIZE) + 1,
  );
  const y1 = Math.min(
    map.height,
    Math.ceil((camera.y + height / worldZoom) / TILE_SIZE) + 1,
  );
  // Solid tiles are drawn over the finished world, so they need enough weight
  // to read against buildings and foliage.
  fill(226, 72, 72, 120);
  stroke(255, 120, 110, 190);
  strokeWeight(1);
  for (let ty = y0; ty < y1; ty++) {
    for (let tx = x0; tx < x1; tx++) {
      if (map.collision[ty] && map.collision[ty][tx]) {
        rect(sx(tx * TILE_SIZE), sy(ty * TILE_SIZE), TILE_SIZE, TILE_SIZE);
      }
    }
  }
  noStroke();
}

function drawCollisionObjects(map) {
  noFill();
  stroke(255, 128, 96, 225);
  strokeWeight(1.5);
  (map.collisionObjects || []).forEach(function drawSolid(object) {
    if (object.shape === "circle")
      circle(sx(object.x), sy(object.y), (object.radius || 0) * 2);
    else rect(sx(object.x), sy(object.y), object.width, object.height);
  });
  noStroke();
}

function drawInteractionDebug() {
  const px = sx(player.x);
  const py = sy(player.y);

  // The circle hitsSolid() probes with.
  noFill();
  stroke(120, 200, 255, 205);
  strokeWeight(1.5);
  circle(px, py, (player.radius || 9) * 2);

  // Interaction reach: max-distance ring, then the facing cone that gates it.
  stroke(210, 170, 80, 130);
  circle(px, py, INTERACT_MAX_DISTANCE * 2);

  const facing = FACING_VECTORS[player.direction] || FACING_VECTORS.down;
  const baseAngle = Math.atan2(facing[1], facing[0]);
  const halfAngle = Math.acos(INTERACT_MIN_DOT);
  fill(210, 170, 80, 38);
  stroke(210, 170, 80, 185);
  arc(
    px,
    py,
    INTERACT_MAX_DISTANCE * 2,
    INTERACT_MAX_DISTANCE * 2,
    baseAngle - halfAngle,
    baseAngle + halfAngle,
    PIE,
  );

  // Every candidate, coloured by whether E would actually reach it.
  interactionCandidates().forEach(function drawCandidate(target) {
    const reach = interactionReach(target);
    const tx = sx(reach.point.x);
    const ty = sy(reach.point.y);
    const selected = activeTarget === target;
    if (selected) stroke(120, 240, 150, 245);
    else if (reach.reachable) stroke(210, 190, 90, 215);
    else stroke(150, 150, 160, 105);
    strokeWeight(selected ? 2 : reach.reachable ? 1.5 : 1);
    noFill();
    circle(tx, ty, 16);
    if (reach.reachable) line(px, py, tx, ty);
  });
  strokeWeight(1);
  noStroke();
}

function drawDebugHud() {
  const target = activeTarget;
  const tile = `${Math.floor(player.x / TILE_SIZE)},${Math.floor(player.y / TILE_SIZE)}`;
  const lines = [
    "DEBUG OVERLAYS — F1 to hide",
    `map ${currentMapId}   tile ${tile}   facing ${player.direction}`,
    target
      ? `target: ${target.type} ${target.id || target.name || ""}`
      : "target: none (nothing in cone)",
  ];
  push();
  noStroke();
  fill(8, 13, 21, 215);
  rect(12, height - 76, 340, 64, 8);
  fill(210, 190, 120);
  textAlign(LEFT, TOP);
  textSize(11);
  lines.forEach(function drawLine(line, index) {
    text(line, 22, height - 68 + index * 17);
  });
  pop();
}
