(function initRuleSchemaLib(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function createRuleSchemaApi() {
  /**
   * Rule schema — the authorable condition types, their fields, defaults, and
   * a plain-English description for each. Mirrors exactly what
   * Events/ruleEngine.js evaluates; nothing here is invented. Pure and
   * dependency-free so the editor, the Problems panel, and tests can share it.
   */

  const OPERATORS = [
    { value: "eq", label: "is" },
    { value: "ne", label: "is not" },
    { value: "gt", label: ">" },
    { value: "gte", label: ">=" },
    { value: "lt", label: "<" },
    { value: "lte", label: "<=" },
  ];

  const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  const SEASONS = ["winter", "spring", "summer", "fall"];
  const QUEST_STATES = ["notStarted", "active", "complete", "failed"];

  // Field kinds the editor knows how to render:
  //   number | text | select | operator | quest | item | level | weekday | season | questState
  const TYPES = [
    {
      type: "dayAtLeast", label: "Day is at least",
      fields: [{ key: "day", kind: "number", label: "Day", min: 0, default: 1 }],
      describe: (c) => `Day >= ${num(c.day ?? c.value, 1)}`,
    },
    {
      type: "dayBefore", label: "Day is before",
      fields: [{ key: "day", kind: "number", label: "Day", min: 0, default: 5 }],
      describe: (c) => `Day < ${num(c.day ?? c.value, 5)}`,
    },
    {
      type: "day", label: "Day compared to",
      fields: [
        { key: "op", kind: "operator", label: "Operator", default: "gte" },
        { key: "value", kind: "number", label: "Day", min: 0, default: 1 },
      ],
      describe: (c) => `Day ${opLabel(c.op)} ${num(c.value ?? c.day, 1)}`,
    },
    {
      type: "dayOfWeek", label: "Day of week is",
      fields: [{ key: "value", kind: "weekday", label: "Weekday", default: "monday" }],
      describe: (c) => `Weekday is ${str(c.value ?? c.weekday, "monday")}`,
    },
    {
      type: "season", label: "Season is",
      fields: [{ key: "value", kind: "season", label: "Season", default: "spring" }],
      describe: (c) => `Season is ${str(c.value ?? c.season, "spring")}`,
    },
    {
      type: "timeRange", label: "Time is between",
      fields: [
        { key: "start", kind: "number", label: "From (hour)", min: 0, max: 24, default: 18 },
        { key: "end", kind: "number", label: "To (hour)", min: 0, max: 24, default: 22 },
      ],
      describe: (c) => `Time is between ${pad(c.start, 0)}:00 and ${pad(c.end, 24)}:00`,
    },
    {
      type: "flag", label: "Story flag",
      fields: [
        { key: "key", kind: "text", label: "Flag", default: "" },
        { key: "op", kind: "operator", label: "Operator", default: "eq" },
        { key: "value", kind: "text", label: "Value", default: true },
      ],
      describe: (c) => `Flag "${str(c.key ?? c.flag, "?")}" ${opLabel(c.op)} ${fmtValue(c.value === undefined ? true : c.value)}`,
    },
    {
      type: "questState", label: "Quest state is",
      fields: [
        { key: "questId", kind: "quest", label: "Quest", default: "" },
        { key: "state", kind: "questState", label: "State", default: "active" },
      ],
      describe: (c, ctx) => `Quest ${questName(c.questId ?? c.id, ctx)} is ${str(c.state ?? c.value, "active")}`,
    },
    {
      type: "canStartQuest", label: "Quest can be started",
      fields: [{ key: "questId", kind: "quest", label: "Quest", default: "" }],
      describe: (c, ctx) => `Quest ${questName(c.questId ?? c.id, ctx)} can be started`,
    },
    {
      type: "questDeadline", label: "Quest days remaining",
      fields: [
        { key: "questId", kind: "quest", label: "Quest", default: "" },
        { key: "op", kind: "operator", label: "Operator", default: "lte" },
        { key: "daysRemaining", kind: "number", label: "Days", min: 0, default: 1 },
      ],
      describe: (c, ctx) => `Quest ${questName(c.questId ?? c.id, ctx)} has ${opLabel(c.op || "lte")} ${num(c.daysRemaining ?? c.value, 1)} day(s) left`,
    },
    {
      type: "hasItem", label: "Player has item",
      fields: [
        { key: "itemId", kind: "item", label: "Item", default: "" },
        { key: "amount", kind: "number", label: "Amount", min: 1, default: 1 },
      ],
      describe: (c, ctx) => `Player has ${Math.max(1, num(c.amount ?? c.count, 1))} ${itemName(c.itemId ?? c.item, ctx)}`,
    },
    {
      type: "map", label: "Player is on level",
      fields: [{ key: "mapId", kind: "level", label: "Level", default: "" }],
      describe: (c, ctx) => `Player is on level ${levelName(c.mapId ?? c.id ?? c.value, ctx)}`,
    },
    {
      type: "location", label: "Player is near tile",
      fields: [
        { key: "mapId", kind: "level", label: "Level", default: "" },
        { key: "x", kind: "number", label: "Tile X", min: 0, default: 0 },
        { key: "y", kind: "number", label: "Tile Y", min: 0, default: 0 },
        { key: "radius", kind: "number", label: "Radius", min: 0, default: 1 },
      ],
      describe: (c, ctx) => `Player is within ${num(c.radius, 0)} tiles of ${num(c.x, 0)},${num(c.y, 0)} on ${levelName(c.mapId, ctx)}`,
    },
  ];

  const BY_TYPE = new Map(TYPES.map((entry) => [entry.type, entry]));
  // Aliases the rule engine accepts for the same behaviour.
  const ALIASES = { weekday: "dayOfWeek", questAvailable: "canStartQuest", kind: "type" };

  function num(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }
  function str(value, fallback) {
    const s = String(value == null ? "" : value).trim();
    return s || fallback;
  }
  function pad(value, fallback) {
    return String(num(value, fallback)).padStart(2, "0");
  }
  function fmtValue(value) {
    if (value === true) return "true";
    if (value === false) return "false";
    return `"${value}"`;
  }
  function opLabel(op) {
    const found = OPERATORS.find((entry) => entry.value === (op || "eq"));
    return found ? found.label : String(op);
  }
  function lookupName(id, list, fallbackLabel) {
    const key = str(id, "");
    if (!key) return `"${fallbackLabel}"`;
    const match = (list || []).find((entry) => entry && entry.id === key);
    return match && match.name ? `"${match.name}"` : `"${key}"`;
  }
  function questName(id, ctx) { return lookupName(id, ctx && ctx.quests, "?"); }
  function itemName(id, ctx) { return lookupName(id, ctx && ctx.items, "?"); }
  function levelName(id, ctx) { return lookupName(id, ctx && ctx.levels, "?"); }

  /** Canonical type of a condition, resolving aliases. */
  function conditionType(condition) {
    const raw = condition && (condition.type || condition.kind);
    const key = str(raw, "");
    return ALIASES[key] || key;
  }

  /** The schema entry for a condition, or null when unsupported (e.g. nested all/any/not). */
  function schemaFor(condition) {
    return BY_TYPE.get(conditionType(condition)) || null;
  }

  function isGroup(condition) {
    return ["all", "any", "not"].includes(conditionType(condition));
  }

  /** Whether the visual builder can render this condition's fields. */
  function isSupported(condition) {
    return !!schemaFor(condition);
  }

  /** A new condition of `type` populated with its defaults. */
  function createCondition(type) {
    const schema = BY_TYPE.get(type);
    if (!schema) return { type: type };
    const condition = { type: type };
    schema.fields.forEach(function applyDefault(field) {
      condition[field.key] = field.default;
    });
    return condition;
  }

  /**
   * Plain-English description of a single condition.
   * @param {Object} condition
   * @param {Object} [ctx] - { quests, items, levels } arrays of {id,name} for nice labels.
   */
  function describeCondition(condition, ctx) {
    if (!condition || typeof condition !== "object") return "(empty rule)";
    const type = conditionType(condition);
    if (type === "not") return `NOT (${describeCondition(condition.condition, ctx)})`;
    if (type === "all" || type === "any") {
      const joiner = type === "all" ? " AND " : " OR ";
      const parts = (Array.isArray(condition.conditions) ? condition.conditions : []).map((sub) => describeCondition(sub, ctx));
      return parts.length ? `(${parts.join(joiner)})` : "(empty group)";
    }
    const schema = BY_TYPE.get(type);
    if (!schema) return `Unsupported rule "${type || "?"}"`;
    return schema.describe(condition, ctx || {});
  }

  /**
   * Plain-English summary of a whole rule set.
   * @param {Array} conditions
   * @param {"all"|"any"} mode
   */
  function describeConditions(conditions, mode, ctx) {
    const list = Array.isArray(conditions) ? conditions : [];
    if (!list.length) return "Always active — no rules.";
    const joiner = mode === "any" ? " OR " : " AND ";
    return list.map((condition) => describeCondition(condition, ctx)).join(joiner) + ".";
  }

  /** Reference problems in a rule set: unknown types and dangling quest/item/level ids. */
  function validateConditions(conditions, ctx) {
    const problems = [];
    const known = ctx || {};
    const has = (list, id) => (list || []).some((entry) => entry && entry.id === id);

    (Array.isArray(conditions) ? conditions : []).forEach(function check(condition) {
      const type = conditionType(condition);
      if (isGroup(condition)) {
        const sub = type === "not" ? [condition.condition] : condition.conditions;
        problems.push(...validateConditions(sub, ctx));
        return;
      }
      if (!BY_TYPE.has(type)) {
        problems.push(`Unknown rule type "${type || "(missing)"}".`);
        return;
      }
      const questId = condition.questId || condition.id;
      if (["questState", "canStartQuest", "questDeadline"].includes(type)) {
        if (!str(questId, "")) problems.push(`Rule "${type}" has no quest selected.`);
        else if (known.quests && !has(known.quests, questId)) problems.push(`Rule "${type}" references missing quest "${questId}".`);
      }
      if (type === "hasItem") {
        const itemId = condition.itemId || condition.item;
        if (!str(itemId, "")) problems.push('Rule "hasItem" has no item selected.');
        else if (known.items && !has(known.items, itemId)) problems.push(`Rule "hasItem" references missing item "${itemId}".`);
      }
      if (type === "map" || type === "location") {
        const mapId = condition.mapId || (type === "map" ? (condition.id || condition.value) : null);
        if (mapId && known.levels && !has(known.levels, mapId)) problems.push(`Rule "${type}" references missing level "${mapId}".`);
      }
      if (type === "flag" && !str(condition.key || condition.flag, "")) problems.push('Rule "flag" has no flag name.');
    });
    return problems;
  }

  return {
    TYPES: TYPES,
    OPERATORS: OPERATORS,
    WEEKDAYS: WEEKDAYS,
    SEASONS: SEASONS,
    QUEST_STATES: QUEST_STATES,
    conditionType: conditionType,
    schemaFor: schemaFor,
    isGroup: isGroup,
    isSupported: isSupported,
    createCondition: createCondition,
    describeCondition: describeCondition,
    describeConditions: describeConditions,
    validateConditions: validateConditions,
  };
});
