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
    "tab-open", "tab-tree", "tab-collection", "tab-items", "tab-shop", "tab-crew",
    "tab-debt", "tab-leaderboard", "tab-settings",
  ],

  frames: {
    // 💰 money bag — cash chip. Cinched sack with a copper coin on the front.
    cash: {
      pal: { O: "#1a0f08", P: "#f4e4bc", G: "#e8a75d", D: "#8d4a1f", H: "#ffd9a0" },
      rows: [
        "................",
        ".....OOOO.......",
        "....OPPPPO......",
        "....OPOOPO......",
        "...OOPPPPOO.....",
        "..OODDDDDDOO....",
        "..ODHDDDDDDO....",
        ".ODDDOOOODDDO...",
        ".ODDOGGGGODDO...",
        ".ODDOGHGGODDO...",
        ".ODDOGGGGODDO...",
        ".ODDDOOOODDDO...",
        ".ODDDDDDDDDDO...",
        "..ODDDDDDDDO....",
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
      pal: { O: "#1a0f08", P: "#f4e4bc", R: "#cc3322" },
      rows: [
        "................",
        "................",
        "....OOOOOO......",
        "..OORRRRRROO....",
        "..ORRRRRRRRO....",
        ".ORRPPPPPPRRO...",
        ".ORRPPRRPPRRO...",
        ".ORRPPRRPPRRO...",
        ".ORRPPPPPPRRO...",
        ".ORRRRRRRRRRO...",
        "..ORRRRRRRRO....",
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

    // 🔧 copper pipe — the crew's pipe resource. A length of pipe with end
    // flanges, drawn head-on: far more legible at 16px than a wrench.
    pipe: {
      pal: { O: "#1a0f08", C: "#b87333", H: "#d69a5a", D: "#8d5a2b", P: "#5a3a1a" },
      rows: [
        "................",
        "................",
        "...OOO....OOO...",
        "..OHHCO..OCHCO..",
        "..OHCCOOOOCCCO..",
        "..OHCCHHHHCCCO..",
        "..OHCCHHHHCCCO..",
        "..OCCCCCCCCCCO..",
        "..OCCCCCCCCCCO..",
        "..OCDDDDDDDCCO..",
        "..OCDDOOOODDCO..",
        "..OCDDOOOODDCO..",
        "..OPDDOOOODPPO..",
        "...OOO....OOO...",
        "................",
        "................",
      ],
    },

    // 🌙 crescent moon — END DAY button
    moon: {
      pal: { O: "#1a0f08", P: "#f4e4bc", H: "#fffbe8", D: "#c9a86a" },
      rows: [
        "................",
        "......OOOO......",
        "....OOPPPPOO....",
        "...OPPHHPPPPO...",
        "..OPPHHPPOOOO...",
        "..OPPPPPOO......",
        ".OPPPPPO........",
        ".OPPPPPO........",
        ".OPPPPPO........",
        ".OPPPPDO........",
        "..OPPPDOO.......",
        "..OPPDDDPOO.....",
        "...OODDDDDPO....",
        "....OODDDDO.....",
        "......OOOO......",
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

    // 😴 sleeping face — too-tired state (closed eyes + drifting Z)
    sleep: {
      pal: { O: "#1a0f08", Y: "#e8a75d", H: "#ffd9a0", B: "#a8d8ff" },
      rows: [
        "................",
        "....OOOOOO......",
        "..OOYYYYYYOO....",
        "..OYYYYYYYYO.OOO",
        ".OYYYYYYYYYYO.BO",
        ".OYYYYYYYYYYOBBO",
        ".OYOOOYYOOOYOBOO",
        ".OYYYYYYYYYYOOO.",
        ".OYYYYYYYYYYO.OO",
        ".OYYYOOOOYYYO.BO",
        "..OYYYYYYYYO.BOO",
        "..OOYYYYYYOO.OO.",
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
        ".OFFFMMMMFFFO...",
        ".OFFMMMMMMFFO...",
        ".OFFMMOOMMFFO...",
        ".OFFMMMMMMFFO...",
        "..OFFMMMMFFO....",
        "...OOFFFFOO.....",
        ".....OOOO.......",
        "................",
      ],
    },

    // 🪙 coin — tutorial "reading pennies" slide. Copper disc, small centered bust.
    penny: {
      pal: { O: "#1a0f08", G: "#e8a75d", D: "#8d4a1f", H: "#ffd9a0" },
      rows: [
        "................",
        "....OOOOOO......",
        "..OOHHGGGGOO....",
        "..OHHGGGGGGO....",
        ".OHGGGGGGGGGO...",
        ".OHGGGDDDGGGO...",
        ".OGGGDDDDDGGO...",
        ".OGGGDDDDDGGO...",
        ".OGGGGDDDGGGO...",
        ".OGGGGDDDGGGO...",
        ".OGGGGGGGGGGO...",
        ".OGGGGGGGGGDO...",
        "..OGGGGGGGDO....",
        "..OOGGGGGDOO....",
        "....OOOOOO......",
        "................",
      ],
    },

    // 🔴 red penny — the premium currency. Echoes the existing `redpenny` in ICONS.
    redpenny2: {
      pal: { O: "#4a0808", R: "#cc3322", H: "#ff6b6b", W: "#ffc0c0", D: "#8a1616" },
      rows: [
        "................",
        "....OOOOOO......",
        "..OOWWRRRROO....",
        "..OWWRRRRRRO....",
        ".OWRRRRRRRRRO...",
        ".OWRRRDDDRRRO...",
        ".ORRRDDDDDRRO...",
        ".ORRRDDDDDRRO...",
        ".ORRRRDDDRRRO...",
        ".ORRRRDDDRRRO...",
        ".ORRRRRRRRRRO...",
        ".ORRRRRRRRRHO...",
        "..ORRRRRRRHO....",
        "..OORRRRRHOO....",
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
        ".OO..........OO.",
        "OHSOO......OOSHO",
        "OHSSSOOOOOSSSSHO",
        ".OOSSSSSSSSSSOO.",
        "...OOOOSSOOOO...",
        "......OWWO......",
        "......OWWO......",
        "......OWWO......",
        "......OWWO......",
        "......OWDO......",
        "......OWDO......",
        "......OWDO......",
        "......ODDO......",
        "......OOOO......",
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

    // 📣 megaphone — press release / hype. A horn flaring right, waves beyond it.
    // Kept to a blunt silhouette: at 16px a detailed bullhorn turns to mush.
    megaphone: {
      pal: { O: "#1a0f08", A: "#ff6b35", H: "#ffa070", P: "#f4e4bc", M: "#00ff9d" },
      rows: [
        "................",
        "..........OO....",
        "..........OAO...",
        ".......OOOOAO...",
        "....OOOHHHAAO.OO",
        "..OOHHHAAAAAO.MO",
        "..OHHAAAAAAAO.MO",
        "..OHAAAAAAAAOOMO",
        "..OHAAAAAAAAOOMO",
        "..OOHAAAAAAAO.MO",
        "....OOOAAAAAO.MO",
        "....OPO.OOOAO.OO",
        "...OPPO...OAO...",
        "...OPO.....OO...",
        "...OO...........",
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

    // Main tab: open packs. Torn roll with copper pennies spilling out.
    "tab-open": {
      pal: { O: "#1a0f08", P: "#f4e4bc", C: "#b87333", G: "#e8a75d", H: "#ffd9a0", D: "#8d4a1f" },
      rows: [
        "................",
        "................",
        "..OOOOOOOOOO....",
        ".OPPPPPPPPPPO...",
        ".OPCCPCCPCCPO...",
        ".OPPPPPPPPPPO...",
        "..OOOOOOOOOO....",
        "...OO....OO.....",
        "...OGOO.OGOO....",
        "..OGHGOOGHGO....",
        "..OGGGOOGGGO....",
        "...OGDO.OGDO....",
        "....OO...OO.....",
        "................",
        "................",
        "................",
      ],
    },

    // Main tab: tree. Branching unlock path with copper nodes.
    "tab-tree": {
      pal: { O: "#1a0f08", M: "#00ff9d", C: "#b87333", H: "#ffd9a0", D: "#8d5a2b" },
      rows: [
        "................",
        "......OO........",
        ".....OMMO.......",
        "......OO........",
        "......OO........",
        "...OO.OO.OO.....",
        "..OMMOOOOMMO....",
        "...OO.OO.OO.....",
        "......OO........",
        "......OO........",
        "...OOOOOOOO.....",
        "..OCCOCCOCCO....",
        "..OHHODDOHHO....",
        "...OO.OO.OO.....",
        "......OO........",
        "................",
      ],
    },

    // Main tab: collection. Album page with coin slots.
    "tab-collection": {
      pal: { O: "#1a0f08", P: "#f4e4bc", C: "#b87333", G: "#e8a75d", H: "#ffd9a0", D: "#8d4a1f" },
      rows: [
        "................",
        "...OOOOOOOOO....",
        "..OPPPPPPPPO....",
        "..OPGGOOGGPO....",
        "..OPGHOOHGPO....",
        "..OPGDOOGDPO....",
        "..OPPPPPPPPO....",
        "..OPGGOOGGPO....",
        "..OPGHOOHGPO....",
        "..OPGDOOGDPO....",
        "..OPPPPPPPPO....",
        "..OPCCCCCPPO....",
        "..OPCCCCCPPO....",
        "...OOOOOOOOO....",
        "................",
        "................",
      ],
    },

    // Main tab: items. Wallet with a dollar bill.
    "tab-items": {
      pal: { O: "#1a0f08", P: "#f4e4bc", C: "#b87333", D: "#8d5a2b", M: "#00ff9d", G: "#e8a75d" },
      rows: [
        "................",
        "................",
        "...OOOOOOOOO....",
        "..OPPPPPPPPO....",
        "..OPMMGMMPOO....",
        "..OPMOOOMPCO....",
        "..OPMMGMMPCO....",
        "..OOOOOOOOCO....",
        ".OCCCCCCCCCO....",
        ".OCCCCCCCOOO....",
        ".OCCCCCCOOGO....",
        ".ODDDDDDOOGO....",
        ".OOOOOOOOOOO....",
        "................",
        "................",
        "................",
      ],
    },

    // Main tab: shop. Storefront awning and counter.
    "tab-shop": {
      pal: { O: "#1a0f08", P: "#f4e4bc", R: "#cc3322", C: "#b87333", D: "#8d5a2b", M: "#00ff9d" },
      rows: [
        "................",
        "...OOOOOOOOO....",
        "..OPPPPPPPPO....",
        ".OORRORRORROO...",
        ".ORRORRORRORO...",
        ".OOOOOOOOOOOO...",
        "..OCCCCCCCCO....",
        "..OCPPCCPCCO....",
        "..OCPPCCPCCO....",
        "..OCCCCCCCCO....",
        "..OCMMMMCCCO....",
        "..OCMMMMCCCO....",
        "..ODDDDDDDDO....",
        "..OOOOOOOOOO....",
        "................",
        "................",
      ],
    },

    // Main tab: crew. Worker face with cap.
    "tab-crew": {
      pal: { O: "#1a0f08", F: "#8d5a2b", D: "#5a3a1a", P: "#f4e4bc", M: "#00ff9d" },
      rows: [
        "................",
        "....OOOOOO......",
        "...OMMMMMMO.....",
        "..OMMMMMMMMO....",
        "..OOOOOOOOOO....",
        ".OFFFFFFFFFO....",
        ".OFPFOFFPFPO....",
        ".OFOOOFFOOFO....",
        ".OFFFFFFFFFO....",
        ".OFFFDDDDFFO....",
        ".OFFDDOODFFO....",
        "..OFFDDDDFFO....",
        "...OOFFFFOO.....",
        ".....OOOO.......",
        "................",
        "................",
      ],
    },

    // Main tab: debt. Red ledger with overdue mark.
    "tab-debt": {
      pal: { O: "#1a0f08", R: "#cc3322", L: "#ff6b6b", P: "#f4e4bc", D: "#8a1616" },
      rows: [
        "................",
        "...OOOOOOOOO....",
        "..ORRRRRRRRO....",
        "..ORLLLLLRRO....",
        "..ORLOOOLRRO....",
        "..ORLLLRRRRO....",
        "..ORRLRRRRRO....",
        "..ORRLRPPRRO....",
        "..ORRLRPPRRO....",
        "..ORRRRRRRRO....",
        "..ORPPPPPRRO....",
        "..ORRRRRRRRO....",
        "..ODDDDDDDDO....",
        "...OOOOOOOO.....",
        "................",
        "................",
      ],
    },

    // Main tab: leaderboard. Podium and cup.
    "tab-leaderboard": {
      pal: { O: "#1a0f08", G: "#e8a75d", H: "#ffd9a0", D: "#8d4a1f", P: "#f4e4bc" },
      rows: [
        "................",
        ".....OOOOOO.....",
        ".....OGGHGO.....",
        "...OOOGGGGOOO...",
        "...OGOOGGOOGO...",
        "....OOOGGOO.....",
        "......OGGO......",
        ".....OOGGOO.....",
        "....ODGGGGDO....",
        "..OOOOOOOOOOOO..",
        "..OPPPPOPPPPO...",
        "..OPPPPOPPPPO...",
        "..OPPPOOOOPPO...",
        "..OOOOOOOOOOOO..",
        "................",
        "................",
      ],
    },

    // Main tab: settings. Gear with mint center.
    "tab-settings": {
      pal: { O: "#1a0f08", S: "#8a8a8a", H: "#c0c0c0", M: "#00ff9d", D: "#5a5a5a" },
      rows: [
        "................",
        "......OO........",
        "...OOOSSOOO.....",
        "..OSSHHSSSO.....",
        "..OSHOOOHSSO....",
        ".OSSOOMOOHSSO...",
        ".OSHOOMOOOHSS...",
        "..OSOOMMOOHSO...",
        "..OSHOOMOOHSO...",
        ".OSSOOMOOHSSO...",
        "..OSHHOOHSSO....",
        "..OSSSHHSSO.....",
        "...OOOSSOOO.....",
        "......OO........",
        "................",
        "................",
      ],
    },
  },
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = { ICON_SPRITES };
}
