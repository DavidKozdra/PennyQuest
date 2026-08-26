// Typewriter dialogue controller with deterministic timing and explicit
// cancellation. UI rendering is injected through callbacks for testability.
(function initTypewriterDialogueLib(root, factory) {
  const api = factory();

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(
  typeof globalThis !== "undefined" ? globalThis : this,
  function createTypewriterDialogueApi() {
    class TypewriterDialogueManager {
      constructor(options = {}) {
        const opts = options || {};
        this.gameStateManager = opts.gameStateManager || null;
        this.typeSpeed = Math.max(0.008, Number(opts.typeSpeed) || 0.028);
        this.autoAdvanceDelay = Math.max(
          0,
          Number(opts.autoAdvanceDelay) || 1.15,
        );
        this.punctuationPause = Math.max(
          0,
          Number(opts.punctuationPause) || 0.045,
        );
        this.defaultSpeaker = String(opts.defaultSpeaker || "GOD");
        // When provided, auto-advance only happens if this returns truthy.
        // Otherwise dialogue waits for an explicit advance() (click/key).
        this.autoAdvanceEnabled =
          typeof opts.autoAdvanceEnabled === "function"
            ? opts.autoAdvanceEnabled
            : null;
        // Fired when typing reveals the first character of a new word (at most
        // once per update tick), and once when advance() fast-forwards a line.
        this.onWordRevealed =
          typeof opts.onWordRevealed === "function"
            ? opts.onWordRevealed
            : null;
        // Fired when typing reveals any visible (non-whitespace) character (at
        // most once per update tick), and once when advance() fast-forwards.
        this.onCharRevealed =
          typeof opts.onCharRevealed === "function"
            ? opts.onCharRevealed
            : null;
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
        this.lineById = new Map();
      }

      onChange(callback) {
        if (typeof callback === "function") this.changeListeners.push(callback);
      }

      _emitChange() {
        const snapshot = this.getSnapshot();
        for (const listener of [...this.changeListeners]) {
          try {
            listener(snapshot);
          } catch (_err) {}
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
            autoAdvanceDelay: this.autoAdvanceDelay,
          };
        }
        const source = entry && typeof entry === "object" ? entry : {};
        return {
          id: source.id ? String(source.id) : null,
          speaker: String(source.speaker || this.defaultSpeaker),
          text: String(source.text || ""),
          portrait: source.portrait ? String(source.portrait) : null,
          nextId: source.nextId ? String(source.nextId) : null,
          choices: Array.isArray(source.choices)
            ? source.choices.map((choice, index) => ({
                id: String(choice?.id || `choice-${index + 1}`),
                label: String(choice?.label || `Choice ${index + 1}`),
                nextId: choice?.nextId ? String(choice.nextId) : null,
                effects: Array.isArray(choice?.effects) ? choice.effects : [],
              }))
            : [],
          effects: Array.isArray(source.effects) ? source.effects : [],
          autoAdvanceDelay: Math.max(
            0,
            Number(source.autoAdvanceDelay) || this.autoAdvanceDelay,
          ),
        };
      }

      start(lines, options = {}) {
        // Don't clobber a dialogue that's already on screen. A second start() while
        // one is active would silently overwrite it, so callers that gate a
        // one-time cutscene behind a "played" flag would burn the flag without the
        // player ever seeing the lines. Refuse instead so the caller can retry.
        if (this.active && !options.force) {
          return false;
        }
        const list = Array.isArray(lines) ? lines : [lines];
        this.lines = list
          .map((entry) => this._normalizeLine(entry))
          .filter((entry) => entry.text);
        // Index against this.lines directly — filtering for id'd entries first and
        // then mapping would number each id by its position among ONLY the id'd
        // entries, not its real position in this.lines, so any nextId/startId jump
        // would land on the wrong line whenever an id-less line appears before it.
        this.lineById = new Map(
          this.lines
            .map((entry, index) => [entry.id, index])
            .filter(([id]) => id),
        );
        if (!this.lines.length) {
          this.close();
          return false;
        }
        const currentState = this.gameStateManager?.getState?.() || "play";
        this.returnState = String(
          options.returnState ||
            (currentState === "dialogue" ? "play" : currentState),
        );
        this.completeCallback =
          typeof options.onComplete === "function" ? options.onComplete : null;
        this.lineCompleteCallback =
          typeof options.onLineComplete === "function"
            ? options.onLineComplete
            : null;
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
        const startIndex =
          options.startId && this.lineById.has(String(options.startId))
            ? this.lineById.get(String(options.startId))
            : 0;
        this._beginNextLine(startIndex);
        return true;
      }

      _beginNextLine(targetIndex) {
        this.index = Number.isInteger(targetIndex)
          ? targetIndex
          : this.index + 1;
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
          while (
            this.charIndex < this.current.text.length &&
            this.charTimer >= this.typeSpeed
          ) {
            this.charTimer -= this.typeSpeed;
            this.charIndex += 1;
            this.visibleText = this.current.text.slice(0, this.charIndex);
            const char = this.current.text[this.charIndex - 1];
            const prevChar =
              this.charIndex > 1 ? this.current.text[this.charIndex - 2] : " ";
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
        // Skip auto-advance when disabled — wait for an explicit advance() instead.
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
        if (
          !this.active ||
          !this.current ||
          this.charIndex < this.current.text.length
        )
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
          } catch (_err) {}
        }
        const nextId = choice ? choice.nextId : finished.nextId;
        if (nextId) {
          const targetIndex = this.lineById.get(nextId);
          if (Number.isInteger(targetIndex))
            return this._beginNextLine(targetIndex);
        }
        // Authored graph nodes end when no explicit link exists. Plain line arrays
        // retain their historical sequential behavior.
        return finished.id ? (this.close(), false) : this._beginNextLine();
      }

      close() {
        const shouldRestoreState = this.active;
        const completeCallback = shouldRestoreState
          ? this.completeCallback
          : null;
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
        this.lineById = new Map();
        if (this.onClose) this.onClose();
        if (
          shouldRestoreState &&
          this.gameStateManager?.getState?.() === "dialogue"
        ) {
          this.gameStateManager?.setState?.(this.returnState || "play");
        }
        this._emitChange();
        if (completeCallback) {
          try {
            completeCallback();
          } catch (_err) {}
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
          isFullyTyped:
            !!this.current && this.charIndex >= this.current.text.length,
          index: this.index,
          total: this.lines.length,
          choices: this.current
            ? this.current.choices.map((choice) => ({
                id: choice.id,
                label: choice.label,
              }))
            : [],
          choicesAvailable:
            !!this.current && this.charIndex >= this.current.text.length,
        };
      }
    }

    return { TypewriterDialogueManager };
  },
);
