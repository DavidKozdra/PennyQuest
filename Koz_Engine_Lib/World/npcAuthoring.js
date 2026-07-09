(function initNpcAuthoringLib(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function createNpcAuthoringApi() {
  function clone(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function cleanId(value, fallback) {
    const id = String(value || "").trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-");
    return id || fallback;
  }

  function finiteNumber(value, fallback) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }

  function normalizeRoute(route) {
    return (Array.isArray(route) ? route : []).map(function normalizePoint(point) {
      return {
        x: Math.floor(finiteNumber(point && point.x, 0)),
        y: Math.floor(finiteNumber(point && point.y, 0)),
      };
    });
  }

  function createNpcDefinition(options) {
    const source = options && typeof options === "object" ? options : {};
    const name = String(source.name || "New NPC").trim() || "New NPC";
    return {
      schemaVersion: 1,
      id: cleanId(source.id, cleanId(name, "npc")),
      name: name,
      sprite: String(source.sprite || "hero"),
      portrait: source.portrait ? String(source.portrait) : null,
      x: Math.floor(finiteNumber(source.x, 0)),
      y: Math.floor(finiteNumber(source.y, 0)),
      direction: ["up", "down", "left", "right"].includes(source.direction) ? source.direction : "down",
      color: /^#[0-9a-f]{6}$/i.test(source.color) ? source.color : "#caa350",
      dialogueId: source.dialogueId ? cleanId(source.dialogueId, null) : null,
      route: normalizeRoute(source.route),
      schedule: {
        start: finiteNumber(source.schedule && source.schedule.start, 0),
        end: finiteNumber(source.schedule && source.schedule.end, 24),
      },
      availability: source.availability && typeof source.availability === "object" ? clone(source.availability) : { mode: "all", conditions: [] },
      conditions: Array.isArray(source.conditions) ? clone(source.conditions) : [],
      dialogueRoutes: Array.isArray(source.dialogueRoutes) ? clone(source.dialogueRoutes) : [],
      lines: Array.isArray(source.lines) ? source.lines.map(String) : [],
      tags: Array.isArray(source.tags) ? source.tags.map(String) : [],
      meta: source.meta && typeof source.meta === "object" ? clone(source.meta) : {},
    };
  }

  function validateNpcDefinition(npc) {
    const errors = [];
    if (!npc || typeof npc !== "object") return { valid: false, errors: ["NPC definition is required."] };
    if (!String(npc.id || "").trim()) errors.push("NPC id is required.");
    if (!String(npc.name || "").trim()) errors.push("NPC name is required.");
    if (!Number.isFinite(Number(npc.x)) || !Number.isFinite(Number(npc.y))) errors.push("NPC position must be numeric.");
    if (!Array.isArray(npc.route)) errors.push("NPC route must be an array.");
    if (npc.dialogueRoutes && !Array.isArray(npc.dialogueRoutes)) errors.push("NPC dialogue routes must be an array.");
    (Array.isArray(npc.dialogueRoutes) ? npc.dialogueRoutes : []).forEach(function validateRoute(route, index) {
      if (!route || typeof route !== "object") errors.push(`Dialogue route ${index + 1} must be an object.`);
      else if (!String(route.dialogueId || "").trim()) errors.push(`Dialogue route "${route.name || route.id || index + 1}" needs a dialogue graph.`);
    });
    const start = Number(npc.schedule && npc.schedule.start);
    const end = Number(npc.schedule && npc.schedule.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > 24 || end < 0 || end > 24) {
      errors.push("NPC schedule must use hours from 0 through 24.");
    }
    return { valid: errors.length === 0, errors: errors };
  }

  function npcToWorldElement(npc) {
    const definition = createNpcDefinition(npc);
    return {
      kind: "npc",
      x: definition.x,
      y: definition.y,
      npc: definition,
    };
  }

  function worldElementToNpc(element) {
    if (!element || element.kind !== "npc") return null;
    return createNpcDefinition(Object.assign({}, element.npc || {}, {
      x: element.x,
      y: element.y,
    }));
  }

  return {
    createNpcDefinition: createNpcDefinition,
    validateNpcDefinition: validateNpcDefinition,
    npcToWorldElement: npcToWorldElement,
    worldElementToNpc: worldElementToNpc,
  };
});
