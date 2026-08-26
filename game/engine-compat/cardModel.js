// Temporary card-state adapter used until this API ships in koz-engine-lib.
// The UMD boundary supports both Node tests and the browser compatibility bundle.
(function initCardModelLib(root, factory) {
  const schema =
    typeof require === "function"
      ? require("./cardSchema")
      : root.KozEngine?.Card?.cardSchema;
  const api = factory(schema);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(
  typeof globalThis !== "undefined" ? globalThis : this,
  function createCardModelApi(cardSchema) {
    function clone(value) {
      return value === undefined
        ? undefined
        : JSON.parse(JSON.stringify(value));
    }

    function asArray(value) {
      return Array.isArray(value) ? value : [];
    }

    function objectMap(value, transform) {
      const source =
        value && typeof value === "object" && !Array.isArray(value)
          ? value
          : {};
      return Object.fromEntries(
        Object.entries(source).map(transform).filter(Boolean),
      );
    }

    function cleanId(value, fallback) {
      return cardSchema && cardSchema.cleanId
        ? cardSchema.cleanId(value, fallback)
        : String(value || fallback || "").trim();
    }

    function normalizeNumberMap(value, keys) {
      const allowed = new Set(asArray(keys));
      return objectMap(value, function normalize(entry) {
        const key = String(entry[0] || "").trim();
        if (!key || (allowed.size && !allowed.has(key))) return null;
        const number = Number(entry[1]);
        return [key, Number.isFinite(number) ? number : 0];
      });
    }

    function normalizeEffects(effects) {
      return asArray(effects).map(function normalize(effect, index) {
        const source = effect && typeof effect === "object" ? effect : {};
        return Object.assign({}, clone(source), {
          id: cleanId(source.id, `effect-${index + 1}`),
          trigger: String(source.trigger || ""),
          action: String(source.action || source.type || ""),
        });
      });
    }

    function normalizeCard(card, cardSystem) {
      const system = cardSchema?.normalizeCardSystem
        ? cardSchema.normalizeCardSystem(cardSystem)
        : cardSystem || {};
      const source = card && typeof card === "object" ? card : {};
      const name = String(source.name || "New Card").trim() || "New Card";
      const id = cleanId(source.id, cleanId(name, "card"));
      return {
        schemaVersion: Number.isInteger(source.schemaVersion)
          ? source.schemaVersion
          : 1,
        id: id,
        name: name,
        setId: source.setId ? cleanId(source.setId, String(source.setId)) : "",
        type: String(source.type || ""),
        rarity: String(source.rarity || ""),
        cost: normalizeNumberMap(source.cost, system.resources),
        stats: normalizeNumberMap(source.stats, system.stats),
        tags: cardSchema?.normalizeStringList
          ? cardSchema.normalizeStringList(source.tags)
          : asArray(source.tags).map(String),
        keywords: cardSchema?.normalizeStringList
          ? cardSchema.normalizeStringList(source.keywords)
          : asArray(source.keywords).map(String),
        art: String(source.art || ""),
        rulesText: String(source.rulesText || ""),
        effects: normalizeEffects(source.effects),
        fields: clone(
          source.fields && typeof source.fields === "object"
            ? source.fields
            : {},
        ),
        meta: clone(
          source.meta && typeof source.meta === "object" ? source.meta : {},
        ),
      };
    }

    function createCard(options, cardSystem) {
      return normalizeCard(options || {}, cardSystem);
    }

    function cardText(card) {
      const source = card || {};
      return [
        source.id,
        source.name,
        source.type,
        source.rarity,
        source.setId,
        source.rulesText,
        asArray(source.tags).join(" "),
        asArray(source.keywords).join(" "),
      ]
        .join(" ")
        .toLowerCase();
    }

    function searchCards(cards, query, filters) {
      const q = String(query || "")
        .trim()
        .toLowerCase();
      const f = filters && typeof filters === "object" ? filters : {};
      return asArray(cards).filter(function matches(card) {
        if (q && !cardText(card).includes(q)) return false;
        if (f.type && card.type !== f.type) return false;
        if (f.rarity && card.rarity !== f.rarity) return false;
        if (f.setId && card.setId !== f.setId) return false;
        if (f.tag && !asArray(card.tags).includes(f.tag)) return false;
        if (f.keyword && !asArray(card.keywords).includes(f.keyword))
          return false;
        return true;
      });
    }

    function indexCards(cards) {
      return new Map(
        asArray(cards)
          .filter((card) => card && card.id)
          .map((card) => [card.id, card]),
      );
    }

    return {
      normalizeCard: normalizeCard,
      createCard: createCard,
      searchCards: searchCards,
      indexCards: indexCards,
    };
  },
);
