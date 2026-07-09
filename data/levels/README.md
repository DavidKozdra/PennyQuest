# Editor level files

Run `npm run editor` and open `/editor.html`. The canonical playable content is `data/game-content.json`. This directory is retained only for legacy snapshots and is not part of the current save path.

The editor also exports browser-ready JavaScript modules. Load an exported module before game code and read `window.KOZ_GAME_CONTENT` from the host game's composition layer.

Browsers cannot write repository files directly. The editor therefore uses `/api/levels` from `tools/editor-server.js`; browser file access is retained only as a fallback.
