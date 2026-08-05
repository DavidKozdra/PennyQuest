(function initKozEngineGlobalBridge(root) {
  /**
   * Browser/global bridge for loading Koz Engine modules.
   * Provides CommonJS-like require semantics in the browser and publishes
   * selected APIs to the global namespace.
   * @param {Object} root - The global object (window or globalThis)
   */
  if (!root) return;

  // Production builds embed the modules selected by index.html into this
  // bridge. That makes boot independent of a collection of synchronous XHRs:
  // if an individual Cache Storage entry is missing or evicted, the installed
  // PWA can still start with no network. Source/dev builds keep the XHR loader
  // so engine modules remain individually editable.
  const embeddedModules = root.KOZ_EMBEDDED_MODULES && typeof root.KOZ_EMBEDDED_MODULES === "object"
    ? root.KOZ_EMBEDDED_MODULES
    : null;
  if (!embeddedModules && typeof XMLHttpRequest !== "function") return;

  const engineNamespace = root.KozEngine = root.KozEngine || {};
  const moduleCache = new Map();
  const bridgeVersionQuery = (() => {
    try {
      const src = root.document?.currentScript?.src;
      return src ? new URL(src, root.location?.href).search : "";
    } catch (_error) {
      return "";
    }
  })();

  function ensurePath(target, path) {
    let cursor = target;
    for (let i = 0; i < path.length - 1; i++) {
      const key = path[i];
      cursor[key] = cursor[key] || {};
      cursor = cursor[key];
    }
    return { parent: cursor, key: path[path.length - 1] };
  }

  function registerNamespace(path, api) {
    const engineTarget = ensurePath(engineNamespace, path);
    engineTarget.parent[engineTarget.key] = api;
  }

  function publishGlobal(name, value) {
    if (typeof name !== "string" || !name) return;
    if (root[name] === undefined) {
      root[name] = value;
    }
  }

  function loadCommonJsModule(path) {
    const normalizedPath = normalizePath(withJsExtension(path));
    if (moduleCache.has(normalizedPath)) return moduleCache.get(normalizedPath);

    let moduleSource;
    if (embeddedModules && Object.prototype.hasOwnProperty.call(embeddedModules, normalizedPath)) {
      moduleSource = embeddedModules[normalizedPath];
    } else {
      if (typeof XMLHttpRequest !== "function") {
        throw new Error(`Engine module is not embedded: ${normalizedPath}`);
      }
      const request = new XMLHttpRequest();
      request.open("GET", normalizedPath + bridgeVersionQuery, false);
      request.send(null);

      if (!((request.status >= 200 && request.status < 300) || request.status === 0)) {
        throw new Error(`Failed to load engine module: ${normalizedPath} (${request.status})`);
      }
      moduleSource = request.responseText;
    }

    const module = { exports: {} };
    const exports = module.exports;
    const evaluate = new Function(
      "module",
      "exports",
      "require",
      `${moduleSource}\n//# sourceURL=${normalizedPath}`
    );

    evaluate(module, exports, function bridgeRequire(id) {
      if (typeof id !== "string" || !id) {
        throw new Error("CommonJS require id must be a non-empty string");
      }
      if (id.startsWith("./") || id.startsWith("../")) {
        return loadCommonJsModule(resolveRelativePath(normalizedPath, id));
      }
      if (id.startsWith("Koz_Engine_Lib/")) {
        return loadCommonJsModule(id);
      }
      throw new Error(`CommonJS require is not supported in browser bridge: ${id}`);
    });

    moduleCache.set(normalizedPath, module.exports);
    return module.exports;
  }

  function withJsExtension(path) {
    return path.endsWith(".js") ? path : `${path}.js`;
  }

  function normalizePath(path) {
    const parts = [];
    const segments = String(path || "").split("/");
    for (const segment of segments) {
      if (!segment || segment === ".") continue;
      if (segment === "..") {
        parts.pop();
        continue;
      }
      parts.push(segment);
    }
    return parts.join("/");
  }

  function dirname(path) {
    const normalized = normalizePath(path);
    const idx = normalized.lastIndexOf("/");
    return idx === -1 ? "" : normalized.slice(0, idx);
  }

  function resolveRelativePath(fromPath, requestPath) {
    const baseDir = dirname(fromPath);
    return normalizePath(`${baseDir}/${requestPath}`);
  }

  const moduleDefs = [
    {
      path: "Koz_Engine_Lib/Project/projectSchema.js",
      register: ["Project", "projectSchema"],
    },
    {
      path: "Koz_Engine_Lib/Project/projectAdapters.js",
      register: ["Project", "projectAdapters"],
    },
    {
      path: "Koz_Engine_Lib/Project/contentValidator.js",
      register: ["Project", "contentValidator"],
    },
    {
      path: "Koz_Engine_Lib/Project/contentReferences.js",
      register: ["Project", "contentReferences"],
    },
    {
      path: "Koz_Engine_Lib/AI/astar.js",
      register: ["AI", "astar"],
      globals: {
        aStar: (api) => api.aStar,
        MinHeap: (api) => api.MinHeap,
      },
    },
    {
      path: "Koz_Engine_Lib/Assets/atlasHelper.js",
      register: ["Assets", "atlasHelper"],
      globals: {
        AtlasManager: (api) => api.AtlasManager,
      },
    },
    {
      path: "Koz_Engine_Lib/World/seededRng.js",
      register: ["World", "seededRng"],
      globals: {
        KozSeededRNG: (api) => api.SeededRNG,
        KozRandom: (api) => function KozRandom(streamName) {
          return api.namedRandom(api.SeededRNG, streamName || "default");
        },
      },
    },
    {
      path: "Koz_Engine_Lib/World/worldSpace.js",
      register: ["World", "worldSpace"],
    },
    {
      path: "Koz_Engine_Lib/World/worldEditor.js",
      register: ["World", "worldEditor"],
    },
    {
      path: "Koz_Engine_Lib/World/worldGenerators.js",
      register: ["World", "worldGenerators"],
    },
    {
      path: "Koz_Engine_Lib/World/npcAuthoring.js",
      register: ["World", "npcAuthoring"],
    },
    {
      path: "Koz_Engine_Lib/Narrative/dialogueGraph.js",
      register: ["Narrative", "dialogueGraph"],
    },
    {
      path: "Koz_Engine_Lib/Narrative/questModel.js",
      register: ["Narrative", "questModel"],
    },
    {
      path: "Koz_Engine_Lib/Narrative/cutsceneSequence.js",
      register: ["Narrative", "cutsceneSequence"],
      globals: { CutsceneRunner: (api) => api.CutsceneRunner },
    },
    {
      path: "Koz_Engine_Lib/World/dungeonMaze.js",
      register: ["World", "dungeonMaze"],
    },
    {
      path: "Koz_Engine_Lib/Time/countdownTimer.js",
      register: ["Time", "countdownTimer"],
    },
    {
      path: "Koz_Engine_Lib/Core/gameStateManager.js",
      register: ["Core", "gameStateManager"],
      globals: {
        GameStateManager: (api) => api.GameStateManager,
      },
    },
    {
      path: "Koz_Engine_Lib/Core/spatialGrid.js",
      register: ["Core", "spatialGrid"],
      globals: {
        SpatialGrid: (api) => api.SpatialGrid,
      },
    },
    {
      path: "Koz_Engine_Lib/Core/GameObject.js",
      register: ["Core", "gameObject"],
      globals: {
        GameObject: (api) => api.GameObject,
      },
    },
    {
      path: "Koz_Engine_Lib/Core/uiScreenController.js",
      register: ["Core", "uiScreenController"],
    },
    {
      path: "Koz_Engine_Lib/SaveLoad/schemaRegistry.js",
      register: ["SaveLoad", "schemaRegistry"],
    },
    {
      path: "Koz_Engine_Lib/SaveLoad/storageDrivers.js",
      register: ["SaveLoad", "storageDrivers"],
    },
    {
      path: "Koz_Engine_Lib/SaveLoad/saveApi.js",
      register: ["SaveLoad", "saveApi"],
    },
    {
      path: "Koz_Engine_Lib/Time/dayNightCore.js",
      register: ["Time", "dayNightCore"],
    },
    {
      path: "Koz_Engine_Lib/Time/dayNightCycle.js",
      register: ["Time", "dayNightCycle"],
      globals: {
        DayNightCycle: (api) => api.DayNightCycle,
      },
    },
    {
      path: "Koz_Engine_Lib/Events/eventEngine.js",
      register: ["Events", "eventEngine"],
    },
    {
      path: "Koz_Engine_Lib/Events/ruleEngine.js",
      register: ["Events", "ruleEngine"],
    },
    {
      path: "Koz_Engine_Lib/Events/ruleSchema.js",
      register: ["Events", "ruleSchema"],
    },
    {
      path: "Koz_Engine_Lib/Events/eventSystem.js",
      register: ["Events", "eventSystem"],
      globals: {
        EventSystem: (api) => api.EventSystem,
      },
    },
    {
      path: "Koz_Engine_Lib/Events/tipTracker.js",
      register: ["Events", "tipTracker"],
    },
    {
      path: "Koz_Engine_Lib/UI/mobileInput.js",
      register: ["UI", "mobileInput"],
    },
    {
      path: "Koz_Engine_Lib/Economy/stagedAcquisition.js",
      register: ["Economy", "stagedAcquisition"],
    },
    {
      path: "Koz_Engine_Lib/Card/cardSchema.js",
      register: ["Card", "cardSchema"],
    },
    {
      path: "Koz_Engine_Lib/Card/cardModel.js",
      register: ["Card", "cardModel"],
    },
    {
      path: "Koz_Engine_Lib/Card/deckModel.js",
      register: ["Card", "deckModel"],
    },
    {
      path: "Koz_Engine_Lib/Card/collectionModel.js",
      register: ["Card", "collectionModel"],
    },
    {
      path: "Koz_Engine_Lib/Card/cardValidator.js",
      register: ["Card", "cardValidator"],
    },
    {
      path: "Koz_Engine_Lib/Items/itemFactory.js",
      register: ["Items", "itemFactory"],
    },
    {
      path: "Koz_Engine_Lib/Minigames/manager.js",
      register: ["Minigames", "manager"],
    },
    {
      path: "Koz_Engine_Lib/Minigames/minigamesRuntime.js",
      register: ["Minigames", "runtime"],
      globals: {
        MinigameManager: (api) => api.MinigameManager,
        MinigameBase: (api) => api.MinigameBase,
        HagglingMinigame: (api) => api.HagglingMinigame,
        LockPickingMinigame: (api) => api.LockPickingMinigame,
        DicePokerMinigame: (api) => api.DicePokerMinigame,
        MemoryMatchMinigame: (api) => api.MemoryMatchMinigame,
        WheelOfFortuneMinigame: (api) => api.WheelOfFortuneMinigame,
        BluffMeterMinigame: (api) => api.BluffMeterMinigame,
        NavigationDodgeMinigame: (api) => api.NavigationDodgeMinigame,
        ShipRaceMinigame: (api) => api.ShipRaceMinigame,
        FishingMinigame: (api) => api.FishingMinigame,
        MiningMinigame: (api) => api.MiningMinigame,
        HarvestMinigame: (api) => api.HarvestMinigame,
        WoodcuttingMinigame: (api) => api.WoodcuttingMinigame,
        SandDigMinigame: (api) => api.SandDigMinigame,
      },
      afterLoad: function afterMinigames(api) {
        if (root.minigameManager === undefined) {
          root.minigameManager = null;
        }
      },
    },
    {
      path: "Koz_Engine_Lib/VisualFX/particleSystemCore.js",
      register: ["VisualFX", "particleSystemCore"],
    },
    {
      path: "Koz_Engine_Lib/VisualFX/particleSystem.js",
      register: ["VisualFX", "particleSystem"],
      globals: {
        ParticleSystem: (api) => api.ParticleSystem,
      },
      afterLoad: function afterParticleSystem(api) {
        if (root.particleSystem === undefined) {
          root.particleSystem = api.createParticleSystem();
        }
        registerNamespace(["VisualFX", "particleSystem"], {
          ParticleSystem: api.ParticleSystem,
          particleSystem: root.particleSystem,
        });
      },
    },
    {
      path: "Koz_Engine_Lib/UI/modalPrimitives.js",
      register: ["UI", "modalPrimitives"],
    },
    {
      path: "Koz_Engine_Lib/UI/typewriterDialogue.js",
      register: ["UI", "typewriterDialogue"],
      globals: {
        TypewriterDialogueManager: (api) => api.TypewriterDialogueManager,
      },
    },
    {
      path: "Koz_Engine_Lib/UI/worldSpeechBubbles.js",
      register: ["UI", "worldSpeechBubbles"],
      globals: {
        WorldSpeechBubbleManager: (api) => api.WorldSpeechBubbleManager,
      },
    },
    {
      path: "Koz_Engine_Lib/Events/notificationCenter.js",
      register: ["Events", "notificationCenter"],
    },
    {
      path: "Koz_Engine_Lib/Events/notificationManager.js",
      register: ["Events", "notificationManager"],
      globals: {
        NotificationManager: (api) => api.NotificationManager,
      },
    },
    {
      path: "Koz_Engine_Lib/UI/uiManager.js",
      register: ["UI", "uiManager"],
      globals: {
        UIManager: (api) => api.UIManager,
      },
    },
    {
      path: "Koz_Engine_Lib/Audio/musicSystem.js",
      register: ["Audio", "musicSystem"],
      globals: {
        MusicSystem: (api) => api.MusicSystem,
      },
    },
    {
      path: "Koz_Engine_Lib/Audio/soundRegistry.js",
      register: ["Audio", "soundRegistry"],
    },
    {
      path: "Koz_Engine_Lib/Audio/mixerSystem.js",
      register: ["Audio", "mixerSystem"],
    },
  ];

  const requestedModules = Array.isArray(root.KOZ_MODULES) ? new Set(root.KOZ_MODULES) : null;
  for (const def of moduleDefs) {
    const moduleName = def.register.join(".");
    if (requestedModules && !requestedModules.has(moduleName) && !requestedModules.has(def.path)) continue;
    const api = loadCommonJsModule(def.path);
    registerNamespace(def.register, api);

    if (def.globals) {
      for (const [name, factory] of Object.entries(def.globals)) {
        publishGlobal(name, factory(api));
      }
    }

    if (typeof def.afterLoad === "function") {
      def.afterLoad(api);
    }
  }

  // Module exports now live in KozEngine/moduleCache; release the much larger
  // source strings after startup.
  if (embeddedModules) {
    try { delete root.KOZ_EMBEDDED_MODULES; } catch (_error) {}
  }
})(typeof window !== "undefined" ? window : globalThis);

(function initKozRuntimeBootstrap(root) {
  if (!root) return;
  const Koz = (root.Koz = root.Koz || {});

  if (root.gameStateManager === undefined && typeof Object.defineProperty === "function") {
    Object.defineProperty(root, "gameStateManager", {
      configurable: true,
      enumerable: false,
      get() {
        return root.KozStateManager;
      },
      set(value) {
        root.KozStateManager = value;
      },
    });
  }

  Koz.init = function initKoz(options) {
    const opts = options || {};
    const engine = root.KozEngine || {};

    function resolveFromEngine(path) {
      const parts = String(path || "").split(".").filter(Boolean);
      let current = engine;
      for (const part of parts) {
        if (!current || !(part in current)) return undefined;
        current = current[part];
      }
      return current;
    }

    function requireFunction(path, label) {
      const fn = resolveFromEngine(path);
      if (typeof fn !== "function") {
        throw new Error(`Missing engine function: ${label || path}`);
      }
      return fn;
    }

    function requireConstructor(path, label) {
      return requireFunction(path, label);
    }

    const hasCore = !!root.KozEngine?.Core?.gameStateManager?.GameStateManager;
    if (!hasCore) {
      throw new Error("KozEngine is not fully loaded. Ensure koz-engine.global.js is loaded before init.");
    }

    const runtime = {
      engine: engine,
      resolve: resolveFromEngine,
      call(path, ...args) {
        return requireFunction(path, path)(...args);
      },
      construct(path, ...args) {
        const Ctor = requireConstructor(path, path);
        return new Ctor(...args);
      },
      createGameStateManager() {
        const Ctor = requireConstructor("Core.gameStateManager.GameStateManager", "GameStateManager");
        return new Ctor();
      },
      createConfiguredGameStateManager(config) {
        const cfg = config || {};
        const manager = this.createGameStateManager();
        const states = Array.isArray(cfg.states) ? cfg.states : [];
        for (const entry of states) {
          if (typeof entry === "string") {
            manager.addState(entry, {});
            continue;
          }
          if (entry && typeof entry.name === "string") {
            manager.addState(entry.name, {
              onEnter: typeof entry.onEnter === "function" ? entry.onEnter : undefined,
              onExit: typeof entry.onExit === "function" ? entry.onExit : undefined,
            });
          }
        }

        if (cfg.transitions && typeof cfg.transitions === "object") {
          manager.setTransitionRules(cfg.transitions);
        }
        if (typeof cfg.initialState === "string" && cfg.initialState) {
          manager.setState(cfg.initialState);
        }
        return manager;
      },
      createGameObject(type, x, y, options) {
        const Ctor = requireConstructor("Core.gameObject.GameObject", "GameObject");
        return new Ctor(type, x, y, options);
      },
      collides(obj1, obj2) {
        return requireFunction("Core.gameObject.collides", "collides")(obj1, obj2);
      },
      tagCollides(obj1, obj2, tagA, tagB) {
        return requireFunction("Core.gameObject.tagCollides", "tagCollides")(obj1, obj2, tagA, tagB);
      },
      findCollisions(objects, options) {
        return requireFunction("Core.gameObject.findCollisions", "findCollisions")(objects, options);
      },
      createWorldSpace(options) {
        return requireFunction("World.worldSpace.createWorldSpace", "createWorldSpace")(options);
      },
      createWorldEditor(options) {
        return requireFunction("World.worldEditor.createWorldEditor", "createWorldEditor")(options);
      },
      createNpcDefinition(options) {
        return requireFunction("World.npcAuthoring.createNpcDefinition", "createNpcDefinition")(options);
      },
      createDialogueGraph(options) {
        return requireFunction("Narrative.dialogueGraph.createDialogueGraph", "createDialogueGraph")(options);
      },
    };

    if (opts.setGlobalRuntime !== false) {
      root.KozRuntime = runtime;
      root.KozReady = true;
      root.KozInitError = null;
    }

    return runtime;
  };

  Koz.autoInit = function autoInit() {
    const autoInitEnabled = root.KOZ_AUTO_INIT !== false;
    if (!autoInitEnabled) return null;
    if (root.KozRuntime) {
      root.KozReady = true;
      root.KozInitError = null;
      return root.KozRuntime;
    }
    try {
      return Koz.init({ setGlobalRuntime: true });
    } catch (error) {
      root.KozReady = false;
      root.KozInitError = error;
      throw error;
    }
  };

  Koz.autoInit();
})(typeof window !== "undefined" ? window : globalThis);
