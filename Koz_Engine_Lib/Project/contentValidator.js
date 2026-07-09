(function initContentValidatorLib(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function createContentValidatorApi() {
  /**
   * Content validator — a read-only, compiler-style pass over a full game
   * content model. Reports problems (missing references, broken links,
   * duplicate ids, orphaned or uncompletable content) without mutating
   * anything. The runtime, editor, and any future CLI/CI can share this.
   */

  const ERROR = "error";
  const WARNING = "warning";

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function levelNpcs(level) {
    const elements = asArray(level && level.world && level.world.elements);
    return elements
      .filter(function isNpc(el) { return el && el.kind === "npc" && el.npc; })
      .map(function toNpc(el) { return el.npc; });
  }

  function levelObjects(level) {
    return asArray(level && level.world && level.world.meta && level.world.meta.objects);
  }

  /**
   * Validates a full content model.
   * @param {Object} content - { levels, dialogues, quests, sceneTransitions, activeLevelId }
   * @param {Object} [options]
   * @param {string[]} [options.knownItemIds] - Ids that count as valid items.
   * @param {Function} [options.validateDialogue] - (dialogue) => { valid, errors } for reachability.
   * @param {Function} [options.validateCardContent] - (content) => { problems } for card/deck validation.
   * @returns {{ problems: Array, counts: { error: number, warning: number } }}
   */
  function validateContent(content, options) {
    const opts = options || {};
    const model = content && typeof content === "object" ? content : {};
    const levels = asArray(model.levels);
    const dialogues = asArray(model.dialogues);
    const quests = asArray(model.quests);
    const sceneTransitions = asArray(model.sceneTransitions);
    const knownItemIds = new Set(asArray(opts.knownItemIds).map(String));
    const problems = [];

    function add(severity, category, message, target) {
      problems.push({ severity: severity, category: category, message: message, target: target || null });
    }

    // --- Reference indexes -------------------------------------------------
    const levelIds = new Set();
    const npcIndex = new Map();      // npcId -> array of levelIds it appears on
    const dialogueIds = new Set(dialogues.map(function id(d) { return d && d.id; }).filter(Boolean));
    const dialogueUsers = new Map(); // dialogueId -> count of references

    function noteDialogueUse(dialogueId) {
      if (!dialogueId) return;
      dialogueUsers.set(dialogueId, (dialogueUsers.get(dialogueId) || 0) + 1);
    }

    levels.forEach(function indexLevel(level) {
      const id = level && level.id;
      if (id) levelIds.add(id);
      levelNpcs(level).forEach(function indexNpc(npc) {
        if (!npc || !npc.id) return;
        const list = npcIndex.get(npc.id) || [];
        list.push(id);
        npcIndex.set(npc.id, list);
      });
    });

    // --- Duplicate ids -----------------------------------------------------
    findDuplicates(levels, "id").forEach(function reportLevel(dup) {
      add(ERROR, "duplicate-id", `Duplicate level id "${dup}" — ids must be unique.`, { tab: "level", id: dup });
    });
    findDuplicates(quests, "id").forEach(function reportQuest(dup) {
      add(ERROR, "duplicate-id", `Duplicate quest id "${dup}" — ids must be unique.`, { tab: "quest", id: dup });
    });
    findDuplicates(dialogues, "id").forEach(function reportDialogue(dup) {
      add(ERROR, "duplicate-id", `Duplicate dialogue id "${dup}" — ids must be unique.`, { tab: "dialogue", id: dup });
    });
    npcIndex.forEach(function reportNpcDup(levelsWithNpc, npcId) {
      if (levelsWithNpc.length > 1) {
        add(WARNING, "duplicate-id", `NPC id "${npcId}" appears on ${levelsWithNpc.length} levels (${levelsWithNpc.join(", ")}). References may be ambiguous.`, { tab: "npc", id: npcId });
      }
    });

    // --- NPC dialogue links ------------------------------------------------
    levels.forEach(function checkNpcs(level) {
      levelNpcs(level).forEach(function checkNpc(npc) {
        if (npc.dialogueId) {
          noteDialogueUse(npc.dialogueId);
          if (!dialogueIds.has(npc.dialogueId)) {
            add(ERROR, "broken-link", `NPC "${npcLabel(npc)}" points to missing dialogue "${npc.dialogueId}".`, { tab: "npc", id: npc.id });
          }
        }
        asArray(npc.dialogueRoutes).forEach(function checkRoute(route) {
          if (!route || !route.dialogueId) return;
          noteDialogueUse(route.dialogueId);
          if (!dialogueIds.has(route.dialogueId)) {
            add(ERROR, "broken-link", `NPC "${npcLabel(npc)}" dialogue route "${route.name || route.dialogueId}" points to missing dialogue "${route.dialogueId}".`, { tab: "npc", id: npc.id });
          }
        });
      });
    });

    // --- Door / object level links ----------------------------------------
    levels.forEach(function checkObjects(level) {
      levelObjects(level).forEach(function checkObject(object) {
        if (object && object.targetMap && !levelIds.has(object.targetMap)) {
          add(ERROR, "broken-link", `${objectLabel(object)} on level "${level.id}" links to deleted level "${object.targetMap}".`, { tab: "level", id: level.id });
        }
      });
    });

    // --- Scene transition level links -------------------------------------
    sceneTransitions.forEach(function checkTransition(transition) {
      if (transition && transition.targetMap && !levelIds.has(transition.targetMap)) {
        add(ERROR, "broken-link", `Scene transition "${transition.name || transition.id}" links to deleted level "${transition.targetMap}".`, { tab: "scene-transition", id: transition.id });
      }
    });

    // --- Quests ------------------------------------------------------------
    quests.forEach(function checkQuest(quest) {
      if (!quest || typeof quest !== "object") return;
      const questLabel = quest.name || quest.id;
      // Staged quests carry objectives per stage; legacy quests carry a flat
      // objectives[] array. Normalize to [{ objective, label }] either way.
      const staged = Array.isArray(quest.stages);
      const units = staged
        ? quest.stages.map(function fromStage(stage, index) {
            const many = quest.stages.length > 1;
            return { objective: stage && stage.objective, label: many ? `stage "${(stage && (stage.name || stage.id)) || index + 1}" ` : "", rewards: asArray(stage && stage.rewards), stage: stage };
          })
        : asArray(quest.objectives).map(function fromObjective(objective) {
            return { objective: objective, label: "", rewards: [], stage: null };
          });

      if (!units.length) {
        add(ERROR, "uncompletable", `Quest "${questLabel}" has no ${staged ? "stages" : "objectives"} — it can start but never complete.`, { tab: "quest", id: quest.id });
      }

      const stageIds = new Set(units.map(function toId(unit) { return unit.stage && unit.stage.id; }).filter(Boolean));
      units.forEach(function checkUnit(unit) {
        const objective = unit.objective;
        const where = unit.label;
        if (!objective || !objective.type) {
          add(ERROR, "uncompletable", `Quest "${questLabel}" ${where}has no objective type — it can never complete.`, { tab: "quest", id: quest.id });
        } else {
          const needsNpc = objective.type === "talkToNpc" || objective.type === "bringItems";
          if (needsNpc && objective.npcId && !npcIndex.has(objective.npcId)) {
            add(ERROR, "missing-target", `Quest "${questLabel}" ${where}targets NPC "${objective.npcId}", who exists on no level — it can never complete.`, { tab: "quest", id: quest.id });
          }
          if (objective.type === "bringItems" && objective.itemId && knownItemIds.size && !knownItemIds.has(objective.itemId)) {
            add(ERROR, "missing-item", `Quest "${questLabel}" ${where}requires unknown item "${objective.itemId}".`, { tab: "quest", id: quest.id });
          }
        }
        unit.rewards.forEach(function checkStageReward(reward) {
          if (reward && reward.type === "item" && reward.itemId && knownItemIds.size && !knownItemIds.has(reward.itemId)) {
            add(ERROR, "missing-item", `Quest "${questLabel}" ${where}rewards unknown item "${reward.itemId}".`, { tab: "quest", id: quest.id });
          }
        });
        // A stage whose `next` points nowhere strands the quest mid-chain.
        const next = unit.stage && unit.stage.next;
        if (next && !stageIds.has(next)) {
          add(ERROR, "broken-link", `Quest "${questLabel}" ${where}links to missing stage "${next}".`, { tab: "quest", id: quest.id });
        }
      });

      asArray(quest.rewards).forEach(function checkReward(reward) {
        if (reward && reward.type === "item" && reward.itemId && knownItemIds.size && !knownItemIds.has(reward.itemId)) {
          add(ERROR, "missing-item", `Quest "${questLabel}" rewards unknown item "${reward.itemId}".`, { tab: "quest", id: quest.id });
        }
      });
    });

    // --- Dialogue reachability + orphans ----------------------------------
    quests.forEach(function scanQuestDialogueUse(quest) {
      // Reserved: quest stages will reference dialogue unlocks. No-op today.
      void quest;
    });
    dialogues.forEach(function checkDialogue(dialogue) {
      if (!dialogue || !dialogue.id) return;
      if (typeof opts.validateDialogue === "function") {
        const result = opts.validateDialogue(dialogue) || {};
        if (result.valid === false) {
          asArray(result.errors).forEach(function reportNodeIssue(err) {
            add(WARNING, "unreachable", `Dialogue "${dialogue.name || dialogue.id}": ${err}`, { tab: "dialogue", id: dialogue.id });
          });
        }
      }
      if (!dialogueUsers.has(dialogue.id)) {
        add(WARNING, "orphaned", `Dialogue "${dialogue.name || dialogue.id}" is referenced by no NPC.`, { tab: "dialogue", id: dialogue.id });
      }
    });

    if (typeof opts.validateCardContent === "function") {
      const result = opts.validateCardContent(model) || {};
      asArray(result.problems).forEach(function reportCardProblem(problem) {
        if (!problem || typeof problem !== "object") return;
        add(problem.severity || ERROR, problem.category || "card-content", problem.message || "Card content problem.", problem.target || null);
      });
    }

    const counts = problems.reduce(function tally(acc, problem) {
      acc[problem.severity] = (acc[problem.severity] || 0) + 1;
      return acc;
    }, { error: 0, warning: 0 });

    return { problems: problems, counts: counts };
  }

  function findDuplicates(list, key) {
    const seen = new Set();
    const dups = new Set();
    asArray(list).forEach(function scan(item) {
      const value = item && item[key];
      if (!value) return;
      if (seen.has(value)) dups.add(value);
      else seen.add(value);
    });
    return Array.from(dups);
  }

  function npcLabel(npc) {
    return (npc && (npc.name || npc.id)) || "NPC";
  }

  function objectLabel(object) {
    const type = (object && (object.type || object.kind)) || "object";
    return type.charAt(0).toUpperCase() + type.slice(1);
  }

  return {
    validateContent: validateContent,
    ERROR: ERROR,
    WARNING: WARNING,
  };
});
