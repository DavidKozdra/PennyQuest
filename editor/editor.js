// Browser-only authoring application for levels, dialogue, quests, cards, and
// world layout. The editor keeps a local draft and delegates durable writes to
// tools/editor-server.js, which enforces revision checks and backups.
(function startExcaliburEditor() {
  "use strict";

  const runtime = window.KozRuntime;
  if (!runtime)
    throw new Error(
      "KozRuntime did not initialize. Serve editor.html from the repository root.",
    );

  const npcApi = runtime.resolve("World.npcAuthoring");
  const dialogueApi = runtime.resolve("Narrative.dialogueGraph");
  const cutsceneApi = runtime.resolve("Narrative.cutsceneSequence");
  const projectSchema = runtime.resolve("Project.projectSchema");
  const projectAdapters = runtime.resolve("Project.projectAdapters");
  const contentValidator = runtime.resolve("Project.contentValidator");
  const contentReferences = runtime.resolve("Project.contentReferences");
  const questModel = runtime.resolve("Narrative.questModel");
  const ruleSchema = runtime.resolve("Events.ruleSchema");
  const cardSchema = runtime.resolve("Card.cardSchema");
  const cardModel = runtime.resolve("Card.cardModel");
  const deckModel = runtime.resolve("Card.deckModel");
  const cardValidator = runtime.resolve("Card.cardValidator");
  const itemRegistry = window.ExcaliburItemCatalog.createRegistry(
    runtime.resolve("Items.itemFactory"),
  );
  const canvas = document.querySelector("#levelCanvas");
  const context = canvas.getContext("2d");
  context.imageSmoothingEnabled = false;

  const TILE_PIXELS = 32;
  const terrainFrames = {
    grass: [0, 0],
    path: [32, 0],
    water: [64, 0],
    wood: [0, 32],
    stone: [32, 32],
    flowers: [64, 32],
  };
  const spriteColumns = { hero: 0, herbalist: 64, guard: 128, merchant: 192 };
  // Object types the game understands, with the editable fields each carries.
  // "size" adds w/h, and the listed keys become text/number inputs in the inspector.
  const OBJECT_SCHEMA = {
    building: {
      size: true,
      fields: ["name", "doorX", "targetMap", "color"],
      defaults: {
        w: 6,
        h: 5,
        doorX: 0,
        name: "Building",
        targetMap: "",
        color: "blue",
      },
    },
    door: {
      size: false,
      fields: ["targetMap", "sceneTransitionId"],
      defaults: { targetMap: "", sceneTransitionId: "" },
    },
    transition: {
      size: true,
      fields: [
        "onCollide",
        "label",
        "targetMap",
        "targetSpawn",
        "sceneTransitionId",
      ],
      defaults: {
        w: 1,
        h: 1,
        onCollide: true,
        label: "Travel",
        targetMap: "",
        targetSpawn: "entrance",
        sceneTransitionId: "",
      },
    },
    collider: {
      size: true,
      fields: ["label"],
      defaults: { w: 1, h: 1, label: "Boundary" },
    },
    cutsceneTrigger: {
      size: true,
      fields: ["onCollide", "label", "cutsceneId"],
      defaults: {
        w: 1,
        h: 1,
        onCollide: true,
        label: "Start cutscene",
        cutsceneId: "",
      },
    },
    sign: {
      size: false,
      fields: ["label", "text"],
      defaults: { label: "Read sign", text: "" },
    },
    item: {
      size: false,
      fields: ["id", "itemId", "amount", "label"],
      defaults: {
        id: "item",
        itemId: "item_moonflower",
        amount: 1,
        label: "Pick up",
      },
    },
    chest: {
      size: false,
      fields: ["id", "label"],
      defaults: {
        id: "chest",
        label: "Open chest",
        contents: [{ itemId: "item_tonic", amount: 1 }],
      },
    },
    tree: { size: false, fields: [], defaults: {} },
    flowers: { size: false, fields: [], defaults: {} },
    rug: { size: true, fields: [], defaults: { w: 3, h: 2 } },
    counter: { size: true, fields: [], defaults: { w: 4, h: 1 } },
  };
  const OBJECT_LONG_FIELDS = new Set(["text"]);
  const OBJECT_NUMBER_FIELDS = new Set(["doorX", "w", "h", "amount"]);
  const OBJECT_BOOLEAN_FIELDS = new Set(["onCollide"]);
  // Fields that pick another level id / a spawn within it: rendered as searchable
  // datalist inputs instead of free text (see renderObjectFields).
  const OBJECT_LEVEL_FIELDS = new Set(["targetMap"]);
  const OBJECT_SPAWN_FIELDS = new Set(["targetSpawn"]);
  const OBJECT_TRANSITION_FIELDS = new Set(["sceneTransitionId"]);
  const OBJECT_CUTSCENE_FIELDS = new Set(["cutsceneId"]);
  const tileImage = loadImage("assets/images/tiles.png");
  const characterImage = loadImage("assets/images/characters-v2.png");

  // Shared sprite atlases, drawn to the editor's 2D context via AtlasManager so
  // the map renders with the exact frames the game uses. Registration is async;
  // `atlasesReady` gates sprite drawing (with a placeholder fallback until then).
  const AtlasManager =
    window.AtlasManager || runtime.resolve("Assets.atlasHelper").AtlasManager;
  const ATLAS_SOURCES = [
    {
      name: "tiles",
      image: "assets/images/tiles.png",
      data: "assets/images/tiles.json",
    },
    {
      name: "items",
      image: "assets/images/items.png",
      data: "assets/images/items.json",
    },
    {
      name: "buildings",
      image: "assets/images/buildings.png",
      data: "assets/images/buildings.json",
    },
    {
      name: "characters",
      image: "assets/images/characters-v2.png",
      data: "assets/images/characters.json",
    },
  ];
  // Frame chosen to represent each terrain brush / object type on tool buttons
  // and list rows. NPC sprites use `${sprite}_down_0`.
  const TERRAIN_TILE_FRAMES = {
    grass: "tile_grass",
    path: "tile_path",
    water: "tile_water",
    wood: "tile_wood",
    stone: "tile_stone",
    flowers: "tile_flowers",
  };
  const OBJECT_ICON_FRAMES = {
    building: "roof_blue",
    door: "building_door",
    sign: "object_sign",
    transition: "building_door",
    collider: "tile_stone",
    cutsceneTrigger: "tile_path",
    item: "item_moonflower",
    chest: "object_chest",
    tree: "object_tree",
    flowers: "object_flowers",
    rug: "tile_wood",
    counter: "tile_wood",
  };
  const OBJECT_GROUP_LABELS = {
    building: "Buildings",
    door: "Doors",
    transition: "Transitions",
    collider: "Colliders",
    cutsceneTrigger: "Cutscene Triggers",
    sign: "Signs",
    item: "Items",
    chest: "Chests",
    tree: "Trees",
    flowers: "Flowers",
    rug: "Rugs",
    counter: "Counters",
  };
  let atlasesReady = false;
  const itemOptions = itemRegistry.entries().map(([id, item]) => ({
    value: id,
    label: item.name,
    sprite: item.sprite,
    category: item.category || "Other",
    baseValue: Number(item.baseValue) || 0,
    weight: Number(item.weight) || 0,
    rarity: Number(item.rarity) || 1,
    tags:
      item.tags instanceof Set
        ? Array.from(item.tags)
        : Array.isArray(item.tags)
          ? item.tags
          : [],
    displayLabel: `${item.name} · ${item.category || "Item"} · ${item.baseValue || 0} value`,
  }));

  let world;
  let worldEditor;
  let activeTool = "grass";
  let activeInspectorTab = "level";
  let painting = false;
  let lastTile = null;
  let selectedNpcElementId = null;
  let selectedObjectIndex = -1;
  let pendingObjectType = null;
  // Multi-selection: array of { kind:"object"|"npc", index?:number, id?:number }.
  // selectedObjectIndex / selectedNpcElementId mirror the PRIMARY (last) entry so
  // the single-select inspector, delete, and highlight code keep working.
  let selection = [];
  // Active drag with the Select / Move tool. `mode` is "move" (drag entities) or
  // "marquee" (rubber-band). `grabDX/grabDY` keep the pointer's tile offset;
  // `moved` distinguishes a drag from a plain click.
  let drag = null;
  // Route-drawing mode for the visual NPC path tool (see path tool section).
  let routeDraw = null;
  let routePainting = false;
  let lastRouteTile = null;
  let startMarkerDrag = null;
  let dialogues = new Map();
  let sceneTransitions = [];
  let activeSceneTransitionId = null;
  let cutscenes = [];
  let activeCutsceneId = null;
  let activeQuestId = null;
  let activeStageId = null;
  let activeCardId = null;
  let activeDeckId = null;
  let cardEffectsDraft = [];
  let cardCostDraft = {};
  let cardStatsDraft = {};
  let activeDialogueId = "intro";
  let fileHandle = null;
  let dirty = false;
  let serverAvailable = false;
  let currentServerLevelId = null;
  let staticGameContent = null;
  const LEVEL_LIBRARY_PAGE_SIZE = 12;
  const LEVEL_FAVORITES_KEY = "excalibur_editor_level_favorites";
  const LEVEL_RECENTS_KEY = "excalibur_editor_level_recents";
  let levelLibraryPage = 1;
  let levelLibraryPickTarget = null;
  let worldMapEditorPan = { x: 80, y: 60 };
  let worldMapEditorDrag = null;
  let editorViewPan = { x: 0, y: 0 };
  let editorPanDrag = null;
  let editorSpacePan = false;
  let npcDialogueRoutes = [];
  let npcAvailabilityConditions = [];
  let debugOverlaysEnabled = false;
  const ITEM_LIBRARY_PAGE_SIZE = 12;
  const ITEM_FAVORITES_KEY = "excalibur_editor_item_favorites";
  let itemLibraryPage = 1;
  let itemLibraryPickTarget = null;
  const editorTabId =
    window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
  const contentChannel =
    typeof BroadcastChannel === "function"
      ? new BroadcastChannel("excalibur-editor-content")
      : null;
  const CONFLICT_RECOVERY_KEY = "excalibur_editor_conflict_recovery";
  let remoteContentVersion = null;

  createBlankProject(false);
  bindEvents();
  loadAtlases();
  bindContentSync();
  byId("downloadRecoveryButton").hidden = !localStorage.getItem(
    CONFLICT_RECOVERY_KEY,
  );
  initializeEditor();

  function byId(id) {
    return document.getElementById(id);
  }

  async function initializeEditor() {
    try {
      await connectEditorServer();
    } finally {
      byId("editorLoading").hidden = true;
      requestAnimationFrame(renderLoop);
    }
  }

  function loadImage(source) {
    const image = new Image();
    image.src = source;
    image.addEventListener("load", drawLevel);
    return image;
  }

  // Load and register the shared atlases, then refresh sprite-backed UI. Uses raw
  // Image + fetched JSON — AtlasManager.drawCtx/createDOMCanvas accept a plain
  // Image, so no p5 is needed here.
  function loadAtlases() {
    Promise.all(
      ATLAS_SOURCES.map(function loadOne(source) {
        const image = new Image();
        const imageReady = new Promise(function await(resolve) {
          image.addEventListener("load", () => resolve());
          image.addEventListener("error", () => resolve()); // don't block the editor on a missing asset
        });
        image.src = source.image;
        const dataReady = fetch(source.data)
          .then((r) => r.json())
          .catch(() => null);
        return Promise.all([imageReady, dataReady]).then(function register([
          ,
          data,
        ]) {
          if (data && data.frames && data.meta) {
            AtlasManager.register(source.name, image, data);
          }
        });
      }),
    ).then(function done() {
      atlasesReady = AtlasManager.has("tile_grass");
      decorateToolButtons();
      updateNpcSpritePreview();
      renderObjectList();
      const selectedObject = worldObjects()[selectedObjectIndex];
      if (selectedObject && ["item", "chest"].includes(selectedObject.type))
        renderObjectFields(selectedObject.type, selectedObject);
      renderNpcList();
      renderLevelItems();
      drawLevel();
    });
  }

  function itemNameForId(itemId) {
    return itemRegistry.get(itemId)?.name || String(itemId || "Item");
  }

  function itemIdForName(name) {
    return (
      itemRegistry.entries().find((entry) => entry[1]?.name === name)?.[0] ||
      "item_moonflower"
    );
  }

  function itemSpriteForId(itemId) {
    return itemRegistry.get(itemId)?.sprite || itemId || "item_moonflower";
  }

  // Returns a small crisp icon canvas for a frame, or null if unavailable.
  function frameIcon(frameName, size = 20) {
    if (!atlasesReady || !frameName || !AtlasManager.has(frameName))
      return null;
    const icon = AtlasManager.createDOMCanvas(frameName, size);
    if (icon) icon.classList.add("tool-icon");
    return icon;
  }

  // Prepend a sprite thumbnail to each terrain/object tool button and set the NPC
  // preview. Idempotent — safe to call again after atlases (re)load.
  function decorateToolButtons() {
    if (!atlasesReady) return;
    document
      .querySelectorAll("#terrainTools .tool")
      .forEach(function decorate(button) {
        const frame = TERRAIN_TILE_FRAMES[button.dataset.tool];
        applyButtonIcon(button, frame);
      });
    document
      .querySelectorAll("#objectTools .tool")
      .forEach(function decorate(button) {
        const frame = OBJECT_ICON_FRAMES[button.dataset.object];
        applyButtonIcon(button, frame);
      });
  }

  function applyButtonIcon(button, frameName) {
    button.querySelector(".tool-icon")?.remove();
    const icon = frameIcon(frameName, 18);
    if (icon) button.prepend(icon);
  }

  function updateNpcSpritePreview() {
    const host = byId("npcSpritePreview");
    if (!host) return;
    host.replaceChildren();
    const icon = frameIcon(`${byId("npcSprite").value || "hero"}_down_0`, 24);
    if (icon) host.appendChild(icon);
  }

  function createBlankProject(updateUi = true) {
    world = runtime.createWorldSpace({
      cols: 32,
      rows: 24,
      defaultCell: "grass",
      meta: { spawns: { start: { x: 4, y: 4 }, entrance: { x: 4, y: 4 } } },
    });
    worldEditor = runtime.createWorldEditor({ world: world });
    dialogues = new Map();
    const intro = runtime.createDialogueGraph({
      id: "intro",
      name: "Introduction",
      nodes: [
        {
          id: "start",
          speaker: "Guide",
          text: "Welcome, traveler.",
          nextId: null,
        },
      ],
    });
    dialogues.set(intro.id, intro);
    sceneTransitions = [];
    activeSceneTransitionId = null;
    cutscenes = [];
    activeCutsceneId = null;
    activeQuestId = null;
    activeDialogueId = intro.id;
    selectedNpcElementId = null;
    activeTool = "grass";
    resizeCanvas();
    if (updateUi) {
      currentServerLevelId = null;
      byId("levelId").value = "oakvale-editor";
      byId("levelName").value = "Oakvale Editor Level";
      byId("levelRegion").value = "";
      byId("levelType").value = "exterior";
      byId("levelTags").value = "";
      syncAllUi();
      markDirty("New project created");
    }
  }

  function bindEvents() {
    installStaticItemPicker("questItemId", "questItemPickerHost");
    installStaticItemPicker("questRewardItem", "questRewardItemPickerHost");
    document.querySelectorAll(".tab").forEach(function bindTab(button) {
      button.addEventListener("click", function switchTab() {
        activateTab(button.dataset.tab);
      });
    });
    byId("refreshProblemsButton").addEventListener("click", renderProblems);
    byId("debugOverlayToggle").addEventListener(
      "change",
      function toggleOverlay() {
        setDebugOverlays(byId("debugOverlayToggle").checked);
      },
    );
    document
      .querySelectorAll("#terrainTools .tool, #selectTools .tool")
      .forEach(function bindTool(button) {
        button.addEventListener("click", function chooseTool() {
          setTool(button.dataset.tool);
        });
      });
    document
      .querySelectorAll("#objectTools .tool")
      .forEach(function bindObjectTool(button) {
        button.addEventListener("click", function chooseObjectTool() {
          startPlacingObject(button.dataset.object);
        });
      });
    byId("inspectorViewSelect").addEventListener(
      "change",
      function changeInspectorView() {
        if (this.value === "level-items") showLevelItemsInspector();
        else activateTab(activeInspectorTab);
      },
    );
    byId("levelItemSearch").addEventListener("input", renderLevelItems);

    canvas.addEventListener("pointerdown", onCanvasPointerDown);
    canvas.addEventListener("pointermove", onCanvasPointerMove);
    canvas.addEventListener("pointerleave", endPaint);
    window.addEventListener("pointerup", endPaint);
    canvas.addEventListener("contextmenu", selectNpcAtPointer);
    byId("canvasScroll").addEventListener("pointerdown", beginEditorPan, true);
    byId("canvasScroll").addEventListener("pointermove", moveEditorPan);
    byId("canvasScroll").addEventListener("pointerup", endEditorPan);
    byId("canvasScroll").addEventListener("pointercancel", endEditorPan);
    byId("canvasScroll").addEventListener("wheel", onWorkspaceWheel, {
      passive: false,
    });

    byId("resizeLevelButton").addEventListener("click", resizeLevel);
    byId("placeStartButton").addEventListener("click", beginPlaceStart);
    byId("levelStartX").addEventListener("change", updateLevelStartFromFields);
    byId("levelStartY").addEventListener("change", updateLevelStartFromFields);
    byId("undoButton").addEventListener("click", function undo() {
      if (worldEditor.undo()) markDirty("Undo");
    });
    byId("redoButton").addEventListener("click", function redo() {
      if (worldEditor.redo()) markDirty("Redo");
    });
    byId("newLevelButton").addEventListener("click", createNewLevel);
    byId("deleteLevelButton").addEventListener("click", deleteCurrentLevel);
    byId("setActiveLevelButton").addEventListener(
      "click",
      setCurrentLevelActive,
    );
    byId("objectType").addEventListener("change", function typeChanged() {
      renderObjectFields(byId("objectType").value);
    });
    byId("objectInspector").addEventListener("submit", saveObjectForm);
    byId("objectFields").addEventListener(
      "change",
      function commitChangedObject() {
        if (selectedObjectIndex >= 0) commitObjectForm();
      },
    );
    byId("deleteObjectButton").addEventListener("click", deleteSelectedObject);
    byId("npcSprite").addEventListener("change", updateNpcSpritePreview);
    byId("npcDialogue").addEventListener(
      "change",
      function changeNpcDialogue() {
        updateNpcValidation();
        persistSelectedNpcDraft("NPC dialogue changed");
      },
    );
    byId("addNpcDialogueRouteButton").addEventListener(
      "click",
      addNpcDialogueRoute,
    );
    byId("drawRouteButton").addEventListener("click", toggleRouteDraw);
    byId("clearRouteButton").addEventListener("click", clearRoute);
    byId("newNpcButton").addEventListener("click", newNpc);
    byId("newQuestButton").addEventListener("click", newQuest);
    byId("questWorkspaceNewButton").addEventListener("click", newQuest);
    byId("questInspector").addEventListener("submit", saveQuestForm);
    byId("questInspector").addEventListener("input", renderQuestDraftWorkspace);
    byId("questInspector").addEventListener(
      "change",
      renderQuestDraftWorkspace,
    );
    byId("deleteQuestButton").addEventListener("click", deleteQuest);
    byId("addStageButton").addEventListener("click", newStage);
    byId("questObjectiveType").addEventListener(
      "change",
      updateQuestObjectiveFields,
    );
    byId("questDeadlineType").addEventListener(
      "change",
      updateQuestDeadlineFields,
    );
    byId("questRepeatable").addEventListener("change", updateQuestRepeatFields);
    byId("placeNpcButton").addEventListener("click", function placeNpc() {
      setTool("npc");
      setStatus("Click a tile to place this NPC");
    });
    byId("npcInspector").addEventListener("submit", saveNpcForm);
    byId("deleteNpcButton").addEventListener("click", deleteSelectedNpc);
    byId("newDialogueButton").addEventListener("click", newDialogue);
    byId("addDialogueNodeButton").addEventListener("click", addDialogueNode);
    byId("assignDialogueButton").addEventListener(
      "click",
      assignActiveDialogueToNpc,
    );
    byId("dialogueId").addEventListener("change", renameActiveDialogue);
    byId("dialogueName").addEventListener("input", updateDialogueName);
    byId("newSceneTransitionButton").addEventListener(
      "click",
      newSceneTransition,
    );
    byId("sceneTransitionInspector").addEventListener(
      "submit",
      saveSceneTransition,
    );
    byId("previewSceneTransitionButton").addEventListener(
      "click",
      previewSceneTransition,
    );
    byId("deleteSceneTransitionButton").addEventListener(
      "click",
      deleteSceneTransition,
    );
    byId("newCutsceneButton").addEventListener("click", newCutscene);
    byId("addCutsceneStepButton").addEventListener("click", addCutsceneStep);
    byId("saveCutsceneButton").addEventListener("click", saveCutsceneForm);
    byId("deleteCutsceneButton").addEventListener("click", deleteCutscene);
    byId("previewCutsceneButton").addEventListener("click", previewCutscene);
    byId("newProjectButton").addEventListener("click", function resetProject() {
      if (!dirty || window.confirm("Discard the current unsaved project?"))
        createBlankProject(true);
    });
    byId("openProjectButton").addEventListener("click", function openFile() {
      byId("projectFileInput").click();
    });
    byId("browseLevelsButton").addEventListener("click", openLevelLibrary);
    byId("worldMapButton").addEventListener("click", openWorldMapEditor);
    byId("closeWorldMapButton").addEventListener("click", closeWorldMapEditor);
    byId("worldMapDialog").addEventListener(
      "click",
      function closeMapBackdrop(event) {
        if (event.target === this) closeWorldMapEditor();
      },
    );
    byId("worldMapViewport").addEventListener(
      "pointerdown",
      beginWorldMapEditorPointer,
    );
    byId("worldMapViewport").addEventListener(
      "pointermove",
      moveWorldMapEditorPointer,
    );
    byId("worldMapViewport").addEventListener(
      "pointerup",
      endWorldMapEditorPointer,
    );
    byId("worldMapViewport").addEventListener(
      "pointercancel",
      endWorldMapEditorPointer,
    );
    byId("openLevelLibraryButton").addEventListener("click", openLevelLibrary);
    byId("browseLevelsPanelButton").addEventListener("click", openLevelLibrary);
    byId("newLevelFromLibraryButton").addEventListener(
      "click",
      function createFromLibrary() {
        closeLevelLibrary();
        createNewLevel();
      },
    );
    byId("closeLevelLibraryButton").addEventListener(
      "click",
      closeLevelLibrary,
    );
    byId("levelLibraryDialog").addEventListener(
      "click",
      function closeOnBackdrop(event) {
        if (event.target === this) closeLevelLibrary();
      },
    );
    byId("levelLibraryDialog").addEventListener(
      "close",
      function resetLibraryMode() {
        levelLibraryPickTarget = null;
      },
    );
    [
      "levelLibrarySearch",
      "levelLibraryRegion",
      "levelLibraryType",
      "levelLibrarySort",
      "levelLibraryFavoritesOnly",
    ].forEach(function bindLibraryControl(id) {
      byId(id).addEventListener(
        id === "levelLibrarySearch" ? "input" : "change",
        function updateLibrary() {
          levelLibraryPage = 1;
          renderLevelLibrary();
        },
      );
    });
    byId("levelLibraryPrevious").addEventListener(
      "click",
      function previousPage() {
        levelLibraryPage -= 1;
        renderLevelLibrary();
      },
    );
    byId("levelLibraryNext").addEventListener("click", function nextPage() {
      levelLibraryPage += 1;
      renderLevelLibrary();
    });
    byId("closeItemLibraryButton").addEventListener("click", closeItemLibrary);
    byId("itemLibraryDialog").addEventListener(
      "click",
      function closeItemBackdrop(event) {
        if (event.target === this) closeItemLibrary();
      },
    );
    byId("itemLibraryDialog").addEventListener(
      "close",
      function resetItemLibrary() {
        itemLibraryPickTarget = null;
      },
    );
    [
      "itemLibrarySearch",
      "itemLibraryCategory",
      "itemLibrarySort",
      "itemLibraryFavoritesOnly",
    ].forEach(function bindItemLibraryControl(id) {
      byId(id).addEventListener(
        id === "itemLibrarySearch" ? "input" : "change",
        function updateItemLibrary() {
          itemLibraryPage = 1;
          renderItemLibrary();
        },
      );
    });
    byId("itemLibraryPrevious").addEventListener(
      "click",
      function previousItemPage() {
        itemLibraryPage -= 1;
        renderItemLibrary();
      },
    );
    byId("itemLibraryNext").addEventListener("click", function nextItemPage() {
      itemLibraryPage += 1;
      renderItemLibrary();
    });
    byId("reloadContentButton").addEventListener("click", function reload() {
      reloadCanonicalContent(false);
    });
    byId("downloadRecoveryButton").addEventListener(
      "click",
      downloadConflictRecovery,
    );
    byId("projectFileInput").addEventListener("change", importProjectFile);
    byId("saveProjectButton").addEventListener("click", saveProjectFile);
    byId("runGameButton").addEventListener("click", playCurrentLevel);
    byId("saveCardSystemButton").addEventListener("click", saveCardSystemForm);
    byId("newCardButton").addEventListener("click", createNewCard);
    byId("newDeckButton").addEventListener("click", createNewDeck);
    byId("deleteCardButton").addEventListener("click", deleteCard);
    byId("deleteDeckButton").addEventListener("click", deleteDeck);
    byId("addCardCostButton").addEventListener("click", function addCost() {
      addCardMapRow("cost");
    });
    byId("addCardStatButton").addEventListener("click", function addStat() {
      addCardMapRow("stat");
    });
    byId("addCardEffectButton").addEventListener("click", addCardEffect);
    [
      "cardId",
      "cardName",
      "cardType",
      "cardRarity",
      "cardSet",
      "cardArt",
      "cardTags",
      "cardKeywords",
      "cardRulesText",
    ].forEach(function bindCardDraft(id) {
      byId(id).addEventListener("input", updateCardPreviewAndValidation);
    });
    byId("cardInspector").addEventListener(
      "submit",
      function submitCardInspector(event) {
        if (event.submitter?.id === "saveDeckButton") saveDeckForm(event);
        else saveCardForm(event);
      },
    );
    byId("levelId").addEventListener("input", function levelChanged() {
      markDirty("Level metadata changed");
    });
    byId("levelName").addEventListener("input", function levelChanged() {
      markDirty("Level metadata changed");
    });
    byId("levelRegion").addEventListener("input", function levelChanged() {
      markDirty("Level metadata changed");
    });
    byId("levelType").addEventListener("change", function levelChanged() {
      markDirty("Level metadata changed");
    });
    byId("levelTags").addEventListener("input", function levelChanged() {
      markDirty("Level metadata changed");
    });
    window.addEventListener("keydown", onShortcut);
    window.addEventListener("keyup", onShortcutKeyUp);
    window.addEventListener("beforeunload", function warn(event) {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = "";
    });
  }

  function installStaticItemPicker(inputId, hostId) {
    const original = byId(inputId);
    const host = byId(hostId);
    if (!original || !host || host.children.length) return;
    const input = buildItemInput(original.value || "");
    input.id = inputId;
    original.remove();
    host.appendChild(buildItemPickerField(input));
  }

  function onShortcut(event) {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(
      event.target?.tagName || "",
    );
    // F1 is a view toggle, so it works even while a field has focus.
    if (event.key === "F1") {
      event.preventDefault();
      setDebugOverlays(!debugOverlaysEnabled);
      return;
    }
    if (!(event.ctrlKey || event.metaKey)) {
      if (typing) return;

      if (event.code === "Space") {
        event.preventDefault();
        setWorkspaceSpacePan(true);
        return;
      }

      // Route-drawing mode captures a few keys.
      if (routeDraw) {
        if (event.key === "Escape" || event.key === "Enter") {
          event.preventDefault();
          endRouteDraw();
          return;
        }
        if (event.key === "Backspace") {
          event.preventDefault();
          popRoutePoint();
          return;
        }
      }

      const key = event.key.toLowerCase();
      if (key === "v") {
        setTool("select");
        activateTab("object");
        return;
      }
      if (event.key === "Escape") {
        if (selection.length) {
          clearSelection();
          drawLevel();
          setStatus("Selection cleared");
        }
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        if (selection.length) {
          event.preventDefault();
          deleteSelection();
        }
        return;
      }
      const nudges = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      };
      if (nudges[event.key] && selection.length) {
        event.preventDefault();
        nudgeSelection(nudges[event.key][0], nudges[event.key][1]);
        return;
      }
      if (nudges[event.key]) {
        event.preventDefault();
        scrollWorkspaceBy(nudges[event.key][0] * 64, nudges[event.key][1] * 64);
        return;
      }
      return;
    }
    if (event.key.toLowerCase() === "s") {
      event.preventDefault();
      saveProjectFile();
    } else if (event.key.toLowerCase() === "p") {
      event.preventDefault();
      openLevelLibrary();
    } else if (event.key.toLowerCase() === "z") {
      event.preventDefault();
      const changed = event.shiftKey ? worldEditor.redo() : worldEditor.undo();
      if (changed) markDirty(event.shiftKey ? "Redo" : "Undo");
    }
  }

  function onShortcutKeyUp(event) {
    if (event.code === "Space") setWorkspaceSpacePan(false);
  }

  // Move the whole selection by (dx,dy) tiles, clamped so all footprints stay in.
  function nudgeSelection(dx, dy) {
    let cdx = dx,
      cdy = dy;
    for (const entry of selection) {
      const fp = entryFootprint(entry);
      if (!fp) continue;
      if (dx < 0) cdx = Math.max(cdx, -fp.x);
      if (dx > 0) cdx = Math.min(cdx, world.cols - fp.w - fp.x);
      if (dy < 0) cdy = Math.max(cdy, -fp.y);
      if (dy > 0) cdy = Math.min(cdy, world.rows - fp.h - fp.y);
    }
    if (cdx === 0 && cdy === 0) return;
    for (const entry of selection) {
      const fp = entryFootprint(entry);
      if (!fp) continue;
      if (entry.kind === "npc")
        worldEditor.updateElement(entry.id, { x: fp.x + cdx, y: fp.y + cdy });
      else {
        const o = worldObjects()[entry.index];
        if (o) {
          o.x = fp.x + cdx;
          o.y = fp.y + cdy;
        }
      }
    }
    syncPrimarySelection(true);
    renderObjectList();
    renderNpcList();
    syncStats();
    drawLevel();
    markDirty("Nudged selection");
  }

  function activateTab(tab) {
    activeInspectorTab = tab;
    byId("inspectorViewSelect").value = "properties";
    document.querySelectorAll(".tab").forEach(function update(button) {
      button.classList.toggle("active", button.dataset.tab === tab);
    });
    document.querySelectorAll(".tab-panel").forEach(function update(panel) {
      panel.classList.toggle("active", panel.dataset.panel === tab);
    });
    setWorkspaceMode(tab === "quest" ? "quest" : "level");
    document.querySelectorAll(".inspector").forEach(function hide(panel) {
      panel.classList.remove("active");
    });
    const inspector =
      tab === "npc"
        ? "npcInspector"
        : tab === "quest"
          ? "questInspector"
          : tab === "card"
            ? "cardInspector"
            : tab === "dialogue"
              ? "dialogueInspector"
              : tab === "scene-transition"
                ? "sceneTransitionInspector"
                : tab === "cutscene"
                  ? "cutsceneInspector"
                  : tab === "object"
                    ? "objectInspector"
                    : tab === "problems"
                      ? "levelInspector"
                      : "levelInspector";
    byId(inspector).classList.add("active");
    if (tab === "npc") renderNpcList();
    if (tab === "quest") renderQuestEditor();
    if (tab === "card") renderCardEditor();
    if (tab === "dialogue") renderDialogueEditor();
    if (tab === "scene-transition") renderSceneTransitionEditor();
    if (tab === "cutscene") renderCutsceneEditor();
    if (tab === "object") renderObjectList();
    if (tab === "level") renderLevelList();
    if (tab === "problems") renderProblems();
  }

  function setWorkspaceMode(mode) {
    const questMode = mode === "quest";
    byId("questWorkspace").hidden = !questMode;
    byId("canvasScroll").hidden = questMode;
    document.querySelector(".workspace > .workspace-help").hidden = questMode;
    if (questMode) {
      byId("activeToolLabel").textContent = "Quest workspace";
      byId("cursorPosition").textContent = "Stages and quest details";
    } else {
      setTool(activeTool || "grass");
      byId("cursorPosition").textContent = "Tile —, —";
    }
  }

  function showLevelItemsInspector() {
    byId("inspectorViewSelect").value = "level-items";
    document.querySelectorAll(".inspector").forEach(function hide(panel) {
      panel.classList.remove("active");
    });
    byId("levelItemsInspector").classList.add("active");
    renderLevelItems();
  }

  function setTool(tool) {
    activeTool = tool;
    pendingObjectType = null; // leaving object-placement mode
    document
      .querySelectorAll("#objectTools .tool")
      .forEach(function clear(button) {
        button.classList.remove("active");
      });
    document
      .querySelectorAll("#terrainTools .tool")
      .forEach(function update(button) {
        button.classList.toggle("active", button.dataset.tool === tool);
      });
    document
      .querySelectorAll("#selectTools .tool")
      .forEach(function update(button) {
        button.classList.toggle("active", button.dataset.tool === tool);
      });
    canvas.style.cursor = toolCursor(tool);
    byId("activeToolLabel").textContent =
      tool === "select"
        ? "Tool: Select / Move"
        : tool === "npc"
          ? "Tool: Place NPC"
          : tool === "start"
            ? "Tool: Place Player Start"
            : `Brush: ${capitalize(tool)}`;
  }

  function pointerTile(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: Math.floor(
        ((event.clientX - bounds.left) * canvas.width) /
          bounds.width /
          TILE_PIXELS,
      ),
      y: Math.floor(
        ((event.clientY - bounds.top) * canvas.height) /
          bounds.height /
          TILE_PIXELS,
      ),
    };
  }

  function toolCursor(tool) {
    return tool === "select"
      ? "default"
      : tool === "start"
        ? "cell"
        : "crosshair";
  }

  function workspaceScroller() {
    return byId("canvasScroll");
  }

  function setWorkspaceSpacePan(active) {
    editorSpacePan = active;
    workspaceScroller()?.classList.toggle("space-pan-ready", active);
    if (!editorPanDrag)
      canvas.style.cursor = active ? "grab" : toolCursor(activeTool);
    if (!active && editorPanDrag?.spaceOnly) editorPanDrag.spaceOnly = false;
  }

  function beginEditorPan(event) {
    const scroll = workspaceScroller();
    if (!scroll) return;
    const isCanvas = event.target === canvas;
    const shouldPan =
      event.button === 1 ||
      (event.button === 0 && (editorSpacePan || !isCanvas));
    if (!shouldPan) return;
    event.preventDefault();
    event.stopPropagation();
    if (typeof event.stopImmediatePropagation === "function")
      event.stopImmediatePropagation();
    editorPanDrag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      panX: editorViewPan.x,
      panY: editorViewPan.y,
      spaceOnly: editorSpacePan,
    };
    scroll.classList.add("is-panning");
    canvas.style.cursor = "grabbing";
    scroll.setPointerCapture(event.pointerId);
  }

  function moveEditorPan(event) {
    const scroll = workspaceScroller();
    if (
      !scroll ||
      !editorPanDrag ||
      editorPanDrag.pointerId !== event.pointerId
    )
      return;
    event.preventDefault();
    setEditorViewPan(
      editorPanDrag.panX + (event.clientX - editorPanDrag.startX),
      editorPanDrag.panY + (event.clientY - editorPanDrag.startY),
    );
  }

  function endEditorPan(event) {
    const scroll = workspaceScroller();
    if (
      !scroll ||
      !editorPanDrag ||
      editorPanDrag.pointerId !== event.pointerId
    )
      return;
    if (scroll.hasPointerCapture(event.pointerId))
      scroll.releasePointerCapture(event.pointerId);
    editorPanDrag = null;
    scroll.classList.remove("is-panning");
    canvas.style.cursor = editorSpacePan ? "grab" : toolCursor(activeTool);
  }

  function onWorkspaceWheel(event) {
    const scroll = workspaceScroller();
    if (!scroll || event.ctrlKey) return;
    const dx = event.shiftKey ? event.deltaY : event.deltaX;
    const dy = event.shiftKey ? 0 : event.deltaY;
    if (!dx && !dy) return;
    event.preventDefault();
    scrollWorkspaceBy(dx, dy);
  }

  function scrollWorkspaceBy(dx, dy) {
    setEditorViewPan(editorViewPan.x - dx, editorViewPan.y - dy);
  }

  function centerWorkspaceOnCanvas() {
    const scroll = workspaceScroller();
    if (!scroll) return;
    requestAnimationFrame(function centerWorkspace() {
      setEditorViewPan(
        Math.round((scroll.clientWidth - canvas.width) / 2),
        Math.round((scroll.clientHeight - canvas.height) / 2),
      );
    });
  }

  function setEditorViewPan(x, y) {
    const scroll = workspaceScroller();
    if (!scroll) return;
    const gutterX = Math.max(160, Math.floor(scroll.clientWidth * 0.45));
    const gutterY = Math.max(160, Math.floor(scroll.clientHeight * 0.45));
    const minX = scroll.clientWidth - canvas.width - gutterX;
    const maxX = gutterX;
    const minY = scroll.clientHeight - canvas.height - gutterY;
    const maxY = gutterY;
    editorViewPan.x = clamp(Math.round(Number(x)), minX, maxX);
    editorViewPan.y = clamp(Math.round(Number(y)), minY, maxY);
    updateEditorViewTransform();
  }

  function updateEditorViewTransform() {
    canvas.style.transform = `translate(${editorViewPan.x}px, ${editorViewPan.y}px)`;
  }

  function onCanvasPointerDown(event) {
    if (event.button !== 0) return;
    const tile = pointerTile(event);
    if (!world.inBounds(tile.x, tile.y)) return;
    if (
      (activeTool === "start" || activeTool === "select") &&
      isLevelStartTile(tile.x, tile.y)
    ) {
      beginStartMarkerDrag(tile, event);
      return;
    }
    if (routeDraw) {
      addRoutePoint(tile.x, tile.y);
      routePainting = true;
      lastRouteTile = tile;
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    if (activeTool === "select") {
      beginSelectDrag(tile, event);
      return;
    }
    if (pendingObjectType) {
      placeObjectAt(pendingObjectType, tile.x, tile.y);
      return;
    }
    if (activeTool === "start") {
      beginStartMarkerDrag(tile, event);
      return;
    }
    if (activeTool === "npc") {
      placeNpcAt(tile.x, tile.y);
      return;
    }
    if (activeTool === "fill") {
      worldEditor.floodFill(tile.x, tile.y, "grass");
      markDirty("Area filled");
      return;
    }
    if (!terrainFrames[activeTool]) return; // not a paintable terrain brush
    painting = true;
    lastTile = tile;
    worldEditor.beginStroke();
    worldEditor.paintArea(tile.x, tile.y, activeTool, { radius: 0 });
    canvas.setPointerCapture(event.pointerId);
    markDirty("Terrain changed");
  }

  function onCanvasPointerMove(event) {
    const tile = pointerTile(event);
    byId("cursorPosition").textContent = `Tile ${tile.x}, ${tile.y}`;
    if (startMarkerDrag) {
      moveStartMarkerDrag(tile);
      return;
    }
    if (routeDraw && routePainting && world.inBounds(tile.x, tile.y)) {
      if (
        !lastRouteTile ||
        tile.x !== lastRouteTile.x ||
        tile.y !== lastRouteTile.y
      ) {
        addRoutePoint(tile.x, tile.y);
        lastRouteTile = tile;
      }
      return;
    }
    if (drag) {
      updateSelectDrag(tile);
      return;
    }
    if (!painting || !world.inBounds(tile.x, tile.y)) return;
    worldEditor.paintLine(lastTile.x, lastTile.y, tile.x, tile.y, activeTool, {
      radius: 0,
    });
    lastTile = tile;
  }

  function endPaint(event) {
    if (startMarkerDrag) {
      endStartMarkerDrag(event);
      return;
    }
    if (routePainting) {
      routePainting = false;
      lastRouteTile = null;
      if (
        event?.pointerId !== undefined &&
        canvas.hasPointerCapture(event.pointerId)
      )
        canvas.releasePointerCapture(event.pointerId);
      return;
    }
    if (drag) {
      endSelectDrag(event);
      return;
    }
    if (!painting) return;
    painting = false;
    lastTile = null;
    worldEditor.endStroke();
  }

  // ----- Selection set helpers -----

  function sameEntry(a, b) {
    return (
      a.kind === b.kind &&
      (a.kind === "npc" ? a.id === b.id : a.index === b.index)
    );
  }
  function selectionIndexOf(entry) {
    return selection.findIndex((e) => sameEntry(e, entry));
  }
  function isSelected(entry) {
    return selectionIndexOf(entry) >= 0;
  }

  // Point selectedObjectIndex/selectedNpcElementId at the primary (last) entry and
  // refresh the inspector so single-select code keeps behaving as before.
  function syncPrimarySelection(openInspector) {
    const primary = selection[selection.length - 1] || null;
    selectedObjectIndex = -1;
    selectedNpcElementId = null;
    if (!primary) return;
    if (primary.kind === "object") {
      selectedObjectIndex = primary.index;
      if (openInspector) showObjectInspector(primary.index);
    } else {
      selectedNpcElementId = primary.id;
      const element = world.findElementById(primary.id);
      if (openInspector && element) {
        fillNpcForm(element);
        activateTab("npc");
      }
    }
  }

  function setSelection(entries, openInspector) {
    selection = entries.slice();
    syncPrimarySelection(openInspector);
  }
  function clearSelection() {
    selection = [];
    selectedObjectIndex = -1;
    selectedNpcElementId = null;
  }

  // Delete every selected entity. Objects are spliced high-index-first so earlier
  // indices stay valid; NPCs go through worldEditor (undoable).
  function deleteSelection() {
    if (!selection.length) return;
    const objectIndices = selection
      .filter((e) => e.kind === "object")
      .map((e) => e.index)
      .sort((a, b) => b - a);
    const npcIds = selection.filter((e) => e.kind === "npc").map((e) => e.id);
    let removed = 0;
    for (const id of npcIds) {
      worldEditor.selectElementById(id);
      if (worldEditor.deleteSelection()) removed++;
    }
    for (const index of objectIndices) {
      if (worldObjects()[index]) {
        worldObjects().splice(index, 1);
        removed++;
      }
    }
    clearSelection();
    byId("objectFields").replaceChildren();
    renderObjectList();
    renderNpcList();
    syncStats();
    drawLevel();
    if (removed)
      markDirty(removed > 1 ? `Deleted ${removed} items` : "Deleted 1 item");
  }
  function toggleInSelection(entry) {
    const at = selectionIndexOf(entry);
    if (at >= 0) selection.splice(at, 1);
    else selection.push(entry);
    syncPrimarySelection(true);
  }

  // Resolve the entity under a tile as a selection entry (npc first, topmost object).
  function entryAtTile(tx, ty) {
    const npc = world.findElementAt(tx, ty, "npc");
    if (npc) return { kind: "npc", id: npc.id };
    const index = objectIndexAt(tx, ty);
    if (index >= 0) return { kind: "object", index: index };
    return null;
  }

  function entryFootprint(entry) {
    if (entry.kind === "npc") {
      const el = world.findElementById(entry.id);
      return el ? { x: el.x, y: el.y, w: 1, h: 1 } : null;
    }
    const o = worldObjects()[entry.index];
    return o
      ? { x: o.x, y: o.y, w: Number(o.w) || 1, h: Number(o.h) || 1 }
      : null;
  }

  // ----- Select / Move tool: click to select, marquee, drag to reposition -----

  function beginSelectDrag(tile, event) {
    const additive = event.shiftKey;
    const hit = entryAtTile(tile.x, tile.y);

    if (!hit) {
      // Empty space: start a marquee. Plain (non-shift) clears the current set.
      if (!additive) clearSelection();
      drag = {
        mode: "marquee",
        startX: tile.x,
        startY: tile.y,
        curX: tile.x,
        curY: tile.y,
        additive,
        base: selection.slice(),
      };
      canvas.setPointerCapture(event.pointerId);
      drawLevel();
      return;
    }

    if (additive) {
      toggleInSelection(hit);
      drawLevel();
      return; // shift-click toggles; no drag
    }

    // Non-additive click on an entity: if it's already part of a multi-selection,
    // keep the set and group-drag; otherwise select just this one.
    if (!isSelected(hit)) setSelection([hit], true);
    else syncPrimarySelection(true);

    beginMoveDrag(tile, event);
  }

  function beginMoveDrag(tile, event) {
    // Snapshot each selected entity's origin so the whole set moves by one delta.
    const items = [];
    let clampMinDX = -Infinity,
      clampMaxDX = Infinity,
      clampMinDY = -Infinity,
      clampMaxDY = Infinity;
    for (const entry of selection) {
      const fp = entryFootprint(entry);
      if (!fp) continue;
      items.push({ entry, ox: fp.x, oy: fp.y, w: fp.w, h: fp.h });
      // Delta range that keeps this footprint in-bounds.
      clampMinDX = Math.max(clampMinDX, -fp.x);
      clampMaxDX = Math.min(clampMaxDX, world.cols - fp.w - fp.x);
      clampMinDY = Math.max(clampMinDY, -fp.y);
      clampMaxDY = Math.min(clampMaxDY, world.rows - fp.h - fp.y);
    }
    drag = {
      mode: "move",
      items,
      moved: false,
      grabX: tile.x,
      grabY: tile.y,
      clampMinDX,
      clampMaxDX,
      clampMinDY,
      clampMaxDY,
    };
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = "grabbing";
    drawLevel();
  }

  function updateSelectDrag(tile) {
    if (drag.mode === "marquee") {
      drag.curX = clamp(tile.x, 0, world.cols - 1);
      drag.curY = clamp(tile.y, 0, world.rows - 1);
      drawLevel();
      return;
    }
    // Move: one delta applied to the whole set, clamped so every footprint stays
    // in-bounds (ranges precomputed in beginMoveDrag).
    const dx = clamp(tile.x - drag.grabX, drag.clampMinDX, drag.clampMaxDX);
    const dy = clamp(tile.y - drag.grabY, drag.clampMinDY, drag.clampMaxDY);
    let changed = false;
    for (const item of drag.items) {
      const nx = item.ox + dx,
        ny = item.oy + dy;
      if (item.entry.kind === "npc") {
        const el = world.findElementById(item.entry.id);
        if (!el || (el.x === nx && el.y === ny)) continue;
        worldEditor.updateElement(item.entry.id, { x: nx, y: ny });
      } else {
        const o = worldObjects()[item.entry.index];
        if (!o || (o.x === nx && o.y === ny)) continue;
        o.x = nx;
        o.y = ny;
      }
      changed = true;
    }
    if (changed) {
      drag.moved = true;
      drawLevel();
    }
  }

  function endSelectDrag(event) {
    const finished = drag;
    drag = null;
    if (
      event &&
      event.pointerId != null &&
      canvas.hasPointerCapture(event.pointerId)
    ) {
      canvas.releasePointerCapture(event.pointerId);
    }
    canvas.style.cursor = activeTool === "select" ? "default" : "crosshair";
    if (!finished) return;

    if (finished.mode === "marquee") {
      finalizeMarquee(finished);
      return;
    }
    // Move finished: refresh inspector + lists; persist only if something moved.
    syncPrimarySelection(true);
    renderNpcList();
    renderObjectList();
    if (finished.moved) {
      syncStats();
      const n = finished.items.length;
      markDirty(n > 1 ? `Moved ${n} items` : "Moved 1 item");
    }
  }

  function finalizeMarquee(m) {
    const x0 = Math.min(m.startX, m.curX),
      x1 = Math.max(m.startX, m.curX);
    const y0 = Math.min(m.startY, m.curY),
      y1 = Math.max(m.startY, m.curY);
    const hits = [];
    // Objects whose footprint intersects the marquee rect.
    worldObjects().forEach(function scan(o, index) {
      const w = Number(o.w) || 1,
        h = Number(o.h) || 1;
      if (o.x <= x1 && o.x + w - 1 >= x0 && o.y <= y1 && o.y + h - 1 >= y0)
        hits.push({ kind: "object", index });
    });
    // NPCs inside the rect.
    world.listElements("npc").forEach(function scan(el) {
      if (el.x >= x0 && el.x <= x1 && el.y >= y0 && el.y <= y1)
        hits.push({ kind: "npc", id: el.id });
    });
    // Additive marquees union with the pre-drag base; plain marquees replace.
    const base = m.additive ? m.base : [];
    const merged = base.slice();
    for (const h of hits)
      if (!merged.some((e) => sameEntry(e, h))) merged.push(h);
    setSelection(merged, true);
    renderNpcList();
    renderObjectList();
    drawLevel();
    setStatus(
      merged.length ? `${merged.length} selected` : "Selection cleared",
    );
  }

  // ----- Visual NPC path tool: click tiles to append route waypoints -----

  // The NPC whose route we're editing: the selected NPC, or the one being placed.
  function routeTargetNpcId() {
    const primary = selection[selection.length - 1];
    if (primary && primary.kind === "npc") return primary.id;
    return selectedNpcElementId || null;
  }

  function toggleRouteDraw() {
    if (routeDraw) {
      endRouteDraw();
      return;
    }
    let id = routeTargetNpcId();
    if (!id) {
      saveNpcForm({ preventDefault: function preventDefault() {} });
      id = routeTargetNpcId();
    }
    if (!id) {
      setStatus("Place the NPC before drawing its path", true);
      return;
    }
    // Seed from the textarea so existing points are preserved and extendable.
    routeDraw = { id, points: routeFromText(byId("npcRoute").value) };
    setTool(null);
    activateTab("npc");
    canvas.style.cursor = "cell";
    byId("drawRouteButton").classList.add("active");
    setStatus(
      "Click or drag across tiles to draw the patrol path • Backspace removes last • Enter/Esc finishes",
    );
    drawLevel();
  }

  function addRoutePoint(x, y) {
    const last = routeDraw.points[routeDraw.points.length - 1];
    if (last && last.x === x && last.y === y) return;
    routeDraw.points.push({ x, y });
    commitRoutePoints();
  }

  function popRoutePoint() {
    routeDraw.points.pop();
    commitRoutePoints();
  }

  // Write the working route back to the textarea AND the NPC element so it persists.
  function commitRoutePoints() {
    byId("npcRoute").value = routeDraw.points
      .map((p) => `${p.x},${p.y}`)
      .join("\n");
    const element = world.findElementById(routeDraw.id);
    if (element && element.npc) {
      const nextNpc = Object.assign({}, element.npc, {
        route: routeDraw.points.map((p) => ({ x: p.x, y: p.y })),
      });
      worldEditor.updateElement(routeDraw.id, { npc: nextNpc });
    }
    drawLevel();
    markDirty(
      `Route: ${routeDraw.points.length} point${routeDraw.points.length === 1 ? "" : "s"}`,
    );
  }

  function endRouteDraw() {
    routePainting = false;
    lastRouteTile = null;
    routeDraw = null;
    byId("drawRouteButton").classList.remove("active");
    canvas.style.cursor = activeTool === "select" ? "default" : "crosshair";
    setStatus("NPC patrol path saved");
    drawLevel();
  }

  function clearRoute() {
    byId("npcRoute").value = "";
    if (routeDraw) routeDraw.points = [];
    const id = routeTargetNpcId();
    const element = id && world.findElementById(id);
    if (element && element.npc) {
      worldEditor.updateElement(id, {
        npc: Object.assign({}, element.npc, { route: [] }),
      });
    }
    drawLevel();
    markDirty("Route cleared");
  }

  // Draw route polylines: the active-draw route bright, plus the selected NPC's
  // saved route (faint) so you can see patrols without entering draw mode.
  function drawRouteOverlay() {
    const routes = [];
    if (routeDraw) routes.push({ points: routeDraw.points, active: true });
    const primaryId = routeTargetNpcId();
    if (primaryId && (!routeDraw || routeDraw.id !== primaryId)) {
      const el = world.findElementById(primaryId);
      const pts =
        el && el.npc && Array.isArray(el.npc.route) ? el.npc.route : [];
      if (pts.length) routes.push({ points: pts, active: false });
    }
    for (const route of routes) drawRoutePolyline(route.points, route.active);
  }

  function drawRoutePolyline(points, active) {
    if (!points.length) return;
    const cx = (p) => p.x * TILE_PIXELS + TILE_PIXELS / 2;
    const cy = (p) => p.y * TILE_PIXELS + TILE_PIXELS / 2;
    context.save();
    context.strokeStyle = active ? "#7ec8ff" : "rgba(126, 200, 255, 0.5)";
    context.lineWidth = 2;
    context.setLineDash(active ? [] : [4, 4]);
    context.beginPath();
    points.forEach((p, i) => {
      i ? context.lineTo(cx(p), cy(p)) : context.moveTo(cx(p), cy(p));
    });
    // Close the loop back to the start (NPCs cycle their route).
    if (points.length > 1) context.lineTo(cx(points[0]), cy(points[0]));
    context.stroke();
    context.setLineDash([]);
    // Numbered nodes.
    points.forEach((p, i) => {
      context.fillStyle = active ? "#1b2735" : "#20303f";
      context.strokeStyle = active ? "#7ec8ff" : "rgba(126, 200, 255, 0.6)";
      context.beginPath();
      context.arc(cx(p), cy(p), 9, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.fillStyle = active ? "#dcefff" : "#a9cbe4";
      context.font = "bold 11px system-ui";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(String(i + 1), cx(p), cy(p));
    });
    context.restore();
  }

  function resizeLevel() {
    const cols = clamp(Math.floor(Number(byId("levelCols").value)), 4, 160);
    const rows = clamp(Math.floor(Number(byId("levelRows").value)), 4, 160);
    world.resize(cols, rows, { defaultCell: "grass" });
    const start = levelStartSpawn();
    setLevelStartAt(clamp(start.x, 0, cols - 1), clamp(start.y, 0, rows - 1), {
      quiet: true,
    });
    worldEditor.clearHistory();
    resizeCanvas();
    syncStats();
    markDirty(`Level resized to ${cols} × ${rows}`);
  }

  function resizeCanvas() {
    canvas.width = world.cols * TILE_PIXELS;
    canvas.height = world.rows * TILE_PIXELS;
    context.imageSmoothingEnabled = false;
    byId("levelCols").value = world.cols;
    byId("levelRows").value = world.rows;
    syncStartFields();
    drawLevel();
    centerWorkspaceOnCanvas();
  }

  function drawLevel() {
    if (!world) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < world.rows; y++) {
      for (let x = 0; x < world.cols; x++)
        drawTerrainCell(world.getCell(x, y), x, y);
    }
    (world.meta.objects || []).forEach(drawWorldObject);
    world.listElements("npc").forEach(drawNpcElement);
    context.strokeStyle = "rgba(4, 10, 12, .18)";
    context.lineWidth = 1;
    for (let x = 0; x <= world.cols; x++) {
      context.beginPath();
      context.moveTo(x * TILE_PIXELS + 0.5, 0);
      context.lineTo(x * TILE_PIXELS + 0.5, canvas.height);
      context.stroke();
    }
    for (let y = 0; y <= world.rows; y++) {
      context.beginPath();
      context.moveTo(0, y * TILE_PIXELS + 0.5);
      context.lineTo(canvas.width, y * TILE_PIXELS + 0.5);
      context.stroke();
    }
    if (debugOverlaysEnabled) drawCollisionOverlay();
    drawSelectionOverlay();
    drawPlayerStartOverlay();
    drawRouteOverlay();
    drawMarquee();
  }

  /** Single entry point so the checkbox, F1, and the canvas never disagree. */
  function setDebugOverlays(enabled) {
    debugOverlaysEnabled = Boolean(enabled);
    const toggle = byId("debugOverlayToggle");
    if (toggle) toggle.checked = debugOverlaysEnabled;
    setStatus(
      debugOverlaysEnabled ? "Collision overlay on" : "Collision overlay off",
    );
    drawLevel();
  }

  // --- Collision debug overlay ---------------------------------------------
  // Mirrors how data/worldMaps.js derives collision at game-load time:
  //   • meta.collision — the authored tile grid
  //   • building / collider objects — full-tile solid rectangles
  //   • counter objects — only the BACK half is solid, and their own grid tiles
  //     are cleared, so the player can lean in and talk across the front.
  // Keeping the rules in step here is what makes the overlay trustworthy.
  function drawCollisionOverlay() {
    const objects = world.meta.objects || [];
    const grid = world.meta.collision;

    // Tiles cleared by counters, so we do not paint them as solid.
    const cleared = new Set();
    objects
      .filter((object) => object.type === "counter")
      .forEach(function clearCounter(object) {
        const w = Number(object.w) || 1;
        const h = Number(object.h) || 1;
        for (let ty = object.y; ty < object.y + h; ty++) {
          for (let tx = object.x; tx < object.x + w; tx++)
            cleared.add(`${tx},${ty}`);
        }
      });

    if (Array.isArray(grid)) {
      context.fillStyle = "rgba(226, 72, 72, .34)";
      context.strokeStyle = "rgba(255, 120, 110, .55)";
      context.lineWidth = 1;
      for (let y = 0; y < world.rows; y++) {
        for (let x = 0; x < world.cols; x++) {
          if (!grid[y] || !grid[y][x] || cleared.has(`${x},${y}`)) continue;
          context.fillRect(
            x * TILE_PIXELS,
            y * TILE_PIXELS,
            TILE_PIXELS,
            TILE_PIXELS,
          );
          context.strokeRect(
            x * TILE_PIXELS + 0.5,
            y * TILE_PIXELS + 0.5,
            TILE_PIXELS - 1,
            TILE_PIXELS - 1,
          );
        }
      }
    }

    context.lineWidth = 2;
    objects.forEach(function drawSolid(object) {
      const w = (Number(object.w) || 1) * TILE_PIXELS;
      const h = (Number(object.h) || 1) * TILE_PIXELS;
      const x = object.x * TILE_PIXELS;
      const y = object.y * TILE_PIXELS;
      if (object.type === "building" || object.type === "collider") {
        context.strokeStyle = "rgba(255, 128, 96, .95)";
        context.fillStyle = "rgba(255, 128, 96, .16)";
        context.fillRect(x, y, w, h);
        context.strokeRect(x + 1, y + 1, w - 2, h - 2);
      } else if (object.type === "counter") {
        // Back half only — matches the runtime collider.
        context.strokeStyle = "rgba(255, 190, 96, .95)";
        context.fillStyle = "rgba(255, 190, 96, .18)";
        context.fillRect(x, y, w, h / 2);
        context.strokeRect(x + 1, y + 1, w - 2, h / 2 - 2);
      }
    });
    context.lineWidth = 1;
  }

  function levelStartSpawn() {
    const spawns = world?.meta?.spawns || {};
    return spawns.start || spawns.entrance || { x: 4, y: 4 };
  }

  function syncStartFields() {
    if (!world) return;
    const start = levelStartSpawn();
    byId("levelStartX").max = Math.max(0, world.cols - 1);
    byId("levelStartY").max = Math.max(0, world.rows - 1);
    byId("levelStartX").value = clamp(
      Math.floor(Number(start.x) || 0),
      0,
      world.cols - 1,
    );
    byId("levelStartY").value = clamp(
      Math.floor(Number(start.y) || 0),
      0,
      world.rows - 1,
    );
  }

  function setLevelStartAt(x, y, options = {}) {
    if (!world) return;
    const tx = clamp(Math.floor(Number(x)), 0, world.cols - 1);
    const ty = clamp(Math.floor(Number(y)), 0, world.rows - 1);
    const meta = world.meta;
    if (!meta || typeof meta !== "object") return;
    meta.spawns =
      meta.spawns && typeof meta.spawns === "object" ? meta.spawns : {};
    meta.spawns.start = { x: tx, y: ty };
    if (!meta.spawns.entrance) meta.spawns.entrance = { x: tx, y: ty };
    syncStartFields();
    drawLevel();
    if (!options.quiet) {
      markDirty(`Player start set to ${tx}, ${ty}`);
      setStatus(`Player start set to ${tx}, ${ty}`);
      renderLevelList();
    }
  }

  function isLevelStartTile(x, y) {
    const start = levelStartSpawn();
    return (
      Math.floor(Number(start.x)) === x && Math.floor(Number(start.y)) === y
    );
  }

  function beginStartMarkerDrag(tile, event) {
    startMarkerDrag = {
      pointerId: event.pointerId,
      originX: Math.floor(Number(levelStartSpawn().x) || 0),
      originY: Math.floor(Number(levelStartSpawn().y) || 0),
      lastX: tile.x,
      lastY: tile.y,
      changed: false,
    };
    setLevelStartAt(tile.x, tile.y, { quiet: true });
    startMarkerDrag.changed =
      startMarkerDrag.originX !== tile.x || startMarkerDrag.originY !== tile.y;
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = "grabbing";
    setStatus("Drag the player start marker to a tile");
  }

  function moveStartMarkerDrag(tile) {
    if (!world.inBounds(tile.x, tile.y)) return;
    if (tile.x === startMarkerDrag.lastX && tile.y === startMarkerDrag.lastY)
      return;
    startMarkerDrag.lastX = tile.x;
    startMarkerDrag.lastY = tile.y;
    startMarkerDrag.changed = true;
    setLevelStartAt(tile.x, tile.y, { quiet: true });
  }

  function endStartMarkerDrag(event) {
    const finished = startMarkerDrag;
    startMarkerDrag = null;
    if (
      event?.pointerId !== undefined &&
      canvas.hasPointerCapture(event.pointerId)
    )
      canvas.releasePointerCapture(event.pointerId);
    canvas.style.cursor = editorSpacePan ? "grab" : toolCursor(activeTool);
    if (!finished?.changed) return;
    markDirty(`Player start set to ${finished.lastX}, ${finished.lastY}`);
    setStatus(`Player start set to ${finished.lastX}, ${finished.lastY}`);
    renderLevelList();
  }

  function updateLevelStartFromFields() {
    setLevelStartAt(byId("levelStartX").value, byId("levelStartY").value);
  }

  function beginPlaceStart() {
    setTool("start");
    setStatus("Click a tile to set where the player starts on this level");
  }

  function drawPlayerStartOverlay() {
    if (!world) return;
    const start = levelStartSpawn();
    if (!Number.isFinite(Number(start.x)) || !Number.isFinite(Number(start.y)))
      return;
    const tileX = clamp(Math.floor(Number(start.x)), 0, world.cols - 1);
    const tileY = clamp(Math.floor(Number(start.y)), 0, world.rows - 1);
    const cx = (tileX + 0.5) * TILE_PIXELS;
    const cy = (tileY + 0.5) * TILE_PIXELS;
    context.save();
    context.fillStyle = "rgba(211, 170, 80, 0.20)";
    context.strokeStyle = "#ffdf7c";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(cx, cy, 15, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    const drawn =
      atlasesReady &&
      AtlasManager.drawCtx(
        context,
        "hero_down_0",
        tileX * TILE_PIXELS,
        tileY * TILE_PIXELS,
        TILE_PIXELS,
        TILE_PIXELS,
      );
    if (!drawn && characterImage.complete && characterImage.naturalWidth) {
      context.drawImage(
        characterImage,
        spriteColumns.hero || 0,
        0,
        32,
        32,
        tileX * TILE_PIXELS,
        tileY * TILE_PIXELS,
        TILE_PIXELS,
        TILE_PIXELS,
      );
    }
    context.fillStyle = "#ffdf7c";
    context.font = "bold 9px system-ui";
    context.textAlign = "center";
    context.textBaseline = "top";
    context.fillText("START", cx, tileY * TILE_PIXELS + TILE_PIXELS + 2);
    context.restore();
  }

  // Outlines every selected entity (objects and NPCs) in gold.
  function drawSelectionOverlay() {
    context.save();
    context.strokeStyle = "#ffe19a";
    context.lineWidth = 2;
    for (const entry of selection) {
      const fp = entryFootprint(entry);
      if (!fp) continue;
      context.strokeRect(
        fp.x * TILE_PIXELS + 1,
        fp.y * TILE_PIXELS + 1,
        fp.w * TILE_PIXELS - 2,
        fp.h * TILE_PIXELS - 2,
      );
    }
    context.restore();
  }

  function drawMarquee() {
    if (!drag || drag.mode !== "marquee") return;
    const x0 = Math.min(drag.startX, drag.curX),
      x1 = Math.max(drag.startX, drag.curX);
    const y0 = Math.min(drag.startY, drag.curY),
      y1 = Math.max(drag.startY, drag.curY);
    const px = x0 * TILE_PIXELS,
      py = y0 * TILE_PIXELS;
    const pw = (x1 - x0 + 1) * TILE_PIXELS,
      ph = (y1 - y0 + 1) * TILE_PIXELS;
    context.save();
    context.fillStyle = "rgba(255, 225, 154, 0.14)";
    context.fillRect(px, py, pw, ph);
    context.strokeStyle = "#ffe19a";
    context.setLineDash([5, 4]);
    context.lineWidth = 1.5;
    context.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
    context.restore();
  }

  function drawTerrainCell(tile, x, y) {
    const dx = x * TILE_PIXELS,
      dy = y * TILE_PIXELS;
    const frameName = TERRAIN_TILE_FRAMES[tile] || TERRAIN_TILE_FRAMES.grass;
    if (
      atlasesReady &&
      AtlasManager.drawCtx(context, frameName, dx, dy, TILE_PIXELS, TILE_PIXELS)
    )
      return;
    // Fallback before atlases finish loading.
    const frame = terrainFrames[tile] || terrainFrames.grass;
    if (tileImage.complete && tileImage.naturalWidth) {
      context.drawImage(
        tileImage,
        frame[0],
        frame[1],
        32,
        32,
        dx,
        dy,
        TILE_PIXELS,
        TILE_PIXELS,
      );
    } else {
      context.fillStyle =
        tile === "water" ? "#315e80" : tile === "path" ? "#8b714b" : "#4d7b3d";
      context.fillRect(dx, dy, TILE_PIXELS, TILE_PIXELS);
    }
  }

  function drawNpcElement(element) {
    const npc = npcApi.worldElementToNpc(element);
    const dx = element.x * TILE_PIXELS;
    const dy = element.y * TILE_PIXELS;
    const frameName = `${npc.sprite || "hero"}_down_0`;
    const drawn =
      atlasesReady &&
      AtlasManager.drawCtx(
        context,
        frameName,
        dx,
        dy,
        TILE_PIXELS,
        TILE_PIXELS,
      );
    if (!drawn && characterImage.complete && characterImage.naturalWidth) {
      context.drawImage(
        characterImage,
        spriteColumns[npc.sprite] || 0,
        0,
        32,
        32,
        dx,
        dy,
        32,
        32,
      );
    }
    // Selection highlight is drawn by drawSelectionOverlay (handles multi-select).
  }

  function drawWorldObject(object) {
    if (
      !object ||
      !Number.isFinite(Number(object.x)) ||
      !Number.isFinite(Number(object.y))
    )
      return;
    const x = object.x * TILE_PIXELS;
    const y = object.y * TILE_PIXELS;
    context.save();
    if (
      object.type === "transition" ||
      object.type === "collider" ||
      object.type === "cutsceneTrigger"
    ) {
      const width = (Number(object.w) || 1) * TILE_PIXELS;
      const height = (Number(object.h) || 1) * TILE_PIXELS;
      context.fillStyle =
        object.type === "transition"
          ? "rgba(63, 196, 255, .22)"
          : object.type === "cutsceneTrigger"
            ? "rgba(194, 104, 255, .22)"
            : "rgba(255, 80, 96, .22)";
      context.strokeStyle =
        object.type === "transition"
          ? "#55d6ff"
          : object.type === "cutsceneTrigger"
            ? "#d28aff"
            : "#ff6474";
      context.setLineDash([6, 4]);
      context.fillRect(x + 2, y + 2, width - 4, height - 4);
      context.strokeRect(x + 2.5, y + 2.5, width - 5, height - 5);
      context.fillStyle = "#ffffff";
      context.font = "bold 10px system-ui";
      context.textAlign = "center";
      context.fillText(
        object.type === "transition"
          ? "TRANSITION"
          : object.type === "cutsceneTrigger"
            ? "CUTSCENE"
            : "COLLIDER",
        x + width / 2,
        y + 17,
      );
      context.restore();
      return;
    }
    if (atlasesReady && drawWorldObjectSprite(object, x, y)) {
      context.restore();
      return;
    }
    // Placeholder fallback (atlases not loaded yet).
    context.font = "10px system-ui";
    context.textAlign = "center";
    if (object.type === "building") {
      const width = (object.w || 1) * TILE_PIXELS;
      const height = (object.h || 1) * TILE_PIXELS;
      context.fillStyle = "rgba(50, 35, 30, .82)";
      context.fillRect(x + 2, y + 2, width - 4, height - 4);
      context.strokeStyle = "#d3aa50";
      context.strokeRect(x + 2.5, y + 2.5, width - 5, height - 5);
      context.fillStyle = "#f0e4c9";
      context.fillText(object.name || "Building", x + width / 2, y + 16);
    } else if (object.type === "tree") {
      context.fillStyle = "#173c28";
      context.beginPath();
      context.arc(x + 16, y + 13, 14, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#68442b";
      context.fillRect(x + 13, y + 17, 6, 15);
    } else if (object.type === "rug" || object.type === "counter") {
      context.fillStyle =
        object.type === "rug"
          ? "rgba(128, 48, 59, .86)"
          : "rgba(92, 62, 39, .9)";
      context.fillRect(
        x + 2,
        y + 2,
        (object.w || 1) * 32 - 4,
        (object.h || 1) * 32 - 4,
      );
    } else if (object.type !== "flowers") {
      const colors = {
        door: "#e0aa4f",
        sign: "#b98a55",
        chest: "#d08c3f",
        item: "#9ddce5",
      };
      context.fillStyle = colors[object.type] || "#bbc5cc";
      context.fillRect(x + 9, y + 9, 14, 14);
      context.fillStyle = "#081018";
      context.fillText(
        (object.type || "?").charAt(0).toUpperCase(),
        x + 16,
        y + 20,
      );
    }
    context.restore();
  }

  // Sprite-accurate object rendering mirroring the game (rendering/worldRenderer.js).
  // The game anchors on the tile center; a 32px frame at center-16 lands on the same
  // tile cell, so single-tile objects draw at (x,y). Returns false if unrenderable.
  function drawWorldObjectSprite(object, x, y) {
    const t = object.type;
    if (t === "building") {
      drawBuildingSprite(object, x, y);
      return true;
    }
    if (t === "rug" || t === "counter") {
      // Matches the game's drawFurniture (not atlas-based).
      context.fillStyle = t === "rug" ? "#7f3942" : "#5d3e29";
      context.fillRect(x, y, (object.w || 1) * 32, (object.h || 1) * 32);
      if (t === "rug") {
        context.strokeStyle = "#d3a657";
        context.strokeRect(
          x + 5,
          y + 5,
          (object.w || 1) * 32 - 10,
          (object.h || 1) * 32 - 10,
        );
      } else {
        context.fillStyle = "#8b6440";
        context.fillRect(x, y, (object.w || 1) * 32, 8);
      }
      return true;
    }
    // Point objects: tree is 48px offset up; the rest are 32px with small y offsets.
    if (t === "tree")
      return AtlasManager.drawCtx(
        context,
        "object_tree",
        x - 8,
        y - 24,
        48,
        48,
      );
    if (t === "flowers")
      return AtlasManager.drawCtx(context, "object_flowers", x, y, 32, 32);
    if (t === "sign")
      return AtlasManager.drawCtx(context, "object_sign", x, y - 6, 32, 32);
    if (t === "item")
      return AtlasManager.drawCtx(
        context,
        itemSpriteForId(object.itemId || itemIdForName(object.name)),
        x,
        y - 4,
        32,
        32,
      );
    if (t === "chest")
      return AtlasManager.drawCtx(context, "object_chest", x, y - 2, 32, 32);
    if (t === "door")
      return AtlasManager.drawCtx(context, "building_door", x, y, 32, 32);
    return false;
  }

  // Composite a building from wall/roof/window/door frames, mirroring drawBuilding.
  function drawBuildingSprite(b, x, y) {
    const w = Number(b.w) || 1,
      h = Number(b.h) || 1;
    context.fillStyle = "rgba(0,0,0,0.18)";
    context.fillRect(x + 5, y + 6, w * 32, h * 32);
    for (let yy = 2; yy < h; yy++)
      for (let xx = 0; xx < w; xx++) {
        AtlasManager.drawCtx(
          context,
          "building_wall",
          x + xx * 32,
          y + yy * 32,
          32,
          32,
        );
      }
    const roofFrame = `roof_${b.color || "brown"}`;
    for (let yy = 0; yy < 2; yy++)
      for (let xx = 0; xx < w; xx++) {
        AtlasManager.drawCtx(
          context,
          roofFrame,
          x + xx * 32,
          y + yy * 32,
          32,
          32,
        );
      }
    const windowY = Math.min(3, h - 2);
    if (w >= 3 && windowY >= 0) {
      AtlasManager.drawCtx(
        context,
        "building_window",
        x + 1 * 32,
        y + windowY * 32,
        32,
        32,
      );
      AtlasManager.drawCtx(
        context,
        "building_window",
        x + (w - 2) * 32,
        y + windowY * 32,
        32,
        32,
      );
    }
    const doorCol = Number.isFinite(Number(b.doorX))
      ? Math.max(0, Math.min(w - 1, b.doorX - b.x))
      : Math.floor(w / 2);
    AtlasManager.drawCtx(
      context,
      "building_door",
      x + doorCol * 32,
      y + (h - 1) * 32,
      32,
      32,
    );
    // Name label on top, like the game.
    context.font = "10px system-ui";
    context.textAlign = "center";
    context.fillStyle = "#fff7da";
    context.fillText(b.name || "Building", x + (w * 32) / 2, y + 12);
  }

  function renderLoop() {
    drawLevel();
    requestAnimationFrame(renderLoop);
  }

  function routeFromText(value) {
    return String(value || "")
      .split(/\n+/)
      .map(function parse(line) {
        const pair = line.split(",").map(Number);
        return pair.length === 2 && pair.every(Number.isFinite)
          ? { x: Math.floor(pair[0]), y: Math.floor(pair[1]) }
          : null;
      })
      .filter(Boolean);
  }

  function npcFromForm(x, y) {
    return npcApi.createNpcDefinition({
      id: byId("npcId").value,
      name: byId("npcName").value,
      sprite: byId("npcSprite").value,
      x: x === undefined ? Number(byId("npcX").value) : x,
      y: y === undefined ? Number(byId("npcY").value) : y,
      color: byId("npcColor").value,
      portrait: byId("npcPortrait").value || null,
      dialogueId: byId("npcDialogue").value || null,
      dialogueRoutes: npcDialogueRoutesFromForm(),
      route: routeFromText(byId("npcRoute").value),
      schedule: {
        start: Number(byId("npcStart").value),
        end: Number(byId("npcEnd").value),
      },
      availability: npcAvailabilityFromForm(),
    });
  }

  function npcAvailabilityFromForm() {
    return {
      mode: byId("npcRuleMode").value === "any" ? "any" : "all",
      conditions: JSON.parse(JSON.stringify(npcAvailabilityConditions)),
    };
  }

  function fillNpcAvailabilityFields(npc) {
    npcAvailabilityConditions = Array.isArray(npc.availability?.conditions)
      ? JSON.parse(JSON.stringify(npc.availability.conditions))
      : [];
    byId("npcRuleMode").value =
      npc.availability?.mode === "any" ? "any" : "all";
    renderNpcAvailabilityRules();
  }

  function renderNpcAvailabilityRules() {
    const host = byId("npcRuleBuilder");
    if (!host) return;
    const builder = createRuleBuilder(
      host,
      npcAvailabilityConditions,
      () => byId("npcRuleMode").value,
      function onChange(next) {
        npcAvailabilityConditions = next;
        updateNpcValidation();
        persistSelectedNpcDraft("NPC availability rules changed");
      },
    );
    byId("npcRuleMode").onchange = function refreshSummary() {
      builder.refresh();
      persistSelectedNpcDraft("NPC availability rules changed");
    };
  }

  function normalizeNpcDialogueRoutes(routes) {
    return (Array.isArray(routes) ? routes : []).map(
      function normalize(route, index) {
        const source = route && typeof route === "object" ? route : {};
        return {
          id:
            String(source.id || `route-${index + 1}`)
              .trim()
              .replace(/[^a-zA-Z0-9_-]+/g, "-") || `route-${index + 1}`,
          name: String(source.name || source.id || `Route ${index + 1}`),
          dialogueId: String(source.dialogueId || ""),
          mode: source.mode === "any" ? "any" : "all",
          conditions: Array.isArray(source.conditions)
            ? JSON.parse(JSON.stringify(source.conditions))
            : [],
        };
      },
    );
  }

  function npcDialogueRoutesFromForm() {
    return normalizeNpcDialogueRoutes(npcDialogueRoutes).filter(
      function keep(route) {
        return route.dialogueId || route.conditions.length || route.name.trim();
      },
    );
  }

  function addNpcDialogueRoute() {
    const index = npcDialogueRoutes.length + 1;
    const npcId =
      String(byId("npcId").value || "npc")
        .trim()
        .replace(/[^a-zA-Z0-9_-]+/g, "-") || "npc";
    const dialogueId = ensureDialogueGraph(
      `${npcId}-dialogue-${index}`,
      `${byId("npcName").value || "NPC"} Route ${index}`,
    );
    npcDialogueRoutes.push({
      id: `route-${index}`,
      name: `Route ${index}`,
      dialogueId,
      mode: "all",
      conditions: [],
    });
    renderNpcDialogueRoutes();
    updateNpcValidation();
    persistSelectedNpcDraft("NPC dialogue route added");
  }

  function persistSelectedNpcDraft(message) {
    if (!selectedNpcElementId) {
      setStatus(`${message}; place or save the NPC to commit it`);
      return false;
    }
    const definition = npcFromForm();
    const validation = npcApi.validateNpcDefinition(definition);
    if (!validation.valid) {
      setStatus(validation.errors.join(" "), true);
      return false;
    }
    if (
      world.listElements("npc").some(function duplicate(element) {
        return (
          element.npc &&
          element.npc.id === definition.id &&
          element.id !== selectedNpcElementId
        );
      })
    ) {
      setStatus(`NPC id "${definition.id}" already exists`, true);
      return false;
    }
    worldEditor.updateElement(selectedNpcElementId, {
      x: definition.x,
      y: definition.y,
      npc: definition,
    });
    renderNpcList();
    syncStats();
    markDirty(message);
    return true;
  }

  function ensureDialogueGraph(baseId, name) {
    let id =
      String(baseId || "dialogue")
        .trim()
        .replace(/[^a-zA-Z0-9_-]+/g, "-") || "dialogue";
    const rootId = id;
    let suffix = 2;
    while (dialogues.has(id)) id = `${rootId}-${suffix++}`;
    const graph = runtime.createDialogueGraph({
      id,
      name: name || id,
      nodes: [{ id: "start", text: "New dialogue line." }],
    });
    dialogues.set(graph.id, graph);
    activeDialogueId = graph.id;
    renderDialogueEditor();
    syncDialogueSelect();
    syncStats();
    return graph.id;
  }

  function renderNpcDialogueRoutes() {
    const container = byId("npcDialogueRoutes");
    if (!container) return;
    container.replaceChildren();
    if (!npcDialogueRoutes.length) {
      const empty = document.createElement("p");
      empty.className = "validation";
      empty.textContent =
        "No conditional routes yet. Add a route for day-specific, quest-specific, or flag-specific dialogue.";
      container.appendChild(empty);
      return;
    }
    npcDialogueRoutes.forEach(function appendRoute(route, index) {
      container.appendChild(createNpcDialogueRouteCard(route, index));
    });
  }

  function createNpcDialogueRouteCard(route, index) {
    const card = document.createElement("article");
    card.className = "npc-dialogue-route";
    const header = document.createElement("header");
    const title = document.createElement("strong");
    title.textContent = `${index + 1}. ${route.name || route.id}`;
    const controls = document.createElement("span");
    controls.className = "step-controls";
    const editGraph = document.createElement("button");
    editGraph.type = "button";
    editGraph.textContent = "Edit";
    const up = document.createElement("button");
    up.type = "button";
    up.textContent = "↑";
    up.disabled = index === 0;
    const down = document.createElement("button");
    down.type = "button";
    down.textContent = "↓";
    down.disabled = index === npcDialogueRoutes.length - 1;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Delete";
    remove.className = "danger small";
    controls.append(editGraph, up, down, remove);
    header.append(title, controls);

    const idInput = document.createElement("input");
    idInput.value = route.id || `route-${index + 1}`;
    const nameInput = document.createElement("input");
    nameInput.value = route.name || "";
    const dialogueSelect = buildDialogueSelect(route.dialogueId || "");
    const modeSelect = document.createElement("select");
    modeSelect.append(
      new Option("All rules must pass", "all"),
      new Option("Any rule can pass", "any"),
    );
    modeSelect.value = route.mode === "any" ? "any" : "all";
    // Rules are authored visually; the builder owns this array.
    let routeConditions = Array.isArray(route.conditions)
      ? JSON.parse(JSON.stringify(route.conditions))
      : [];
    const rulesHost = document.createElement("div");
    rulesHost.className = "rule-builder";

    const row = document.createElement("div");
    row.className = "field-row";
    const idLabel = document.createElement("label");
    idLabel.append("Route ID", idInput);
    const nameLabel = document.createElement("label");
    nameLabel.append("Name", nameInput);
    row.append(idLabel, nameLabel);
    const routeRow = document.createElement("div");
    routeRow.className = "field-row";
    const dialogueLabel = document.createElement("label");
    dialogueLabel.append("Dialogue graph", dialogueSelect);
    const modeLabel = document.createElement("label");
    modeLabel.append("Rule mode", modeSelect);
    routeRow.append(dialogueLabel, modeLabel);
    const rulesLabel = document.createElement("div");
    rulesLabel.className = "rule-builder-label";
    const rulesTitle = document.createElement("h4");
    rulesTitle.textContent = "Rules";
    rulesLabel.append(rulesTitle, rulesHost);
    card.append(header, row, routeRow, rulesLabel);

    const builder = createRuleBuilder(
      rulesHost,
      routeConditions,
      () => modeSelect.value,
      function onRulesChange(next) {
        routeConditions = next;
        saveRoute({ rerender: false });
      },
    );
    // Re-describe the summary when the all/any mode flips.
    modeSelect.addEventListener("change", function refreshSummary() {
      builder.refresh();
    });

    // `rerender` is skipped for rule edits: the builder re-renders itself, and
    // rebuilding every route card would tear the DOM out from under it.
    function saveRoute(options) {
      const conditions = JSON.parse(JSON.stringify(routeConditions));
      npcDialogueRoutes[index] = {
        id:
          String(idInput.value || `route-${index + 1}`)
            .trim()
            .replace(/[^a-zA-Z0-9_-]+/g, "-") || `route-${index + 1}`,
        name:
          String(nameInput.value || `Route ${index + 1}`).trim() ||
          `Route ${index + 1}`,
        dialogueId: dialogueSelect.value || "",
        mode: modeSelect.value === "any" ? "any" : "all",
        conditions,
      };
      if (!options || options.rerender !== false) renderNpcDialogueRoutes();
      updateNpcValidation();
      persistSelectedNpcDraft("NPC dialogue route changed");
    }
    [idInput, nameInput, dialogueSelect, modeSelect].forEach(
      function bind(control) {
        control.addEventListener("change", saveRoute);
      },
    );
    editGraph.addEventListener("click", function edit() {
      if (!dialogueSelect.value)
        return setStatus("Select a dialogue graph first", true);
      activeDialogueId = dialogueSelect.value;
      activateTab("dialogue");
      renderDialogueEditor();
    });
    up.addEventListener("click", function moveUp() {
      [npcDialogueRoutes[index - 1], npcDialogueRoutes[index]] = [
        npcDialogueRoutes[index],
        npcDialogueRoutes[index - 1],
      ];
      renderNpcDialogueRoutes();
      updateNpcValidation();
      persistSelectedNpcDraft("NPC dialogue route moved");
    });
    down.addEventListener("click", function moveDown() {
      [npcDialogueRoutes[index + 1], npcDialogueRoutes[index]] = [
        npcDialogueRoutes[index],
        npcDialogueRoutes[index + 1],
      ];
      renderNpcDialogueRoutes();
      updateNpcValidation();
      persistSelectedNpcDraft("NPC dialogue route moved");
    });
    remove.addEventListener("click", function removeRoute() {
      npcDialogueRoutes.splice(index, 1);
      renderNpcDialogueRoutes();
      updateNpcValidation();
      persistSelectedNpcDraft("NPC dialogue route deleted");
    });
    return card;
  }

  function newNpc() {
    selectedNpcElementId = null;
    byId("npcId").value = `npc-${world.listElements("npc").length + 1}`;
    byId("npcName").value = "New NPC";
    byId("npcX").value = 4;
    byId("npcY").value = 4;
    byId("npcRoute").value = "";
    byId("npcPortrait").value = "";
    npcDialogueRoutes = [];
    renderNpcDialogueRoutes();
    fillNpcAvailabilityFields({ availability: { conditions: [] } });
    syncDialogueSelect();
    activateTab("npc");
    setTool("npc");
    setStatus("Complete the NPC fields, then click a tile");
  }

  function placeNpcAt(x, y) {
    const definition = npcFromForm(x, y);
    const validation = npcApi.validateNpcDefinition(definition);
    if (!validation.valid) return setStatus(validation.errors.join(" "), true);
    if (
      world.listElements("npc").some(function duplicate(element) {
        return (
          element.npc &&
          element.npc.id === definition.id &&
          element.id !== selectedNpcElementId
        );
      })
    ) {
      return setStatus(`NPC id "${definition.id}" already exists`, true);
    }
    if (selectedNpcElementId) {
      worldEditor.updateElement(selectedNpcElementId, {
        x: x,
        y: y,
        npc: definition,
      });
    } else {
      if (world.findElementAt(x, y, "npc"))
        return setStatus("That tile already contains an NPC", true);
      const result = worldEditor.placeElement(
        "npc",
        x,
        y,
        { npc: definition },
        { uniqueKindPerTile: true },
      );
      selectedNpcElementId = result.element && result.element.id;
    }
    if (selectedNpcElementId)
      setSelection([{ kind: "npc", id: selectedNpcElementId }], false);
    fillNpcForm(world.findElementById(selectedNpcElementId));
    renderNpcList();
    syncStats();
    markDirty(`${definition.name} placed at ${x}, ${y}`);
    const dialogueIssue = updateNpcValidation();
    if (dialogueIssue.level === "error") setStatus(dialogueIssue.message, true);
  }

  function saveNpcForm(event) {
    event.preventDefault();
    const definition = npcFromForm();
    const validation = npcApi.validateNpcDefinition(definition);
    if (!validation.valid) return setStatus(validation.errors.join(" "), true);
    if (selectedNpcElementId) {
      // An id change is a rename: carry quest objective npcId references across
      // rather than orphaning them.
      const existing = world
        .listElements("npc")
        .find((element) => element.id === selectedNpcElementId);
      const previousId = existing && existing.npc && existing.npc.id;
      if (previousId && previousId !== definition.id) {
        // Apply the rest of the edit first so the rename sees current geometry.
        worldEditor.updateElement(selectedNpcElementId, {
          x: definition.x,
          y: definition.y,
          npc: Object.assign({}, definition, { id: previousId }),
        });
        const result = safeRename("npc", previousId, definition.id);
        if (!result.ok) {
          fillNpcForm(existing);
          return false;
        }
        const renamed = world
          .listElements("npc")
          .find((element) => element.npc && element.npc.id === definition.id);
        if (renamed) setSelection([{ kind: "npc", id: renamed.id }], true);
        renderNpcList();
        syncStats();
        return true;
      }
      worldEditor.updateElement(selectedNpcElementId, {
        x: definition.x,
        y: definition.y,
        npc: definition,
      });
    } else {
      if (world.findElementAt(definition.x, definition.y, "npc"))
        return setStatus("That tile already contains an NPC", true);
      const result = worldEditor.placeElement(
        "npc",
        definition.x,
        definition.y,
        { npc: definition },
        { uniqueKindPerTile: true },
      );
      selectedNpcElementId = result.element && result.element.id;
    }
    renderNpcList();
    syncStats();
    markDirty(`${definition.name} saved`);
    const dialogueIssue = updateNpcValidation();
    if (dialogueIssue.level === "error") setStatus(dialogueIssue.message, true);
  }

  function selectNpcAtPointer(event) {
    event.preventDefault();
    const tile = pointerTile(event);
    const element = world.findElementAt(tile.x, tile.y, "npc");
    if (element) {
      setSelection([{ kind: "npc", id: element.id }], true);
      drawLevel();
      return;
    }
    const objectIndex = objectIndexAt(tile.x, tile.y);
    if (objectIndex >= 0) {
      selectObject(objectIndex);
      drawLevel();
    }
  }

  function fillNpcForm(element) {
    if (!element) return;
    const npc = npcApi.worldElementToNpc(element);
    byId("npcId").value = npc.id;
    byId("npcName").value = npc.name;
    byId("npcSprite").value = npc.sprite;
    byId("npcX").value = npc.x;
    byId("npcY").value = npc.y;
    byId("npcStart").value = npc.schedule.start;
    byId("npcEnd").value = npc.schedule.end;
    byId("npcColor").value = npc.color;
    byId("npcPortrait").value = npc.portrait || "";
    byId("npcRoute").value = npc.route
      .map(function point(routePoint) {
        return `${routePoint.x},${routePoint.y}`;
      })
      .join("\n");
    npcDialogueRoutes = normalizeNpcDialogueRoutes(npc.dialogueRoutes || []);
    renderNpcDialogueRoutes();
    fillNpcAvailabilityFields(npc);
    syncDialogueSelect(npc.dialogueId);
    renderReferencesPanel(byId("npcReferences"), "npc", npc.id);
  }

  function deleteSelectedNpc() {
    // Quest objectives may still target this NPC.
    const element = world
      .listElements("npc")
      .find((entry) => entry.id === selectedNpcElementId);
    const npcId = element && element.npc && element.npc.id;
    if (npcId && !guardDelete("npc", npcId)) return;
    if (
      !selection.some(
        (e) => e.kind === "npc" && e.id === selectedNpcElementId,
      ) &&
      selectedNpcElementId
    ) {
      setSelection([{ kind: "npc", id: selectedNpcElementId }], false);
    }
    deleteSelection();
  }

  // --- Visual rule builder -------------------------------------------------
  // Reference lists used to label rules and populate pickers, so authors never
  // type raw ids.
  function ruleContext() {
    return {
      quests: quests().map((quest) => ({
        id: quest.id,
        name: quest.name || quest.id,
      })),
      items: itemRegistry
        .entries()
        .map(([id, item]) => ({ id: id, name: (item && item.name) || id })),
      levels: currentLevelSummaries().map((level) => ({
        id: level.id,
        name: level.name || level.id,
      })),
    };
  }

  /**
   * Renders an editable list of conditions into `host`.
   * Calls onChange(conditions) whenever the author edits anything.
   * Conditions the schema cannot render (nested all/any/not, unknown types)
   * are shown locked rather than silently dropped.
   */
  function createRuleBuilder(host, conditions, mode, onChange) {
    const ctx = ruleContext();
    let list = Array.isArray(conditions)
      ? JSON.parse(JSON.stringify(conditions))
      : [];

    function commit() {
      onChange(JSON.parse(JSON.stringify(list)));
      render();
    }

    function fieldControl(condition, field) {
      const value = condition[field.key];
      let control;
      if (
        field.kind === "operator" ||
        field.kind === "weekday" ||
        field.kind === "season" ||
        field.kind === "questState"
      ) {
        control = document.createElement("select");
        const options =
          field.kind === "operator"
            ? ruleSchema.OPERATORS.map((o) => [o.label, o.value])
            : field.kind === "weekday"
              ? ruleSchema.WEEKDAYS.map((w) => [capitalize(w), w])
              : field.kind === "season"
                ? ruleSchema.SEASONS.map((s) => [capitalize(s), s])
                : ruleSchema.QUEST_STATES.map((s) => [s, s]);
        options.forEach(([label, val]) =>
          control.appendChild(new Option(label, val)),
        );
        control.value = String(value ?? options[0][1]);
      } else if (
        field.kind === "quest" ||
        field.kind === "item" ||
        field.kind === "level"
      ) {
        control = document.createElement("select");
        const source =
          field.kind === "quest"
            ? ctx.quests
            : field.kind === "item"
              ? ctx.items
              : ctx.levels;
        control.appendChild(new Option(`Select ${field.kind}…`, ""));
        source.forEach((entry) =>
          control.appendChild(
            new Option(`${entry.name} (${entry.id})`, entry.id),
          ),
        );
        // Keep a dangling reference visible instead of silently reselecting.
        if (value && !source.some((entry) => entry.id === value))
          control.appendChild(new Option(`Missing: ${value}`, value));
        control.value = value || "";
      } else if (field.kind === "number") {
        control = document.createElement("input");
        control.type = "number";
        if (field.min !== undefined) control.min = String(field.min);
        if (field.max !== undefined) control.max = String(field.max);
        control.value = value ?? "";
      } else {
        control = document.createElement("input");
        control.type = "text";
        control.value =
          value === true ? "true" : value === false ? "false" : (value ?? "");
      }
      control.addEventListener("change", function update() {
        let next = control.value;
        if (field.kind === "number") next = Number(next);
        else if (field.kind === "text" && (next === "true" || next === "false"))
          next = next === "true";
        condition[field.key] = next;
        commit();
      });
      return control;
    }

    function renderRow(condition, index) {
      const row = document.createElement("div");
      row.className = "rule-row";
      const schema = ruleSchema.schemaFor(condition);

      const typeSelect = document.createElement("select");
      typeSelect.className = "rule-type";
      ruleSchema.TYPES.forEach((entry) =>
        typeSelect.appendChild(new Option(entry.label, entry.type)),
      );
      if (!schema) {
        // Unsupported (nested group / unknown): show it locked, never drop it.
        const locked = document.createElement("span");
        locked.className = "rule-locked";
        locked.textContent = ruleSchema.describeCondition(condition, ctx);
        row.appendChild(locked);
      } else {
        typeSelect.value = ruleSchema.conditionType(condition);
        typeSelect.addEventListener("change", function changeType() {
          list[index] = ruleSchema.createCondition(typeSelect.value);
          commit();
        });
        row.appendChild(typeSelect);
        const fields = document.createElement("div");
        fields.className = "rule-fields";
        schema.fields.forEach(function appendField(field) {
          const label = document.createElement("label");
          label.className = "rule-field";
          const caption = document.createElement("span");
          caption.textContent = field.label;
          label.append(caption, fieldControl(condition, field));
          fields.appendChild(label);
        });
        row.appendChild(fields);
      }

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "rule-remove";
      remove.textContent = "✕";
      remove.title = "Remove rule";
      remove.addEventListener("click", function removeRule() {
        list.splice(index, 1);
        commit();
      });
      row.appendChild(remove);
      return row;
    }

    function render() {
      host.replaceChildren();
      const rows = document.createElement("div");
      rows.className = "rule-rows";
      list.forEach((condition, index) =>
        rows.appendChild(renderRow(condition, index)),
      );
      if (!list.length) {
        const empty = document.createElement("p");
        empty.className = "rule-empty";
        empty.textContent = "No rules — always active.";
        rows.appendChild(empty);
      }
      host.appendChild(rows);

      const add = document.createElement("button");
      add.type = "button";
      add.className = "small rule-add";
      add.textContent = "+ Add rule";
      add.addEventListener("click", function addRule() {
        list.push(ruleSchema.createCondition("dayAtLeast"));
        commit();
      });
      host.appendChild(add);

      const summary = document.createElement("p");
      summary.className = "rule-summary";
      summary.textContent = ruleSchema.describeConditions(list, mode(), ctx);
      host.appendChild(summary);

      const problems = ruleSchema.validateConditions(list, ctx);
      if (problems.length) {
        const warn = document.createElement("ul");
        warn.className = "rule-problems";
        problems.forEach(function addProblem(text) {
          const li = document.createElement("li");
          li.textContent = text;
          warn.appendChild(li);
        });
        host.appendChild(warn);
      }
    }

    render();
    return { refresh: render };
  }

  function quests() {
    if (!staticGameContent || typeof staticGameContent !== "object")
      staticGameContent = {};
    if (!Array.isArray(staticGameContent.quests)) staticGameContent.quests = [];
    // Ensure every quest is in the staged shape (idempotent migration).
    staticGameContent.quests = staticGameContent.quests.map(
      function ensureStaged(quest) {
        return questModel.isStaged(quest)
          ? quest
          : questModel.migrateQuest(quest);
      },
    );
    return staticGameContent.quests;
  }

  function cleanQuestId(value, fallback = "quest") {
    return (
      String(value || fallback)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "-") || fallback
    );
  }

  function activeQuest() {
    return (
      quests().find((quest) => quest.id === activeQuestId) ||
      quests()[0] ||
      null
    );
  }

  // The stage currently being edited within the active quest.
  function activeStage(quest) {
    const target = quest || activeQuest();
    const stages = Array.isArray(target?.stages) ? target.stages : [];
    if (!stages.length) return null;
    return stages.find((stage) => stage.id === activeStageId) || stages[0];
  }

  function newQuest() {
    let id = "new-quest";
    let index = 1;
    while (quests().some((quest) => quest.id === id))
      id = `new-quest-${++index}`;
    const firstNpc = npcOptions()[0]?.id || "";
    // Author staged quests directly; the legacy `objectives` shape is only
    // ever read now (on load), never created.
    const quest = questModel.normalizeStagedQuest({
      id,
      name: "New Quest",
      description: "",
      stages: [
        questModel.makeStage({
          id: "stage-1",
          name: "Stage 1",
          objective: { type: "talkToNpc", npcId: firstNpc },
        }),
      ],
      rewards: [],
    });
    quests().push(quest);
    activeQuestId = id;
    activeStageId = quest.stages[0]?.id || null;
    fillQuestForm(quest);
    renderQuestEditor();
    activateTab("quest");
    markDirty("Quest created");
  }

  function newStage() {
    const quest = activeQuest();
    if (!quest) return;
    // Persist the currently open stage before adding a new one.
    saveQuestForm(null, { markDirty: false });
    const fresh = questModel.makeStage({
      id: `stage-${quest.stages.length + 1}`,
      name: `Stage ${quest.stages.length + 1}`,
      objective: { type: "talkToNpc", npcId: npcOptions()[0]?.id || "" },
    });
    const stages = activeQuest().stages;
    // Re-link the previous last stage to point at the new one.
    if (stages.length) stages[stages.length - 1].next = fresh.id;
    stages.push(fresh);
    activeStageId = fresh.id;
    fillQuestForm(activeQuest());
    renderQuestWorkspace();
    markDirty("Stage added");
  }

  function deleteStage(stageId) {
    const quest = activeQuest();
    if (!quest || quest.stages.length <= 1) {
      setStatus("A quest needs at least one stage.", true);
      return;
    }
    const removedIndex = quest.stages.findIndex(
      (stage) => stage.id === stageId,
    );
    quest.stages = quest.stages.filter((stage) => stage.id !== stageId);
    // Re-link stages linearly after removal.
    quest.stages.forEach((stage, index) => {
      stage.next =
        index < quest.stages.length - 1 ? quest.stages[index + 1].id : null;
    });
    const fallback =
      quest.stages[Math.min(removedIndex, quest.stages.length - 1)];
    activeStageId = fallback ? fallback.id : null;
    fillQuestForm(quest);
    renderQuestEditor();
    markDirty("Stage removed");
  }

  function selectStage(stageId) {
    // Persist edits to the current stage, then switch.
    saveQuestForm(null, { markDirty: false });
    activeStageId = stageId;
    fillQuestForm(activeQuest());
    renderQuestWorkspace();
  }

  function fillQuestForm(quest) {
    const stage = activeStage(quest) || {};
    const objective =
      stage.objective && typeof stage.objective === "object"
        ? stage.objective
        : {};
    const stageRewards = Array.isArray(stage.rewards) ? stage.rewards : [];
    const itemReward =
      stageRewards.find((reward) => reward.type === "item") || {};
    const goldReward =
      stageRewards.find((reward) => reward.type === "gold") || {};
    byId("questId").value = quest?.id || "new-quest";
    byId("questName").value = quest?.name || "New Quest";
    byId("questDescription").value = quest?.description || "";
    byId("questDeadlineType").value = quest?.deadline?.type || "";
    byId("questDeadlineDays").value =
      quest?.deadline?.day || quest?.deadline?.days || "";
    byId("questRepeatable").checked = Boolean(quest?.repeatable);
    byId("questCooldownDays").value = quest?.cooldownDays ?? "";
    byId("questStageName").value = stage.name || "";
    byId("questObjectiveType").value = objective.type || "talkToNpc";
    byId("questTarget").value =
      objective.npcId ||
      objective.enemy ||
      objective.mapId ||
      objective.target ||
      "";
    byId("questSayLine").value =
      objective.sayText || objective.line || objective.text || "";
    byId("questAmount").value = objective.amount || "";
    byId("questItemId").value = objective.itemId || "";
    byId("questTile").value =
      Number.isFinite(Number(objective.x)) &&
      Number.isFinite(Number(objective.y))
        ? `${objective.x},${objective.y}`
        : "";
    byId("questRewardItem").value = itemReward.itemId || "";
    byId("questRewardAmount").value = itemReward.amount || "";
    byId("questRewardGold").value = goldReward.amount || "";
    updateQuestDeadlineFields();
    updateQuestRepeatFields();
    updateQuestObjectiveFields();
    renderStageList(quest);
  }

  function renderStageList(quest) {
    const host = byId("questStageList");
    if (!host) return;
    host.replaceChildren();
    const stages = Array.isArray(quest?.stages) ? quest.stages : [];
    const current = activeStage(quest);
    stages.forEach(function appendStage(stage, index) {
      const row = document.createElement("div");
      row.className = `quest-stage-row${current && stage.id === current.id ? " active" : ""}`;
      const pick = document.createElement("button");
      pick.type = "button";
      pick.className = "quest-stage-pick";
      pick.textContent = `${index + 1}. ${stage.name || stage.id}`;
      pick.addEventListener("click", function pickStage() {
        selectStage(stage.id);
      });
      row.appendChild(pick);
      if (stages.length > 1) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "quest-stage-remove";
        remove.textContent = "✕";
        remove.title = "Remove stage";
        remove.addEventListener("click", function removeStage() {
          deleteStage(stage.id);
        });
        row.appendChild(remove);
      }
      host.appendChild(row);
    });
  }

  function npcOptions() {
    return world.listElements("npc").map(function optionForNpc(element) {
      const npc = npcApi.worldElementToNpc(element);
      return {
        id: npc.id,
        label: `${npc.name || npc.id} (${npc.id})`,
        tile: `${npc.x},${npc.y}`,
      };
    });
  }

  function updateQuestDeadlineFields() {
    const type = byId("questDeadlineType").value;
    const label = byId("questDeadlineValueLabel");
    label.hidden = !type;
    const text = type === "byDay" ? "Target day" : "Days";
    const input = byId("questDeadlineDays");
    label.firstChild.textContent = `${text} `;
    input.placeholder = type === "byDay" ? "10" : "3";
  }

  function updateQuestRepeatFields() {
    const repeatable = byId("questRepeatable").checked;
    const label = byId("questCooldownLabel");
    label.hidden = !repeatable;
    if (!repeatable) byId("questCooldownDays").value = "";
  }

  function updateQuestObjectiveFields() {
    const type = byId("questObjectiveType").value;
    const target = byId("questTarget");
    const host = byId("questTargetHost");
    const targetLabel = byId("questTargetLabel");
    host.replaceChildren();
    byId("questSayLineLabel").hidden = type !== "talkToNpc";
    byId("questItemAmountRow").hidden = type !== "bringItems";
    byId("questTileLabel").hidden = type !== "goToLocation";
    if (type === "battle") {
      targetLabel.firstChild.textContent = "Enemy ";
      const input = document.createElement("input");
      input.placeholder = "Enemy name";
      input.value = target.value || "";
      input.addEventListener("input", function syncEnemy() {
        target.value = input.value;
      });
      host.appendChild(input);
      return;
    }
    if (type === "goToLocation") {
      targetLabel.firstChild.textContent = "Level ";
      const input = document.createElement("input");
      input.readOnly = true;
      const levelIds = new Set(
        currentLevelSummaries().map((level) => level.id),
      );
      input.value = levelIds.has(target.value)
        ? target.value
        : currentServerLevelId ||
          staticGameContent?.activeLevelId ||
          currentLevelSummaries()[0]?.id ||
          "";
      target.value = input.value;
      const picker = document.createElement("div");
      picker.className = "level-picker-field";
      const browse = document.createElement("button");
      browse.type = "button";
      browse.textContent = "Browse Levels…";
      browse.addEventListener("click", function chooseLevel() {
        openLevelDestinationPicker(input);
      });
      input.addEventListener("change", function syncLevel() {
        target.value = input.value;
      });
      input.addEventListener("input", function syncLevel() {
        target.value = input.value;
      });
      picker.append(input, browse);
      host.appendChild(picker);
      return;
    }
    targetLabel.firstChild.textContent =
      type === "bringItems" ? "Recipient " : "NPC ";
    const select = document.createElement("select");
    const options = npcOptions();
    if (!options.length)
      select.appendChild(new Option("No NPCs on this level", ""));
    options.forEach((npc) => select.appendChild(new Option(npc.label, npc.id)));
    const hasNpcTarget = options.some((npc) => npc.id === target.value);
    if (
      target.value &&
      hasNpcTarget === false &&
      !currentLevelSummaries().some((level) => level.id === target.value)
    )
      select.appendChild(new Option(`Missing: ${target.value}`, target.value));
    select.value = hasNpcTarget
      ? target.value
      : options[0]?.id || target.value || "";
    target.value = select.value;
    select.addEventListener("change", function syncNpc() {
      target.value = select.value;
    });
    host.appendChild(select);
  }

  function questFromForm() {
    const id = cleanQuestId(byId("questId").value, activeQuestId || "quest");
    const deadlineType = byId("questDeadlineType").value;
    const deadlineValue = Math.floor(Number(byId("questDeadlineDays").value));
    const repeatable = byId("questRepeatable").checked;
    const cooldownDays = Math.max(
      0,
      Math.floor(Number(byId("questCooldownDays").value)) || 0,
    );
    const objectiveType = byId("questObjectiveType").value;
    const objective = { type: objectiveType };
    const target = String(byId("questTarget").value || "").trim();
    const itemId = String(byId("questItemId").value || "").trim();
    const sayText = String(byId("questSayLine").value || "").trim();
    const amount = Math.max(
      1,
      Math.floor(Number(byId("questAmount").value)) || 1,
    );
    const tile = String(byId("questTile").value || "")
      .split(",")
      .map((value) => Math.floor(Number(value.trim())));
    if (objectiveType === "talkToNpc") {
      objective.npcId = target;
      if (sayText) objective.sayText = sayText;
    }
    if (objectiveType === "battle") objective.enemy = target;
    if (objectiveType === "goToLocation") {
      objective.mapId = target;
      if (tile.length === 2 && tile.every(Number.isFinite)) {
        objective.x = tile[0];
        objective.y = tile[1];
      }
    }
    if (objectiveType === "bringItems") {
      objective.npcId = target;
      objective.itemId = itemId;
      objective.amount = amount;
    }
    const stageRewards = [];
    const rewardItem = String(byId("questRewardItem").value || "").trim();
    const rewardAmount = Math.max(
      1,
      Math.floor(Number(byId("questRewardAmount").value)) || 1,
    );
    const rewardGold = Math.floor(Number(byId("questRewardGold").value)) || 0;
    if (rewardItem)
      stageRewards.push({
        type: "item",
        itemId: rewardItem,
        amount: rewardAmount,
      });
    if (rewardGold > 0) stageRewards.push({ type: "gold", amount: rewardGold });

    // Start from the existing quest (to preserve stages we are not editing),
    // then overwrite the currently selected stage with the form's objective.
    const existing = activeQuest();
    const baseStages =
      existing && Array.isArray(existing.stages) && existing.stages.length
        ? JSON.parse(JSON.stringify(existing.stages))
        : [
            questModel.makeStage({
              id: "stage-1",
              name: "Stage 1",
              objective: {},
            }),
          ];
    const editedId = (activeStage(existing) || baseStages[0]).id;
    const stages = baseStages.map(function applyEdit(stage) {
      if (stage.id !== editedId) return stage;
      return questModel.makeStage({
        id: stage.id,
        name: String(byId("questStageName").value || stage.name || stage.id),
        objective: objective,
        rewards: stageRewards,
        dialogueUnlocks: stage.dialogueUnlocks,
        optional: stage.optional,
        next: stage.next,
      });
    });

    const quest = questModel.normalizeStagedQuest({
      id,
      name: String(byId("questName").value || id),
      description: String(byId("questDescription").value || ""),
      deadline:
        deadlineType && Number.isFinite(deadlineValue) && deadlineValue > 0
          ? {
              type: deadlineType,
              [deadlineType === "byDay" ? "day" : "days"]: deadlineValue,
            }
          : null,
      repeatable: repeatable,
      cooldownDays: repeatable ? cooldownDays : 0,
      stages: stages,
      rewards:
        existing && Array.isArray(existing.rewards) ? existing.rewards : [],
      meta: existing && existing.meta,
    });
    return quest;
  }

  function saveQuestForm(event, options = {}) {
    event?.preventDefault?.();
    const quest = questFromForm();
    const duplicate = quests().find(
      (entry) => entry.id === quest.id && entry.id !== activeQuestId,
    );
    if (duplicate)
      return setStatus(`Quest id "${quest.id}" already exists`, true);

    // An id change is a rename, not a new quest: carry every reference across
    // rather than silently orphaning them. Only on an explicit save, so the
    // implicit saves used for stage switching never trigger it.
    const renaming =
      event &&
      activeQuestId &&
      quest.id !== activeQuestId &&
      quests().some((entry) => entry.id === activeQuestId);
    if (renaming) {
      const result = safeRename("quest", activeQuestId, quest.id);
      if (!result.ok) return false;
      activeQuestId = quest.id;
    }

    const index = quests().findIndex((entry) => entry.id === activeQuestId);
    if (index >= 0) quests()[index] = quest;
    else quests().push(quest);
    activeQuestId = quest.id;
    renderQuestEditor();
    if (options.markDirty !== false && !renaming)
      markDirty(`${quest.name} saved`);
    return true;
  }

  function deleteQuest() {
    if (!activeQuestId) return;
    const removed = activeQuestId;
    if (!guardDelete("quest", removed)) return;
    staticGameContent.quests = quests().filter((quest) => quest.id !== removed);
    activeQuestId = staticGameContent.quests[0]?.id || null;
    renderQuestEditor();
    markDirty(`Quest "${removed}" deleted`);
  }

  function renderQuestEditor() {
    renderQuestList();
    const quest =
      quests().find((entry) => entry.id === activeQuestId) ||
      quests()[0] ||
      null;
    if (quest) {
      activeQuestId = quest.id;
      // Keep the active stage pointer valid for the current quest.
      const stages = Array.isArray(quest.stages) ? quest.stages : [];
      if (!stages.some((stage) => stage.id === activeStageId))
        activeStageId = stages[0]?.id || null;
      fillQuestForm(quest);
    } else {
      activeStageId = null;
    }
    renderReferencesPanel(
      byId("questReferences"),
      "quest",
      quest ? quest.id : null,
    );
    byId("deleteQuestButton").disabled = !quest;
    renderQuestWorkspace();
  }

  // ----- Card system editor -----

  function ensureCardContent() {
    if (!staticGameContent || typeof staticGameContent !== "object")
      staticGameContent = {};
    staticGameContent.cardSystem = cardSchema.normalizeCardSystem(
      staticGameContent.cardSystem || {},
    );
    staticGameContent.cards = Array.isArray(staticGameContent.cards)
      ? staticGameContent.cards.map((card) =>
          cardModel.normalizeCard(card, staticGameContent.cardSystem),
        )
      : [];
    staticGameContent.decks = Array.isArray(staticGameContent.decks)
      ? staticGameContent.decks.map(deckModel.normalizeDeck)
      : Array.isArray(staticGameContent.deckTemplates)
        ? staticGameContent.deckTemplates.map(deckModel.normalizeDeck)
        : [];
    delete staticGameContent.deckTemplates;
    return staticGameContent;
  }

  function currentCardSystem() {
    return ensureCardContent().cardSystem;
  }

  function cardDefinitions() {
    return ensureCardContent().cards;
  }

  function deckDefinitions() {
    return ensureCardContent().decks;
  }

  function parseCsv(value) {
    return String(value || "")
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean);
  }

  function formatCsv(value) {
    return (Array.isArray(value) ? value : []).join(", ");
  }

  function parseNumberMap(value) {
    const result = {};
    parseCsv(value).forEach(function parsePair(pair) {
      const pieces = pair.split(":");
      const key = String(pieces[0] || "").trim();
      if (!key) return;
      const number = Number(pieces.slice(1).join(":").trim());
      result[key] = Number.isFinite(number) ? number : 0;
    });
    return result;
  }

  function formatNumberMap(value) {
    return Object.entries(value || {})
      .map(([key, amount]) => `${key}:${amount}`)
      .join(", ");
  }

  function parseScalar(value) {
    const text = String(value ?? "").trim();
    if (text === "true") return true;
    if (text === "false") return false;
    if (text === "null") return null;
    if (text !== "" && Number.isFinite(Number(text))) return Number(text);
    return text;
  }

  function mapDraft(kind) {
    return kind === "cost" ? cardCostDraft : cardStatsDraft;
  }

  function setMapDraft(kind, value) {
    if (kind === "cost") cardCostDraft = value;
    else cardStatsDraft = value;
  }

  function mapVocabulary(kind) {
    const system = currentCardSystem();
    return kind === "cost" ? system.resources : system.stats;
  }

  function syncCardHiddenMaps() {
    byId("cardCost").value = formatNumberMap(cardCostDraft);
    byId("cardStats").value = formatNumberMap(cardStatsDraft);
  }

  function renderCardMapBuilder(kind) {
    const host = byId(kind === "cost" ? "cardCostBuilder" : "cardStatsBuilder");
    if (!host) return;
    host.replaceChildren();
    const draft = mapDraft(kind);
    const keys = Array.from(
      new Set(mapVocabulary(kind).concat(Object.keys(draft || {}))),
    );
    if (!keys.length) {
      const empty = document.createElement("p");
      empty.className = "card-builder-empty";
      empty.textContent =
        kind === "cost"
          ? "No resources yet. Add one here or define resources in Card System."
          : "No stats yet. Add one here or define stats in Card System.";
      host.appendChild(empty);
    }
    keys.forEach(function appendRow(key) {
      host.appendChild(createCardMapRow(kind, key, draft[key] ?? 0));
    });
    syncCardHiddenMaps();
  }

  function createCardMapRow(kind, key, value) {
    const row = document.createElement("div");
    row.className = "card-map-row";
    const keyInput = document.createElement("input");
    keyInput.placeholder = kind === "cost" ? "resource" : "stat";
    keyInput.value = key || "";
    const valueInput = document.createElement("input");
    valueInput.type = "number";
    valueInput.step = "1";
    valueInput.value = Number.isFinite(Number(value)) ? Number(value) : 0;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.addEventListener("click", function removeRow() {
      updateMapDraftFromDom(kind);
      const next = mapDraft(kind);
      delete next[keyInput.value.trim()];
      setMapDraft(kind, next);
      renderCardMapBuilder(kind);
      updateCardPreviewAndValidation();
    });
    [keyInput, valueInput].forEach(function bind(input) {
      input.addEventListener("input", function updateDraft() {
        updateMapDraftFromDom(kind);
        syncCardHiddenMaps();
        updateCardPreviewAndValidation();
      });
    });
    row.append(keyInput, valueInput, remove);
    return row;
  }

  function updateMapDraftFromDom(kind) {
    const host = byId(kind === "cost" ? "cardCostBuilder" : "cardStatsBuilder");
    const next = {};
    host?.querySelectorAll(".card-map-row").forEach(function collect(row) {
      const inputs = row.querySelectorAll("input");
      const key = String(inputs[0]?.value || "").trim();
      if (!key) return;
      const value = Number(inputs[1]?.value);
      next[key] = Number.isFinite(value) ? value : 0;
    });
    setMapDraft(kind, next);
  }

  function addCardMapRow(kind) {
    updateMapDraftFromDom(kind);
    const draft = mapDraft(kind);
    const vocabulary = mapVocabulary(kind);
    let key =
      vocabulary.find((entry) => !(entry in draft)) ||
      (kind === "cost" ? "resource" : "stat");
    let index = 2;
    while (key in draft)
      key = `${kind === "cost" ? "resource" : "stat"}-${index++}`;
    draft[key] = 0;
    setMapDraft(kind, draft);
    renderCardMapBuilder(kind);
    updateCardPreviewAndValidation();
  }

  function syncCardEffectsHidden() {
    byId("cardEffects").value = cardEffectsDraft.length
      ? JSON.stringify(cardEffectsDraft, null, 2)
      : "";
  }

  function effectParamEntries(effect) {
    return Object.entries(effect || {}).filter(function keep(entry) {
      return !["id", "trigger", "action", "type"].includes(entry[0]);
    });
  }

  function renderCardEffectsBuilder() {
    const list = byId("cardEffectsList");
    if (!list) return;
    list.replaceChildren();
    fillDatalist("cardEffectActionOptions", currentCardSystem().effectTypes);
    if (!cardEffectsDraft.length) {
      const empty = document.createElement("p");
      empty.className = "card-builder-empty";
      empty.textContent =
        "No effects. Add an effect and choose an action from the card system vocabulary.";
      list.appendChild(empty);
    }
    cardEffectsDraft.forEach(function append(effect, index) {
      list.appendChild(createCardEffectEditor(effect, index));
    });
    syncCardEffectsHidden();
    updateCardPreviewAndValidation();
  }

  function createCardEffectEditor(effect, index) {
    const card = document.createElement("article");
    card.className = "card-effect-card";
    const header = document.createElement("header");
    const title = document.createElement("strong");
    title.textContent = `Effect ${index + 1}`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "small";
    remove.textContent = "Remove";
    remove.addEventListener("click", function removeEffect() {
      cardEffectsDraft.splice(index, 1);
      renderCardEffectsBuilder();
    });
    header.append(title, remove);

    const row = document.createElement("div");
    row.className = "field-row";
    const triggerLabel = document.createElement("label");
    triggerLabel.textContent = "Trigger";
    const trigger = document.createElement("input");
    trigger.placeholder = "onPlay";
    trigger.value = effect.trigger || "";
    triggerLabel.appendChild(trigger);
    const actionLabel = document.createElement("label");
    actionLabel.textContent = "Action";
    const action = document.createElement("input");
    action.setAttribute("list", "cardEffectActionOptions");
    action.placeholder = "draw";
    action.value = effect.action || "";
    actionLabel.appendChild(action);
    row.append(triggerLabel, actionLabel);

    const params = document.createElement("div");
    params.className = "effect-param-list";
    effectParamEntries(effect).forEach(function appendParam(entry) {
      params.appendChild(createEffectParamRow(index, entry[0], entry[1]));
    });
    const addParam = document.createElement("button");
    addParam.type = "button";
    addParam.className = "small";
    addParam.textContent = "Add Parameter";
    addParam.addEventListener("click", function addParameter() {
      params.appendChild(createEffectParamRow(index, "amount", 1));
      updateEffectDraftFromCard(index, card);
    });

    [trigger, action].forEach(function bind(input) {
      input.addEventListener("input", function updateEffect() {
        updateEffectDraftFromCard(index, card);
      });
    });
    card.append(header, row, params, addParam);
    return card;
  }

  function createEffectParamRow(index, key, value) {
    const row = document.createElement("div");
    row.className = "effect-param-row";
    const keyInput = document.createElement("input");
    keyInput.placeholder = "key";
    keyInput.value = key || "";
    const valueInput = document.createElement("input");
    valueInput.placeholder = "value";
    valueInput.value = value == null ? "" : String(value);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.addEventListener("click", function removeParam() {
      const card = row.closest(".card-effect-card");
      row.remove();
      updateEffectDraftFromCard(index, card);
    });
    [keyInput, valueInput].forEach(function bind(input) {
      input.addEventListener("input", function updateParam() {
        updateEffectDraftFromCard(index, row.closest(".card-effect-card"));
      });
    });
    row.append(keyInput, valueInput, remove);
    return row;
  }

  function updateEffectDraftFromCard(index, card) {
    if (!card || !cardEffectsDraft[index]) return;
    const trigger = card.querySelector("label:nth-child(1) input")?.value || "";
    const action = card.querySelector("label:nth-child(2) input")?.value || "";
    const next = {
      id: cardEffectsDraft[index].id || `effect-${index + 1}`,
      trigger: trigger.trim(),
      action: action.trim(),
    };
    card
      .querySelectorAll(".effect-param-row")
      .forEach(function collectParam(row) {
        const inputs = row.querySelectorAll("input");
        const key = String(inputs[0]?.value || "").trim();
        if (!key || ["id", "trigger", "action", "type"].includes(key)) return;
        next[key] = parseScalar(inputs[1]?.value);
      });
    cardEffectsDraft[index] = next;
    syncCardEffectsHidden();
    updateCardPreviewAndValidation();
  }

  function addCardEffect() {
    const index = cardEffectsDraft.length + 1;
    const action = currentCardSystem().effectTypes[0] || "";
    cardEffectsDraft.push({ id: `effect-${index}`, trigger: "", action });
    renderCardEffectsBuilder();
  }

  function parseDeckEntries(value) {
    return String(value || "")
      .split(/\n+/)
      .map(function parseLine(line) {
        const parts = line
          .split(/[,\s]+/)
          .map((part) => part.trim())
          .filter(Boolean);
        if (!parts.length) return null;
        return {
          cardId: parts[0],
          count: Math.max(1, Math.floor(Number(parts[1])) || 1),
        };
      })
      .filter(Boolean);
  }

  function formatDeckEntries(entries) {
    return (Array.isArray(entries) ? entries : [])
      .map((entry) => `${entry.cardId}, ${entry.count}`)
      .join("\n");
  }

  function renderCardEditor() {
    ensureCardContent();
    renderCardSystemForm();
    renderCardLists();
    fillCardForm(
      cardDefinitions().find((card) => card.id === activeCardId) ||
        cardDefinitions()[0] ||
        null,
    );
    fillDeckForm(
      deckDefinitions().find((deck) => deck.id === activeDeckId) ||
        deckDefinitions()[0] ||
        null,
    );
  }

  function renderCardSystemForm() {
    const system = currentCardSystem();
    byId("cardSystemTypes").value = formatCsv(system.types);
    byId("cardSystemRarities").value = formatCsv(system.rarities);
    byId("cardSystemSets").value = formatCsv(system.sets);
    byId("cardSystemResources").value = formatCsv(system.resources);
    byId("cardSystemStats").value = formatCsv(system.stats);
    byId("cardSystemKeywords").value = formatCsv(system.keywords);
    byId("cardSystemEffects").value = formatCsv(system.effectTypes);
    byId("deckMinCards").value = system.deckRules.minCards || "";
    byId("deckMaxCards").value = system.deckRules.maxCards || "";
    byId("deckMaxCopies").value = system.deckRules.maxCopies || "";
    byId("deckSideboardMax").value = system.deckRules.sideboardMaxCards || "";
    fillDatalist("cardTypeOptions", system.types);
    fillDatalist("cardRarityOptions", system.rarities);
    fillDatalist("cardSetOptions", system.sets);
  }

  function fillDatalist(id, values) {
    const list = byId(id);
    if (!list) return;
    list.replaceChildren();
    (Array.isArray(values) ? values : []).forEach((value) =>
      list.appendChild(new Option(value, value)),
    );
  }

  function cardSystemFromForm() {
    return cardSchema.normalizeCardSystem({
      types: parseCsv(byId("cardSystemTypes").value),
      rarities: parseCsv(byId("cardSystemRarities").value),
      sets: parseCsv(byId("cardSystemSets").value),
      resources: parseCsv(byId("cardSystemResources").value),
      stats: parseCsv(byId("cardSystemStats").value),
      keywords: parseCsv(byId("cardSystemKeywords").value),
      effectTypes: parseCsv(byId("cardSystemEffects").value),
      deckRules: {
        minCards: byId("deckMinCards").value,
        maxCards: byId("deckMaxCards").value,
        maxCopies: byId("deckMaxCopies").value,
        sideboardMaxCards: byId("deckSideboardMax").value,
      },
    });
  }

  function saveCardSystemForm() {
    ensureCardContent();
    staticGameContent.cardSystem = cardSystemFromForm();
    staticGameContent.cards = cardDefinitions().map((card) =>
      cardModel.normalizeCard(card, staticGameContent.cardSystem),
    );
    renderCardEditor();
    markDirty("Card system saved");
  }

  function renderCardLists() {
    const cardList = byId("cardList");
    cardList.replaceChildren();
    cardDefinitions().forEach(function appendCard(card) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `entity-entry${card.id === activeCardId ? " active" : ""}`;
      button.textContent = `${card.name || card.id} · ${card.type || "card"}`;
      button.addEventListener("click", function selectCard() {
        activeCardId = card.id;
        fillCardForm(card);
        renderCardLists();
      });
      cardList.appendChild(button);
    });
    if (!cardList.children.length) cardList.textContent = "No cards yet.";

    const deckList = byId("deckList");
    deckList.replaceChildren();
    deckDefinitions().forEach(function appendDeck(deck) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `entity-entry${deck.id === activeDeckId ? " active" : ""}`;
      button.textContent = `${deck.name || deck.id} · ${deckModel.deckSize(deck)} cards`;
      button.addEventListener("click", function selectDeck() {
        activeDeckId = deck.id;
        fillDeckForm(deck);
        renderCardLists();
      });
      deckList.appendChild(button);
    });
    if (!deckList.children.length)
      deckList.textContent = "No deck templates yet.";
  }

  function createNewCard() {
    ensureCardContent();
    const system = currentCardSystem();
    const card = cardModel.createCard(
      {
        id: `card-${cardDefinitions().length + 1}`,
        name: "New Card",
        type: system.types[0] || "",
        rarity: system.rarities[0] || "",
        setId: system.sets[0] || "",
      },
      system,
    );
    staticGameContent.cards.push(card);
    activeCardId = card.id;
    renderCardEditor();
    markDirty("Card created");
  }

  function fillCardForm(card) {
    const selected = card || cardModel.createCard({}, currentCardSystem());
    activeCardId = card ? selected.id : null;
    cardCostDraft = Object.assign({}, selected.cost || {});
    cardStatsDraft = Object.assign({}, selected.stats || {});
    cardEffectsDraft = JSON.parse(JSON.stringify(selected.effects || []));
    byId("cardId").value = selected.id || "";
    byId("cardName").value = selected.name || "";
    byId("cardType").value = selected.type || "";
    byId("cardRarity").value = selected.rarity || "";
    byId("cardSet").value = selected.setId || "";
    byId("cardArt").value = selected.art || "";
    byId("cardTags").value = formatCsv(selected.tags);
    byId("cardKeywords").value = formatCsv(selected.keywords);
    byId("cardRulesText").value = selected.rulesText || "";
    renderCardMapBuilder("cost");
    renderCardMapBuilder("stat");
    renderCardEffectsBuilder();
    byId("deleteCardButton").disabled = !card;
    updateCardPreviewAndValidation();
  }

  function cardFromForm() {
    updateMapDraftFromDom("cost");
    updateMapDraftFromDom("stat");
    syncCardHiddenMaps();
    syncCardEffectsHidden();
    return cardModel.normalizeCard(
      {
        id: byId("cardId").value,
        name: byId("cardName").value,
        type: byId("cardType").value,
        rarity: byId("cardRarity").value,
        setId: byId("cardSet").value,
        art: byId("cardArt").value,
        cost: cardCostDraft,
        stats: cardStatsDraft,
        tags: parseCsv(byId("cardTags").value),
        keywords: parseCsv(byId("cardKeywords").value),
        rulesText: byId("cardRulesText").value,
        effects: cardEffectsDraft,
      },
      currentCardSystem(),
    );
  }

  function updateCardPreviewAndValidation() {
    let card;
    try {
      card = cardFromForm();
    } catch (error) {
      byId("cardValidation").textContent = error.message;
      byId("cardValidation").classList.add("error");
      return;
    }
    byId("cardPreviewName").textContent = card.name || "New Card";
    byId("cardPreviewMeta").textContent = [
      card.type || "No type",
      card.rarity,
      card.setId,
    ]
      .filter(Boolean)
      .join(" · ");
    const chips = byId("cardPreviewChips");
    chips.replaceChildren();
    Object.entries(card.cost || {}).forEach(([key, value]) =>
      chips.appendChild(cardChip(`${key} ${value}`, "cost")),
    );
    Object.entries(card.stats || {}).forEach(([key, value]) =>
      chips.appendChild(cardChip(`${key} ${value}`, "stat")),
    );
    (card.keywords || []).forEach((keyword) =>
      chips.appendChild(cardChip(keyword, "keyword")),
    );
    byId("cardPreviewRules").textContent = card.rulesText || "No rules text.";
    const effects = byId("cardPreviewEffects");
    effects.replaceChildren();
    (card.effects || []).forEach(function appendEffect(effect) {
      const li = document.createElement("li");
      const params = effectParamEntries(effect)
        .map(([key, value]) => `${key}: ${value}`)
        .join(", ");
      li.textContent = `${effect.trigger || "Any time"} -> ${effect.action || "No action"}${params ? ` (${params})` : ""}`;
      effects.appendChild(li);
    });
    const report = cardValidator.validateCard(card, currentCardSystem());
    const validation = byId("cardValidation");
    const errors = report.problems.filter(
      (problem) => problem.severity === cardValidator.ERROR,
    );
    const warnings = report.problems.filter(
      (problem) => problem.severity !== cardValidator.ERROR,
    );
    validation.classList.toggle("error", errors.length > 0);
    validation.textContent = errors.length
      ? errors.map((problem) => problem.message).join(" ")
      : warnings.length
        ? warnings.map((problem) => problem.message).join(" ")
        : "Card looks valid.";
  }

  function cardChip(text, tone) {
    const chip = document.createElement("span");
    chip.className = `card-chip ${tone || ""}`;
    chip.textContent = text;
    return chip;
  }

  function saveCardForm(event, options = {}) {
    event?.preventDefault?.();
    try {
      ensureCardContent();
      const card = cardFromForm();
      const duplicate = cardDefinitions().find(
        (entry) => entry.id === card.id && entry.id !== activeCardId,
      );
      if (duplicate)
        return setStatus(`Card id "${card.id}" already exists`, true);
      const index = cardDefinitions().findIndex(
        (entry) => entry.id === activeCardId,
      );
      if (index >= 0) staticGameContent.cards[index] = card;
      else staticGameContent.cards.push(card);
      activeCardId = card.id;
      renderCardEditor();
      if (options.markDirty !== false) markDirty(`${card.name} saved`);
      return true;
    } catch (error) {
      setStatus(error.message, true);
      return false;
    }
  }

  function deleteCard() {
    if (!activeCardId) return;
    const usedBy = deckDefinitions().filter((deck) =>
      deck.cards.some((entry) => entry.cardId === activeCardId),
    );
    if (usedBy.length) {
      setStatus(
        `Cannot delete card "${activeCardId}" because ${usedBy.length} deck${usedBy.length === 1 ? "" : "s"} use it.`,
        true,
      );
      return;
    }
    staticGameContent.cards = cardDefinitions().filter(
      (card) => card.id !== activeCardId,
    );
    activeCardId = staticGameContent.cards[0]?.id || null;
    renderCardEditor();
    markDirty("Card deleted");
  }

  function createNewDeck() {
    ensureCardContent();
    const deck = deckModel.normalizeDeck({
      id: `deck-${deckDefinitions().length + 1}`,
      name: "New Deck",
      cards: cardDefinitions()[0]
        ? [{ cardId: cardDefinitions()[0].id, count: 1 }]
        : [],
    });
    staticGameContent.decks.push(deck);
    activeDeckId = deck.id;
    renderCardEditor();
    markDirty("Deck created");
  }

  function fillDeckForm(deck) {
    const selected = deck || deckModel.normalizeDeck({});
    activeDeckId = deck ? selected.id : null;
    byId("deckId").value = selected.id || "";
    byId("deckName").value = selected.name || "";
    byId("deckOwner").value = selected.ownerId || "";
    byId("deckFormat").value = selected.formatId || "";
    byId("deckCards").value = formatDeckEntries(selected.cards);
    byId("deleteDeckButton").disabled = !deck;
  }

  function deckFromForm() {
    return deckModel.normalizeDeck({
      id: byId("deckId").value,
      name: byId("deckName").value,
      ownerId: byId("deckOwner").value,
      formatId: byId("deckFormat").value,
      cards: parseDeckEntries(byId("deckCards").value),
    });
  }

  function saveDeckForm(event, options = {}) {
    event?.preventDefault?.();
    ensureCardContent();
    const deck = deckFromForm();
    const duplicate = deckDefinitions().find(
      (entry) => entry.id === deck.id && entry.id !== activeDeckId,
    );
    if (duplicate)
      return setStatus(`Deck id "${deck.id}" already exists`, true);
    const index = deckDefinitions().findIndex(
      (entry) => entry.id === activeDeckId,
    );
    if (index >= 0) staticGameContent.decks[index] = deck;
    else staticGameContent.decks.push(deck);
    activeDeckId = deck.id;
    renderCardEditor();
    if (options.markDirty !== false) markDirty(`${deck.name} saved`);
    return true;
  }

  function deleteDeck() {
    if (!activeDeckId) return;
    staticGameContent.decks = deckDefinitions().filter(
      (deck) => deck.id !== activeDeckId,
    );
    activeDeckId = staticGameContent.decks[0]?.id || null;
    renderCardEditor();
    markDirty("Deck deleted");
  }

  function renderQuestDraftWorkspace() {
    if (activeInspectorTab === "quest" && !byId("questWorkspace").hidden)
      renderQuestWorkspace(questFromForm());
  }

  function renderQuestList() {
    const list = byId("questList");
    if (!list) return;
    list.replaceChildren();
    quests().forEach(function appendQuest(quest) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `entity-entry${quest.id === activeQuestId ? " active" : ""}`;
      button.textContent = quest.name || quest.id;
      button.addEventListener("click", function selectQuest() {
        if (activeQuestId) saveQuestForm(null, { markDirty: false });
        activeQuestId = quest.id;
        renderQuestEditor();
      });
      list.appendChild(button);
    });
    if (!list.children.length) list.textContent = "No quests yet.";
  }

  function renderQuestWorkspace(draftQuest = null) {
    const title = byId("questWorkspaceTitle");
    const summary = byId("questWorkspaceSummary");
    const flow = byId("questFlow");
    if (!title || !summary || !flow) return;
    const quest =
      draftQuest ||
      quests().find((entry) => entry.id === activeQuestId) ||
      quests()[0] ||
      null;
    flow.replaceChildren();
    if (!quest) {
      title.textContent = "No quest selected";
      summary.textContent =
        "Create a quest to author objectives, rewards, timing, and repeat rules.";
      flow.appendChild(questEmptyState());
      return;
    }
    title.textContent = quest.name || quest.id;
    summary.textContent = quest.description || quest.id;
    const overview = document.createElement("section");
    overview.className = "quest-flow-grid";
    const stages = Array.isArray(quest.stages) ? quest.stages : [];
    const stageCards = stages.map(function toCard(stage, index) {
      return questStageCard(stage, index, stages.length, quest);
    });
    overview.append(
      questFlowCard(
        "Offer",
        questStartSummary(quest),
        [["Quest ID", quest.id]],
        "start",
      ),
      ...stageCards,
      questFlowCard(
        "Timing",
        questTimingSummary(quest),
        questTimingDetails(quest),
        "timing",
      ),
      questFlowCard(
        "Rewards",
        questRewardsSummary(quest),
        questRewardDetails(quest),
        "reward",
      ),
      questFlowCard(
        "Completed",
        questRepeatSummary(quest),
        questRepeatDetails(quest),
        "repeat",
      ),
      questFlowCard(
        "Validation",
        questValidationSummary(quest),
        questValidationDetails(quest),
        questValidationIssues(quest).length ? "warning" : "ok",
      ),
    );
    flow.appendChild(overview);
  }

  function questStageCard(stage, index, total, quest) {
    const objective = stage && stage.objective ? stage.objective : {};
    const title = `Stage ${index + 1}${total > 1 ? "" : ""}: ${stage.name || stage.id}`;
    const details = questObjectiveDetails(objective);
    const stageRewards = Array.isArray(stage.rewards) ? stage.rewards : [];
    if (stageRewards.length)
      details.push([
        "Rewards",
        stageRewards.map(questRewardLabel).filter(Boolean).join(", "),
      ]);
    const isActive = activeStage(quest) && stage.id === activeStage(quest).id;
    return questFlowCard(
      title,
      questObjectiveSummary(objective),
      details,
      isActive ? "objective active" : "objective",
    );
  }

  function questEmptyState() {
    const empty = document.createElement("div");
    empty.className = "quest-empty-state";
    empty.innerHTML =
      "<strong>No quests in this content pack.</strong><span>Use New Quest to start a real authored quest.</span>";
    return empty;
  }

  function questFlowCard(title, body, details, tone = "") {
    const card = document.createElement("article");
    card.className = `quest-flow-card ${tone}`;
    const heading = document.createElement("h3");
    heading.textContent = title;
    const text = document.createElement("p");
    text.textContent = body || "Not configured.";
    card.append(heading, text);
    const list = Array.isArray(details) ? details : [];
    if (list.length) {
      const dl = document.createElement("dl");
      list.forEach(function appendDetail(detail) {
        const pair = Array.isArray(detail) ? detail : ["", detail];
        const dt = document.createElement("dt");
        dt.textContent = pair[0];
        const dd = document.createElement("dd");
        dd.textContent = pair[1];
        dl.append(dt, dd);
      });
      card.appendChild(dl);
    }
    return card;
  }

  function questStartSummary(quest) {
    const starters = dialogueStartQuestRefs(quest.id);
    if (starters.length)
      return `Started by ${starters.length} dialogue action${starters.length === 1 ? "" : "s"}.`;
    return "No dialogue currently starts this quest.";
  }

  function dialogueStartQuestRefs(questId) {
    const refs = [];
    dialogues.forEach(function scanGraph(graph) {
      const serialized = graph.serialize();
      serialized.nodes.forEach(function scanNode(node) {
        (node.effects || []).forEach(function scanEffect(effect) {
          if (
            effect.type === "startQuest" &&
            (effect.questId || effect.id) === questId
          )
            refs.push(serialized.name || serialized.id);
        });
        (node.choices || []).forEach(function scanChoice(choice) {
          (choice.effects || []).forEach(function scanChoiceEffect(effect) {
            if (
              effect.type === "startQuest" &&
              (effect.questId || effect.id) === questId
            )
              refs.push(`${serialized.name || serialized.id}: ${choice.label}`);
          });
        });
      });
    });
    return refs;
  }

  function questObjectiveSummary(objective) {
    if (objective.type === "talkToNpc")
      return objective.sayText
        ? `Say "${objective.sayText}" to ${npcLabelForId(objective.npcId)}.`
        : `Talk to ${npcLabelForId(objective.npcId)}.`;
    if (objective.type === "bringItems")
      return `Bring ${objective.amount || 1} ${itemNameForId(objective.itemId)} to ${npcLabelForId(objective.npcId)}.`;
    if (objective.type === "battle")
      return `Win a battle against ${objective.enemy || "an enemy"}.`;
    if (objective.type === "goToLocation")
      return `Go to ${objective.mapId || "a level"}${Number.isFinite(Number(objective.x)) ? ` at ${objective.x}, ${objective.y}` : ""}.`;
    return "No objective configured.";
  }

  function questObjectiveDetails(objective) {
    const details = [["Type", objective.type || "Missing"]];
    if (objective.npcId) details.push(["NPC", npcLabelForId(objective.npcId)]);
    if (objective.itemId)
      details.push(["Item", itemNameForId(objective.itemId)]);
    if (objective.amount) details.push(["Amount", String(objective.amount)]);
    if (objective.mapId) details.push(["Level", objective.mapId]);
    if (objective.enemy) details.push(["Enemy", objective.enemy]);
    return details;
  }

  function questTimingSummary(quest) {
    if (!quest.deadline) return "No deadline.";
    if (quest.deadline.type === "byDay")
      return `Must end by day ${quest.deadline.day}.`;
    if (quest.deadline.type === "withinDays")
      return `Timer lasts ${quest.deadline.days} day${Number(quest.deadline.days) === 1 ? "" : "s"}.`;
    return "Custom timing.";
  }

  function questTimingDetails(quest) {
    if (!quest.deadline) return [["Deadline", "None"]];
    return Object.entries(quest.deadline).map(([key, value]) => [
      capitalize(key),
      String(value),
    ]);
  }

  function questRewardsSummary(quest) {
    const rewards = Array.isArray(quest.rewards) ? quest.rewards : [];
    return rewards.length
      ? rewards.map(questRewardLabel).filter(Boolean).join(", ")
      : "No rewards.";
  }

  function questRewardDetails(quest) {
    const rewards = Array.isArray(quest.rewards) ? quest.rewards : [];
    return rewards.length
      ? rewards.map((reward) => ["Reward", questRewardLabel(reward)])
      : [["Rewards", "None"]];
  }

  function questRewardLabel(reward) {
    if (reward.type === "gold") return `${reward.amount || 0} gold`;
    if (reward.type === "item")
      return `${reward.amount || 1} ${itemNameForId(reward.itemId)}`;
    return "";
  }

  function questRepeatSummary(quest) {
    if (!quest.repeatable) return "Completes once by default.";
    const days = Math.max(0, Math.floor(Number(quest.cooldownDays)) || 0);
    return days
      ? `Repeatable after ${days} day${days === 1 ? "" : "s"}.`
      : "Repeatable immediately.";
  }

  function questRepeatDetails(quest) {
    return [
      ["Repeatable", quest.repeatable ? "Yes" : "No"],
      [
        "Cooldown",
        quest.repeatable
          ? `${Math.max(0, Math.floor(Number(quest.cooldownDays)) || 0)} days`
          : "Not repeatable",
      ],
    ];
  }

  function questValidationIssues(quest) {
    const issues = [];
    if (!quest.id) issues.push("Quest ID is missing.");
    const stages = Array.isArray(quest.stages) ? quest.stages : [];
    if (!stages.length) issues.push("Quest has no stages.");
    stages.forEach(function checkStage(stage, index) {
      const objective = stage && stage.objective ? stage.objective : {};
      const where = stages.length > 1 ? `Stage ${index + 1}: ` : "";
      if (!objective.type) issues.push(`${where}objective type is missing.`);
      if (
        ["talkToNpc", "bringItems"].includes(objective.type) &&
        objective.npcId &&
        !npcOptions().some((npc) => npc.id === objective.npcId)
      )
        issues.push(
          `${where}target NPC "${objective.npcId}" is not on this level.`,
        );
      if (objective.type === "bringItems" && !objective.itemId)
        issues.push(`${where}bring-items objective has no item.`);
      if (objective.type === "goToLocation" && !objective.mapId)
        issues.push(`${where}location objective has no level.`);
    });
    if (!dialogueStartQuestRefs(quest.id).length)
      issues.push("No dialogue action starts this quest.");
    return issues;
  }

  function questValidationSummary(quest) {
    const issues = questValidationIssues(quest);
    return issues.length
      ? `${issues.length} issue${issues.length === 1 ? "" : "s"} to fix.`
      : "Quest looks buildable.";
  }

  function questValidationDetails(quest) {
    const issues = questValidationIssues(quest);
    return issues.length
      ? issues.map((issue) => ["Issue", issue])
      : [["Status", "No obvious issues"]];
  }

  function npcLabelForId(npcId) {
    const option = npcOptions().find((npc) => npc.id === npcId);
    return option ? option.label : npcId || "No NPC selected";
  }

  function renderNpcList() {
    const list = byId("npcList");
    list.replaceChildren();
    world.listElements("npc").forEach(function appendNpc(element) {
      const npc = npcApi.worldElementToNpc(element);
      const button = document.createElement("button");
      button.type = "button";
      button.className = `entity-entry${element.id === selectedNpcElementId ? " active" : ""}`;
      const icon = frameIcon(`${npc.sprite || "hero"}_down_0`, 18);
      if (icon) button.appendChild(icon);
      button.append(`${npc.name}  ·  ${npc.x},${npc.y}`);
      button.addEventListener("click", function select() {
        setSelection([{ kind: "npc", id: element.id }], true);
        renderNpcList();
        drawLevel();
      });
      list.appendChild(button);
    });
    if (!list.children.length) list.textContent = "No NPCs yet.";
  }

  // ----- World objects (buildings, doors, signs, items, chests, decor) -----

  function worldObjects() {
    if (!Array.isArray(world.meta.objects)) world.meta.objects = [];
    return world.meta.objects;
  }

  function objectIndexAt(x, y) {
    const objects = worldObjects();
    // Prefer the topmost (last drawn) object whose footprint covers the tile.
    for (let i = objects.length - 1; i >= 0; i--) {
      const object = objects[i];
      const w = Number(object.w) || 1;
      const h = Number(object.h) || 1;
      if (
        x >= object.x &&
        x < object.x + w &&
        y >= object.y &&
        y < object.y + h
      )
        return i;
    }
    return -1;
  }

  function startPlacingObject(type) {
    pendingObjectType = type;
    selectedObjectIndex = -1;
    // Deselect any terrain/NPC brush so canvas clicks route to object placement.
    activeTool = null;
    document
      .querySelectorAll("#terrainTools .tool")
      .forEach(function clear(button) {
        button.classList.remove("active");
      });
    byId("activeToolLabel").textContent = `Placing: ${capitalize(type)}`;
    activateTab("object");
    byId("objectType").value = type;
    renderObjectFields(type);
    renderObjectList();
    document
      .querySelectorAll("#objectTools .tool")
      .forEach(function update(button) {
        button.classList.toggle("active", button.dataset.object === type);
      });
    setStatus(`Click a tile to place a ${type}`);
  }

  function placeObjectAt(type, x, y) {
    const schema = OBJECT_SCHEMA[type] || OBJECT_SCHEMA.item;
    const object = Object.assign(
      { type: type, x: x, y: y },
      JSON.parse(JSON.stringify(schema.defaults)),
    );
    if (type === "building" && !object.doorX)
      object.doorX = x + Math.floor((object.w || 1) / 2);
    if (type === "item" || type === "chest") {
      const base = type === "item" ? "item" : "chest";
      let suffix =
        worldObjects().filter((entry) => entry.type === type).length + 1;
      object.id = `${base}-${suffix}`;
      while (worldObjects().some((entry) => entry.id === object.id))
        object.id = `${base}-${++suffix}`;
    }
    worldObjects().push(object);
    pendingObjectType = null;
    document
      .querySelectorAll("#objectTools .tool")
      .forEach(function clear(button) {
        button.classList.remove("active");
      });
    selectObject(worldObjects().length - 1);
    markDirty(`${capitalize(type)} placed at ${x}, ${y}`);
  }

  // User picked a single object (list click / placement): make it the whole
  // selection, then show its inspector.
  function selectObject(index) {
    if (worldObjects()[index]) setSelection([{ kind: "object", index }], false);
    showObjectInspector(index);
  }

  function showObjectInspector(index) {
    selectedObjectIndex = index;
    const object = worldObjects()[index];
    if (!object) return;
    activateTab("object");
    byId("objectType").value = object.type;
    byId("objectX").value = object.x;
    byId("objectY").value = object.y;
    byId("objectHint").textContent =
      "Changes are committed automatically and included by Save Now.";
    byId("objectHint").classList.remove("error");
    renderObjectFields(object.type, object);
    renderObjectList();
  }

  function renderObjectFields(type, object) {
    const schema = OBJECT_SCHEMA[type] || OBJECT_SCHEMA.item;
    const container = byId("objectFields");
    container.replaceChildren();
    const fields = schema.size
      ? ["w", "h"].concat(schema.fields)
      : schema.fields;
    fields.forEach(function addField(key) {
      const value =
        object && object[key] !== undefined
          ? object[key]
          : (schema.defaults[key] ?? "");
      const label = document.createElement("label");
      label.append(fieldLabel(key));
      let control;
      if (key === "itemId") {
        control = buildItemInput(value || itemIdForName(object?.name));
      } else if (
        OBJECT_LEVEL_FIELDS.has(key) ||
        OBJECT_SPAWN_FIELDS.has(key) ||
        OBJECT_TRANSITION_FIELDS.has(key) ||
        OBJECT_CUTSCENE_FIELDS.has(key)
      ) {
        control = buildSearchableField(
          key,
          value == null ? "" : String(value),
          container,
        );
      } else {
        control = OBJECT_LONG_FIELDS.has(key)
          ? document.createElement("textarea")
          : document.createElement("input");
        if (control.tagName === "TEXTAREA") control.rows = 3;
        else
          control.type = OBJECT_BOOLEAN_FIELDS.has(key)
            ? "checkbox"
            : OBJECT_NUMBER_FIELDS.has(key)
              ? "number"
              : "text";
        if (OBJECT_BOOLEAN_FIELDS.has(key)) control.checked = Boolean(value);
        else control.value = value == null ? "" : value;
      }
      control.dataset.objectField = key;
      if (key === "itemId") {
        label.appendChild(buildItemPickerField(control));
      } else if (OBJECT_LEVEL_FIELDS.has(key)) {
        const picker = document.createElement("div");
        picker.className = "level-picker-field";
        const browse = document.createElement("button");
        browse.type = "button";
        browse.textContent = "Browse…";
        browse.addEventListener("click", function browseDestination() {
          openLevelDestinationPicker(control);
        });
        picker.append(control, browse);
        label.appendChild(picker);
      } else label.appendChild(control);
      container.appendChild(label);
    });
    if (type === "chest") renderChestContents(container, object);
  }

  function buildItemInput(value) {
    const input = document.createElement("input");
    input.type = "text";
    input.readOnly = true;
    input.value = value || itemOptions[0]?.value || "";
    input.title =
      itemOptions.find(function match(item) {
        return item.value === input.value;
      })?.displayLabel || input.value;
    return input;
  }

  function buildItemPickerField(input) {
    const picker = document.createElement("div");
    picker.className = "level-picker-field item-picker-field";
    const browse = document.createElement("button");
    browse.type = "button";
    browse.textContent = "Browse Items…";
    browse.addEventListener("click", function browseItems() {
      openItemLibrary(input);
    });
    picker.append(input, browse);
    return picker;
  }

  function buildQuestSelect(value, emptyLabel = "No quest") {
    const select = document.createElement("select");
    select.appendChild(new Option(emptyLabel, ""));
    quests().forEach((quest) =>
      select.appendChild(
        new Option(
          quest.name ? `${quest.name} (${quest.id})` : quest.id,
          quest.id,
        ),
      ),
    );
    if (value && !quests().some((quest) => quest.id === value))
      select.appendChild(new Option(`Missing: ${value}`, value));
    select.value = value || "";
    return select;
  }

  function chestContentsForEditor(object) {
    if (Array.isArray(object?.contents)) return object.contents;
    if (!object) return [{ itemId: "item_tonic", amount: 1 }];
    if (object.id === "cottage_chest")
      return [{ itemId: "item_map", amount: 1 }];
    if (object.id === "town_chest")
      return [
        { itemId: "item_tonic", amount: 1 },
        { itemId: "item_gold", amount: 15 },
      ];
    return [{ itemId: "item_tonic", amount: 1 }];
  }

  function renderChestContents(container, object) {
    const fieldset = document.createElement("fieldset");
    fieldset.className = "chest-contents";
    const legend = document.createElement("legend");
    legend.textContent = "Items in chest";
    fieldset.appendChild(legend);
    chestContentsForEditor(object).forEach(function appendContent(entry) {
      fieldset.appendChild(createChestContentRow(entry));
    });
    const add = document.createElement("button");
    add.type = "button";
    add.className = "small";
    add.textContent = "Add Item";
    add.addEventListener("click", function addItem() {
      fieldset.insertBefore(
        createChestContentRow({ itemId: itemOptions[0]?.value, amount: 1 }),
        add,
      );
    });
    fieldset.appendChild(add);
    container.appendChild(fieldset);
  }

  function createChestContentRow(entry) {
    const row = document.createElement("div");
    row.className = "chest-content-row";
    const item = buildItemInput(entry?.itemId || itemIdForName(entry?.name));
    item.dataset.chestItem = "id";
    const amount = document.createElement("input");
    amount.type = "number";
    amount.min = "1";
    amount.value = Math.max(1, Math.floor(Number(entry?.amount)) || 1);
    amount.dataset.chestItem = "amount";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.title = "Remove item";
    remove.addEventListener("click", function removeRow() {
      row.remove();
    });
    row.append(buildItemPickerField(item), amount, remove);
    return row;
  }

  // A datalist-backed text input: type-to-filter but still free-text tolerant.
  // Level fields list level ids; spawn fields list the spawns of the chosen level
  // and refresh whenever the sibling targetMap input changes.
  function buildSearchableField(key, value, container) {
    const input = document.createElement("input");
    input.type = "text";
    input.value = value;
    input.autocomplete = "off";
    const listId = `datalist-${key}`;
    input.setAttribute("list", listId);
    const datalist = document.createElement("datalist");
    datalist.id = listId;
    container.appendChild(datalist); // sibling of the field; referenced by input's list=
    if (OBJECT_LEVEL_FIELDS.has(key)) {
      populateDatalist(datalist, levelIdOptions());
      input.addEventListener("input", function refreshSpawns() {
        refreshSpawnDatalist(container);
      });
    } else if (OBJECT_TRANSITION_FIELDS.has(key)) {
      populateDatalist(
        datalist,
        sceneTransitions.map(function option(definition) {
          return { value: definition.id, label: definition.name };
        }),
      );
    } else if (OBJECT_CUTSCENE_FIELDS.has(key)) {
      populateDatalist(
        datalist,
        cutscenes.map(function option(definition) {
          return { value: definition.id, label: definition.name };
        }),
      );
    } else {
      populateDatalist(datalist, spawnOptionsForField(container));
    }
    return input;
  }

  function populateDatalist(datalist, options) {
    datalist.replaceChildren();
    options.forEach(function add(opt) {
      const option = document.createElement("option");
      option.value = opt.value;
      if (opt.label && opt.label !== opt.value) option.label = opt.label;
      datalist.appendChild(option);
    });
  }

  function levelIdOptions() {
    return currentLevelSummaries().map(function toOption(level) {
      return {
        value: level.id,
        label:
          level.name && level.name !== level.id
            ? `${level.name} (${level.id})`
            : level.id,
      };
    });
  }

  function levelSpawnNames(levelId) {
    const level = currentLevelSummaries().find((entry) => entry.id === levelId);
    const spawns =
      level && level.world && level.world.meta && level.world.meta.spawns;
    return spawns ? Object.keys(spawns) : [];
  }

  function spawnOptionsForField(container) {
    const targetMapInput = container.querySelector(
      '[data-object-field="targetMap"]',
    );
    const names = targetMapInput ? levelSpawnNames(targetMapInput.value) : [];
    // Always offer "entrance" — the interior default — even before a level is chosen.
    const set = new Set(["entrance", ...names]);
    return [...set].map((name) => ({ value: name }));
  }

  function refreshSpawnDatalist(container) {
    const spawnInput = container.querySelector(
      '[data-object-field="targetSpawn"]',
    );
    if (!spawnInput) return;
    const datalist = document.getElementById(spawnInput.getAttribute("list"));
    if (datalist) populateDatalist(datalist, spawnOptionsForField(container));
  }

  function fieldLabel(key) {
    const labels = {
      w: "Width",
      h: "Height",
      doorX: "Door column (tile X)",
      targetMap: "Target level (searchable)",
      targetSpawn: "Target spawn name",
      sceneTransitionId: "Scene animation (optional)",
      cutsceneId: "Cutscene",
      itemId: "Item",
      amount: "Amount",
      onCollide: "Trigger on collision",
      text: "Message text",
      label: "Interaction label",
    };
    return labels[key] || capitalize(key);
  }

  function saveObjectForm(event) {
    event.preventDefault();
    commitObjectForm();
  }

  function commitObjectForm(options = {}) {
    const type = byId("objectType").value;
    const schema = OBJECT_SCHEMA[type] || OBJECT_SCHEMA.item;
    const existing =
      selectedObjectIndex >= 0 ? worldObjects()[selectedObjectIndex] : null;
    const object = Object.assign(
      {},
      JSON.parse(JSON.stringify(schema.defaults)),
      existing || {},
      {
        type: type,
        x: Math.floor(Number(byId("objectX").value)),
        y: Math.floor(Number(byId("objectY").value)),
      },
    );
    byId("objectFields")
      .querySelectorAll("[data-object-field]")
      .forEach(function read(control) {
        const key = control.dataset.objectField;
        if (!key) return;
        object[key] = OBJECT_BOOLEAN_FIELDS.has(key)
          ? control.checked
          : OBJECT_NUMBER_FIELDS.has(key)
            ? Math.floor(Number(control.value)) || 0
            : control.value;
      });
    object.targetMap =
      typeof object.targetMap === "string"
        ? object.targetMap.trim()
        : object.targetMap;
    object.targetSpawn =
      typeof object.targetSpawn === "string"
        ? object.targetSpawn.trim()
        : object.targetSpawn;
    const destinationControl = byId("objectFields").querySelector(
      '[data-object-field="targetMap"]',
    );
    destinationControl?.removeAttribute("aria-invalid");
    if (["door", "transition"].includes(type) && !object.targetMap) {
      const message = `${capitalize(type)} was not saved: choose a target level.`;
      destinationControl?.setAttribute("aria-invalid", "true");
      byId("objectHint").textContent = message;
      byId("objectHint").classList.add("error");
      setStatus(message, true);
      return false;
    }
    const destination =
      object.targetMap &&
      currentLevelSummaries().find((level) => level.id === object.targetMap);
    if (
      ["door", "transition"].includes(type) &&
      object.targetMap &&
      !destination &&
      object.targetMap !== byId("levelId").value
    ) {
      const message = `${capitalize(type)} was not saved: target level "${object.targetMap}" does not exist.`;
      destinationControl?.setAttribute("aria-invalid", "true");
      byId("objectHint").textContent = message;
      byId("objectHint").classList.add("error");
      setStatus(message, true);
      return false;
    }
    if (type === "item") {
      object.name = itemNameForId(object.itemId);
      object.amount = Math.max(1, Math.floor(Number(object.amount)) || 1);
    }
    if (type === "chest")
      object.contents = Array.from(
        byId("objectFields").querySelectorAll(".chest-content-row"),
      ).map(function readRow(row) {
        const itemId = row.querySelector('[data-chest-item="id"]').value;
        return {
          itemId,
          name: itemNameForId(itemId),
          amount: Math.max(
            1,
            Math.floor(
              Number(row.querySelector('[data-chest-item="amount"]').value),
            ) || 1,
          ),
        };
      });
    // Preserve sensible sizes even if the width/height inputs were blanked.
    if (schema.size) {
      object.w = object.w || schema.defaults.w;
      object.h = object.h || schema.defaults.h;
    }
    const objects = worldObjects();
    if (selectedObjectIndex >= 0 && objects[selectedObjectIndex])
      objects[selectedObjectIndex] = object;
    else {
      objects.push(object);
      selectedObjectIndex = objects.length - 1;
    }
    renderObjectList();
    const destinationSpawns = destination?.world?.meta?.spawns || {};
    const missingSpawn =
      object.targetMap &&
      object.targetSpawn &&
      destination &&
      !destinationSpawns[object.targetSpawn];
    byId("objectHint").classList.toggle("error", Boolean(missingSpawn));
    byId("objectHint").textContent = missingSpawn
      ? `Saved, but "${object.targetMap}" has no "${object.targetSpawn}" spawn. The game will use a safe fallback.`
      : "Changes are committed automatically and included by Save Now.";
    if (options.markDirty !== false)
      markDirty(
        `${capitalize(type)} saved${object.targetMap ? ` → ${object.targetMap}` : ""}`,
      );
    return true;
  }

  function deleteSelectedObject() {
    // If the current object isn't in the multi-selection, delete just it.
    if (
      !selection.some(
        (e) => e.kind === "object" && e.index === selectedObjectIndex,
      ) &&
      selectedObjectIndex >= 0
    ) {
      setSelection([{ kind: "object", index: selectedObjectIndex }], false);
    }
    deleteSelection();
  }

  function renderObjectList() {
    const list = byId("objectList");
    list.replaceChildren();
    const objects = worldObjects();
    byId("objectListCount").textContent = objects.length;
    objects.forEach(function appendObject(object, index) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `entity-entry${index === selectedObjectIndex ? " active" : ""}`;
      const iconFrame =
        object.type === "building"
          ? `roof_${object.color || "brown"}`
          : object.type === "item"
            ? itemSpriteForId(object.itemId || itemIdForName(object.name))
            : OBJECT_ICON_FRAMES[object.type];
      const icon = frameIcon(iconFrame, 18);
      if (icon) button.appendChild(icon);
      const label = object.name || object.id || object.label || object.type;
      button.append(
        `${capitalize(object.type)} · ${label} · ${object.x},${object.y}`,
      );
      button.addEventListener("click", function select() {
        selectObject(index);
      });
      list.appendChild(button);
    });
    if (!objects.length)
      list.textContent = "No objects yet. Pick a type above and click the map.";
  }

  // ----- Current-level item tree -----

  function renderLevelItems() {
    const tree = byId("levelItemTree");
    if (!tree || !world) return;
    byId("levelItemsLevelName").textContent =
      byId("levelName").value || byId("levelId").value || "Current level";
    const query = String(byId("levelItemSearch")?.value || "")
      .trim()
      .toLowerCase();
    const records = [];

    world.listElements("npc").forEach(function collectNpc(element) {
      const npc = npcApi.worldElementToNpc(element);
      records.push({
        entry: { kind: "npc", id: element.id },
        group: "NPCs",
        label: npc.name || npc.id || "NPC",
        detail: npc.id || "NPC",
        x: npc.x,
        y: npc.y,
        icon: `${npc.sprite || "hero"}_down_0`,
        search:
          `npc ${npc.name || ""} ${npc.id || ""} ${npc.sprite || ""} ${npc.x} ${npc.y}`.toLowerCase(),
      });
    });
    worldObjects().forEach(function collectObject(object, index) {
      const type = object.type || "object";
      const label =
        object.name || object.id || object.label || capitalize(type);
      records.push({
        entry: { kind: "object", index: index },
        group: OBJECT_GROUP_LABELS[type] || `${capitalize(type)}s`,
        label: label,
        detail: capitalize(type),
        x: object.x,
        y: object.y,
        icon:
          type === "building"
            ? `roof_${object.color || "brown"}`
            : type === "item"
              ? itemSpriteForId(object.itemId || itemIdForName(object.name))
              : OBJECT_ICON_FRAMES[type],
        search:
          `${type} ${label} ${object.id || ""} ${object.label || ""} ${object.itemId || ""} ${object.x} ${object.y}`.toLowerCase(),
      });
    });

    const visible = query
      ? records.filter((record) => record.search.includes(query))
      : records;
    byId("levelItemCount").textContent = query
      ? `${visible.length} of ${records.length}`
      : `${records.length} item${records.length === 1 ? "" : "s"}`;
    tree.replaceChildren();

    if (!visible.length) {
      const empty = document.createElement("p");
      empty.className = "level-tree-empty";
      empty.textContent = query
        ? `No items match “${byId("levelItemSearch").value.trim()}”.`
        : "No objects or NPCs in this level.";
      tree.appendChild(empty);
      return;
    }

    const grouped = new Map();
    visible.forEach(function group(record) {
      if (!grouped.has(record.group)) grouped.set(record.group, []);
      grouped.get(record.group).push(record);
    });
    grouped.forEach(function appendGroup(groupRecords, groupName) {
      const details = document.createElement("details");
      details.className = "level-tree-group";
      details.open = true;
      const summary = document.createElement("summary");
      summary.append(groupName);
      const count = document.createElement("span");
      count.className = "tree-count";
      count.textContent = groupRecords.length;
      summary.appendChild(count);
      const children = document.createElement("div");
      children.className = "level-tree-children";
      children.setAttribute("role", "group");
      groupRecords.forEach(function appendItem(record) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `level-tree-item${isSelected(record.entry) ? " active" : ""}`;
        button.dataset.entryKey =
          record.entry.kind === "npc"
            ? `npc:${record.entry.id}`
            : `object:${record.entry.index}`;
        button.setAttribute("role", "treeitem");
        button.setAttribute(
          "aria-selected",
          isSelected(record.entry) ? "true" : "false",
        );
        const icon = frameIcon(record.icon, 18);
        if (icon) button.appendChild(icon);
        else {
          const spacer = document.createElement("span");
          spacer.setAttribute("aria-hidden", "true");
          button.appendChild(spacer);
        }
        const copy = document.createElement("span");
        copy.className = "tree-item-copy";
        copy.append(record.label);
        const detail = document.createElement("small");
        detail.textContent = record.detail;
        copy.appendChild(detail);
        button.appendChild(copy);
        const position = document.createElement("span");
        position.className = "tree-item-position";
        position.textContent = `${record.x},${record.y}`;
        button.appendChild(position);
        button.title = `${record.label} at ${record.x}, ${record.y}`;
        button.addEventListener("click", function selectLevelItem() {
          setSelection([record.entry], false);
          activeInspectorTab = record.entry.kind === "npc" ? "npc" : "object";
          updateLevelItemSelectionState();
          drawLevel();
        });
        button.addEventListener("dblclick", function inspectLevelItem() {
          setSelection([record.entry], true);
          renderNpcList();
          renderObjectList();
          drawLevel();
        });
        children.appendChild(button);
      });
      details.append(summary, children);
      tree.appendChild(details);
    });
  }

  function updateLevelItemSelectionState() {
    const selectedKeys = new Set(
      selection.map(function key(entry) {
        return entry.kind === "npc"
          ? `npc:${entry.id}`
          : `object:${entry.index}`;
      }),
    );
    byId("levelItemTree")
      .querySelectorAll(".level-tree-item")
      .forEach(function update(button) {
        const active = selectedKeys.has(button.dataset.entryKey);
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", active ? "true" : "false");
      });
  }

  // ----- Level management -----

  function currentLevelSummaries() {
    return Array.isArray(staticGameContent?.levels)
      ? staticGameContent.levels
      : [];
  }

  function renderLevelList() {
    const levels = currentLevelSummaries();
    const current = levels.find(function findLevel(level) {
      return level.id === currentServerLevelId;
    });
    const name = byId("currentLevelCardName");
    const meta = byId("currentLevelCardMeta");
    if (!name || !meta) return;
    name.textContent =
      current?.name || byId("levelName")?.value || "Unsaved level";
    const region =
      current?.region || byId("levelRegion")?.value || "Unassigned region";
    const size = current?.world
      ? `${current.world.cols}×${current.world.rows}`
      : `${world?.cols || 0}×${world?.rows || 0}`;
    const start =
      current?.id === currentServerLevelId
        ? levelStartSpawn()
        : levelSummaryStart(current);
    const startState =
      staticGameContent?.activeLevelId === (current?.id || currentServerLevelId)
        ? "Start level"
        : "Not start level";
    meta.textContent = `${startState} · Player ${start.x},${start.y} · ${region} · ${size} · ${levels.length} total level${levels.length === 1 ? "" : "s"}`;
    renderLevelLibrary();
  }

  function levelSummaryStart(level) {
    const spawns = level?.world?.meta?.spawns || {};
    return spawns.start || spawns.entrance || { x: 0, y: 0 };
  }

  function readStoredLevelIds(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(value)
        ? value.filter(function stringOnly(id) {
            return typeof id === "string";
          })
        : [];
    } catch (_error) {
      return [];
    }
  }

  function writeStoredLevelIds(key, ids) {
    localStorage.setItem(key, JSON.stringify(ids));
  }

  function rememberOpenedLevel(levelId) {
    const recent = readStoredLevelIds(LEVEL_RECENTS_KEY).filter(
      function notCurrent(id) {
        return id !== levelId;
      },
    );
    recent.unshift(levelId);
    writeStoredLevelIds(LEVEL_RECENTS_KEY, recent.slice(0, 50));
  }

  function openLevelLibrary() {
    levelLibraryPickTarget = null;
    byId("levelLibraryTitle").textContent = "Level Library";
    byId("newLevelFromLibraryButton").hidden = false;
    showLevelLibrary();
  }

  function openLevelDestinationPicker(input) {
    levelLibraryPickTarget = input;
    byId("levelLibraryTitle").textContent = "Choose Destination Level";
    byId("newLevelFromLibraryButton").hidden = true;
    showLevelLibrary();
  }

  function showLevelLibrary() {
    const dialog = byId("levelLibraryDialog");
    populateLevelLibraryFilters();
    renderLevelLibrary();
    if (!dialog.open) dialog.showModal();
    requestAnimationFrame(function focusSearch() {
      byId("levelLibrarySearch").focus();
    });
  }

  function closeLevelLibrary() {
    const dialog = byId("levelLibraryDialog");
    if (dialog.open) dialog.close();
    levelLibraryPickTarget = null;
  }

  function drawLevelThumbnail(canvas, level) {
    const preview = canvas.getContext("2d");
    const grid = Array.isArray(level.world?.grid) ? level.world.grid : [];
    const cols = Math.max(1, Number(level.world?.cols) || grid[0]?.length || 1);
    const rows = Math.max(1, Number(level.world?.rows) || grid.length || 1);
    const colors = {
      grass: "#477447",
      path: "#a68d62",
      water: "#376b8c",
      wood: "#7a5636",
      stone: "#6f7478",
      flowers: "#8b6592",
    };
    preview.fillStyle = "#17212a";
    preview.fillRect(0, 0, canvas.width, canvas.height);
    const cellW = canvas.width / cols;
    const cellH = canvas.height / rows;
    for (let y = 0; y < rows; y += 1)
      for (let x = 0; x < cols; x += 1) {
        preview.fillStyle = colors[grid[y]?.[x]] || "#3d643f";
        preview.fillRect(
          Math.floor(x * cellW),
          Math.floor(y * cellH),
          Math.ceil(cellW),
          Math.ceil(cellH),
        );
      }
    (level.world?.meta?.objects || []).forEach(function drawObject(object) {
      preview.fillStyle =
        object.type === "building"
          ? "#d2bd91"
          : object.type === "transition" || object.type === "door"
            ? "#e7b852"
            : "#25313a";
      preview.fillRect(
        object.x * cellW,
        object.y * cellH,
        Math.max(2, (object.w || 1) * cellW),
        Math.max(2, (object.h || 1) * cellH),
      );
    });
    (level.world?.elements || []).forEach(function drawElement(element) {
      if (element.kind !== "npc") return;
      preview.fillStyle = "#e18a74";
      preview.fillRect(
        element.x * cellW,
        element.y * cellH,
        Math.max(2, cellW),
        Math.max(2, cellH),
      );
    });
  }

  function levelThumbnailPath(levelId) {
    return `/data/level-thumbnails/${safeFilename(levelId)}.webp`;
  }

  function fallbackLevelThumbnail(level) {
    const thumbnail = document.createElement("canvas");
    thumbnail.className = "level-card-thumbnail";
    thumbnail.width = 320;
    thumbnail.height = 112;
    thumbnail.setAttribute("aria-hidden", "true");
    drawLevelThumbnail(thumbnail, level);
    return thumbnail;
  }

  function populateLevelLibraryFilters() {
    const levels = currentLevelSummaries();
    const replaceOptions = function replaceOptions(select, values, emptyLabel) {
      const selected = select.value;
      select.replaceChildren(new Option(emptyLabel, ""));
      values.forEach(function append(value) {
        select.appendChild(new Option(value, value));
      });
      select.value = values.includes(selected) ? selected : "";
    };
    const regions = Array.from(
      new Set(
        levels.map(function region(level) {
          return level.region || "Unassigned";
        }),
      ),
    ).sort();
    const types = Array.from(
      new Set(
        levels.map(function type(level) {
          return level.type || "exterior";
        }),
      ),
    ).sort();
    replaceOptions(byId("levelLibraryRegion"), regions, "All regions");
    replaceOptions(byId("levelLibraryType"), types, "All types");
  }

  function renderLevelLibrary() {
    const grid = byId("levelLibraryGrid");
    if (!grid) return;
    const search = byId("levelLibrarySearch").value.trim().toLowerCase();
    const region = byId("levelLibraryRegion").value;
    const type = byId("levelLibraryType").value;
    const favorites = new Set(readStoredLevelIds(LEVEL_FAVORITES_KEY));
    const recent = readStoredLevelIds(LEVEL_RECENTS_KEY);
    const recentRank = new Map(
      recent.map(function rank(id, index) {
        return [id, index];
      }),
    );
    let levels = currentLevelSummaries().filter(function matches(level) {
      const levelRegion = level.region || "Unassigned";
      const levelType = level.type || "exterior";
      const haystack = [level.name, level.id, levelRegion, levelType]
        .concat(level.tags || [])
        .join(" ")
        .toLowerCase();
      return (
        (!search || haystack.includes(search)) &&
        (!region || levelRegion === region) &&
        (!type || levelType === type) &&
        (!byId("levelLibraryFavoritesOnly").checked || favorites.has(level.id))
      );
    });
    const sort = byId("levelLibrarySort").value;
    levels.sort(function compare(a, b) {
      if (sort === "recent") {
        const aRank = recentRank.has(a.id)
          ? recentRank.get(a.id)
          : Number.MAX_SAFE_INTEGER;
        const bRank = recentRank.has(b.id)
          ? recentRank.get(b.id)
          : Number.MAX_SAFE_INTEGER;
        if (aRank !== bRank) return aRank - bRank;
      }
      const aValue =
        sort === "id"
          ? a.id
          : sort === "region"
            ? a.region || "Unassigned"
            : a.name || a.id;
      const bValue =
        sort === "id"
          ? b.id
          : sort === "region"
            ? b.region || "Unassigned"
            : b.name || b.id;
      return String(aValue).localeCompare(String(bValue), undefined, {
        numeric: true,
        sensitivity: "base",
      });
    });
    const pageCount = Math.max(
      1,
      Math.ceil(levels.length / LEVEL_LIBRARY_PAGE_SIZE),
    );
    levelLibraryPage = Math.max(1, Math.min(levelLibraryPage, pageCount));
    const pageLevels = levels.slice(
      (levelLibraryPage - 1) * LEVEL_LIBRARY_PAGE_SIZE,
      levelLibraryPage * LEVEL_LIBRARY_PAGE_SIZE,
    );
    grid.replaceChildren();
    pageLevels.forEach(function appendLevelCard(level) {
      const card = document.createElement("article");
      const isCurrent = level.id === currentServerLevelId;
      const isFavorite = favorites.has(level.id);
      card.className = `level-card${isCurrent ? " current" : ""}`;
      card.setAttribute("role", "listitem");
      const top = document.createElement("div");
      top.className = "level-card-top";
      const copy = document.createElement("div");
      copy.className = "level-card-copy";
      const title = document.createElement("strong");
      title.textContent = level.name || level.id;
      const id = document.createElement("code");
      id.textContent = level.id;
      copy.append(title, id);
      const favorite = document.createElement("button");
      favorite.type = "button";
      favorite.className = `favorite-level${isFavorite ? " active" : ""}`;
      favorite.textContent = isFavorite ? "★" : "☆";
      favorite.title = isFavorite
        ? "Remove from favorites"
        : "Add to favorites";
      favorite.setAttribute("aria-label", favorite.title);
      favorite.addEventListener("click", function toggleFavorite(event) {
        event.stopPropagation();
        const next = new Set(readStoredLevelIds(LEVEL_FAVORITES_KEY));
        if (next.has(level.id)) next.delete(level.id);
        else next.add(level.id);
        writeStoredLevelIds(LEVEL_FAVORITES_KEY, Array.from(next));
        renderLevelLibrary();
      });
      top.append(copy, favorite);
      let thumbnail;
      if (level.thumbnail) {
        thumbnail = document.createElement("img");
        thumbnail.className = "level-card-thumbnail";
        thumbnail.alt = "";
        thumbnail.loading = "lazy";
        thumbnail.src = level.thumbnail;
        thumbnail.addEventListener(
          "error",
          function useGeneratedFallback() {
            if (thumbnail.isConnected)
              thumbnail.replaceWith(fallbackLevelThumbnail(level));
          },
          { once: true },
        );
      } else thumbnail = fallbackLevelThumbnail(level);
      const cardMeta = document.createElement("div");
      cardMeta.className = "level-card-meta";
      [level.region || "Unassigned", level.type || "exterior"]
        .concat((level.tags || []).slice(0, 2))
        .forEach(function addMeta(value) {
          const chip = document.createElement("span");
          chip.textContent = value;
          cardMeta.appendChild(chip);
        });
      const footer = document.createElement("div");
      footer.className = "level-card-footer";
      const counts = level.world?.elements || [];
      const dimensions = document.createElement("span");
      const spawnCount = Object.keys(level.world?.meta?.spawns || {}).length;
      const startSpawn = levelSummaryStart(level);
      dimensions.textContent = levelLibraryPickTarget
        ? `${spawnCount} spawn${spawnCount === 1 ? "" : "s"} · ${level.world?.cols || 0}×${level.world?.rows || 0}`
        : `${level.world?.cols || 0}×${level.world?.rows || 0} · start ${startSpawn.x},${startSpawn.y} · ${counts.length} entities`;
      const state = document.createElement("span");
      state.className =
        isCurrent || level.id === staticGameContent?.activeLevelId
          ? "level-card-current"
          : "";
      state.textContent = levelLibraryPickTarget
        ? "SELECT"
        : isCurrent
          ? "OPEN"
          : level.id === staticGameContent?.activeLevelId
            ? "START"
            : "Open";
      footer.append(dimensions, state);
      const open = document.createElement("button");
      open.type = "button";
      open.className = "level-card-open";
      open.setAttribute(
        "aria-label",
        `${levelLibraryPickTarget ? "Select" : "Open"} ${level.name || level.id}`,
      );
      open.addEventListener("click", async function openLevel() {
        if (levelLibraryPickTarget) {
          const target = levelLibraryPickTarget;
          target.value = level.id;
          target.dispatchEvent(new Event("input", { bubbles: true }));
          target.dispatchEvent(new Event("change", { bubbles: true }));
          closeLevelLibrary();
          return;
        }
        if (isCurrent) return closeLevelLibrary();
        const loaded = await loadServerLevel(level.id, false);
        if (loaded) closeLevelLibrary();
      });
      card.append(top, thumbnail, cardMeta, footer, open);
      grid.appendChild(card);
    });
    byId("levelLibraryResultCount").textContent =
      `${levels.length} level${levels.length === 1 ? "" : "s"}`;
    byId("levelLibrarySummary").textContent = levelLibraryPickTarget
      ? "Search the world, then select the level this door or transition should open."
      : `${currentLevelSummaries().length} authored locations · find by name, ID, region, type, or tag.`;
    byId("levelLibraryEmpty").hidden = levels.length !== 0;
    grid.hidden = levels.length === 0;
    byId("levelLibraryPageStatus").textContent =
      `Page ${levelLibraryPage} of ${pageCount}`;
    byId("levelLibraryPrevious").disabled = levelLibraryPage <= 1;
    byId("levelLibraryNext").disabled = levelLibraryPage >= pageCount;
  }

  function openItemLibrary(input) {
    itemLibraryPickTarget = input;
    const categorySelect = byId("itemLibraryCategory");
    const selectedCategory = categorySelect.value;
    const categories = Array.from(
      new Set(
        itemOptions.map(function category(item) {
          return item.category;
        }),
      ),
    ).sort();
    categorySelect.replaceChildren(new Option("All categories", ""));
    categories.forEach(function append(category) {
      categorySelect.appendChild(new Option(category, category));
    });
    categorySelect.value = categories.includes(selectedCategory)
      ? selectedCategory
      : "";
    itemLibraryPage = 1;
    renderItemLibrary();
    const dialog = byId("itemLibraryDialog");
    if (!dialog.open) dialog.showModal();
    requestAnimationFrame(function focusItemSearch() {
      byId("itemLibrarySearch").focus();
    });
  }

  function closeItemLibrary() {
    const dialog = byId("itemLibraryDialog");
    if (dialog.open) dialog.close();
    itemLibraryPickTarget = null;
  }

  function renderItemLibrary() {
    const grid = byId("itemLibraryGrid");
    if (!grid) return;
    const search = byId("itemLibrarySearch").value.trim().toLowerCase();
    const category = byId("itemLibraryCategory").value;
    const favorites = new Set(readStoredLevelIds(ITEM_FAVORITES_KEY));
    let items = itemOptions.filter(function matches(item) {
      const haystack = [item.label, item.value, item.category]
        .concat(item.tags)
        .join(" ")
        .toLowerCase();
      return (
        (!search || haystack.includes(search)) &&
        (!category || item.category === category) &&
        (!byId("itemLibraryFavoritesOnly").checked || favorites.has(item.value))
      );
    });
    const sort = byId("itemLibrarySort").value;
    items.sort(function compare(a, b) {
      if (sort === "value" || sort === "rarity")
        return (
          b[sort === "value" ? "baseValue" : "rarity"] -
          a[sort === "value" ? "baseValue" : "rarity"]
        );
      const aValue =
        sort === "id" ? a.value : sort === "category" ? a.category : a.label;
      const bValue =
        sort === "id" ? b.value : sort === "category" ? b.category : b.label;
      return String(aValue).localeCompare(String(bValue), undefined, {
        numeric: true,
        sensitivity: "base",
      });
    });
    const pageCount = Math.max(
      1,
      Math.ceil(items.length / ITEM_LIBRARY_PAGE_SIZE),
    );
    itemLibraryPage = Math.max(1, Math.min(itemLibraryPage, pageCount));
    const pageItems = items.slice(
      (itemLibraryPage - 1) * ITEM_LIBRARY_PAGE_SIZE,
      itemLibraryPage * ITEM_LIBRARY_PAGE_SIZE,
    );
    grid.replaceChildren();
    pageItems.forEach(function appendItemCard(item) {
      const card = document.createElement("article");
      const isFavorite = favorites.has(item.value);
      const isSelected = itemLibraryPickTarget?.value === item.value;
      card.className = `level-card item-card${isSelected ? " current" : ""}`;
      card.setAttribute("role", "listitem");
      const top = document.createElement("div");
      top.className = "level-card-top";
      const copy = document.createElement("div");
      copy.className = "level-card-copy";
      const title = document.createElement("strong");
      title.textContent = item.label;
      const id = document.createElement("code");
      id.textContent = item.value;
      copy.append(title, id);
      const favorite = document.createElement("button");
      favorite.type = "button";
      favorite.className = `favorite-level${isFavorite ? " active" : ""}`;
      favorite.textContent = isFavorite ? "★" : "☆";
      favorite.title = isFavorite
        ? "Remove from favorites"
        : "Add to favorites";
      favorite.setAttribute("aria-label", favorite.title);
      favorite.addEventListener("click", function toggleItemFavorite(event) {
        event.stopPropagation();
        const next = new Set(readStoredLevelIds(ITEM_FAVORITES_KEY));
        if (next.has(item.value)) next.delete(item.value);
        else next.add(item.value);
        writeStoredLevelIds(ITEM_FAVORITES_KEY, Array.from(next));
        renderItemLibrary();
      });
      top.append(copy, favorite);
      const visual = document.createElement("div");
      visual.className = "item-card-visual";
      const icon = frameIcon(item.sprite, 64);
      if (icon) visual.appendChild(icon);
      else {
        const fallback = document.createElement("span");
        fallback.textContent = item.label.charAt(0).toUpperCase();
        visual.appendChild(fallback);
      }
      const meta = document.createElement("div");
      meta.className = "level-card-meta";
      [item.category]
        .concat(item.tags.slice(0, 2))
        .forEach(function addChip(value) {
          const chip = document.createElement("span");
          chip.textContent = value;
          meta.appendChild(chip);
        });
      const footer = document.createElement("div");
      footer.className = "level-card-footer";
      const stats = document.createElement("span");
      stats.textContent = `${item.baseValue} value · ${item.weight} weight`;
      const action = document.createElement("span");
      action.className = "level-card-current";
      action.textContent = isSelected ? "SELECTED" : "SELECT";
      footer.append(stats, action);
      const select = document.createElement("button");
      select.type = "button";
      select.className = "level-card-open";
      select.setAttribute("aria-label", `Select ${item.label}`);
      select.addEventListener("click", function selectItem() {
        if (!itemLibraryPickTarget) return;
        const target = itemLibraryPickTarget;
        target.value = item.value;
        target.title = item.displayLabel;
        target.dispatchEvent(new Event("input", { bubbles: true }));
        target.dispatchEvent(new Event("change", { bubbles: true }));
        closeItemLibrary();
      });
      card.append(top, visual, meta, footer, select);
      grid.appendChild(card);
    });
    byId("itemLibraryResultCount").textContent =
      `${items.length} item${items.length === 1 ? "" : "s"}`;
    byId("itemLibraryEmpty").hidden = items.length !== 0;
    grid.hidden = items.length === 0;
    byId("itemLibraryPageStatus").textContent =
      `Page ${itemLibraryPage} of ${pageCount}`;
    byId("itemLibraryPrevious").disabled = itemLibraryPage <= 1;
    byId("itemLibraryNext").disabled = itemLibraryPage >= pageCount;
  }

  function createNewLevel() {
    if (!serverAvailable)
      return setStatus("Creating levels requires npm run editor", true);
    if (
      dirty &&
      !window.confirm("Discard unsaved changes and create a new level?")
    )
      return;
    createBlankProject(true);
    const base = "new-level";
    let id = base;
    let n = 1;
    while (currentLevelSummaries().some((level) => level.id === id))
      id = `${base}-${++n}`;
    byId("levelId").value = id;
    byId("levelName").value = "New Level";
    currentServerLevelId = null;
    markDirty("New level created — save to persist");
  }

  function openWorldMapEditor() {
    if (!staticGameContent?.levels)
      return setStatus("Game content is not loaded", true);
    const current = staticGameContent.levels.find(function findCurrent(level) {
      return level.id === currentServerLevelId;
    });
    if (current) {
      current.name = String(
        byId("levelName").value || current.name || current.id,
      );
      current.type = String(
        byId("levelType").value || current.type || "exterior",
      );
    }
    renderWorldMapEditor();
    const dialog = byId("worldMapDialog");
    if (!dialog.open) dialog.showModal();
  }

  function closeWorldMapEditor() {
    const dialog = byId("worldMapDialog");
    if (dialog.open) dialog.close();
  }

  function renderWorldMapEditor() {
    const content = staticGameContent;
    const candidates = content.levels.filter(function mapCandidate(level) {
      return level.type === "city" || level.map?.onMap === true;
    });
    const list = byId("worldMapLevelList");
    list.replaceChildren();
    candidates.forEach(function addLevelToggle(level) {
      const label = document.createElement("label");
      label.className = "world-map-level-entry";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = level.map?.onMap === true;
      const details = document.createElement("span");
      const name = document.createElement("strong");
      name.textContent = level.name || level.id;
      name.title = level.id;
      const mapLabel = document.createElement("input");
      mapLabel.type = "text";
      mapLabel.value = level.map?.label || level.name || level.id;
      mapLabel.placeholder = "Map label";
      mapLabel.disabled = !checkbox.checked;
      checkbox.addEventListener("change", function toggleLevel() {
        level.map = Object.assign(
          { x: 200, y: 200, label: level.name || level.id },
          level.map,
          { onMap: checkbox.checked },
        );
        renderWorldMapEditor();
        markDirty(
          `${level.name || level.id} ${checkbox.checked ? "added to" : "removed from"} world map`,
        );
      });
      mapLabel.addEventListener("change", function updateMapLabel() {
        level.map = Object.assign({ onMap: true, x: 200, y: 200 }, level.map, {
          label: mapLabel.value.trim() || level.name || level.id,
        });
        renderWorldMapEditor();
        markDirty("World map label changed");
      });
      details.append(name, mapLabel);
      label.append(checkbox, details);
      list.appendChild(label);
    });
    if (!candidates.length) {
      const empty = document.createElement("p");
      empty.className = "world-map-level-empty";
      empty.textContent = "No city levels. Set a level's Type to City first.";
      list.appendChild(empty);
    }

    const model = WorldMapGraph.createModel(content, null);
    const nodeHost = byId("worldMapNodes");
    const edgeHost = byId("worldMapEdges");
    nodeHost.replaceChildren();
    edgeHost.replaceChildren();
    model.nodes.forEach(function drawNode(node) {
      const element = document.createElement("button");
      element.type = "button";
      element.className = "world-map-node";
      element.style.left = `${node.x}px`;
      element.style.top = `${node.y}px`;
      const title = document.createElement("strong");
      title.textContent = node.label;
      const id = document.createElement("small");
      id.textContent = node.id;
      element.append(title, id);
      element.addEventListener("pointerdown", function startNodeDrag(event) {
        event.stopPropagation();
        worldMapEditorDrag = {
          mode: "node",
          pointerId: event.pointerId,
          id: node.id,
          startX: event.clientX,
          startY: event.clientY,
          x: node.x,
          y: node.y,
        };
        element.setPointerCapture(event.pointerId);
      });
      element.addEventListener("pointermove", moveWorldMapEditorPointer);
      element.addEventListener("pointerup", endWorldMapEditorPointer);
      element.addEventListener("pointercancel", endWorldMapEditorPointer);
      nodeHost.appendChild(element);
    });
    renderWorldMapEditorEdges();
    updateWorldMapEditorTransform();
  }

  function renderWorldMapEditorEdges() {
    const model = WorldMapGraph.createModel(staticGameContent, null);
    const nodesById = new Map(
      model.nodes.map(function entry(node) {
        return [node.id, node];
      }),
    );
    const edgeHost = byId("worldMapEdges");
    edgeHost.replaceChildren();
    model.edges.forEach(function drawEdge(edge) {
      const from = nodesById.get(edge[0]),
        to = nodesById.get(edge[1]);
      if (!from || !to) return;
      const line = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "line",
      );
      line.setAttribute("x1", from.x);
      line.setAttribute("y1", from.y);
      line.setAttribute("x2", to.x);
      line.setAttribute("y2", to.y);
      edgeHost.appendChild(line);
    });
  }

  function beginWorldMapEditorPointer(event) {
    if (event.button !== 0 || event.target.closest(".world-map-node")) return;
    worldMapEditorDrag = {
      mode: "pan",
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: worldMapEditorPan.x,
      y: worldMapEditorPan.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveWorldMapEditorPointer(event) {
    const dragState = worldMapEditorDrag;
    if (!dragState || dragState.pointerId !== event.pointerId) return;
    const dx = event.clientX - dragState.startX,
      dy = event.clientY - dragState.startY;
    if (dragState.mode === "pan") {
      worldMapEditorPan.x = dragState.x + dx;
      worldMapEditorPan.y = dragState.y + dy;
      updateWorldMapEditorTransform();
      return;
    }
    const level = staticGameContent.levels.find(function findLevel(entry) {
      return entry.id === dragState.id;
    });
    if (!level) return;
    level.map = Object.assign({}, level.map, {
      onMap: true,
      x: Math.max(40, Math.min(1960, Math.round(dragState.x + dx))),
      y: Math.max(40, Math.min(1260, Math.round(dragState.y + dy))),
    });
    event.currentTarget.style.left = `${level.map.x}px`;
    event.currentTarget.style.top = `${level.map.y}px`;
    renderWorldMapEditorEdges();
  }

  function endWorldMapEditorPointer(event) {
    if (!worldMapEditorDrag || worldMapEditorDrag.pointerId !== event.pointerId)
      return;
    const movedNode = worldMapEditorDrag.mode === "node";
    worldMapEditorDrag = null;
    if (movedNode) markDirty("World map location moved");
  }

  function updateWorldMapEditorTransform() {
    byId("worldMapStage").style.transform =
      `translate(${worldMapEditorPan.x}px, ${worldMapEditorPan.y}px)`;
  }

  function setCurrentLevelActive() {
    if (!serverAvailable) return setStatus("Requires npm run editor", true);
    if (!currentServerLevelId) return setStatus("Save this level first", true);
    staticGameContent.activeLevelId = currentServerLevelId;
    saveProjectFile().then(function done(ok) {
      if (ok) {
        renderLevelList();
        setStatus(`"${currentServerLevelId}" is now the start level`);
      }
    });
  }

  async function deleteCurrentLevel() {
    if (!serverAvailable) return setStatus("Requires npm run editor", true);
    if (!currentServerLevelId)
      return setStatus("This level has not been saved yet", true);
    if (currentLevelSummaries().length <= 1)
      return setStatus("Cannot delete the only level", true);
    // Doors, transitions, and rules may still point at this level.
    if (!guardDelete("level", currentServerLevelId)) return;
    if (
      !window.confirm(
        `Delete level "${currentServerLevelId}"? This cannot be undone.`,
      )
    )
      return;
    const removedId = currentServerLevelId;
    staticGameContent.levels = staticGameContent.levels.filter(
      (level) => level.id !== removedId,
    );
    if (staticGameContent.activeLevelId === removedId)
      staticGameContent.activeLevelId = staticGameContent.levels[0]?.id || null;
    try {
      await putGameContent();
      currentServerLevelId = null;
      await refreshServerLevels();
      const next = staticGameContent.levels[0];
      if (next) await loadServerLevel(next.id, true);
      renderLevelList();
      setStatus(`Deleted "${removedId}"`);
    } catch (error) {
      setStatus(`Delete failed: ${error.message}`, true);
    }
  }

  function newDialogue() {
    let index = dialogues.size + 1;
    let id = `dialogue-${index}`;
    while (dialogues.has(id)) id = `dialogue-${++index}`;
    const graph = runtime.createDialogueGraph({
      id: id,
      name: `Dialogue ${index}`,
      nodes: [{ id: "start", text: "New dialogue line." }],
    });
    dialogues.set(id, graph);
    activeDialogueId = id;
    activateTab("dialogue");
    syncDialogueSelect();
    syncStats();
    markDirty("Dialogue created");
  }

  function activeDialogue() {
    return dialogues.get(activeDialogueId) || null;
  }

  function addDialogueNode() {
    const graph = activeDialogue();
    if (!graph) return;
    graph.addNode({
      id: `node-${graph.listNodes().length + 1}`,
      text: "New dialogue line.",
    });
    renderDialogueEditor();
    markDirty("Dialogue node added");
  }

  function renameActiveDialogue() {
    const graph = activeDialogue();
    if (!graph) return;
    const previous = activeDialogueId;
    const requested = String(byId("dialogueId").value || "dialogue")
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, "_");
    if (requested === previous) return;
    if (dialogues.has(requested)) {
      byId("dialogueId").value = previous;
      return setStatus(`Dialogue id "${requested}" already exists`, true);
    }
    // Carry every NPC dialogueId / route reference across with the rename.
    const result = safeRename("dialogue", previous, requested);
    if (!result.ok) {
      byId("dialogueId").value = previous;
      return;
    }
    activeDialogueId = requested;
    renderDialogueEditor();
    syncDialogueSelect();
  }

  function updateDialogueName() {
    const graph = activeDialogue();
    if (!graph) return;
    graph.setName(byId("dialogueName").value);
    renderDialogueList();
    markDirty("Dialogue name changed");
  }

  function renderDialogueList() {
    const list = byId("dialogueList");
    list.replaceChildren();
    dialogues.forEach(function appendDialogue(graph, id) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `entity-entry${id === activeDialogueId ? " active" : ""}`;
      button.textContent = graph.serialize().name;
      button.addEventListener("click", function select() {
        activeDialogueId = id;
        renderDialogueEditor();
      });
      list.appendChild(button);
    });
  }

  function renderDialogueEditor() {
    renderDialogueList();
    const graph = activeDialogue();
    const container = byId("dialogueNodes");
    container.replaceChildren();
    if (!graph) return;
    const serialized = graph.serialize();
    byId("dialogueId").value = serialized.id;
    byId("dialogueName").value = serialized.name;
    renderReferencesPanel(
      byId("dialogueReferences"),
      "dialogue",
      serialized.id,
    );
    const users = world
      .listElements("npc")
      .map(npcApi.worldElementToNpc)
      .filter(function uses(npc) {
        return npc.dialogueId === serialized.id;
      });
    const usage = byId("dialogueUsage");
    usage.classList.toggle("error", users.length === 0);
    usage.textContent = users.length
      ? `Used by: ${users
          .map(function name(npc) {
            return npc.name;
          })
          .join(", ")}`
      : "Not assigned to an NPC on this level. Select an NPC and choose this dialogue before testing it in game.";
    const npcTarget = byId("dialogueNpcTarget");
    const selectedTarget = npcTarget.value;
    npcTarget.replaceChildren();
    world.listElements("npc").forEach(function addNpc(element) {
      const npc = npcApi.worldElementToNpc(element);
      const option = document.createElement("option");
      option.value = element.id;
      option.textContent = npc.name;
      npcTarget.appendChild(option);
    });
    if (selectedTarget) npcTarget.value = selectedTarget;
    byId("assignDialogueButton").disabled = !npcTarget.options.length;
    const nodeIds = serialized.nodes.map(function id(node) {
      return node.id;
    });
    serialized.nodes.forEach(function appendNode(node) {
      container.appendChild(createDialogueNodeCard(graph, node, nodeIds));
    });
    const validation = graph.validate();
    byId("dialogueValidation").classList.toggle("error", !validation.valid);
    byId("dialogueValidation").textContent = validation.valid
      ? "Dialogue graph is valid."
      : validation.errors.join(" ");
  }

  function createDialogueNodeCard(graph, node, nodeIds) {
    const card = document.createElement("article");
    card.className = "dialogue-node";
    const header = document.createElement("header");
    const title = document.createElement("h3");
    title.textContent =
      node.id === graph.getStartNodeId() ? `${node.id} · START` : node.id;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-node";
    remove.textContent = "Delete";
    remove.addEventListener("click", function removeNode() {
      graph.removeNode(node.id);
      renderDialogueEditor();
      markDirty("Dialogue node deleted");
    });
    header.append(title, remove);
    card.appendChild(header);
    card.appendChild(
      labeledInput("Speaker", node.speaker, function change(value) {
        graph.updateNode(node.id, { speaker: value });
      }),
    );
    card.appendChild(
      labeledPortraitSelect(node.meta?.portrait || "", function change(value) {
        graph.updateNode(node.id, {
          meta: Object.assign({}, node.meta, { portrait: value || null }),
        });
      }),
    );
    card.appendChild(
      labeledTextarea("Text", node.text, function change(value) {
        graph.updateNode(node.id, { text: value });
      }),
    );
    card.appendChild(
      labeledSelect("Next node", node.nextId, nodeIds, function change(value) {
        graph.updateNode(node.id, { nextId: value || null });
      }),
    );
    card.appendChild(createDialogueActions(graph, node));

    const choices = document.createElement("div");
    choices.className = "choice-list";
    node.choices.forEach(function appendChoice(choice, choiceIndex) {
      const choiceCard = document.createElement("div");
      choiceCard.className = "choice-card";
      const row = document.createElement("div");
      row.className = "choice-row";
      const label = document.createElement("input");
      label.value = choice.label;
      label.placeholder = "Choice label";
      const target = makeSelect(choice.nextId, nodeIds);
      const removeChoice = document.createElement("button");
      removeChoice.type = "button";
      removeChoice.textContent = "×";
      function updateChoice() {
        const next = graph.getNode(node.id).choices;
        next[choiceIndex] = Object.assign({}, next[choiceIndex], {
          label: label.value,
          nextId: target.value || null,
        });
        graph.updateNode(node.id, { choices: next });
        markDirty("Dialogue choice changed");
      }
      label.addEventListener("input", updateChoice);
      target.addEventListener("change", updateChoice);
      removeChoice.addEventListener("click", function remove() {
        const next = graph.getNode(node.id).choices;
        next.splice(choiceIndex, 1);
        graph.updateNode(node.id, { choices: next });
        renderDialogueEditor();
        markDirty("Dialogue choice deleted");
      });
      row.append(label, target, removeChoice);
      choiceCard.append(
        row,
        createChoiceEffectEditor(graph, node, choiceIndex, choice),
      );
      choices.appendChild(choiceCard);
    });
    card.appendChild(choices);
    const addChoice = document.createElement("button");
    addChoice.type = "button";
    addChoice.className = "small";
    addChoice.textContent = "Add Choice";
    addChoice.addEventListener("click", function add() {
      const next = graph.getNode(node.id).choices;
      next.push({
        id: `choice-${next.length + 1}`,
        label: `Choice ${next.length + 1}`,
        nextId: null,
      });
      graph.updateNode(node.id, { choices: next });
      renderDialogueEditor();
      markDirty("Dialogue choice added");
    });
    card.appendChild(addChoice);
    card
      .querySelectorAll("input, textarea, select")
      .forEach(function persist(control) {
        control.addEventListener("change", function refreshValidation() {
          renderDialogueEditor();
          markDirty("Dialogue changed");
        });
      });
    return card;
  }

  function createChoiceEffectEditor(graph, node, choiceIndex, choice) {
    const details = document.createElement("details");
    details.className = "dialogue-actions";
    const summary = document.createElement("summary");
    summary.textContent = "Choice conditions and effects";
    details.appendChild(summary);
    const effects = Array.isArray(choice.effects) ? choice.effects : [];
    const conditions = Array.isArray(choice.conditions)
      ? choice.conditions
      : [];
    const give =
      effects.find(
        (effect) => effect.type === "giveItem" || effect.type === "gift",
      ) || {};
    const gold = effects.find((effect) => effect.type === "gold") || {};
    const flag = effects.find((effect) => effect.type === "flag") || {};
    const startQuest =
      effects.find((effect) => effect.type === "startQuest") || {};
    const completeQuest =
      effects.find((effect) => effect.type === "completeQuest") || {};
    const requireFlag =
      conditions.find((condition) => condition.type === "flag") || {};
    const requireQuest =
      conditions.find((condition) => condition.type === "questState") || {};
    const item = buildItemInput(give.itemId || give.item || "");
    const quantity = document.createElement("input");
    quantity.type = "number";
    quantity.min = "1";
    quantity.value = give.amount || give.quantity || 1;
    const goldInput = document.createElement("input");
    goldInput.type = "number";
    goldInput.placeholder = "Gold +/-";
    goldInput.value = gold.amount || "";
    const flagInput = document.createElement("input");
    flagInput.placeholder = "Set flag";
    flagInput.value = flag.flag || flag.key || "";
    const startQuestInput = buildQuestSelect(
      startQuest.questId || startQuest.id || "",
      "No quest",
    );
    const completeQuestInput = buildQuestSelect(
      completeQuest.questId || completeQuest.id || "",
      "No quest",
    );
    const requireFlagInput = document.createElement("input");
    requireFlagInput.placeholder = "Requires flag";
    requireFlagInput.value = requireFlag.flag || requireFlag.key || "";
    const requireQuestInput = buildQuestSelect(
      requireQuest.questId || requireQuest.id || "",
      "Any quest",
    );
    const requireQuestState = document.createElement("select");
    ["", "active", "complete", "failed", "notStarted"].forEach((value) =>
      requireQuestState.appendChild(
        new Option(value || "Any quest state", value),
      ),
    );
    requireQuestState.value = requireQuest.state || "";
    const giftRow = document.createElement("div");
    giftRow.className = "field-row";
    const itemLabel = document.createElement("label");
    itemLabel.append("Gift item", buildItemPickerField(item));
    const qtyLabel = document.createElement("label");
    qtyLabel.append("Amount", quantity);
    giftRow.append(itemLabel, qtyLabel);
    const questRow = document.createElement("div");
    questRow.className = "field-row";
    const startQuestLabel = document.createElement("label");
    startQuestLabel.append("Start quest", startQuestInput);
    const completeQuestLabel = document.createElement("label");
    completeQuestLabel.append("Complete quest", completeQuestInput);
    questRow.append(startQuestLabel, completeQuestLabel);
    const conditionRow = document.createElement("div");
    conditionRow.className = "field-row";
    const reqQuestLabel = document.createElement("label");
    reqQuestLabel.append("Requires quest", requireQuestInput);
    const reqStateLabel = document.createElement("label");
    reqStateLabel.append("State", requireQuestState);
    conditionRow.append(reqQuestLabel, reqStateLabel);
    const goldLabel = document.createElement("label");
    goldLabel.append("Gold reward", goldInput);
    const flagLabel = document.createElement("label");
    flagLabel.append("Set flag", flagInput);
    const reqFlagLabel = document.createElement("label");
    reqFlagLabel.append("Requires flag", requireFlagInput);
    details.append(
      giftRow,
      goldLabel,
      flagLabel,
      questRow,
      reqFlagLabel,
      conditionRow,
    );
    function saveChoiceRules() {
      const nextChoices = graph.getNode(node.id).choices;
      const nextEffects = effects.filter(
        (effect) =>
          ![
            "giveItem",
            "gift",
            "gold",
            "flag",
            "startQuest",
            "completeQuest",
          ].includes(effect.type),
      );
      const nextConditions = conditions.filter(
        (condition) => !["flag", "questState"].includes(condition.type),
      );
      if (item.value.trim())
        nextEffects.push({
          type: "giveItem",
          itemId: item.value.trim(),
          amount: Math.max(1, Math.floor(Number(quantity.value)) || 1),
          once: true,
        });
      if (goldInput.value !== "")
        nextEffects.push({
          type: "gold",
          amount: Math.floor(Number(goldInput.value)) || 0,
          once: true,
        });
      if (flagInput.value.trim())
        nextEffects.push({
          type: "flag",
          flag: flagInput.value.trim(),
          value: true,
        });
      if (startQuestInput.value.trim())
        nextEffects.push({
          type: "startQuest",
          questId: startQuestInput.value.trim(),
        });
      if (completeQuestInput.value.trim())
        nextEffects.push({
          type: "completeQuest",
          questId: completeQuestInput.value.trim(),
        });
      if (requireFlagInput.value.trim())
        nextConditions.push({
          type: "flag",
          flag: requireFlagInput.value.trim(),
          value: true,
        });
      if (requireQuestInput.value.trim() && requireQuestState.value)
        nextConditions.push({
          type: "questState",
          questId: requireQuestInput.value.trim(),
          state: requireQuestState.value,
        });
      nextChoices[choiceIndex] = Object.assign({}, nextChoices[choiceIndex], {
        effects: nextEffects,
        conditions: nextConditions,
      });
      graph.updateNode(node.id, { choices: nextChoices });
      markDirty("Dialogue choice rules changed");
    }
    details
      .querySelectorAll("input, select")
      .forEach((control) =>
        control.addEventListener("change", saveChoiceRules),
      );
    return details;
  }

  function assignActiveDialogueToNpc() {
    const elementId = Number(byId("dialogueNpcTarget").value);
    const element = world.findElementById(elementId);
    if (!element?.npc || !activeDialogueId) return;
    worldEditor.updateElement(elementId, {
      npc: Object.assign({}, element.npc, { dialogueId: activeDialogueId }),
    });
    if (selectedNpcElementId === elementId)
      fillNpcForm(world.findElementById(elementId));
    renderNpcList();
    renderDialogueEditor();
    markDirty(`Assigned dialogue to ${element.npc.name || "NPC"}`);
  }

  function labeledPortraitSelect(value, onChange) {
    const label = document.createElement("label");
    label.append("Portrait");
    const select = document.createElement("select");
    [
      ["", "Speaking NPC (default)"],
      ["hero", "Hero"],
      ["herbalist", "Herbalist"],
      ["guard", "Guard"],
      ["merchant", "Merchant"],
    ].forEach(function add(entry) {
      const option = document.createElement("option");
      option.value = entry[0];
      option.textContent = entry[1];
      select.appendChild(option);
    });
    select.value = value || "";
    select.addEventListener("change", function update() {
      onChange(select.value);
    });
    label.appendChild(select);
    return label;
  }

  function createDialogueActions(graph, node) {
    const section = document.createElement("fieldset");
    section.className = "dialogue-actions";
    const legend = document.createElement("legend");
    legend.textContent = "After this line";
    section.appendChild(legend);
    const effects = Array.isArray(node.effects) ? node.effects : [];
    const give = effects.find((effect) => effect.type === "giveItem") || {};
    const gold = effects.find((effect) => effect.type === "gold") || {};
    const flag = effects.find((effect) => effect.type === "flag") || {};
    const startQuest =
      effects.find((effect) => effect.type === "startQuest") || {};
    const completeQuest =
      effects.find((effect) => effect.type === "completeQuest") || {};
    const failQuest =
      effects.find((effect) => effect.type === "failQuest") || {};
    const objective =
      effects.find((effect) => effect.type === "objective") || {};
    const battle = effects.find((effect) => effect.type === "battle") || {};
    const cutscene = effects.find((effect) => effect.type === "cutscene") || {};
    const item = buildItemInput(give.itemId || give.item || "");
    const quantity = document.createElement("input");
    quantity.type = "number";
    quantity.min = "1";
    quantity.value = give.quantity || 1;
    const itemRow = document.createElement("div");
    itemRow.className = "field-row";
    const itemLabel = document.createElement("label");
    itemLabel.append("Give item", buildItemPickerField(item));
    const qtyLabel = document.createElement("label");
    qtyLabel.append("Quantity", quantity);
    itemRow.append(itemLabel, qtyLabel);
    const goldInput = document.createElement("input");
    goldInput.type = "number";
    goldInput.placeholder = "Gold +/-";
    goldInput.value = gold.amount || "";
    const goldLabel = document.createElement("label");
    goldLabel.append("Gold reward", goldInput);
    const flagInput = document.createElement("input");
    flagInput.placeholder = "Flag name";
    flagInput.value = flag.flag || flag.key || "";
    const flagLabel = document.createElement("label");
    flagLabel.append("Set flag", flagInput);
    const questRow = document.createElement("div");
    questRow.className = "field-row";
    const startQuestInput = buildQuestSelect(
      startQuest.questId || startQuest.id || "",
      "No quest",
    );
    const completeQuestInput = buildQuestSelect(
      completeQuest.questId || completeQuest.id || "",
      "No quest",
    );
    const failQuestInput = buildQuestSelect(
      failQuest.questId || failQuest.id || "",
      "No quest",
    );
    const startQuestLabel = document.createElement("label");
    startQuestLabel.append("Start quest", startQuestInput);
    const completeQuestLabel = document.createElement("label");
    completeQuestLabel.append("Complete quest", completeQuestInput);
    questRow.append(startQuestLabel, completeQuestLabel);
    const failQuestLabel = document.createElement("label");
    failQuestLabel.append("Fail quest", failQuestInput);
    const objectiveLabel = document.createElement("label");
    objectiveLabel.append("Next objective / guidance");
    const objectiveInput = document.createElement("textarea");
    objectiveInput.rows = 2;
    objectiveInput.placeholder = "Shown in the quest HUD";
    objectiveInput.value = objective.text || "";
    objectiveLabel.appendChild(objectiveInput);
    const battleToggle = document.createElement("input");
    battleToggle.type = "checkbox";
    battleToggle.checked = Boolean(battle.enemy);
    const battleToggleLabel = document.createElement("label");
    battleToggleLabel.className = "check-label";
    battleToggleLabel.append(battleToggle, " Open battle UI");
    const enemy = document.createElement("input");
    enemy.placeholder = "Enemy name";
    enemy.value = battle.enemy || "";
    const winText = document.createElement("input");
    winText.placeholder = "Win dialogue";
    winText.value = battle.winText || "Victory!";
    const loseText = document.createElement("input");
    loseText.placeholder = "Lose dialogue";
    loseText.value = battle.loseText || "You were defeated.";
    const cutsceneLabel = document.createElement("label");
    cutsceneLabel.append("Start cutscene (optional)");
    const cutsceneSelect = document.createElement("select");
    [["", "None"]]
      .concat(
        cutscenes.map(function cutsceneOption(item) {
          return [item.id, item.name];
        }),
      )
      .forEach(function option(entry) {
        const item = document.createElement("option");
        item.value = entry[0];
        item.textContent = entry[1];
        cutsceneSelect.appendChild(item);
      });
    cutsceneSelect.value = cutscene.cutsceneId || "";
    cutsceneLabel.appendChild(cutsceneSelect);
    section.append(
      itemRow,
      goldLabel,
      flagLabel,
      questRow,
      failQuestLabel,
      objectiveLabel,
      battleToggleLabel,
      enemy,
      winText,
      loseText,
      cutsceneLabel,
    );
    function saveActions() {
      const next = effects.filter(
        (effect) =>
          ![
            "giveItem",
            "gold",
            "flag",
            "startQuest",
            "completeQuest",
            "failQuest",
            "objective",
            "battle",
            "cutscene",
          ].includes(effect.type),
      );
      if (item.value.trim())
        next.push({
          type: "giveItem",
          itemId: item.value.trim(),
          quantity: Math.max(1, Math.floor(Number(quantity.value)) || 1),
          once: true,
        });
      if (goldInput.value !== "")
        next.push({
          type: "gold",
          amount: Math.floor(Number(goldInput.value)) || 0,
          once: true,
        });
      if (flagInput.value.trim())
        next.push({ type: "flag", flag: flagInput.value.trim(), value: true });
      if (startQuestInput.value.trim())
        next.push({
          type: "startQuest",
          questId: startQuestInput.value.trim(),
        });
      if (completeQuestInput.value.trim())
        next.push({
          type: "completeQuest",
          questId: completeQuestInput.value.trim(),
        });
      if (failQuestInput.value.trim())
        next.push({ type: "failQuest", questId: failQuestInput.value.trim() });
      if (objectiveInput.value.trim())
        next.push({ type: "objective", text: objectiveInput.value.trim() });
      if (battleToggle.checked)
        next.push({
          type: "battle",
          enemy: enemy.value.trim() || "Enemy",
          winText: winText.value.trim(),
          loseText: loseText.value.trim(),
        });
      if (cutsceneSelect.value)
        next.push({ type: "cutscene", cutsceneId: cutsceneSelect.value });
      graph.updateNode(node.id, { effects: next });
      markDirty("Dialogue action changed");
    }
    section
      .querySelectorAll("input, textarea, select")
      .forEach(function bind(control) {
        control.addEventListener("change", saveActions);
      });
    return section;
  }

  function labeledInput(text, value, onInput) {
    const label = document.createElement("label");
    label.append(text);
    const input = document.createElement("input");
    input.value = value || "";
    input.addEventListener("input", function update() {
      onInput(input.value);
    });
    label.appendChild(input);
    return label;
  }

  function labeledTextarea(text, value, onInput) {
    const label = document.createElement("label");
    label.append(text);
    const input = document.createElement("textarea");
    input.rows = 3;
    input.value = value || "";
    input.addEventListener("input", function update() {
      onInput(input.value);
    });
    label.appendChild(input);
    return label;
  }

  function makeSelect(value, values) {
    const select = document.createElement("select");
    const none = document.createElement("option");
    none.value = "";
    none.textContent = "End dialogue";
    select.appendChild(none);
    values.forEach(function optionFor(id) {
      const option = document.createElement("option");
      option.value = id;
      option.textContent = id;
      select.appendChild(option);
    });
    select.value = value || "";
    return select;
  }

  function labeledSelect(text, value, values, onChange) {
    const label = document.createElement("label");
    label.append(text);
    const select = makeSelect(value, values);
    select.addEventListener("change", function update() {
      onChange(select.value);
    });
    label.appendChild(select);
    return label;
  }

  function syncDialogueSelect(selected) {
    const select = byId("npcDialogue");
    const current = selected === undefined ? select.value : selected;
    select.replaceChildren();
    const none = document.createElement("option");
    none.value = "";
    none.textContent = "No dialogue";
    select.appendChild(none);
    dialogues.forEach(function addOption(graph, id) {
      const option = document.createElement("option");
      option.value = id;
      option.textContent = graph.serialize().name;
      select.appendChild(option);
    });
    if (current && !dialogues.has(current)) {
      const missing = document.createElement("option");
      missing.value = current;
      missing.textContent = `Missing dialogue: ${current}`;
      select.appendChild(missing);
    }
    select.value = current || "";
    renderNpcDialogueRoutes();
    updateNpcValidation();
  }

  function buildDialogueSelect(value) {
    const select = document.createElement("select");
    const none = document.createElement("option");
    none.value = "";
    none.textContent = "No dialogue";
    select.appendChild(none);
    dialogues.forEach(function addOption(graph, id) {
      const option = document.createElement("option");
      option.value = id;
      option.textContent = graph.serialize().name;
      select.appendChild(option);
    });
    if (value && !dialogues.has(value)) {
      const missing = document.createElement("option");
      missing.value = value;
      missing.textContent = `Missing dialogue: ${value}`;
      select.appendChild(missing);
    }
    select.value = value || "";
    return select;
  }

  function npcDialogueIssue(dialogueId) {
    const id = String(dialogueId || "").trim();
    if (!id) {
      return {
        level: "info",
        message:
          "No authored dialogue selected; in game this NPC uses its fallback greeting and quest prompts.",
      };
    }
    const graph = dialogues.get(id);
    if (!graph) {
      return {
        level: "error",
        message: `Selected dialogue "${id}" is missing; in game this NPC will fall back instead.`,
      };
    }
    const serialized = graph.serialize();
    const nodes = Array.isArray(serialized.nodes) ? serialized.nodes : [];
    if (!nodes.some((node) => String(node.text || "").trim())) {
      return {
        level: "error",
        message: `Selected dialogue "${serialized.name || id}" has no spoken text; in game this NPC will fall back instead.`,
      };
    }
    const validation = graph.validate();
    if (!validation.valid) {
      return {
        level: "error",
        message: validation.errors.join(" "),
      };
    }
    return {
      level: "ok",
      message: `Dialogue "${serialized.name || id}" is ready for this NPC.`,
    };
  }

  function npcDialogueRouteIssues() {
    return normalizeNpcDialogueRoutes(npcDialogueRoutes)
      .map(function issueFor(route, index) {
        if (!route.dialogueId)
          return `Route ${index + 1} "${route.name}" has no dialogue graph selected.`;
        const graph = dialogues.get(route.dialogueId);
        if (!graph)
          return `Route ${index + 1} "${route.name}" references missing dialogue "${route.dialogueId}".`;
        if (
          !graph
            .serialize()
            .nodes.some((node) => String(node.text || "").trim())
        ) {
          return `Route ${index + 1} "${route.name}" points to a dialogue with no spoken text.`;
        }
        return "";
      })
      .filter(Boolean);
  }

  function updateNpcValidation() {
    const host = byId("npcValidation");
    const select = byId("npcDialogue");
    if (!host || !select) return { level: "ok", message: "" };
    const defaultIssue = npcDialogueIssue(select.value);
    const routeIssues = npcDialogueRouteIssues();
    const issue = routeIssues.length
      ? { level: "error", message: routeIssues.join(" ") }
      : defaultIssue;
    host.classList.toggle("error", issue.level === "error");
    host.textContent = routeIssues.length
      ? `${issue.message} Routes are checked before the default dialogue.`
      : issue.message;
    return issue;
  }

  function normalizeSceneTransition(source) {
    const value = source || {};
    const soundVolume = Number(value.sound?.volume);
    return {
      id:
        String(value.id || "transition")
          .trim()
          .replace(/[^a-zA-Z0-9_-]+/g, "-") || "transition",
      name: String(value.name || value.id || "Scene Transition"),
      movement: [
        "fade",
        "slide-left",
        "slide-right",
        "slide-up",
        "slide-down",
        "zoom",
      ].includes(value.movement)
        ? value.movement
        : "fade",
      duration: Math.max(
        100,
        Math.min(5000, Math.floor(Number(value.duration)) || 500),
      ),
      color: /^#[0-9a-f]{6}$/i.test(value.color) ? value.color : "#080c12",
      easing: ["ease-in-out", "ease-in", "ease-out", "linear"].includes(
        value.easing,
      )
        ? value.easing
        : "ease-in-out",
      sound: {
        enabled: Boolean(value.sound?.enabled),
        frequency: Math.max(
          40,
          Math.min(2000, Number(value.sound?.frequency) || 180),
        ),
        volume: Math.max(
          0,
          Math.min(1, Number.isFinite(soundVolume) ? soundVolume : 0.08),
        ),
        duration: Math.max(
          0.02,
          Math.min(3, Number(value.sound?.duration) || 0.25),
        ),
      },
    };
  }

  function sceneTransitionFromForm() {
    return normalizeSceneTransition({
      id: byId("sceneTransitionId").value,
      name: byId("sceneTransitionName").value,
      movement: byId("sceneTransitionMovement").value,
      duration: byId("sceneTransitionDuration").value,
      color: byId("sceneTransitionColor").value,
      easing: byId("sceneTransitionEasing").value,
      sound: {
        enabled: byId("sceneTransitionSoundEnabled").checked,
        frequency: byId("sceneTransitionSoundFrequency").value,
        volume: byId("sceneTransitionSoundVolume").value,
        duration: byId("sceneTransitionSoundDuration").value,
      },
    });
  }

  function fillSceneTransitionForm(definition) {
    const value = normalizeSceneTransition(definition);
    byId("sceneTransitionId").value = value.id;
    byId("sceneTransitionName").value = value.name;
    byId("sceneTransitionMovement").value = value.movement;
    byId("sceneTransitionDuration").value = value.duration;
    byId("sceneTransitionColor").value = value.color;
    byId("sceneTransitionEasing").value = value.easing;
    byId("sceneTransitionSoundEnabled").checked = value.sound.enabled;
    byId("sceneTransitionSoundFrequency").value = value.sound.frequency;
    byId("sceneTransitionSoundVolume").value = value.sound.volume;
    byId("sceneTransitionSoundDuration").value = value.sound.duration;
  }

  function newSceneTransition() {
    let index = sceneTransitions.length + 1;
    let id = `scene-transition-${index}`;
    while (
      sceneTransitions.some(function duplicate(item) {
        return item.id === id;
      })
    )
      id = `scene-transition-${++index}`;
    const definition = normalizeSceneTransition({
      id,
      name: `Scene Transition ${index}`,
    });
    sceneTransitions.push(definition);
    activeSceneTransitionId = definition.id;
    fillSceneTransitionForm(definition);
    renderSceneTransitionEditor();
    markDirty("Scene transition created");
  }

  function renderSceneTransitionEditor() {
    const list = byId("sceneTransitionList");
    list.replaceChildren();
    sceneTransitions.forEach(function append(definition) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `entity-entry${definition.id === activeSceneTransitionId ? " active" : ""}`;
      button.textContent = `${definition.name} · ${definition.movement} · ${definition.duration}ms`;
      button.addEventListener("click", function select() {
        activeSceneTransitionId = definition.id;
        fillSceneTransitionForm(definition);
        renderSceneTransitionEditor();
      });
      list.appendChild(button);
    });
    if (!sceneTransitions.length) {
      list.textContent =
        "No scene animations yet. Doors and transitions work without one.";
      activeSceneTransitionId = null;
    } else {
      const current =
        sceneTransitions.find(function match(item) {
          return item.id === activeSceneTransitionId;
        }) || sceneTransitions[0];
      activeSceneTransitionId = current.id;
      fillSceneTransitionForm(current);
    }
  }

  function saveSceneTransition(event) {
    event.preventDefault();
    const definition = sceneTransitionFromForm();
    const duplicate = sceneTransitions.find(function match(item) {
      return item.id === definition.id && item.id !== activeSceneTransitionId;
    });
    if (duplicate)
      return setStatus(
        `Scene transition id "${definition.id}" already exists`,
        true,
      );
    const oldId = activeSceneTransitionId;
    const index = sceneTransitions.findIndex(function match(item) {
      return item.id === oldId;
    });
    if (index >= 0) sceneTransitions[index] = definition;
    else sceneTransitions.push(definition);
    if (oldId && oldId !== definition.id)
      replaceSceneTransitionReferences(oldId, definition.id);
    activeSceneTransitionId = definition.id;
    renderSceneTransitionEditor();
    markDirty(`${definition.name} saved`);
  }

  function replaceSceneTransitionReferences(oldId, newId) {
    worldObjects().forEach(function update(object) {
      if (object.sceneTransitionId === oldId)
        object.sceneTransitionId = newId || "";
    });
    (staticGameContent?.levels || []).forEach(function updateLevel(level) {
      (level.world?.meta?.objects || []).forEach(function update(object) {
        if (object.sceneTransitionId === oldId)
          object.sceneTransitionId = newId || "";
      });
    });
  }

  function deleteSceneTransition() {
    if (!activeSceneTransitionId) return;
    const removedId = activeSceneTransitionId;
    sceneTransitions = sceneTransitions.filter(function keep(item) {
      return item.id !== removedId;
    });
    replaceSceneTransitionReferences(removedId, "");
    activeSceneTransitionId = sceneTransitions[0]?.id || null;
    renderSceneTransitionEditor();
    markDirty("Scene transition deleted");
  }

  function sceneTransitionKeyframes(movement, entering) {
    const transforms = {
      "slide-left": ["translateX(100%)", "translateX(0%)"],
      "slide-right": ["translateX(-100%)", "translateX(0%)"],
      "slide-up": ["translateY(100%)", "translateY(0%)"],
      "slide-down": ["translateY(-100%)", "translateY(0%)"],
      zoom: ["scale(0)", "scale(1)"],
      fade: ["none", "none"],
    }[movement] || ["none", "none"];
    const frames = [
      { opacity: 0, transform: transforms[0] },
      { opacity: 1, transform: transforms[1] },
    ];
    return entering ? frames.slice().reverse() : frames;
  }

  async function previewSceneTransition() {
    const definition = sceneTransitionFromForm();
    const overlay = document.createElement("div");
    overlay.className = "scene-transition-preview";
    overlay.style.background = definition.color;
    document.body.appendChild(overlay);
    if (definition.sound.enabled) playEditorTransitionSound(definition.sound);
    await overlay.animate(
      sceneTransitionKeyframes(definition.movement, false),
      {
        duration: definition.duration / 2,
        easing: definition.easing,
        fill: "forwards",
      },
    ).finished;
    await overlay.animate(sceneTransitionKeyframes(definition.movement, true), {
      duration: definition.duration / 2,
      easing: definition.easing,
      fill: "forwards",
    }).finished;
    overlay.remove();
  }

  function playEditorTransitionSound(sound) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const audio =
      playEditorTransitionSound.context ||
      (playEditorTransitionSound.context = new AudioContextClass());
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = sound.frequency;
    gain.gain.setValueAtTime(sound.volume, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audio.currentTime + sound.duration,
    );
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + sound.duration);
  }

  function activeCutscene() {
    return (
      cutscenes.find(function match(item) {
        return item.id === activeCutsceneId;
      }) || null
    );
  }

  function newCutscene() {
    let n = cutscenes.length + 1;
    let id = `cutscene-${n}`;
    while (
      cutscenes.some(function duplicate(item) {
        return item.id === id;
      })
    )
      id = `cutscene-${++n}`;
    const cutscene = cutsceneApi.normalizeCutscene({
      id,
      name: `Cutscene ${n}`,
      steps: [{ id: "step-1", type: "wait", duration: 1 }],
    });
    cutscenes.push(cutscene);
    activeCutsceneId = cutscene.id;
    activateTab("cutscene");
    markDirty("Cutscene created");
  }

  function renderCutsceneEditor() {
    const list = byId("cutsceneList");
    list.replaceChildren();
    cutscenes.forEach(function append(cutscene) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `entity-entry${cutscene.id === activeCutsceneId ? " active" : ""}`;
      button.textContent = `${cutscene.name} · ${cutscene.steps.length} steps`;
      button.addEventListener("click", function select() {
        activeCutsceneId = cutscene.id;
        renderCutsceneEditor();
      });
      list.appendChild(button);
    });
    if (!cutscenes.length) {
      list.textContent = "No cutscenes yet.";
      byId("cutsceneSteps").replaceChildren();
      return;
    }
    const cutscene = activeCutscene() || cutscenes[0];
    activeCutsceneId = cutscene.id;
    byId("cutsceneId").value = cutscene.id;
    byId("cutsceneName").value = cutscene.name;
    byId("cutsceneRepeat").value = cutscene.repeat;
    byId("cutsceneSkippable").checked = cutscene.skippable;
    byId("cutsceneEntryLevel").value =
      cutscene.triggers.find(function entry(trigger) {
        return trigger.type === "levelEntry";
      })?.levelId || "";
    populateDatalist(byId("cutscene-level-options"), levelIdOptions());
    const steps = byId("cutsceneSteps");
    steps.replaceChildren();
    cutscene.steps.forEach(function appendStep(step, index) {
      steps.appendChild(createCutsceneStepCard(cutscene, step, index));
    });
    const refs = {
      dialogues: new Set(dialogues.keys()),
      maps: new Set(
        levelIdOptions().map(function id(entry) {
          return entry.value;
        }),
      ),
      actors: new Set(
        ["player"].concat(
          world.listElements("npc").map(function actor(element) {
            return npcApi.worldElementToNpc(element).id;
          }),
        ),
      ),
      sceneTransitions: new Set(
        sceneTransitions.map(function fx(item) {
          return item.id;
        }),
      ),
    };
    const validation = cutsceneApi.validateCutscene(cutscene, refs);
    byId("cutsceneValidation").classList.toggle("error", !validation.valid);
    byId("cutsceneValidation").textContent = validation.valid
      ? "Cutscene is valid."
      : validation.errors.join(" ");
  }

  function cutsceneFieldDefinitions(type) {
    return (
      {
        dialogue: [
          ["dialogueId", "Dialogue", "dialogue"],
          ["actorId", "Speaking actor", "actor"],
        ],
        wait: [["duration", "Seconds", "number"]],
        camera: [
          ["action", "Camera action", "cameraAction"],
          ["actorId", "Target actor", "actor"],
          ["x", "Tile X", "number"],
          ["y", "Tile Y", "number"],
          ["duration", "Seconds", "number"],
          ["zoom", "Zoom", "number"],
          ["strength", "Shake strength", "number"],
        ],
        actorMove: [
          ["actorId", "Actor", "actor"],
          ["x", "Tile X", "number"],
          ["y", "Tile Y", "number"],
          ["duration", "Seconds", "number"],
        ],
        actorFace: [
          ["actorId", "Actor", "actor"],
          ["direction", "Direction", "direction"],
        ],
        sound: [
          ["frequency", "Frequency (Hz)", "number"],
          ["soundDuration", "Sound seconds", "number"],
          ["volume", "Volume", "number"],
        ],
        sceneTransition: [["sceneTransitionId", "Scene FX", "sceneFx"]],
        objective: [["text", "Objective text", "textarea"]],
        giveItem: [
          ["item", "Item", "text"],
          ["quantity", "Quantity", "number"],
        ],
        battle: [
          ["enemy", "Enemy", "text"],
          ["winText", "Win dialogue", "text"],
          ["loseText", "Lose dialogue", "text"],
        ],
        mapTransition: [
          ["targetMap", "Target level", "level"],
          ["targetSpawn", "Target spawn", "text"],
          ["sceneTransitionId", "Scene FX", "sceneFx"],
        ],
        flag: [
          ["key", "Flag name", "text"],
          ["value", "Value", "text"],
        ],
      }[type] || []
    );
  }

  function createCutsceneStepCard(cutscene, step, index) {
    const card = document.createElement("article");
    card.className = "dialogue-node cutscene-step";
    const header = document.createElement("header");
    const title = document.createElement("h3");
    title.textContent = `${index + 1}. ${step.type}`;
    const controls = document.createElement("span");
    controls.className = "step-controls";
    [
      ["↑", -1],
      ["↓", 1],
    ].forEach(function moveButton(entry) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = entry[0];
      button.disabled =
        index + entry[1] < 0 || index + entry[1] >= cutscene.steps.length;
      button.addEventListener("click", function move() {
        const target = index + entry[1];
        [cutscene.steps[index], cutscene.steps[target]] = [
          cutscene.steps[target],
          cutscene.steps[index],
        ];
        renderCutsceneEditor();
        markDirty("Cutscene step moved");
      });
      controls.appendChild(button);
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.addEventListener("click", function deleteStep() {
      cutscene.steps.splice(index, 1);
      renderCutsceneEditor();
      markDirty("Cutscene step deleted");
    });
    controls.appendChild(remove);
    header.append(title, controls);
    card.appendChild(header);
    const typeLabel = document.createElement("label");
    typeLabel.append("Step type");
    const typeSelect = document.createElement("select");
    cutsceneApi.STEP_TYPES.forEach(function add(type) {
      const option = document.createElement("option");
      option.value = type;
      option.textContent = capitalize(type);
      typeSelect.appendChild(option);
    });
    typeSelect.value = step.type;
    typeSelect.addEventListener("change", function changeType() {
      cutscene.steps[index] = cutsceneApi.normalizeStep(
        { id: step.id, type: typeSelect.value },
        index,
      );
      renderCutsceneEditor();
      markDirty("Cutscene step type changed");
    });
    typeLabel.appendChild(typeSelect);
    card.appendChild(typeLabel);
    cutsceneFieldDefinitions(step.type).forEach(function addField(definition) {
      card.appendChild(createCutsceneStepField(step, definition));
    });
    return card;
  }

  function createCutsceneStepField(step, definition) {
    const key = definition[0],
      labelText = definition[1],
      kind = definition[2];
    const label = document.createElement("label");
    label.append(labelText);
    let control;
    if (
      [
        "dialogue",
        "actor",
        "cameraAction",
        "direction",
        "sceneFx",
        "level",
      ].includes(kind)
    ) {
      control = document.createElement("select");
      const options =
        kind === "dialogue"
          ? Array.from(dialogues.values()).map(function graphOption(graph) {
              return [graph.id, graph.serialize().name];
            })
          : kind === "actor"
            ? [["player", "Player"]].concat(
                world.listElements("npc").map(function npcOption(element) {
                  const npc = npcApi.worldElementToNpc(element);
                  return [npc.id, npc.name];
                }),
              )
            : kind === "cameraAction"
              ? ["pan", "follow", "zoom", "shake", "reset"].map(
                  function same(value) {
                    return [value, capitalize(value)];
                  },
                )
              : kind === "direction"
                ? ["up", "down", "left", "right"].map(function same(value) {
                    return [value, capitalize(value)];
                  })
                : kind === "sceneFx"
                  ? [["", "None"]].concat(
                      sceneTransitions.map(function fx(item) {
                        return [item.id, item.name];
                      }),
                    )
                  : levelIdOptions().map(function level(entry) {
                      return [entry.value, entry.label || entry.value];
                    });
      options.forEach(function option(entry) {
        const item = document.createElement("option");
        item.value = entry[0];
        item.textContent = entry[1];
        control.appendChild(item);
      });
    } else if (kind === "textarea") {
      control = document.createElement("textarea");
      control.rows = 2;
    } else {
      control = document.createElement("input");
      control.type = kind === "number" ? "number" : "text";
      if (kind === "number") control.step = "any";
    }
    control.value = step[key] == null ? "" : step[key];
    control.addEventListener("change", function update() {
      step[key] = kind === "number" ? Number(control.value) : control.value;
      renderCutsceneEditor();
      markDirty("Cutscene step changed");
    });
    label.appendChild(control);
    return label;
  }

  function addCutsceneStep() {
    const cutscene = activeCutscene();
    if (!cutscene) return newCutscene();
    cutscene.steps.push(
      cutsceneApi.normalizeStep(
        { id: `step-${cutscene.steps.length + 1}`, type: "wait", duration: 1 },
        cutscene.steps.length,
      ),
    );
    renderCutsceneEditor();
    markDirty("Cutscene step added");
  }

  function saveCutsceneForm() {
    const cutscene = activeCutscene();
    if (!cutscene) return;
    const oldId = cutscene.id;
    const requested = String(byId("cutsceneId").value || oldId)
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, "-");
    if (
      cutscenes.some(function duplicate(item) {
        return item !== cutscene && item.id === requested;
      })
    )
      return setStatus(`Cutscene id "${requested}" already exists`, true);
    cutscene.id = requested;
    cutscene.name = byId("cutsceneName").value || requested;
    cutscene.repeat = byId("cutsceneRepeat").value;
    cutscene.skippable = byId("cutsceneSkippable").checked;
    cutscene.triggers = cutscene.triggers.filter(function keep(trigger) {
      return trigger.type !== "levelEntry";
    });
    if (byId("cutsceneEntryLevel").value)
      cutscene.triggers.push({
        type: "levelEntry",
        levelId: byId("cutsceneEntryLevel").value,
      });
    if (oldId !== requested) {
      replaceCutsceneReferences(oldId, requested);
      activeCutsceneId = requested;
    }
    renderCutsceneEditor();
    markDirty(`${cutscene.name} saved`);
  }

  function deleteCutscene() {
    if (!activeCutsceneId) return;
    const removed = activeCutsceneId;
    cutscenes = cutscenes.filter(function keep(item) {
      return item.id !== removed;
    });
    replaceCutsceneReferences(removed, "");
    activeCutsceneId = cutscenes[0]?.id || null;
    renderCutsceneEditor();
    markDirty("Cutscene deleted");
  }

  function replaceCutsceneReferences(oldId, newId) {
    worldObjects().forEach(function update(object) {
      if (object.cutsceneId === oldId) object.cutsceneId = newId;
    });
    (staticGameContent?.levels || []).forEach(function updateLevel(level) {
      (level.world?.meta?.objects || []).forEach(function update(object) {
        if (object.cutsceneId === oldId) object.cutsceneId = newId;
      });
    });
    dialogues.forEach(function updateGraph(graph) {
      graph.listNodes().forEach(function updateNode(node) {
        const effects = node.effects.map(function update(effect) {
          return effect.type === "cutscene" && effect.cutsceneId === oldId
            ? Object.assign({}, effect, { cutsceneId: newId })
            : effect;
        });
        graph.updateNode(node.id, { effects });
      });
    });
  }

  async function previewCutscene() {
    saveCutsceneForm();
    if (!activeCutsceneId || !serverAvailable)
      return setStatus("Cutscene preview requires npm run editor", true);
    if (!(await saveProjectFile())) return;
    window.location.href = `game.html?level=${encodeURIComponent(currentServerLevelId)}&cutscene=${encodeURIComponent(activeCutsceneId)}`;
  }

  function serializeProject() {
    const levelId = String(byId("levelId").value || "level");
    const existingLevel = currentLevelSummaries().find(function current(entry) {
      return entry.id === currentServerLevelId;
    });
    const level = projectAdapters.worldSpaceToLevel(
      {
        id: levelId,
        name: String(byId("levelName").value || "Untitled Level"),
        tileSize: TILE_PIXELS,
        region: String(byId("levelRegion").value || "").trim(),
        type: String(byId("levelType").value || "exterior"),
        tags: String(byId("levelTags").value || "")
          .split(",")
          .map(function cleanTag(tag) {
            return tag.trim();
          })
          .filter(Boolean),
        thumbnail: serverAvailable
          ? levelThumbnailPath(levelId)
          : existingLevel?.thumbnail,
      },
      world,
    );
    if (existingLevel?.map)
      level.map = JSON.parse(JSON.stringify(existingLevel.map));
    return {
      schemaVersion: 1,
      kind: "excalibur-game-content",
      engine: "koz-engine-lib",
      level,
      npcs: world.listElements("npc").map(npcApi.worldElementToNpc),
      dialogues: Array.from(dialogues.values()).map(function serialize(graph) {
        return graph.serialize();
      }),
      quests: JSON.parse(JSON.stringify(staticGameContent?.quests || [])),
      cardSystem: JSON.parse(
        JSON.stringify(staticGameContent?.cardSystem || {}),
      ),
      cards: JSON.parse(JSON.stringify(staticGameContent?.cards || [])),
      decks: JSON.parse(JSON.stringify(staticGameContent?.decks || [])),
      sceneTransitions: JSON.parse(JSON.stringify(sceneTransitions)),
      cutscenes: JSON.parse(JSON.stringify(cutscenes)),
      updatedAt: new Date().toISOString(),
    };
  }

  function loadProject(data) {
    const level = data && data.level ? data.level : {};
    const worldData = level.world || data.world;
    if (
      !worldData ||
      !Number.isFinite(Number(worldData.cols)) ||
      !Array.isArray(worldData.grid)
    )
      throw new Error("Project has no valid level world.");
    world = projectAdapters.projectToWorldSpace(
      runtime.resolve("World.worldSpace").createWorldSpace,
      worldData,
    );
    worldEditor = runtime.createWorldEditor({ world: world });
    byId("levelId").value = level.id || "imported-level";
    byId("levelName").value = level.name || "Imported Level";
    byId("levelRegion").value = level.region || "";
    byId("levelType").value = level.type || "exterior";
    byId("levelTags").value = Array.isArray(level.tags)
      ? level.tags.join(", ")
      : "";
    dialogues = new Map();
    (Array.isArray(data.dialogues) ? data.dialogues : []).forEach(
      function loadDialogue(serialized) {
        const graph = runtime.createDialogueGraph(serialized);
        dialogues.set(graph.id, graph);
      },
    );
    if (!dialogues.size) {
      const graph = runtime.createDialogueGraph({ id: "intro" });
      dialogues.set(graph.id, graph);
    }
    activeDialogueId = dialogues.keys().next().value;
    sceneTransitions = (
      Array.isArray(data.sceneTransitions) ? data.sceneTransitions : []
    ).map(normalizeSceneTransition);
    activeSceneTransitionId = sceneTransitions[0]?.id || null;
    cutscenes = (Array.isArray(data.cutscenes) ? data.cutscenes : []).map(
      cutsceneApi.normalizeCutscene,
    );
    activeCutsceneId = cutscenes[0]?.id || null;
    if (Array.isArray(data.quests)) {
      staticGameContent = Object.assign({}, staticGameContent || {}, {
        quests: JSON.parse(JSON.stringify(data.quests)),
      });
    }
    staticGameContent = Object.assign({}, staticGameContent || {}, {
      cardSystem: cardSchema.normalizeCardSystem(
        data.cardSystem || staticGameContent?.cardSystem || {},
      ),
      cards: Array.isArray(data.cards)
        ? JSON.parse(JSON.stringify(data.cards))
        : staticGameContent?.cards || [],
      decks: Array.isArray(data.decks)
        ? JSON.parse(JSON.stringify(data.decks))
        : staticGameContent?.decks || [],
    });
    ensureCardContent();
    activeQuestId = staticGameContent?.quests?.[0]?.id || null;
    activeCardId = staticGameContent?.cards?.[0]?.id || null;
    activeDeckId = staticGameContent?.decks?.[0]?.id || null;
    selectedNpcElementId = null;
    selectedObjectIndex = -1;
    pendingObjectType = null;
    resizeCanvas();
    syncAllUi();
    dirty = false;
    setStatus("Project loaded");
  }

  async function connectEditorServer() {
    try {
      const [response, contentResponse] = await Promise.all([
        fetch("/api/editor/status", { cache: "no-store" }),
        fetch("/api/game-content", { cache: "no-store" }),
      ]);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const status = await response.json();
      serverAvailable = status.ok === true && status.writable === true;
      if (!contentResponse.ok)
        throw new Error(
          `Could not read game content (HTTP ${contentResponse.status})`,
        );
      staticGameContent = await contentResponse.json();
      byId("serverStatus").textContent = serverAvailable
        ? "Node server connected"
        : "Server is read-only";
      byId("serverStatus").style.color = serverAvailable
        ? "#78c897"
        : "#ef9d96";
      const listing = await refreshServerLevels();
      if (listing.activeLevelId)
        await loadServerLevel(listing.activeLevelId, true);
    } catch (_error) {
      serverAvailable = false;
      try {
        const response = await fetch("/data/game-content.json", {
          cache: "no-store",
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        staticGameContent = await response.json();
        const listing = await refreshServerLevels();
        byId("serverStatus").textContent = "Read-only content preview";
        byId("serverStatus").style.color = "#efc27b";
        if (listing.activeLevelId)
          await loadServerLevel(listing.activeLevelId, true);
        setStatus("Game content loaded; run npm run editor to enable saving");
      } catch (error) {
        byId("serverStatus").textContent = "Game content unavailable";
        byId("serverStatus").style.color = "#ef9d96";
        restoreAutosave();
        setStatus(
          `Canonical content unavailable; local recovery loaded. ${error.message}`,
          true,
        );
      }
    }
  }

  function bindContentSync() {
    if (contentChannel)
      contentChannel.addEventListener("message", function receive(event) {
        const message = event.data || {};
        if (message.source !== editorTabId && message.updatedAt)
          handleRemoteContentVersion(message.updatedAt);
      });
    window.addEventListener("storage", function receiveFallback(event) {
      if (event.key !== "excalibur_editor_content_version" || !event.newValue)
        return;
      try {
        const message = JSON.parse(event.newValue);
        if (message.source !== editorTabId && message.updatedAt)
          handleRemoteContentVersion(message.updatedAt);
      } catch (_error) {}
    });
  }

  function broadcastContentVersion(updatedAt) {
    const message = { source: editorTabId, updatedAt };
    contentChannel?.postMessage(message);
    localStorage.setItem(
      "excalibur_editor_content_version",
      JSON.stringify(message),
    );
  }

  function handleRemoteContentVersion(updatedAt) {
    if (!updatedAt || updatedAt === staticGameContent?.updatedAt) return;
    remoteContentVersion = updatedAt;
    clearTimeout(markDirty.timer);
    if (dirty) {
      preserveConflictRecovery();
      byId("serverStatus").textContent = "Save blocked: newer content exists";
      byId("serverStatus").style.color = "#ef9d96";
      setStatus(
        "Another editor saved newer content. Your work is preserved locally; reload latest before saving.",
        true,
      );
    } else {
      reloadCanonicalContent(true);
    }
  }

  async function reloadCanonicalContent(silent) {
    if (dirty && !silent) {
      preserveConflictRecovery();
      if (
        !window.confirm(
          "Reload the latest canonical content? Unsaved editor changes will be kept as a downloadable recovery file.",
        )
      )
        return false;
    }
    try {
      const response = await fetch("/api/game-content", { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      staticGameContent = await response.json();
      remoteContentVersion = null;
      const requested =
        currentServerLevelId &&
        staticGameContent.levels.some(
          (level) => level.id === currentServerLevelId,
        )
          ? currentServerLevelId
          : staticGameContent.activeLevelId;
      await refreshServerLevels(requested);
      if (requested) await loadServerLevel(requested, true);
      byId("serverStatus").textContent = serverAvailable
        ? "Node server connected"
        : "Read-only content preview";
      byId("serverStatus").style.color = serverAvailable
        ? "#78c897"
        : "#efc27b";
      if (!silent) setStatus("Reloaded latest canonical content");
      return true;
    } catch (error) {
      setStatus(`Could not reload canonical content: ${error.message}`, true);
      return false;
    }
  }

  function preserveConflictRecovery() {
    const payload = {
      savedAt: new Date().toISOString(),
      sourceVersion: staticGameContent?.updatedAt || null,
      project: serializeProject(),
    };
    localStorage.setItem(CONFLICT_RECOVERY_KEY, JSON.stringify(payload));
    byId("downloadRecoveryButton").hidden = false;
  }

  function downloadConflictRecovery() {
    const saved = localStorage.getItem(CONFLICT_RECOVERY_KEY);
    if (!saved) return setStatus("No conflict recovery is available", true);
    try {
      const payload = JSON.parse(saved);
      downloadBlob(
        JSON.stringify(payload.project || payload, null, 2),
        `excalibur-recovery-${Date.now()}.json`,
        "application/json",
      );
      setStatus("Downloaded unsaved conflict recovery");
    } catch (error) {
      setStatus(`Could not download recovery: ${error.message}`, true);
    }
  }

  async function refreshServerLevels() {
    const payload = {
      activeLevelId: staticGameContent?.activeLevelId || null,
      levels: (staticGameContent?.levels || []).map(function summary(level) {
        return {
          id: level.id,
          name: level.name,
          cols: level.world?.cols,
          rows: level.world?.rows,
        };
      }),
    };
    populateLevelLibraryFilters();
    renderLevelList();
    return payload;
  }

  async function loadServerLevel(levelId, automatic) {
    if (
      !automatic &&
      dirty &&
      !window.confirm("Discard unsaved changes and open another level?")
    )
      return false;
    try {
      const level = staticGameContent?.levels?.find(
        (entry) => entry.id === levelId,
      );
      if (!level) throw new Error(`Level "${levelId}" was not found.`);
      const payload = {
        schemaVersion: 1,
        kind: "koz-content-pack",
        sourceLevelId: level.id,
        level: JSON.parse(JSON.stringify(level)),
        npcs: (level.world.elements || [])
          .filter((entry) => entry.kind === "npc")
          .map((entry) => entry.npc),
        dialogues: JSON.parse(
          JSON.stringify(staticGameContent.dialogues || []),
        ),
        quests: JSON.parse(JSON.stringify(staticGameContent.quests || [])),
        cardSystem: JSON.parse(
          JSON.stringify(staticGameContent.cardSystem || {}),
        ),
        cards: JSON.parse(JSON.stringify(staticGameContent.cards || [])),
        decks: JSON.parse(JSON.stringify(staticGameContent.decks || [])),
        sceneTransitions: JSON.parse(
          JSON.stringify(staticGameContent.sceneTransitions || []),
        ),
        cutscenes: JSON.parse(
          JSON.stringify(staticGameContent.cutscenes || []),
        ),
        updatedAt: staticGameContent.updatedAt,
      };
      loadProject(payload);
      currentServerLevelId = payload.sourceLevelId || payload.level.id;
      rememberOpenedLevel(currentServerLevelId);
      renderLevelList();
      localStorage.setItem(
        "excalibur_editor_autosave",
        JSON.stringify(payload),
      );
      setStatus(
        `${automatic ? "Opened" : "Loaded"} ${payload.level.name} from data/game-content.json`,
      );
      return true;
    } catch (error) {
      setStatus(`Server load failed: ${error.message}`, true);
      return false;
    }
  }

  async function importProjectFile(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try {
      loadProject(JSON.parse(await file.text()));
      fileHandle = null;
      currentServerLevelId = null;
    } catch (error) {
      setStatus(`Could not open project: ${error.message}`, true);
    } finally {
      event.target.value = "";
    }
  }

  async function saveCanvasThumbnail(levelId) {
    drawLevel();
    const output = document.createElement("canvas");
    output.width = 480;
    output.height = 270;
    const outputContext = output.getContext("2d");
    outputContext.imageSmoothingEnabled = false;
    outputContext.fillStyle = "#080c11";
    outputContext.fillRect(0, 0, output.width, output.height);
    const scale = Math.min(
      output.width / canvas.width,
      output.height / canvas.height,
    );
    const width = Math.max(1, Math.round(canvas.width * scale));
    const height = Math.max(1, Math.round(canvas.height * scale));
    const x = Math.floor((output.width - width) / 2);
    const y = Math.floor((output.height - height) / 2);
    outputContext.drawImage(
      canvas,
      0,
      0,
      canvas.width,
      canvas.height,
      x,
      y,
      width,
      height,
    );
    const blob = await new Promise(function exportWebp(resolve, reject) {
      output.toBlob(
        function exported(value) {
          if (value) resolve(value);
          else reject(new Error("Canvas export returned no image."));
        },
        "image/webp",
        0.82,
      );
    });
    const response = await fetch(
      `/api/level-thumbnails/${encodeURIComponent(safeFilename(levelId))}`,
      {
        method: "PUT",
        headers: { "Content-Type": "image/webp" },
        body: blob,
      },
    );
    const result = await response.json();
    if (!response.ok)
      throw new Error(result.error || `HTTP ${response.status}`);
    return result;
  }

  async function saveProjectFile(options = {}) {
    const automatic = options.automatic === true;
    if (!automatic) clearTimeout(markDirty.timer);
    if (selectedObjectIndex >= 0 && !commitObjectForm({ markDirty: false }))
      return false;
    if (activeQuestId && !saveQuestForm(null, { markDirty: false }))
      return false;
    if (activeCardId && !saveCardForm(null, { markDirty: false })) return false;
    if (activeDeckId && !saveDeckForm(null, { markDirty: false })) return false;
    const project = serializeProject();
    const levelName = safeFilename(project.level.id);
    const json = JSON.stringify(project, null, 2);
    localStorage.setItem("excalibur_editor_autosave", json);
    if (
      serverAvailable &&
      remoteContentVersion &&
      remoteContentVersion !== staticGameContent?.updatedAt
    ) {
      dirty = true;
      setStatus(
        "Save blocked: newer canonical content exists. Your changes remain in local recovery; reload latest first.",
        true,
      );
      return false;
    }
    try {
      if (serverAvailable) {
        if (!staticGameContent || !Array.isArray(staticGameContent.levels)) {
          staticGameContent = {
            schemaVersion: 1,
            kind: "excalibur-game-content",
            activeLevelId: null,
            levels: [],
            dialogues: [],
            quests: [],
            cardSystem: {},
            cards: [],
            decks: [],
            sceneTransitions: [],
            cutscenes: [],
          };
        }
        const sourceLevelId = currentServerLevelId || levelName;
        project.level.id = levelName;
        const index = staticGameContent.levels.findIndex(
          (level) => level.id === sourceLevelId,
        );
        if (index >= 0)
          staticGameContent.levels[index] = JSON.parse(
            JSON.stringify(project.level),
          );
        else
          staticGameContent.levels.push(
            JSON.parse(JSON.stringify(project.level)),
          );
        staticGameContent.dialogues = JSON.parse(
          JSON.stringify(project.dialogues),
        );
        staticGameContent.quests = JSON.parse(
          JSON.stringify(project.quests || []),
        );
        staticGameContent.cardSystem = JSON.parse(
          JSON.stringify(project.cardSystem || {}),
        );
        staticGameContent.cards = JSON.parse(
          JSON.stringify(project.cards || []),
        );
        staticGameContent.decks = JSON.parse(
          JSON.stringify(project.decks || []),
        );
        staticGameContent.sceneTransitions = JSON.parse(
          JSON.stringify(project.sceneTransitions || []),
        );
        staticGameContent.cutscenes = JSON.parse(
          JSON.stringify(project.cutscenes || []),
        );
        if (staticGameContent.activeLevelId === sourceLevelId)
          staticGameContent.activeLevelId = levelName;
        if (!staticGameContent.activeLevelId)
          staticGameContent.activeLevelId = levelName;
        // The level definition was renamed in place above; carry every door,
        // transition, and rule that pointed at the old id across with it,
        // otherwise they silently dangle.
        if (sourceLevelId && sourceLevelId !== levelName) {
          const moved = rewriteLevelReferences(
            staticGameContent,
            sourceLevelId,
            levelName,
          );
          if (moved)
            setStatus(
              `Renamed level "${sourceLevelId}" to "${levelName}" (${moved} reference${moved === 1 ? "" : "s"} updated)`,
            );
        }
        const result = await putGameContent();
        let thumbnailError = null;
        try {
          await saveCanvasThumbnail(levelName);
        } catch (error) {
          thumbnailError = error;
        }
        currentServerLevelId = levelName;
        byId("levelId").value = levelName;
        await refreshServerLevels(currentServerLevelId);
        setStatus(
          thumbnailError
            ? `${automatic ? "Autosaved" : "Saved"} content, but the preview image failed: ${thumbnailError.message}`
            : `${automatic ? "Autosaved" : "Saved"} ${result.path} and level preview`,
          Boolean(thumbnailError),
        );
      } else if (window.showSaveFilePicker) {
        fileHandle =
          fileHandle ||
          (await window.showSaveFilePicker({
            suggestedName: `${levelName}.json`,
            types: [
              {
                description: "Koz level project",
                accept: { "application/json": [".json"] },
              },
            ],
          }));
        const writable = await fileHandle.createWritable();
        await writable.write(json);
        await writable.close();
      } else {
        downloadBlob(
          json,
          `${safeFilename(byId("levelId").value)}.json`,
          "application/json",
        );
      }
      dirty = false;
      localStorage.removeItem(CONFLICT_RECOVERY_KEY);
      byId("downloadRecoveryButton").hidden = true;
      localStorage.setItem("excalibur_editor_autosave", json);
      if (!serverAvailable) setStatus("Project saved through the browser");
      return true;
    } catch (error) {
      dirty = true;
      if (error.status === 409 || error.status === 428) {
        preserveConflictRecovery();
        remoteContentVersion =
          error.currentUpdatedAt || remoteContentVersion || "unknown";
        clearTimeout(markDirty.timer);
        byId("serverStatus").textContent = "Save blocked: stale editor state";
        byId("serverStatus").style.color = "#ef9d96";
        setStatus(
          "Save blocked to protect newer content. Your changes remain in local recovery; use Reload Latest before editing further.",
          true,
        );
      } else if (error.name !== "AbortError")
        setStatus(`Save failed: ${error.message}`, true);
      return false;
    }
  }

  async function playCurrentLevel() {
    if (!serverAvailable)
      return setStatus("Play This Level requires npm run editor", true);
    const saved = await saveProjectFile();
    if (!saved) return;
    try {
      staticGameContent.activeLevelId = currentServerLevelId;
      await putGameContent();
      window.location.href = "game.html";
    } catch (error) {
      setStatus(`Could not start level: ${error.message}`, true);
    }
  }

  async function putGameContent() {
    ensureCardContent();
    staticGameContent = projectSchema.normalizeContentPack(staticGameContent);
    const validationErrors = projectSchema.validateContentPack(
      staticGameContent,
      { kind: "excalibur-game-content" },
    );
    if (validationErrors.length)
      throw new Error(
        `Content validation failed: ${validationErrors.join(" ")}`,
      );
    const baseVersion = staticGameContent?.updatedAt;
    const response = await fetch("/api/game-content", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-Content-Version": baseVersion || "",
      },
      body: JSON.stringify(staticGameContent),
    });
    const result = await response.json();
    if (!response.ok) {
      const detail = Array.isArray(result.errors)
        ? ` ${result.errors.join(" ")}`
        : "";
      const error = new Error(
        `${result.error || `HTTP ${response.status}`}${detail}`,
      );
      error.status = response.status;
      error.currentUpdatedAt = result.currentUpdatedAt || null;
      throw error;
    }
    staticGameContent.updatedAt = result.updatedAt;
    remoteContentVersion = null;
    broadcastContentVersion(result.updatedAt);
    return result;
  }

  function downloadBlob(contents, filename, type) {
    const url = URL.createObjectURL(new Blob([contents], { type: type }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    setTimeout(function cleanup() {
      URL.revokeObjectURL(url);
    }, 0);
  }

  function restoreAutosave() {
    const saved = localStorage.getItem("excalibur_editor_autosave");
    if (!saved) {
      syncAllUi();
      return;
    }
    try {
      loadProject(JSON.parse(saved));
      setStatus("Autosaved project restored");
    } catch (_error) {
      syncAllUi();
    }
  }

  // --- Problems panel ------------------------------------------------------
  // Build a full-content snapshot with the live edited level and live dialogues
  // merged over the stored content, so unsaved edits are validated too.
  // --- Reference safety: "used by", safe rename, delete protection ---------

  // Rename/reference operations run against the canonical model. The live
  // editor world is a working copy, so we push the current level back into
  // staticGameContent first, mutate, then rebuild the editor from the result.
  function canonicalContent() {
    const live = (function trySerialize() {
      try {
        return serializeProject();
      } catch (_error) {
        return null;
      }
    })();
    if (!staticGameContent || typeof staticGameContent !== "object")
      staticGameContent = {};
    if (!Array.isArray(staticGameContent.levels)) staticGameContent.levels = [];
    if (live && live.level && live.level.id) {
      const index = staticGameContent.levels.findIndex(
        (level) => level.id === live.level.id,
      );
      if (index >= 0) staticGameContent.levels[index] = live.level;
      else staticGameContent.levels.push(live.level);
      staticGameContent.dialogues = live.dialogues;
      staticGameContent.quests = live.quests;
      staticGameContent.cardSystem = live.cardSystem;
      staticGameContent.cards = live.cards;
      staticGameContent.decks = live.decks;
      staticGameContent.sceneTransitions = live.sceneTransitions;
      staticGameContent.cutscenes = live.cutscenes;
    }
    return staticGameContent;
  }

  // Rebuild the live editor from canonical content after a structural change.
  function reloadFromCanonical(levelId) {
    const content = staticGameContent;
    const targetId = levelId || currentServerLevelId;
    const level =
      (content.levels || []).find((entry) => entry.id === targetId) ||
      (content.levels || [])[0];
    if (!level) return;
    currentServerLevelId = level.id;
    loadProject({
      level: level,
      dialogues: content.dialogues || [],
      quests: content.quests || [],
      cardSystem: content.cardSystem || {},
      cards: content.cards || [],
      decks: content.decks || [],
      sceneTransitions: content.sceneTransitions || [],
      cutscenes: content.cutscenes || [],
    });
  }

  function referencesFor(kind, id) {
    return contentReferences.findReferences(canonicalContent(), kind, id);
  }

  /**
   * Repoints references only — the definition has already been renamed by the
   * caller. Used by saveProjectFile, which renames the level in place.
   * @returns {number} how many references moved
   */
  function rewriteLevelReferences(content, fromId, toId) {
    let moved = 0;
    contentReferences.walkContent(content, function visit(kind, holder, field) {
      if (kind !== "level") return;
      if (String(holder[field]) !== fromId) return;
      holder[field] = toId;
      moved += 1;
    });
    return moved;
  }

  /**
   * Renames an id and every structural reference to it. Refuses when the new
   * id is taken. Rebuilds the editor so the change is visible immediately.
   */
  function safeRename(kind, fromId, toId) {
    const content = canonicalContent();
    const result = contentReferences.renameId(content, kind, fromId, toId);
    if (!result.ok) {
      setStatus(result.error, true);
      return result;
    }
    // Keep the editor pointed at the renamed level, if that is what changed.
    reloadFromCanonical(
      kind === "level" && currentServerLevelId === fromId
        ? toId
        : currentServerLevelId,
    );
    if (kind === "quest" && activeQuestId === fromId) activeQuestId = toId;
    if (kind === "dialogue" && activeDialogueId === fromId)
      activeDialogueId = toId;
    markDirty(
      `Renamed ${kind} "${fromId}" to "${toId}" (${result.updated} reference${result.updated === 1 ? "" : "s"} updated)`,
    );
    return result;
  }

  /** Blocks deletion when something still points at `id`; returns true when safe. */
  function guardDelete(kind, id) {
    const check = contentReferences.canDelete(canonicalContent(), kind, id);
    if (check.safe) return true;
    const lines = check.references
      .slice(0, 6)
      .map((entry) => `• ${entry.where}`)
      .join("\n");
    const more =
      check.references.length > 6
        ? `\n…and ${check.references.length - 6} more`
        : "";
    setStatus(
      `Cannot delete ${kind} "${id}" — ${check.references.length} reference${check.references.length === 1 ? "" : "s"} still point at it.`,
      true,
    );
    window.alert(
      `"${id}" is still used by ${check.references.length} place${check.references.length === 1 ? "" : "s"}:\n\n${lines}${more}\n\nRemove those references first.`,
    );
    return false;
  }

  /** Renders a "Used by N places" list into `host`. */
  function renderReferencesPanel(host, kind, id) {
    if (!host) return;
    host.replaceChildren();
    if (!id) return;
    const found = referencesFor(kind, id);
    const heading = document.createElement("h4");
    heading.textContent = found.length
      ? `Used by ${found.length} place${found.length === 1 ? "" : "s"}`
      : "Not referenced anywhere";
    host.appendChild(heading);
    if (!found.length) {
      const hint = document.createElement("p");
      hint.className = "reference-empty";
      hint.textContent = "Safe to rename or delete.";
      host.appendChild(hint);
      return;
    }
    const list = document.createElement("ul");
    list.className = "reference-list";
    found.forEach(function appendRef(entry) {
      const li = document.createElement("li");
      li.textContent = entry.where;
      list.appendChild(li);
    });
    host.appendChild(list);
  }

  function buildFullContentSnapshot() {
    let liveProject = null;
    try {
      liveProject = serializeProject();
    } catch (error) {
      liveProject = null;
    }
    const storedLevels = Array.isArray(staticGameContent?.levels)
      ? staticGameContent.levels
      : [];
    const levels = storedLevels.map(function keep(level) {
      return level;
    });
    if (liveProject && liveProject.level && liveProject.level.id) {
      const liveId = liveProject.level.id;
      const index = levels.findIndex(function match(level) {
        return level.id === liveId;
      });
      if (index >= 0) levels[index] = liveProject.level;
      else levels.push(liveProject.level);
    }
    const liveDialogues =
      liveProject && Array.isArray(liveProject.dialogues)
        ? liveProject.dialogues
        : null;
    return {
      levels: levels,
      dialogues: liveDialogues || staticGameContent?.dialogues || [],
      quests: Array.isArray(staticGameContent?.quests)
        ? staticGameContent.quests
        : [],
      cardSystem: staticGameContent?.cardSystem || {},
      cards: Array.isArray(staticGameContent?.cards)
        ? staticGameContent.cards
        : [],
      decks: Array.isArray(staticGameContent?.decks)
        ? staticGameContent.decks
        : [],
      sceneTransitions: Array.isArray(sceneTransitions)
        ? sceneTransitions
        : staticGameContent?.sceneTransitions || [],
      activeLevelId: staticGameContent?.activeLevelId || null,
    };
  }

  function scanProblems() {
    const snapshot = buildFullContentSnapshot();
    return contentValidator.validateContent(snapshot, {
      knownItemIds: itemRegistry.entries().map(function toId(entry) {
        return entry[0];
      }),
      validateDialogue: function validateDialogue(dialogue) {
        try {
          return runtime.createDialogueGraph(dialogue).validate();
        } catch (error) {
          return { valid: true, errors: [] };
        }
      },
      validateCardContent: function validateCardContent(content) {
        return cardValidator.validateCardContent(content);
      },
    });
  }

  function updateProblemsBadge() {
    const badge = byId("problemsTabCount");
    if (!badge) return;
    let errorCount = 0;
    try {
      errorCount = scanProblems().counts.error || 0;
    } catch (error) {
      errorCount = 0;
    }
    badge.textContent = String(errorCount);
    badge.hidden = errorCount === 0;
    badge.classList.toggle("has-errors", errorCount > 0);
  }

  function renderProblems() {
    const listHost = byId("problemsList");
    const summaryHost = byId("problemsSummary");
    if (!listHost || !summaryHost) return;
    let report = { problems: [], counts: { error: 0, warning: 0 } };
    try {
      report = scanProblems();
    } catch (error) {
      summaryHost.textContent = "Validation failed to run.";
      listHost.innerHTML = "";
      return;
    }
    const problems = report.problems.slice().sort(function bySeverity(a, b) {
      if (a.severity === b.severity) return 0;
      return a.severity === contentValidator.ERROR ? -1 : 1;
    });
    const { error = 0, warning = 0 } = report.counts;
    summaryHost.textContent = problems.length
      ? `${error} error${error === 1 ? "" : "s"}, ${warning} warning${warning === 1 ? "" : "s"}.`
      : "No problems found.";
    summaryHost.className = `problems-summary ${problems.length ? (error ? "has-errors" : "has-warnings") : "is-clean"}`;

    listHost.innerHTML = "";
    problems.forEach(function renderProblem(problem) {
      const row = document.createElement("button");
      row.type = "button";
      row.className = `problem-row problem-${problem.severity}`;
      row.innerHTML =
        `<span class="problem-badge">${problem.severity === contentValidator.ERROR ? "ERROR" : "WARN"}</span>` +
        `<span class="problem-category">${problem.category}</span>` +
        `<span class="problem-message"></span>`;
      row.querySelector(".problem-message").textContent = problem.message;
      if (problem.target && problem.target.tab) {
        row.addEventListener("click", function jumpToTarget() {
          jumpToProblem(problem.target);
        });
      } else {
        row.disabled = true;
      }
      listHost.appendChild(row);
    });
  }

  function jumpToProblem(target) {
    activateTab(target.tab);
    if (!target.id) return;
    // Select the offending object where the tab supports it.
    if (target.tab === "quest") {
      activeQuestId = target.id;
      renderQuestEditor();
    } else if (target.tab === "dialogue" && dialogues.has(target.id)) {
      activeDialogueId = target.id;
      renderDialogueEditor();
    } else if (target.tab === "card") {
      if (cardDefinitions().some((card) => card.id === target.id))
        activeCardId = target.id;
      if (deckDefinitions().some((deck) => deck.id === target.id))
        activeDeckId = target.id;
      renderCardEditor();
    } else if (target.tab === "npc") {
      const element = world.listElements("npc").find(function match(el) {
        return el.npc?.id === target.id;
      });
      if (element) {
        setSelection([{ kind: "npc", id: element.id }], true);
        renderNpcList();
        drawLevel();
      }
    }
  }

  function markDirty(message) {
    dirty = true;
    setStatus(message);
    syncStats();
    renderLevelItems();
    clearTimeout(markDirty.timer);
    markDirty.timer = setTimeout(async function autosave() {
      localStorage.setItem(
        "excalibur_editor_autosave",
        JSON.stringify(serializeProject()),
      );
      // Persist to the canonical JSON whenever the server can write, even for a
      // brand-new level that has not been given a server id yet — saveProjectFile
      // will append it to staticGameContent.levels.
      if (serverAvailable) await saveProjectFile({ automatic: true });
    }, 700);
  }

  function syncAllUi() {
    resizeCanvas();
    renderNpcList();
    renderObjectList();
    renderQuestEditor();
    renderLevelList();
    renderLevelItems();
    renderDialogueEditor();
    renderCardEditor();
    renderSceneTransitionEditor();
    renderCutsceneEditor();
    syncDialogueSelect();
    syncStats();
    setTool(activeTool || "grass");
  }

  function syncStats() {
    byId("levelSizeStat").textContent = `${world.cols} × ${world.rows}`;
    byId("npcCountStat").textContent = world.listElements("npc").length;
    byId("dialogueCountStat").textContent = dialogues.size;
    updateProblemsBadge();
    if (activeInspectorTab === "problems") renderProblems();
  }

  function setStatus(message, error) {
    const status = byId("editorStatus");
    status.textContent = message;
    status.style.color = error ? "#ef9d96" : "";
  }

  function safeFilename(value) {
    return (
      String(value || "level")
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "") || "level"
    );
  }
  function capitalize(value) {
    return String(value).charAt(0).toUpperCase() + String(value).slice(1);
  }
  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
  }
})();
