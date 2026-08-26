"use strict";
(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
    get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
  }) : x)(function(x) {
    if (typeof require !== "undefined") return require.apply(this, arguments);
    throw Error('Dynamic require of "' + x + '" is not supported');
  });
  var __commonJS = (cb, mod) => function __require2() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };

  // node_modules/koz-engine-lib/package.json
  var require_package = __commonJS({
    "node_modules/koz-engine-lib/package.json"(exports, module) {
      module.exports = {
        name: "koz-engine-lib",
        version: "0.1.0",
        description: "Reusable, game-agnostic runtime systems and utilities for JavaScript games.",
        main: "index.js",
        type: "commonjs",
        exports: {
          ".": "./index.js",
          "./package.json": "./package.json",
          "./AI/*.js": "./AI/*.js",
          "./AI/*": "./AI/*.js",
          "./Achievements/*.js": "./Achievements/*.js",
          "./Achievements/*": "./Achievements/*.js",
          "./Assets/*.js": "./Assets/*.js",
          "./Assets/*": "./Assets/*.js",
          "./Audio/*.js": "./Audio/*.js",
          "./Audio/*": "./Audio/*.js",
          "./Color/*.js": "./Color/*.js",
          "./Color/*": "./Color/*.js",
          "./Combat/*.js": "./Combat/*.js",
          "./Combat/*": "./Combat/*.js",
          "./Core/koz-engine.global": null,
          "./Core/koz-engine.global.js": null,
          "./Core/*.js": "./Core/*.js",
          "./Core/*": "./Core/*.js",
          "./Economy/*.js": "./Economy/*.js",
          "./Economy/*": "./Economy/*.js",
          "./Events/*.js": "./Events/*.js",
          "./Events/*": "./Events/*.js",
          "./Items/*.js": "./Items/*.js",
          "./Items/*": "./Items/*.js",
          "./Minigames/*.js": "./Minigames/*.js",
          "./Minigames/*": "./Minigames/*.js",
          "./Multiplayer/*.js": "./Multiplayer/*.js",
          "./Multiplayer/*": "./Multiplayer/*.js",
          "./Multiplayer/Platforms/Cloudflare/*.js": "./Multiplayer/Platforms/Cloudflare/*.js",
          "./Multiplayer/Platforms/Cloudflare/*": "./Multiplayer/Platforms/Cloudflare/*.js",
          "./PWA/*.js": "./PWA/*.js",
          "./PWA/*": "./PWA/*.js",
          "./Project/*.js": "./Project/*.js",
          "./Project/*": "./Project/*.js",
          "./Rendering3D/*.js": "./Rendering3D/*.js",
          "./Rendering3D/*": "./Rendering3D/*.js",
          "./Runtime/*.js": "./Runtime/*.js",
          "./Runtime/*": "./Runtime/*.js",
          "./SaveLoad/*.js": "./SaveLoad/*.js",
          "./SaveLoad/*": "./SaveLoad/*.js",
          "./Time/*.js": "./Time/*.js",
          "./Time/*": "./Time/*.js",
          "./UI/*.js": "./UI/*.js",
          "./UI/*": "./UI/*.js",
          "./UI/components/*.js": "./UI/components/*.js",
          "./UI/components/*": "./UI/components/*.js",
          "./VisualFX/flightPath": null,
          "./VisualFX/flightPath.js": null,
          "./VisualFX/*.js": "./VisualFX/*.js",
          "./VisualFX/*": "./VisualFX/*.js",
          "./World/*.js": "./World/*.js",
          "./World/*": "./World/*.js"
        },
        files: [
          "index.js",
          "AI",
          "Achievements",
          "Assets",
          "Audio",
          "Color",
          "Combat",
          "Core",
          "Economy",
          "Events",
          "Items",
          "Minigames",
          "Multiplayer",
          "PWA",
          "Project",
          "Rendering3D",
          "Runtime",
          "SaveLoad",
          "Time",
          "UI",
          "VisualFX",
          "World",
          "docs",
          "integration.md"
        ],
        scripts: {
          test: "node --test",
          prepublishOnly: "npm test"
        },
        engines: {
          node: ">=18"
        },
        keywords: [
          "game-engine",
          "game-development",
          "javascript",
          "multiplayer",
          "procedural-generation"
        ],
        license: "UNLICENSED",
        publishConfig: {
          access: "public"
        }
      };
    }
  });

  // node_modules/koz-engine-lib/Core/gameStateManager.js
  var require_gameStateManager = __commonJS({
    "node_modules/koz-engine-lib/Core/gameStateManager.js"(exports, module) {
      (function initGameStateManagerLib(root, factory) {
        const api = factory();
        if (typeof module !== "undefined" && module.exports) {
          module.exports = api;
        }
      })(typeof globalThis !== "undefined" ? globalThis : exports, function createGameStateManagerApi() {
        class GameStateManager {
          constructor() {
            this.states = {};
            this.currentState = null;
            this.changeListeners = [];
            this.prev = null;
            this.allowedTransitions = null;
          }
          /**
           * Sets allowed state transitions using a map.
           * @param {Object} map - Object mapping state names to arrays of allowed next states
           *                       e.g., { "menu": ["playing", "paused"], "*": ["menu"] }
           */
          setTransitionRules(map) {
            this.allowedTransitions = {};
            for (const [from, toList] of Object.entries(map)) {
              this.allowedTransitions[from] = new Set(toList);
            }
          }
          /**
           * Registers a new game state with optional enter/exit callbacks.
           * @param {string} name - Unique state identifier
           * @param {Object} config - State configuration
           * @param {Function} [config.onEnter] - Called when entering the state
           * @param {Function} [config.onExit] - Called when exiting the state
           */
          addState(name, { onEnter = () => {
          }, onExit = () => {
          } } = {}) {
            this.states[name] = { onEnter, onExit };
          }
          /**
           * Transitions to a new state if allowed by transition rules.
           * Calls onExit of old state and onEnter of new state.
           * @param {string} newState - The state to transition to
           */
          setState(newState) {
            if (!this.states[newState]) {
              console.warn(`State "${newState}" not defined`);
              return;
            }
            const oldState = this.currentState;
            if (oldState === newState) return;
            if (this.allowedTransitions) {
              const wildcard = this.allowedTransitions["*"];
              const fromSet = oldState ? this.allowedTransitions[oldState] : null;
              const allowed = wildcard && wildcard.has(newState) || fromSet && fromSet.has(newState);
              if (!allowed) {
                console.warn(`Blocked transition: "${oldState}" → "${newState}" (not allowed)`);
                return;
              }
            }
            this.prev = oldState;
            if (oldState && this.states[oldState].onExit) {
              try {
                this.states[oldState].onExit();
              } catch (err) {
                console.error(`[GameState] onExit failed for "${oldState}":`, err);
              }
            }
            this.currentState = newState;
            if (this.states[newState].onEnter) {
              try {
                this.states[newState].onEnter();
              } catch (err) {
                console.error(`[GameState] onEnter failed for "${newState}":`, err);
              }
            }
            const listeners = [...this.changeListeners];
            listeners.forEach((cb) => {
              try {
                cb(oldState, newState);
              } catch (err) {
                console.error(`[GameState] onChange listener failed for "${oldState}" -> "${newState}":`, err);
              }
            });
            if (typeof window !== "undefined" && typeof window.dispatchEvent === "function" && typeof window.CustomEvent === "function") {
              window.dispatchEvent(
                new window.CustomEvent("koz:state-change", {
                  detail: { from: oldState, to: newState, state: newState }
                })
              );
            }
          }
          /**
           * Gets the current state name.
           * @returns {string|null} Current state name
           */
          getState() {
            return this.currentState;
          }
          /**
           * Checks if the current state matches the given state.
           * @param {string} state - State name to check
           * @returns {boolean} True if current state matches
           */
          is(state) {
            return this.currentState === state;
          }
          /**
           * Registers a callback for state change events.
           * @param {Function} callback - Function called with (oldState, newState)
           */
          onChange(callback) {
            if (typeof callback === "function") {
              this.changeListeners.push(callback);
            }
          }
          /**
           * Removes all registered state change listeners.
           */
          clearChangeListeners() {
            this.changeListeners = [];
          }
        }
        return { GameStateManager };
      });
    }
  });

  // node_modules/koz-engine-lib/Core/uiScreenController.js
  var require_uiScreenController = __commonJS({
    "node_modules/koz-engine-lib/Core/uiScreenController.js"(exports, module) {
      (function initUIScreenControllerLib(root, factory) {
        const api = factory();
        if (typeof module !== "undefined" && module.exports) {
          module.exports = api;
        }
      })(typeof globalThis !== "undefined" ? globalThis : exports, function createUIScreenControllerApi() {
        class UIScreenController {
          /**
           * Creates a new UIScreenController.
           * @param {Object} [logger=console] - Logger for error reporting
           */
          constructor(logger = console) {
            this.screens = {};
            this.activeScreens = /* @__PURE__ */ new Set();
            this.currentState = null;
            this._fadeTimers = {};
            this._logger = logger;
          }
          /**
           * Registers a screen with lifecycle callbacks.
           * @param {string} name - Unique screen identifier
           * @param {Object} spec - Screen specification
           * @param {Function} [spec.create] - Returns container element
           * @param {Function} [spec.show] - Called when screen becomes visible
           * @param {Function} [spec.hide] - Called when screen is hidden
           * @param {Function} [spec.update] - Called each frame for active screens
           * @param {Array} [spec.validStates=[]] - Game states where screen is visible
           */
          registerScreen(name, spec) {
            const s = spec || {};
            this.screens[name] = {
              initialized: false,
              container: null,
              create: s.create,
              show: s.show || function() {
              },
              hide: s.hide || function() {
              },
              update: s.update || function() {
              },
              validStates: Array.isArray(s.validStates) ? s.validStates : []
            };
          }
          /**
           * Cancels any pending fade timer for a screen.
           * @param {string} name - Screen name
           * @private
           */
          _cancelFade(name) {
            if (this._fadeTimers[name]) {
              clearTimeout(this._fadeTimers[name]);
              delete this._fadeTimers[name];
            }
          }
          /**
           * Schedules a screen to fade hide after a delay.
           * @param {string} name - Screen name
           * @param {number} delay - Delay in milliseconds
           */
          scheduleFadeHide(name, delay) {
            this._cancelFade(name);
            const ms = Number(delay) || 200;
            const screen = this.screens[name];
            if (!screen || !screen.container) return;
            this._fadeTimers[name] = setTimeout(() => {
              screen.container.hide();
              delete this._fadeTimers[name];
            }, ms);
          }
          /**
           * Safely executes a callback with error handling.
           * @param {string} phase - Phase name (show, hide, update)
           * @param {string} name - Screen name
           * @param {Function} fn - Function to execute
           * @returns {*} Result of function, or null on error
           * @private
           */
          _safeCall(phase, name, fn) {
            try {
              return fn();
            } catch (err) {
              if (this._logger && typeof this._logger.error === "function") {
                this._logger.error(`[UIScreenController] ${phase}() failed for "${name}":`, err);
              }
              return null;
            }
          }
          /**
           * Ensures a screen is initialized (lazy initialization).
           * @param {string} name - Screen name
           * @returns {Object} Screen object
           * @private
           */
          _ensureInitialized(name) {
            const screen = this.screens[name];
            if (!screen || screen.initialized) return screen;
            screen.container = screen.create();
            screen.initialized = true;
            return screen;
          }
          /**
           * Called when game state changes. Updates screen visibility based on validStates.
           * @param {string} newState - The new game state
           */
          onStateChange(newState) {
            this.currentState = newState;
            for (const name in this.screens) {
              const screen = this.screens[name];
              const shouldBeVisible = screen.validStates.includes(newState);
              if (shouldBeVisible) {
                this._cancelFade(name);
                this._ensureInitialized(name);
                screen.container.show();
                const ok = this._safeCall("show", name, () => screen.show());
                if (ok === null) {
                  screen.container.hide();
                  continue;
                }
                this.activeScreens.add(name);
              } else if (screen.initialized) {
                this._safeCall("hide", name, () => screen.hide());
                if (!this._fadeTimers[name]) screen.container.hide();
                this.activeScreens.delete(name);
              }
            }
          }
          /**
           * Hides a specific screen.
           * @param {string} name - Screen name to hide
           */
          hideScreen(name) {
            const screen = this.screens[name];
            if (!screen || !screen.container) return;
            this._cancelFade(name);
            this._safeCall("hide", name, () => screen.hide());
            screen.container.hide();
            this.activeScreens.delete(name);
          }
          /**
           * Shows a specific screen.
           * @param {string} name - Screen name to show
           */
          showScreen(name) {
            const screen = this.screens[name];
            if (!screen) return;
            this._cancelFade(name);
            this._ensureInitialized(name);
            screen.container.show();
            const ok = this._safeCall("show", name, () => screen.show());
            if (ok === null) {
              screen.container.hide();
              return;
            }
            this.activeScreens.add(name);
          }
          /**
           * Hides all active screens.
           */
          hideAll() {
            for (const name of [...this.activeScreens]) this.hideScreen(name);
            this.activeScreens.clear();
          }
          /**
           * Updates all active screens.
           */
          updateAll() {
            const active = [...this.activeScreens];
            for (const name of active) {
              const screen = this.screens[name];
              if (!screen || !screen.update) continue;
              this._safeCall("update", name, () => screen.update());
            }
          }
        }
        return { UIScreenController };
      });
    }
  });

  // game/engine-compat/seededRng.js
  var require_seededRng = __commonJS({
    "game/engine-compat/seededRng.js"(exports, module) {
      (function initSeededRngLib(root, factory) {
        const api = factory();
        if (typeof module !== "undefined" && module.exports) {
          module.exports = api;
        }
      })(
        typeof globalThis !== "undefined" ? globalThis : exports,
        function createSeededRngApi() {
          const DEFAULT_NONZERO_SEED = 2654435769;
          function fnv1a(str) {
            const text = String(str || "");
            let hash = 2166136261 >>> 0;
            for (let i = 0; i < text.length; i++) {
              hash ^= text.charCodeAt(i);
              hash = Math.imul(hash, 16777619);
            }
            return hash >>> 0;
          }
          function mixSeed(value) {
            let x = value >>> 0;
            x = Math.imul(x ^ x >>> 16, 2246822507) >>> 0;
            x = Math.imul(x ^ x >>> 13, 3266489909) >>> 0;
            return (x ^ x >>> 16) >>> 0;
          }
          class SeededStream {
            /**
             * Creates a new SeededStream.
             * @param {number} seed - Base seed
             * @param {number} [state] - Initial state. When given, it is used verbatim so
             *   a persisted state restores exactly; only a seed-derived state is mixed.
             */
            constructor(seed, state) {
              this._seed = seed >>> 0 || DEFAULT_NONZERO_SEED;
              this._state = state !== void 0 ? Number(state) >>> 0 : mixSeed(this._seed);
              if (this._state === 0) this._state = DEFAULT_NONZERO_SEED;
            }
            random() {
              let state = this._state >>> 0;
              state ^= state << 13;
              state ^= state >>> 17;
              state ^= state << 5;
              this._state = state >>> 0 || DEFAULT_NONZERO_SEED;
              return this._state / 4294967296;
            }
            int(min, max) {
              const lo = Math.floor(Math.min(min, max));
              const hi = Math.floor(Math.max(min, max));
              return lo + Math.floor(this.random() * (hi - lo + 1));
            }
            chance(probability) {
              return this.random() < probability;
            }
            pick(list) {
              if (!Array.isArray(list) || list.length === 0) return void 0;
              return list[Math.floor(this.random() * list.length)];
            }
            shuffle(list) {
              const out = Array.isArray(list) ? list.slice() : [];
              for (let i = out.length - 1; i > 0; i--) {
                const j = Math.floor(this.random() * (i + 1));
                const tmp = out[i];
                out[i] = out[j];
                out[j] = tmp;
              }
              return out;
            }
            getState() {
              return this._state >>> 0;
            }
            setState(state) {
              this._state = Number(state) >>> 0;
              if (this._state === 0) this._state = DEFAULT_NONZERO_SEED;
            }
          }
          const SeededRNG = {
            _baseSeed: 0,
            _streams: /* @__PURE__ */ new Map(),
            _origMathRandom: null,
            _globalStreamName: "global",
            startRun(seed, opts = {}) {
              this._baseSeed = Number(seed) >>> 0;
              this._streams.clear();
              const installGlobal = opts.installGlobalMathRandom !== false;
              if (installGlobal)
                this.installGlobalMathRandom(opts.globalStreamName || "global");
              else this.uninstallGlobalMathRandom();
            },
            stream(name) {
              const key = String(name || "default");
              let stream = this._streams.get(key);
              if (!stream) {
                const mixedSeed = (this._baseSeed ^ fnv1a(key) ^ 2246822507) >>> 0;
                stream = new SeededStream(mixedSeed);
                this._streams.set(key, stream);
              }
              return stream;
            },
            installGlobalMathRandom(streamName = "global") {
              if (!this._origMathRandom) this._origMathRandom = Math.random;
              this._globalStreamName = String(streamName || "global");
              const self = this;
              Math.random = function seededMathRandom() {
                return self.stream(self._globalStreamName).random();
              };
            },
            uninstallGlobalMathRandom() {
              if (this._origMathRandom) {
                Math.random = this._origMathRandom;
              }
            },
            isGlobalMathRandomInstalled() {
              return !!this._origMathRandom && Math.random !== this._origMathRandom;
            },
            getState() {
              const streams = {};
              for (const [name, stream] of this._streams.entries()) {
                streams[name] = stream.getState();
              }
              return {
                baseSeed: this._baseSeed >>> 0,
                streams,
                globalMathRandom: {
                  enabled: this.isGlobalMathRandomInstalled(),
                  streamName: this._globalStreamName || "global"
                }
              };
            },
            setState(state) {
              const payload = state && typeof state === "object" ? state : {};
              this._baseSeed = Number(payload.baseSeed) >>> 0;
              this._streams.clear();
              const rawStreams = payload.streams && typeof payload.streams === "object" ? payload.streams : {};
              for (const [name, streamState] of Object.entries(rawStreams)) {
                const key = String(name || "default");
                const mixedSeed = (this._baseSeed ^ fnv1a(key) ^ 2246822507) >>> 0;
                this._streams.set(key, new SeededStream(mixedSeed, streamState));
              }
              const globalMathRandom = payload.globalMathRandom && typeof payload.globalMathRandom === "object" ? payload.globalMathRandom : {};
              if (globalMathRandom.enabled)
                this.installGlobalMathRandom(globalMathRandom.streamName || "global");
              else this.uninstallGlobalMathRandom();
            }
          };
          function namedRandom(seedRuntime, streamName) {
            if (!seedRuntime || typeof seedRuntime.stream !== "function")
              return Math.random();
            return seedRuntime.stream(streamName || "default").random();
          }
          return {
            DEFAULT_NONZERO_SEED,
            fnv1a,
            SeededStream,
            SeededRNG,
            namedRandom
          };
        }
      );
    }
  });

  // node_modules/koz-engine-lib/SaveLoad/storageDrivers.js
  var require_storageDrivers = __commonJS({
    "node_modules/koz-engine-lib/SaveLoad/storageDrivers.js"(exports, module) {
      (function initStorageDriversLib(root, factory) {
        const api = factory();
        if (typeof module !== "undefined" && module.exports) {
          module.exports = api;
        }
      })(typeof globalThis !== "undefined" ? globalThis : exports, function createStorageDriversApi() {
        function createLocalStorageDriver(storage) {
          const s = storage || (typeof localStorage !== "undefined" ? localStorage : null);
          if (!s) throw new Error("localStorage is unavailable");
          return {
            get(key) {
              return s.getItem(key);
            },
            set(key, value) {
              s.setItem(key, value);
            },
            remove(key) {
              s.removeItem(key);
            },
            has(key) {
              return s.getItem(key) !== null;
            }
          };
        }
        function createMemoryDriver() {
          const map = /* @__PURE__ */ new Map();
          return {
            get(key) {
              return map.has(key) ? map.get(key) : null;
            },
            set(key, value) {
              map.set(key, String(value));
            },
            remove(key) {
              map.delete(key);
            },
            has(key) {
              return map.has(key);
            }
          };
        }
        return {
          createLocalStorageDriver,
          createMemoryDriver
        };
      });
    }
  });

  // node_modules/koz-engine-lib/SaveLoad/saveApi.js
  var require_saveApi = __commonJS({
    "node_modules/koz-engine-lib/SaveLoad/saveApi.js"(exports, module) {
      (function initSaveApiLib(root, factory) {
        const api = factory();
        if (typeof module !== "undefined" && module.exports) {
          module.exports = api;
        }
      })(typeof globalThis !== "undefined" ? globalThis : exports, function createSaveApiFactory() {
        class SaveAPI {
          constructor(options = {}) {
            this.driver = options.driver;
            if (!this.driver) throw new Error("SaveAPI requires a storage driver");
            this.serializer = options.serializer || JSON;
            this.key = String(options.key || "save_slot");
            this.sharePrefix = String(options.sharePrefix || "SAVE_V1:");
          }
          has() {
            return this.driver.has(this.key);
          }
          delete() {
            this.driver.remove(this.key);
          }
          readRaw() {
            return this.driver.get(this.key);
          }
          writeRaw(raw) {
            this.driver.set(this.key, String(raw));
          }
          save(payload) {
            const raw = this.serializer.stringify(payload);
            this.writeRaw(raw);
            return raw;
          }
          load() {
            const raw = this.readRaw();
            if (!raw) return null;
            return this.serializer.parse(raw);
          }
          exportShareToken(raw) {
            const text = String(raw || this.readRaw() || "");
            if (!text) return null;
            const encoded = btoa(unescape(encodeURIComponent(text)));
            return `${this.sharePrefix}${encoded}`;
          }
          importShareToken(input) {
            const text = String(input || "").trim();
            if (!text) throw new Error("empty");
            if (!text.startsWith(this.sharePrefix)) {
              this.writeRaw(text);
              return text;
            }
            const encoded = text.slice(this.sharePrefix.length).trim();
            const raw = decodeURIComponent(escape(atob(encoded)));
            this.writeRaw(raw);
            return raw;
          }
        }
        return { SaveAPI };
      });
    }
  });

  // node_modules/koz-engine-lib/Economy/stagedAcquisition.js
  var require_stagedAcquisition = __commonJS({
    "node_modules/koz-engine-lib/Economy/stagedAcquisition.js"(exports, module) {
      (function initStagedAcquisitionLib(root, factory) {
        const api = factory();
        if (typeof module !== "undefined" && module.exports) {
          module.exports = api;
        }
      })(typeof globalThis !== "undefined" ? globalThis : exports, function createStagedAcquisitionApi() {
        function computeStageCosts(input) {
          const baseValue = Number(input && input.baseValue) || 0;
          const baseFloor = Number(input && input.baseFloor) || 0;
          const stages = Array.isArray(input && input.stages) ? input.stages : [];
          const base = Math.max(baseFloor, Math.floor(baseValue));
          const out = {};
          for (const s of stages) {
            if (!s || !s.key) continue;
            const raw = Math.floor(base * (Number(s.ratio) || 0));
            const min = Number(s.min) || 0;
            const max = Number.isFinite(Number(s.max)) ? Number(s.max) : Infinity;
            out[s.key] = Math.min(max, Math.max(min, raw));
          }
          return out;
        }
        function resolveCurrentStage(input) {
          const stages = Array.isArray(input && input.stages) ? input.stages : [];
          const completedSet = new Set(Array.isArray(input && input.completedKeys) ? input.completedKeys : []);
          const isComplete = !!(input && input.forceComplete);
          if (isComplete || stages.length === 0) {
            return { key: "complete", index: stages.length, completedCount: stages.length, total: stages.length };
          }
          for (let i = 0; i < stages.length; i++) {
            const key = stages[i];
            if (!completedSet.has(key)) {
              return { key, index: i, completedCount: i, total: stages.length };
            }
          }
          return { key: "complete", index: stages.length, completedCount: stages.length, total: stages.length };
        }
        return {
          computeStageCosts,
          resolveCurrentStage
        };
      });
    }
  });

  // game/engine-compat/cardSchema.js
  var require_cardSchema = __commonJS({
    "game/engine-compat/cardSchema.js"(exports, module) {
      (function initCardSchemaLib(root, factory) {
        const api = factory();
        if (typeof module !== "undefined" && module.exports) module.exports = api;
      })(
        typeof globalThis !== "undefined" ? globalThis : exports,
        function createCardSchemaApi() {
          const CURRENT_VERSION = 1;
          const DEFAULT_CARD_SYSTEM = Object.freeze({
            schemaVersion: CURRENT_VERSION,
            types: [],
            rarities: [],
            sets: [],
            resources: [],
            stats: [],
            zones: ["deck", "hand", "discard", "play", "removed"],
            keywords: [],
            effectTypes: [],
            deckRules: {
              minCards: 0,
              maxCards: 0,
              maxCopies: 0,
              sideboardMaxCards: 0,
              allowedTypes: [],
              bannedCardIds: [],
              requiredTags: []
            },
            fields: {}
          });
          function clone(value) {
            return value === void 0 ? void 0 : JSON.parse(JSON.stringify(value));
          }
          function asArray(value) {
            return Array.isArray(value) ? value : [];
          }
          function cleanId(value, fallback) {
            const id = String(value == null ? "" : value).trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
            return id || fallback;
          }
          function normalizeStringList(value) {
            return Array.from(
              new Set(
                asArray(value).map((entry) => String(entry || "").trim()).filter(Boolean)
              )
            );
          }
          function normalizeDeckRules(value) {
            const source = value && typeof value === "object" ? value : {};
            return {
              minCards: Math.max(0, Math.floor(Number(source.minCards)) || 0),
              maxCards: Math.max(0, Math.floor(Number(source.maxCards)) || 0),
              maxCopies: Math.max(0, Math.floor(Number(source.maxCopies)) || 0),
              sideboardMaxCards: Math.max(
                0,
                Math.floor(Number(source.sideboardMaxCards)) || 0
              ),
              allowedTypes: normalizeStringList(source.allowedTypes),
              bannedCardIds: normalizeStringList(source.bannedCardIds).map(
                (id) => cleanId(id, id)
              ),
              requiredTags: normalizeStringList(source.requiredTags)
            };
          }
          function normalizeFieldDefinitions(fields) {
            const source = fields && typeof fields === "object" && !Array.isArray(fields) ? fields : {};
            return Object.fromEntries(
              Object.entries(source).map(function normalizeEntry(entry) {
                const key = String(entry[0] || "").trim();
                const field = entry[1] && typeof entry[1] === "object" ? entry[1] : {};
                return [
                  key,
                  {
                    kind: String(field.kind || "text"),
                    label: String(field.label || key),
                    required: field.required === true,
                    default: clone(field.default),
                    options: normalizeStringList(field.options),
                    min: Number.isFinite(Number(field.min)) ? Number(field.min) : null,
                    max: Number.isFinite(Number(field.max)) ? Number(field.max) : null
                  }
                ];
              }).filter((entry) => entry[0])
            );
          }
          function normalizeCardSystem(value) {
            const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
            const system = {
              schemaVersion: Number.isInteger(source.schemaVersion) ? source.schemaVersion : CURRENT_VERSION,
              types: normalizeStringList(source.types),
              rarities: normalizeStringList(source.rarities),
              sets: normalizeStringList(source.sets),
              resources: normalizeStringList(source.resources),
              stats: normalizeStringList(source.stats),
              zones: normalizeStringList(source.zones).length ? normalizeStringList(source.zones) : clone(DEFAULT_CARD_SYSTEM.zones),
              keywords: normalizeStringList(source.keywords),
              effectTypes: normalizeStringList(source.effectTypes),
              deckRules: normalizeDeckRules(source.deckRules),
              fields: normalizeFieldDefinitions(source.fields)
            };
            return system;
          }
          function createBlankCardSystem(overrides) {
            return normalizeCardSystem(
              Object.assign({}, clone(DEFAULT_CARD_SYSTEM), overrides || {})
            );
          }
          return {
            CURRENT_VERSION,
            DEFAULT_CARD_SYSTEM,
            cleanId,
            normalizeStringList,
            normalizeDeckRules,
            normalizeFieldDefinitions,
            normalizeCardSystem,
            createBlankCardSystem
          };
        }
      );
    }
  });

  // game/engine-compat/collectionModel.js
  var require_collectionModel = __commonJS({
    "game/engine-compat/collectionModel.js"(exports, module) {
      (function initCollectionModelLib(root, factory) {
        const schema = typeof __require === "function" ? require_cardSchema() : root.KozEngine?.Card?.cardSchema;
        const api = factory(schema);
        if (typeof module !== "undefined" && module.exports) module.exports = api;
      })(
        typeof globalThis !== "undefined" ? globalThis : exports,
        function createCollectionModelApi(cardSchema) {
          function asArray(value) {
            return Array.isArray(value) ? value : [];
          }
          function cleanId(value, fallback) {
            return cardSchema && cardSchema.cleanId ? cardSchema.cleanId(value, fallback) : String(value || fallback || "").trim();
          }
          function normalizeCollection(value) {
            const source = value && typeof value === "object" ? value : {};
            const entries = source.cards || source.entries || [];
            const cards = {};
            if (Array.isArray(entries)) {
              entries.forEach(function fromEntry(entry) {
                const id = cleanId(entry && (entry.cardId || entry.id), "");
                const count2 = Math.max(
                  0,
                  Math.floor(Number(entry && (entry.count || entry.quantity))) || 0
                );
                if (id && count2) cards[id] = (cards[id] || 0) + count2;
              });
            } else if (entries && typeof entries === "object") {
              Object.entries(entries).forEach(function fromMap(entry) {
                const id = cleanId(entry[0], "");
                const count2 = Math.max(0, Math.floor(Number(entry[1])) || 0);
                if (id && count2) cards[id] = count2;
              });
            }
            return {
              schemaVersion: Number.isInteger(source.schemaVersion) ? source.schemaVersion : 1,
              ownerId: source.ownerId ? cleanId(source.ownerId, String(source.ownerId)) : "",
              cards,
              meta: source.meta && typeof source.meta === "object" ? JSON.parse(JSON.stringify(source.meta)) : {}
            };
          }
          function count(collection, cardId) {
            const normalized = normalizeCollection(collection);
            return Math.max(
              0,
              Math.floor(Number(normalized.cards[cleanId(cardId, "")])) || 0
            );
          }
          function hasCards(collection, entries) {
            const normalized = normalizeCollection(collection);
            return asArray(entries).every(function has(entry) {
              const id = cleanId(entry && (entry.cardId || entry.id), "");
              const need = Math.max(
                1,
                Math.floor(Number(entry && (entry.count || entry.quantity))) || 1
              );
              return id && (normalized.cards[id] || 0) >= need;
            });
          }
          function applyDelta(collection, entries) {
            const next = normalizeCollection(collection);
            asArray(entries).forEach(function apply(entry) {
              const id = cleanId(entry && (entry.cardId || entry.id), "");
              const delta = Math.floor(Number(entry && (entry.count ?? entry.quantity))) || 0;
              if (!id || !delta) return;
              next.cards[id] = Math.max(0, (next.cards[id] || 0) + delta);
              if (!next.cards[id]) delete next.cards[id];
            });
            return next;
          }
          return {
            normalizeCollection,
            count,
            hasCards,
            applyDelta
          };
        }
      );
    }
  });

  // node_modules/koz-engine-lib/Items/itemFactory.js
  var require_itemFactory = __commonJS({
    "node_modules/koz-engine-lib/Items/itemFactory.js"(exports, module) {
      (function initItemFactoryLib(root, factory) {
        const api = factory();
        if (typeof module !== "undefined" && module.exports) {
          module.exports = api;
        }
      })(typeof globalThis !== "undefined" ? globalThis : exports, function createItemFactoryApi() {
        function normalizeTags(tags) {
          if (tags instanceof Set) return new Set(tags);
          if (Array.isArray(tags)) return new Set(tags);
          return /* @__PURE__ */ new Set();
        }
        function calculateItemValue(item, modifiers, goldTarget) {
          const source = item || {};
          if (source.goalPercent) {
            return Math.floor(Number(source.goalPercent) * (Number(goldTarget) || 5e3));
          }
          const opts = modifiers || {};
          const season = opts.season || null;
          const demandFactor = Number(opts.demandFactor) || 1;
          const supplyFactor = Number(opts.supplyFactor) || 1;
          const distanceFactor = Number(opts.distanceFactor) || 1;
          const holidayDemandBoost = Number(opts.holidayDemandBoost) || 1;
          var value = Number(source.baseValue) || 0;
          var seasonal = Array.isArray(source.seasonality) ? source.seasonality : [];
          if (season && seasonal.indexOf(season) !== -1) {
            value *= 1.25;
          }
          value *= Number(source.rarity) || 1;
          value *= demandFactor;
          value /= supplyFactor <= 0 ? 1 : supplyFactor;
          value *= distanceFactor;
          value *= holidayDemandBoost;
          return Math.max(1, Math.round(value));
        }
        class ItemRegistry {
          constructor(library) {
            this._library = library || {};
          }
          has(key) {
            return Object.prototype.hasOwnProperty.call(this._library, key);
          }
          get(key) {
            return this._library[key] || null;
          }
          keys() {
            return Object.keys(this._library);
          }
          values() {
            return Object.values(this._library);
          }
          entries() {
            return Object.entries(this._library);
          }
          byCategory(category) {
            return this.entries().filter(function onEntry(entry) {
              return entry[1] && entry[1].category === category;
            });
          }
          byTag(tag) {
            return this.entries().filter(function onEntry(entry) {
              return entry[1] && entry[1].tags instanceof Set && entry[1].tags.has(tag);
            });
          }
          toJSON() {
            return this.entries().map(function onEntry(entry) {
              return { key: entry[0], item: entry[1] };
            });
          }
        }
        function createLibrary(definitions, ItemCtor) {
          var defs = definitions || {};
          var ItemClass = ItemCtor;
          var library = {};
          Object.keys(defs).forEach(function createEntry(key) {
            var spec = defs[key] || {};
            var props = {};
            Object.keys(spec).forEach(function copyProp(prop) {
              props[prop] = spec[prop];
            });
            if ("tags" in spec) props.tags = normalizeTags(spec.tags);
            library[key] = new ItemClass(props);
          });
          return library;
        }
        function createRegistryFromLibrary(library) {
          return new ItemRegistry(library || {});
        }
        return {
          ItemRegistry,
          calculateItemValue,
          createLibrary,
          createRegistryFromLibrary
        };
      });
    }
  });

  // game/engine-compat/particleSystemCore.js
  var require_particleSystemCore = __commonJS({
    "game/engine-compat/particleSystemCore.js"(exports, module) {
      (function initParticleSystemCoreLib(root, factory) {
        const api = factory();
        if (typeof module !== "undefined" && module.exports) {
          module.exports = api;
        }
      })(
        typeof globalThis !== "undefined" ? globalThis : exports,
        function createParticleSystemCoreApi() {
          class Particle {
            constructor() {
              this.alive = false;
              this.x = 0;
              this.y = 0;
              this.vx = 0;
              this.vy = 0;
              this.life = 0;
              this.maxLife = 0;
              this.size = 4;
              this.color = "#fff";
              this.alpha = 1;
              this.frame = null;
              this.screen = false;
              this.drag = 0.98;
              this.gravity = 0;
              this.tag = null;
              this._pi = -1;
              this._ai = -1;
            }
          }
          class ParticleSystemCore {
            constructor(options) {
              const opts = options || {};
              this.poolSize = Math.max(1, Number(opts.poolSize) || 2048);
              this.maxPoolSize = Math.max(
                this.poolSize,
                Number(opts.maxPoolSize) || 16384
              );
              this.random = typeof opts.random === "function" ? opts.random : Math.random;
              this.particles = new Array(this.poolSize);
              for (let i = 0; i < this.poolSize; i++) {
                this.particles[i] = new Particle();
                this.particles[i]._pi = i;
              }
              this._freeList = [];
              for (let i = this.poolSize - 1; i >= 0; i--) this._freeList.push(i);
              this._active = [];
              this._activeCount = 0;
              this._burstCfg = {};
            }
            // Returns the pool index of a fresh slot, already registered as live.
            _alloc() {
              let idx;
              if (this._freeList.length > 0) {
                idx = this._freeList.pop();
              } else if (this.poolSize < this.maxPoolSize) {
                const growBy = Math.min(
                  this.poolSize,
                  this.maxPoolSize - this.poolSize
                );
                const oldSize = this.poolSize;
                this.poolSize += growBy;
                for (let i = oldSize; i < this.poolSize; i++) {
                  this.particles[i] = new Particle();
                  this.particles[i]._pi = i;
                  if (i > oldSize) this._freeList.push(i);
                }
                idx = oldSize;
              } else if (this._active.length > 0) {
                idx = this._active[0];
                this._retire(0);
              } else {
                idx = 0;
              }
              const slot = this._active.length;
              this._active.push(idx);
              this.particles[idx]._ai = slot;
              return idx;
            }
            // Swap-remove the live particle at _active[slot], marking it dead.
            _retire(slot) {
              const idx = this._active[slot];
              const p = this.particles[idx];
              p.alive = false;
              const last = this._active.length - 1;
              if (slot !== last) {
                const moved = this._active[last];
                this._active[slot] = moved;
                this.particles[moved]._ai = slot;
              }
              this._active.pop();
              this._activeCount = this._active.length;
              this._freeList.push(idx);
            }
            spawn(x, y, opts) {
              const cfg = opts || {};
              const p = this.particles[this._alloc()];
              p.alive = true;
              this._activeCount = this._active.length;
              p.x = x;
              p.y = y;
              p.vx = cfg.vx != null ? cfg.vx : (this.random() - 0.5) * (cfg.spreadX || 60);
              p.vy = cfg.vy != null ? cfg.vy : (this.random() - 0.5) * (cfg.spreadY || 60);
              p.maxLife = cfg.life || 300 + this.random() * 400;
              p.life = p.maxLife;
              p.size = cfg.size || 2 + this.random() * 6;
              p.color = cfg.color || "#fff";
              p.alpha = 1;
              p.frame = cfg.frame || null;
              p.screen = !!cfg.screen;
              p.drag = cfg.drag || 0.98;
              p.gravity = cfg.gravity || 0;
              p.tag = cfg.tag || null;
              return p;
            }
            spawnBurst(x, y, opts) {
              const cfg = opts || {};
              const count = cfg.count || 24;
              const bc = this._burstCfg;
              for (const k in cfg) bc[k] = cfg[k];
              for (let i = 0; i < count; i++) {
                const angle = this.random() * Math.PI * 2;
                const speed = (cfg.speed || 80) * (0.3 + this.random());
                bc.vx = Math.cos(angle) * speed;
                bc.vy = Math.sin(angle) * speed;
                this.spawn(x, y, bc);
              }
              for (const k in bc) delete bc[k];
            }
            update(dtMs) {
              const dt = Number(dtMs) || 0;
              const dtSec = dt * 1e-3;
              const active = this._active;
              for (let s = active.length - 1; s >= 0; s--) {
                const p = this.particles[active[s]];
                p.life -= dt;
                if (p.life <= 0) {
                  this._retire(s);
                  continue;
                }
                p.vx *= p.drag;
                p.vy *= p.drag;
                p.vy += p.gravity * dtSec;
                p.x += p.vx * dtSec;
                p.y += p.vy * dtSec;
                p.alpha = p.life / p.maxLife;
              }
              this._activeCount = active.length;
            }
            // Allocation-free iteration for the render loop. Preferred over
            // activeParticles() in per-frame code — it allocates nothing.
            forEachActive(cb) {
              const active = this._active;
              for (let s = 0; s < active.length; s++) cb(this.particles[active[s]]);
            }
            activeParticles() {
              const active = this._active;
              const result = new Array(active.length);
              for (let s = 0; s < active.length; s++)
                result[s] = this.particles[active[s]];
              return result;
            }
            activeCount() {
              return this._activeCount;
            }
            clear() {
              const active = this._active;
              for (let s = 0; s < active.length; s++)
                this.particles[active[s]].alive = false;
              active.length = 0;
              this._freeList.length = 0;
              for (let i = this.poolSize - 1; i >= 0; i--) this._freeList.push(i);
              this._activeCount = 0;
            }
          }
          return {
            Particle,
            ParticleSystemCore
          };
        }
      );
    }
  });

  // game/engine-compat/typewriterDialogue.js
  var require_typewriterDialogue = __commonJS({
    "game/engine-compat/typewriterDialogue.js"(exports, module) {
      (function initTypewriterDialogueLib(root, factory) {
        const api = factory();
        if (typeof module !== "undefined" && module.exports) {
          module.exports = api;
        }
      })(
        typeof globalThis !== "undefined" ? globalThis : exports,
        function createTypewriterDialogueApi() {
          class TypewriterDialogueManager {
            constructor(options = {}) {
              const opts = options || {};
              this.gameStateManager = opts.gameStateManager || null;
              this.typeSpeed = Math.max(8e-3, Number(opts.typeSpeed) || 0.028);
              this.autoAdvanceDelay = Math.max(
                0,
                Number(opts.autoAdvanceDelay) || 1.15
              );
              this.punctuationPause = Math.max(
                0,
                Number(opts.punctuationPause) || 0.045
              );
              this.defaultSpeaker = String(opts.defaultSpeaker || "GOD");
              this.autoAdvanceEnabled = typeof opts.autoAdvanceEnabled === "function" ? opts.autoAdvanceEnabled : null;
              this.onWordRevealed = typeof opts.onWordRevealed === "function" ? opts.onWordRevealed : null;
              this.onCharRevealed = typeof opts.onCharRevealed === "function" ? opts.onCharRevealed : null;
              this.onOpen = typeof opts.onOpen === "function" ? opts.onOpen : null;
              this.onClose = typeof opts.onClose === "function" ? opts.onClose : null;
              this.changeListeners = [];
              this.active = false;
              this.returnState = "play";
              this.lines = [];
              this.index = -1;
              this.current = null;
              this.visibleText = "";
              this.charIndex = 0;
              this.charTimer = 0;
              this.holdTimer = 0;
              this.completeCallback = null;
              this.lineCompleteCallback = null;
              this.lineById = /* @__PURE__ */ new Map();
            }
            onChange(callback) {
              if (typeof callback === "function") this.changeListeners.push(callback);
            }
            _emitChange() {
              const snapshot = this.getSnapshot();
              for (const listener of [...this.changeListeners]) {
                try {
                  listener(snapshot);
                } catch (_err) {
                }
              }
            }
            _normalizeLine(entry) {
              if (typeof entry === "string") {
                return {
                  id: null,
                  speaker: this.defaultSpeaker,
                  text: entry,
                  portrait: null,
                  nextId: null,
                  choices: [],
                  effects: [],
                  autoAdvanceDelay: this.autoAdvanceDelay
                };
              }
              const source = entry && typeof entry === "object" ? entry : {};
              return {
                id: source.id ? String(source.id) : null,
                speaker: String(source.speaker || this.defaultSpeaker),
                text: String(source.text || ""),
                portrait: source.portrait ? String(source.portrait) : null,
                nextId: source.nextId ? String(source.nextId) : null,
                choices: Array.isArray(source.choices) ? source.choices.map((choice, index) => ({
                  id: String(choice?.id || `choice-${index + 1}`),
                  label: String(choice?.label || `Choice ${index + 1}`),
                  nextId: choice?.nextId ? String(choice.nextId) : null,
                  effects: Array.isArray(choice?.effects) ? choice.effects : []
                })) : [],
                effects: Array.isArray(source.effects) ? source.effects : [],
                autoAdvanceDelay: Math.max(
                  0,
                  Number(source.autoAdvanceDelay) || this.autoAdvanceDelay
                )
              };
            }
            start(lines, options = {}) {
              if (this.active && !options.force) {
                return false;
              }
              const list = Array.isArray(lines) ? lines : [lines];
              this.lines = list.map((entry) => this._normalizeLine(entry)).filter((entry) => entry.text);
              this.lineById = new Map(
                this.lines.map((entry, index) => [entry.id, index]).filter(([id]) => id)
              );
              if (!this.lines.length) {
                this.close();
                return false;
              }
              const currentState = this.gameStateManager?.getState?.() || "play";
              this.returnState = String(
                options.returnState || (currentState === "dialogue" ? "play" : currentState)
              );
              this.completeCallback = typeof options.onComplete === "function" ? options.onComplete : null;
              this.lineCompleteCallback = typeof options.onLineComplete === "function" ? options.onLineComplete : null;
              this.active = true;
              this.index = -1;
              this.current = null;
              this.visibleText = "";
              this.charIndex = 0;
              this.charTimer = 0;
              this.holdTimer = 0;
              if (this.onOpen) this.onOpen();
              if (this.gameStateManager?.getState?.() !== "dialogue") {
                this.gameStateManager?.setState?.("dialogue");
              }
              const startIndex = options.startId && this.lineById.has(String(options.startId)) ? this.lineById.get(String(options.startId)) : 0;
              this._beginNextLine(startIndex);
              return true;
            }
            _beginNextLine(targetIndex) {
              this.index = Number.isInteger(targetIndex) ? targetIndex : this.index + 1;
              if (this.index >= this.lines.length) {
                this.close();
                return false;
              }
              this.current = this.lines[this.index];
              this.visibleText = "";
              this.charIndex = 0;
              this.charTimer = 0;
              this.holdTimer = 0;
              this._emitChange();
              return true;
            }
            update(dt) {
              if (!this.active || !this.current) return;
              const step = Math.max(0, Number(dt) || 0);
              if (this.charIndex < this.current.text.length) {
                this.charTimer += step;
                let revealedNewWord = false;
                let revealedVisibleChar = false;
                while (this.charIndex < this.current.text.length && this.charTimer >= this.typeSpeed) {
                  this.charTimer -= this.typeSpeed;
                  this.charIndex += 1;
                  this.visibleText = this.current.text.slice(0, this.charIndex);
                  const char = this.current.text[this.charIndex - 1];
                  const prevChar = this.charIndex > 1 ? this.current.text[this.charIndex - 2] : " ";
                  if (/\S/.test(char)) revealedVisibleChar = true;
                  if (/\S/.test(char) && /\s/.test(prevChar)) revealedNewWord = true;
                  if (/[.,!?]/.test(char)) this.charTimer -= this.punctuationPause;
                }
                if (revealedNewWord && this.onWordRevealed) this.onWordRevealed();
                if (revealedVisibleChar && this.onCharRevealed) this.onCharRevealed();
                this._emitChange();
                return;
              }
              if (this.current.choices.length) return;
              if (this.autoAdvanceEnabled && !this.autoAdvanceEnabled()) return;
              this.holdTimer += step;
              if (this.holdTimer >= this.current.autoAdvanceDelay) {
                this.advance();
              }
            }
            advance() {
              if (!this.active || !this.current) return false;
              if (this.charIndex < this.current.text.length) {
                this.charIndex = this.current.text.length;
                this.visibleText = this.current.text;
                this.charTimer = 0;
                this.holdTimer = 0;
                if (this.onWordRevealed) this.onWordRevealed();
                if (this.onCharRevealed) this.onCharRevealed();
                this._emitChange();
                return true;
              }
              if (this.current.choices.length) return false;
              return this._finishLine(null);
            }
            choose(choiceIndex) {
              if (!this.active || !this.current || this.charIndex < this.current.text.length)
                return false;
              const choice = this.current.choices[Number(choiceIndex)];
              if (!choice) return false;
              return this._finishLine(choice);
            }
            _finishLine(choice) {
              const finished = this.current;
              if (this.lineCompleteCallback) {
                try {
                  this.lineCompleteCallback(finished, choice);
                } catch (_err) {
                }
              }
              const nextId = choice ? choice.nextId : finished.nextId;
              if (nextId) {
                const targetIndex = this.lineById.get(nextId);
                if (Number.isInteger(targetIndex))
                  return this._beginNextLine(targetIndex);
              }
              return finished.id ? (this.close(), false) : this._beginNextLine();
            }
            close() {
              const shouldRestoreState = this.active;
              const completeCallback = shouldRestoreState ? this.completeCallback : null;
              this.active = false;
              this.lines = [];
              this.index = -1;
              this.current = null;
              this.visibleText = "";
              this.charIndex = 0;
              this.charTimer = 0;
              this.holdTimer = 0;
              this.completeCallback = null;
              this.lineCompleteCallback = null;
              this.lineById = /* @__PURE__ */ new Map();
              if (this.onClose) this.onClose();
              if (shouldRestoreState && this.gameStateManager?.getState?.() === "dialogue") {
                this.gameStateManager?.setState?.(this.returnState || "play");
              }
              this._emitChange();
              if (completeCallback) {
                try {
                  completeCallback();
                } catch (_err) {
                }
              }
              return true;
            }
            isOpen() {
              return !!this.active;
            }
            getSnapshot() {
              return {
                active: !!this.active,
                speaker: this.current?.speaker || this.defaultSpeaker,
                portrait: this.current?.portrait || null,
                text: this.current?.text || "",
                visibleText: this.visibleText || "",
                isFullyTyped: !!this.current && this.charIndex >= this.current.text.length,
                index: this.index,
                total: this.lines.length,
                choices: this.current ? this.current.choices.map((choice) => ({
                  id: choice.id,
                  label: choice.label
                })) : [],
                choicesAvailable: !!this.current && this.charIndex >= this.current.text.length
              };
            }
          }
          return { TypewriterDialogueManager };
        }
      );
    }
  });

  // game/engine-compat/soundRegistry.js
  var require_soundRegistry = __commonJS({
    "game/engine-compat/soundRegistry.js"(exports, module) {
      (function initSoundRegistryLib(root, factory) {
        const api = factory();
        if (typeof module !== "undefined" && module.exports) {
          module.exports = api;
        }
      })(
        typeof globalThis !== "undefined" ? globalThis : exports,
        function createSoundRegistryApi() {
          function clamp(value, min, max) {
            const n = Number(value);
            if (!Number.isFinite(n)) return min;
            return Math.max(min, Math.min(max, n));
          }
          function quantizeVolume(value, steps = 20) {
            const clamped = clamp(value, 0, 1);
            const count = Math.max(1, Number(steps) || 20);
            return Math.round(clamped * count) / count;
          }
          function computePositionalVolume(distance, maxDistance) {
            const dist = Math.max(0, Number(distance) || 0);
            const maxDist = Math.max(1e-4, Number(maxDistance) || 1);
            return clamp(1 - dist / maxDist, 0, 1);
          }
          function buildRepeatedSources(path, variants = 21) {
            const count = Math.max(1, Number(variants) || 21);
            return Array.from({ length: count }, () => path);
          }
          function createSoundRegistry() {
            const sounds = /* @__PURE__ */ new Map();
            return {
              register(id, config = {}) {
                const key = String(id || "");
                if (!key) throw new Error("Sound id is required");
                const paths = Array.isArray(config.paths) ? config.paths.map((path) => String(path || "")).filter(Boolean) : [];
                const fallbackPath = String(config.path || "");
                if (!paths.length && fallbackPath) paths.push(fallbackPath);
                sounds.set(key, {
                  id: key,
                  path: paths[0] || fallbackPath,
                  paths,
                  volume: clamp(config.volume ?? 1, 0, 1),
                  // Mix priority (0..1): drives voice stealing and music ducking in the
                  // mixerSystem. lowCutHz is the per-sound high-pass corner; null means
                  // "use the mixer default".
                  priority: clamp(config.priority ?? 0.5, 0, 1),
                  mixDb: clamp(config.mixDb ?? 0, -60, 24),
                  duckMusicGain: config.duckMusicGain == null ? null : clamp(config.duckMusicGain, 0, 1),
                  lowCutHz: config.lowCutHz == null ? null : clamp(config.lowCutHz, 0, 2e4),
                  meta: config.meta && typeof config.meta === "object" ? { ...config.meta } : {},
                  variants: buildRepeatedSources(
                    paths[0] || fallbackPath,
                    config.variants || 21
                  )
                });
                return sounds.get(key);
              },
              get(id) {
                return sounds.get(String(id || "")) || null;
              },
              list() {
                return Array.from(sounds.values());
              },
              clear() {
                sounds.clear();
              }
            };
          }
          return {
            clamp,
            quantizeVolume,
            computePositionalVolume,
            buildRepeatedSources,
            createSoundRegistry
          };
        }
      );
    }
  });

  // game/engine-browser-entry.js
  var require_engine_browser_entry = __commonJS({
    "game/engine-browser-entry.js"() {
      globalThis.KozEngine = {
        packageVersion: require_package().version,
        Core: {
          gameStateManager: require_gameStateManager(),
          uiScreenController: require_uiScreenController()
        },
        World: {
          seededRng: require_seededRng()
        },
        SaveLoad: {
          storageDrivers: require_storageDrivers(),
          saveApi: require_saveApi()
        },
        Economy: {
          stagedAcquisition: require_stagedAcquisition()
        },
        Card: {
          cardSchema: require_cardSchema(),
          collectionModel: require_collectionModel()
        },
        Items: {
          itemFactory: require_itemFactory()
        },
        VisualFX: {
          particleSystemCore: require_particleSystemCore()
        },
        UI: {
          typewriterDialogue: require_typewriterDialogue()
        },
        Audio: {
          soundRegistry: require_soundRegistry()
        }
      };
    }
  });
  require_engine_browser_entry();
})();
