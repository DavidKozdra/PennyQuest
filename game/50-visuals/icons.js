// -------------------------------------------------------------------------
// Procedural pixel icons used when a raster atlas is unnecessary
// -------------------------------------------------------------------------
const ICONS = {
  raymond: {
    pal: {
      O: "#1a0f08",
      F: "#8d5a2b",
      D: "#5a3a1a",
      M: "#c9a86a",
      E: "#1a0f08",
      N: "#1a0f08",
      W: "#f4e4bc",
    },
    rows: [
      "..OO........OO..",
      ".ODDO......ODDO.",
      ".ODFOOOOOOOOFDO.",
      ".OFFFFFFFFFFFFO.",
      "OFFFFFFFFFFFFFFO",
      "OFWEFFFFFFFFEWFO",
      "OFEEFFFFFFFFEEFO",
      "OFFFFFMMMMFFFFFO",
      "OFFFFMMMMMMFFFFO",
      "OFFFFMNNNNMFFFFO",
      "OFFFFMMMMMMFFFFO",
      "OFFFFFMMMMFFFFFO",
      ".OFFFFFFFFFFFFO.",
      ".OFFFFFFFFFFFFO.",
      "..OOFFFFFFFFOO..",
      "....OOOOOOOO....",
    ],
  },
  magnifier: {
    pal: { O: "#1a0f08", G: "#a8d8ff", H: "#e8f4ff", B: "#8d5a2b" },
    rows: [
      "..OOOO......",
      ".OGGGGO.....",
      "OGHGGGGO....",
      "OGGGGGGO....",
      "OGGGGGGO....",
      ".OGGGGO.....",
      "..OOOOB.....",
      ".....OBB....",
      "......OBB...",
      ".......OBB..",
      "........OBO.",
      ".........O..",
    ],
  },
  gloves: {
    pal: { O: "#1a0f08", B: "#a8d8ff", H: "#e8f4ff", C: "#5a8ab8" },
    rows: [
      "..OO....OO..",
      ".OBBO..OBBO.",
      ".OBHBO.OBHBO",
      "OBBBBO.OBBBO",
      "OBBBBOOOBBBO",
      "OBBBBBOBBBBO",
      ".OBBBBOBBBBO",
      ".OBBBBOBBBO.",
      "..OBBBOBBO..",
      "..OCCCOCCO..",
      "..OCCCOCCO..",
      "...OOO.OO...",
    ],
  },
  receipt: {
    pal: { O: "#1a0f08", W: "#f4e4bc", L: "#8d5a2b", R: "#cc3322" },
    rows: [
      ".OOOOOOOO...",
      ".OWWWWWWO...",
      ".OWLLLWWO...",
      ".OWWWWWWO...",
      ".OWLLLLWO...",
      ".OWWWWWWO...",
      ".OWLLWWWO...",
      ".OWWWWWWO...",
      ".OWLLLWRO...",
      ".OWWWWRRO...",
      ".OWOWOWOO...",
      "............",
    ],
  },
  radar: {
    pal: { O: "#1a0f08", D: "#2a1a0f", G: "#00ff9d", H: "#bfffe4" },
    rows: [
      ".......G....",
      "......G.....",
      ".OOOOG......",
      "ODDDOO......",
      "ODDDDHO.....",
      "ODDDDDO.....",
      ".ODDDO......",
      "..ODO.......",
      "..ODO.......",
      ".ODDDO......",
      "OODDDOO.....",
      "OOOOOOO.....",
    ],
  },
  redpenny: {
    pal: { O: "#4a0808", R: "#cc3322", H: "#ff6b6b", W: "#ffc0c0" },
    rows: [
      "...OOOO...",
      ".OORRRROO.",
      ".ORRRRRRO.",
      "ORRWRRRRRO",
      "ORWRRRRRRO",
      "ORRRRRRHRO",
      "ORRRRRHHRO",
      ".ORRRRRRO.",
      ".OORRRROO.",
      "...OOOO...",
    ],
  },
  monkey: {
    pal: {
      O: "#1a0f08",
      B: "#5a321b",
      M: "#9b6335",
      F: "#e2ad70",
      E: "#050302",
      R: "#cc3322",
      C: "#b87333",
      H: "#ffd08a",
    },
    rows: [
      "................",
      "....OO....OO....",
      "...OBBO..OBBO...",
      "..OBMMOOOOMBBO..",
      ".OBMMFFFFFFMMBO.",
      ".OBMFEEFFEEFMBO.",
      ".OBMFFFFFFFFMBO.",
      "..OBMMFRFMMBO...",
      "...OBMMMMMMBO...",
      "..OOBMMMMMMBOO..",
      ".OBBOBMMMMOBBBO.",
      "OBBO.OMMMMO.OBBO",
      ".OO..OMMMMO..OO.",
      ".....OM..MO.....",
      "....OB....BO....",
      "....OO....OO....",
    ],
  },
  "monkey-penny": {
    pal: {
      O: "#1a0f08",
      B: "#5a321b",
      M: "#9b6335",
      F: "#e2ad70",
      E: "#050302",
      R: "#cc3322",
      C: "#b87333",
      H: "#ffd08a",
    },
    rows: [
      "................",
      "....OO....OO....",
      "...OBBO..OBBO...",
      "..OBMMOOOOMBBO..",
      ".OBMMFFFFFFMMBO.",
      ".OBMFEEFFEEFMBO.",
      ".OBMFFFFFFFFMBO.",
      "..OBMMFRFMMBO...",
      "...OBMMMMMMBO...",
      "..OCOMMMMMMBO...",
      ".OCHCOBMMMMBO...",
      "..OCO.OMMMMO....",
      "...O.OBMMMMBO...",
      ".....OM..MO.....",
      "....OB....BO....",
      "....OO....OO....",
    ],
  },
  "monkey-roll": {
    pal: {
      O: "#1a0f08",
      B: "#5a321b",
      M: "#9b6335",
      F: "#e2ad70",
      E: "#050302",
      R: "#cc3322",
      P: "#f4e4bc",
    },
    rows: [
      "................",
      "....OO....OO....",
      "...OBBO..OBBO...",
      "..OBMMOOOOMBBO..",
      ".OBMMFFFFFFMMBO.",
      ".OBMFEEFFEEFMBO.",
      ".OBMFFFFFFFFMBO.",
      "..OBMMFRFMMBO...",
      "...OBMMMMMMBO...",
      "...OBMMMMMMBO...",
      "..OBOPPPPPPOBO..",
      "..OBOPPRPPPOBO..",
      "...OOPPPPPPOO...",
      "....OOOOOOOO....",
      "....OB....BO....",
      "....OO....OO....",
    ],
  },
};
function pixelIcon(key, sizeRem, extra) {
  const def = ICONS[key];
  const cols = def.rows[0].length,
    rowsN = def.rows.length;
  return `<canvas data-icon="${key}" width="${cols}" height="${rowsN}" aria-hidden="true" style="width:${sizeRem}rem;height:${((sizeRem * rowsN) / cols).toFixed(3)}rem;image-rendering:pixelated;${extra || ""}"></canvas>`;
}
function paintIcons(root) {
  root.querySelectorAll("canvas[data-icon]").forEach((cv) => {
    const def = ICONS[cv.dataset.icon];
    if (!def || cv.dataset.painted) return;
    cv.dataset.painted = "1";
    const c = cv.getContext("2d");
    def.rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const col = def.pal[row[x]];
        if (col) {
          c.fillStyle = col;
          c.fillRect(x, y, 1, 1);
        }
      }
    });
  });
}
// Sprite-sheet icons replacing the chrome emoji. One 16px frame per key, cut
// out of assets/images/ui-icons.png by a CSS background-position (see
// assets/images/ui-icons.css, generated by tools/build-icon-atlas.js).
// Sized in `em`, so it inherits whatever font-size it lands in.
// Frame keys live in data/iconSprites.js.
function icon(key, cls) {
  return `<span class="spr spr-${key}${cls ? ` ${cls}` : ""}" role="img" aria-label="${key}"></span>`;
}

function packMiniIcon(key, extra) {
  return `<canvas data-pack-icon="${key}" width="26" height="18" aria-hidden="true" style="width:2.5rem;height:1.73rem;image-rendering:pixelated;${extra || ""}"></canvas>`;
}
function paintPackIcons(root) {
  root.querySelectorAll("canvas[data-pack-icon]").forEach((cv) => {
    if (cv.dataset.painted) return;
    cv.dataset.painted = "1";
    const P = PACK_SPRITES[cv.dataset.packIcon] || PACK_SPRITES.standard;
    const c = cv.getContext("2d");
    c.imageSmoothingEnabled = false;
    c.fillStyle = P.ink;
    c.fillRect(2, 4, 22, 11);
    c.fillStyle = P.paper;
    c.fillRect(3, 5, 20, 9);
    c.fillStyle = P.shade;
    c.fillRect(3, 12, 20, 2);
    c.fillStyle = P.hi;
    c.fillRect(4, 5, 18, 1);
    c.fillStyle = P.band;
    c.fillRect(11, 5, 4, 9);
    c.fillStyle = P.coin;
    c.fillRect(5, 7, 3, 3);
    c.fillRect(18, 8, 3, 3);
    c.fillStyle = P.spark;
    c.fillRect(22, 3, 2, 2);
  });
}

// -------------------------------------------------------------------------
