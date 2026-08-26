// Deck construction and mutation helpers used by both the editor and runtime.
// Inputs are normalized at the boundary to keep callers free of schema checks.
(function initDeckModelLib(root, factory) {
  const schema =
    typeof require === "function"
      ? require("./cardSchema")
      : root.KozEngine?.Card?.cardSchema;
  const api = factory(schema);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(
  typeof globalThis !== "undefined" ? globalThis : this,
  function createDeckModelApi(cardSchema) {
    function clone(value) {
      return value === undefined
        ? undefined
        : JSON.parse(JSON.stringify(value));
    }

    function asArray(value) {
      return Array.isArray(value) ? value : [];
    }

    function cleanId(value, fallback) {
      return cardSchema && cardSchema.cleanId
        ? cardSchema.cleanId(value, fallback)
        : String(value || fallback || "").trim();
    }

    function normalizeDeckEntry(entry) {
      const source = entry && typeof entry === "object" ? entry : {};
      return {
        cardId: cleanId(source.cardId || source.id, ""),
        count: Math.max(
          0,
          Math.floor(Number(source.count || source.quantity)) || 0,
        ),
      };
    }

    function normalizeEntries(entries) {
      const counts = new Map();
      asArray(entries)
        .map(normalizeDeckEntry)
        .forEach(function add(entry) {
          if (!entry.cardId || entry.count <= 0) return;
          counts.set(
            entry.cardId,
            (counts.get(entry.cardId) || 0) + entry.count,
          );
        });
      return Array.from(counts, ([cardId, count]) => ({ cardId, count }));
    }

    function normalizeDeck(deck) {
      const source = deck && typeof deck === "object" ? deck : {};
      const name = String(source.name || "New Deck").trim() || "New Deck";
      return {
        schemaVersion: Number.isInteger(source.schemaVersion)
          ? source.schemaVersion
          : 1,
        id: cleanId(source.id, cleanId(name, "deck")),
        name: name,
        formatId: source.formatId
          ? cleanId(source.formatId, String(source.formatId))
          : "",
        ownerId: source.ownerId
          ? cleanId(source.ownerId, String(source.ownerId))
          : "",
        cards: normalizeEntries(source.cards),
        sideboard: normalizeEntries(source.sideboard),
        tags: cardSchema?.normalizeStringList
          ? cardSchema.normalizeStringList(source.tags)
          : asArray(source.tags).map(String),
        meta: clone(
          source.meta && typeof source.meta === "object" ? source.meta : {},
        ),
      };
    }

    function deckSize(deck) {
      return asArray(deck && deck.cards).reduce(
        (total, entry) =>
          total + Math.max(0, Math.floor(Number(entry.count)) || 0),
        0,
      );
    }

    function cardCount(deck, cardId) {
      return asArray(deck && deck.cards)
        .filter((entry) => entry && entry.cardId === cardId)
        .reduce(
          (total, entry) =>
            total + Math.max(0, Math.floor(Number(entry.count)) || 0),
          0,
        );
    }

    function addCard(deck, cardId, count) {
      const next = normalizeDeck(deck);
      const id = cleanId(cardId, "");
      const delta = Math.floor(Number(count)) || 1;
      if (!id || delta === 0) return next;
      const found = next.cards.find((entry) => entry.cardId === id);
      if (found) found.count = Math.max(0, found.count + delta);
      else if (delta > 0) next.cards.push({ cardId: id, count: delta });
      next.cards = normalizeEntries(next.cards);
      return next;
    }

    return {
      normalizeDeckEntry: normalizeDeckEntry,
      normalizeDeck: normalizeDeck,
      deckSize: deckSize,
      cardCount: cardCount,
      addCard: addCard,
    };
  },
);
