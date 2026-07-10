// data/iconSprites.js — hand-authored 16x16 pixel icons replacing chrome emoji.
//
// Same idiom as the ICONS map in game.js: each frame is a palette plus 16 rows
// of single-character keys. "." is transparent. Every icon carries a 1px #1a0f08
// outline so it reads against both the paper and table backgrounds.
//
// Palette keys are per-frame, but drawn from the shared theme:
//   O #1a0f08 outline (--dark)     P #f4e4bc paper (--paper)
//   C #b87333 copper (--copper)    A #ff6b35 accent (--accent)
//   M #00ff9d mint (--mint)        R #cc3322 red     L #ff6b6b light red
//   G #e8a75d coin  D #8d4a1f coin dark  H #ffd9a0 coin highlight
//
// Consumed by tools/build-icon-atlas.js, which rasterizes these into
// assets/images/ui-icons.png + .json + .css. `order` fixes the frame layout;
// appending is safe, reordering rewrites every atlas coordinate.

const ICON_SPRITES = {
  meta: { frameWidth: 16, frameHeight: 16 },

  order: [
    "cash", "pack", "trophy", "calendar", "goal", "energy", "pipe", "moon",
    "hammer", "sleep", "bear", "penny", "redpenny2", "card", "printer",
    "factory", "pick", "house", "bed", "briefcase", "drink", "megaphone", "book",
  ],

  frames: {
    // 💰 money bag — cash chip
    cash: {
      pal: { O: "#1a0f08", P: "#f4e4bc", G: "#e8a75d", D: "#8d4a1f", H: "#ffd9a0" },
      rows: [
        "................",
        ".....OOOO.......",
        "....OPPPPO......",
        "....OP..PO......",
        "...OOPPPPOO.....",
        "..OOGGGGGGOO....",
        "..OGGHGGGGGO....",
        ".OGGGGGGGGGGO...",
        ".OGGGDGGDGGGO...",
        ".OGGGGDDGGGGO...",
        ".OGGGGDGGGGGO...",
        ".OGGGDGGDGGGO...",
        ".OGGGGGGGGGGO...",
        "..OGGGGGGGGO....",
        "...OOOOOOOO.....",
        "................",
      ],
    },

    // 📦 package — packs chip
    pack: {
      pal: { O: "#1a0f08", C: "#b87333", D: "#8d5a2b", P: "#f4e4bc", H: "#d69a5a" },
      rows: [
        "................",
        "..OOOOOOOOOO....",
        ".OHHHHPPHHHHO...",
        ".OCCCCPPCCCCO...",
        ".OCCCCPPCCCCO...",
        ".OOOOOOOOOOOO...",
        ".OPPPPPPPPPPO...",
        ".OCCCCPPCCCCO...",
        ".OCCCCPPCCCCO...",
        ".OCCCCPPCCCCO...",
        ".OCCCCPPCCCCO...",
        ".OCCCCPPCCCCO...",
        ".ODDDDPPDDDDO...",
        ".OOOOOOOOOOOO...",
        "................",
        "................",
      ],
    },

    // 🏆 trophy — best find chip
    trophy: {
      pal: { O: "#1a0f08", G: "#e8a75d", H: "#ffd9a0", D: "#8d4a1f" },
      rows: [
        "................",
        "..OOOOOOOOOO....",
        "..OGGGGGGGGO....",
        "OOOGHGGGGGGOOO..",
        "OGOGGGGGGGGOGO..",
        "OGOGGGGGGGGOGO..",
        "OGOGGGGGGGGOGO..",
        "OGOOGGGGGGOOGO..",
        ".OO.OGGGGO.OO...",
        ".....OGGO.......",
        "......OO........",
        "....OOGGOO......",
        "...ODGGGGDO.....",
        "..OODDDDDDOO....",
        "..OOOOOOOOOO....",
        "................",
      ],
    },

    // 📅 calendar — week/day chip
    calendar: {
      pal: { O: "#1a0f08", P: "#f4e4bc", R: "#cc3322", C: "#b87333" },
      rows: [
        "................",
        "...OO......OO...",
        "...OO......OO...",
        ".OOOOOOOOOOOOO..",
        ".ORRRRRRRRRRRO..",
        ".ORRRRRRRRRRRO..",
        ".OOOOOOOOOOOOO..",
        ".OPPPPPPPPPPPO..",
        ".OPCCPCCPCCPPO..",
        ".OPPPPPPPPPPPO..",
        ".OPCCPCCPCCPPO..",
        ".OPPPPPPPPPPPO..",
        ".OPCCPCCPPPPPO..",
        ".OOOOOOOOOOOOO..",
        "................",
        "................",
      ],
    },

    // 🎯 target — weekly goal chip
    goal: {
      pal: { O: "#1a0f08", P: "#f4e4bc", R: "#cc3322", A: "#ff6b35" },
      rows: [
        "................",
        "....OOOOOO......",
        "..OORRRRRROO....",
        "..ORPPPPPPRO....",
        ".ORPPOOOOPPRO...",
        ".ORPOORROOPRO...",
        ".ORPORRRROPRO...",
        ".ORPORRRROPRO...",
        ".ORPOORROOPRO...",
        ".ORPPOOOOPPRO...",
        "..ORPPPPPPRO....",
        "..OORRRRRROO....",
        "....OOOOOO......",
        "................",
        "................",
        "................",
      ],
    },

    // ⚡ lightning bolt — energy (most-used icon in the game)
    energy: {
      pal: { O: "#1a0f08", Y: "#ffd700", H: "#fff2a8", D: "#c9a000" },
      rows: [
        "................",
        "......OOOO......",
        ".....OHYYO......",
        "....OHYYYO......",
        "...OHYYYO.......",
        "...OYYYO........",
        "..OYYYOOOOO.....",
        "..OYYYYYYYO.....",
        "..OOOOOYYYO.....",
        ".....OYYYO......",
        "....OYYYO.......",
        "....OYYDO.......",
        "...OYYDO........",
        "...OYDO.........",
        "...OOO..........",
        "................",
      ],
    },

    // 🔧 wrench — copper pipes resource
    pipe: {
      pal: { O: "#1a0f08", C: "#b87333", H: "#d69a5a", D: "#8d5a2b" },
      rows: [
        "................",
        "........OOOO....",
        ".......OHHCCO...",
        "......OHCO.OCO..",
        "......OHCO.OCO..",
        "......OHCCCCCO..",
        ".....OHCCCCCO...",
        "....OHCCCCOO....",
        "...OHCCCCO......",
        "..OHCCCCO.......",
        ".OHCCCCO........",
        ".OCCCDO.........",
        ".OCCDO..........",
        ".OODO...........",
        "..O.............",
        "................",
      ],
    },

    // 🌙 crescent moon — END DAY button
    moon: {
      pal: { O: "#1a0f08", P: "#f4e4bc", H: "#fffbe8", D: "#c9a86a" },
      rows: [
        "................",
        ".....OOOO.......",
        "...OOPPPPO......",
        "..OPPHHO.OO.....",
        "..OPPHHO........",
        ".OPPPHHO........",
        ".OPPPPPO........",
        ".OPPPPPO........",
        ".OPPPPPO........",
        ".OPPPPDO........",
        "..OPPPDO........",
        "..OPPDDO.OO.....",
        "...OODDDO.......",
        ".....OOOO.......",
        "................",
        "................",
      ],
    },

    // 🔨 hammer — CRACK button
    hammer: {
      pal: { O: "#1a0f08", C: "#b87333", H: "#d69a5a", W: "#8d5a2b", D: "#5a3a1a" },
      rows: [
        "................",
        "....OOOOOOO.....",
        "...OHHCCCCCO....",
        "..OHCCCCCCCCO...",
        "..OHCCCOOCCCO...",
        "..OCCCO.OCCCO...",
        "..OOOO..OCCCO...",
        "....OWWO.OOO....",
        "....OWWO........",
        "....OWWO........",
        "....OWWO........",
        "....OWDO........",
        "....OWDO........",
        "....ODDO........",
        "....OOOO........",
        "................",
      ],
    },

    // 😴 sleeping face — too-tired state
    sleep: {
      pal: { O: "#1a0f08", Y: "#e8a75d", H: "#ffd9a0", B: "#a8d8ff" },
      rows: [
        "................",
        "....OOOOOO......",
        "..OOYYYYYYOO....",
        ".OYYYYYYYYYYO...",
        ".OYYYYYYYYYYO..O",
        ".OYOOYYYOOYYO.OB",
        ".OYYYYYYYYYYO.OB",
        ".OYYYYYYYYYYO.O.",
        ".OYYYYYYYYYYO...",
        ".OYYYOOOOYYYO.OB",
        ".OYYYYYYYYYYO.OB",
        "..OOYYYYYYOO..O.",
        "....OOOOOO......",
        "................",
        "................",
        "................",
      ],
    },

    // 🐻 bear — Raymond brand mark (small; the big raymond stays in ICONS)
    bear: {
      pal: { O: "#1a0f08", F: "#8d5a2b", D: "#5a3a1a", M: "#c9a86a", W: "#f4e4bc" },
      rows: [
        "................",
        "..OO......OO....",
        ".ODDO....ODDO...",
        ".ODFOOOOOOFDO...",
        "..OFFFFFFFFO....",
        ".OFFFFFFFFFFO...",
        ".OFWOFFFFOWFO...",
        ".OFOOFFFFOOFO...",
        ".OFFFFMMFFFFO...",
        ".OFFFMMMMFFFO...",
        ".OFFFMOOMFFFO...",
        ".OFFFMMMMFFFO...",
        "..OFFFMMFFFO....",
        "...OOFFFFOO.....",
        ".....OOOO.......",
        "................",
      ],
    },

    // 🪙 coin — tutorial "reading pennies" slide
    penny: {
      pal: { O: "#1a0f08", G: "#e8a75d", D: "#8d4a1f", H: "#ffd9a0" },
      rows: [
        "................",
        "....OOOOOO......",
        "..OOGGGGGGOO....",
        "..OGHGGGGGGO....",
        ".OGHGGGGGGGGO...",
        ".OGHGGDDGGGGO...",
        ".OGGGDGGDGGGO...",
        ".OGGGDGGGGGGO...",
        ".OGGGGDDGGGGO...",
        ".OGGGGGGDGGGO...",
        ".OGGGDGGDGGGO...",
        ".OGGGGDDGGGDO...",
        "..OGGGGGGGDO....",
        "..OOGGGGGDOO....",
        "....OOOOOO......",
        "................",
      ],
    },

    // 🔴 red penny — the premium currency. Matches the existing `redpenny` art.
    redpenny2: {
      pal: { O: "#4a0808", R: "#cc3322", H: "#ff6b6b", W: "#ffc0c0" },
      rows: [
        "................",
        "....OOOOOO......",
        "..OORRRRRROO....",
        "..ORRRRRRRRO....",
        ".ORRWRRRRRRRO...",
        ".ORWRRRRRRRRO...",
        ".ORRRRRRRRRRO...",
        ".ORRRRRRRRRRO...",
        ".ORRRRRRRRHRO...",
        ".ORRRRRRRHHRO...",
        ".ORRRRRRRRRRO...",
        ".ORRRRRRRRRRO...",
        "..ORRRRRRRRO....",
        "..OORRRRRROO....",
        "....OOOOOO......",
        "................",
      ],
    },

    // 💳 credit card — the week-3 debt notice
    card: {
      pal: { O: "#1a0f08", B: "#1f4c5c", H: "#8bd3e6", P: "#f4e4bc", G: "#e8a75d" },
      rows: [
        "................",
        "................",
        ".OOOOOOOOOOOOO..",
        ".OHHHHHHHHHHHO..",
        ".OBBBBBBBBBBBO..",
        ".OOOOOOOOOOOOO..",
        ".OBBBBBBBBBBBO..",
        ".OBGGGOBBBBBBO..",
        ".OBGGGOBBBBBBO..",
        ".OBOOOOBBBBBBO..",
        ".OBBBBBBPPPPBO..",
        ".OBBBBBBBBBBBO..",
        ".OOOOOOOOOOOOO..",
        "................",
        "................",
        "................",
      ],
    },

    // 🖨️ printer — the penny printer upgrade
    printer: {
      pal: { O: "#1a0f08", G: "#5a5a5a", H: "#8a8a8a", P: "#f4e4bc", M: "#00ff9d" },
      rows: [
        "................",
        "...OOOOOOOOO....",
        "...OPPPPPPPO....",
        "...OPPPPPPPO....",
        "..OOOOOOOOOOO...",
        "..OHHHHHHHHHO...",
        "..OGGGGGGGGGO...",
        "..OGMOGGGGGGO...",
        "..OGGGGGGGGGO...",
        "..OOOOOOOOOOO...",
        "....OPPPPPO.....",
        "....OPPPPPO.....",
        "....OPPPPPO.....",
        "....OOOOOOO.....",
        "................",
        "................",
      ],
    },

    // 🏭 factory — crew factory income
    factory: {
      pal: { O: "#1a0f08", C: "#b87333", D: "#8d5a2b", H: "#d69a5a", S: "#5a5a5a" },
      rows: [
        "................",
        "..OO............",
        "..OSO...........",
        "..OSO..OO.......",
        "..OSO.OSSO......",
        "..OOO..OO...OO..",
        ".OHCO.......OCO.",
        ".OCCOOOOOOOOCCO.",
        ".OCCOCCOCCOOCCO.",
        ".OCCOCCOCCOOCCO.",
        ".OCCCCCCCCCCCCO.",
        ".OCOOCCOOCCOOCO.",
        ".OCOOCCOOCCOOCO.",
        ".ODDDDDDDDDDDDO.",
        ".OOOOOOOOOOOOOO.",
        "................",
      ],
    },

    // ⛏️ pickaxe — crew mine income
    pick: {
      pal: { O: "#1a0f08", S: "#8a8a8a", H: "#c0c0c0", W: "#8d5a2b", D: "#5a3a1a" },
      rows: [
        "................",
        "..OOO.......OOO.",
        ".OHHSO.....OSHO.",
        ".OSSSOO...OOSSO.",
        "..OSSSOOOOOSSO..",
        "...OOSSSSSSSOO..",
        ".....OOOWOOO....",
        "......OWWO......",
        "......OWWO......",
        ".....OWWO.......",
        ".....OWWO.......",
        "....OWDO........",
        "....OWDO........",
        "....ODDO........",
        "....OOOO........",
        "................",
      ],
    },

    // 🏠 house — housing upgrade (level 2+)
    house: {
      pal: { O: "#1a0f08", R: "#cc3322", C: "#b87333", P: "#f4e4bc", D: "#8d5a2b" },
      rows: [
        "................",
        ".......OO.......",
        "......ORRO......",
        ".....ORRRRO.....",
        "....ORRRRRRO....",
        "...ORRRRRRRRO...",
        "..ORRRRRRRRRRO..",
        ".ORRRRRRRRRRRRO.",
        ".OOOOOOOOOOOOOO.",
        "..OCCPPCCPPCCO..",
        "..OCCPPCCPPCCO..",
        "..OCCOOCCOOCCO..",
        "..OCCCCPPCCCCO..",
        "..OCCCCPPCCCCO..",
        "..ODDDDPPDDDDO..",
        "..OOOOOOOOOOOO..",
      ],
    },

    // 🛏️ bed — housing upgrade (level 1)
    bed: {
      pal: { O: "#1a0f08", P: "#f4e4bc", C: "#b87333", D: "#8d5a2b", B: "#a8d8ff" },
      rows: [
        "................",
        "................",
        ".OO.............",
        ".OO....OOOOOO...",
        ".OO...OPPPPPPO..",
        ".OOOOOOPPPPPPO..",
        ".OOBBBBBBBBBBO..",
        ".OOBBBBBBBBBBO..",
        ".OOOOOOOOOOOOO..",
        ".OCCCCCCCCCCCO..",
        ".ODDDDDDDDDDDO..",
        ".OOOOOOOOOOOOO..",
        ".OO.........OO..",
        ".OO.........OO..",
        ".OO.........OO..",
        "................",
      ],
    },

    // 💼 briefcase — the IR firm upgrade
    briefcase: {
      pal: { O: "#1a0f08", C: "#8d5a2b", H: "#b87333", D: "#5a3a1a", G: "#e8a75d" },
      rows: [
        "................",
        "................",
        ".....OOOOO......",
        "....OO...OO.....",
        "....O.....O.....",
        "..OOOOOOOOOOO...",
        "..OHHHHHHHHHO...",
        "..OCCCCCCCCCO...",
        "..OCCCOGOCCCO...",
        "..OCCCOGOCCCO...",
        "..OCCCCCCCCCO...",
        "..OCCCCCCCCCO...",
        "..ODDDDDDDDDO...",
        "..OOOOOOOOOOO...",
        "................",
        "................",
      ],
    },

    // 🥤 cup with straw — energy drink
    drink: {
      pal: { O: "#1a0f08", R: "#cc3322", P: "#f4e4bc", W: "#ffffff", A: "#ff6b35" },
      rows: [
        "................",
        "..........OO....",
        ".........OWO....",
        "........OWO.....",
        "..OOOOOOWOOO....",
        "..OWWWWWWWWO....",
        "..OOOOOOOOOO....",
        "..ORPRRPRRRO....",
        "..ORRPRRPRRO....",
        "...ORRRPRRO.....",
        "...ORPRRRPO.....",
        "...ORRRPRRO.....",
        "....ORRRRO......",
        "....OAAAAO......",
        "....OOOOOO......",
        "................",
      ],
    },

    // 📣 megaphone — press release / hype
    megaphone: {
      pal: { O: "#1a0f08", A: "#ff6b35", H: "#ffa070", P: "#f4e4bc", M: "#00ff9d" },
      rows: [
        "................",
        "...........OOO..",
        "..........OHHAO.",
        "........OOHAAAO.",
        ".....OOOOHAAAAO.",
        "...OOPPPOAAAAAO.",
        "..OPPPPPOAAAAAO.",
        "..OPPPPPOAAAAAO.",
        "..OPPPPPOAAAAAO.",
        "...OOPPPOAAAAAO.",
        ".....OOOOHAAAAO.",
        "....OMO.OOHAAAO.",
        "...OMO....OHHAO.",
        "...OO......OOO..",
        "................",
        "................",
      ],
    },

    // 📖 open book — PLAY TUTORIAL button
    book: {
      pal: { O: "#1a0f08", P: "#f4e4bc", D: "#c9a86a", C: "#b87333" },
      rows: [
        "................",
        "................",
        "...OOO..OOO.....",
        "..OPPPOOPPPO....",
        ".OPPPPOOPPPPO...",
        ".OPDPPOOPPDPO...",
        ".OPPPPOOPPPPO...",
        ".OPDDPOOPDDPO...",
        ".OPPPPOOPPPPO...",
        ".OPDPPOOPPDPO...",
        ".OPPPPOOPPPPO...",
        ".OCCCCOOCCCCO...",
        "..OOOOOOOOOO....",
        "................",
        "................",
        "................",
      ],
    },
  },
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = { ICON_SPRITES };
}
