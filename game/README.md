# Game source layout

`game.js` is now a generated browser entry point. The source of truth lives in
the focused files in this directory and their order is declared in
`manifest.json`.

The project intentionally keeps a classic-script artifact for now:

- `tools/build-engine.js` bundles the installed Koz Engine package into the
  browser global loaded before `game.js`.
- The Jest harness executes that shipped entry synchronously in jsdom.
- The source modules share one closure after composition, so this reorganization
  changes file ownership without changing game behavior or save compatibility.

## Editing workflow

1. Edit the module that owns the behavior.
2. Run `npm run build:game` to regenerate `game.js`; run
   `npm run build:engine` after engine dependency or compatibility changes.
3. Run `npm test` and `npm run build` before committing.

`npm test` regenerates the entry automatically. `npm run check:game` verifies
that the generated file is current without writing it.

## Ownership boundaries

| Directory | Responsibility |
| --- | --- |
| `00-runtime/` | Browser boot, engine bridge, frame loop, and input |
| `10-config/` | Static data and gameplay definitions |
| `20-domain/` | Rules and calculations for pennies, items, and progression |
| `30-state/` | Mutable state plus save/load normalization |
| `40-runtime/` | Audio and analytics integrations |
| `50-visuals/` | Particles, icons, and pack-opening sprites |
| `60-ui/` | Shared UI helpers and one source file per screen/overlay |
| `70-systems/` | Cross-domain actions such as pack opening and day resolution |
| `engine-compat/` | Temporary host fixes for behavior absent from the installed engine release |

The numbered prefixes communicate the intended dependency direction. Add new
code to the narrowest responsible module; do not add new gameplay features to
the generated `game.js`.
