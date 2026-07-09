(function initContentReferencesLib(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function createContentReferencesApi() {
  /**
   * Content references — structural traversal of every place an id is used.
   *
   * Renaming must never be textual: the quest id "mira-moonflower" is a prefix
   * of the dialogue ids "mira-moonflower-start" etc, so a find/replace would
   * corrupt them. Everything here walks the model by shape and rewrites only
   * the fields that genuinely hold an id of the given kind.
   *
   * Powers: a "used by" references panel, delete protection, and safe rename.
   */

  const KINDS = ["quest", "dialogue", "level", "npc", "item"];

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function isQuestCondition(type) {
    return type === "questState" || type === "canStartQuest" || type === "questAvailable" || type === "questDeadline";
  }

  function conditionKind(condition) {
    return (condition && (condition.type || condition.kind)) || "";
  }

  function effectKind(effect) {
    return String((effect && effect.type) || "");
  }

  function questEffect(type) {
    return ["startQuest", "completeQuest", "failQuest", "advanceQuest"].includes(type);
  }

  function itemEffect(type) {
    return ["giveItem", "gift", "takeItem", "removeItem"].includes(type);
  }

  /**
   * Walks a condition list, yielding visitor(kind, holder, field) for each id slot.
   * Recurses through all/any/not groups.
   */
  function walkConditions(conditions, visit) {
    asArray(conditions).forEach(function each(condition) {
      if (!condition || typeof condition !== "object") return;
      const type = conditionKind(condition);
      if (type === "all" || type === "any") return walkConditions(condition.conditions, visit);
      if (type === "not") return walkConditions([condition.condition], visit);

      if (isQuestCondition(type)) {
        if (condition.questId !== undefined) visit("quest", condition, "questId");
        else if (condition.id !== undefined) visit("quest", condition, "id");
      }
      if (type === "hasItem") {
        if (condition.itemId !== undefined) visit("item", condition, "itemId");
        else if (condition.item !== undefined) visit("item", condition, "item");
      }
      if (type === "map") {
        if (condition.mapId !== undefined) visit("level", condition, "mapId");
        else if (condition.id !== undefined) visit("level", condition, "id");
      }
      if (type === "location" && condition.mapId !== undefined) visit("level", condition, "mapId");
    });
  }

  function walkEffects(effects, visit) {
    asArray(effects).forEach(function each(effect) {
      if (!effect || typeof effect !== "object") return;
      const type = effectKind(effect);
      if (questEffect(type)) {
        if (effect.questId !== undefined) visit("quest", effect, "questId");
        else if (effect.id !== undefined) visit("quest", effect, "id");
      }
      if (itemEffect(type)) {
        if (effect.itemId !== undefined) visit("item", effect, "itemId");
        else if (effect.item !== undefined) visit("item", effect, "item");
      }
    });
  }

  function walkObjective(objective, visit) {
    if (!objective || typeof objective !== "object") return;
    if (objective.npcId !== undefined) visit("npc", objective, "npcId");
    if (objective.itemId !== undefined) visit("item", objective, "itemId");
    if (objective.mapId !== undefined) visit("level", objective, "mapId");
  }

  function levelNpcs(level) {
    return asArray(level && level.world && level.world.elements)
      .filter((el) => el && el.kind === "npc" && el.npc)
      .map((el) => el.npc);
  }

  function levelObjects(level) {
    return asArray(level && level.world && level.world.meta && level.world.meta.objects);
  }

  /**
   * Visits every id slot in the content model.
   * visit(kind, holder, field, describe) where holder[field] is the id string.
   */
  function walkContent(content, visit) {
    const model = content && typeof content === "object" ? content : {};

    asArray(model.quests).forEach(function eachQuest(quest) {
      const where = `quest "${quest.name || quest.id}"`;
      asArray(quest.stages).forEach(function eachStage(stage, index) {
        walkObjective(stage && stage.objective, (k, h, f) => visit(k, h, f, `${where} stage ${index + 1}`));
        asArray(stage && stage.rewards).forEach((reward) => {
          if (reward && reward.itemId !== undefined) visit("item", reward, "itemId", `${where} stage ${index + 1} reward`);
        });
        asArray(stage && stage.dialogueUnlocks).forEach((_id, i) => {
          visit("dialogue", stage.dialogueUnlocks, String(i), `${where} stage ${index + 1} dialogue unlock`);
        });
      });
      // Legacy shape.
      asArray(quest.objectives).forEach(function eachObjective(objective, index) {
        walkObjective(objective, (k, h, f) => visit(k, h, f, `${where} objective ${index + 1}`));
      });
      asArray(quest.rewards).forEach(function eachReward(reward) {
        if (reward && reward.itemId !== undefined) visit("item", reward, "itemId", `${where} reward`);
      });
    });

    asArray(model.levels).forEach(function eachLevel(level) {
      const levelWhere = `level "${level.name || level.id}"`;
      levelObjects(level).forEach(function eachObject(object) {
        if (object && object.targetMap !== undefined) visit("level", object, "targetMap", `${levelWhere} ${object.type || "object"}`);
      });
      levelNpcs(level).forEach(function eachNpc(npc) {
        // Names are not unique (two NPCs can both be "Mira"); qualify with the
        // id and level so a reference names exactly one thing.
        const npcWhere = `NPC "${npc.name || npc.id}" (${npc.id}) on ${level.id}`;
        if (npc.dialogueId !== undefined) visit("dialogue", npc, "dialogueId", npcWhere);
        walkConditions((npc.availability || {}).conditions, (k, h, f) => visit(k, h, f, `${npcWhere} availability rule`));
        asArray(npc.dialogueRoutes).forEach(function eachRoute(route) {
          if (route && route.dialogueId !== undefined) visit("dialogue", route, "dialogueId", `${npcWhere} route "${route.name || route.id}"`);
          walkConditions(route && route.conditions, (k, h, f) => visit(k, h, f, `${npcWhere} route "${route.name || route.id}" rule`));
        });
      });
    });

    asArray(model.dialogues).forEach(function eachDialogue(dialogue) {
      const where = `dialogue "${dialogue.name || dialogue.id}"`;
      asArray(dialogue.nodes).forEach(function eachNode(node) {
        walkConditions(node && node.conditions, (k, h, f) => visit(k, h, f, `${where} node "${node.id}" rule`));
        walkEffects(node && node.effects, (k, h, f) => visit(k, h, f, `${where} node "${node.id}" effect`));
        asArray(node && node.choices).forEach(function eachChoice(choice) {
          walkConditions(choice && choice.conditions, (k, h, f) => visit(k, h, f, `${where} choice "${choice.label || choice.id}" rule`));
          walkEffects(choice && choice.effects, (k, h, f) => visit(k, h, f, `${where} choice "${choice.label || choice.id}" effect`));
        });
      });
    });

    asArray(model.sceneTransitions).forEach(function eachTransition(transition) {
      if (transition && transition.targetMap !== undefined) visit("level", transition, "targetMap", `scene transition "${transition.name || transition.id}"`);
    });
  }

  /**
   * Every place `id` (of `kind`) is referenced.
   * @returns {Array<{where: string}>}
   */
  function findReferences(content, kind, id) {
    const target = String(id == null ? "" : id);
    const found = [];
    if (!target || !KINDS.includes(kind)) return found;
    walkContent(content, function visit(refKind, holder, field, where) {
      if (refKind !== kind) return;
      if (String(holder[field]) !== target) return;
      found.push({ where: where });
    });
    return found;
  }

  /** Reference counts for every kind, keyed by id. */
  function referenceCounts(content) {
    const counts = {};
    KINDS.forEach((kind) => { counts[kind] = {}; });
    walkContent(content, function visit(kind, holder, field) {
      const value = String(holder[field] == null ? "" : holder[field]);
      if (!value) return;
      counts[kind][value] = (counts[kind][value] || 0) + 1;
    });
    return counts;
  }

  /**
   * Renames an id everywhere it is structurally referenced, plus the owning
   * definition itself. Mutates `content` in place and returns a report.
   *
   * Structural only — never a string replace, so ids that share a prefix
   * (quest "mira-moonflower" vs dialogue "mira-moonflower-start") are safe.
   */
  function renameId(content, kind, fromId, toId) {
    const from = String(fromId == null ? "" : fromId);
    const to = String(toId == null ? "" : toId);
    if (!KINDS.includes(kind)) return { ok: false, error: `Unknown id kind "${kind}".`, updated: 0 };
    if (!from || !to) return { ok: false, error: "Both the old and new id are required.", updated: 0 };
    if (from === to) return { ok: true, updated: 0, renamedDefinition: false };
    if (idExists(content, kind, to)) return { ok: false, error: `${kind} id "${to}" already exists.`, updated: 0 };

    let updated = 0;
    walkContent(content, function visit(refKind, holder, field) {
      if (refKind !== kind) return;
      if (String(holder[field]) !== from) return;
      holder[field] = to;
      updated += 1;
    });

    const renamedDefinition = renameDefinition(content, kind, from, to);
    return { ok: true, updated: updated, renamedDefinition: renamedDefinition };
  }

  /** Renames the owning definition object (the thing that declares the id). */
  function renameDefinition(content, kind, from, to) {
    const model = content && typeof content === "object" ? content : {};
    if (kind === "quest") {
      const quest = asArray(model.quests).find((entry) => entry && entry.id === from);
      if (quest) { quest.id = to; return true; }
    }
    if (kind === "dialogue") {
      const dialogue = asArray(model.dialogues).find((entry) => entry && entry.id === from);
      if (dialogue) { dialogue.id = to; return true; }
    }
    if (kind === "level") {
      const level = asArray(model.levels).find((entry) => entry && entry.id === from);
      if (level) {
        level.id = to;
        if (model.activeLevelId === from) model.activeLevelId = to;
        return true;
      }
    }
    if (kind === "npc") {
      let renamed = false;
      asArray(model.levels).forEach((level) => {
        levelNpcs(level).forEach((npc) => {
          if (npc.id === from) { npc.id = to; renamed = true; }
        });
      });
      return renamed;
    }
    // Items are declared in the item catalog, not in the content pack.
    return false;
  }

  /** Whether an id of `kind` is already declared. */
  function idExists(content, kind, id) {
    const model = content && typeof content === "object" ? content : {};
    const target = String(id == null ? "" : id);
    if (!target) return false;
    if (kind === "quest") return asArray(model.quests).some((entry) => entry && entry.id === target);
    if (kind === "dialogue") return asArray(model.dialogues).some((entry) => entry && entry.id === target);
    if (kind === "level") return asArray(model.levels).some((entry) => entry && entry.id === target);
    if (kind === "npc") return asArray(model.levels).some((level) => levelNpcs(level).some((npc) => npc.id === target));
    return false;
  }

  /**
   * Whether deleting `id` is safe, and what still points at it.
   * @returns {{ safe: boolean, references: Array }}
   */
  function canDelete(content, kind, id) {
    const references = findReferences(content, kind, id);
    return { safe: references.length === 0, references: references };
  }

  return {
    KINDS: KINDS,
    walkContent: walkContent,
    findReferences: findReferences,
    referenceCounts: referenceCounts,
    renameId: renameId,
    idExists: idExists,
    canDelete: canDelete,
  };
});
