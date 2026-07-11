# Card

Generic card-system primitives for games that need cards, decks, collections,
and editor validation without hardcoding a specific card game.

This folder deliberately does **not** define card types, factions, resources,
rarities, combat rules, or win conditions. A host game supplies those through a
`cardSystem` content block; Koz normalizes, searches, and validates the data.

## Modules

- `cardSchema.js`: project-owned card-system vocabulary and deck-rule defaults.
- `cardModel.js`: card normalization, indexing, and search helpers.
- `deckModel.js`: deck normalization, card counting, and deck edits.
- `collectionModel.js`: owned-card collection math.
- `cardValidator.js`: card-system, card, deck, and full-content validation.

## Content Shape

```json
{
  "cardSystem": {
    "types": ["unit", "tactic"],
    "rarities": ["common", "rare"],
    "resources": ["focus"],
    "stats": ["power"],
    "effectTypes": ["draw"],
    "deckRules": { "minCards": 20, "maxCards": 30, "maxCopies": 3 }
  },
  "cards": [],
  "decks": []
}
```

The field names above are examples. The game owns the vocabulary and runtime
meaning; the engine owns the reusable content mechanics.
