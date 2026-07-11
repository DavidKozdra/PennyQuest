(function initQuestModelLib(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function createQuestModelApi() {
  /**
   * Quest model — the canonical staged-quest shape plus migration from the
   * legacy single-`objectives` form. Linear stages for now (each stage links
   * to the next); the schema reserves slots for branching/fail states that a
   * later step will author. A compatibility layer (firstObjective) lets the
   * existing runtime keep reading quests as if they were single-objective.
   */

  function clone(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function cleanId(value, fallback) {
    const id = String(value == null ? "" : value).trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
    return id || fallback;
  }

  /**
   * True when a quest is already in the staged shape.
   */
  function isStaged(quest) {
    return !!(quest && Array.isArray(quest.stages));
  }

  /**
   * Migrates a legacy quest ({ objectives:[...], rewards }) to the staged
   * shape. Idempotent: an already-staged quest is normalized, not re-wrapped.
   * @param {Object} quest
   * @returns {Object} A staged quest (new object; input is not mutated).
   */
  function migrateQuest(quest) {
    const source = quest && typeof quest === "object" ? quest : {};
    if (isStaged(source)) return normalizeStagedQuest(source);

    const objectives = asArray(source.objectives);
    const stages = objectives.length
      ? objectives.map(function toStage(objective, index) {
          return makeStage({
            id: `stage-${index + 1}`,
            name: `Stage ${index + 1}`,
            objective: clone(objective),
          });
        })
      : [makeStage({ id: "stage-1", name: "Stage 1", objective: {} })];

    // Link stages linearly.
    stages.forEach(function link(stage, index) {
      stage.next = index < stages.length - 1 ? stages[index + 1].id : null;
    });

    return normalizeStagedQuest({
      id: source.id,
      name: source.name,
      description: source.description,
      deadline: source.deadline != null ? clone(source.deadline) : null,
      repeatable: !!source.repeatable,
      cooldownDays: source.cooldownDays,
      stages: stages,
      rewards: clone(asArray(source.rewards)),
      meta: source.meta && typeof source.meta === "object" ? clone(source.meta) : {},
    });
  }

  function makeStage(source) {
    const s = source && typeof source === "object" ? source : {};
    return {
      id: cleanId(s.id, "stage"),
      name: String(s.name || s.id || "Stage").trim() || "Stage",
      objective: s.objective && typeof s.objective === "object" ? clone(s.objective) : {},
      rewards: clone(asArray(s.rewards)),
      dialogueUnlocks: asArray(s.dialogueUnlocks).map(String),
      optional: !!s.optional,          // reserved: authored in a later step
      next: s.next == null ? null : cleanId(s.next, null),
    };
  }

  function normalizeStagedQuest(quest) {
    const source = quest && typeof quest === "object" ? quest : {};
    const stages = asArray(source.stages).map(makeStage);
    // Guarantee unique stage ids so links stay unambiguous.
    const seen = new Set();
    stages.forEach(function ensureUnique(stage, index) {
      let id = stage.id || `stage-${index + 1}`;
      let n = 1;
      while (seen.has(id)) id = `${stage.id || "stage"}-${++n}`;
      stage.id = id;
      seen.add(id);
    });
    if (!stages.length) stages.push(makeStage({ id: "stage-1", name: "Stage 1", objective: {} }));
    return {
      id: cleanId(source.id, "quest"),
      name: String(source.name || source.id || "New Quest").trim() || "New Quest",
      description: String(source.description || ""),
      deadline: source.deadline != null ? clone(source.deadline) : null,
      repeatable: !!source.repeatable,
      cooldownDays: Number.isFinite(Number(source.cooldownDays)) ? Number(source.cooldownDays) : 0,
      stages: stages,
      rewards: clone(asArray(source.rewards)),
      meta: source.meta && typeof source.meta === "object" ? clone(source.meta) : {},
    };
  }

  function migrateQuestList(quests) {
    return asArray(quests).map(migrateQuest);
  }

  /**
   * Returns the stage a quest is currently on. Without runtime progress it
   * falls back to the first stage — enough for authoring and for the
   * single-objective runtime that has not yet learned about stages.
   * @param {Object} quest
   * @param {string} [currentStageId] - Optional runtime pointer.
   */
  function activeStage(quest, currentStageId) {
    const stages = asArray(quest && quest.stages);
    if (!stages.length) return null;
    if (currentStageId) {
      const match = stages.find(function byId(stage) { return stage.id === currentStageId; });
      if (match) return match;
    }
    return stages[0];
  }

  /**
   * Compatibility shim: the single objective the legacy runtime expects.
   * Returns the active (or first) stage's objective.
   * @param {Object} quest
   * @param {string} [currentStageId]
   * @returns {Object|null}
   */
  function firstObjective(quest, currentStageId) {
    const stage = activeStage(quest, currentStageId);
    return stage ? stage.objective || null : null;
  }

  return {
    isStaged: isStaged,
    migrateQuest: migrateQuest,
    migrateQuestList: migrateQuestList,
    normalizeStagedQuest: normalizeStagedQuest,
    makeStage: makeStage,
    activeStage: activeStage,
    firstObjective: firstObjective,
  };
});
