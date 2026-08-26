// Validate cards and decks after schema normalization, returning structured
// diagnostics that the editor can attach to the relevant authoring fields.
(function initCardValidatorLib(root, factory) {
  const schema =
    typeof require === "function"
      ? require("./cardSchema")
      : root.KozEngine?.Card?.cardSchema;
  const cardModel =
    typeof require === "function"
      ? require("./cardModel")
      : root.KozEngine?.Card?.cardModel;
  const deckModel =
    typeof require === "function"
      ? require("./deckModel")
      : root.KozEngine?.Card?.deckModel;
  const api = factory(schema, cardModel, deckModel);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(
  typeof globalThis !== "undefined" ? globalThis : this,
  function createCardValidatorApi(cardSchema, cardModel, deckModel) {
    const ERROR = "error";
    const WARNING = "warning";

    function asArray(value) {
      return Array.isArray(value) ? value : [];
    }

    function validateCardSystem(cardSystem) {
      const system = cardSchema.normalizeCardSystem(cardSystem);
      const problems = [];
      function duplicate(list, label) {
        const seen = new Set();
        asArray(list).forEach(function check(value) {
          if (seen.has(value))
            problems.push({
              severity: ERROR,
              category: "duplicate-id",
              message: `Duplicate ${label} "${value}".`,
            });
          seen.add(value);
        });
      }
      duplicate(system.types, "card type");
      duplicate(system.rarities, "rarity");
      duplicate(system.resources, "resource");
      duplicate(system.stats, "stat");
      if (
        system.deckRules.minCards &&
        system.deckRules.maxCards &&
        system.deckRules.minCards > system.deckRules.maxCards
      ) {
        problems.push({
          severity: ERROR,
          category: "invalid-rule",
          message:
            "deckRules.minCards cannot be greater than deckRules.maxCards.",
        });
      }
      return { system, problems };
    }

    function validateCard(card, cardSystem) {
      const system = cardSchema.normalizeCardSystem(cardSystem);
      const normalized = cardModel.normalizeCard(card, system);
      const problems = [];
      if (!normalized.id)
        problems.push(problem(ERROR, "missing-field", "Card id is required."));
      if (!normalized.name)
        problems.push(
          problem(
            ERROR,
            "missing-field",
            `Card "${normalized.id || "?"}" needs a name.`,
          ),
        );
      if (
        system.types.length &&
        normalized.type &&
        !system.types.includes(normalized.type)
      ) {
        problems.push(
          problem(
            ERROR,
            "unknown-type",
            `Card "${normalized.name}" uses unknown type "${normalized.type}".`,
          ),
        );
      }
      if (
        system.rarities.length &&
        normalized.rarity &&
        !system.rarities.includes(normalized.rarity)
      ) {
        problems.push(
          problem(
            ERROR,
            "unknown-rarity",
            `Card "${normalized.name}" uses unknown rarity "${normalized.rarity}".`,
          ),
        );
      }
      if (
        system.sets.length &&
        normalized.setId &&
        !system.sets.includes(normalized.setId)
      ) {
        problems.push(
          problem(
            WARNING,
            "unknown-set",
            `Card "${normalized.name}" uses unknown set "${normalized.setId}".`,
          ),
        );
      }
      checkNumberMap(
        problems,
        normalized.cost,
        system.resources,
        "resource",
        normalized.name,
      );
      checkNumberMap(
        problems,
        normalized.stats,
        system.stats,
        "stat",
        normalized.name,
      );
      asArray(normalized.effects).forEach(function checkEffect(effect) {
        if (
          system.effectTypes.length &&
          effect.action &&
          !system.effectTypes.includes(effect.action)
        ) {
          problems.push(
            problem(
              WARNING,
              "unknown-effect",
              `Card "${normalized.name}" uses unknown effect "${effect.action}".`,
            ),
          );
        }
      });
      return { card: normalized, problems };
    }

    function validateDeck(deck, cards, cardSystem) {
      const system = cardSchema.normalizeCardSystem(cardSystem);
      const normalized = deckModel.normalizeDeck(deck);
      const rules = system.deckRules || {};
      const cardIndex = cardModel.indexCards(cards);
      const problems = [];
      const size = deckModel.deckSize(normalized);
      if (rules.minCards && size < rules.minCards)
        problems.push(
          problem(
            ERROR,
            "deck-size",
            `Deck "${normalized.name}" has ${size} cards; minimum is ${rules.minCards}.`,
          ),
        );
      if (rules.maxCards && size > rules.maxCards)
        problems.push(
          problem(
            ERROR,
            "deck-size",
            `Deck "${normalized.name}" has ${size} cards; maximum is ${rules.maxCards}.`,
          ),
        );
      asArray(normalized.cards).forEach(function checkEntry(entry) {
        const card = cardIndex.get(entry.cardId);
        if (!card) {
          problems.push(
            problem(
              ERROR,
              "missing-card",
              `Deck "${normalized.name}" references missing card "${entry.cardId}".`,
            ),
          );
          return;
        }
        if (rules.maxCopies && entry.count > rules.maxCopies) {
          problems.push(
            problem(
              ERROR,
              "copy-limit",
              `Deck "${normalized.name}" has ${entry.count} copies of "${card.name}"; maximum is ${rules.maxCopies}.`,
            ),
          );
        }
        if (
          rules.allowedTypes.length &&
          card.type &&
          !rules.allowedTypes.includes(card.type)
        ) {
          problems.push(
            problem(
              ERROR,
              "invalid-card-type",
              `Deck "${normalized.name}" includes type "${card.type}", which is not allowed.`,
            ),
          );
        }
        if (rules.bannedCardIds.includes(entry.cardId)) {
          problems.push(
            problem(
              ERROR,
              "banned-card",
              `Deck "${normalized.name}" includes banned card "${card.name}".`,
            ),
          );
        }
      });
      rules.requiredTags.forEach(function checkRequired(tag) {
        const hasTag = asArray(normalized.cards).some(
          function includesTag(entry) {
            const card = cardIndex.get(entry.cardId);
            return asArray(card && card.tags).includes(tag);
          },
        );
        if (!hasTag)
          problems.push(
            problem(
              ERROR,
              "missing-required-tag",
              `Deck "${normalized.name}" needs at least one card tagged "${tag}".`,
            ),
          );
      });
      if (rules.sideboardMaxCards) {
        const sideboardSize = asArray(normalized.sideboard).reduce(
          (total, entry) => total + (Number(entry.count) || 0),
          0,
        );
        if (sideboardSize > rules.sideboardMaxCards) {
          problems.push(
            problem(
              ERROR,
              "sideboard-size",
              `Deck "${normalized.name}" sideboard has ${sideboardSize} cards; maximum is ${rules.sideboardMaxCards}.`,
            ),
          );
        }
      }
      return { deck: normalized, problems };
    }

    function validateCardContent(content) {
      const source = content && typeof content === "object" ? content : {};
      const systemResult = validateCardSystem(source.cardSystem || {});
      const system = systemResult.system;
      const cards = asArray(source.cards).map((card) =>
        cardModel.normalizeCard(card, system),
      );
      const decks = asArray(source.decks || source.deckTemplates).map(
        deckModel.normalizeDeck,
      );
      const problems = systemResult.problems.slice();
      const seenCards = new Set();
      cards.forEach(function checkCard(card) {
        if (seenCards.has(card.id))
          problems.push(
            problem(ERROR, "duplicate-id", `Duplicate card id "${card.id}".`, {
              tab: "card",
              id: card.id,
            }),
          );
        seenCards.add(card.id);
        validateCard(card, system).problems.forEach((p) =>
          problems.push(withTarget(p, { tab: "card", id: card.id })),
        );
      });
      const seenDecks = new Set();
      decks.forEach(function checkDeck(deck) {
        if (seenDecks.has(deck.id))
          problems.push(
            problem(ERROR, "duplicate-id", `Duplicate deck id "${deck.id}".`, {
              tab: "card",
              id: deck.id,
            }),
          );
        seenDecks.add(deck.id);
        validateDeck(deck, cards, system).problems.forEach((p) =>
          problems.push(withTarget(p, { tab: "card", id: deck.id })),
        );
      });
      return {
        cards,
        decks,
        system,
        problems,
        counts: problems.reduce(
          function count(acc, p) {
            acc[p.severity] = (acc[p.severity] || 0) + 1;
            return acc;
          },
          { error: 0, warning: 0 },
        ),
      };
    }

    function checkNumberMap(problems, value, knownKeys, label, cardName) {
      if (!knownKeys.length) return;
      Object.keys(value || {}).forEach(function checkKey(key) {
        if (!knownKeys.includes(key))
          problems.push(
            problem(
              WARNING,
              "unknown-field",
              `Card "${cardName}" uses unknown ${label} "${key}".`,
            ),
          );
      });
    }

    function problem(severity, category, message, target) {
      return { severity, category, message, target: target || null };
    }

    function withTarget(p, target) {
      return Object.assign({}, p, { target: p.target || target });
    }

    return {
      ERROR: ERROR,
      WARNING: WARNING,
      validateCardSystem: validateCardSystem,
      validateCard: validateCard,
      validateDeck: validateDeck,
      validateCardContent: validateCardContent,
    };
  },
);
