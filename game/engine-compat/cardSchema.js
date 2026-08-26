// Canonical card/deck shape normalizers shared by authoring and runtime code.
// Keep this module dependency-free so it remains usable in Node and browsers.
(function initCardSchemaLib(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(
  typeof globalThis !== "undefined" ? globalThis : this,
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
        requiredTags: [],
      },
      fields: {},
    });

    function clone(value) {
      return value === undefined
        ? undefined
        : JSON.parse(JSON.stringify(value));
    }

    function asArray(value) {
      return Array.isArray(value) ? value : [];
    }

    function cleanId(value, fallback) {
      const id = String(value == null ? "" : value)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "");
      return id || fallback;
    }

    function normalizeStringList(value) {
      return Array.from(
        new Set(
          asArray(value)
            .map((entry) => String(entry || "").trim())
            .filter(Boolean),
        ),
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
          Math.floor(Number(source.sideboardMaxCards)) || 0,
        ),
        allowedTypes: normalizeStringList(source.allowedTypes),
        bannedCardIds: normalizeStringList(source.bannedCardIds).map((id) =>
          cleanId(id, id),
        ),
        requiredTags: normalizeStringList(source.requiredTags),
      };
    }

    function normalizeFieldDefinitions(fields) {
      const source =
        fields && typeof fields === "object" && !Array.isArray(fields)
          ? fields
          : {};
      return Object.fromEntries(
        Object.entries(source)
          .map(function normalizeEntry(entry) {
            const key = String(entry[0] || "").trim();
            const field =
              entry[1] && typeof entry[1] === "object" ? entry[1] : {};
            return [
              key,
              {
                kind: String(field.kind || "text"),
                label: String(field.label || key),
                required: field.required === true,
                default: clone(field.default),
                options: normalizeStringList(field.options),
                min: Number.isFinite(Number(field.min))
                  ? Number(field.min)
                  : null,
                max: Number.isFinite(Number(field.max))
                  ? Number(field.max)
                  : null,
              },
            ];
          })
          .filter((entry) => entry[0]),
      );
    }

    function normalizeCardSystem(value) {
      const source =
        value && typeof value === "object" && !Array.isArray(value)
          ? value
          : {};
      const system = {
        schemaVersion: Number.isInteger(source.schemaVersion)
          ? source.schemaVersion
          : CURRENT_VERSION,
        types: normalizeStringList(source.types),
        rarities: normalizeStringList(source.rarities),
        sets: normalizeStringList(source.sets),
        resources: normalizeStringList(source.resources),
        stats: normalizeStringList(source.stats),
        zones: normalizeStringList(source.zones).length
          ? normalizeStringList(source.zones)
          : clone(DEFAULT_CARD_SYSTEM.zones),
        keywords: normalizeStringList(source.keywords),
        effectTypes: normalizeStringList(source.effectTypes),
        deckRules: normalizeDeckRules(source.deckRules),
        fields: normalizeFieldDefinitions(source.fields),
      };
      return system;
    }

    function createBlankCardSystem(overrides) {
      return normalizeCardSystem(
        Object.assign({}, clone(DEFAULT_CARD_SYSTEM), overrides || {}),
      );
    }

    return {
      CURRENT_VERSION: CURRENT_VERSION,
      DEFAULT_CARD_SYSTEM: DEFAULT_CARD_SYSTEM,
      cleanId: cleanId,
      normalizeStringList: normalizeStringList,
      normalizeDeckRules: normalizeDeckRules,
      normalizeFieldDefinitions: normalizeFieldDefinitions,
      normalizeCardSystem: normalizeCardSystem,
      createBlankCardSystem: createBlankCardSystem,
    };
  },
);
