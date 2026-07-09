(function initRuleEngineLib(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function createRuleEngineApi() {
  function clone(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function number(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function string(value) {
    return String(value == null ? "" : value);
  }

  function compare(actual, op, expected) {
    const operator = op || "eq";
    if (operator === "eq") return actual === expected;
    if (operator === "ne") return actual !== expected;
    const left = Number(actual);
    const right = Number(expected);
    if (!Number.isFinite(left) || !Number.isFinite(right)) return false;
    if (operator === "gt") return left > right;
    if (operator === "gte") return left >= right;
    if (operator === "lt") return left < right;
    if (operator === "lte") return left <= right;
    return false;
  }

  function hourInRange(hour, start, end) {
    const h = ((number(hour, 0) % 24) + 24) % 24;
    const a = Math.max(0, Math.min(24, number(start, 0)));
    const b = Math.max(0, Math.min(24, number(end, 24)));
    return a <= b ? h >= a && h < b : h >= a || h < b;
  }

  function quest(context, id) {
    const quests = context && context.quests;
    if (!id) return null;
    if (quests instanceof Map) return quests.get(id) || null;
    return quests && typeof quests === "object" ? quests[id] || null : null;
  }

  function flag(context, key) {
    const flags = context && context.storyFlags;
    if (!key || !flags || typeof flags !== "object") return undefined;
    return flags[key];
  }

  function itemCount(context, itemId) {
    if (!itemId) return 0;
    if (typeof context?.itemCount === "function") return Math.max(0, number(context.itemCount(itemId), 0));
    const inventory = context?.inventory;
    if (inventory instanceof Map) return Math.max(0, number(inventory.get(itemId), 0));
    if (inventory && typeof inventory === "object") return Math.max(0, number(inventory[itemId], 0));
    return 0;
  }

  function normalizeCondition(source) {
    const c = source && typeof source === "object" ? source : {};
    return clone(c);
  }

  function evaluateCondition(condition, context) {
    const c = normalizeCondition(condition);
    const type = c.type || c.kind;
    if (!type) return true;
    if (type === "not") return !evaluateCondition(c.condition, context);
    if (type === "any") return evaluateConditions(c.conditions, context, "any");
    if (type === "all") return evaluateConditions(c.conditions, context, "all");

    if (type === "day") return compare(number(context?.day, 0), c.op, number(c.value ?? c.day, 0));
    if (type === "dayAtLeast") return number(context?.day, 0) >= number(c.day ?? c.value, 0);
    if (type === "dayBefore") return number(context?.day, 0) < number(c.day ?? c.value, 0);
    if (type === "dayOfWeek" || type === "weekday") {
      const value = string(c.value ?? c.weekday).toLowerCase();
      return string(context?.weekday).toLowerCase() === value;
    }
    if (type === "season") return string(context?.season).toLowerCase() === string(c.value ?? c.season).toLowerCase();
    if (type === "timeRange") return hourInRange(context?.hour, c.start, c.end);
    if (type === "flag") return compare(flag(context, c.key || c.flag), c.op, c.value === undefined ? true : c.value);
    if (type === "questState") {
      const current = quest(context, c.questId || c.id);
      return string(current?.state || "notStarted") === string(c.state || c.value || "active");
    }
    if (type === "canStartQuest" || type === "questAvailable") {
      const questId = c.questId || c.id;
      if (typeof context?.canStartQuest === "function") return context.canStartQuest(questId);
      const current = quest(context, questId);
      return !current || string(current?.state || "notStarted") === "notStarted";
    }
    if (type === "questDeadline") {
      const current = quest(context, c.questId || c.id);
      const deadlineDay = number(current?.deadlineDay, NaN);
      if (!Number.isFinite(deadlineDay)) return false;
      return compare(deadlineDay - number(context?.day, 0), c.op || "lte", number(c.daysRemaining ?? c.value, 0));
    }
    if (type === "hasItem") {
      const amount = Math.max(1, Math.floor(number(c.amount ?? c.count, 1)));
      return itemCount(context, c.itemId || c.item) >= amount;
    }
    if (type === "map") return string(context?.currentMapId) === string(c.mapId || c.id || c.value);
    if (type === "location") {
      const tile = context?.playerTile || {};
      if (c.mapId && string(context?.currentMapId) !== string(c.mapId)) return false;
      const radius = Math.max(0, number(c.radius, 0));
      const dx = number(tile.x, Infinity) - number(c.x, 0);
      const dy = number(tile.y, Infinity) - number(c.y, 0);
      return Math.hypot(dx, dy) <= radius;
    }
    return true;
  }

  function evaluateConditions(conditions, context, mode) {
    const list = asArray(conditions);
    if (!list.length) return true;
    return mode === "any"
      ? list.some((condition) => evaluateCondition(condition, context))
      : list.every((condition) => evaluateCondition(condition, context));
  }

  function applyEffect(effect, context) {
    const e = effect && typeof effect === "object" ? effect : {};
    if (!e.type) return null;
    if (typeof context?.applyEffect === "function") return context.applyEffect(clone(e));
    return null;
  }

  function applyEffects(effects, context) {
    return asArray(effects).map((effect) => applyEffect(effect, context)).filter((value) => value !== null && value !== undefined);
  }

  return {
    compare: compare,
    hourInRange: hourInRange,
    evaluateCondition: evaluateCondition,
    evaluateConditions: evaluateConditions,
    applyEffects: applyEffects,
  };
});
