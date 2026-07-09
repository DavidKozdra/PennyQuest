# Excalibur content editor

Run `npm run editor`, then open `http://127.0.0.1:4173/editor.html`. The page must remain at the repository root because its engine, atlas, game, and data paths are root-relative.

The editor provides:

- tile painting, fill, resize, undo, and redo through `World/worldEditor.js`;
- world objects — buildings, doors, invisible transitions/colliders, signs, atlas-backed item pickups with quantities, multi-item chests, trees, flowers, rugs, counters — placed on the grid, selected, edited, and deleted (Objects tab);
- level management — create, delete, open, and set the start level (Level tab);
- a pannable world-map editor — mark City levels as visible, edit their labels, and drag locations while routes are inferred from authored level transitions;
- NPC placement, routes, schedules, sprites, default speaking portraits, and dialogue bindings through `World/npcAuthoring.js`;
- playable branching dialogue nodes and choices, portrait overrides, one-time item rewards, objective guidance, and battle placeholders through `Narrative/dialogueGraph.js`;
- reusable scene-transition effects with fade/slide/zoom movement, timing, easing, overlay color, and optional synthesized sound;
- ordered cutscenes with dialogue, camera control, actor movement/facing, waits, sound, scene effects, objectives, rewards, battles, map changes, and story flags;
- local recovery caching;
- direct JSON autosave/open through the Node server.

Everything writes to `data/game-content.json`, the single source the game loads. There is no import/export step — edits debounce-save straight into that file. The game requests the content with a per-load cache-buster, so reloading `game.html` always shows the latest save.

Select an NPC and use **Draw Patrol Path** to click or drag its route across the map; the route textarea remains available for exact tile coordinates. Dialogue pages show which NPCs use the graph and provide an **Assign to NPC** control so an unbound graph cannot be mistaken for live game dialogue.

Invisible transitions expose **Trigger on collision**. When disabled they behave like doors and require interaction. Doors and transitions can optionally reference a reusable animation from the **Scene FX** tab.

Cutscenes can run on level entry, from invisible interaction/collision trigger regions, from dialogue effects, or through `playCutscene(id)`. **Preview in Game** saves and launches the production runtime at the current level. Escape skips skippable sequences while applying required final state.

Pickup and chest item selectors are sourced from the `Items.itemFactory` registry built from `data/itemDefinitions.js`. Item definitions own gameplay metadata such as name, sprite, category, value, weight, rarity, trade rules, currency behavior, and tags; atlas JSON only supplies sprite frames.

The editor opens the active level from `data/game-content.json` automatically and lists every serialized game level in the header. Changes debounce-save directly into that JSON with Node `fs`; **Save Now** forces an immediate write.

Canonical writes are revision-checked. An older tab cannot overwrite newer content: the server returns a conflict, the editor keeps the unsaved project as a downloadable recovery, and **Reload Latest** refreshes canonical state. The server also retains the latest 20 pre-write snapshots in `data/.editor-backups/`.

The normal game preloads `data/game-content.json`, so reloading `game.html` after saving plays the edited terrain and NPC/dialogue content without a build step.

Press **M** in game (or choose **World Map** from the pause menu) to open the pannable map. It renders the connected mapped cities, collapses routes through hidden interiors, and places the player marker on the nearest mapped location.

`Play This Level` saves, marks the current level as `activeLevelId`, and opens the normal game at that level's `start`/`entrance` spawn (or its center when no spawn exists).

If the editor is served by another static server, it falls back to the browser file picker/download behavior and clearly reports "Browser-only mode" in the status bar.
