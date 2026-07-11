(function initCutsceneSequenceLib(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function createCutsceneSequenceApi() {
  const STEP_TYPES = ["dialogue", "wait", "camera", "actorMove", "actorFace", "sound", "sceneTransition", "objective", "giveItem", "battle", "mapTransition", "flag"];
  const REPEAT_POLICIES = ["once-per-save", "once-per-entry", "repeatable"];

  function clone(value) { return value === undefined ? undefined : JSON.parse(JSON.stringify(value)); }
  function cleanId(value, fallback) {
    const id = String(value || "").trim().replace(/[^a-zA-Z0-9_-]+/g, "-");
    return id || fallback;
  }
  function number(value, fallback) { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : fallback; }

  function normalizeStep(step, index) {
    const source = step && typeof step === "object" ? clone(step) : {};
    source.id = cleanId(source.id, `step-${index + 1}`);
    source.type = STEP_TYPES.includes(source.type) ? source.type : "wait";
    if (["wait", "camera", "actorMove"].includes(source.type)) source.duration = Math.max(0, number(source.duration, source.type === "wait" ? 1 : 0.75));
    if (source.type === "camera") source.action = ["pan", "follow", "zoom", "shake", "reset"].includes(source.action) ? source.action : "pan";
    return source;
  }

  function normalizeCutscene(definition) {
    const source = definition && typeof definition === "object" ? definition : {};
    const id = cleanId(source.id, "cutscene");
    return {
      schemaVersion: 1,
      id,
      name: String(source.name || id),
      skippable: source.skippable !== false,
      repeat: REPEAT_POLICIES.includes(source.repeat) ? source.repeat : "once-per-save",
      triggers: Array.isArray(source.triggers) ? clone(source.triggers) : [],
      steps: (Array.isArray(source.steps) ? source.steps : []).map(normalizeStep),
      meta: source.meta && typeof source.meta === "object" ? clone(source.meta) : {},
    };
  }

  function validateCutscene(definition, references) {
    const cutscene = normalizeCutscene(definition);
    const errors = [];
    if (!cutscene.steps.length) errors.push("Cutscene must contain at least one step.");
    const stepIds = new Set();
    cutscene.steps.forEach(function validateStep(step) {
      if (stepIds.has(step.id)) errors.push(`Duplicate step id: ${step.id}.`);
      stepIds.add(step.id);
      if (!STEP_TYPES.includes(step.type)) errors.push(`Unknown step type: ${step.type}.`);
      if (["wait", "camera", "actorMove"].includes(step.type) && number(step.duration, -1) < 0) errors.push(`Step "${step.id}" has an invalid duration.`);
      if (step.type === "dialogue" && !step.dialogueId) errors.push(`Dialogue step "${step.id}" requires a dialogue.`);
      if (step.type === "actorMove" && !step.actorId) errors.push(`Actor move step "${step.id}" requires an actor.`);
      if (step.type === "actorMove" && (step.x === "" || step.y === "" || step.x == null || step.y == null || !Number.isFinite(Number(step.x)) || !Number.isFinite(Number(step.y)))) errors.push(`Actor move step "${step.id}" requires numeric tile coordinates.`);
      if (step.type === "mapTransition" && !step.targetMap) errors.push(`Map transition step "${step.id}" requires a target level.`);
      if (step.type === "flag" && !step.key) errors.push(`Flag step "${step.id}" requires a flag name.`);
      if (references?.dialogues && step.dialogueId && !references.dialogues.has(step.dialogueId)) errors.push(`Step "${step.id}" references missing dialogue "${step.dialogueId}".`);
      if (references?.maps && step.targetMap && !references.maps.has(step.targetMap)) errors.push(`Step "${step.id}" references missing level "${step.targetMap}".`);
      if (references?.actors && step.actorId && !references.actors.has(step.actorId)) errors.push(`Step "${step.id}" references missing actor "${step.actorId}".`);
      if (references?.sceneTransitions && step.sceneTransitionId && !references.sceneTransitions.has(step.sceneTransitionId)) errors.push(`Step "${step.id}" references missing scene transition "${step.sceneTransitionId}".`);
    });
    return { valid: errors.length === 0, errors, cutscene };
  }

  class CutsceneRunner {
    constructor(options) {
      const opts = options || {};
      this.executeStep = typeof opts.executeStep === "function" ? opts.executeStep : function noop() {};
      this.applyFinalState = typeof opts.applyFinalState === "function" ? opts.applyFinalState : this.executeStep;
      this.onStart = typeof opts.onStart === "function" ? opts.onStart : null;
      this.onComplete = typeof opts.onComplete === "function" ? opts.onComplete : null;
      this.onError = typeof opts.onError === "function" ? opts.onError : null;
      this.active = false;
      this.cutscene = null;
      this.index = -1;
      this.handle = null;
      this.waitRemaining = 0;
      this.context = {};
      this.paused = false;
    }
    play(definition, context) {
      if (this.active) this.cancel("replaced");
      this.cutscene = normalizeCutscene(definition);
      this.context = context || {};
      this.index = -1;
      this.handle = null;
      this.waitRemaining = 0;
      this.active = true;
      this.paused = false;
      if (this.onStart) this.onStart(this.cutscene, this.context);
      return this.cutscene;
    }
    update(dt) {
      if (!this.active || this.paused) return;
      if (this.waitRemaining > 0) {
        this.waitRemaining -= Math.max(0, number(dt, 0));
        if (this.waitRemaining <= 0) this._advance();
        return;
      }
      if (this.handle && typeof this.handle.update === "function") {
        if (this.handle.update(Math.max(0, number(dt, 0))) === true) this._advance();
        return;
      }
      if (this.handle) return;
      this._advance();
    }
    _advance() {
      this.handle = null;
      this.waitRemaining = 0;
      this.index += 1;
      if (!this.cutscene || this.index >= this.cutscene.steps.length) return this._finish(false);
      const step = this.cutscene.steps[this.index];
      if (step.type === "wait") { this.waitRemaining = step.duration; if (this.waitRemaining <= 0) this._advance(); return; }
      try {
        const result = this.executeStep(step, this.context, this);
        if (result && typeof result.then === "function") {
          this.handle = result;
          result.then(() => { if (this.active && this.handle === result) this._advance(); }).catch((error) => this._fail(error));
        } else if (result && typeof result.update === "function") this.handle = result;
        else this._advance();
      } catch (error) { this._fail(error); }
    }
    async skip() {
      if (!this.active || !this.cutscene?.skippable) return false;
      if (this.handle && typeof this.handle.cancel === "function") this.handle.cancel();
      const remaining = this.cutscene.steps.slice(Math.max(0, this.index));
      try {
        for (const step of remaining) await this.applyFinalState(step, this.context, this);
        this._finish(true);
        return true;
      } catch (error) { this._fail(error); return false; }
    }
    pause() { if (!this.active) return false; this.paused = true; return true; }
    resume() { if (!this.active) return false; this.paused = false; return true; }
    cancel(reason) {
      if (!this.active) return false;
      if (this.handle && typeof this.handle.cancel === "function") this.handle.cancel();
      this._finish(false, reason || "cancelled");
      return true;
    }
    _finish(skipped, reason) {
      const completed = this.cutscene;
      const context = this.context;
      this.active = false; this.cutscene = null; this.handle = null; this.waitRemaining = 0; this.index = -1;
      this.paused = false;
      if (this.onComplete) this.onComplete(completed, { skipped: !!skipped, reason: reason || null, context });
    }
    _fail(error) {
      if (this.onError) this.onError(error, this.cutscene, this.index);
      this._finish(false, "error");
    }
    getSnapshot() {
      return { active: this.active, paused: this.paused, cutsceneId: this.cutscene?.id || null, index: this.index, total: this.cutscene?.steps.length || 0, skippable: !!this.cutscene?.skippable };
    }
  }

  return { STEP_TYPES, REPEAT_POLICIES, normalizeStep, normalizeCutscene, validateCutscene, CutsceneRunner };
});
