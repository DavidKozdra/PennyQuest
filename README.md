# Raymond's Penny Quest

A browser incremental game about cracking rolls of pennies, grading the copper, and
building an increasingly unhinged coin empire under the watchful eye of Raymond the bear.
Buy $0.50 bank rolls, crack them for grades, marks, key dates, and the occasional red
penny; sell into a drifting "copper hype" market; pay Raymond his weekly rent; and reinvest
into printers, factories, mines, and a hired crew.

Built on the published **Koz Engine Lib** npm package.
No image assets for gameplay — coins, icons, and effects are all drawn or sprite-sheeted at build time.

![Cracking rolls at Raymond's folding table](docs/screenshots/counter.png)

## Running the game

Install dependencies and build the browser artifacts once, then serve the static site:

```sh
npm install
npm run build:engine
python3 -m http.server 8000
# then open http://localhost:8000/index.html
```

Any static file server works. Progress is saved to `localStorage`, so the same origin and
port will restore your run.

The production build is an offline-first PWA. Its service worker installs only after the
complete gameplay bundle—including local fonts, the engine bundle, the sorting puzzle, icons,
and music—is cached successfully. Run `npm run build` to stage that bundle in `dist/`; the
build automatically precaches every shipped file and derives a new cache version from those
files, so new assets require no service-worker edits and updates remain atomic.

## How it plays

- **Counter** — Raymond's folding table. Flip through pack types and **crack** them. Each
  crack costs energy; when you run out, **End Day**.
- **Collection** — every penny you've kept, filterable by key date / error / mint. Grades run
  from *Mint* down to *GOD DAMN IT GOD DAMN IT*.
  - **Albums** fill as visual coin books across Bronze, Silver, Gold, Complete, and Insane
    tiers. Their permanent odds/value rewards survive run resets.
  - **Pennypedia** is a permanent museum of missing silhouettes and exact variants, retaining
    first-found date, best grade/value, source pack, count, and Raymond lore.

  ![Collection grid](docs/screenshots/collection.png)

- **Items** — a six-slot editable Dollar wallet and a Charm collection. Wallet Dollars are
  worthless to Raymond but modify pack values, marks, and rolls; the Energy and Smudge Charms
  passively preserve excess energy and make Smudge Marks possible in every week.

- **Shop** — upgrades (magnifier, gloves, grader contact, copper radar), energy drinks,
  printers, and the higher-tier empire buildings as they unlock. Its **Gumball Machine** costs
  5 MP per roll and can drop Charms, free pack bundles, Dollars, or nothing.

  ![Raymond's deals](docs/screenshots/shop.png)

- **Market** — the copper speculation index. Hype multiplies every find and drifts on a timer;
  you can spend on marketing (press releases, endorsements) to push it — with escalating cost
  and eventual blowback.

  ![Copper speculation market](docs/screenshots/market.png)

- **Crew** — hired workers (unlocks after week 2) who crack packs for you using pipe currency.
- **Debt** — Raymond's ledger. He collects weekly rent that doubles monthly. **Reset Run**
  keeps purchased Tree upgrades, red pennies, Pennypedia discoveries, and album tiers while
  resetting Copper Draft permits, the active collection, and machinery.
- **Raymond's Terms** — every run receives three clauses that can change pack prices and
  availability, weekly goals, drop odds, valuations, or copper-hype volatility.
- **Copper Draft** — choose one of three permits each week and stack them into a focused
  run build: error hunting, raw coins, red odds, energy, cheap packs, debt control, and more.
- **Pack Mastery** — every opened pack earns a permanent mastery point. Spend points on
  Rubber Bands, Boxes, Uber/Amazon automation, and the 10,000-point Copper God bulk opener;
  the original 10/50/250/1000 pack milestones still improve odds, value, and bank discounts.
- **Dollar Tree** — permanent, mutually exclusive mastery branches that alter Gumball Dollar
  odds, distribute free marks, specialize Raymond/Smudge pennies, or permanently trade pack
  buying for five free triple-value CEO packs each day.
- **Copper Bucket** — collects a capped trickle of free pennies while the game is closed or
  backgrounded. Its permanent Tree branch upgrades collection speed and away-time capacity,
  and a return popup shows exactly what accrued.

  ![Raymond's ledger](docs/screenshots/debt.png)

- **Settings** — cash out red pennies, volume, UI scale, and accessibility toggles (reduced
  flashing / motion).

  ![Settings](docs/screenshots/settings.png)

Energy caps at 60 and rises with bedding upgrades. Weekly goals scale with the week number;
cash on hand does not raise the next quota. Much of the tuning (cost ratios, drop odds, unlock
weeks) lives as named constants at the top of the `PENNY CORE` block in [game.js](game.js).

## Project layout

| Path | What it is |
| --- | --- |
| [index.html](index.html) | Entry point; loads the generated engine bundle, then boots `game.js`. |
| [koz-engine.js](koz-engine.js) | Generated browser bundle for the focused `koz-engine-lib` imports PennyQuest uses. |
| [game.js](game.js) | The whole game. `PENNY CORE` (headless logic) + DOM screens/rendering. |
| [style.css](style.css) | All styling — the Balatro-ish CRT / paper look. |
| [game/engine-compat/](game/engine-compat/) | Narrow host compatibility modules for APIs not yet shipped by `koz-engine-lib@0.1.0`. |
| [data/](data/) | `game-content.json` (single content source), item and icon sprite definitions, world maps. |
| [tools/](tools/) | `build-icon-atlas.js` (rasterizes icon sprites into the atlas) and `editor-server.js`. |
| [editor/](editor/) | Content/world editor UI served by the editor server. |
| [assets/images/](assets/images/) | Generated UI icon atlas (`ui-icons.png` / `.json` / `.css`). |

The game only bundles the specific engine modules it needs; the imports live in
[game/engine-browser-entry.js](game/engine-browser-entry.js).

## Tooling

Project tools run through the dependencies declared in `package.json`.

**Icon atlas.** After editing [data/iconSprites.js](data/iconSprites.js), regenerate the sheet:

```sh
node tools/build-icon-atlas.js
```

It emits `ui-icons.png`, `ui-icons.json`, and `ui-icons.css` into `assets/images/`.
Output is deterministic (same input bytes → same output bytes).

**Content editor.** Start the editor server, then open the editor in a browser:

```sh
node tools/editor-server.js
# defaults to http://127.0.0.1:4173
```

It serves the repo root and autosaves edits straight into `data/game-content.json` with
revision-checked, backup-retaining writes. See [editor/README.md](editor/README.md) for the
full feature list and workflow. `HOST`, `PORT`, and `KOZ_GAME_CONTENT_PATH` are configurable
via environment variables.
