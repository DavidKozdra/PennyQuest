// Minimal immutable collection operations missing from the published engine.
// The UMD wrapper keeps the compatibility layer consumable by Node and browsers.
(function initCollectionModelLib(root, factory) {
  const schema =
    typeof require === "function"
      ? require("./cardSchema")
      : root.KozEngine?.Card?.cardSchema;
  const api = factory(schema);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(
  typeof globalThis !== "undefined" ? globalThis : this,
  function createCollectionModelApi(cardSchema) {
    function asArray(value) {
      return Array.isArray(value) ? value : [];
    }

    function cleanId(value, fallback) {
      return cardSchema && cardSchema.cleanId
        ? cardSchema.cleanId(value, fallback)
        : String(value || fallback || "").trim();
    }

    function normalizeCollection(value) {
      const source = value && typeof value === "object" ? value : {};
      const entries = source.cards || source.entries || [];
      const cards = {};
      if (Array.isArray(entries)) {
        entries.forEach(function fromEntry(entry) {
          const id = cleanId(entry && (entry.cardId || entry.id), "");
          const count = Math.max(
            0,
            Math.floor(Number(entry && (entry.count || entry.quantity))) || 0,
          );
          if (id && count) cards[id] = (cards[id] || 0) + count;
        });
      } else if (entries && typeof entries === "object") {
        Object.entries(entries).forEach(function fromMap(entry) {
          const id = cleanId(entry[0], "");
          const count = Math.max(0, Math.floor(Number(entry[1])) || 0);
          if (id && count) cards[id] = count;
        });
      }
      return {
        schemaVersion: Number.isInteger(source.schemaVersion)
          ? source.schemaVersion
          : 1,
        ownerId: source.ownerId
          ? cleanId(source.ownerId, String(source.ownerId))
          : "",
        cards: cards,
        meta:
          source.meta && typeof source.meta === "object"
            ? JSON.parse(JSON.stringify(source.meta))
            : {},
      };
    }

    function count(collection, cardId) {
      const normalized = normalizeCollection(collection);
      return Math.max(
        0,
        Math.floor(Number(normalized.cards[cleanId(cardId, "")])) || 0,
      );
    }

    function hasCards(collection, entries) {
      const normalized = normalizeCollection(collection);
      return asArray(entries).every(function has(entry) {
        const id = cleanId(entry && (entry.cardId || entry.id), "");
        const need = Math.max(
          1,
          Math.floor(Number(entry && (entry.count || entry.quantity))) || 1,
        );
        return id && (normalized.cards[id] || 0) >= need;
      });
    }

    function applyDelta(collection, entries) {
      const next = normalizeCollection(collection);
      asArray(entries).forEach(function apply(entry) {
        const id = cleanId(entry && (entry.cardId || entry.id), "");
        const delta =
          Math.floor(Number(entry && (entry.count ?? entry.quantity))) || 0;
        if (!id || !delta) return;
        next.cards[id] = Math.max(0, (next.cards[id] || 0) + delta);
        if (!next.cards[id]) delete next.cards[id];
      });
      return next;
    }

    return {
      normalizeCollection: normalizeCollection,
      count: count,
      hasCards: hasCards,
      applyDelta: applyDelta,
    };
  },
);
