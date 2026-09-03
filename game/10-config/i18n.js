// -------------------------------------------------------------------------
// Localization core
//
// STRINGS holds one entry per user-facing string, keyed by a dotted id.
// English is the source of truth and the fallback: any key missing from a
// locale falls back to en, so a partially translated locale renders a
// coherent screen instead of blanks.
//
// Values are either a plain string or a function taking an argument object.
// Call sites always go through t():
//     t("shop.buy")                    -> "BUY"
//     t("shop.cost", { amount: "$3" }) -> "Cost: $3"
//
// t() returns plain text; callers embedding it in HTML must run it through
// escapeHtml() exactly as they would any other dynamic value.
// -------------------------------------------------------------------------
const LOCALES = {
  en: { name: "English" },
  "en-US": { name: "English (US)" },
  "en-GB": { name: "English (UK)" },
  es: { name: "Español" },
  "es-MX": { name: "Español (MX)" },
  "es-ES": { name: "Español (ES)" },
  fr: { name: "Français" },
  "fr-CA": { name: "Français (CA)" },
  de: { name: "Deutsch" },
  "de-AT": { name: "Deutsch (AT)" },
  pt: { name: "Português" },
  zh: { name: "中文" },
  ja: { name: "日本語" },
  ko: { name: "한국어" },
};

function chooseLocalizedLine(choices) {
  return ({ index = 0, mark = "" } = {}) => {
    const choice = choices[Math.abs(Number(index) || 0) % choices.length];
    return typeof choice === "function" ? choice(mark) : choice;
  };
}

const STRINGS = {
  en: {
    // ---- Main menu ----
    "menu.kicker": "RAYMOND PRESENTS",
    "menu.title": "PENNY QUEST",
    "menu.subtitle":
      "COPPER IS LIFE // BANK ROLLS ARE OPEN // RAYMOND IS WATCHING",
    "menu.continue": "CONTINUE",
    "menu.start": "START",
    "menu.duel": "RAYMOND DUELS",
    "menu.restart": "RESTART",
    "menu.credits": "CREDITS",
    "menu.translation": "TRANSLATION",
    "menu.settings": "SETTINGS",
    "menu.active": "Active",
    "menu.selectLanguage": "LANGUAGE SELECT",
    "menu.languageFoot": "Language selection applies across the whole game.",
    "menu.languageSelected": ({ language }) => `${language} selected.`,
    "menu.noSave": "No save found. Continue starts Raymond's intro.",
    "menu.saveFound": ({ week, day }) =>
      `Save found: Week ${week}, Day ${day}. Continue returns to the counter.`,
    "menu.closeCredits": "Close credits",
    "menu.closeTranslation": "Close translation",

    // ---- Tabs / navigation ----
    "tab.openPacks": "OPEN PACKS",
    "tab.tree": "TREE",
    "tab.collection": "COLLECTION",
    "tab.items": "ITEMS",
    "tab.shop": "SHOP",
    "tab.crew": "CREW",
    "tab.debt": "DEBT",
    "tab.leaderboard": "LEADERBOARD",
    "tab.duel": "DUEL",
    "tab.settings": "SETTINGS",

    // ---- Settings ----
    "settings.options": "OPTIONS",
    "settings.tab.game": "GAME",
    "settings.tab.sound": "SOUND",
    "settings.tab.visuals": "VISUALS",
    "settings.tab.access": "ACCESSIBILITY",
    "settings.tab.language": "LANGUAGE",
    "settings.redPennies": "Red Pennies:",
    "settings.redPenniesNote": ({ mult }) =>
      `(${mult}x penny value, kept through resets)`,
    "settings.resetBonus": "Reset bonus:",
    "settings.clearDebtFirst": ({ amount }) => ` — clear ${amount} debt first`,
    "settings.resetRun": "RESET RUN",
    "settings.playTutorial": "PLAY TUTORIAL",
    "settings.saveData": "SAVE DATA",
    "settings.saveDataHint":
      "Download a backup or replace this device's progress with one you exported earlier.",
    "settings.exportSave": "EXPORT SAVE",
    "settings.importSave": "IMPORT SAVE",
    "settings.exportSuccess": "Save backup downloaded.",
    "settings.exportFailed": "Save backup could not be downloaded.",
    "settings.importConfirm":
      "Import this backup? It will replace the current save on this device.",
    "settings.importInvalid": "That file is not a valid Penny Quest backup.",
    "settings.redPerks": "RED PERKS",
    "settings.max": "MAX",
    "settings.volume": "VOLUME",
    "settings.muteSfx": "Mute all sound effects",
    "settings.muteSfxHint": "Silences every click, crack and cash chime.",
    "settings.musicVolume": "MUSIC VOLUME",
    "settings.muteMusic": "Mute music",
    "settings.muteMusicHint":
      "Silences background and cutscene music, separate from sound effects.",
    "settings.soundTest": "SOUND TEST",
    "settings.soundClick": "CLICK",
    "settings.soundCash": "CASH",
    "settings.soundWin": "WIN",
    "settings.uiScale": "UI SCALE",
    "settings.visualFilter": "VISUAL FILTER",
    "settings.reduceFlash": "Reduce flashing & screen shake",
    "settings.reduceMotion": "Reduce motion",
    "settings.reduceMotionHint": "Calm background, no holo shimmer.",
    "settings.reduceParticles": "Reduce particles",
    "settings.reduceParticlesHint": "Skips coin bursts and confetti effects.",
    "settings.highContrast": "High contrast",
    "settings.highContrastHint":
      "Darker text and heavier borders for readability.",
    "settings.largeText": "Larger text",
    "settings.largeTextHint": "Bumps up interface text size across the game.",
    "settings.analyticsOptOut": "Opt out of anonymous analytics",
    "settings.analyticsOptOutHint":
      "No cookies or personal data are ever collected; this turns off the anonymous play-count pings entirely.",

    // ---- Visual filters ----
    "filter.film": "Film grain + pixel dither",
    "filter.film.desc":
      "Default arcade texture with light grain and copper tint.",
    "filter.crt": "CRT scanlines",
    "filter.crt.desc": "Classic scanlines with heavier edge darkening.",
    "filter.pixel": "Pixel grid",
    "filter.pixel.desc": "Visible pixel-grid overlay for a chunkier screen.",
    "filter.dither": "Dither only",
    "filter.dither.desc": "Patterned dither without scanline bands.",
    "filter.loupe": "Jeweler's Loupe",
    "filter.loupe.desc":
      "Sharp detail, subtle edge darkening, metallic highlights, shallow depth of field.",
    "filter.museum": "Museum Display",
    "filter.museum.desc":
      "Neutral lighting with soft bloom on reflective surfaces.",
    "filter.auction": "Auction House",
    "filter.auction.desc":
      "Rich contrast, warm copper color grading, crisp details.",
    "filter.macro": "Macro Photography",
    "filter.macro.desc":
      "Tiny depth of field, specular highlights, high realism.",
    "filter.collector": "Coin Collector",
    "filter.collector.desc":
      "Slight paper texture, warm tones, very high sharpness, minimal post-processing.",
    "filter.off": "Off",
    "filter.off.desc": "No overlay filter.",

    // ---- Prestige perks ----
    "perk.copperBlood.name": "Copper Blood",
    "perk.copperBlood.desc": "+5% penny value per level.",
    "perk.raymondCredit.name": "Raymond Credit",
    "perk.raymondCredit.desc": "-3% weekly quotas per level.",
    "perk.packMemory.name": "Pack Memory",
    "perk.packMemory.desc":
      "Start with better packs and unlock pack tiers earlier.",
    "perk.crewUnion.name": "Crew Union",
    "perk.crewUnion.desc":
      "+1 worker XP per pack per level. Rank 1 also unlocks crew a week early.",
    "perk.marketLies.name": "Market Lies",
    "perk.marketLies.desc": "Marketing actions hit harder.",
    "perk.albumMemory.name": "Album Memory",
    "perk.albumMemory.desc": "Album bonuses count stronger.",

    // ---- Penny grades ----
    // GRADES/AUTHS/ERRORS .name fields are persisted identity (saves look
    // pennies back up by name, albums match on them). They must stay English.
    // These keys are the display layer keyed off that stable id.
    "grade.Mint": "Mint",
    "grade.Mint.flavor": "Perfect little copper angel.",
    "grade.Mid": "Mid",
    "grade.Mid.flavor": "Respectable pocket survivor.",
    "grade.Meh": "Meh",
    "grade.Meh.flavor": "It is technically money.",
    "grade.Mediocre": "Mediocre",
    "grade.Mediocre.flavor": "Seen things.",
    "grade.GOD DAMN IT GOD DAMN IT": "GOD DAMN IT GOD DAMN IT",
    "grade.GOD DAMN IT GOD DAMN IT.flavor":
      "Might be worth less than a penny emotionally.",
    "grade.cursed.short": "CURSED",

    // ---- Authenticators ----
    "auth.Strayer Coins": "Strayer Coins",
    "auth.RedCoins Inc.": "RedCoins Inc.",
    "auth.BinThereDoneThat Cards & Coins": "BinThereDoneThat Cards & Coins",
    "auth.Raw / Unverified": "Raw / Unverified",

    // ---- Errors and marks ----
    "error.Double Die Obverse": "Double Die Obverse",
    "error.Off-Center 25%": "Off-Center 25%",
    "error.Repunched Mint Mark": "Repunched Mint Mark",
    "error.BIE Error": "BIE Error",
    "error.Zinc Bubbles": "Zinc Bubbles",
    "error.Mystery Goo": "Mystery Goo",
    "error.Raymond Mark": "Raymond Mark",
    "error.Smudge Mark": "Smudge Mark",
    "error.None": "None",

    // ---- Penny detail / tally ----
    "penny.grade": "Grade",
    "penny.marks": "Marks",
    "penny.auth": "Auth",
    "penny.market": "Market",
    "penny.rarity": "Rarity",
    "penny.value": "Value",
    "tally.markedPennies": "MARKED PENNIES",
    "tally.keys": "KEYS",

    // ---- Packs ----
    "pack.standard.name": "COPPER GOLD",
    "pack.standard.desc": "50 bank pennies at face value. ",
    "pack.standard.role": "reliable baseline",
    "pack.lucky.name": "LUCKY STARS",
    "pack.lucky.desc":
      "5 pennies Raymond pre-sorted. He's lazy — sometimes he misses a good one.",
    "pack.lucky.role": "cheap key-date variance",
    "pack.premium.name": "PREMIUM",
    "pack.premium.desc": "Hand-picked mints. Good, not great.",
    "pack.premium.role": "expensive quality route",
    "pack.certified.name": "CHIPPEDCOINS CERTIFIED",
    "pack.certified.desc":
      "Wild certified distribution: 15% of the quota up to 3x it. Averages about the quota — but roughly a third of slabs come up short.",
    "pack.certified.role": "quota-scaled controlled risk",
    "pack.lawsuit.name": "LAW SUIT PACK",
    "pack.lawsuit.desc":
      "True gamble: lose 40% of the quota or win up to 5× it. Slight positive edge, brutal variance.",
    "pack.lawsuit.role": "positive-edge true gamble",
    "pack.estate.name": "ESTATE JAR",
    "pack.estate.desc":
      "Grandma copper. Nothing like the smell of copper to make you happy to grieve.",
    "pack.estate.role": "old-copper key hunt",
    "pack.bankbox.name": "CEO PACK",
    "pack.bankbox.desc":
      "A brick straight from the bank counter. Face value in, copper value out.",
    "pack.bankbox.role": "safe automation volume",
    "pack.mold.name": "BASKET OF MOLDY OLD PENNIES",
    "pack.mold.desc": "Cheap old rolls. High error stink, worse condition.",
    "pack.mold.role": "error-focused route",
    "pack.auction.name": "AUCTION LOT",
    "pack.auction.desc":
      "Big promises in a velvet bag. Jackpot profile changes by seed.",
    "pack.auction.role": "seed-dependent jackpot",
    "pack.red.name": "RED PACK",
    "pack.red.desc": "Premium pool, 5× red penny odds. Paid in red.",
    "pack.red.role": "red currency supply",
    "pack.smudge.name": "SMUDGE PACK",
    "pack.smudge.desc":
      "5 guaranteed Smudge Marks and 5 clean pennies. Every clean penny in the pack makes each smudge worth 5% more.",
    "pack.smudge.role": "mark synergy",

    "dailyLead.keyScout.name": "KEY-DATE LEAD",
    "dailyLead.qualityDesk.name": "QUALITY LEAD",
    "dailyLead.cashRoute.name": "CASH LEAD",

    // ---- Pack mastery ranks ----
    "mastery.0": "Familiar",
    "mastery.1": "Specialist",
    "mastery.2": "Expert",
    "mastery.3": "Raymond Certified",

    // ---- Counter ----
    "counter.table": "RAYMOND'S FOLDING TABLE",
    "counter.stats": ({ opened, avg }) =>
      `Total Opened: ${opened} • Avg Roll: ${avg}`,
    "counter.packCount": ({ size }) => `${size} pennies • `,
    "counter.toCrack": "to crack",
    "counter.mastery": "MASTERY",
    "counter.trained": "TRAINED",
    "counter.opened": "OPENED",
    "counter.freeSample":
      "FREE SAMPLE — ONE PER RUN, YOURS FOR UNLOCKING THIS PACK",
    "counter.freeSampleShort": "FREE SAMPLE",
    "counter.then": "THEN",
    "counter.dailyLead": "TODAY",
    "counter.huntHeat": ({ streak, max, bonus }) =>
      `HUNT HEAT ${streak}/${max} · +${bonus}% key odds`,
    "counter.redCashCapstone": ({ price }) =>
      `Premium pool, 5× red penny odds. Cash capstone — ${price}.`,
    "counter.packProgress": "PACK PROGRESS",
    "counter.buyerBoard": "BUYER BOARD",
    "counter.buyerReady": ({ ready, total }) => `${ready}/${total} READY`,
    "counter.buyerNext": ({ have, count }) => `NEXT BUYER ${have}/${count}`,
    "counter.locked": ({ reason }) => `LOCKED — ${reason}`,
    "counter.claimSample": "CLAIM FREE SAMPLE",
    "counter.buyingLocked": "BUYING LOCKED — NEVER WORK AGAIN",
    "counter.lockedShort": "LOCKED",
    "counter.buy": ({ price }) => `BUY — ${price}`,
    "counter.buyingLockedTitle":
      "NEVER WORK AGAIN permanently locked pack buying. Free packs can still be opened.",
    "counter.tooTired": ({ energy }) => `TOO TIRED — needs ${energy}`,
    "counter.tooTiredTitle":
      "Out of energy — END DAY to refill, or grab a drink.",
    "counter.crack": ({ owned }) => `CRACK (${owned})`,

    "counter.copperGod": "COPPER IS HIS GOD !!!",
    "counter.endDay": "END DAY",

    "debt.ledger": "RAYMOND'S LEDGER",
    "debt.weekDay": ({ week, day, days }) =>
      `Week ${week} — Day ${day} / ${days}`,
    "debt.energyLeft": "ENERGY LEFT",
    "debt.earned": "EARNED THIS WEEK",
    "debt.goal": "WEEKLY QUOTA",
    "debt.cash": "CURRENT CASH",
    "debt.owed": "DEBT OWED",
    "debt.activity": ({ pennies, rolls }) =>
      `${pennies} pennies · ${rolls} rolls`,
    "debt.quotaRemaining": ({ amount }) => `${amount} still needed`,
    "debt.quotaMet": "Quota covered",
    "debt.availableAfterDebt": ({ amount }) => `${amount} available after debt`,
    "debt.streak": ({ streak, limit }) => `Debt streak ${streak}/${limit}`,
    "debt.redBoost": ({ mult }) => `${mult}x value · kept through resets`,
    "debt.payWithCash": ({ amount }) => `PAY ${amount} DEBT WITH CASH`,
    "debt.tradeToClear": "TRADE TO CLEAR DEBT",
    "debt.backToTable": "BACK TO TABLE",
    "debt.raymondQuote":
      "“Reset means you walk away with the red ones. Everything else stays on my table.” — Raymond",

    "col.headKicker": "RAYMOND'S",
    "col.headTitle": "COLLECTION",
    "col.pennies": "PENNIES",
    "col.albums": "ALBUMS",
    "col.packMastery": "PACK MASTERY",
    "col.pennypedia": "PENNYPEDIA",
    "col.sortingTray": "SORTING TRAY",
    "col.sortingAvailable": "DAILY BONUS: 2 MP + 1 MP CLEAN",
    "col.sortingClaimed": "DAILY BONUS CLAIMED",
    "col.sortingOpen": "Open Sorting Tray in a new tab",
    "col.achievements": "ACHIEVEMENTS",
    "col.contracts": "CONTRACTS",
    "col.filter.ALL": "ALL",
    "col.filter.KEY": "KEY",
    "col.filter.ERROR": "COIN ERROR",
    "col.filter.MINT": "MINT",
    "col.summary": ({ pennies, sets }) =>
      `${pennies} pennies • ${sets} unique year-mints`,
    "col.noMatch": "No pennies match. Go crack some rolls, kid.",

    "items.headKicker": "PERMANENT",
    "items.headTitle": "ITEMS",
    "items.wallet": "WALLET",
    "items.charms": "CHARMS",
    "items.clean": "CLEAN",
    "items.slot": ({ n }) => `SLOT ${n}`,
    "items.slotActive": ({ n }) => `SLOT ${n} · ACTIVE`,
    "items.activeSlot": ({ n }) => `ACTIVE · SLOT ${n}`,
    "items.placeHere": "PLACE HERE",
    "items.empty": "EMPTY",
    "items.clickToEquip": "Click to equip selected Dollar",
    "items.winFromGumball": "Win a Dollar from the Gumball Machine",
    "items.clickToReplace": "Click to replace",
    "items.clickToRemove": "Click to remove",
    "items.selectASlot": "SELECT A SLOT",
    "items.inventory": "INVENTORY",
    "items.clickToUnequip": "click to unequip",
    "items.clickAWalletSlot": "click a wallet slot",
    "items.clickToPlace": "click to place",
    "items.raymondValue": "Raymond value: $0.00",
    "items.sixSlots": "SIX ACTIVE SLOTS",
    "items.dollarWallet": "DOLLAR WALLET",
    "items.walletBlurb":
      "Dollars are worthless to Raymond, but their effects are active while placed here. Click or drag to edit the grid.",
    "items.nextDayValue": "Next-day value:",
    "items.bonusActive": "1.5x ACTIVE",
    "items.smudgeBoost": "Smudge copper boost:",
    "items.dollarMarks": "Dollar marks:",
    "items.raymondPaysZero": "Raymond pays $0",
    "items.walletLocked":
      "The wallet becomes editable after your first Dollar drops from Raymond's Gumball Machine.",
    "items.ownedDollars": "OWNED DOLLARS",
    "items.walletInventory": "WALLET INVENTORY",
    "items.noDollars":
      "No Dollars yet. Each Gumball roll has a 20% base chance.",
    "dollar.allWork.name": "ALL WORK AND NO PLAY DOLLAR",
    "dollar.allWork.quote": "Full battery. Empty calendar.",
    "dollar.allWork.desc":
      "End a day at full energy to make pennies worth 1.5x the next day.",
    "dollar.smudgeDollar.name": "DOLLAR OF SMUDGE",
    "dollar.smudgeDollar.quote": "Usually used to buy Churu.",
    "dollar.smudgeDollar.desc":
      "+1% copper price this week for every Smudge penny found this week.",
    "dollar.plainSimple.name": "PLAIN AND SIMPLE",
    "dollar.plainSimple.quote": "One more mark cannot hurt.",
    "dollar.plainSimple.desc":
      "Pennies below Week - 3 marks have a 15% chance to gain a free mark.",
    "dollar.princess.name": "PRINCESS DOLLAR",
    "dollar.princess.quote": "Girl math money power",
    "dollar.princess.desc":
      "Once per pack, choose one free mark from three random options for the penny currently on the table.",
    "charm.energyCharm.name": "ENERGY CHARM",
    "charm.energyCharm.desc":
      "Carries 75% of energy above your maximum into the next day.",
    "charm.smudgeCharm.name": "SMUDGE CHARM",
    "charm.smudgeCharm.desc":
      "Adds a flat 5% Smudge Mark roll to every penny, in every week.",

    "charm.owned": "OWNED",
    "charm.notFound": "NOT FOUND",
    "charm.energyLive": ({ energy }) => `${energy} energy would carry tonight`,
    "charm.smudgeLive": "5% Smudge Mark chance is live on every penny",
    "charm.smudgeDormant": "Smudge cannot roll from this charm yet",
    "charm.gumballItems": "GUMBALL ITEMS",
    "charm.blurb":
      "Charm effects are passive as soon as the first copy is owned. Duplicate charms stack logarithmically.",

    "crew.pennyCrew": "PENNY CREW",
    "crew.crewBlurb":
      "They buy assigned packs at a 25% crew discount and open them at day end. Tired workers recover overnight.",
    "crew.workers": "WORKERS",
    "crew.factories": "FACTORIES",
    "crew.factoriesLocked": "FACTORIES LOCKED",
    "crew.mines": "MINES",
    "crew.minesLocked": "MINES LOCKED",
    "crew.paused": "PAUSED",
    "crew.ready": "READY",
    "crew.needsBudget": "NEEDS BUDGET",
    "crew.needsEnergy": "NEEDS ENERGY",
    "crew.noSpecialty": "No specialty",
    "crew.metaLine": ({ packs, pennies, earned }) =>
      `${packs} packs · ${pennies} pennies · ${earned} earned`,
    "crew.on": "ON",
    "crew.off": "OFF",
    "crew.name": "NAME",
    "crew.assignment": "ASSIGNMENT",
    "crew.specialization": "SPECIALIZATION",
    "crew.renameTitle": "NAME THIS PENNY MONKEY",
    "crew.renameHint": "MONKEY NAME",
    "crew.cancel": "CANCEL",
    "crew.saveName": "SAVE NAME",
    "crew.renameRequired": "Enter a name.",
    "crew.budget": "BUDGET",
    "crew.nextPack": ({ cost }) => `Next pack: ${cost}`,
    "crew.energy": "ENERGY",
    "crew.needs": "Needs",
    "crew.nextBellRecovery": ({ energy }) => `Next bell: +${energy}`,
    "crew.specialized": "Specialized",
    "crew.readyToSpec": "Ready to specialize",
    "crew.xpToSpec": ({ xp }) => `${xp} XP to specialty`,
    "crew.pickAt50": "Pick at 50 XP",
    "crew.reclaim": "RECLAIM",
    "crew.drink": "DRINK",
    "crew.hire": "HIRE",
    "crew.raymondExplains": "RAYMOND EXPLAINS",
    "crew.noCrew":
      "No crew yet. Bring Raymond enough pipes and hire your first penny monkey.",
    "crew.copperFactories": "COPPER FACTORIES",
    "crew.factoryBlurb":
      "Factories turn Raymond's operation into an industrial pipeline. They pay cash every night before crew opens packs.",
    "crew.factoryLocked": ({ amount }) =>
      `Unlocks after ${amount} lifetime earned.`,
    "crew.copperMines": "COPPER MINES",
    "crew.mineBlurb":
      "Mines produce pipes every night. Pipes hire workers, open mines, and feed the late-game operation.",
    "crew.mineLocked": "Unlocks after your first factory.",
    "crew.owned": "OWNED",
    "crew.open": "OPEN",
    "crew.upgrade": "UPGRADE",
    "crew.lvl": "Lvl",
    "crew.daily": "DAILY",
    "crew.buyFactory": "BUY FACTORY",
    "crew.openMine": "OPEN MINE",
    "spec.sorter.name": "Sorter",
    "spec.sorter.desc": "+grade odds",
    "spec.historian.name": "Historian",
    "spec.historian.desc": "+old/key odds",
    "spec.scrapper.name": "Scrapper",
    "spec.scrapper.desc": "+pipe finds",
    "spec.hype.name": "Hype Rat",
    "spec.hype.desc": "+worker sale value",
    "spec.red.name": "Red Hunter",
    "spec.red.desc": "+red penny odds",

    "shop.deals": "RAYMOND'S DEALS",
    "shop.tab.upgrades": "TOOLS",
    "shop.tab.supplies": "SUPPLIES",
    "shop.tab.gumball": "GUMBALL",
    "shop.tab.red": "RED CORNER",
    "shop.tab.comfort": "COMFORT",
    "shop.tab.market": "MARKET",
    "shop.lvl": "lvl",
    "shop.owned": "OWNED",
    "shop.unlock": "UNLOCK",
    "shop.week": ({ n }) => `WEEK ${n}`,
    "shop.week2": "WEEK 2",
    "shop.buyFor": ({ price }) => `BUY ${price}`,
    "shop.tuneFor": ({ price }) => `TUNE ${price}`,
    "shop.pennyPrinters": ({ n }) => `Penny Printers ×${n}`,
    "shop.penniesPerDay": ({ n }) => `${n} pennies/day`,
    "shop.buyFirstPrinter": "Buy your first printer.",
    "shop.raymondPaysEach": ({ cents }) => `Raymond pays ${cents}¢ each.`,
    "shop.printerTuning": "Printer Tuning",
    "shop.tuningDesc": ({ per, next }) =>
      `${per} pennies per printer per night. Next level: ${next}.`,
    "shop.buyPrinterFirst": "Buy a printer first.",
    "shop.requires": ({ req }) => `Requires ${req}`,
    "shop.thisBranch": "this branch",
    "shop.rollsOnCounter":
      "Bank rolls live on the <b>COUNTER</b> now — flip through them at Raymond's table.",
    "shop.cupsToday": "Cups today:",
    "shop.drinkEnergy": ({ mult }) => `drink energy ×${mult}`,
    "shop.startWith": "start with",
    "shop.halfDrink": "HALF AN ENERGY DRINK",
    "shop.fullDrink": "FULL ENERGY DRINK",
    "shop.today": "today",
    "shop.fullDrinkUnlocks": "Full energy drink unlocks <b>Day 3</b>",
    "shop.cupCapHit": "Daily cup cap hit — unlock refill upgrades",
    "shop.glizzy": "GRIZLY GLIZZY",
    "shop.left": ({ have, max }) => `${have}/${max} left`,
    "shop.unlockGrill": "Unlock Grizly Glizzes Grill",
    "shop.packBuyingLocked": "PACK BUYING LOCKED — NEVER WORK AGAIN",
    "shop.dailyRedOwned": "Daily Red Pack access owned.",
    "shop.dailyRedAccess": "DAILY RED PACK ACCESS",
    "shop.fullRecharge": "FULL RECHARGE",
    "shop.energyBackTo": "energy back to",
    "shop.clearDebt": ({ amount }) => `CLEAR ${amount} DEBT`,
    "shop.forgivesHalf": "Raymond forgives half",
    "shop.maxEnergy": "Max energy:",
    "gumball.raymonds": "RAYMOND'S",
    "gumball.itemMachine": "ITEM MACHINE",
    "gumball.shopRoll": "SHOP ROLL",
    "gumball.machine": "GUMBALL MACHINE",
    "gumball.blurb": ({ n }) =>
      `Spend 5 mastery points for one roll. Dollars auto-fill the first open wallet slot; free bundles contain ${n} unlocked penny packs.`,
    "gumball.charmItem": "CHARM ITEM",
    "gumball.dollar": "DOLLAR",
    "gumball.nothing": "NOTHING",
    "gumball.roll": "ROLL THE MACHINE",
    "gumball.lastDrop": "LAST DROP",
    "gumball.recentDrops": ({ n }) => `RECENT DROPS · ${n} TOTAL`,
    "gumball.noRolls": "No rolls yet.",
    "gumball.title.item": "CHARM DROP",
    "gumball.title.bundle": "FREE PACK BUNDLE",
    "gumball.title.dollar": "DOLLAR DROP",
    "gumball.title.nothing": "EMPTY DROP",
    "gumball.hint.dollar": "Placed in the first open wallet slot.",
    "gumball.hint.bundle": ({ n }) =>
      `${n} unlocked penny packs added to your counter.`,
    "gumball.hint.item": "Charm effects are active as soon as you own it.",
    "gumball.hint.nothing":
      "Some mastery points were refunded. The next pull cannot be empty.",
    "gumball.missLabel": ({ n }) =>
      `NO DROP · ${n} MP RETURNED · NEXT PULL PROTECTED`,
    "tool.magnifier.name": "Better Magnifier",
    "tool.magnifier.desc": "+error detection & value. +6% error chance/lvl",
    "tool.gloves.name": "Cheap Coin Gloves",
    "tool.gloves.desc": "Improves condition. +12% grade roll/lvl",
    "tool.grader.name": "Suspicious Grader Contact",
    "tool.grader.desc": "Better auth odds. -15% auth threshold/lvl",
    "tool.radar.name": "Raymond's Copper Radar",
    "tool.radar.desc": "+old penny odds. +2% key chance/lvl",
    "supply.koontzCups.name": "KOONTZ CUPS",
    "supply.koontzCups.tag": "CUP",
    "supply.koontzCups.desc":
      "+20% drink size and energy. Drinks cost 2% more.",
    "supply.chenCup.name": "CHEN CUP",
    "supply.chenCup.tag": "CUP",
    "supply.chenCup.desc": "+40% drink size and energy. Half the Koontz price.",
    "supply.cupPrinter.name": "CUP PRINTER",
    "supply.cupPrinter.tag": "CAP",
    "supply.cupPrinter.desc": "+150% to total allowed energy drinks per day.",
    "supply.refillBottoms.name": "LESS BOTTOMS ON REFILLS",
    "supply.refillBottoms.tag": "CAP",
    "supply.refillBottoms.desc": "+2 to the capped amount of cups per day.",
    "supply.grizlyGrill.name": "GRIZLY GLIZZIES GRILL",
    "supply.grizlyGrill.tag": "GLIZZY",
    "supply.grizlyGrill.desc":
      "Unlock hot dogs. They cost 10% of quota, overfill energy today, and restore 50% max energy.",
    "supply.glizzyUpdates.name": "GLIZZY UPDATES",
    "supply.glizzyUpdates.tag": "GLIZZY",
    "supply.glizzyUpdates.desc":
      "+5% max-energy restored and +1 glizzy per day per stack.",
    "supply.gentryGoon.name": "GENTRY GOON",
    "supply.gentryGoon.tag": "GOON",
    "supply.gentryGoon.desc":
      "Bullies the game dev into +1 of each cup type per day. This happens in real life so be careful.",
    "supply.copperGrail.name": "COPPER GRAIL",
    "supply.copperGrail.tag": "GRAIL",
    "supply.copperGrail.desc":
      "All cup upgrades get a 50% bonus per stack. Costs 1 billion pennies per stack.",
    "bedding.1.name": "RAYMOND'S PILLOW",
    "bedding.1.desc": ({ energy }) =>
      `Raymond sells you his pillow. Max energy becomes ${energy}.`,
    "bedding.2.name": "BETTER BED",
    "bedding.2.desc": ({ energy }) =>
      `A real bed for long penny nights. Max energy becomes ${energy}.`,

    "quote.0": "The Mint quit. Raymond did not.",
    "quote.1":
      "Copper is the future, kid. Banks are still selling it for a cent.",
    "quote.2": "Zinc is a government scam. Trust copper.",
    "quote.3": "I saw a 1909-S in a parking lot once. Never forgot.",
    "quote.4":
      "Raymond's gut says hype is up. Raymond's gut is 90% starbux fruit cups and anger.",
    "quote.5": "Hoard the brown metal. They are not making more cents.",
    "quote.6": "Face value at the bank. More than face value in my paws.",
    "quote.7": "That penny smells like 1955. Or tuna.",
    "quote.8": "My cousin knows a guy who knows copper.",

    "tree.unlocked": "UNLOCKED",
    "tree.available": "AVAILABLE",
    "tree.locked": "LOCKED",
    "tree.cat.draft": "COPPER DRAFT",
    "tree.cat.bucket": "COPPER BUCKET",
    "tree.cat.supplies": "SUPPLY TREE",
    "tree.cat.mastery": "PACK TREE",
    "tree.cat.red": "RED PENNIES",
    "tree.cat.dollars": "DOLLAR TREE",
    "tree.cat.market": "MARKET",
    "tree.cat.industry": "INDUSTRY",
    "tree.cat.clauses": "RUN CLAUSES",
    "tree.permanentBranch": "PERMANENT BRANCH",
    "tree.weeklyRoute": "WEEKLY ROUTE",
    "tree.cashBranch": "CASH BRANCH",
    "tree.crewBranch": "CREW BRANCH",
    "tree.runRules": "RUN RULES",
    "tree.draftTitle": "COPPER DRAFT TREE",
    "tree.draftCopy":
      "Choose one of three permits each week. Owned permits stack into the current run.",
    "tree.permitDesk": "RAYMOND'S PERMIT DESK",
    "tree.choiceWaiting": "A choice is waiting",
    "tree.filedThisWeek": "Filed for this week",
    "tree.choosePermit": "CHOOSE PERMIT",
    "tree.supplyTitle": "SUPPLY UNLOCK TREE",
    "tree.supplyCopy":
      "Follow prerequisite lines to expand cups, capacity, glizzies, and Raymond's industrial appetite.",
    "tree.startsAtCounter": "Starts at Raymond's counter",
    "tree.industryTitle": "INDUSTRY TREE",
    "tree.industryCopy":
      "Spend mastery points on the monkeys, the printers, and the machines that outlive any single run.",
    "tree.shopFloor": "RAYMOND'S SHOP FLOOR",
    "tree.crewMilestone": "CREW MILESTONE",
    "tree.crewStats": ({ n, energy }) =>
      `${n} monkey${n === 1 ? "" : "s"} · ${energy} max energy each`,
    "tree.crewLockedCopy": ({ week, mp }) =>
      `Bank week ${week} to hire monkeys and reveal the shop floor. Raymond includes ${mp} starter MP.`,
    "tree.bankWeekCrew": ({ week }) => `Bank week ${week} to unlock the crew.`,
    "tree.dollarCopy":
      "OR nodes are irreversible choices. Dollar effects count the six bills placed in your Items wallet.",
    "tree.sixSlotWallet": "SIX-SLOT WALLET",
    "tree.walletStats": ({ owned, active, pct }) =>
      `${owned} owned · ${active} active · Gumball Dollar chance ${pct}%`,
    "tree.branch": "BRANCH",
    "tree.orShort": "OR",
    "tree.or": " or ",
    "tree.orLockedBy": ({ name }) => `OR choice locked by ${name}.`,
    "tree.requiresEither": ({ list }) => `Requires either ${list}.`,
    "tree.max5": "MAX 5",
    "tree.branchAPick": "BRANCH A · PICK ONE",
    "tree.branchATitle": "ACQUISITION OR MARKS",
    "tree.branchBPick": "BRANCH B · PICK ONE",
    "tree.branchBTitle": "THE SPECIALISTS OR RETIREMENT",
    "tree.branchB1": "BRANCH B.1 · PICK ONE CAPSTONE",
    "tree.automationTitle": "PACK AUTOMATION TREE",
    "tree.automationCopy":
      "Spend mastery points from opened packs to open more packs, faster.",
    "tree.redTitle": "RED PENNY TREE",
    "tree.redCopy":
      "Expensive, and paid in red pennies. Grows red value and red supply until Raymond stops pretending this is a normal tree.",
    "tree.marketTitle": "MARKET MANIPULATION TREE",
    "tree.marketCopy":
      "Press releases, coffee leverage, the copper desk, and the glizzy economics that follow.",
    "tree.system": "SYSTEM",
    "tree.clauseTitle": "RAYMOND'S CLAUSE TREE",
    "tree.clauseCopy":
      "Three clauses are filed into each run. Green angles help; red pressure changes the rules against you.",
    "tree.activeCount": ({ n }) => `${n}/3 ACTIVE`,
    "tree.pressure": "PRESSURE",
    "tree.angle": "ANGLE",
    "tree.notFiled": "Not filed in this run.",
    "tree.unlocksWeek": ({ week }) => `Unlocks week ${week}.`,
    "branch.automation.title": "PACK AUTOMATION",
    "branch.automation.copy":
      "Keep the original bundle and automation nodes here.",
    "branch.red.title": "RED PENNY BRANCH",
    "branch.red.copy":
      "Lane A buys red value. Lane B buys red supply. They meet at the Red Dollar.",
    "branch.market.title": "MARKET MANIPULATION BRANCH",
    "branch.market.copy":
      "Press releases, coffee leverage, trading the copper desk like it owes you money, and the fast food economics that follow.",

    "draft.key_hole.name": "KEYHOLE MAGNIFIER",
    "draft.key_hole.tag": "HUNT",
    "draft.key_hole.desc": "+0.4% key-date chance per stack.",
    "draft.mint_whisperer.name": "MINT WHISPERER",
    "draft.mint_whisperer.tag": "GRADE",
    "draft.mint_whisperer.desc": "Better grades and +4% value per stack.",
    "draft.error_desk.name": "ERROR DESK",
    "draft.error_desk.tag": "ERROR",
    "draft.error_desk.desc": "+4% error chance and +10% error value per stack.",
    "draft.red_signal.name": "RED SIGNAL",
    "draft.red_signal.tag": "RED",
    "draft.red_signal.desc": "+0.035% red chance per stack.",
    "draft.bank_friend.name": "BANK TELLER FRIEND",
    "draft.bank_friend.tag": "ECONOMY",
    "draft.bank_friend.desc": "Penny packs cost 8% less per stack.",
    "draft.floor_mattress.name": "FLOOR MATTRESS",
    "draft.floor_mattress.tag": "ENERGY",
    "draft.floor_mattress.desc": "+8 maximum energy per stack.",
    "draft.fake_receipts.name": "FAKE RECEIPTS",
    "draft.fake_receipts.tag": "DEBT",
    "draft.fake_receipts.desc": "Raymond's weekly quota falls 6% per stack.",
    "draft.raw_pipeline.name": "RAW PIPELINE",
    "draft.raw_pipeline.tag": "RAW",
    "draft.raw_pipeline.desc": "Raw coins gain 20% value per stack.",
    "draft.wrapper_twice.name": "WRAPPER TWICE",
    "draft.wrapper_twice.tag": "MASTERY",
    "draft.wrapper_twice.desc":
      "Pack mastery value bonuses count 50% stronger.",
    "industry.printerGuy.name": "THE PRINTER GUY !",
    "industry.printerGuy.tag": "PRINTER",
    "industry.printerGuy.desc": "+40% copper penny printer output per stack.",
    "industry.bananas.name": "BANANAS",
    "industry.bananas.tag": "CREW",
    "industry.bananas.desc": "+50% max energy for every monkey per stack.",
    "industry.monkeyLuck.name": "MONKEY LUCK",
    "industry.monkeyLuck.tag": "MARKS",
    "industry.monkeyLuck.desc":
      "+5% beneficial mark chance, +5% value for crew pennies, and -15% monkey pack cost per stack.",
    "industry.industrialist.name": "MINES AND FACTORIES",
    "industry.industrialist.tag": "INDUSTRY",
    "industry.industrialist.desc":
      "+20% factory income and mine pipes per stack.",
    "industry.doctorGenius.name": "DOCTOR GENIUS MONKEYS",
    "industry.doctorGenius.tag": "APES",
    "industry.doctorGenius.desc":
      "Apes strong together. At day end the crew trades budget between each other so no monkey idles broke while another hoards.",
    "industry.beerBoy.name": "BEER BOY",
    "industry.beerBoy.tag": "DRINK",
    "industry.beerBoy.desc":
      "DRINK DRINK DRINK — every monkey you hire pours you a free drink.",
    "industry.superEnergyMan.name": "SUPER ENERGY MAN",
    "industry.superEnergyMan.tag": "ENERGY",
    "industry.superEnergyMan.desc":
      "Every point of energy you gain past your max gives your monkeys +2% max energy.",
    "dollarTree.makeItRain.name": "MAKE IT RAIN",
    "dollarTree.makeItRain.desc":
      "+5 percentage points to the Gumball Machine's Dollar chance per stack (taken from the item chance).",
    "dollarTree.dollarsOverPennies.name": "DOLLARS > PENNIES",
    "dollarTree.dollarsOverPennies.desc":
      "Every Dollar in your wallet gives one free mark to a random penny in every pack.",
    "dollarTree.raymondSmudge.name": "RAYMOND & SMUDGE",
    "dollarTree.raymondSmudge.desc":
      "Raymond- and Smudge-marked pennies gain 20% value and one free mark for every four marks they carry.",
    "dollarTree.neverWorkAgain.name": "NEVER WORK AGAIN",
    "dollarTree.neverWorkAgain.quote":
      "I'll stop working when I am dead, or die from a work tantrum related stroke",
    "dollarTree.neverWorkAgain.desc":
      "CEO packs are worth 3x and five arrive free each day. Pack buying is locked forever; weekly quotas fall a flat 5%.",
    "dollarTree.georgeWashington.name":
      "GEORGE WASHINGTON OWNED PEOPLE TILL THE DAY HE DIED",
    "dollarTree.georgeWashington.desc":
      "Every Dollar in your wallet adds one free mark to every penny in every pack.",
    "dollarTree.oopsAllSmudge.name": "OOPS! ALL SMUDGE PENNIES",
    "dollarTree.oopsAllSmudge.desc": "Every penny rolls a Smudge Mark first.",

    "mastery.up.rubberBands.name": "RUBBER BANDS",
    "mastery.up.rubberBands.desc":
      "8% chance per stack that opening a pack doesn't use it up. 13 stacks and packs are free forever. Costs +5 MP every 5 stacks.",
    "mastery.up.box.name": "BOX",
    "mastery.up.box.desc":
      "After each week summary, every pack you own has a 5% chance per stack to duplicate.",
    "mastery.up.uber.name": "UBER FOR COPPER",
    "mastery.up.uber.desc":
      "A free Copper Gold pack arrives pre-opened every day.",
    "mastery.up.amazon.name": "AMAZON FOR COPPER",
    "mastery.up.amazon.desc":
      "Each day, buy and pre-open one of every unlocked penny pack you can afford.",
    "mastery.up.copperGod.name": "COPPER IS HIS GOD !!!",
    "mastery.up.copperGod.desc":
      "Buy and open every selected pack you can afford at once, capped by energy.",
    "mastery.up.electricBands.name": "ELECTRIC RUBBER BANDS",
    "mastery.up.electricBands.desc":
      "Opening a pack costs 15% less energy per stack, down to a 1 energy floor. Cost doubles each stack.",
    "mastery.up.studentBands.name": "STUDENT BANDS",
    "mastery.up.studentBands.desc":
      "+20% chance per stack to earn a bonus MP whenever you earn one. Cost x5 each stack.",
    "mastery.up.preOpen.name": "PRE OPEN",
    "mastery.up.preOpen.desc":
      "2 extra free Copper Gold packs arrive pre-opened each day, per stack. Cost doubles each stack.",
    "mastery.up.anyPackOpen.name": "SUPPLIER ON SPEED DIAL",
    "mastery.up.anyPackOpen.desc":
      "4 free packs of a random unlocked type arrive pre-opened each day, per stack. Cost doubles each stack.",
    "mastery.up.redValue1.name": "RED PENNY WORTH PART 1",
    "mastery.up.redValue1.desc": "Red pennies are worth $2 more.",
    "mastery.up.redPackOdds.name": "RED PACK ODDS",
    "mastery.up.redPackOdds.desc": "Red pennies are 2x as common in Red packs.",
    "mastery.up.redValue2.name": "RED PENNY WORTH PART 2",
    "mastery.up.redValue2.desc": "Red pennies are worth an extra $10.",
    "mastery.up.freeRedDrinkPack.name": "FREE RED PACK WITH DRINKS",
    "mastery.up.freeRedDrinkPack.desc":
      "Every day you buy an energy drink, you also get a free Red Pack.",
    "mastery.up.redValue3.name": "RED PENNY WORTH PART 3",
    "mastery.up.redValue3.desc":
      "All permanent red penny value gains rise by 2% of total value.",
    "mastery.up.breakTheGame.name": "BREAK THE GAME BUTTON",
    "mastery.up.breakTheGame.desc":
      "Red Packs cost gold instead: current red pack cost x 500,000.",
    "mastery.up.redGoalRisk.name": "RED DOLLAR SAFETY CLAUSE",
    "mastery.up.redGoalRisk.desc":
      "Add 100% to the weekly quota. If you never go into debt, red pennies gain +10% value; debt makes Raymond demand a re-buy.",
    "mastery.up.redDollar.name": "RED DOLLAR",
    "mastery.up.redDollar.desc":
      "Everything positive is worth 10x. Anything negative gets +1000 cents.",
    "mastery.up.kuntsButton.name": "KUNT'S BUTTON",
    "mastery.up.kuntsButton.desc":
      "Press releases cost half as much and do 20% more.",
    "mastery.up.freeCoffee.name": "FREE COFFEE",
    "mastery.up.freeCoffee.desc":
      "+25% max energy. Auto-free coffee triggers once per day below 15% energy. All free coffee is capped at 3 per day.",
    "mastery.up.hideSupply.name": "GENIUS MOVE",
    "mastery.up.hideSupply.desc":
      "Hide supply in the Market tab for 50% of your cash. While hidden, market activity rises 1% per 5,000 pennies opened.",
    "mastery.up.coffeeRaymond6.name": "FREE COFFEE ON SIX",
    "mastery.up.coffeeRaymond6.desc":
      "Every 6 pennies found in the same pack grants a free coffee, up to the daily cap.",
    "mastery.up.coffeePunchCard.name": "COFFEE PUNCH CARD",
    "mastery.up.coffeePunchCard.desc":
      "+1 to the daily free-coffee cap per stack. Starts at 3; maximum 8.",
    "mastery.up.smudgeGlizzy.name": "SMUDGE GLIZZY",
    "mastery.up.smudgeGlizzy.desc":
      "Get one free Glizzy each day while you have found a Smudge penny in the last 7 days.",
    "mastery.up.irFriends.name": "I HAVE FRIENDS IN IR",
    "mastery.up.irFriends.desc":
      "Market actions are half off the first time you press them each day.",
    "mastery.up.marketSetPrice.name": "SET THE PRICE",
    "mastery.up.marketSetPrice.desc":
      "Pick a market direction. Guess right and today's gains rise 15%; guess wrong and Raymond hands you $100 and a free copper printer.",
    "mastery.up.suedForGlizzies.name": "SUED FOR EVERY GLIZZY YOU HAVE",
    "mastery.up.suedForGlizzies.desc":
      "Instead of getting glizzies, you get 20% of your copper printers as pipes. Every energy gain also awards a Smudge Mark penny.",
    "mastery.up.glizzyGentry.name": "GLIZZY GENTRY",
    "mastery.up.glizzyGentry.desc":
      "SUCK UM DOWN. The first Glizzy you eat each day refunds one Glizzy, and a good weekly summary grants 2 more.",
    "term.bank_markup.name": "BANK MARKUP",
    "term.bank_markup.desc": "Penny packs cost 60% more.",
    "term.raymonds_share.name": "RAYMOND'S SHARE",
    "term.raymonds_share.desc": "Weekly quotas are 25% higher.",
    "term.sealed_premium.name": "SEALED PREMIUM",
    "term.sealed_premium.desc":
      "Premium, certified and red packs are unavailable.",
    "term.hype_seizure.name": "HYPE SEIZURE",
    "term.hype_seizure.desc": "Copper hype moves twice as violently.",
    "term.error_hunt.name": "ERROR HUNT",
    "term.error_hunt.desc": "More errors; error pennies sell for 20% more.",
    "term.red_weather.name": "RED WEATHER",
    "term.red_weather.desc": "Red penny odds are sharply higher.",
    "term.copper_crazed.name": "COPPER CRAZED",
    "term.copper_crazed.desc": "Copper is +15%; zinc is -25%.",
    "term.raymonds_friend.name": "RAYMOND'S FRIEND",
    "term.raymonds_friend.desc": "Raymond lowers the weekly quota by 12%.",
    "term.raw_deal.name": "RAW DEAL",
    "term.raw_deal.desc": "Raw coins gain 30%; authenticated coins lose 10%.",

    "tree.categories": "CATEGORIES",
  },

  es: {
    "menu.kicker": "RAYMOND PRESENTA",
    "menu.title": "PENNY QUEST",
    "menu.subtitle":
      "EL COBRE ES VIDA // LOS ROLLOS ESTÁN ABIERTOS // RAYMOND VIGILA",
    "menu.continue": "CONTINUAR",
    "menu.start": "EMPEZAR",
    "menu.duel": "DUELOS DE RAYMOND",
    "menu.restart": "REINICIAR",
    "menu.credits": "CRÉDITOS",
    "menu.translation": "IDIOMA",
    "menu.settings": "AJUSTES",
    "menu.active": "Activo",
    "menu.selectLanguage": "SELECCIONAR IDIOMA",
    "menu.languageFoot": "La selección de idioma se aplica a todo el juego.",
    "menu.languageSelected": ({ language }) => `${language} seleccionado.`,
    "menu.noSave":
      "No hay partida guardada. Continuar inicia la introducción de Raymond.",
    "menu.saveFound": ({ week, day }) =>
      `Partida encontrada: Semana ${week}, Día ${day}. Continuar vuelve al mostrador.`,
    "menu.closeCredits": "Cerrar créditos",
    "menu.closeTranslation": "Cerrar idioma",

    "tab.openPacks": "ABRIR ROLLOS",
    "tab.tree": "ÁRBOL",
    "tab.collection": "COLECCIÓN",
    "tab.items": "OBJETOS",
    "tab.shop": "TIENDA",
    "tab.crew": "EQUIPO",
    "tab.debt": "DEUDA",
    "tab.leaderboard": "CLASIFICACIÓN",
    "tab.duel": "DUELO",
    "tab.settings": "AJUSTES",

    "settings.options": "OPCIONES",
    "settings.tab.game": "JUEGO",
    "settings.tab.sound": "SONIDO",
    "settings.tab.visuals": "VISUALES",
    "settings.tab.access": "ACCESIBILIDAD",
    "settings.tab.language": "IDIOMA",
    "settings.redPennies": "Centavos Rojos:",
    "settings.redPenniesNote": ({ mult }) =>
      `(${mult}x valor de centavo, se conserva tras reiniciar)`,
    "settings.resetBonus": "Bono de reinicio:",
    "settings.clearDebtFirst": ({ amount }) =>
      ` — primero salda ${amount} de deuda`,
    "settings.resetRun": "REINICIAR PARTIDA",
    "settings.playTutorial": "VER TUTORIAL",
    "settings.saveData": "DATOS GUARDADOS",
    "settings.saveDataHint":
      "Descarga una copia o reemplaza el progreso de este dispositivo con una exportada antes.",
    "settings.exportSave": "EXPORTAR PARTIDA",
    "settings.importSave": "IMPORTAR PARTIDA",
    "settings.exportSuccess": "Copia de la partida descargada.",
    "settings.exportFailed": "No se pudo descargar la copia de la partida.",
    "settings.importConfirm":
      "¿Importar esta copia? Reemplazará la partida actual de este dispositivo.",
    "settings.importInvalid":
      "Ese archivo no es una copia válida de Penny Quest.",
    "settings.redPerks": "VENTAJAS ROJAS",
    "settings.max": "MÁX",
    "settings.volume": "VOLUMEN",
    "settings.muteSfx": "Silenciar todos los efectos de sonido",
    "settings.muteSfxHint": "Silencia cada clic, crujido y tintineo de caja.",
    "settings.musicVolume": "VOLUMEN DE MÚSICA",
    "settings.muteMusic": "Silenciar música",
    "settings.muteMusicHint":
      "Silencia la música de fondo y de las escenas, aparte de los efectos de sonido.",
    "settings.soundTest": "PRUEBA DE SONIDO",
    "settings.soundClick": "CLIC",
    "settings.soundCash": "CAJA",
    "settings.soundWin": "VICTORIA",
    "settings.uiScale": "ESCALA DE INTERFAZ",
    "settings.visualFilter": "FILTRO VISUAL",
    "settings.reduceFlash": "Reducir destellos y sacudidas de pantalla",
    "settings.reduceMotion": "Reducir movimiento",
    "settings.reduceMotionHint": "Fondo calmado, sin brillo holográfico.",
    "settings.reduceParticles": "Reducir partículas",
    "settings.reduceParticlesHint": "Omite estallidos de monedas y confeti.",
    "settings.highContrast": "Alto contraste",
    "settings.highContrastHint":
      "Texto más oscuro y bordes más gruesos para mejor lectura.",
    "settings.largeText": "Texto más grande",
    "settings.largeTextHint": "Aumenta el tamaño del texto en todo el juego.",
    "settings.analyticsOptOut": "Rechazar analíticas anónimas",
    "settings.analyticsOptOutHint":
      "Nunca se recopilan cookies ni datos personales; esto desactiva por completo los envíos anónimos de conteo de partidas.",

    "filter.film": "Grano de película + tramado",
    "filter.film.desc":
      "Textura arcade por defecto con grano ligero y tinte cobrizo.",
    "filter.crt": "Líneas de CRT",
    "filter.crt.desc": "Líneas clásicas con bordes más oscuros.",
    "filter.pixel": "Rejilla de píxeles",
    "filter.pixel.desc":
      "Rejilla de píxeles visible para una pantalla más tosca.",
    "filter.dither": "Solo tramado",
    "filter.dither.desc": "Tramado con patrón sin bandas de barrido.",
    "filter.loupe": "Lupa de joyero",
    "filter.loupe.desc":
      "Detalle nítido, bordes sutilmente oscuros, brillos metálicos y poca profundidad de campo.",
    "filter.museum": "Vitrina de museo",
    "filter.museum.desc":
      "Iluminación neutra con brillo suave en superficies reflectantes.",
    "filter.auction": "Casa de subastas",
    "filter.auction.desc":
      "Contraste intenso, gradación cobriza cálida y detalles nítidos.",
    "filter.macro": "Fotografía macro",
    "filter.macro.desc":
      "Profundidad de campo mínima, brillos especulares y gran realismo.",
    "filter.collector": "Coleccionista",
    "filter.collector.desc":
      "Ligera textura de papel, tonos cálidos, mucha nitidez y poco posprocesado.",
    "filter.off": "Desactivado",
    "filter.off.desc": "Sin filtro superpuesto.",

    "perk.copperBlood.name": "Sangre de Cobre",
    "perk.copperBlood.desc": "+5% de valor de centavo por nivel.",
    "perk.raymondCredit.name": "Crédito de Raymond",
    "perk.raymondCredit.desc": "-3% en los objetivos semanales por nivel.",
    "perk.packMemory.name": "Memoria de Rollos",
    "perk.packMemory.desc":
      "Empiezas con mejores rollos y desbloqueas niveles antes.",
    "perk.crewUnion.name": "Sindicato del Equipo",
    "perk.crewUnion.desc":
      "+1 XP por trabajador y rollo por nivel. El rango 1 también desbloquea el equipo una semana antes.",
    "perk.marketLies.name": "Mentiras del Mercado",
    "perk.marketLies.desc": "Las acciones de marketing golpean más fuerte.",
    "perk.albumMemory.name": "Memoria de Álbum",
    "perk.albumMemory.desc": "Las bonificaciones de álbum cuentan más.",

    "grade.Mint": "Impecable",
    "grade.Mint.flavor": "Un angelito de cobre perfecto.",
    "grade.Mid": "Decente",
    "grade.Mid.flavor": "Un superviviente de bolsillo respetable.",
    "grade.Meh": "Meh",
    "grade.Meh.flavor": "Técnicamente es dinero.",
    "grade.Mediocre": "Mediocre",
    "grade.Mediocre.flavor": "Ha visto cosas.",
    "grade.GOD DAMN IT GOD DAMN IT": "MALDITA SEA MALDITA SEA",
    "grade.GOD DAMN IT GOD DAMN IT.flavor":
      "Puede que valga menos que un centavo, emocionalmente.",
    "grade.cursed.short": "MALDITO",

    "auth.Strayer Coins": "Strayer Coins",
    "auth.RedCoins Inc.": "RedCoins Inc.",
    "auth.BinThereDoneThat Cards & Coins": "BinThereDoneThat Cards & Coins",
    "auth.Raw / Unverified": "Sin verificar",

    "error.Double Die Obverse": "Doble troquel en anverso",
    "error.Off-Center 25%": "Descentrado 25%",
    "error.Repunched Mint Mark": "Marca de ceca reacuñada",
    "error.BIE Error": "Error BIE",
    "error.Zinc Bubbles": "Burbujas de zinc",
    "error.Mystery Goo": "Baba misteriosa",
    "error.Raymond Mark": "Marca de Raymond",
    "error.Smudge Mark": "Marca de Smudge",
    "error.None": "Ninguno",

    "penny.grade": "Grado",
    "penny.marks": "Marcas",
    "penny.auth": "Verificación",
    "penny.market": "Mercado",
    "penny.rarity": "Rareza",
    "penny.value": "Valor",
    "tally.markedPennies": "CENTAVOS MARCADOS",
    "tally.keys": "CLAVES",

    "pack.standard.name": "ORO DE COBRE",
    "pack.standard.desc":
      "50 centavos de banco a valor nominal. Raymond caza cobre por el margen.",
    "pack.standard.role": "base confiable",
    "pack.lucky.name": "ESTRELLAS DE SUERTE",
    "pack.lucky.desc":
      "5 centavos preseleccionados por Raymond. Es perezoso: a veces se le escapa uno bueno.",
    "pack.lucky.role": "varianza barata de fechas clave",
    "pack.premium.name": "PREMIUM",
    "pack.premium.desc": "Cecas escogidas a mano. Buenas, no geniales.",
    "pack.premium.role": "ruta cara de calidad",
    "pack.certified.name": "CHIPPEDCOINS CERTIFICADO",
    "pack.certified.desc":
      "Distribución certificada salvaje: del 15% del objetivo hasta 3x. Promedia el objetivo, pero un tercio de las cápsulas se queda corto.",
    "pack.certified.role": "riesgo controlado según cuota",
    "pack.lawsuit.name": "PAQUETE DEMANDA",
    "pack.lawsuit.desc":
      "Apuesta real: pierde el 40% del objetivo o gana hasta 5×. Ventaja leve, varianza brutal.",
    "pack.lawsuit.role": "apuesta real con ventaja",
    "pack.estate.name": "TARRO DE HERENCIA",
    "pack.estate.desc":
      "Cobre de la abuela. Nada como el olor a cobre para disfrutar el duelo.",
    "pack.estate.role": "caza de claves de cobre viejo",
    "pack.bankbox.name": "PAQUETE CEO",
    "pack.bankbox.desc":
      "Un ladrillo directo del mostrador del banco. Entra a valor nominal, sale a valor de cobre.",
    "pack.bankbox.role": "volumen seguro de automatización",
    "pack.mold.name": "CESTA DE CENTAVOS MOHOSOS",
    "pack.mold.desc":
      "Rollos viejos y baratos. Mucho error apestoso, peor estado.",
    "pack.mold.role": "ruta centrada en errores",
    "pack.auction.name": "LOTE DE SUBASTA",
    "pack.auction.desc":
      "Grandes promesas en bolsa de terciopelo. El perfil del premio cambia según la semilla.",
    "pack.auction.role": "jackpot según semilla",
    "pack.red.name": "PAQUETE ROJO",
    "pack.red.desc":
      "Fondo premium, 5× de probabilidad de centavo rojo. Se paga en rojo.",
    "pack.red.role": "suministro de moneda roja",
    "pack.smudge.name": "PAQUETE SMUDGE",
    "pack.smudge.desc":
      "5 Marcas de Smudge garantizadas y 5 centavos limpios. Cada centavo limpio del paquete hace que cada smudge valga un 5% más.",
    "pack.smudge.role": "sinergia de marcas",

    "dailyLead.keyScout.name": "PISTA DE FECHA CLAVE",
    "dailyLead.qualityDesk.name": "PISTA DE CALIDAD",
    "dailyLead.cashRoute.name": "PISTA DE EFECTIVO",

    "mastery.0": "Familiarizado",
    "mastery.1": "Especialista",
    "mastery.2": "Experto",
    "mastery.3": "Certificado por Raymond",

    "counter.table": "LA MESA PLEGABLE DE RAYMOND",
    "counter.stats": ({ opened, avg }) =>
      `Total abiertos: ${opened} • Rollo medio: ${avg}`,
    "counter.packCount": ({ size }) => `${size} centavos • `,
    "counter.toCrack": "para abrir",
    "counter.mastery": "MAESTRÍA",
    "counter.trained": "ENTRENADO",
    "counter.opened": "ABIERTOS",
    "counter.freeSample":
      "MUESTRA GRATIS — UNA POR PARTIDA, TUYA POR DESBLOQUEAR ESTE PAQUETE",
    "counter.freeSampleShort": "MUESTRA GRATIS",
    "counter.then": "LUEGO",
    "counter.dailyLead": "HOY",
    "counter.huntHeat": ({ streak, max, bonus }) =>
      `RACHA DE BÚSQUEDA ${streak}/${max} · +${bonus}% de claves`,
    "counter.redCashCapstone": ({ price }) =>
      `Pool premium, 5× de probabilidad de centavo rojo. Remate en efectivo — ${price}.`,
    "counter.packProgress": "PROGRESO DEL PAQUETE",
    "counter.buyerBoard": "TABLÓN DE COMPRADORES",
    "counter.buyerReady": ({ ready, total }) => `${ready}/${total} LISTOS`,
    "counter.buyerNext": ({ have, count }) =>
      `PRÓXIMO COMPRADOR ${have}/${count}`,
    "counter.locked": ({ reason }) => `BLOQUEADO — ${reason}`,
    "counter.claimSample": "RECLAMAR MUESTRA GRATIS",
    "counter.buyingLocked": "COMPRA BLOQUEADA — NO TRABAJAR NUNCA MÁS",
    "counter.lockedShort": "BLOQUEADO",
    "counter.buy": ({ price }) => `COMPRAR — ${price}`,
    "counter.buyingLockedTitle":
      "NO TRABAJAR NUNCA MÁS bloqueó permanentemente la compra de paquetes. Los paquetes gratis aún se pueden abrir.",
    "counter.tooTired": ({ energy }) =>
      `DEMASIADO CANSADO — necesita ${energy}`,
    "counter.tooTiredTitle":
      "Sin energía: TERMINA EL DÍA para recargar, o toma una bebida.",
    "counter.crack": ({ owned }) => `ABRIR (${owned})`,

    "counter.copperGod": "¡¡¡EL COBRE ES SU DIOS !!!",
    "counter.endDay": "TERMINAR DÍA",

    "debt.ledger": "EL LIBRO DE RAYMOND",
    "debt.weekDay": ({ week, day, days }) =>
      `Semana ${week} — Día ${day} / ${days}`,
    "debt.energyLeft": "ENERGÍA RESTANTE",
    "debt.earned": "GANADO ESTA SEMANA",
    "debt.goal": "OBJETIVO SEMANAL",
    "debt.cash": "EFECTIVO ACTUAL",
    "debt.owed": "DEUDA PENDIENTE",
    "debt.activity": ({ pennies, rolls }) =>
      `${pennies} centavos · ${rolls} rollos`,
    "debt.quotaRemaining": ({ amount }) => `Faltan ${amount}`,
    "debt.quotaMet": "Objetivo cubierto",
    "debt.availableAfterDebt": ({ amount }) =>
      `${amount} disponible después de la deuda`,
    "debt.streak": ({ streak, limit }) => `Racha de deuda ${streak}/${limit}`,
    "debt.redBoost": ({ mult }) =>
      `Valor ${mult}x · se conserva tras reiniciar`,
    "debt.payWithCash": ({ amount }) => `PAGAR ${amount} DE DEUDA EN EFECTIVO`,
    "debt.tradeToClear": "CANJEAR PARA SALDAR LA DEUDA",
    "debt.backToTable": "VOLVER A LA MESA",
    "debt.raymondQuote":
      "«Reiniciar significa que te vas con los rojos. Todo lo demás se queda en mi mesa.» — Raymond",

    "col.headKicker": "LA COLECCIÓN",
    "col.headTitle": "DE RAYMOND",
    "col.pennies": "CENTAVOS",
    "col.albums": "ÁLBUMES",
    "col.packMastery": "MAESTRÍA DE PAQUETES",
    "col.pennypedia": "PENNYPEDIA",
    "col.sortingTray": "BANDEJA DE ORDEN",
    "col.sortingAvailable": "BONO DIARIO: 2 MP + 1 MP LIMPIO",
    "col.sortingClaimed": "BONO DIARIO OBTENIDO",
    "col.sortingOpen": "Abrir la bandeja de orden en otra pestaña",
    "col.achievements": "LOGROS",
    "col.contracts": "CONTRATOS",
    "col.filter.ALL": "TODO",
    "col.filter.KEY": "CLAVE",
    "col.filter.ERROR": "ERROR DE MONEDA",
    "col.filter.MINT": "IMPECABLE",
    "col.summary": ({ pennies, sets }) =>
      `${pennies} centavos • ${sets} año-cecas únicos`,
    "col.noMatch": "Ningún centavo coincide. Ve a abrir unos rollos, chaval.",

    "items.headKicker": "OBJETOS",
    "items.headTitle": "PERMANENTES",
    "items.wallet": "CARTERA",
    "items.charms": "AMULETOS",
    "items.clean": "LIMPIO",
    "items.slot": ({ n }) => `RANURA ${n}`,
    "items.slotActive": ({ n }) => `RANURA ${n} · ACTIVA`,
    "items.activeSlot": ({ n }) => `ACTIVA · RANURA ${n}`,
    "items.placeHere": "COLOCAR AQUÍ",
    "items.empty": "VACÍA",
    "items.clickToEquip": "Haz clic para equipar el Dólar seleccionado",
    "items.winFromGumball": "Gana un Dólar en la máquina de chicles",
    "items.clickToReplace": "Haz clic para reemplazar",
    "items.clickToRemove": "Haz clic para quitar",
    "items.selectASlot": "ELIGE UNA RANURA",
    "items.inventory": "INVENTARIO",
    "items.clickToUnequip": "haz clic para desequipar",
    "items.clickAWalletSlot": "haz clic en una ranura",
    "items.clickToPlace": "haz clic para colocar",
    "items.raymondValue": "Valor para Raymond: $0.00",
    "items.sixSlots": "SEIS RANURAS ACTIVAS",
    "items.dollarWallet": "CARTERA DE DÓLARES",
    "items.walletBlurb":
      "Los Dólares no valen nada para Raymond, pero sus efectos están activos mientras estén aquí. Haz clic o arrastra para editar.",
    "items.nextDayValue": "Valor del día siguiente:",
    "items.bonusActive": "1.5x ACTIVO",
    "items.smudgeBoost": "Bono de cobre Smudge:",
    "items.dollarMarks": "Marcas de Dólar:",
    "items.raymondPaysZero": "Raymond paga $0",
    "items.walletLocked":
      "La cartera se podrá editar cuando caiga tu primer Dólar de la máquina de chicles de Raymond.",
    "items.ownedDollars": "DÓLARES EN POSESIÓN",
    "items.walletInventory": "INVENTARIO DE CARTERA",
    "items.noDollars":
      "Aún no hay Dólares. Cada tirada de chicle tiene un 20% de base.",
    "dollar.allWork.name": "DÓLAR DE TODO TRABAJO Y NADA DE JUEGO",
    "dollar.allWork.quote": "Batería llena. Calendario vacío.",
    "dollar.allWork.desc":
      "Termina un día con energía llena para que los centavos valgan 1.5x al día siguiente.",
    "dollar.smudgeDollar.name": "DÓLAR DE SMUDGE",
    "dollar.smudgeDollar.quote": "Normalmente se usa para comprar Churu.",
    "dollar.smudgeDollar.desc":
      "+1% de precio del cobre esta semana por cada centavo Smudge encontrado.",
    "dollar.plainSimple.name": "LISO Y LLANO",
    "dollar.plainSimple.quote": "Una marca más no hace daño.",
    "dollar.plainSimple.desc":
      "Los centavos por debajo de Semana - 3 marcas tienen un 15% de ganar una marca gratis.",
    "dollar.princess.name": "DÓLAR PRINCESA",
    "dollar.princess.quote": "El poder del dinero con matemáticas de chica",
    "dollar.princess.desc":
      "Una vez por paquete, elige una marca gratis entre tres opciones aleatorias para el centavo que está en la mesa.",
    "charm.energyCharm.name": "AMULETO DE ENERGÍA",
    "charm.energyCharm.desc":
      "Traslada al día siguiente el 75% de la energía por encima de tu máximo.",
    "charm.smudgeCharm.name": "AMULETO DE SMUDGE",
    "charm.smudgeCharm.desc":
      "Añade un 5% fijo de tirada de Marca de Smudge a cada centavo, cada semana.",

    "charm.owned": "EN POSESIÓN",
    "charm.notFound": "NO ENCONTRADO",
    "charm.energyLive": ({ energy }) =>
      `${energy} de energía se trasladaría esta noche`,
    "charm.smudgeLive":
      "5% de probabilidad de Marca de Smudge activa en cada centavo",
    "charm.smudgeDormant": "Smudge aún no puede salir de este amuleto",
    "charm.gumballItems": "OBJETOS DE CHICLE",
    "charm.blurb":
      "Los efectos de los amuletos son pasivos en cuanto tienes la primera copia. Los duplicados se coleccionan pero no se acumulan.",

    "crew.pennyCrew": "EQUIPO DE CENTAVOS",
    "crew.crewBlurb":
      "Compran los paquetes asignados con un 25 % de descuento y los abren al final del día. Los trabajadores cansados se recuperan por la noche.",
    "crew.workers": "TRABAJADORES",
    "crew.factories": "FÁBRICAS",
    "crew.factoriesLocked": "FÁBRICAS BLOQUEADAS",
    "crew.mines": "MINAS",
    "crew.minesLocked": "MINAS BLOQUEADAS",
    "crew.paused": "EN PAUSA",
    "crew.ready": "LISTO",
    "crew.needsBudget": "FALTA PRESUPUESTO",
    "crew.needsEnergy": "FALTA ENERGÍA",
    "crew.noSpecialty": "Sin especialidad",
    "crew.metaLine": ({ packs, pennies, earned }) =>
      `${packs} paquetes · ${pennies} centavos · ${earned} ganado`,
    "crew.on": "SÍ",
    "crew.off": "NO",
    "crew.name": "NOMBRE",
    "crew.assignment": "ASIGNACIÓN",
    "crew.specialization": "ESPECIALIZACIÓN",
    "crew.renameTitle": "NOMBRA ESTE MONO DE CENTAVOS",
    "crew.renameHint": "NOMBRE DEL MONO",
    "crew.cancel": "CANCELAR",
    "crew.saveName": "GUARDAR NOMBRE",
    "crew.renameRequired": "Introduce un nombre.",
    "crew.budget": "PRESUPUESTO",
    "crew.nextPack": ({ cost }) => `Siguiente paquete: ${cost}`,
    "crew.energy": "ENERGÍA",
    "crew.needs": "Necesita",
    "crew.nextBellRecovery": ({ energy }) => `Próxima campana: +${energy}`,
    "crew.specialized": "Especializado",
    "crew.readyToSpec": "Listo para especializarse",
    "crew.xpToSpec": ({ xp }) => `${xp} XP para especialidad`,
    "crew.pickAt50": "Elegir a los 50 XP",
    "crew.reclaim": "RECUPERAR",
    "crew.drink": "BEBIDA",
    "crew.hire": "CONTRATAR",
    "crew.raymondExplains": "RAYMOND TE EXPLICA",
    "crew.noCrew":
      "Aún no hay equipo. Consigue tuberías suficientes y contrata a tu primer mono de centavos.",
    "crew.copperFactories": "FÁBRICAS DE COBRE",
    "crew.factoryBlurb":
      "Las fábricas convierten el negocio de Raymond en una tubería industrial. Pagan en efectivo cada noche antes de que el equipo abra paquetes.",
    "crew.factoryLocked": ({ amount }) =>
      `Se desbloquea tras ganar ${amount} en total.`,
    "crew.copperMines": "MINAS DE COBRE",
    "crew.mineBlurb":
      "Las minas producen tuberías cada noche. Las tuberías contratan trabajadores, abren minas y alimentan el juego tardío.",
    "crew.mineLocked": "Se desbloquea tras tu primera fábrica.",
    "crew.owned": "EN POSESIÓN",
    "crew.open": "ABIERTAS",
    "crew.upgrade": "MEJORA",
    "crew.lvl": "Nvl",
    "crew.daily": "DIARIO",
    "crew.buyFactory": "COMPRAR FÁBRICA",
    "crew.openMine": "ABRIR MINA",
    "spec.sorter.name": "Clasificador",
    "spec.sorter.desc": "+prob. de grado",
    "spec.historian.name": "Historiador",
    "spec.historian.desc": "+prob. de antiguas/clave",
    "spec.scrapper.name": "Chatarrero",
    "spec.scrapper.desc": "+hallazgos de tuberías",
    "spec.hype.name": "Rata del Hype",
    "spec.hype.desc": "+valor de venta del trabajador",
    "spec.red.name": "Cazador Rojo",
    "spec.red.desc": "+prob. de centavo rojo",

    "shop.deals": "OFERTAS DE RAYMOND",
    "shop.tab.upgrades": "HERRAMIENTAS",
    "shop.tab.supplies": "SUMINISTROS",
    "shop.tab.gumball": "CHICLES",
    "shop.tab.red": "RINCÓN ROJO",
    "shop.tab.comfort": "COMODIDAD",
    "shop.tab.market": "MERCADO",
    "shop.lvl": "nvl",
    "shop.owned": "EN POSESIÓN",
    "shop.unlock": "DESBLOQUEAR",
    "shop.week": ({ n }) => `SEMANA ${n}`,
    "shop.week2": "SEMANA 2",
    "shop.buyFor": ({ price }) => `COMPRAR ${price}`,
    "shop.tuneFor": ({ price }) => `AJUSTAR ${price}`,
    "shop.pennyPrinters": ({ n }) => `Impresoras de centavos ×${n}`,
    "shop.penniesPerDay": ({ n }) => `${n} centavos/día`,
    "shop.buyFirstPrinter": "Compra tu primera impresora.",
    "shop.raymondPaysEach": ({ cents }) =>
      `Raymond paga ${cents}¢ por cada uno.`,
    "shop.printerTuning": "Ajuste de impresora",
    "shop.tuningDesc": ({ per, next }) =>
      `${per} centavos por impresora por noche. Siguiente nivel: ${next}.`,
    "shop.buyPrinterFirst": "Compra antes una impresora.",
    "shop.requires": ({ req }) => `Requiere ${req}`,
    "shop.thisBranch": "esta rama",
    "shop.rollsOnCounter":
      "Los rollos de banco ahora están en el <b>MOSTRADOR</b> — revísalos en la mesa de Raymond.",
    "shop.cupsToday": "Vasos hoy:",
    "shop.drinkEnergy": ({ mult }) => `energía de bebida ×${mult}`,
    "shop.startWith": "empieza con",
    "shop.halfDrink": "MEDIA BEBIDA ENERGÉTICA",
    "shop.fullDrink": "BEBIDA ENERGÉTICA ENTERA",
    "shop.today": "hoy",
    "shop.fullDrinkUnlocks": "La bebida entera se desbloquea el <b>día 3</b>",
    "shop.cupCapHit":
      "Límite diario de vasos alcanzado — desbloquea mejoras de recarga",
    "shop.glizzy": "GRIZLY GLIZZY",
    "shop.left": ({ have, max }) => `quedan ${have}/${max}`,
    "shop.unlockGrill": "Desbloquear la parrilla Grizly Glizzes",
    "shop.packBuyingLocked":
      "COMPRA DE PAQUETES BLOQUEADA — NO TRABAJAR NUNCA MÁS",
    "shop.dailyRedOwned": "Acceso diario al Paquete Rojo en posesión.",
    "shop.dailyRedAccess": "ACCESO DIARIO AL PAQUETE ROJO",
    "shop.fullRecharge": "RECARGA COMPLETA",
    "shop.energyBackTo": "energía de nuevo a",
    "shop.clearDebt": ({ amount }) => `SALDAR ${amount} DE DEUDA`,
    "shop.forgivesHalf": "Raymond perdona la mitad",
    "shop.maxEnergy": "Energía máxima:",
    "gumball.raymonds": "MÁQUINA DE",
    "gumball.itemMachine": "OBJETOS DE RAYMOND",
    "gumball.shopRoll": "TIRADA DE TIENDA",
    "gumball.machine": "MÁQUINA DE CHICLES",
    "gumball.blurb": ({ n }) =>
      `Gasta 5 puntos de maestría por una tirada. Los Dólares llenan la primera ranura libre; los lotes gratis traen ${n} paquetes de efectivo desbloqueados.`,
    "gumball.charmItem": "AMULETO",
    "gumball.dollar": "DÓLAR",
    "gumball.nothing": "NADA",
    "gumball.roll": "GIRAR LA MÁQUINA",
    "gumball.lastDrop": "ÚLTIMO PREMIO",
    "gumball.recentDrops": ({ n }) => `PREMIOS RECIENTES · ${n} EN TOTAL`,
    "gumball.noRolls": "Aún no hay tiradas.",
    "gumball.title.item": "AMULETO OBTENIDO",
    "gumball.title.bundle": "LOTE DE PAQUETES GRATIS",
    "gumball.title.dollar": "DÓLAR OBTENIDO",
    "gumball.title.nothing": "SIN PREMIO",
    "gumball.hint.dollar": "Colocado en la primera ranura libre de la cartera.",
    "gumball.hint.bundle": ({ n }) =>
      `${n} paquetes de efectivo desbloqueados añadidos a tu mostrador.`,
    "gumball.hint.item":
      "Los efectos del amuleto se activan en cuanto lo tienes.",
    "gumball.hint.nothing":
      "Se devolvieron puntos de maestría. La próxima tirada no puede quedar vacía.",
    "gumball.missLabel": ({ n }) =>
      `SIN PREMIO · ${n} MP DEVUELTOS · PRÓXIMA TIRADA PROTEGIDA`,
    "tool.magnifier.name": "Mejor lupa",
    "tool.magnifier.desc":
      "+detección de errores y valor. +6% de prob. de error por nivel",
    "tool.gloves.name": "Guantes baratos para monedas",
    "tool.gloves.desc": "Mejora el estado. +12% de tirada de grado por nivel",
    "tool.grader.name": "Contacto de tasador sospechoso",
    "tool.grader.desc":
      "Mejores probabilidades de verificación. -15% de umbral por nivel",
    "tool.radar.name": "Radar de cobre de Raymond",
    "tool.radar.desc":
      "+prob. de centavos antiguos. +2% de prob. de clave por nivel",
    "supply.koontzCups.name": "VASOS KOONTZ",
    "supply.koontzCups.tag": "VASO",
    "supply.koontzCups.desc":
      "+20% de tamaño y energía de bebida. Las bebidas cuestan un 2% más.",
    "supply.chenCup.name": "VASO CHEN",
    "supply.chenCup.tag": "VASO",
    "supply.chenCup.desc":
      "+40% de tamaño y energía de bebida. La mitad del precio Koontz.",
    "supply.cupPrinter.name": "IMPRESORA DE VASOS",
    "supply.cupPrinter.tag": "LÍMITE",
    "supply.cupPrinter.desc":
      "+150% al total de bebidas energéticas permitidas por día.",
    "supply.refillBottoms.name": "MENOS FONDO EN LAS RECARGAS",
    "supply.refillBottoms.tag": "LÍMITE",
    "supply.refillBottoms.desc": "+2 al límite de vasos por día.",
    "supply.grizlyGrill.name": "PARRILLA GRIZLY GLIZZIES",
    "supply.grizlyGrill.tag": "PERRITO",
    "supply.grizlyGrill.desc":
      "Desbloquea perritos calientes. Cuestan el 10% del objetivo, sobrellenan la energía de hoy y restauran el 50% de la energía máxima.",
    "supply.glizzyUpdates.name": "MEJORAS DE PERRITOS",
    "supply.glizzyUpdates.tag": "PERRITO",
    "supply.glizzyUpdates.desc":
      "+5% de energía máxima restaurada y +1 perrito al día por acumulación.",
    "supply.gentryGoon.name": "MATÓN DE GENTRY",
    "supply.gentryGoon.tag": "MATÓN",
    "supply.gentryGoon.desc":
      "Acosa al desarrollador para conseguir +1 de cada tipo de vaso al día. Esto pasa en la vida real, así que ten cuidado.",
    "supply.copperGrail.name": "GRIAL DE COBRE",
    "supply.copperGrail.tag": "GRIAL",
    "supply.copperGrail.desc":
      "Todas las mejoras de vasos reciben un 50% de bono por acumulación. Cuesta mil millones de centavos por acumulación.",
    "bedding.1.name": "LA ALMOHADA DE RAYMOND",
    "bedding.1.desc": ({ energy }) =>
      `Raymond te vende su almohada. La energía máxima pasa a ${energy}.`,
    "bedding.2.name": "MEJOR CAMA",
    "bedding.2.desc": ({ energy }) =>
      `Una cama de verdad para largas noches de centavos. La energía máxima pasa a ${energy}.`,

    "quote.0": "La Casa de la Moneda se rindió. Raymond no.",
    "quote.1":
      "El cobre es el futuro, chaval. Los bancos aún lo venden a un centavo.",
    "quote.2": "El zinc es una estafa del gobierno. Confía en el cobre.",
    "quote.3": "Una vez vi una 1909-S en un aparcamiento. Nunca lo olvidé.",
    "quote.4":
      "Las tripas de Raymond dicen que el hype sube. Las tripas de Raymond son 90% macedonia de Starbux y rabia.",
    "quote.5": "Acumula el metal marrón. Ya no fabrican más centavos.",
    "quote.6": "Valor nominal en el banco. Más que nominal en mis zarpas.",
    "quote.7": "Ese centavo huele a 1955. O a atún.",
    "quote.8": "Mi primo conoce a un tipo que sabe de cobre.",

    "tree.unlocked": "DESBLOQUEADO",
    "tree.available": "DISPONIBLE",
    "tree.locked": "BLOQUEADO",
    "tree.cat.draft": "RECLUTA DE COBRE",
    "tree.cat.bucket": "CUBO DE COBRE",
    "tree.cat.supplies": "ÁRBOL DE SUMINISTROS",
    "tree.cat.mastery": "ÁRBOL DE PAQUETES",
    "tree.cat.red": "CENTAVOS ROJOS",
    "tree.cat.dollars": "ÁRBOL DE DÓLARES",
    "tree.cat.market": "MERCADO",
    "tree.cat.industry": "INDUSTRIA",
    "tree.cat.clauses": "CLÁUSULAS DE PARTIDA",
    "tree.permanentBranch": "RAMA PERMANENTE",
    "tree.weeklyRoute": "RUTA SEMANAL",
    "tree.cashBranch": "RAMA DE EFECTIVO",
    "tree.crewBranch": "RAMA DE EQUIPO",
    "tree.runRules": "REGLAS DE PARTIDA",
    "tree.draftTitle": "ÁRBOL DE RECLUTA DE COBRE",
    "tree.draftCopy":
      "Elige uno de tres permisos cada semana. Los permisos en posesión se acumulan en la partida actual.",
    "tree.permitDesk": "LA MESA DE PERMISOS DE RAYMOND",
    "tree.choiceWaiting": "Hay una elección pendiente",
    "tree.filedThisWeek": "Archivado esta semana",
    "tree.choosePermit": "ELEGIR PERMISO",
    "tree.supplyTitle": "ÁRBOL DE SUMINISTROS",
    "tree.supplyCopy":
      "Sigue las líneas de requisitos para ampliar vasos, capacidad, perritos y el apetito industrial de Raymond.",
    "tree.startsAtCounter": "Empieza en el mostrador de Raymond",
    "tree.industryTitle": "ÁRBOL DE INDUSTRIA",
    "tree.industryCopy":
      "Gasta puntos de maestría en los monos, las impresoras y las máquinas que sobreviven a cualquier partida.",
    "tree.shopFloor": "LA NAVE DE RAYMOND",
    "tree.crewMilestone": "HITO DE EQUIPO",
    "tree.crewStats": ({ n, energy }) =>
      `${n} mono${n === 1 ? "" : "s"} · ${energy} de energía máxima cada uno`,
    "tree.crewLockedCopy": ({ week, mp }) =>
      `Llega a la semana ${week} para contratar monos y revelar la nave. Raymond incluye ${mp} MP iniciales.`,
    "tree.bankWeekCrew": ({ week }) =>
      `Llega a la semana ${week} para desbloquear el equipo.`,
    "tree.dollarCopy":
      "Los nodos O son elecciones irreversibles. Los efectos de Dólar cuentan los seis billetes de tu cartera.",
    "tree.sixSlotWallet": "CARTERA DE SEIS RANURAS",
    "tree.walletStats": ({ owned, active, pct }) =>
      `${owned} en posesión · ${active} activos · prob. de Dólar en chicles ${pct}%`,
    "tree.branch": "RAMA",
    "tree.orShort": "O",
    "tree.or": " o ",
    "tree.orLockedBy": ({ name }) => `Elección O bloqueada por ${name}.`,
    "tree.requiresEither": ({ list }) => `Requiere ${list}.`,
    "tree.max5": "MÁX 5",
    "tree.branchAPick": "RAMA A · ELIGE UNA",
    "tree.branchATitle": "ADQUISICIÓN O MARCAS",
    "tree.branchBPick": "RAMA B · ELIGE UNA",
    "tree.branchBTitle": "LOS ESPECIALISTAS O LA JUBILACIÓN",
    "tree.branchB1": "RAMA B.1 · ELIGE UNA CULMINACIÓN",
    "tree.automationTitle": "ÁRBOL DE AUTOMATIZACIÓN DE PAQUETES",
    "tree.automationCopy":
      "Gasta los puntos de maestría de los paquetes abiertos para abrir más paquetes, más rápido.",
    "tree.redTitle": "ÁRBOL DEL CENTAVO ROJO",
    "tree.redCopy":
      "Caro, y se paga en centavos rojos. Aumenta el valor y el suministro rojo hasta que Raymond deja de fingir que este es un árbol normal.",
    "tree.marketTitle": "ÁRBOL DE MANIPULACIÓN DEL MERCADO",
    "tree.marketCopy":
      "Comunicados de prensa, el apalancamiento del café, la mesa del cobre y la economía de perritos que viene después.",
    "tree.system": "SISTEMA",
    "tree.clauseTitle": "ÁRBOL DE CLÁUSULAS DE RAYMOND",
    "tree.clauseCopy":
      "Se archivan tres cláusulas en cada partida. Los ángulos verdes ayudan; la presión roja cambia las reglas en tu contra.",
    "tree.activeCount": ({ n }) => `${n}/3 ACTIVAS`,
    "tree.pressure": "PRESIÓN",
    "tree.angle": "ÁNGULO",
    "tree.notFiled": "No archivada en esta partida.",
    "tree.unlocksWeek": ({ week }) => `Se desbloquea en la semana ${week}.`,
    "branch.automation.title": "AUTOMATIZACIÓN DE PAQUETES",
    "branch.automation.copy":
      "Aquí se mantienen los nodos originales de lote y automatización.",
    "branch.red.title": "RAMA DEL CENTAVO ROJO",
    "branch.red.copy":
      "El carril A compra valor rojo. El carril B compra suministro rojo. Se encuentran en el Dólar Rojo.",
    "branch.market.title": "RAMA DE MANIPULACIÓN DEL MERCADO",
    "branch.market.copy":
      "Comunicados de prensa, apalancamiento del café, operar la mesa del cobre como si te debiera dinero, y la economía de comida rápida que viene después.",

    "draft.key_hole.name": "LUPA DE OJO DE CERRADURA",
    "draft.key_hole.tag": "CAZA",
    "draft.key_hole.desc": "+0.4% de prob. de fecha clave por acumulación.",
    "draft.mint_whisperer.name": "SUSURRADOR DE CECAS",
    "draft.mint_whisperer.tag": "GRADO",
    "draft.mint_whisperer.desc":
      "Mejores grados y +4% de valor por acumulación.",
    "draft.error_desk.name": "MESA DE ERRORES",
    "draft.error_desk.tag": "ERROR",
    "draft.error_desk.desc":
      "+4% de prob. de error y +10% de valor de error por acumulación.",
    "draft.red_signal.name": "SEÑAL ROJA",
    "draft.red_signal.tag": "ROJO",
    "draft.red_signal.desc": "+0.035% de prob. de rojo por acumulación.",
    "draft.bank_friend.name": "AMIGO CAJERO DEL BANCO",
    "draft.bank_friend.tag": "ECONOMÍA",
    "draft.bank_friend.desc":
      "Los paquetes de efectivo cuestan un 8% menos por acumulación.",
    "draft.floor_mattress.name": "COLCHÓN EN EL SUELO",
    "draft.floor_mattress.tag": "ENERGÍA",
    "draft.floor_mattress.desc": "+8 de energía máxima por acumulación.",
    "draft.fake_receipts.name": "RECIBOS FALSOS",
    "draft.fake_receipts.tag": "DEUDA",
    "draft.fake_receipts.desc":
      "El objetivo semanal de Raymond baja un 6% por acumulación.",
    "draft.raw_pipeline.name": "CANAL EN BRUTO",
    "draft.raw_pipeline.tag": "BRUTO",
    "draft.raw_pipeline.desc":
      "Las monedas sin verificar ganan un 20% de valor por acumulación.",
    "draft.wrapper_twice.name": "ENVOLTORIO DOBLE",
    "draft.wrapper_twice.tag": "MAESTRÍA",
    "draft.wrapper_twice.desc":
      "Los bonos de valor por maestría de paquetes cuentan un 50% más.",
    "industry.printerGuy.name": "¡EL TIPO DE LA IMPRESORA!",
    "industry.printerGuy.tag": "IMPRESORA",
    "industry.printerGuy.desc":
      "+40% de producción de la impresora de centavos por acumulación.",
    "industry.bananas.name": "PLÁTANOS",
    "industry.bananas.tag": "EQUIPO",
    "industry.bananas.desc":
      "+50% de energía máxima para cada mono por acumulación.",
    "industry.monkeyLuck.name": "SUERTE DE MONO",
    "industry.monkeyLuck.tag": "MARCAS",
    "industry.monkeyLuck.desc":
      "+5% de prob. de marca beneficiosa, +5% de valor para los centavos del equipo y -15% del coste de paquetes del mono por acumulación.",
    "industry.industrialist.name": "MINAS Y FÁBRICAS",
    "industry.industrialist.tag": "INDUSTRIA",
    "industry.industrialist.desc":
      "+20% de ingresos de fábrica y tuberías de mina por acumulación.",
    "industry.doctorGenius.name": "MONOS DOCTORES GENIOS",
    "industry.doctorGenius.tag": "SIMIOS",
    "industry.doctorGenius.desc":
      "Los simios son fuertes juntos. Al final del día el equipo se reparte el presupuesto para que ningún mono quede parado sin blanca mientras otro acumula.",
    "industry.beerBoy.name": "CHICO DE LA CERVEZA",
    "industry.beerBoy.tag": "BEBIDA",
    "industry.beerBoy.desc":
      "BEBE BEBE BEBE — cada mono que contratas te sirve una bebida gratis.",
    "industry.superEnergyMan.name": "SÚPER HOMBRE ENERGÉTICO",
    "industry.superEnergyMan.tag": "ENERGÍA",
    "industry.superEnergyMan.desc":
      "Cada punto de energía que ganas por encima de tu máximo da a tus monos +2% de energía máxima.",
    "dollarTree.makeItRain.name": "QUE LLUEVA",
    "dollarTree.makeItRain.desc":
      "+5 puntos porcentuales a la prob. de Dólar de la máquina de chicles por acumulación (restados de la prob. de objeto).",
    "dollarTree.dollarsOverPennies.name": "DÓLARES > CENTAVOS",
    "dollarTree.dollarsOverPennies.desc":
      "Cada Dólar de tu cartera da una marca gratis a un centavo aleatorio de cada paquete.",
    "dollarTree.raymondSmudge.name": "RAYMOND Y SMUDGE",
    "dollarTree.raymondSmudge.desc":
      "Los centavos con marca de Raymond y de Smudge ganan un 20% de valor y una marca gratis por cada cuatro que llevan.",
    "dollarTree.neverWorkAgain.name": "NO TRABAJAR NUNCA MÁS",
    "dollarTree.neverWorkAgain.quote":
      "Dejaré de trabajar cuando esté muerto, o cuando muera de un ictus por una rabieta laboral",
    "dollarTree.neverWorkAgain.desc":
      "Los paquetes CEO valen 3x y llegan cinco gratis cada día. La compra de paquetes queda bloqueada para siempre; los objetivos semanales bajan un 5% fijo.",
    "dollarTree.georgeWashington.name":
      "GEORGE WASHINGTON TUVO ESCLAVOS HASTA EL DÍA DE SU MUERTE",
    "dollarTree.georgeWashington.desc":
      "Cada Dólar de tu cartera añade una marca gratis a cada centavo de cada paquete.",
    "dollarTree.oopsAllSmudge.name": "¡UPS! TODO CENTAVOS SMUDGE",
    "dollarTree.oopsAllSmudge.desc":
      "Cada centavo tira primero una Marca de Smudge.",

    "mastery.up.rubberBands.name": "GOMAS ELÁSTICAS",
    "mastery.up.rubberBands.desc":
      "8% de prob. por acumulación de que abrir un paquete no lo consuma. Con 13 acumulaciones los paquetes son gratis para siempre. Cuesta +5 MP cada 5 acumulaciones.",
    "mastery.up.box.name": "CAJA",
    "mastery.up.box.desc":
      "Después de cada resumen semanal, cada paquete que poseas tiene un 5% de probabilidad por acumulación de duplicarse.",
    "mastery.up.uber.name": "UBER PARA EL COBRE",
    "mastery.up.uber.desc":
      "Un paquete Oro de Cobre gratis llega pre-abierto cada día.",
    "mastery.up.amazon.name": "AMAZON PARA EL COBRE",
    "mastery.up.amazon.desc":
      "Cada día, compra y pre-abre uno de cada paquete de efectivo desbloqueado que puedas permitirte.",
    "mastery.up.copperGod.name": "¡¡¡EL COBRE ES SU DIOS !!!",
    "mastery.up.copperGod.desc":
      "Compra y abre de golpe todos los paquetes seleccionados que puedas permitirte, limitado por la energía.",
    "mastery.up.electricBands.name": "GOMAS ELÁSTICAS ELÉCTRICAS",
    "mastery.up.electricBands.desc":
      "Abrir un paquete cuesta un 15% menos de energía por acumulación, hasta un mínimo de 1. El coste se dobla con cada acumulación.",
    "mastery.up.studentBands.name": "GOMAS DE ESTUDIANTE",
    "mastery.up.studentBands.desc":
      "+20% de prob. por acumulación de ganar un MP extra cada vez que ganas uno. El coste se multiplica por 5 cada acumulación.",
    "mastery.up.preOpen.name": "PRE-ABIERTO",
    "mastery.up.preOpen.desc":
      "Llegan 2 paquetes Oro de Cobre gratis pre-abiertos cada día, por acumulación. El coste se dobla con cada acumulación.",
    "mastery.up.anyPackOpen.name": "PROVEEDOR EN MARCACIÓN RÁPIDA",
    "mastery.up.anyPackOpen.desc":
      "Llegan 4 paquetes gratis de un tipo desbloqueado al azar, pre-abiertos cada día, por acumulación. El coste se dobla con cada acumulación.",
    "mastery.up.redValue1.name": "VALOR DEL CENTAVO ROJO PARTE 1",
    "mastery.up.redValue1.desc": "Los centavos rojos valen 2 $ más.",
    "mastery.up.redPackOdds.name": "PROBABILIDAD DEL PAQUETE ROJO",
    "mastery.up.redPackOdds.desc":
      "Los centavos rojos son 2x más comunes en los paquetes rojos.",
    "mastery.up.redValue2.name": "VALOR DEL CENTAVO ROJO PARTE 2",
    "mastery.up.redValue2.desc": "Los centavos rojos valen 10 $ más.",
    "mastery.up.freeRedDrinkPack.name": "PAQUETE ROJO GRATIS CON BEBIDAS",
    "mastery.up.freeRedDrinkPack.desc":
      "Cada día que compras una bebida energética, también recibes un Paquete Rojo gratis.",
    "mastery.up.redValue3.name": "VALOR DEL CENTAVO ROJO PARTE 3",
    "mastery.up.redValue3.desc":
      "Todas las ganancias permanentes de valor del centavo rojo suben un 2% del valor total.",
    "mastery.up.breakTheGame.name": "BOTÓN DE ROMPER EL JUEGO",
    "mastery.up.breakTheGame.desc":
      "Los Paquetes Rojos cuestan oro: coste actual del paquete rojo x 500.000.",
    "mastery.up.redGoalRisk.name": "CLÁUSULA DE SEGURIDAD DEL DÓLAR ROJO",
    "mastery.up.redGoalRisk.desc":
      "Añade un 100% al objetivo semanal. Si nunca te endeudas, los centavos rojos ganan +10% de valor; la deuda hace que Raymond exija una recompra.",
    "mastery.up.redDollar.name": "DÓLAR ROJO",
    "mastery.up.redDollar.desc":
      "Todo lo positivo vale 10x. Todo lo negativo recibe +1000 centavos.",
    "mastery.up.kuntsButton.name": "EL BOTÓN DE KUNT",
    "mastery.up.kuntsButton.desc":
      "Los comunicados de prensa cuestan la mitad y hacen un 20% más.",
    "mastery.up.freeCoffee.name": "CAFÉ GRATIS",
    "mastery.up.freeCoffee.desc":
      "+25% de energía máxima. El café gratis automático se activa una vez al día por debajo del 15% de energía. Todo café gratis tiene un límite de 3 al día.",
    "mastery.up.hideSupply.name": "JUGADA GENIAL",
    "mastery.up.hideSupply.desc":
      "Oculta suministro en la pestaña Mercado por el 50% de tu efectivo. Mientras esté oculto, la actividad del mercado sube un 1% por cada 5.000 centavos abiertos.",
    "mastery.up.coffeeRaymond6.name": "CAFÉ GRATIS AL SEIS",
    "mastery.up.coffeeRaymond6.desc":
      "Cada 6 centavos encontrados en el mismo paquete conceden un café gratis, hasta el límite diario.",
    "mastery.up.coffeePunchCard.name": "TARJETA DE CAFÉ",
    "mastery.up.coffeePunchCard.desc":
      "+1 al límite diario de café gratis por nivel. Empieza en 3; máximo 8.",
    "mastery.up.smudgeGlizzy.name": "PERRITO SMUDGE",
    "mastery.up.smudgeGlizzy.desc":
      "Consigue un perrito gratis cada día mientras hayas encontrado un centavo Smudge en los últimos 7 días.",
    "mastery.up.irFriends.name": "TENGO AMIGOS EN RR.II.",
    "mastery.up.irFriends.desc":
      "Las acciones de mercado cuestan la mitad la primera vez que las pulsas cada día.",
    "mastery.up.marketSetPrice.name": "FIJAR EL PRECIO",
    "mastery.up.marketSetPrice.desc":
      "Elige una dirección del mercado. Si aciertas, las ganancias de hoy suben un 15%; si fallas, Raymond te da 100 $ y una impresora de cobre gratis.",
    "mastery.up.suedForGlizzies.name": "DEMANDADO POR CADA PERRITO QUE TIENES",
    "mastery.up.suedForGlizzies.desc":
      "En vez de perritos, recibes el 20% de tus impresoras de cobre como tuberías. Cada ganancia de energía también otorga un centavo con Marca de Smudge.",
    "mastery.up.glizzyGentry.name": "GENTRY DE LOS PERRITOS",
    "mastery.up.glizzyGentry.desc":
      "TRÁGATELOS. El primer perrito que te comes cada día te devuelve otro, y un buen resumen semanal concede 2 más.",
    "term.bank_markup.name": "MARGEN DEL BANCO",
    "term.bank_markup.desc": "Los paquetes de efectivo cuestan un 60% más.",
    "term.raymonds_share.name": "LA PARTE DE RAYMOND",
    "term.raymonds_share.desc": "Los objetivos semanales son un 25% más altos.",
    "term.sealed_premium.name": "PREMIUM SELLADO",
    "term.sealed_premium.desc":
      "Los paquetes premium, certificados y rojos no están disponibles.",
    "term.hype_seizure.name": "ATAQUE DE HYPE",
    "term.hype_seizure.desc":
      "El hype del cobre se mueve el doble de violentamente.",
    "term.error_hunt.name": "CAZA DE ERRORES",
    "term.error_hunt.desc":
      "Más errores; los centavos con error se venden un 20% más caros.",
    "term.red_weather.name": "CLIMA ROJO",
    "term.red_weather.desc": "Las probabilidades de centavo rojo suben mucho.",
    "term.copper_crazed.name": "ENLOQUECIDO POR EL COBRE",
    "term.copper_crazed.desc": "El cobre sube un 15%; el zinc baja un 25%.",
    "term.raymonds_friend.name": "EL AMIGO DE RAYMOND",
    "term.raymonds_friend.desc": "Raymond baja el objetivo semanal un 12%.",
    "term.raw_deal.name": "TRATO EN BRUTO",
    "term.raw_deal.desc":
      "Las monedas sin verificar ganan un 30%; las verificadas pierden un 10%.",

    "tree.categories": "CATEGORÍAS",
  },

  fr: {
    "menu.kicker": "RAYMOND PRÉSENTE",
    "menu.title": "PENNY QUEST",
    "menu.subtitle":
      "LE CUIVRE C'EST LA VIE // LES ROULEAUX SONT OUVERTS // RAYMOND REGARDE",
    "menu.continue": "CONTINUER",
    "menu.start": "COMMENCER",
    "menu.duel": "DUELS DE RAYMOND",
    "menu.restart": "RECOMMENCER",
    "menu.credits": "CRÉDITS",
    "menu.translation": "LANGUE",
    "menu.settings": "RÉGLAGES",
    "menu.active": "Actif",
    "menu.selectLanguage": "CHOIX DE LANGUE",
    "menu.languageFoot": "Le choix de langue s'applique à tout le jeu.",
    "menu.languageSelected": ({ language }) => `${language} sélectionné.`,
    "menu.noSave":
      "Aucune sauvegarde. Continuer lance l'introduction de Raymond.",
    "menu.saveFound": ({ week, day }) =>
      `Sauvegarde trouvée : Semaine ${week}, Jour ${day}. Continuer revient au comptoir.`,
    "menu.closeCredits": "Fermer les crédits",
    "menu.closeTranslation": "Fermer la langue",

    "tab.openPacks": "OUVRIR",
    "tab.tree": "ARBRE",
    "tab.collection": "COLLECTION",
    "tab.items": "OBJETS",
    "tab.shop": "BOUTIQUE",
    "tab.crew": "ÉQUIPE",
    "tab.debt": "DETTE",
    "tab.leaderboard": "CLASSEMENT",
    "tab.duel": "DUEL",
    "tab.settings": "RÉGLAGES",

    "settings.options": "OPTIONS",
    "settings.tab.game": "JEU",
    "settings.tab.sound": "SON",
    "settings.tab.visuals": "VISUELS",
    "settings.tab.access": "ACCESSIBILITÉ",
    "settings.tab.language": "LANGUE",
    "settings.redPennies": "Cents rouges :",
    "settings.redPenniesNote": ({ mult }) =>
      `(valeur ${mult}x, conservée après réinitialisation)`,
    "settings.resetBonus": "Bonus de réinitialisation :",
    "settings.clearDebtFirst": ({ amount }) =>
      ` — remboursez d'abord ${amount} de dette`,
    "settings.resetRun": "RÉINITIALISER",
    "settings.playTutorial": "VOIR LE TUTORIEL",
    "settings.saveData": "DONNÉES DE SAUVEGARDE",
    "settings.saveDataHint":
      "Téléchargez une copie ou remplacez la progression de cet appareil par une sauvegarde exportée.",
    "settings.exportSave": "EXPORTER",
    "settings.importSave": "IMPORTER",
    "settings.exportSuccess": "Copie de sauvegarde téléchargée.",
    "settings.exportFailed":
      "Impossible de télécharger la copie de sauvegarde.",
    "settings.importConfirm":
      "Importer cette copie ? Elle remplacera la sauvegarde actuelle sur cet appareil.",
    "settings.importInvalid":
      "Ce fichier n'est pas une sauvegarde Penny Quest valide.",
    "settings.redPerks": "ATOUTS ROUGES",
    "settings.max": "MAX",
    "settings.volume": "VOLUME",
    "settings.muteSfx": "Couper tous les effets sonores",
    "settings.muteSfxHint":
      "Coupe chaque clic, craquement et tintement de caisse.",
    "settings.musicVolume": "VOLUME DE LA MUSIQUE",
    "settings.muteMusic": "Couper la musique",
    "settings.muteMusicHint":
      "Coupe la musique de fond et des cinématiques, séparément des effets sonores.",
    "settings.soundTest": "TEST AUDIO",
    "settings.soundClick": "CLIC",
    "settings.soundCash": "CAISSE",
    "settings.soundWin": "VICTOIRE",
    "settings.uiScale": "ÉCHELLE DE L'INTERFACE",
    "settings.visualFilter": "FILTRE VISUEL",
    "settings.reduceFlash": "Réduire les flashs et les secousses",
    "settings.reduceMotion": "Réduire les animations",
    "settings.reduceMotionHint":
      "Fond calme, sans scintillement holographique.",
    "settings.reduceParticles": "Réduire les particules",
    "settings.reduceParticlesHint":
      "Supprime les gerbes de pièces et les confettis.",
    "settings.highContrast": "Contraste élevé",
    "settings.highContrastHint":
      "Texte plus sombre et bordures plus épaisses pour la lisibilité.",
    "settings.largeText": "Texte agrandi",
    "settings.largeTextHint": "Augmente la taille du texte dans tout le jeu.",
    "settings.analyticsOptOut": "Refuser les statistiques anonymes",
    "settings.analyticsOptOutHint":
      "Aucun cookie ni donnée personnelle n'est collecté ; ceci désactive entièrement les pings anonymes de comptage de parties.",

    "filter.film": "Grain de film + tramage",
    "filter.film.desc":
      "Texture arcade par défaut avec grain léger et teinte cuivrée.",
    "filter.crt": "Lignes de balayage CRT",
    "filter.crt.desc": "Lignes classiques avec bords plus sombres.",
    "filter.pixel": "Grille de pixels",
    "filter.pixel.desc": "Grille de pixels visible pour un rendu plus brut.",
    "filter.dither": "Tramage seul",
    "filter.dither.desc": "Tramage à motifs sans bandes de balayage.",
    "filter.loupe": "Loupe de bijoutier",
    "filter.loupe.desc":
      "Détail net, bords légèrement assombris, reflets métalliques, faible profondeur de champ.",
    "filter.museum": "Vitrine de musée",
    "filter.museum.desc":
      "Éclairage neutre avec halo doux sur les surfaces réfléchissantes.",
    "filter.auction": "Salle des ventes",
    "filter.auction.desc":
      "Contraste riche, étalonnage cuivré chaud, détails nets.",
    "filter.macro": "Photographie macro",
    "filter.macro.desc":
      "Très faible profondeur de champ, reflets spéculaires, grand réalisme.",
    "filter.collector": "Collectionneur",
    "filter.collector.desc":
      "Légère texture de papier, tons chauds, netteté élevée, post-traitement minimal.",
    "filter.off": "Désactivé",
    "filter.off.desc": "Aucun filtre.",

    "perk.copperBlood.name": "Sang de Cuivre",
    "perk.copperBlood.desc": "+5 % de valeur par niveau.",
    "perk.raymondCredit.name": "Crédit Raymond",
    "perk.raymondCredit.desc":
      "-3 % sur les objectifs hebdomadaires par niveau.",
    "perk.packMemory.name": "Mémoire des Rouleaux",
    "perk.packMemory.desc":
      "Commencez avec de meilleurs rouleaux et débloquez les paliers plus tôt.",
    "perk.crewUnion.name": "Syndicat d'Équipe",
    "perk.crewUnion.desc":
      "+1 XP par ouvrier et par rouleau, par niveau. Le rang 1 débloque aussi l'équipe une semaine plus tôt.",
    "perk.marketLies.name": "Mensonges du Marché",
    "perk.marketLies.desc": "Les actions marketing frappent plus fort.",
    "perk.albumMemory.name": "Mémoire d'Album",
    "perk.albumMemory.desc": "Les bonus d'album comptent davantage.",

    "grade.Mint": "Impeccable",
    "grade.Mint.flavor": "Un petit ange de cuivre parfait.",
    "grade.Mid": "Correct",
    "grade.Mid.flavor": "Un rescapé de poche respectable.",
    "grade.Meh": "Bof",
    "grade.Meh.flavor": "C'est techniquement de l'argent.",
    "grade.Mediocre": "Médiocre",
    "grade.Mediocre.flavor": "Il en a vu.",
    "grade.GOD DAMN IT GOD DAMN IT": "BON SANG BON SANG",
    "grade.GOD DAMN IT GOD DAMN IT.flavor":
      "Vaut peut-être moins qu'un centime, émotionnellement.",
    "grade.cursed.short": "MAUDIT",

    "auth.Strayer Coins": "Strayer Coins",
    "auth.RedCoins Inc.": "RedCoins Inc.",
    "auth.BinThereDoneThat Cards & Coins": "BinThereDoneThat Cards & Coins",
    "auth.Raw / Unverified": "Non certifié",

    "error.Double Die Obverse": "Double frappe à l'avers",
    "error.Off-Center 25%": "Décentré 25 %",
    "error.Repunched Mint Mark": "Marque d'atelier refrappée",
    "error.BIE Error": "Erreur BIE",
    "error.Zinc Bubbles": "Bulles de zinc",
    "error.Mystery Goo": "Substance mystère",
    "error.Raymond Mark": "Marque de Raymond",
    "error.Smudge Mark": "Marque de Smudge",
    "error.None": "Aucun",

    "penny.grade": "État",
    "penny.marks": "Marques",
    "penny.auth": "Certification",
    "penny.market": "Marché",
    "penny.rarity": "Rareté",
    "penny.value": "Valeur",
    "tally.markedPennies": "CENTIMES MARQUÉS",
    "tally.keys": "CLÉS",

    "pack.standard.name": "OR DE CUIVRE",
    "pack.standard.desc":
      "50 centimes de banque à valeur faciale. Raymond chasse le cuivre pour la marge.",
    "pack.standard.role": "base fiable",
    "pack.lucky.name": "BONNES ÉTOILES",
    "pack.lucky.desc":
      "5 centimes présélectionnés par Raymond. Il est paresseux — il en rate parfois un bon.",
    "pack.lucky.role": "variance bon marché des dates clés",
    "pack.premium.name": "PREMIUM",
    "pack.premium.desc": "Frappes triées à la main. Bien, sans plus.",
    "pack.premium.role": "voie qualité coûteuse",
    "pack.certified.name": "CHIPPEDCOINS CERTIFIÉ",
    "pack.certified.desc":
      "Distribution certifiée folle : de 15 % de l'objectif jusqu'à 3×. En moyenne l'objectif — mais un tiers des coques déçoit.",
    "pack.certified.role": "risque contrôlé selon le quota",
    "pack.lawsuit.name": "PACK PROCÈS",
    "pack.lawsuit.desc":
      "Vrai pari : perdez 40 % de l'objectif ou gagnez jusqu'à 5×. Légèrement positif, variance brutale.",
    "pack.lawsuit.role": "vrai pari à avantage positif",
    "pack.estate.name": "BOCAL DE SUCCESSION",
    "pack.estate.desc":
      "Le cuivre de mamie. Rien comme l'odeur du cuivre pour rendre le deuil agréable.",
    "pack.estate.role": "chasse aux clés de vieux cuivre",
    "pack.bankbox.name": "PACK PDG",
    "pack.bankbox.desc":
      "Une brique tout droit du guichet. Valeur faciale à l'entrée, valeur du cuivre à la sortie.",
    "pack.bankbox.role": "volume d'automatisation sûr",
    "pack.mold.name": "PANIER DE VIEUX CENTIMES MOISIS",
    "pack.mold.desc":
      "Vieux rouleaux bon marché. Ça pue l'erreur, l'état est pire.",
    "pack.mold.role": "voie axée sur les erreurs",
    "pack.auction.name": "LOT D'ENCHÈRES",
    "pack.auction.desc":
      "De grandes promesses dans un sac de velours. Le profil du jackpot change selon la graine.",
    "pack.auction.role": "jackpot lié à la graine",
    "pack.red.name": "PACK ROUGE",
    "pack.red.desc":
      "Pool premium, 5× de chances de centime rouge. Payé en rouge.",
    "pack.red.role": "source de monnaie rouge",
    "pack.smudge.name": "PACK SMUDGE",
    "pack.smudge.desc":
      "5 Marques de Smudge garanties et 5 centimes propres. Chaque centime propre du paquet augmente de 5 % la valeur de chaque smudge.",
    "pack.smudge.role": "synergie de marques",

    "dailyLead.keyScout.name": "PISTE DES DATES CLÉS",
    "dailyLead.qualityDesk.name": "PISTE QUALITÉ",
    "dailyLead.cashRoute.name": "PISTE CASH",

    "mastery.0": "Familier",
    "mastery.1": "Spécialiste",
    "mastery.2": "Expert",
    "mastery.3": "Certifié Raymond",

    "counter.table": "LA TABLE PLIANTE DE RAYMOND",
    "counter.stats": ({ opened, avg }) =>
      `Total ouvert : ${opened} • Rouleau moyen : ${avg}`,
    "counter.packCount": ({ size }) => `${size} centimes • `,
    "counter.toCrack": "pour ouvrir",
    "counter.mastery": "MAÎTRISE",
    "counter.trained": "ENTRAÎNÉ",
    "counter.opened": "OUVERTS",
    "counter.freeSample":
      "ÉCHANTILLON GRATUIT — UN PAR PARTIE, À VOUS POUR AVOIR DÉBLOQUÉ CE PACK",
    "counter.freeSampleShort": "ÉCHANTILLON GRATUIT",
    "counter.then": "PUIS",
    "counter.dailyLead": "AUJOURD'HUI",
    "counter.huntHeat": ({ streak, max, bonus }) =>
      `CHASSE CHAUDE ${streak}/${max} · +${bonus}% dates-clés`,
    "counter.redCashCapstone": ({ price }) =>
      `Pool premium, 5× de chances de centime rouge. Sommet en espèces — ${price}.`,
    "counter.packProgress": "PROGRESSION DU PACK",
    "counter.buyerBoard": "TABLEAU DES ACHETEURS",
    "counter.buyerReady": ({ ready, total }) => `${ready}/${total} PRÊTS`,
    "counter.buyerNext": ({ have, count }) =>
      `PROCHAIN ACHETEUR ${have}/${count}`,
    "counter.locked": ({ reason }) => `VERROUILLÉ — ${reason}`,
    "counter.claimSample": "RÉCLAMER L'ÉCHANTILLON",
    "counter.buyingLocked": "ACHAT VERROUILLÉ — NE PLUS JAMAIS TRAVAILLER",
    "counter.lockedShort": "VERROUILLÉ",
    "counter.buy": ({ price }) => `ACHETER — ${price}`,
    "counter.buyingLockedTitle":
      "NE PLUS JAMAIS TRAVAILLER a verrouillé définitivement l'achat de packs. Les packs gratuits restent ouvrables.",
    "counter.tooTired": ({ energy }) => `TROP FATIGUÉ — il faut ${energy}`,
    "counter.tooTiredTitle":
      "Plus d'énergie — TERMINEZ LA JOURNÉE pour recharger, ou prenez un verre.",
    "counter.crack": ({ owned }) => `OUVRIR (${owned})`,

    "counter.copperGod": "LE CUIVRE EST SON DIEU !!!",
    "counter.endDay": "FIN DE JOURNÉE",

    "debt.ledger": "LE REGISTRE DE RAYMOND",
    "debt.weekDay": ({ week, day, days }) =>
      `Semaine ${week} — Jour ${day} / ${days}`,
    "debt.energyLeft": "ÉNERGIE RESTANTE",
    "debt.earned": "GAGNÉ CETTE SEMAINE",
    "debt.goal": "QUOTA HEBDOMADAIRE",
    "debt.cash": "LIQUIDITÉS",
    "debt.owed": "DETTE DUE",
    "debt.activity": ({ pennies, rolls }) =>
      `${pennies} centimes · ${rolls} rouleaux`,
    "debt.quotaRemaining": ({ amount }) => `Encore ${amount} requis`,
    "debt.quotaMet": "Quota couvert",
    "debt.availableAfterDebt": ({ amount }) =>
      `${amount} disponible après la dette`,
    "debt.streak": ({ streak, limit }) => `Série de dettes ${streak}/${limit}`,
    "debt.redBoost": ({ mult }) =>
      `Valeur ${mult}x · conservé après réinitialisation`,
    "debt.payWithCash": ({ amount }) => `PAYER ${amount} DE DETTE EN LIQUIDE`,
    "debt.tradeToClear": "ÉCHANGER POUR SOLDER LA DETTE",
    "debt.backToTable": "RETOUR À LA TABLE",
    "debt.raymondQuote":
      "« Réinitialiser, c'est repartir avec les rouges. Tout le reste reste sur ma table. » — Raymond",

    "col.headKicker": "LA COLLECTION",
    "col.headTitle": "DE RAYMOND",
    "col.pennies": "CENTIMES",
    "col.albums": "ALBUMS",
    "col.packMastery": "MAÎTRISE DES PACKS",
    "col.pennypedia": "PENNYPEDIA",
    "col.sortingTray": "PLATEAU DE TRI",
    "col.sortingAvailable": "BONUS QUOTIDIEN : 2 MP + 1 MP SANS EXTRA",
    "col.sortingClaimed": "BONUS QUOTIDIEN OBTENU",
    "col.sortingOpen": "Ouvrir le plateau de tri dans un nouvel onglet",
    "col.achievements": "SUCCÈS",
    "col.contracts": "CONTRATS",
    "col.filter.ALL": "TOUT",
    "col.filter.KEY": "CLÉ",
    "col.filter.ERROR": "ERREUR DE PIÈCE",
    "col.filter.MINT": "IMPECCABLE",
    "col.summary": ({ pennies, sets }) =>
      `${pennies} centimes • ${sets} année-ateliers uniques`,
    "col.noMatch":
      "Aucun centime ne correspond. Va ouvrir des rouleaux, gamin.",

    "items.headKicker": "OBJETS",
    "items.headTitle": "PERMANENTS",
    "items.wallet": "PORTEFEUILLE",
    "items.charms": "CHARMES",
    "items.clean": "PROPRE",
    "items.slot": ({ n }) => `EMPLACEMENT ${n}`,
    "items.slotActive": ({ n }) => `EMPLACEMENT ${n} · ACTIF`,
    "items.activeSlot": ({ n }) => `ACTIF · EMPLACEMENT ${n}`,
    "items.placeHere": "PLACER ICI",
    "items.empty": "VIDE",
    "items.clickToEquip": "Cliquez pour équiper le Dollar sélectionné",
    "items.winFromGumball": "Gagnez un Dollar au distributeur de bonbons",
    "items.clickToReplace": "Cliquez pour remplacer",
    "items.clickToRemove": "Cliquez pour retirer",
    "items.selectASlot": "CHOISIR UN EMPLACEMENT",
    "items.inventory": "INVENTAIRE",
    "items.clickToUnequip": "cliquez pour déséquiper",
    "items.clickAWalletSlot": "cliquez sur un emplacement",
    "items.clickToPlace": "cliquez pour placer",
    "items.raymondValue": "Valeur Raymond : 0,00 $",
    "items.sixSlots": "SIX EMPLACEMENTS ACTIFS",
    "items.dollarWallet": "PORTEFEUILLE DE DOLLARS",
    "items.walletBlurb":
      "Les Dollars ne valent rien pour Raymond, mais leurs effets sont actifs tant qu'ils sont ici. Cliquez ou glissez pour modifier.",
    "items.nextDayValue": "Valeur du lendemain :",
    "items.bonusActive": "1.5x ACTIF",
    "items.smudgeBoost": "Bonus cuivre Smudge :",
    "items.dollarMarks": "Marques de Dollar :",
    "items.raymondPaysZero": "Raymond paie 0 $",
    "items.walletLocked":
      "Le portefeuille devient modifiable après la chute de votre premier Dollar du distributeur de Raymond.",
    "items.ownedDollars": "DOLLARS POSSÉDÉS",
    "items.walletInventory": "INVENTAIRE DU PORTEFEUILLE",
    "items.noDollars":
      "Pas encore de Dollars. Chaque tirage de bonbon a 20 % de base.",
    "dollar.allWork.name": "DOLLAR TOUT TRAVAIL SANS LOISIR",
    "dollar.allWork.quote": "Batterie pleine. Agenda vide.",
    "dollar.allWork.desc":
      "Terminez une journée à pleine énergie pour que les centimes valent 1,5x le lendemain.",
    "dollar.smudgeDollar.name": "DOLLAR DE SMUDGE",
    "dollar.smudgeDollar.quote": "Sert généralement à acheter du Churu.",
    "dollar.smudgeDollar.desc":
      "+1 % du prix du cuivre cette semaine par centime Smudge trouvé.",
    "dollar.plainSimple.name": "SIMPLE ET NET",
    "dollar.plainSimple.quote": "Une marque de plus ne peut pas faire de mal.",
    "dollar.plainSimple.desc":
      "Les centimes sous Semaine - 3 marques ont 15 % de chance de gagner une marque gratuite.",
    "dollar.princess.name": "DOLLAR PRINCESSE",
    "dollar.princess.quote": "La puissance des maths de fille",
    "dollar.princess.desc":
      "Une fois par pack, choisissez une marque gratuite parmi trois options aléatoires pour le centime sur la table.",
    "charm.energyCharm.name": "CHARME D'ÉNERGIE",
    "charm.energyCharm.desc":
      "Reporte 75 % de l'énergie au-dessus de votre maximum au lendemain.",
    "charm.smudgeCharm.name": "CHARME DE SMUDGE",
    "charm.smudgeCharm.desc":
      "Ajoute 5 % fixes de chance de Marque de Smudge à chaque centime, chaque semaine.",

    "charm.owned": "POSSÉDÉ",
    "charm.notFound": "NON TROUVÉ",
    "charm.energyLive": ({ energy }) =>
      `${energy} d'énergie serait reportée ce soir`,
    "charm.smudgeLive":
      "5 % de chance de Marque de Smudge active sur chaque centime",
    "charm.smudgeDormant": "Smudge ne peut pas encore sortir de ce charme",
    "charm.gumballItems": "OBJETS DU DISTRIBUTEUR",
    "charm.blurb":
      "Les effets des charmes sont passifs dès la première copie possédée. Les doublons sont collectionnables mais ne se cumulent pas.",

    "crew.pennyCrew": "ÉQUIPE DES CENTIMES",
    "crew.crewBlurb":
      "Ils achètent les packs assignés avec 25 % de réduction et les ouvrent en fin de journée. Les ouvriers fatigués récupèrent la nuit.",
    "crew.workers": "OUVRIERS",
    "crew.factories": "USINES",
    "crew.factoriesLocked": "USINES VERROUILLÉES",
    "crew.mines": "MINES",
    "crew.minesLocked": "MINES VERROUILLÉES",
    "crew.paused": "EN PAUSE",
    "crew.ready": "PRÊT",
    "crew.needsBudget": "BUDGET MANQUANT",
    "crew.needsEnergy": "ÉNERGIE MANQUANTE",
    "crew.noSpecialty": "Sans spécialité",
    "crew.metaLine": ({ packs, pennies, earned }) =>
      `${packs} packs · ${pennies} centimes · ${earned} gagné`,
    "crew.on": "OUI",
    "crew.off": "NON",
    "crew.name": "NOM",
    "crew.assignment": "AFFECTATION",
    "crew.specialization": "SPÉCIALISATION",
    "crew.renameTitle": "NOMMEZ CE SINGE À CENTIMES",
    "crew.renameHint": "NOM DU SINGE",
    "crew.cancel": "ANNULER",
    "crew.saveName": "ENREGISTRER LE NOM",
    "crew.renameRequired": "Saisissez un nom.",
    "crew.budget": "BUDGET",
    "crew.nextPack": ({ cost }) => `Pack suivant : ${cost}`,
    "crew.energy": "ÉNERGIE",
    "crew.needs": "Requiert",
    "crew.nextBellRecovery": ({ energy }) => `Prochaine cloche : +${energy}`,
    "crew.specialized": "Spécialisé",
    "crew.readyToSpec": "Prêt à se spécialiser",
    "crew.xpToSpec": ({ xp }) => `${xp} XP avant spécialité`,
    "crew.pickAt50": "Choisir à 50 XP",
    "crew.reclaim": "RÉCUPÉRER",
    "crew.drink": "BOISSON",
    "crew.hire": "EMBAUCHER",
    "crew.raymondExplains": "RAYMOND EXPLIQUE",
    "crew.noCrew":
      "Pas encore d'équipe. Apportez assez de tuyaux à Raymond et embauchez votre premier singe à centimes.",
    "crew.copperFactories": "USINES DE CUIVRE",
    "crew.factoryBlurb":
      "Les usines transforment l'affaire de Raymond en pipeline industriel. Elles paient en liquide chaque nuit avant que l'équipe n'ouvre les packs.",
    "crew.factoryLocked": ({ amount }) =>
      `Se débloque après ${amount} gagnés au total.`,
    "crew.copperMines": "MINES DE CUIVRE",
    "crew.mineBlurb":
      "Les mines produisent des tuyaux chaque nuit. Les tuyaux embauchent des ouvriers, ouvrent des mines et nourrissent la fin de partie.",
    "crew.mineLocked": "Se débloque après votre première usine.",
    "crew.owned": "POSSÉDÉES",
    "crew.open": "OUVERTES",
    "crew.upgrade": "AMÉLIORER",
    "crew.lvl": "Niv",
    "crew.daily": "PAR JOUR",
    "crew.buyFactory": "ACHETER USINE",
    "crew.openMine": "OUVRIR MINE",
    "spec.sorter.name": "Trieur",
    "spec.sorter.desc": "+chances d'état",
    "spec.historian.name": "Historien",
    "spec.historian.desc": "+chances anciennes/clés",
    "spec.scrapper.name": "Ferrailleur",
    "spec.scrapper.desc": "+trouvailles de tuyaux",
    "spec.hype.name": "Rat du Battage",
    "spec.hype.desc": "+valeur de vente de l'ouvrier",
    "spec.red.name": "Chasseur Rouge",
    "spec.red.desc": "+chances de centime rouge",

    "shop.deals": "LES AFFAIRES DE RAYMOND",
    "shop.tab.upgrades": "OUTILS",
    "shop.tab.supplies": "FOURNITURES",
    "shop.tab.gumball": "DISTRIBUTEUR",
    "shop.tab.red": "COIN ROUGE",
    "shop.tab.comfort": "CONFORT",
    "shop.tab.market": "MARCHÉ",
    "shop.lvl": "niv",
    "shop.owned": "POSSÉDÉ",
    "shop.unlock": "DÉBLOQUER",
    "shop.week": ({ n }) => `SEMAINE ${n}`,
    "shop.week2": "SEMAINE 2",
    "shop.buyFor": ({ price }) => `ACHETER ${price}`,
    "shop.tuneFor": ({ price }) => `RÉGLER ${price}`,
    "shop.pennyPrinters": ({ n }) => `Imprimantes à centimes ×${n}`,
    "shop.penniesPerDay": ({ n }) => `${n} centimes/jour`,
    "shop.buyFirstPrinter": "Achetez votre première imprimante.",
    "shop.raymondPaysEach": ({ cents }) => `Raymond paie ${cents}¢ pièce.`,
    "shop.printerTuning": "Réglage d'imprimante",
    "shop.tuningDesc": ({ per, next }) =>
      `${per} centimes par imprimante par nuit. Niveau suivant : ${next}.`,
    "shop.buyPrinterFirst": "Achetez d'abord une imprimante.",
    "shop.requires": ({ req }) => `Nécessite ${req}`,
    "shop.thisBranch": "cette branche",
    "shop.rollsOnCounter":
      "Les rouleaux de banque sont désormais sur le <b>COMPTOIR</b> — feuilletez-les à la table de Raymond.",
    "shop.cupsToday": "Gobelets aujourd'hui :",
    "shop.drinkEnergy": ({ mult }) => `énergie de boisson ×${mult}`,
    "shop.startWith": "commencez avec",
    "shop.halfDrink": "UNE DEMI-BOISSON ÉNERGISANTE",
    "shop.fullDrink": "BOISSON ÉNERGISANTE ENTIÈRE",
    "shop.today": "aujourd'hui",
    "shop.fullDrinkUnlocks": "La boisson entière se débloque au <b>jour 3</b>",
    "shop.cupCapHit":
      "Limite quotidienne de gobelets atteinte — débloquez les recharges",
    "shop.glizzy": "GRIZLY GLIZZY",
    "shop.left": ({ have, max }) => `${have}/${max} restants`,
    "shop.unlockGrill": "Débloquer le grill Grizly Glizzes",
    "shop.packBuyingLocked":
      "ACHAT DE PACKS VERROUILLÉ — NE PLUS JAMAIS TRAVAILLER",
    "shop.dailyRedOwned": "Accès quotidien au Pack Rouge acquis.",
    "shop.dailyRedAccess": "ACCÈS QUOTIDIEN AU PACK ROUGE",
    "shop.fullRecharge": "RECHARGE COMPLÈTE",
    "shop.energyBackTo": "énergie remise à",
    "shop.clearDebt": ({ amount }) => `SOLDER ${amount} DE DETTE`,
    "shop.forgivesHalf": "Raymond pardonne la moitié",
    "shop.maxEnergy": "Énergie max :",
    "gumball.raymonds": "MACHINE À",
    "gumball.itemMachine": "OBJETS DE RAYMOND",
    "gumball.shopRoll": "TIRAGE BOUTIQUE",
    "gumball.machine": "DISTRIBUTEUR DE BONBONS",
    "gumball.blurb": ({ n }) =>
      `Dépensez 5 points de maîtrise pour un tirage. Les Dollars remplissent le premier emplacement libre ; les lots gratuits contiennent ${n} packs déverrouillés.`,
    "gumball.charmItem": "CHARME",
    "gumball.dollar": "DOLLAR",
    "gumball.nothing": "RIEN",
    "gumball.roll": "ACTIONNER LA MACHINE",
    "gumball.lastDrop": "DERNIER LOT",
    "gumball.recentDrops": ({ n }) => `LOTS RÉCENTS · ${n} AU TOTAL`,
    "gumball.noRolls": "Aucun tirage pour l'instant.",
    "gumball.title.item": "CHARME OBTENU",
    "gumball.title.bundle": "LOT DE PACKS GRATUITS",
    "gumball.title.dollar": "DOLLAR OBTENU",
    "gumball.title.nothing": "AUCUN LOT",
    "gumball.hint.dollar":
      "Placé dans le premier emplacement libre du portefeuille.",
    "gumball.hint.bundle": ({ n }) =>
      `${n} packs déverrouillés ajoutés à votre comptoir.`,
    "gumball.hint.item":
      "Les effets du charme sont actifs dès que vous le possédez.",
    "gumball.hint.nothing":
      "Des points de maîtrise ont été remboursés. Le prochain tirage ne peut pas être vide.",
    "gumball.missLabel": ({ n }) =>
      `AUCUN LOT · ${n} MP RENDUS · PROCHAIN TIRAGE PROTÉGÉ`,
    "tool.magnifier.name": "Meilleure loupe",
    "tool.magnifier.desc":
      "+détection d'erreurs et valeur. +6 % de chance d'erreur/niv",
    "tool.gloves.name": "Gants à pièces bon marché",
    "tool.gloves.desc": "Améliore l'état. +12 % au jet d'état/niv",
    "tool.grader.name": "Contact d'un expert louche",
    "tool.grader.desc":
      "Meilleures chances de certification. -15 % de seuil/niv",
    "tool.radar.name": "Radar à cuivre de Raymond",
    "tool.radar.desc": "+chances de vieux centimes. +2 % de chance de clé/niv",
    "supply.koontzCups.name": "GOBELETS KOONTZ",
    "supply.koontzCups.tag": "GOBELET",
    "supply.koontzCups.desc":
      "+20 % de taille et d'énergie de boisson. Les boissons coûtent 2 % de plus.",
    "supply.chenCup.name": "GOBELET CHEN",
    "supply.chenCup.tag": "GOBELET",
    "supply.chenCup.desc":
      "+40 % de taille et d'énergie de boisson. Moitié prix du Koontz.",
    "supply.cupPrinter.name": "IMPRIMANTE À GOBELETS",
    "supply.cupPrinter.tag": "PLAFOND",
    "supply.cupPrinter.desc":
      "+150 % au total de boissons énergisantes autorisées par jour.",
    "supply.refillBottoms.name": "MOINS DE FOND AUX RECHARGES",
    "supply.refillBottoms.tag": "PLAFOND",
    "supply.refillBottoms.desc": "+2 au plafond de gobelets par jour.",
    "supply.grizlyGrill.name": "GRILL GRIZLY GLIZZIES",
    "supply.grizlyGrill.tag": "HOT-DOG",
    "supply.grizlyGrill.desc":
      "Débloque les hot-dogs. Ils coûtent 10 % de l'objectif, surchargent l'énergie du jour et restaurent 50 % de l'énergie max.",
    "supply.glizzyUpdates.name": "MISES À JOUR HOT-DOG",
    "supply.glizzyUpdates.tag": "HOT-DOG",
    "supply.glizzyUpdates.desc":
      "+5 % d'énergie max restaurée et +1 hot-dog par jour et par cumul.",
    "supply.gentryGoon.name": "GROS BRAS DE GENTRY",
    "supply.gentryGoon.tag": "GROS BRAS",
    "supply.gentryGoon.desc":
      "Harcèle le développeur pour +1 de chaque type de gobelet par jour. Ça arrive dans la vraie vie, alors prudence.",
    "supply.copperGrail.name": "GRAAL DE CUIVRE",
    "supply.copperGrail.tag": "GRAAL",
    "supply.copperGrail.desc":
      "Toutes les améliorations de gobelets reçoivent 50 % de bonus par cumul. Coûte un milliard de centimes par cumul.",
    "bedding.1.name": "L'OREILLER DE RAYMOND",
    "bedding.1.desc": ({ energy }) =>
      `Raymond vous vend son oreiller. L'énergie max passe à ${energy}.`,
    "bedding.2.name": "MEILLEUR LIT",
    "bedding.2.desc": ({ energy }) =>
      `Un vrai lit pour les longues nuits de centimes. L'énergie max passe à ${energy}.`,

    "quote.0": "La Monnaie a abandonné. Pas Raymond.",
    "quote.1":
      "Le cuivre, c'est l'avenir, gamin. Les banques le vendent encore un centime.",
    "quote.2":
      "Le zinc est une arnaque du gouvernement. Fais confiance au cuivre.",
    "quote.3": "J'ai vu une 1909-S sur un parking, une fois. Jamais oublié.",
    "quote.4":
      "Les tripes de Raymond disent que le battage monte. Les tripes de Raymond, c'est 90 % de salade de fruits Starbux et de colère.",
    "quote.5": "Amasse le métal brun. On n'en fabrique plus, des cents.",
    "quote.6": "Valeur faciale à la banque. Plus que ça dans mes pattes.",
    "quote.7": "Ce centime sent 1955. Ou le thon.",
    "quote.8": "Mon cousin connaît un gars qui s'y connaît en cuivre.",

    "tree.unlocked": "DÉBLOQUÉ",
    "tree.available": "DISPONIBLE",
    "tree.locked": "VERROUILLÉ",
    "tree.cat.draft": "DRAFT DU CUIVRE",
    "tree.cat.bucket": "SEAU DE CUIVRE",
    "tree.cat.supplies": "ARBRE DES FOURNITURES",
    "tree.cat.mastery": "ARBRE DES PACKS",
    "tree.cat.red": "CENTIMES ROUGES",
    "tree.cat.dollars": "ARBRE DES DOLLARS",
    "tree.cat.market": "MARCHÉ",
    "tree.cat.industry": "INDUSTRIE",
    "tree.cat.clauses": "CLAUSES DE PARTIE",
    "tree.permanentBranch": "BRANCHE PERMANENTE",
    "tree.weeklyRoute": "PARCOURS HEBDO",
    "tree.cashBranch": "BRANCHE LIQUIDE",
    "tree.crewBranch": "BRANCHE ÉQUIPE",
    "tree.runRules": "RÈGLES DE PARTIE",
    "tree.draftTitle": "ARBRE DU DRAFT DU CUIVRE",
    "tree.draftCopy":
      "Choisissez un permis parmi trois chaque semaine. Les permis possédés se cumulent dans la partie en cours.",
    "tree.permitDesk": "LE BUREAU DES PERMIS DE RAYMOND",
    "tree.choiceWaiting": "Un choix vous attend",
    "tree.filedThisWeek": "Déposé pour cette semaine",
    "tree.choosePermit": "CHOISIR UN PERMIS",
    "tree.supplyTitle": "ARBRE DE DÉBLOCAGE DES FOURNITURES",
    "tree.supplyCopy":
      "Suivez les lignes de prérequis pour étendre gobelets, capacité, hot-dogs et l'appétit industriel de Raymond.",
    "tree.startsAtCounter": "Commence au comptoir de Raymond",
    "tree.industryTitle": "ARBRE DE L'INDUSTRIE",
    "tree.industryCopy":
      "Dépensez des points de maîtrise pour les singes, les imprimantes et les machines qui survivent à toute partie.",
    "tree.shopFloor": "L'ATELIER DE RAYMOND",
    "tree.crewMilestone": "JALON D'ÉQUIPE",
    "tree.crewStats": ({ n, energy }) =>
      `${n} singe${n === 1 ? "" : "s"} · ${energy} d'énergie max chacun`,
    "tree.crewLockedCopy": ({ week, mp }) =>
      `Atteignez la semaine ${week} pour embaucher des singes et révéler l'atelier. Raymond offre ${mp} MP de départ.`,
    "tree.bankWeekCrew": ({ week }) =>
      `Atteignez la semaine ${week} pour débloquer l'équipe.`,
    "tree.dollarCopy":
      "Les nœuds OU sont des choix irréversibles. Les effets Dollar comptent les six billets de votre portefeuille.",
    "tree.sixSlotWallet": "PORTEFEUILLE À SIX EMPLACEMENTS",
    "tree.walletStats": ({ owned, active, pct }) =>
      `${owned} possédés · ${active} actifs · chance de Dollar au distributeur ${pct} %`,
    "tree.branch": "BRANCHE",
    "tree.orShort": "OU",
    "tree.or": " ou ",
    "tree.orLockedBy": ({ name }) => `Choix OU verrouillé par ${name}.`,
    "tree.requiresEither": ({ list }) => `Nécessite ${list}.`,
    "tree.max5": "MAX 5",
    "tree.branchAPick": "BRANCHE A · CHOISISSEZ-EN UNE",
    "tree.branchATitle": "ACQUISITION OU MARQUES",
    "tree.branchBPick": "BRANCHE B · CHOISISSEZ-EN UNE",
    "tree.branchBTitle": "LES SPÉCIALISTES OU LA RETRAITE",
    "tree.branchB1": "BRANCHE B.1 · CHOISISSEZ UN APOGÉE",
    "tree.automationTitle": "ARBRE D'AUTOMATISATION DES PACKS",
    "tree.automationCopy":
      "Dépensez les points de maîtrise des packs ouverts pour ouvrir plus de packs, plus vite.",
    "tree.redTitle": "ARBRE DU CENTIME ROUGE",
    "tree.redCopy":
      "Cher, et payé en centimes rouges. Augmente la valeur et l'offre rouges jusqu'à ce que Raymond cesse de prétendre que c'est un arbre normal.",
    "tree.marketTitle": "ARBRE DE MANIPULATION DU MARCHÉ",
    "tree.marketCopy":
      "Communiqués de presse, effet de levier du café, le bureau du cuivre et l'économie du hot-dog qui s'ensuit.",
    "tree.system": "SYSTÈME",
    "tree.clauseTitle": "ARBRE DES CLAUSES DE RAYMOND",
    "tree.clauseCopy":
      "Trois clauses sont déposées à chaque partie. Les angles verts aident ; la pression rouge change les règles contre vous.",
    "tree.activeCount": ({ n }) => `${n}/3 ACTIVES`,
    "tree.pressure": "PRESSION",
    "tree.angle": "ANGLE",
    "tree.notFiled": "Non déposée dans cette partie.",
    "tree.unlocksWeek": ({ week }) => `Se débloque à la semaine ${week}.`,
    "branch.automation.title": "AUTOMATISATION DES PACKS",
    "branch.automation.copy":
      "Les nœuds de lot et d'automatisation d'origine restent ici.",
    "branch.red.title": "BRANCHE DU CENTIME ROUGE",
    "branch.red.copy":
      "La voie A achète la valeur rouge. La voie B achète l'offre rouge. Elles se rejoignent au Dollar Rouge.",
    "branch.market.title": "BRANCHE DE MANIPULATION DU MARCHÉ",
    "branch.market.copy":
      "Communiqués de presse, effet de levier du café, trader le bureau du cuivre comme s'il vous devait de l'argent, et l'économie de la restauration rapide qui s'ensuit.",

    "draft.key_hole.name": "LOUPE DE SERRURE",
    "draft.key_hole.tag": "CHASSE",
    "draft.key_hole.desc": "+0,4 % de chance de date-clé par cumul.",
    "draft.mint_whisperer.name": "CHUCHOTEUR DE FRAPPE",
    "draft.mint_whisperer.tag": "ÉTAT",
    "draft.mint_whisperer.desc": "Meilleurs états et +4 % de valeur par cumul.",
    "draft.error_desk.name": "BUREAU DES ERREURS",
    "draft.error_desk.tag": "ERREUR",
    "draft.error_desk.desc":
      "+4 % de chance d'erreur et +10 % de valeur d'erreur par cumul.",
    "draft.red_signal.name": "SIGNAL ROUGE",
    "draft.red_signal.tag": "ROUGE",
    "draft.red_signal.desc": "+0,035 % de chance de rouge par cumul.",
    "draft.bank_friend.name": "AMI GUICHETIER",
    "draft.bank_friend.tag": "ÉCONOMIE",
    "draft.bank_friend.desc":
      "Les packs en liquide coûtent 8 % de moins par cumul.",
    "draft.floor_mattress.name": "MATELAS AU SOL",
    "draft.floor_mattress.tag": "ÉNERGIE",
    "draft.floor_mattress.desc": "+8 d'énergie maximale par cumul.",
    "draft.fake_receipts.name": "FAUX REÇUS",
    "draft.fake_receipts.tag": "DETTE",
    "draft.fake_receipts.desc":
      "L'objectif hebdomadaire de Raymond baisse de 6 % par cumul.",
    "draft.raw_pipeline.name": "FILIÈRE BRUTE",
    "draft.raw_pipeline.tag": "BRUT",
    "draft.raw_pipeline.desc":
      "Les pièces brutes gagnent 20 % de valeur par cumul.",
    "draft.wrapper_twice.name": "DOUBLE EMBALLAGE",
    "draft.wrapper_twice.tag": "MAÎTRISE",
    "draft.wrapper_twice.desc":
      "Les bonus de valeur de maîtrise des packs comptent 50 % plus fort.",
    "industry.printerGuy.name": "LE GARS DE L'IMPRIMANTE !",
    "industry.printerGuy.tag": "IMPRIMANTE",
    "industry.printerGuy.desc":
      "+40 % de production de l'imprimante à centimes par cumul.",
    "industry.bananas.name": "BANANES",
    "industry.bananas.tag": "ÉQUIPE",
    "industry.bananas.desc": "+50 % d'énergie max pour chaque singe par cumul.",
    "industry.monkeyLuck.name": "CHANCE DE SINGE",
    "industry.monkeyLuck.tag": "MARQUES",
    "industry.monkeyLuck.desc":
      "+5 % de chance de marque avantageuse, +5 % de valeur pour les centimes de l'équipe et -15 % du coût des packs du singe par cumul.",
    "industry.industrialist.name": "MINES ET USINES",
    "industry.industrialist.tag": "INDUSTRIE",
    "industry.industrialist.desc":
      "+20 % de revenus d'usine et de tuyaux de mine par cumul.",
    "industry.doctorGenius.name": "SINGES DOCTEURS GÉNIES",
    "industry.doctorGenius.tag": "SINGES",
    "industry.doctorGenius.desc":
      "Les singes sont plus forts ensemble. En fin de journée, l'équipe se partage le budget pour qu'aucun singe ne reste fauché pendant qu'un autre thésaurise.",
    "industry.beerBoy.name": "LE GARS DE LA BIÈRE",
    "industry.beerBoy.tag": "BOISSON",
    "industry.beerBoy.desc":
      "BOIS BOIS BOIS — chaque singe embauché vous sert une boisson gratuite.",
    "industry.superEnergyMan.name": "SUPER HOMME ÉNERGIE",
    "industry.superEnergyMan.tag": "ÉNERGIE",
    "industry.superEnergyMan.desc":
      "Chaque point d'énergie gagné au-delà de votre max donne à vos singes +2 % d'énergie max.",
    "dollarTree.makeItRain.name": "FAIS PLEUVOIR",
    "dollarTree.makeItRain.desc":
      "+5 points de pourcentage à la chance de Dollar du distributeur par cumul (pris sur la chance d'objet).",
    "dollarTree.dollarsOverPennies.name": "DOLLARS > CENTIMES",
    "dollarTree.dollarsOverPennies.desc":
      "Chaque Dollar de votre portefeuille offre une marque gratuite à un centime au hasard dans chaque pack.",
    "dollarTree.raymondSmudge.name": "RAYMOND & SMUDGE",
    "dollarTree.raymondSmudge.desc":
      "Les centimes marqués Raymond et Smudge gagnent 20 % de valeur et une marque gratuite toutes les quatre marques portées.",
    "dollarTree.neverWorkAgain.name": "NE PLUS JAMAIS TRAVAILLER",
    "dollarTree.neverWorkAgain.quote":
      "J'arrêterai de travailler quand je serai mort, ou quand je mourrai d'un AVC lié à une crise de colère au travail",
    "dollarTree.neverWorkAgain.desc":
      "Les packs PDG valent 3x et cinq arrivent gratuitement chaque jour. L'achat de packs est verrouillé à jamais ; les objectifs hebdomadaires baissent de 5 % fixes.",
    "dollarTree.georgeWashington.name":
      "GEORGE WASHINGTON A POSSÉDÉ DES ESCLAVES JUSQU'À SA MORT",
    "dollarTree.georgeWashington.desc":
      "Chaque Dollar de votre portefeuille ajoute une marque gratuite à chaque centime de chaque pack.",
    "dollarTree.oopsAllSmudge.name": "OUPS ! QUE DES CENTIMES SMUDGE",
    "dollarTree.oopsAllSmudge.desc":
      "Chaque centime tire d'abord une Marque de Smudge.",

    "mastery.up.rubberBands.name": "ÉLASTIQUES",
    "mastery.up.rubberBands.desc":
      "8 % de chance par cumul qu'ouvrir un pack ne le consomme pas. À 13 cumuls, les packs sont gratuits pour toujours. Coûte +5 MP tous les 5 cumuls.",
    "mastery.up.box.name": "CARTON",
    "mastery.up.box.desc":
      "Après chaque bilan hebdomadaire, chaque pack possédé a 5 % de chance par cumul d'être dupliqué.",
    "mastery.up.uber.name": "UBER DU CUIVRE",
    "mastery.up.uber.desc":
      "Un pack Or de Cuivre gratuit arrive pré-ouvert chaque jour.",
    "mastery.up.amazon.name": "AMAZON DU CUIVRE",
    "mastery.up.amazon.desc":
      "Chaque jour, achetez et pré-ouvrez un exemplaire de chaque pack déverrouillé que vous pouvez payer.",
    "mastery.up.copperGod.name": "LE CUIVRE EST SON DIEU !!!",
    "mastery.up.copperGod.desc":
      "Achetez et ouvrez d'un coup tous les packs sélectionnés que vous pouvez payer, dans la limite de l'énergie.",
    "mastery.up.electricBands.name": "ÉLASTIQUES ÉLECTRIQUES",
    "mastery.up.electricBands.desc":
      "Ouvrir un pack coûte 15 % d'énergie en moins par cumul, jusqu'à un plancher de 1. Le coût double à chaque cumul.",
    "mastery.up.studentBands.name": "ÉLASTIQUES D'ÉTUDIANT",
    "mastery.up.studentBands.desc":
      "+20 % de chance par cumul de gagner un MP bonus à chaque MP gagné. Coût x5 à chaque cumul.",
    "mastery.up.preOpen.name": "PRÉ-OUVERT",
    "mastery.up.preOpen.desc":
      "2 packs Or de Cuivre gratuits supplémentaires arrivent pré-ouverts chaque jour, par cumul. Le coût double à chaque cumul.",
    "mastery.up.anyPackOpen.name": "FOURNISSEUR EN NUMÉROTATION RAPIDE",
    "mastery.up.anyPackOpen.desc":
      "4 packs gratuits d'un type déverrouillé au hasard arrivent pré-ouverts chaque jour, par cumul. Le coût double à chaque cumul.",
    "mastery.up.redValue1.name": "VALEUR DU CENTIME ROUGE PARTIE 1",
    "mastery.up.redValue1.desc": "Les centimes rouges valent 2 $ de plus.",
    "mastery.up.redPackOdds.name": "CHANCES DU PACK ROUGE",
    "mastery.up.redPackOdds.desc":
      "Les centimes rouges sont 2x plus fréquents dans les packs rouges.",
    "mastery.up.redValue2.name": "VALEUR DU CENTIME ROUGE PARTIE 2",
    "mastery.up.redValue2.desc": "Les centimes rouges valent 10 $ de plus.",
    "mastery.up.freeRedDrinkPack.name": "PACK ROUGE GRATUIT AVEC LES BOISSONS",
    "mastery.up.freeRedDrinkPack.desc":
      "Chaque jour où vous achetez une boisson énergisante, vous recevez aussi un Pack Rouge gratuit.",
    "mastery.up.redValue3.name": "VALEUR DU CENTIME ROUGE PARTIE 3",
    "mastery.up.redValue3.desc":
      "Tous les gains permanents de valeur du centime rouge augmentent de 2 % de la valeur totale.",
    "mastery.up.breakTheGame.name": "BOUTON CASSER LE JEU",
    "mastery.up.breakTheGame.desc":
      "Les Packs Rouges coûtent de l'or : coût actuel du pack rouge x 500 000.",
    "mastery.up.redGoalRisk.name": "CLAUSE DE SÉCURITÉ DU DOLLAR ROUGE",
    "mastery.up.redGoalRisk.desc":
      "Ajoute 100 % à l'objectif hebdomadaire. Si vous ne vous endettez jamais, les centimes rouges gagnent +10 % de valeur ; la dette pousse Raymond à exiger un rachat.",
    "mastery.up.redDollar.name": "DOLLAR ROUGE",
    "mastery.up.redDollar.desc":
      "Tout ce qui est positif vaut 10x. Tout ce qui est négatif reçoit +1000 centimes.",
    "mastery.up.kuntsButton.name": "LE BOUTON DE KUNT",
    "mastery.up.kuntsButton.desc":
      "Les communiqués de presse coûtent moitié moins et font 20 % de plus.",
    "mastery.up.freeCoffee.name": "CAFÉ GRATUIT",
    "mastery.up.freeCoffee.desc":
      "+25 % d'énergie max. Le café gratuit automatique se déclenche une fois par jour sous 15 % d'énergie. Tout café gratuit est limité à 3 par jour.",
    "mastery.up.hideSupply.name": "COUP DE GÉNIE",
    "mastery.up.hideSupply.desc":
      "Cachez de l'offre dans l'onglet Marché pour 50 % de vos liquidités. Tant qu'elle est cachée, l'activité du marché monte de 1 % par tranche de 5 000 centimes ouverts.",
    "mastery.up.coffeeRaymond6.name": "CAFÉ GRATUIT TOUS LES SIX",
    "mastery.up.coffeeRaymond6.desc":
      "Tous les 6 centimes trouvés dans le même pack donnent un café gratuit, jusqu'à la limite quotidienne.",
    "mastery.up.coffeePunchCard.name": "CARTE DE CAFÉ",
    "mastery.up.coffeePunchCard.desc":
      "+1 à la limite quotidienne de cafés gratuits par niveau. Commence à 3 ; maximum 8.",
    "mastery.up.smudgeGlizzy.name": "HOT-DOG SMUDGE",
    "mastery.up.smudgeGlizzy.desc":
      "Recevez un hot-dog gratuit chaque jour tant que vous avez trouvé un centime Smudge dans les 7 derniers jours.",
    "mastery.up.irFriends.name": "J'AI DES AMIS EN RELATIONS INVESTISSEURS",
    "mastery.up.irFriends.desc":
      "Les actions de marché sont à moitié prix la première fois que vous les activez chaque jour.",
    "mastery.up.marketSetPrice.name": "FIXER LE PRIX",
    "mastery.up.marketSetPrice.desc":
      "Choisissez une direction du marché. Si vous voyez juste, les gains du jour montent de 15 % ; sinon, Raymond vous donne 100 $ et une imprimante à cuivre gratuite.",
    "mastery.up.suedForGlizzies.name":
      "POURSUIVI POUR CHAQUE HOT-DOG QUE VOUS AVEZ",
    "mastery.up.suedForGlizzies.desc":
      "Au lieu de hot-dogs, vous recevez 20 % de vos imprimantes à cuivre en tuyaux. Chaque gain d'énergie donne aussi un centime à Marque de Smudge.",
    "mastery.up.glizzyGentry.name": "GENTRY DU HOT-DOG",
    "mastery.up.glizzyGentry.desc":
      "AVALE-LES. Le premier hot-dog mangé chaque jour en rembourse un, et un bon bilan hebdomadaire en accorde 2 de plus.",
    "term.bank_markup.name": "MARGE BANCAIRE",
    "term.bank_markup.desc": "Les packs en liquide coûtent 60 % de plus.",
    "term.raymonds_share.name": "LA PART DE RAYMOND",
    "term.raymonds_share.desc":
      "Les objectifs hebdomadaires sont 25 % plus élevés.",
    "term.sealed_premium.name": "PREMIUM SCELLÉ",
    "term.sealed_premium.desc":
      "Les packs premium, certifiés et rouges sont indisponibles.",
    "term.hype_seizure.name": "CRISE DE BATTAGE",
    "term.hype_seizure.desc":
      "Le battage du cuivre bouge deux fois plus violemment.",
    "term.error_hunt.name": "CHASSE AUX ERREURS",
    "term.error_hunt.desc":
      "Plus d'erreurs ; les centimes à erreur se vendent 20 % plus cher.",
    "term.red_weather.name": "MÉTÉO ROUGE",
    "term.red_weather.desc":
      "Les chances de centime rouge sont nettement plus élevées.",
    "term.copper_crazed.name": "FOU DE CUIVRE",
    "term.copper_crazed.desc": "Le cuivre est à +15 % ; le zinc à -25 %.",
    "term.raymonds_friend.name": "L'AMI DE RAYMOND",
    "term.raymonds_friend.desc":
      "Raymond baisse l'objectif hebdomadaire de 12 %.",
    "term.raw_deal.name": "MARCHÉ DE DUPES",
    "term.raw_deal.desc":
      "Les pièces brutes gagnent 30 % ; les pièces certifiées perdent 10 %.",

    "tree.categories": "CATÉGORIES",
  },

  de: {
    "menu.kicker": "RAYMOND PRÄSENTIERT",
    "menu.title": "PENNY QUEST",
    "menu.subtitle":
      "KUPFER IST LEBEN // BANKROLLEN SIND OFFEN // RAYMOND SCHAUT ZU",
    "menu.continue": "WEITER",
    "menu.start": "STARTEN",
    "menu.duel": "RAYMOND-DUELLE",
    "menu.restart": "NEUSTART",
    "menu.credits": "CREDITS",
    "menu.translation": "SPRACHE",
    "menu.settings": "OPTIONEN",
    "menu.active": "Aktiv",
    "menu.selectLanguage": "SPRACHE WÄHLEN",
    "menu.languageFoot": "Die Sprachwahl gilt für das gesamte Spiel.",
    "menu.languageSelected": ({ language }) => `${language} ausgewählt.`,
    "menu.noSave":
      "Kein Speicherstand gefunden. Weiter startet Raymonds Intro.",
    "menu.saveFound": ({ week, day }) =>
      `Speicherstand gefunden: Woche ${week}, Tag ${day}. Weiter kehrt zum Tresen zurück.`,
    "menu.closeCredits": "Credits schließen",
    "menu.closeTranslation": "Sprache schließen",

    "tab.openPacks": "ÖFFNEN",
    "tab.tree": "BAUM",
    "tab.collection": "SAMMLUNG",
    "tab.items": "GEGENSTÄNDE",
    "tab.shop": "LADEN",
    "tab.crew": "TEAM",
    "tab.debt": "SCHULDEN",
    "tab.leaderboard": "BESTENLISTE",
    "tab.duel": "DUELL",
    "tab.settings": "OPTIONEN",

    "settings.options": "OPTIONEN",
    "settings.tab.game": "SPIEL",
    "settings.tab.sound": "TON",
    "settings.tab.visuals": "GRAFIK",
    "settings.tab.access": "BARRIEREFREIHEIT",
    "settings.tab.language": "SPRACHE",
    "settings.redPennies": "Rote Pennys:",
    "settings.redPenniesNote": ({ mult }) =>
      `(${mult}x Penny-Wert, bleibt nach Neustart erhalten)`,
    "settings.resetBonus": "Neustart-Bonus:",
    "settings.clearDebtFirst": ({ amount }) =>
      ` — zuerst ${amount} Schulden tilgen`,
    "settings.resetRun": "LAUF ZURÜCKSETZEN",
    "settings.playTutorial": "TUTORIAL ANSEHEN",
    "settings.saveData": "SPEICHERDATEN",
    "settings.saveDataHint":
      "Lade eine Sicherung herunter oder ersetze den Fortschritt dieses Geräts durch eine frühere Sicherung.",
    "settings.exportSave": "SPIELSTAND EXPORTIEREN",
    "settings.importSave": "SPIELSTAND IMPORTIEREN",
    "settings.exportSuccess": "Spielstandsicherung heruntergeladen.",
    "settings.exportFailed":
      "Spielstandsicherung konnte nicht heruntergeladen werden.",
    "settings.importConfirm":
      "Diese Sicherung importieren? Sie ersetzt den aktuellen Spielstand auf diesem Gerät.",
    "settings.importInvalid":
      "Diese Datei ist keine gültige Penny-Quest-Sicherung.",
    "settings.redPerks": "ROTE VORTEILE",
    "settings.max": "MAX",
    "settings.volume": "LAUTSTÄRKE",
    "settings.muteSfx": "Alle Soundeffekte stummschalten",
    "settings.muteSfxHint":
      "Schaltet jeden Klick, jedes Knacken und Kassengeklingel stumm.",
    "settings.musicVolume": "MUSIKLAUTSTÄRKE",
    "settings.muteMusic": "Musik stummschalten",
    "settings.muteMusicHint":
      "Schaltet Hintergrund- und Zwischensequenzmusik stumm, getrennt von den Soundeffekten.",
    "settings.soundTest": "SOUNDTEST",
    "settings.soundClick": "KLICK",
    "settings.soundCash": "KASSE",
    "settings.soundWin": "GEWINN",
    "settings.uiScale": "UI-SKALIERUNG",
    "settings.visualFilter": "BILDFILTER",
    "settings.reduceFlash": "Blitze und Bildschirmwackeln reduzieren",
    "settings.reduceMotion": "Bewegung reduzieren",
    "settings.reduceMotionHint": "Ruhiger Hintergrund, kein Holo-Schimmern.",
    "settings.reduceParticles": "Partikel reduzieren",
    "settings.reduceParticlesHint": "Überspringt Münzsalven und Konfetti.",
    "settings.highContrast": "Hoher Kontrast",
    "settings.highContrastHint":
      "Dunklerer Text und dickere Ränder für bessere Lesbarkeit.",
    "settings.largeText": "Größerer Text",
    "settings.largeTextHint": "Vergrößert die Textgröße im ganzen Spiel.",
    "settings.analyticsOptOut": "Anonyme Analysen ablehnen",
    "settings.analyticsOptOutHint":
      "Es werden nie Cookies oder persönliche Daten erfasst; dies schaltet die anonymen Zählpings vollständig ab.",

    "filter.film": "Filmkorn + Dithering",
    "filter.film.desc":
      "Standard-Arcade-Textur mit leichtem Korn und Kupferton.",
    "filter.crt": "CRT-Scanlines",
    "filter.crt.desc": "Klassische Scanlines mit dunkleren Rändern.",
    "filter.pixel": "Pixelraster",
    "filter.pixel.desc": "Sichtbares Pixelraster für ein gröberes Bild.",
    "filter.dither": "Nur Dithering",
    "filter.dither.desc": "Gemustertes Dithering ohne Scanline-Bänder.",
    "filter.loupe": "Juwelierlupe",
    "filter.loupe.desc":
      "Scharfe Details, dezent dunkle Ränder, metallische Glanzlichter, geringe Schärfentiefe.",
    "filter.museum": "Museumsvitrine",
    "filter.museum.desc":
      "Neutrales Licht mit sanftem Schimmer auf reflektierenden Flächen.",
    "filter.auction": "Auktionshaus",
    "filter.auction.desc":
      "Kräftiger Kontrast, warme Kupfertönung, knackige Details.",
    "filter.macro": "Makrofotografie",
    "filter.macro.desc":
      "Winzige Schärfentiefe, Glanzlichter, hoher Realismus.",
    "filter.collector": "Münzsammler",
    "filter.collector.desc":
      "Leichte Papiertextur, warme Töne, sehr hohe Schärfe, minimale Nachbearbeitung.",
    "filter.off": "Aus",
    "filter.off.desc": "Kein Overlay-Filter.",

    "perk.copperBlood.name": "Kupferblut",
    "perk.copperBlood.desc": "+5 % Penny-Wert pro Stufe.",
    "perk.raymondCredit.name": "Raymond-Kredit",
    "perk.raymondCredit.desc": "-3 % Wochenziel pro Stufe.",
    "perk.packMemory.name": "Rollen-Gedächtnis",
    "perk.packMemory.desc":
      "Starte mit besseren Rollen und schalte Rollenstufen früher frei.",
    "perk.crewUnion.name": "Team-Gewerkschaft",
    "perk.crewUnion.desc":
      "+1 Arbeiter-XP pro Rolle und Stufe. Rang 1 schaltet das Team eine Woche früher frei.",
    "perk.marketLies.name": "Marktlügen",
    "perk.marketLies.desc": "Marketing-Aktionen wirken stärker.",
    "perk.albumMemory.name": "Album-Gedächtnis",
    "perk.albumMemory.desc": "Album-Boni zählen stärker.",

    "grade.Mint": "Makellos",
    "grade.Mint.flavor": "Ein perfektes kleines Kupferengelchen.",
    "grade.Mid": "Passabel",
    "grade.Mid.flavor": "Ein respektabler Überlebender der Hosentasche.",
    "grade.Meh": "Naja",
    "grade.Meh.flavor": "Es ist streng genommen Geld.",
    "grade.Mediocre": "Mäßig",
    "grade.Mediocre.flavor": "Hat einiges gesehen.",
    "grade.GOD DAMN IT GOD DAMN IT": "VERDAMMT NOCHMAL VERDAMMT NOCHMAL",
    "grade.GOD DAMN IT GOD DAMN IT.flavor":
      "Emotional vielleicht weniger wert als ein Penny.",
    "grade.cursed.short": "VERFLUCHT",

    "auth.Strayer Coins": "Strayer Coins",
    "auth.RedCoins Inc.": "RedCoins Inc.",
    "auth.BinThereDoneThat Cards & Coins": "BinThereDoneThat Cards & Coins",
    "auth.Raw / Unverified": "Ungeprüft",

    "error.Double Die Obverse": "Doppelschlag Vorderseite",
    "error.Off-Center 25%": "25 % dezentriert",
    "error.Repunched Mint Mark": "Nachgeschlagenes Münzzeichen",
    "error.BIE Error": "BIE-Fehler",
    "error.Zinc Bubbles": "Zinkblasen",
    "error.Mystery Goo": "Mysteriöser Schmier",
    "error.Raymond Mark": "Raymond-Zeichen",
    "error.Smudge Mark": "Smudge-Zeichen",
    "error.None": "Keiner",

    "penny.grade": "Zustand",
    "penny.marks": "Zeichen",
    "penny.auth": "Prüfung",
    "penny.market": "Markt",
    "penny.rarity": "Seltenheit",
    "penny.value": "Wert",
    "tally.markedPennies": "MARKIERTE PENNYS",
    "tally.keys": "SCHLÜSSEL",

    "pack.standard.name": "KUPFERGOLD",
    "pack.standard.desc":
      "50 Bank-Pennys zum Nennwert. Raymond jagt Kupfer wegen der Spanne.",
    "pack.standard.role": "zuverlässige basis",
    "pack.lucky.name": "GLÜCKSSTERNE",
    "pack.lucky.desc":
      "5 von Raymond vorsortierte Pennys. Er ist faul — manchmal übersieht er einen guten.",
    "pack.lucky.role": "günstige schlüsseljahr-varianz",
    "pack.premium.name": "PREMIUM",
    "pack.premium.desc": "Handverlesene Prägungen. Gut, nicht großartig.",
    "pack.premium.role": "teure qualitätsroute",
    "pack.certified.name": "CHIPPEDCOINS ZERTIFIZIERT",
    "pack.certified.desc":
      "Wilde zertifizierte Verteilung: 15 % des Ziels bis zum 3-Fachen. Im Mittel etwa das Ziel — aber rund ein Drittel der Slabs enttäuscht.",
    "pack.certified.role": "quotenskalierter kontrollierter risiko",
    "pack.lawsuit.name": "KLAGE-PACK",
    "pack.lawsuit.desc":
      "Echtes Glücksspiel: 40 % des Ziels verlieren oder bis zum 5-Fachen gewinnen. Leicht positiv, brutal volatil.",
    "pack.lawsuit.role": "echtes spiel mit positivem vorteil",
    "pack.estate.name": "NACHLASSGLAS",
    "pack.estate.desc":
      "Omas Kupfer. Nichts wie der Duft von Kupfer, um das Trauern zu versüßen.",
    "pack.estate.role": "alte-kupfer schlüsseljagd",
    "pack.bankbox.name": "CEO-PACK",
    "pack.bankbox.desc":
      "Ein Riegel direkt vom Bankschalter. Nennwert rein, Kupferwert raus.",
    "pack.bankbox.role": "sicheres automationsvolumen",
    "pack.mold.name": "KORB SCHIMMLIGER ALTER PENNYS",
    "pack.mold.desc":
      "Billige alte Rollen. Hoher Fehlergestank, schlechterer Zustand.",
    "pack.mold.role": "fehlerfokussierte route",
    "pack.auction.name": "AUKTIONSLOS",
    "pack.auction.desc":
      "Große Versprechen im Samtbeutel. Das Jackpot-Profil hängt vom Seed ab.",
    "pack.auction.role": "seed-abhängiger jackpot",
    "pack.red.name": "ROTES PACK",
    "pack.red.desc":
      "Premium-Pool, 5-fache Chance auf rote Pennys. Wird in Rot bezahlt.",
    "pack.red.role": "versorgung mit roter währung",
    "pack.smudge.name": "SMUDGE-PACK",
    "pack.smudge.desc":
      "5 garantierte Smudge-Zeichen und 5 saubere Pennys. Jeder saubere Penny im Pack macht jeden Smudge 5 % wertvoller.",
    "pack.smudge.role": "zeichen-synergie",

    "dailyLead.keyScout.name": "SCHLÜSSELJAHR-HINWEIS",
    "dailyLead.qualityDesk.name": "QUALITÄTS-HINWEIS",
    "dailyLead.cashRoute.name": "CASH-HINWEIS",

    "mastery.0": "Vertraut",
    "mastery.1": "Spezialist",
    "mastery.2": "Experte",
    "mastery.3": "Raymond-zertifiziert",

    "counter.table": "RAYMONDS KLAPPTISCH",
    "counter.stats": ({ opened, avg }) =>
      `Insgesamt geöffnet: ${opened} • Ø Rolle: ${avg}`,
    "counter.packCount": ({ size }) => `${size} Pennys • `,
    "counter.toCrack": "zum Öffnen",
    "counter.mastery": "MEISTERSCHAFT",
    "counter.trained": "TRAINIERT",
    "counter.opened": "GEÖFFNET",
    "counter.freeSample":
      "GRATISPROBE — EINE PRO LAUF, DEINE FÜRS FREISCHALTEN DIESES PACKS",
    "counter.freeSampleShort": "GRATISPROBE",
    "counter.then": "DANN",
    "counter.dailyLead": "HEUTE",
    "counter.huntHeat": ({ streak, max, bonus }) =>
      `JAGDFIEBER ${streak}/${max} · +${bonus}% Schlüsselchance`,
    "counter.redCashCapstone": ({ price }) =>
      `Premium-Pool, 5× Rot-Penny-Chance. Bargeld-Capstone — ${price}.`,
    "counter.packProgress": "PACK-FORTSCHRITT",
    "counter.buyerBoard": "KÄUFERBRETT",
    "counter.buyerReady": ({ ready, total }) => `${ready}/${total} BEREIT`,
    "counter.buyerNext": ({ have, count }) =>
      `NÄCHSTER KÄUFER ${have}/${count}`,
    "counter.locked": ({ reason }) => `GESPERRT — ${reason}`,
    "counter.claimSample": "GRATISPROBE ABHOLEN",
    "counter.buyingLocked": "KAUF GESPERRT — NIE WIEDER ARBEITEN",
    "counter.lockedShort": "GESPERRT",
    "counter.buy": ({ price }) => `KAUFEN — ${price}`,
    "counter.buyingLockedTitle":
      "NIE WIEDER ARBEITEN hat den Pack-Kauf dauerhaft gesperrt. Gratis-Packs lassen sich weiter öffnen.",
    "counter.tooTired": ({ energy }) => `ZU MÜDE — braucht ${energy}`,
    "counter.tooTiredTitle":
      "Keine Energie — TAG BEENDEN zum Auffüllen, oder trink etwas.",
    "counter.crack": ({ owned }) => `ÖFFNEN (${owned})`,

    "counter.copperGod": "KUPFER IST SEIN GOTT !!!",
    "counter.endDay": "TAG BEENDEN",

    "debt.ledger": "RAYMONDS KONTOBUCH",
    "debt.weekDay": ({ week, day, days }) =>
      `Woche ${week} — Tag ${day} / ${days}`,
    "debt.energyLeft": "RESTENERGIE",
    "debt.earned": "DIESE WOCHE VERDIENT",
    "debt.goal": "WOCHENZIEL",
    "debt.cash": "AKTUELLES BARGELD",
    "debt.owed": "OFFENE SCHULDEN",
    "debt.activity": ({ pennies, rolls }) =>
      `${pennies} Pennys · ${rolls} Rollen`,
    "debt.quotaRemaining": ({ amount }) => `${amount} fehlen noch`,
    "debt.quotaMet": "Ziel gedeckt",
    "debt.availableAfterDebt": ({ amount }) =>
      `${amount} nach Schulden verfügbar`,
    "debt.streak": ({ streak, limit }) => `Schuldenserie ${streak}/${limit}`,
    "debt.redBoost": ({ mult }) =>
      `Wert ${mult}x · bleibt nach Neustart erhalten`,
    "debt.payWithCash": ({ amount }) => `${amount} SCHULDEN BAR ZAHLEN`,
    "debt.tradeToClear": "EINTAUSCHEN, UM SCHULDEN ZU TILGEN",
    "debt.backToTable": "ZURÜCK ZUM TISCH",
    "debt.raymondQuote":
      "„Zurücksetzen heißt, du gehst mit den roten raus. Alles andere bleibt auf meinem Tisch.“ — Raymond",

    "col.headKicker": "RAYMONDS",
    "col.headTitle": "SAMMLUNG",
    "col.pennies": "PENNYS",
    "col.albums": "ALBEN",
    "col.packMastery": "PACK-MEISTERSCHAFT",
    "col.pennypedia": "PENNYPEDIA",
    "col.sortingTray": "SORTIERTABLETT",
    "col.sortingAvailable": "TAGESBONUS: 2 MP + 1 MP OHNE EXTRAZÜGE",
    "col.sortingClaimed": "TAGESBONUS ERHALTEN",
    "col.sortingOpen": "Sortiertablett in neuem Tab öffnen",
    "col.achievements": "ERFOLGE",
    "col.contracts": "VERTRÄGE",
    "col.filter.ALL": "ALLE",
    "col.filter.KEY": "SCHLÜSSEL",
    "col.filter.ERROR": "MÜNZFEHLER",
    "col.filter.MINT": "MAKELLOS",
    "col.summary": ({ pennies, sets }) =>
      `${pennies} Pennys • ${sets} einzigartige Jahr-Prägungen`,
    "col.noMatch": "Keine Pennys passen. Geh ein paar Rollen knacken, Kleiner.",

    "items.headKicker": "PERMANENTE",
    "items.headTitle": "GEGENSTÄNDE",
    "items.wallet": "GELDBEUTEL",
    "items.charms": "TALISMANE",
    "items.clean": "SAUBER",
    "items.slot": ({ n }) => `PLATZ ${n}`,
    "items.slotActive": ({ n }) => `PLATZ ${n} · AKTIV`,
    "items.activeSlot": ({ n }) => `AKTIV · PLATZ ${n}`,
    "items.placeHere": "HIER ABLEGEN",
    "items.empty": "LEER",
    "items.clickToEquip": "Klicken, um den gewählten Dollar auszurüsten",
    "items.winFromGumball": "Gewinne einen Dollar am Kaugummiautomaten",
    "items.clickToReplace": "Klicken zum Ersetzen",
    "items.clickToRemove": "Klicken zum Entfernen",
    "items.selectASlot": "PLATZ WÄHLEN",
    "items.inventory": "INVENTAR",
    "items.clickToUnequip": "klicken zum Ablegen",
    "items.clickAWalletSlot": "auf einen Platz klicken",
    "items.clickToPlace": "klicken zum Ablegen",
    "items.raymondValue": "Raymond-Wert: $0.00",
    "items.sixSlots": "SECHS AKTIVE PLÄTZE",
    "items.dollarWallet": "DOLLAR-GELDBEUTEL",
    "items.walletBlurb":
      "Dollars sind für Raymond wertlos, aber ihre Effekte wirken, solange sie hier liegen. Klicken oder ziehen zum Bearbeiten.",
    "items.nextDayValue": "Wert am Folgetag:",
    "items.bonusActive": "1.5x AKTIV",
    "items.smudgeBoost": "Smudge-Kupferbonus:",
    "items.dollarMarks": "Dollar-Zeichen:",
    "items.raymondPaysZero": "Raymond zahlt $0",
    "items.walletLocked":
      "Der Geldbeutel wird bearbeitbar, sobald dein erster Dollar aus Raymonds Kaugummiautomaten fällt.",
    "items.ownedDollars": "BESESSENE DOLLARS",
    "items.walletInventory": "GELDBEUTEL-INVENTAR",
    "items.noDollars":
      "Noch keine Dollars. Jeder Kaugummi-Wurf hat 20 % Grundchance.",
    "dollar.allWork.name": "NUR-ARBEIT-KEIN-SPIEL-DOLLAR",
    "dollar.allWork.quote": "Volle Batterie. Leerer Kalender.",
    "dollar.allWork.desc":
      "Beende einen Tag mit voller Energie, damit Pennys am Folgetag 1,5x wert sind.",
    "dollar.smudgeDollar.name": "DOLLAR DES SMUDGE",
    "dollar.smudgeDollar.quote": "Wird meist für Churu ausgegeben.",
    "dollar.smudgeDollar.desc":
      "+1 % Kupferpreis diese Woche für jeden gefundenen Smudge-Penny.",
    "dollar.plainSimple.name": "SCHLICHT UND EINFACH",
    "dollar.plainSimple.quote": "Ein Zeichen mehr kann nicht schaden.",
    "dollar.plainSimple.desc":
      "Pennys unter Woche - 3 Zeichen haben 15 % Chance auf ein Gratis-Zeichen.",
    "dollar.princess.name": "PRINZESSINNEN-DOLLAR",
    "dollar.princess.quote": "Girl-Math-Geldpower",
    "dollar.princess.desc":
      "Einmal pro Pack: Wähle ein Gratis-Zeichen aus drei zufälligen Optionen für den Penny auf dem Tisch.",
    "charm.energyCharm.name": "ENERGIE-TALISMAN",
    "charm.energyCharm.desc":
      "Überträgt 75 % der Energie über deinem Maximum in den nächsten Tag.",
    "charm.smudgeCharm.name": "SMUDGE-TALISMAN",
    "charm.smudgeCharm.desc":
      "Fügt jedem Penny in jeder Woche pauschal 5 % Smudge-Zeichen-Chance hinzu.",

    "charm.owned": "BESESSEN",
    "charm.notFound": "NICHT GEFUNDEN",
    "charm.energyLive": ({ energy }) =>
      `${energy} Energie würde heute Nacht übertragen`,
    "charm.smudgeLive": "5 % Smudge-Zeichen-Chance ist auf jedem Penny aktiv",
    "charm.smudgeDormant":
      "Smudge kann aus diesem Talisman noch nicht erscheinen",
    "charm.gumballItems": "KAUGUMMI-GEGENSTÄNDE",
    "charm.blurb":
      "Talisman-Effekte wirken passiv, sobald das erste Exemplar besessen wird. Duplikate sind sammelbar, stapeln sich aber nicht.",

    "crew.pennyCrew": "PENNY-TEAM",
    "crew.crewBlurb":
      "Sie kaufen zugewiesene Packs mit 25 % Crew-Rabatt und öffnen sie am Tagesende. Müde Arbeiter erholen sich über Nacht.",
    "crew.workers": "ARBEITER",
    "crew.factories": "FABRIKEN",
    "crew.factoriesLocked": "FABRIKEN GESPERRT",
    "crew.mines": "MINEN",
    "crew.minesLocked": "MINEN GESPERRT",
    "crew.paused": "PAUSIERT",
    "crew.ready": "BEREIT",
    "crew.needsBudget": "BRAUCHT BUDGET",
    "crew.needsEnergy": "BRAUCHT ENERGIE",
    "crew.noSpecialty": "Keine Spezialisierung",
    "crew.metaLine": ({ packs, pennies, earned }) =>
      `${packs} Packs · ${pennies} Pennys · ${earned} verdient`,
    "crew.on": "AN",
    "crew.off": "AUS",
    "crew.name": "NAME",
    "crew.assignment": "ZUWEISUNG",
    "crew.specialization": "SPEZIALISIERUNG",
    "crew.renameTitle": "BENENNE DIESEN PENNY-AFFEN",
    "crew.renameHint": "AFFENNAME",
    "crew.cancel": "ABBRECHEN",
    "crew.saveName": "NAMEN SPEICHERN",
    "crew.renameRequired": "Gib einen Namen ein.",
    "crew.budget": "BUDGET",
    "crew.nextPack": ({ cost }) => `Nächstes Pack: ${cost}`,
    "crew.energy": "ENERGIE",
    "crew.needs": "Braucht",
    "crew.nextBellRecovery": ({ energy }) => `Nächste Schicht: +${energy}`,
    "crew.specialized": "Spezialisiert",
    "crew.readyToSpec": "Bereit zur Spezialisierung",
    "crew.xpToSpec": ({ xp }) => `${xp} XP bis zur Spezialisierung`,
    "crew.pickAt50": "Wahl bei 50 XP",
    "crew.reclaim": "ZURÜCKHOLEN",
    "crew.drink": "GETRÄNK",
    "crew.hire": "ANHEUERN",
    "crew.raymondExplains": "RAYMOND ERKLÄRT",
    "crew.noCrew":
      "Noch kein Team. Bring Raymond genug Rohre und heuere deinen ersten Penny-Affen an.",
    "crew.copperFactories": "KUPFERFABRIKEN",
    "crew.factoryBlurb":
      "Fabriken machen aus Raymonds Betrieb eine Industriepipeline. Sie zahlen jede Nacht Bargeld, bevor das Team Packs öffnet.",
    "crew.factoryLocked": ({ amount }) =>
      `Schaltet nach ${amount} Gesamtverdienst frei.`,
    "crew.copperMines": "KUPFERMINEN",
    "crew.mineBlurb":
      "Minen produzieren jede Nacht Rohre. Rohre heuern Arbeiter an, öffnen Minen und treiben das späte Spiel an.",
    "crew.mineLocked": "Schaltet nach deiner ersten Fabrik frei.",
    "crew.owned": "BESESSEN",
    "crew.open": "OFFEN",
    "crew.upgrade": "UPGRADE",
    "crew.lvl": "Stufe",
    "crew.daily": "TÄGLICH",
    "crew.buyFactory": "FABRIK KAUFEN",
    "crew.openMine": "MINE ÖFFNEN",
    "spec.sorter.name": "Sortierer",
    "spec.sorter.desc": "+Zustandschance",
    "spec.historian.name": "Historiker",
    "spec.historian.desc": "+Alt-/Schlüsselchance",
    "spec.scrapper.name": "Schrotter",
    "spec.scrapper.desc": "+Rohrfunde",
    "spec.hype.name": "Hype-Ratte",
    "spec.hype.desc": "+Verkaufswert des Arbeiters",
    "spec.red.name": "Rotjäger",
    "spec.red.desc": "+Chance auf rote Pennys",

    "shop.deals": "RAYMONDS ANGEBOTE",
    "shop.tab.upgrades": "WERKZEUGE",
    "shop.tab.supplies": "VORRÄTE",
    "shop.tab.gumball": "KAUGUMMI",
    "shop.tab.red": "ROTE ECKE",
    "shop.tab.comfort": "KOMFORT",
    "shop.tab.market": "MARKT",
    "shop.lvl": "Stufe",
    "shop.owned": "BESESSEN",
    "shop.unlock": "FREISCHALTEN",
    "shop.week": ({ n }) => `WOCHE ${n}`,
    "shop.week2": "WOCHE 2",
    "shop.buyFor": ({ price }) => `KAUFEN ${price}`,
    "shop.tuneFor": ({ price }) => `TUNEN ${price}`,
    "shop.pennyPrinters": ({ n }) => `Penny-Drucker ×${n}`,
    "shop.penniesPerDay": ({ n }) => `${n} Pennys/Tag`,
    "shop.buyFirstPrinter": "Kauf deinen ersten Drucker.",
    "shop.raymondPaysEach": ({ cents }) => `Raymond zahlt je ${cents}¢.`,
    "shop.printerTuning": "Drucker-Tuning",
    "shop.tuningDesc": ({ per, next }) =>
      `${per} Pennys pro Drucker pro Nacht. Nächste Stufe: ${next}.`,
    "shop.buyPrinterFirst": "Kauf zuerst einen Drucker.",
    "shop.requires": ({ req }) => `Erfordert ${req}`,
    "shop.thisBranch": "diesen Zweig",
    "shop.rollsOnCounter":
      "Bankrollen liegen jetzt auf dem <b>TRESEN</b> — blättere sie an Raymonds Tisch durch.",
    "shop.cupsToday": "Becher heute:",
    "shop.drinkEnergy": ({ mult }) => `Getränkeenergie ×${mult}`,
    "shop.startWith": "beginne mit",
    "shop.halfDrink": "EIN HALBER ENERGYDRINK",
    "shop.fullDrink": "GANZER ENERGYDRINK",
    "shop.today": "heute",
    "shop.fullDrinkUnlocks": "Ganzer Energydrink ab <b>Tag 3</b>",
    "shop.cupCapHit":
      "Tageslimit für Becher erreicht — schalte Nachfüll-Upgrades frei",
    "shop.glizzy": "GRIZLY GLIZZY",
    "shop.left": ({ have, max }) => `${have}/${max} übrig`,
    "shop.unlockGrill": "Grizly-Glizzes-Grill freischalten",
    "shop.packBuyingLocked": "PACK-KAUF GESPERRT — NIE WIEDER ARBEITEN",
    "shop.dailyRedOwned": "Täglicher Zugang zum Roten Pack im Besitz.",
    "shop.dailyRedAccess": "TÄGLICHER ZUGANG ZUM ROTEN PACK",
    "shop.fullRecharge": "VOLLE AUFLADUNG",
    "shop.energyBackTo": "Energie zurück auf",
    "shop.clearDebt": ({ amount }) => `${amount} SCHULDEN TILGEN`,
    "shop.forgivesHalf": "Raymond erlässt die Hälfte",
    "shop.maxEnergy": "Maximale Energie:",
    "gumball.raymonds": "RAYMONDS",
    "gumball.itemMachine": "GEGENSTANDSAUTOMAT",
    "gumball.shopRoll": "SHOP-WURF",
    "gumball.machine": "KAUGUMMIAUTOMAT",
    "gumball.blurb": ({ n }) =>
      `Gib 5 Meisterschaftspunkte für einen Wurf aus. Dollars füllen den ersten freien Platz; Gratis-Bündel enthalten ${n} freigeschaltete Penny-Packs.`,
    "gumball.charmItem": "TALISMAN",
    "gumball.dollar": "DOLLAR",
    "gumball.nothing": "NICHTS",
    "gumball.roll": "AUTOMAT DREHEN",
    "gumball.lastDrop": "LETZTER GEWINN",
    "gumball.recentDrops": ({ n }) => `LETZTE GEWINNE · ${n} GESAMT`,
    "gumball.noRolls": "Noch keine Würfe.",
    "gumball.title.item": "TALISMAN-GEWINN",
    "gumball.title.bundle": "GRATIS-PACK-BÜNDEL",
    "gumball.title.dollar": "DOLLAR-GEWINN",
    "gumball.title.nothing": "KEIN GEWINN",
    "gumball.hint.dollar": "In den ersten freien Geldbeutel-Platz gelegt.",
    "gumball.hint.bundle": ({ n }) =>
      `${n} freigeschaltete Penny-Packs auf deinen Tresen gelegt.`,
    "gumball.hint.item": "Talisman-Effekte wirken, sobald du ihn besitzt.",
    "gumball.hint.nothing":
      "Ein Teil der Meisterschaftspunkte wurde erstattet. Der nächste Wurf kann nicht leer sein.",
    "gumball.missLabel": ({ n }) =>
      `KEIN GEWINN · ${n} MP ZURÜCK · NÄCHSTER WURF GESCHÜTZT`,
    "tool.magnifier.name": "Bessere Lupe",
    "tool.magnifier.desc": "+Fehlererkennung & Wert. +6 % Fehlerchance/Stufe",
    "tool.gloves.name": "Billige Münzhandschuhe",
    "tool.gloves.desc": "Verbessert den Zustand. +12 % Zustandswurf/Stufe",
    "tool.grader.name": "Zwielichtiger Gutachter-Kontakt",
    "tool.grader.desc": "Bessere Prüfchancen. -15 % Prüfschwelle/Stufe",
    "tool.radar.name": "Raymonds Kupferradar",
    "tool.radar.desc": "+Chance auf alte Pennys. +2 % Schlüsselchance/Stufe",
    "supply.koontzCups.name": "KOONTZ-BECHER",
    "supply.koontzCups.tag": "BECHER",
    "supply.koontzCups.desc":
      "+20 % Getränkegröße und -energie. Getränke kosten 2 % mehr.",
    "supply.chenCup.name": "CHEN-BECHER",
    "supply.chenCup.tag": "BECHER",
    "supply.chenCup.desc":
      "+40 % Getränkegröße und -energie. Halber Koontz-Preis.",
    "supply.cupPrinter.name": "BECHERDRUCKER",
    "supply.cupPrinter.tag": "LIMIT",
    "supply.cupPrinter.desc": "+150 % auf die täglich erlaubten Energydrinks.",
    "supply.refillBottoms.name": "WENIGER BODEN BEIM NACHFÜLLEN",
    "supply.refillBottoms.tag": "LIMIT",
    "supply.refillBottoms.desc": "+2 auf das Becherlimit pro Tag.",
    "supply.grizlyGrill.name": "GRIZLY-GLIZZIES-GRILL",
    "supply.grizlyGrill.tag": "HOTDOG",
    "supply.grizlyGrill.desc":
      "Schaltet Hotdogs frei. Sie kosten 10 % des Ziels, überfüllen die heutige Energie und stellen 50 % der Maximalenergie wieder her.",
    "supply.glizzyUpdates.name": "HOTDOG-UPDATES",
    "supply.glizzyUpdates.tag": "HOTDOG",
    "supply.glizzyUpdates.desc":
      "+5 % wiederhergestellte Maximalenergie und +1 Hotdog pro Tag je Stapel.",
    "supply.gentryGoon.name": "GENTRY-SCHLÄGER",
    "supply.gentryGoon.tag": "SCHLÄGER",
    "supply.gentryGoon.desc":
      "Schikaniert den Entwickler zu +1 von jedem Bechertyp pro Tag. Das passiert im echten Leben, also Vorsicht.",
    "supply.copperGrail.name": "KUPFERGRAL",
    "supply.copperGrail.tag": "GRAL",
    "supply.copperGrail.desc":
      "Alle Becher-Upgrades erhalten 50 % Bonus je Stapel. Kostet 1 Milliarde Pennys pro Stapel.",
    "bedding.1.name": "RAYMONDS KISSEN",
    "bedding.1.desc": ({ energy }) =>
      `Raymond verkauft dir sein Kissen. Maximale Energie wird ${energy}.`,
    "bedding.2.name": "BESSERES BETT",
    "bedding.2.desc": ({ energy }) =>
      `Ein echtes Bett für lange Penny-Nächte. Maximale Energie wird ${energy}.`,

    "quote.0": "Die Münzanstalt hat aufgegeben. Raymond nicht.",
    "quote.1":
      "Kupfer ist die Zukunft, Kleiner. Die Banken verkaufen es noch für einen Cent.",
    "quote.2": "Zink ist Betrug der Regierung. Vertrau auf Kupfer.",
    "quote.3": "Ich sah mal eine 1909-S auf einem Parkplatz. Nie vergessen.",
    "quote.4":
      "Raymonds Bauchgefühl sagt, der Hype steigt. Raymonds Bauch besteht zu 90 % aus Starbux-Obstbechern und Wut.",
    "quote.5":
      "Hamstere das braune Metall. Es werden keine Cents mehr gemacht.",
    "quote.6": "Nennwert in der Bank. Mehr als Nennwert in meinen Pfoten.",
    "quote.7": "Dieser Penny riecht nach 1955. Oder nach Thunfisch.",
    "quote.8": "Mein Cousin kennt einen, der sich mit Kupfer auskennt.",

    "tree.unlocked": "FREIGESCHALTET",
    "tree.available": "VERFÜGBAR",
    "tree.locked": "GESPERRT",
    "tree.cat.draft": "KUPFER-DRAFT",
    "tree.cat.bucket": "KUPFEREIMER",
    "tree.cat.supplies": "VORRATSBAUM",
    "tree.cat.mastery": "PACK-BAUM",
    "tree.cat.red": "ROTE PENNYS",
    "tree.cat.dollars": "DOLLAR-BAUM",
    "tree.cat.market": "MARKT",
    "tree.cat.industry": "INDUSTRIE",
    "tree.cat.clauses": "LAUF-KLAUSELN",
    "tree.permanentBranch": "PERMANENTER ZWEIG",
    "tree.weeklyRoute": "WOCHENROUTE",
    "tree.cashBranch": "BARGELD-ZWEIG",
    "tree.crewBranch": "TEAM-ZWEIG",
    "tree.runRules": "LAUF-REGELN",
    "tree.draftTitle": "KUPFER-DRAFT-BAUM",
    "tree.draftCopy":
      "Wähle jede Woche eine von drei Genehmigungen. Besessene Genehmigungen stapeln sich im aktuellen Lauf.",
    "tree.permitDesk": "RAYMONDS GENEHMIGUNGSSCHALTER",
    "tree.choiceWaiting": "Eine Wahl wartet",
    "tree.filedThisWeek": "Für diese Woche eingereicht",
    "tree.choosePermit": "GENEHMIGUNG WÄHLEN",
    "tree.supplyTitle": "VORRATS-FREISCHALTBAUM",
    "tree.supplyCopy":
      "Folge den Voraussetzungslinien, um Becher, Kapazität, Hotdogs und Raymonds industriellen Appetit auszubauen.",
    "tree.startsAtCounter": "Beginnt an Raymonds Tresen",
    "tree.industryTitle": "INDUSTRIEBAUM",
    "tree.industryCopy":
      "Gib Meisterschaftspunkte für die Affen, die Drucker und die Maschinen aus, die jeden Lauf überdauern.",
    "tree.shopFloor": "RAYMONDS WERKSHALLE",
    "tree.crewMilestone": "TEAM-MEILENSTEIN",
    "tree.crewStats": ({ n, energy }) =>
      `${n} Affe${n === 1 ? "" : "n"} · je ${energy} maximale Energie`,
    "tree.crewLockedCopy": ({ week, mp }) =>
      `Erreiche Woche ${week}, um Affen anzuheuern und die Werkshalle freizulegen. Raymond legt ${mp} Start-MP dazu.`,
    "tree.bankWeekCrew": ({ week }) =>
      `Erreiche Woche ${week}, um das Team freizuschalten.`,
    "tree.dollarCopy":
      "ODER-Knoten sind unwiderrufliche Entscheidungen. Dollar-Effekte zählen die sechs Scheine in deinem Geldbeutel.",
    "tree.sixSlotWallet": "SECHS-PLATZ-GELDBEUTEL",
    "tree.walletStats": ({ owned, active, pct }) =>
      `${owned} besessen · ${active} aktiv · Kaugummi-Dollar-Chance ${pct} %`,
    "tree.branch": "ZWEIG",
    "tree.orShort": "ODER",
    "tree.or": " oder ",
    "tree.orLockedBy": ({ name }) => `ODER-Wahl gesperrt durch ${name}.`,
    "tree.requiresEither": ({ list }) => `Erfordert ${list}.`,
    "tree.max5": "MAX 5",
    "tree.branchAPick": "ZWEIG A · WÄHLE EINEN",
    "tree.branchATitle": "ERWERB ODER ZEICHEN",
    "tree.branchBPick": "ZWEIG B · WÄHLE EINEN",
    "tree.branchBTitle": "DIE SPEZIALISTEN ODER DER RUHESTAND",
    "tree.branchB1": "ZWEIG B.1 · WÄHLE EINEN ABSCHLUSS",
    "tree.automationTitle": "PACK-AUTOMATISIERUNGSBAUM",
    "tree.automationCopy":
      "Gib Meisterschaftspunkte aus geöffneten Packs aus, um mehr Packs schneller zu öffnen.",
    "tree.redTitle": "ROTER-PENNY-BAUM",
    "tree.redCopy":
      "Teuer, und in roten Pennys zu zahlen. Steigert roten Wert und roten Nachschub, bis Raymond aufhört zu behaupten, das sei ein normaler Baum.",
    "tree.marketTitle": "MARKTMANIPULATIONS-BAUM",
    "tree.marketCopy":
      "Pressemitteilungen, Kaffee-Hebel, der Kupfer-Desk und die Hotdog-Ökonomie, die daraus folgt.",
    "tree.system": "SYSTEM",
    "tree.clauseTitle": "RAYMONDS KLAUSELBAUM",
    "tree.clauseCopy":
      "Drei Klauseln werden bei jedem Lauf eingereicht. Grüne Winkel helfen; roter Druck ändert die Regeln zu deinen Ungunsten.",
    "tree.activeCount": ({ n }) => `${n}/3 AKTIV`,
    "tree.pressure": "DRUCK",
    "tree.angle": "WINKEL",
    "tree.notFiled": "In diesem Lauf nicht eingereicht.",
    "tree.unlocksWeek": ({ week }) => `Schaltet in Woche ${week} frei.`,
    "branch.automation.title": "PACK-AUTOMATISIERUNG",
    "branch.automation.copy":
      "Die ursprünglichen Bündel- und Automatisierungsknoten bleiben hier.",
    "branch.red.title": "ROTER-PENNY-ZWEIG",
    "branch.red.copy":
      "Spur A kauft roten Wert. Spur B kauft roten Nachschub. Sie treffen sich beim Roten Dollar.",
    "branch.market.title": "MARKTMANIPULATIONS-ZWEIG",
    "branch.market.copy":
      "Pressemitteilungen, Kaffee-Hebel, den Kupfer-Desk handeln, als schulde er dir Geld, und die Fast-Food-Ökonomie, die folgt.",

    "draft.key_hole.name": "SCHLÜSSELLOCH-LUPE",
    "draft.key_hole.tag": "JAGD",
    "draft.key_hole.desc": "+0,4 % Schlüsseldatum-Chance je Stapel.",
    "draft.mint_whisperer.name": "PRÄGE-FLÜSTERER",
    "draft.mint_whisperer.tag": "ZUSTAND",
    "draft.mint_whisperer.desc": "Bessere Zustände und +4 % Wert je Stapel.",
    "draft.error_desk.name": "FEHLER-SCHALTER",
    "draft.error_desk.tag": "FEHLER",
    "draft.error_desk.desc":
      "+4 % Fehlerchance und +10 % Fehlerwert je Stapel.",
    "draft.red_signal.name": "ROTES SIGNAL",
    "draft.red_signal.tag": "ROT",
    "draft.red_signal.desc": "+0,035 % Rot-Chance je Stapel.",
    "draft.bank_friend.name": "BANKSCHALTER-FREUND",
    "draft.bank_friend.tag": "WIRTSCHAFT",
    "draft.bank_friend.desc": "Penny-Packs kosten 8 % weniger je Stapel.",
    "draft.floor_mattress.name": "BODENMATRATZE",
    "draft.floor_mattress.tag": "ENERGIE",
    "draft.floor_mattress.desc": "+8 maximale Energie je Stapel.",
    "draft.fake_receipts.name": "GEFÄLSCHTE BELEGE",
    "draft.fake_receipts.tag": "SCHULDEN",
    "draft.fake_receipts.desc": "Raymonds Wochenziel sinkt um 6 % je Stapel.",
    "draft.raw_pipeline.name": "ROH-PIPELINE",
    "draft.raw_pipeline.tag": "ROH",
    "draft.raw_pipeline.desc": "Rohe Münzen gewinnen 20 % Wert je Stapel.",
    "draft.wrapper_twice.name": "DOPPELTE HÜLLE",
    "draft.wrapper_twice.tag": "MEISTERSCHAFT",
    "draft.wrapper_twice.desc":
      "Pack-Meisterschafts-Wertboni zählen 50 % stärker.",
    "industry.printerGuy.name": "DER DRUCKER-TYP !",
    "industry.printerGuy.tag": "DRUCKER",
    "industry.printerGuy.desc":
      "+40 % Ausstoß des Kupfer-Penny-Druckers je Stapel.",
    "industry.bananas.name": "BANANEN",
    "industry.bananas.tag": "TEAM",
    "industry.bananas.desc":
      "+50 % maximale Energie für jeden Affen je Stapel.",
    "industry.monkeyLuck.name": "AFFENGLÜCK",
    "industry.monkeyLuck.tag": "MARKEN",
    "industry.monkeyLuck.desc":
      "+5 % Chance auf eine vorteilhafte Marke, +5 % Wert für Team-Pennys und -15 % Packkosten des Affen je Stapel.",
    "industry.industrialist.name": "MINEN UND FABRIKEN",
    "industry.industrialist.tag": "INDUSTRIE",
    "industry.industrialist.desc":
      "+20 % Fabrikeinkommen und Minenrohre je Stapel.",
    "industry.doctorGenius.name": "DOKTOR-GENIE-AFFEN",
    "industry.doctorGenius.tag": "AFFEN",
    "industry.doctorGenius.desc":
      "Affen sind gemeinsam stark. Am Tagesende teilt das Team das Budget, damit kein Affe pleite herumsteht, während ein anderer hortet.",
    "industry.beerBoy.name": "BIERJUNGE",
    "industry.beerBoy.tag": "GETRÄNK",
    "industry.beerBoy.desc":
      "TRINK TRINK TRINK — jeder angeheuerte Affe schenkt dir ein Gratis-Getränk ein.",
    "industry.superEnergyMan.name": "SUPER-ENERGIE-MANN",
    "industry.superEnergyMan.tag": "ENERGIE",
    "industry.superEnergyMan.desc":
      "Jeder Energiepunkt über deinem Maximum gibt deinen Affen +2 % maximale Energie.",
    "dollarTree.makeItRain.name": "LASS ES REGNEN",
    "dollarTree.makeItRain.desc":
      "+5 Prozentpunkte auf die Dollar-Chance des Kaugummiautomaten je Stapel (von der Gegenstandschance abgezogen).",
    "dollarTree.dollarsOverPennies.name": "DOLLARS > PENNYS",
    "dollarTree.dollarsOverPennies.desc":
      "Jeder Dollar in deinem Geldbeutel gibt einem zufälligen Penny in jedem Pack ein Gratis-Zeichen.",
    "dollarTree.raymondSmudge.name": "RAYMOND & SMUDGE",
    "dollarTree.raymondSmudge.desc":
      "Mit Raymond- und Smudge-Zeichen versehene Pennys gewinnen 20 % Wert und ein Gratis-Zeichen je vier getragener Zeichen.",
    "dollarTree.neverWorkAgain.name": "NIE WIEDER ARBEITEN",
    "dollarTree.neverWorkAgain.quote":
      "Ich höre auf zu arbeiten, wenn ich tot bin — oder an einem Schlaganfall durch einen Arbeitswutanfall sterbe",
    "dollarTree.neverWorkAgain.desc":
      "CEO-Packs sind 3x wert und fünf kommen täglich gratis. Pack-Kauf ist für immer gesperrt; Wochenziele sinken pauschal um 5 %.",
    "dollarTree.georgeWashington.name":
      "GEORGE WASHINGTON BESASS MENSCHEN BIS ZU SEINEM TOD",
    "dollarTree.georgeWashington.desc":
      "Jeder Dollar in deinem Geldbeutel fügt jedem Penny in jedem Pack ein Gratis-Zeichen hinzu.",
    "dollarTree.oopsAllSmudge.name": "UPS! NUR SMUDGE-PENNYS",
    "dollarTree.oopsAllSmudge.desc":
      "Jeder Penny würfelt zuerst ein Smudge-Zeichen.",

    "mastery.up.rubberBands.name": "GUMMIBÄNDER",
    "mastery.up.rubberBands.desc":
      "8 % Chance je Stapel, dass ein geöffnetes Pack nicht verbraucht wird. Bei 13 Stapeln sind Packs für immer gratis. Kostet +5 MP alle 5 Stapel.",
    "mastery.up.box.name": "KISTE",
    "mastery.up.box.desc":
      "Nach jeder Wochenübersicht hat jedes Pack pro Stapel eine Chance von 5 %, dupliziert zu werden.",
    "mastery.up.uber.name": "UBER FÜR KUPFER",
    "mastery.up.uber.desc":
      "Ein gratis Kupfergold-Pack kommt täglich vorgeöffnet an.",
    "mastery.up.amazon.name": "AMAZON FÜR KUPFER",
    "mastery.up.amazon.desc":
      "Kaufe und öffne täglich je eines von jedem freigeschalteten Penny-Pack, das du dir leisten kannst.",
    "mastery.up.copperGod.name": "KUPFER IST SEIN GOTT !!!",
    "mastery.up.copperGod.desc":
      "Kaufe und öffne auf einmal jedes gewählte Pack, das du dir leisten kannst — begrenzt durch Energie.",
    "mastery.up.electricBands.name": "ELEKTRISCHE GUMMIBÄNDER",
    "mastery.up.electricBands.desc":
      "Ein Pack zu öffnen kostet 15 % weniger Energie je Stapel, bis auf 1 Energie. Die Kosten verdoppeln sich je Stapel.",
    "mastery.up.studentBands.name": "STUDENTEN-GUMMIBÄNDER",
    "mastery.up.studentBands.desc":
      "+20 % Chance je Stapel auf einen Bonus-MP, wann immer du einen verdienst. Kosten x5 je Stapel.",
    "mastery.up.preOpen.name": "VORGEÖFFNET",
    "mastery.up.preOpen.desc":
      "2 zusätzliche gratis Kupfergold-Packs kommen täglich vorgeöffnet an, je Stapel. Kosten verdoppeln sich je Stapel.",
    "mastery.up.anyPackOpen.name": "LIEFERANT AUF KURZWAHL",
    "mastery.up.anyPackOpen.desc":
      "4 gratis Packs eines zufälligen freigeschalteten Typs kommen täglich vorgeöffnet an, je Stapel. Kosten verdoppeln sich je Stapel.",
    "mastery.up.redValue1.name": "ROTER-PENNY-WERT TEIL 1",
    "mastery.up.redValue1.desc": "Rote Pennys sind $2 mehr wert.",
    "mastery.up.redPackOdds.name": "ROTE-PACK-CHANCEN",
    "mastery.up.redPackOdds.desc":
      "Rote Pennys sind in roten Packs doppelt so häufig.",
    "mastery.up.redValue2.name": "ROTER-PENNY-WERT TEIL 2",
    "mastery.up.redValue2.desc": "Rote Pennys sind zusätzlich $10 wert.",
    "mastery.up.freeRedDrinkPack.name": "GRATIS ROTES PACK ZU GETRÄNKEN",
    "mastery.up.freeRedDrinkPack.desc":
      "An jedem Tag, an dem du einen Energydrink kaufst, bekommst du auch ein gratis Rotes Pack.",
    "mastery.up.redValue3.name": "ROTER-PENNY-WERT TEIL 3",
    "mastery.up.redValue3.desc":
      "Alle permanenten Wertgewinne roter Pennys steigen um 2 % des Gesamtwerts.",
    "mastery.up.breakTheGame.name": "SPIEL-KAPUTTMACH-KNOPF",
    "mastery.up.breakTheGame.desc":
      "Rote Packs kosten stattdessen Gold: aktueller Rote-Pack-Preis x 500.000.",
    "mastery.up.redGoalRisk.name": "ROTE-DOLLAR-SICHERHEITSKLAUSEL",
    "mastery.up.redGoalRisk.desc":
      "Erhöht das Wochenziel um 100 %. Wenn du nie in Schulden gerätst, gewinnen rote Pennys +10 % Wert; Schulden lassen Raymond einen Rückkauf verlangen.",
    "mastery.up.redDollar.name": "ROTER DOLLAR",
    "mastery.up.redDollar.desc":
      "Alles Positive ist 10x wert. Alles Negative bekommt +1000 Cent.",
    "mastery.up.kuntsButton.name": "KUNTS KNOPF",
    "mastery.up.kuntsButton.desc":
      "Pressemitteilungen kosten halb so viel und wirken 20 % stärker.",
    "mastery.up.freeCoffee.name": "GRATIS KAFFEE",
    "mastery.up.freeCoffee.desc":
      "+25 % maximale Energie. Der automatische Gratis-Kaffee löst einmal täglich unter 15 % Energie aus. Gratis-Kaffee ist auf 3 pro Tag begrenzt.",
    "mastery.up.hideSupply.name": "GENIALER ZUG",
    "mastery.up.hideSupply.desc":
      "Verstecke Angebot im Markt-Tab für 50 % deines Bargelds. Solange versteckt, steigt die Marktaktivität um 1 % je 5.000 geöffneter Pennys.",
    "mastery.up.coffeeRaymond6.name": "GRATIS KAFFEE BEI SECHS",
    "mastery.up.coffeeRaymond6.desc":
      "Alle 6 im selben Pack gefundenen Pennys geben einen Gratis-Kaffee, bis zum Tageslimit.",
    "mastery.up.coffeePunchCard.name": "KAFFEE-STEMPELKARTE",
    "mastery.up.coffeePunchCard.desc":
      "+1 auf das tägliche Gratis-Kaffee-Limit pro Stufe. Beginnt bei 3; maximal 8.",
    "mastery.up.smudgeGlizzy.name": "SMUDGE-HOTDOG",
    "mastery.up.smudgeGlizzy.desc":
      "Erhalte täglich einen Gratis-Hotdog, solange du in den letzten 7 Tagen einen Smudge-Penny gefunden hast.",
    "mastery.up.irFriends.name": "ICH HABE FREUNDE IN DER IR-ABTEILUNG",
    "mastery.up.irFriends.desc":
      "Marktaktionen kosten beim ersten Klick pro Tag die Hälfte.",
    "mastery.up.marketSetPrice.name": "DEN PREIS SETZEN",
    "mastery.up.marketSetPrice.desc":
      "Wähle eine Marktrichtung. Triffst du richtig, steigen die heutigen Gewinne um 15 %; liegst du falsch, gibt dir Raymond $100 und einen gratis Kupferdrucker.",
    "mastery.up.suedForGlizzies.name": "VERKLAGT FÜR JEDEN HOTDOG, DEN DU HAST",
    "mastery.up.suedForGlizzies.desc":
      "Statt Hotdogs bekommst du 20 % deiner Kupferdrucker als Rohre. Jeder Energiegewinn gibt zusätzlich einen Penny mit Smudge-Zeichen.",
    "mastery.up.glizzyGentry.name": "HOTDOG-GENTRY",
    "mastery.up.glizzyGentry.desc":
      "REIN DAMIT. Der erste Hotdog, den du täglich isst, erstattet einen Hotdog, und eine gute Wochenbilanz gewährt 2 weitere.",
    "term.bank_markup.name": "BANKAUFSCHLAG",
    "term.bank_markup.desc": "Penny-Packs kosten 60 % mehr.",
    "term.raymonds_share.name": "RAYMONDS ANTEIL",
    "term.raymonds_share.desc": "Wochenziele sind 25 % höher.",
    "term.sealed_premium.name": "VERSIEGELTES PREMIUM",
    "term.sealed_premium.desc":
      "Premium-, zertifizierte und rote Packs sind nicht verfügbar.",
    "term.hype_seizure.name": "HYPE-ANFALL",
    "term.hype_seizure.desc": "Der Kupfer-Hype schwankt doppelt so heftig.",
    "term.error_hunt.name": "FEHLERJAGD",
    "term.error_hunt.desc":
      "Mehr Fehler; Fehler-Pennys verkaufen sich 20 % teurer.",
    "term.red_weather.name": "ROTES WETTER",
    "term.red_weather.desc": "Die Chance auf rote Pennys ist deutlich höher.",
    "term.copper_crazed.name": "KUPFERWAHN",
    "term.copper_crazed.desc": "Kupfer ist +15 %; Zink ist -25 %.",
    "term.raymonds_friend.name": "RAYMONDS FREUND",
    "term.raymonds_friend.desc": "Raymond senkt das Wochenziel um 12 %.",
    "term.raw_deal.name": "ROHER DEAL",
    "term.raw_deal.desc":
      "Rohe Münzen gewinnen 30 %; geprüfte Münzen verlieren 10 %.",

    "tree.categories": "KATEGORIEN",
  },

  ja: {
    "menu.kicker": "レイモンド提供",
    "menu.title": "PENNY QUEST",
    "menu.subtitle": "銅こそ命 // 銀行ロール開封中 // レイモンド監視中",
    "menu.continue": "続ける",
    "menu.start": "はじめる",
    "menu.duel": "レイモンド対戦",
    "menu.restart": "再スタート",
    "menu.credits": "クレジット",
    "menu.translation": "言語",
    "menu.settings": "設定",
    "menu.active": "選択中",
    "menu.selectLanguage": "言語選択",
    "menu.languageFoot": "言語設定はゲーム全体に適用されます。",
    "menu.languageSelected": ({ language }) => `${language} を選択しました。`,
    "menu.noSave": "セーブがありません。続けるとレイモンドの導入が始まります。",
    "menu.saveFound": ({ week, day }) =>
      `セーブあり: 週 ${week}・${day}日目。続けるとカウンターへ戻ります。`,
    "menu.closeCredits": "クレジットを閉じる",
    "menu.closeTranslation": "言語設定を閉じる",

    "tab.openPacks": "開封",
    "tab.tree": "ツリー",
    "tab.collection": "コレクション",
    "tab.items": "アイテム",
    "tab.shop": "ショップ",
    "tab.crew": "クルー",
    "tab.debt": "借金",
    "tab.leaderboard": "ランキング",
    "tab.duel": "決闘",
    "tab.settings": "設定",

    "settings.options": "オプション",
    "settings.tab.game": "ゲーム",
    "settings.tab.sound": "サウンド",
    "settings.tab.visuals": "映像",
    "settings.tab.access": "アクセシビリティ",
    "settings.tab.language": "言語",
    "settings.redPennies": "レッドペニー:",
    "settings.redPenniesNote": ({ mult }) =>
      `(ペニー価値 ${mult}倍、リセット後も保持)`,
    "settings.resetBonus": "リセット報酬:",
    "settings.clearDebtFirst": ({ amount }) => ` — 先に借金 ${amount} を返済`,
    "settings.resetRun": "ランをリセット",
    "settings.playTutorial": "チュートリアル",
    "settings.saveData": "セーブデータ",
    "settings.saveDataHint":
      "バックアップを保存するか、以前に書き出したデータでこの端末の進行を置き換えます。",
    "settings.exportSave": "セーブを書き出す",
    "settings.importSave": "セーブを読み込む",
    "settings.exportSuccess": "セーブのバックアップを保存しました。",
    "settings.exportFailed": "セーブのバックアップを保存できませんでした。",
    "settings.importConfirm":
      "このバックアップを読み込みますか？この端末の現在のセーブは置き換えられます。",
    "settings.importInvalid":
      "このファイルは有効な Penny Quest のバックアップではありません。",
    "settings.redPerks": "レッド特典",
    "settings.max": "最大",
    "settings.volume": "音量",
    "settings.muteSfx": "効果音をすべてミュート",
    "settings.muteSfxHint": "クリック音、開封音、レジ音をすべて消します。",
    "settings.musicVolume": "音楽の音量",
    "settings.muteMusic": "音楽をミュート",
    "settings.muteMusicHint":
      "効果音とは別に、背景音楽とカットシーンの音楽を消します。",
    "settings.soundTest": "サウンドテスト",
    "settings.soundClick": "クリック",
    "settings.soundCash": "レジ",
    "settings.soundWin": "勝利",
    "settings.uiScale": "UIスケール",
    "settings.visualFilter": "映像フィルター",
    "settings.reduceFlash": "点滅と画面の揺れを軽減",
    "settings.reduceMotion": "モーションを軽減",
    "settings.reduceMotionHint": "背景を静かにし、ホロの輝きを消します。",
    "settings.reduceParticles": "パーティクルを軽減",
    "settings.reduceParticlesHint": "コインの飛散や紙吹雪を省略します。",
    "settings.highContrast": "ハイコントラスト",
    "settings.highContrastHint": "読みやすいよう文字を濃く、枠を太くします。",
    "settings.largeText": "文字を大きく",
    "settings.largeTextHint": "ゲーム全体の文字サイズを大きくします。",
    "settings.analyticsOptOut": "匿名の統計収集を無効化",
    "settings.analyticsOptOutHint":
      "クッキーや個人情報は一切収集しません。これは匿名のプレイ回数の送信を完全に停止します。",

    "filter.film": "フィルムグレイン + ディザ",
    "filter.film.desc": "標準のアーケード質感。軽いグレインと銅色の色味。",
    "filter.crt": "CRT走査線",
    "filter.crt.desc": "古典的な走査線と強めの周辺減光。",
    "filter.pixel": "ピクセルグリッド",
    "filter.pixel.desc": "ピクセル格子を重ねた粗い画面。",
    "filter.dither": "ディザのみ",
    "filter.dither.desc": "走査線なしのパターンディザ。",
    "filter.loupe": "宝石鑑定ルーペ",
    "filter.loupe.desc":
      "シャープな細部、控えめな周辺減光、金属的なハイライト、浅い被写界深度。",
    "filter.museum": "博物館展示",
    "filter.museum.desc": "中性的な照明と反射面のやわらかいブルーム。",
    "filter.auction": "オークションハウス",
    "filter.auction.desc": "豊かなコントラスト、暖かい銅色、くっきりした細部。",
    "filter.macro": "マクロ撮影",
    "filter.macro.desc": "極浅の被写界深度、鏡面ハイライト、高いリアリズム。",
    "filter.collector": "コインコレクター",
    "filter.collector.desc":
      "わずかな紙の質感、暖色、非常に高い解像感、最小限の後処理。",
    "filter.off": "オフ",
    "filter.off.desc": "オーバーレイなし。",

    "perk.copperBlood.name": "銅の血",
    "perk.copperBlood.desc": "レベルごとにペニー価値 +5%。",
    "perk.raymondCredit.name": "レイモンドの信用",
    "perk.raymondCredit.desc": "レベルごとに週間ノルマ -3%。",
    "perk.packMemory.name": "パックの記憶",
    "perk.packMemory.desc": "より良いパックで開始し、上位パックを早く解放。",
    "perk.crewUnion.name": "クルー組合",
    "perk.crewUnion.desc":
      "レベルごとにパックあたり作業員XP +1。ランク1でクルーが1週間早く解放。",
    "perk.marketLies.name": "市場の嘘",
    "perk.marketLies.desc": "マーケティング行動の効果が強化される。",
    "perk.albumMemory.name": "アルバムの記憶",
    "perk.albumMemory.desc": "アルバムボーナスの効果が強化される。",

    "grade.Mint": "未使用",
    "grade.Mint.flavor": "完璧な銅の天使。",
    "grade.Mid": "並",
    "grade.Mid.flavor": "ポケットを生き延びた立派な一枚。",
    "grade.Meh": "微妙",
    "grade.Meh.flavor": "一応、金ではある。",
    "grade.Mediocre": "劣悪",
    "grade.Mediocre.flavor": "苦労してきた顔だ。",
    "grade.GOD DAMN IT GOD DAMN IT": "クソッ クソッ",
    "grade.GOD DAMN IT GOD DAMN IT.flavor":
      "感情的には1セント以下かもしれない。",
    "grade.cursed.short": "呪い",

    "auth.Strayer Coins": "Strayer Coins",
    "auth.RedCoins Inc.": "RedCoins Inc.",
    "auth.BinThereDoneThat Cards & Coins": "BinThereDoneThat Cards & Coins",
    "auth.Raw / Unverified": "未鑑定",

    "error.Double Die Obverse": "表面二重打ち",
    "error.Off-Center 25%": "25%オフセンター",
    "error.Repunched Mint Mark": "ミントマーク再打刻",
    "error.BIE Error": "BIEエラー",
    "error.Zinc Bubbles": "亜鉛の気泡",
    "error.Mystery Goo": "謎のベタつき",
    "error.Raymond Mark": "レイモンドの印",
    "error.Smudge Mark": "スマッジの印",
    "error.None": "なし",

    "penny.grade": "状態",
    "penny.marks": "刻印",
    "penny.auth": "鑑定",
    "penny.market": "市場",
    "penny.rarity": "希少度",
    "penny.value": "価値",
    "tally.markedPennies": "刻印ペニー",
    "tally.keys": "キー",

    "pack.standard.name": "カッパーゴールド",
    "pack.standard.desc":
      "額面通りの銀行ペニー50枚。レイモンドは差益狙いで銅を漁る。",
    "pack.standard.role": "安定した基本ルート",
    "pack.lucky.name": "ラッキースター",
    "pack.lucky.desc":
      "レイモンドが選り分けた5枚。彼は怠け者だ——たまに掘り出し物を見落とす。",
    "pack.lucky.role": "安価な重要年号の変動ルート",
    "pack.premium.name": "プレミアム",
    "pack.premium.desc": "厳選された鋳造。良い、が絶品ではない。",
    "pack.premium.role": "高価な品質ルート",
    "pack.certified.name": "CHIPPEDCOINS 鑑定済み",
    "pack.certified.desc":
      "荒れた鑑定分布：ノルマの15%から最大3倍。平均はノルマ程度だが、約3分の1は期待外れ。",
    "pack.certified.role": "ノルマ連動の管理されたリスク",
    "pack.lawsuit.name": "訴訟パック",
    "pack.lawsuit.desc":
      "本物のギャンブル：ノルマの40%を失うか最大5倍。わずかに有利だが変動は極端。",
    "pack.lawsuit.role": "有利だが本物のギャンブル",
    "pack.estate.name": "遺品の瓶",
    "pack.estate.desc":
      "祖母の銅。銅の匂いほど、喜んで弔える気にさせるものはない。",
    "pack.estate.role": "古銅の重要年号探し",
    "pack.bankbox.name": "CEOパック",
    "pack.bankbox.desc":
      "銀行窓口から直行のブロック。額面で入り、銅の価値で出る。",
    "pack.bankbox.role": "安全な自動化ボリューム",
    "pack.mold.name": "カビた古ペニーのカゴ",
    "pack.mold.desc": "安い古ロール。エラー臭は強く、状態は悪い。",
    "pack.mold.role": "エラー特化ルート",
    "pack.auction.name": "オークション出品",
    "pack.auction.desc":
      "ビロード袋に入った大きな約束。当たりの傾向はシードで変わる。",
    "pack.auction.role": "シード依存のジャックポット",
    "pack.red.name": "レッドパック",
    "pack.red.desc": "プレミアム抽選、レッドペニー確率5倍。支払いはレッド。",
    "pack.red.role": "レッド通貨の供給",
    "pack.smudge.name": "スマッジパック",
    "pack.smudge.desc":
      "スマッジの印5枚と、きれいなペニー5枚が確定。パック内のきれいなペニー1枚につき、各スマッジの価値が5%上がる。",
    "pack.smudge.role": "刻印シナジー",

    "dailyLead.keyScout.name": "重要年号の手がかり",
    "dailyLead.qualityDesk.name": "品質の手がかり",
    "dailyLead.cashRoute.name": "現金の手がかり",

    "mastery.0": "見習い",
    "mastery.1": "専門家",
    "mastery.2": "熟練者",
    "mastery.3": "レイモンド認定",

    "counter.table": "レイモンドの折りたたみテーブル",
    "counter.stats": ({ opened, avg }) =>
      `開封合計: ${opened} • 平均ロール: ${avg}`,
    "counter.packCount": ({ size }) => `${size}枚 • `,
    "counter.toCrack": "で開封",
    "counter.mastery": "熟練度",
    "counter.trained": "訓練済み",
    "counter.opened": "開封済み",
    "counter.freeSample": "無料サンプル — 1ラン1回、このパック解放の報酬",
    "counter.freeSampleShort": "無料サンプル",
    "counter.then": "その後",
    "counter.dailyLead": "今日",
    "counter.huntHeat": ({ streak, max, bonus }) =>
      `ハントヒート ${streak}/${max} · キー確率 +${bonus}%`,
    "counter.redCashCapstone": ({ price }) =>
      `プレミアム抽選、レッドペニー確率5倍。現金キャップストーン — ${price}。`,
    "counter.packProgress": "パック進行度",
    "counter.buyerBoard": "買い手ボード",
    "counter.buyerReady": ({ ready, total }) => `${ready}/${total}件 準備完了`,
    "counter.buyerNext": ({ have, count }) => `次の買い手 ${have}/${count}`,
    "counter.locked": ({ reason }) => `ロック — ${reason}`,
    "counter.claimSample": "無料サンプルを受け取る",
    "counter.buyingLocked": "購入ロック — 二度と働かない",
    "counter.lockedShort": "ロック",
    "counter.buy": ({ price }) => `購入 — ${price}`,
    "counter.buyingLockedTitle":
      "「二度と働かない」によりパック購入は恒久的にロックされた。無料パックは引き続き開封できる。",
    "counter.tooTired": ({ energy }) => `疲労困憊 — 必要: ${energy}`,
    "counter.tooTiredTitle":
      "エネルギー切れ——「1日を終える」で回復するか、ドリンクを買おう。",
    "counter.crack": ({ owned }) => `開封 (${owned})`,

    "counter.copperGod": "銅こそ彼の神 !!!",
    "counter.endDay": "1日を終える",

    "debt.ledger": "レイモンドの帳簿",
    "debt.weekDay": ({ week, day, days }) =>
      `第${week}週 — ${day} / ${days}日目 •`,
    "debt.energyLeft": "残りエネルギー",
    "debt.earned": "今週の稼ぎ",
    "debt.goal": "週間ノルマ",
    "debt.cash": "現在の所持金",
    "debt.owed": "未払いの借金",
    "debt.activity": ({ pennies, rolls }) => `${pennies}枚 · ${rolls}ロール`,
    "debt.quotaRemaining": ({ amount }) => `あと ${amount} 必要`,
    "debt.quotaMet": "ノルマ達成",
    "debt.availableAfterDebt": ({ amount }) =>
      `借金返済後に ${amount} 利用可能`,
    "debt.streak": ({ streak, limit }) => `借金連続 ${streak}/${limit}`,
    "debt.redBoost": ({ mult }) => `価値 ${mult}倍 · リセット後も保持`,
    "debt.payWithCash": ({ amount }) => `現金で借金 ${amount} を返済`,
    "debt.tradeToClear": "借金を清算する",
    "debt.backToTable": "テーブルへ戻る",
    "debt.raymondQuote":
      "「リセットとは、赤いのだけ持って帰るということだ。他は全部、俺のテーブルに残る」——レイモンド",

    "col.headKicker": "レイモンドの",
    "col.headTitle": "コレクション",
    "col.pennies": "ペニー",
    "col.albums": "アルバム",
    "col.packMastery": "パック熟練度",
    "col.pennypedia": "ペニー図鑑",
    "col.sortingTray": "仕分けトレイ",
    "col.sortingAvailable": "デイリーボーナス: 2 MP + 追加なしで1 MP",
    "col.sortingClaimed": "デイリーボーナス獲得済み",
    "col.sortingOpen": "仕分けトレイを新しいタブで開く",
    "col.achievements": "実績",
    "col.contracts": "契約",
    "col.filter.ALL": "すべて",
    "col.filter.KEY": "キー",
    "col.filter.ERROR": "エラー硬貨",
    "col.filter.MINT": "未使用",
    "col.summary": ({ pennies, sets }) =>
      `${pennies}枚 • ユニークな年-刻印 ${sets}種`,
    "col.noMatch": "該当するペニーはない。ロールを開けてこい、坊主。",

    "items.headKicker": "永続",
    "items.headTitle": "アイテム",
    "items.wallet": "財布",
    "items.charms": "チャーム",
    "items.clean": "きれい",
    "items.slot": ({ n }) => `スロット ${n}`,
    "items.slotActive": ({ n }) => `スロット ${n} · 有効`,
    "items.activeSlot": ({ n }) => `有効 · スロット ${n}`,
    "items.placeHere": "ここに置く",
    "items.empty": "空き",
    "items.clickToEquip": "クリックで選択中のダラーを装備",
    "items.winFromGumball": "ガムボールマシンでダラーを当てる",
    "items.clickToReplace": "クリックで交換",
    "items.clickToRemove": "クリックで外す",
    "items.selectASlot": "スロットを選択",
    "items.inventory": "インベントリ",
    "items.clickToUnequip": "クリックで装備解除",
    "items.clickAWalletSlot": "財布のスロットをクリック",
    "items.clickToPlace": "クリックで配置",
    "items.raymondValue": "レイモンド評価額: $0.00",
    "items.sixSlots": "有効スロット6つ",
    "items.dollarWallet": "ダラー財布",
    "items.walletBlurb":
      "ダラーはレイモンドには無価値だが、ここに置いている間は効果が有効。クリックまたはドラッグで編集。",
    "items.nextDayValue": "翌日の価値:",
    "items.bonusActive": "1.5倍 有効",
    "items.smudgeBoost": "スマッジ銅ボーナス:",
    "items.dollarMarks": "ダラーの刻印:",
    "items.raymondPaysZero": "レイモンドの支払いは $0",
    "items.walletLocked":
      "レイモンドのガムボールマシンから最初のダラーが出ると、財布を編集できるようになる。",
    "items.ownedDollars": "所持ダラー",
    "items.walletInventory": "財布インベントリ",
    "items.noDollars": "ダラーはまだない。ガムボール1回につき基本20%。",
    "dollar.allWork.name": "働きづめのダラー",
    "dollar.allWork.quote": "満タンの電池。空っぽの予定表。",
    "dollar.allWork.desc":
      "エネルギー満タンで1日を終えると、翌日のペニー価値が1.5倍になる。",
    "dollar.smudgeDollar.name": "スマッジのダラー",
    "dollar.smudgeDollar.quote": "たいていチュールを買うのに使われる。",
    "dollar.smudgeDollar.desc":
      "今週見つけたスマッジペニー1枚につき、今週の銅価格 +1%。",
    "dollar.plainSimple.name": "素朴なダラー",
    "dollar.plainSimple.quote": "刻印がもう一つ増えても困りはしない。",
    "dollar.plainSimple.desc":
      "「週 - 3」未満の刻印のペニーは、15%の確率で無料の刻印を得る。",
    "dollar.princess.name": "プリンセスダラー",
    "dollar.princess.quote": "ガール算の金銭パワー",
    "dollar.princess.desc":
      "パックにつき1回、テーブル上のペニーに無料の刻印をランダムな3択から1つ選べる。",
    "charm.energyCharm.name": "エナジーチャーム",
    "charm.energyCharm.desc": "最大値を超えたエネルギーの75%を翌日へ持ち越す。",
    "charm.smudgeCharm.name": "スマッジチャーム",
    "charm.smudgeCharm.desc":
      "毎週、すべてのペニーに一律5%のスマッジ刻印判定を追加する。",

    "charm.owned": "所持",
    "charm.notFound": "未発見",
    "charm.energyLive": ({ energy }) =>
      `今夜は ${energy} のエネルギーが持ち越される`,
    "charm.smudgeLive": "すべてのペニーに5%のスマッジ刻印判定が有効",
    "charm.smudgeDormant": "このチャームからはまだスマッジは出ない",
    "charm.gumballItems": "ガムボールアイテム",
    "charm.blurb":
      "チャームの効果は1つ目を所持した時点でパッシブに発動する。重複は収集できるが効果は重ならない。",

    "crew.pennyCrew": "ペニークルー",
    "crew.crewBlurb":
      "割り当てられたパックをクルー価格の25%オフで購入し、1日の終わりに開封する。疲れた作業員は一晩で回復する。",
    "crew.workers": "作業員",
    "crew.factories": "工場",
    "crew.factoriesLocked": "工場 ロック中",
    "crew.mines": "鉱山",
    "crew.minesLocked": "鉱山 ロック中",
    "crew.paused": "停止中",
    "crew.ready": "準備完了",
    "crew.needsBudget": "予算不足",
    "crew.needsEnergy": "エネルギー不足",
    "crew.noSpecialty": "専門なし",
    "crew.metaLine": ({ packs, pennies, earned }) =>
      `${packs}パック · ${pennies}枚 · ${earned} 稼いだ`,
    "crew.on": "稼働",
    "crew.off": "停止",
    "crew.name": "名前",
    "crew.assignment": "担当",
    "crew.specialization": "専門化",
    "crew.renameTitle": "ペニーモンキーに名前をつける",
    "crew.renameHint": "モンキーの名前",
    "crew.cancel": "キャンセル",
    "crew.saveName": "名前を保存",
    "crew.renameRequired": "名前を入力してください。",
    "crew.budget": "予算",
    "crew.nextPack": ({ cost }) => `次のパック: ${cost}`,
    "crew.energy": "エネルギー",
    "crew.needs": "必要:",
    "crew.nextBellRecovery": ({ energy }) => `次のベル: +${energy}`,
    "crew.specialized": "専門化済み",
    "crew.readyToSpec": "専門化の準備完了",
    "crew.xpToSpec": ({ xp }) => `専門化まで ${xp} XP`,
    "crew.pickAt50": "50 XPで選択",
    "crew.reclaim": "回収",
    "crew.drink": "ドリンク",
    "crew.hire": "雇用",
    "crew.raymondExplains": "レイモンドの解説",
    "crew.noCrew":
      "クルーはまだいない。レイモンドにパイプを持っていき、最初のペニーモンキーを雇おう。",
    "crew.copperFactories": "銅工場",
    "crew.factoryBlurb":
      "工場はレイモンドの商売を産業パイプラインに変える。クルーがパックを開ける前に、毎晩現金を生む。",
    "crew.factoryLocked": ({ amount }) => `累計 ${amount} を稼ぐと解放。`,
    "crew.copperMines": "銅鉱山",
    "crew.mineBlurb":
      "鉱山は毎晩パイプを産出する。パイプは作業員の雇用、鉱山の開設、終盤の運営を支える。",
    "crew.mineLocked": "最初の工場を建てると解放。",
    "crew.owned": "所有",
    "crew.open": "稼働中",
    "crew.upgrade": "強化",
    "crew.lvl": "Lv",
    "crew.daily": "日次",
    "crew.buyFactory": "工場を買う",
    "crew.openMine": "鉱山を開く",
    "spec.sorter.name": "選別係",
    "spec.sorter.desc": "+状態の確率",
    "spec.historian.name": "歴史家",
    "spec.historian.desc": "+旧硬貨/キーの確率",
    "spec.scrapper.name": "廃品回収係",
    "spec.scrapper.desc": "+パイプ発見",
    "spec.hype.name": "煽り屋",
    "spec.hype.desc": "+作業員の売却額",
    "spec.red.name": "レッドハンター",
    "spec.red.desc": "+レッドペニーの確率",

    "shop.deals": "レイモンドの取引",
    "shop.tab.upgrades": "道具",
    "shop.tab.supplies": "補給品",
    "shop.tab.gumball": "ガムボール",
    "shop.tab.red": "レッドコーナー",
    "shop.tab.comfort": "快適さ",
    "shop.tab.market": "市場",
    "shop.lvl": "Lv",
    "shop.owned": "所持済み",
    "shop.unlock": "解放",
    "shop.week": ({ n }) => `第${n}週`,
    "shop.week2": "第2週",
    "shop.buyFor": ({ price }) => `購入 ${price}`,
    "shop.tuneFor": ({ price }) => `調整 ${price}`,
    "shop.pennyPrinters": ({ n }) => `ペニー印刷機 ×${n}`,
    "shop.penniesPerDay": ({ n }) => `1日 ${n}枚`,
    "shop.buyFirstPrinter": "最初の印刷機を買おう。",
    "shop.raymondPaysEach": ({ cents }) => `レイモンドは1枚 ${cents}¢ で買う。`,
    "shop.printerTuning": "印刷機の調整",
    "shop.tuningDesc": ({ per, next }) =>
      `1晩に印刷機1台あたり ${per}枚。次のレベル: ${next}。`,
    "shop.buyPrinterFirst": "先に印刷機を買おう。",
    "shop.requires": ({ req }) => `必要: ${req}`,
    "shop.thisBranch": "この枝",
    "shop.rollsOnCounter":
      "銀行ロールは<b>カウンター</b>に移動した——レイモンドのテーブルで見よう。",
    "shop.cupsToday": "本日のカップ:",
    "shop.drinkEnergy": ({ mult }) => `ドリンクのエネルギー ×${mult}`,
    "shop.startWith": "まずは",
    "shop.halfDrink": "エナジードリンク半分",
    "shop.fullDrink": "エナジードリンク1本",
    "shop.today": "（本日）",
    "shop.fullDrinkUnlocks": "エナジードリンク1本は<b>3日目</b>に解放",
    "shop.cupCapHit": "本日のカップ上限に達した——おかわり強化を解放しよう",
    "shop.glizzy": "グリズリー・グリジー",
    "shop.left": ({ have, max }) => `残り ${have}/${max}`,
    "shop.unlockGrill": "グリズリー・グリジーズ・グリルを解放",
    "shop.packBuyingLocked": "パック購入ロック — 二度と働かない",
    "shop.dailyRedOwned": "レッドパックの毎日アクセス権を所持。",
    "shop.dailyRedAccess": "レッドパック毎日アクセス",
    "shop.fullRecharge": "完全回復",
    "shop.energyBackTo": "エネルギーが戻る:",
    "shop.clearDebt": ({ amount }) => `借金 ${amount} を清算`,
    "shop.forgivesHalf": "レイモンドは半分を帳消しにする",
    "shop.maxEnergy": "最大エネルギー:",
    "gumball.raymonds": "レイモンドの",
    "gumball.itemMachine": "アイテムマシン",
    "gumball.shopRoll": "ショップ抽選",
    "gumball.machine": "ガムボールマシン",
    "gumball.blurb": ({ n }) =>
      `熟練度ポイント5で1回抽選。ダラーは最初の空きスロットに自動で入る。無料バンドルには解放済みのキャッシュパックが ${n} 個。`,
    "gumball.charmItem": "チャーム",
    "gumball.dollar": "ダラー",
    "gumball.nothing": "ハズレ",
    "gumball.roll": "マシンを回す",
    "gumball.lastDrop": "直近の当たり",
    "gumball.recentDrops": ({ n }) => `最近の当たり · 合計 ${n}`,
    "gumball.noRolls": "まだ抽選していない。",
    "gumball.title.item": "チャーム獲得",
    "gumball.title.bundle": "無料パックバンドル",
    "gumball.title.dollar": "ダラー獲得",
    "gumball.title.nothing": "ハズレ",
    "gumball.hint.dollar": "財布の最初の空きスロットに入った。",
    "gumball.hint.bundle": ({ n }) =>
      `解放済みのキャッシュパック ${n} 個がカウンターに追加された。`,
    "gumball.hint.item": "チャームの効果は入手した時点で有効になる。",
    "gumball.hint.nothing":
      "熟練ポイントの一部が返却された。次の抽選は空にならない。",
    "gumball.missLabel": ({ n }) => `ハズレ · MP ${n} 返却 · 次の抽選は保護`,
    "tool.magnifier.name": "高性能ルーペ",
    "tool.magnifier.desc": "+エラー検出と価値。レベルごとにエラー確率 +6%",
    "tool.gloves.name": "安物のコイン手袋",
    "tool.gloves.desc": "状態が良くなる。レベルごとに状態判定 +12%",
    "tool.grader.name": "怪しい鑑定士のコネ",
    "tool.grader.desc": "鑑定の確率が上がる。レベルごとに鑑定閾値 -15%",
    "tool.radar.name": "レイモンドの銅レーダー",
    "tool.radar.desc": "+旧ペニーの確率。レベルごとにキー確率 +2%",
    "supply.koontzCups.name": "クーンツ・カップ",
    "supply.koontzCups.tag": "カップ",
    "supply.koontzCups.desc":
      "ドリンクの容量とエネルギー +20%。価格は2%上がる。",
    "supply.chenCup.name": "チェン・カップ",
    "supply.chenCup.tag": "カップ",
    "supply.chenCup.desc": "ドリンクの容量とエネルギー +40%。クーンツの半額。",
    "supply.cupPrinter.name": "カップ印刷機",
    "supply.cupPrinter.tag": "上限",
    "supply.cupPrinter.desc": "1日に飲めるエナジードリンクの総数 +150%。",
    "supply.refillBottoms.name": "おかわりの底上げ",
    "supply.refillBottoms.tag": "上限",
    "supply.refillBottoms.desc": "1日のカップ上限 +2。",
    "supply.grizlyGrill.name": "グリズリー・グリジーズ・グリル",
    "supply.grizlyGrill.tag": "ホットドッグ",
    "supply.grizlyGrill.desc":
      "ホットドッグを解放。ノルマの10%の価格で、本日のエネルギーを超過回復し、最大エネルギーの50%を回復する。",
    "supply.glizzyUpdates.name": "ホットドッグ改良",
    "supply.glizzyUpdates.tag": "ホットドッグ",
    "supply.glizzyUpdates.desc":
      "スタックごとに最大エネルギー回復 +5%、1日のホットドッグ +1。",
    "supply.gentryGoon.name": "ジェントリーの用心棒",
    "supply.gentryGoon.tag": "用心棒",
    "supply.gentryGoon.desc":
      "ゲーム開発者を脅して、各カップを1日+1個ずつ出させる。現実でも起きているので注意。",
    "supply.copperGrail.name": "銅の聖杯",
    "supply.copperGrail.tag": "聖杯",
    "supply.copperGrail.desc":
      "すべてのカップ強化がスタックごとに50%ボーナス。1スタックにつき10億ペニー。",
    "bedding.1.name": "レイモンドの枕",
    "bedding.1.desc": ({ energy }) =>
      `レイモンドが枕を売ってくれる。最大エネルギーが ${energy} になる。`,
    "bedding.2.name": "上等なベッド",
    "bedding.2.desc": ({ energy }) =>
      `長いペニーの夜のための本物のベッド。最大エネルギーが ${energy} になる。`,

    "quote.0": "造幣局は降りた。レイモンドは降りない。",
    "quote.1": "銅こそ未来だ、坊主。銀行はまだ1セントで売っている。",
    "quote.2": "亜鉛は政府の詐欺だ。銅を信じろ。",
    "quote.3": "駐車場で1909-Sを見たことがある。忘れられん。",
    "quote.4":
      "レイモンドの勘では相場は上がる。レイモンドの勘の9割はスタバのフルーツカップと怒りでできている。",
    "quote.5": "茶色い金属を溜め込め。もうセント硬貨は作られない。",
    "quote.6": "銀行では額面通り。俺の手の中ではそれ以上。",
    "quote.7": "このペニーは1955年の匂いがする。あるいはツナの匂いだ。",
    "quote.8": "いとこが銅に詳しい男を知っている。",

    "tree.unlocked": "解放済み",
    "tree.available": "取得可能",
    "tree.locked": "ロック中",
    "tree.cat.draft": "銅ドラフト",
    "tree.cat.bucket": "銅のバケツ",
    "tree.cat.supplies": "補給ツリー",
    "tree.cat.mastery": "パックツリー",
    "tree.cat.red": "レッドペニー",
    "tree.cat.dollars": "ダラーツリー",
    "tree.cat.market": "市場",
    "tree.cat.industry": "産業",
    "tree.cat.clauses": "ラン条項",
    "tree.permanentBranch": "永続ブランチ",
    "tree.weeklyRoute": "週間ルート",
    "tree.cashBranch": "現金ブランチ",
    "tree.crewBranch": "クルーブランチ",
    "tree.runRules": "ランのルール",
    "tree.draftTitle": "銅ドラフトツリー",
    "tree.draftCopy":
      "毎週3つの許可証から1つを選ぶ。取得した許可証は現在のランに累積する。",
    "tree.permitDesk": "レイモンドの許可窓口",
    "tree.choiceWaiting": "選択が待っている",
    "tree.filedThisWeek": "今週分は提出済み",
    "tree.choosePermit": "許可証を選ぶ",
    "tree.supplyTitle": "補給解放ツリー",
    "tree.supplyCopy":
      "前提条件の線をたどって、カップ、容量、ホットドッグ、そしてレイモンドの産業欲を拡大しよう。",
    "tree.startsAtCounter": "レイモンドのカウンターから始まる",
    "tree.industryTitle": "産業ツリー",
    "tree.industryCopy":
      "熟練度ポイントを、猿・印刷機・そして1回のランを超えて残る機械に使おう。",
    "tree.shopFloor": "レイモンドの作業場",
    "tree.crewMilestone": "クルー解放条件",
    "tree.crewStats": ({ n, energy }) =>
      `猿 ${n}匹 · 各最大エネルギー ${energy}`,
    "tree.crewLockedCopy": ({ week, mp }) =>
      `第${week}週に到達すると猿を雇え、作業場が現れる。レイモンドは初期MPを ${mp} 付けてくれる。`,
    "tree.bankWeekCrew": ({ week }) =>
      `第${week}週に到達するとクルーが解放される。`,
    "tree.dollarCopy":
      "OR ノードは取り消せない選択だ。ダラーの効果はアイテム財布に置いた6枚を数える。",
    "tree.sixSlotWallet": "6スロット財布",
    "tree.walletStats": ({ owned, active, pct }) =>
      `所持 ${owned} · 有効 ${active} · ガムボールのダラー確率 ${pct}%`,
    "tree.branch": "ブランチ",
    "tree.orShort": "択一",
    "tree.or": " または ",
    "tree.orLockedBy": ({ name }) => `${name} により択一の選択がロックされた。`,
    "tree.requiresEither": ({ list }) => `必要: ${list}。`,
    "tree.max5": "最大5",
    "tree.branchAPick": "ブランチA · 1つ選択",
    "tree.branchATitle": "獲得か刻印か",
    "tree.branchBPick": "ブランチB · 1つ選択",
    "tree.branchBTitle": "専門家か引退か",
    "tree.branchB1": "ブランチB.1 · 最終ノードを1つ選択",
    "tree.automationTitle": "パック自動化ツリー",
    "tree.automationCopy":
      "開封で得た熟練度ポイントを使い、より多くのパックをより速く開けよう。",
    "tree.redTitle": "レッドペニーツリー",
    "tree.redCopy":
      "高価で、支払いはレッドペニー。レイモンドがこれを普通のツリーだと言い張るのをやめるまで、レッドの価値と供給を伸ばす。",
    "tree.marketTitle": "市場操作ツリー",
    "tree.marketCopy":
      "プレスリリース、コーヒーによるレバレッジ、銅の売買デスク、そしてそれに続くホットドッグ経済学。",
    "tree.system": "システム",
    "tree.clauseTitle": "レイモンドの条項ツリー",
    "tree.clauseCopy":
      "各ランに3つの条項が提出される。緑の「切り口」は有利に、赤の「圧力」は不利にルールを変える。",
    "tree.activeCount": ({ n }) => `${n}/3 有効`,
    "tree.pressure": "圧力",
    "tree.angle": "切り口",
    "tree.notFiled": "このランでは提出されていない。",
    "tree.unlocksWeek": ({ week }) => `第${week}週に解放。`,
    "branch.automation.title": "パック自動化",
    "branch.automation.copy": "元のバンドルと自動化ノードはここに置く。",
    "branch.red.title": "レッドペニーブランチ",
    "branch.red.copy":
      "レーンAはレッドの価値を、レーンBはレッドの供給を買う。両者はレッドダラーで交わる。",
    "branch.market.title": "市場操作ブランチ",
    "branch.market.copy":
      "プレスリリース、コーヒーによるレバレッジ、借金取りのように銅デスクを叩くトレード、そしてそれに続くファストフード経済学。",

    "draft.key_hole.name": "キーホール・ルーペ",
    "draft.key_hole.tag": "探索",
    "draft.key_hole.desc": "スタックごとにキーデート確率 +0.4%。",
    "draft.mint_whisperer.name": "ミント・ウィスパラー",
    "draft.mint_whisperer.tag": "状態",
    "draft.mint_whisperer.desc": "スタックごとに状態が向上し、価値 +4%。",
    "draft.error_desk.name": "エラー担当デスク",
    "draft.error_desk.tag": "エラー",
    "draft.error_desk.desc": "スタックごとにエラー確率 +4%、エラー価値 +10%。",
    "draft.red_signal.name": "レッドシグナル",
    "draft.red_signal.tag": "レッド",
    "draft.red_signal.desc": "スタックごとにレッド確率 +0.035%。",
    "draft.bank_friend.name": "銀行窓口の友人",
    "draft.bank_friend.tag": "経済",
    "draft.bank_friend.desc": "スタックごとにキャッシュパックの価格 -8%。",
    "draft.floor_mattress.name": "床のマットレス",
    "draft.floor_mattress.tag": "エネルギー",
    "draft.floor_mattress.desc": "スタックごとに最大エネルギー +8。",
    "draft.fake_receipts.name": "偽の領収書",
    "draft.fake_receipts.tag": "借金",
    "draft.fake_receipts.desc": "スタックごとにレイモンドの週間ノルマ -6%。",
    "draft.raw_pipeline.name": "未鑑定パイプライン",
    "draft.raw_pipeline.tag": "未鑑定",
    "draft.raw_pipeline.desc": "スタックごとに未鑑定コインの価値 +20%。",
    "draft.wrapper_twice.name": "二重ラッパー",
    "draft.wrapper_twice.tag": "熟練度",
    "draft.wrapper_twice.desc": "パック熟練度の価値ボーナスが50%強く効く。",
    "industry.printerGuy.name": "印刷機の男 !",
    "industry.printerGuy.tag": "印刷機",
    "industry.printerGuy.desc": "スタックごとに銅ペニー印刷機の生産量 +40%。",
    "industry.bananas.name": "バナナ",
    "industry.bananas.tag": "クルー",
    "industry.bananas.desc": "スタックごとに全ての猿の最大エネルギー +50%。",
    "industry.monkeyLuck.name": "モンキーラック",
    "industry.monkeyLuck.tag": "刻印",
    "industry.monkeyLuck.desc":
      "スタックごとにクルーのペニーに有利な刻印の確率 +5%、価値 +5%、モンキーのパック費用 -15%。",
    "industry.industrialist.name": "鉱山と工場",
    "industry.industrialist.tag": "産業",
    "industry.industrialist.desc": "スタックごとに工場収入と鉱山パイプ +20%。",
    "industry.doctorGenius.name": "天才博士モンキー",
    "industry.doctorGenius.tag": "類人猿",
    "industry.doctorGenius.desc":
      "猿は共に強し。1日の終わりにクルーは互いに予算を融通し、誰かが溜め込む一方で無一文で遊んでいる猿が出ないようにする。",
    "industry.beerBoy.name": "ビール坊や",
    "industry.beerBoy.tag": "ドリンク",
    "industry.beerBoy.desc":
      "飲め飲め飲め——雇った猿1匹につき無料のドリンクが1杯。",
    "industry.superEnergyMan.name": "スーパーエナジーマン",
    "industry.superEnergyMan.tag": "エネルギー",
    "industry.superEnergyMan.desc":
      "最大値を超えて得たエネルギー1につき、猿の最大エネルギー +2%。",
    "dollarTree.makeItRain.name": "札束を降らせろ",
    "dollarTree.makeItRain.desc":
      "スタックごとにガムボールマシンのダラー確率 +5ポイント（アイテム確率から差し引かれる）。",
    "dollarTree.dollarsOverPennies.name": "ダラー > ペニー",
    "dollarTree.dollarsOverPennies.desc":
      "財布のダラー1枚につき、各パックのランダムなペニー1枚に無料の刻印が付く。",
    "dollarTree.raymondSmudge.name": "レイモンドとスマッジ",
    "dollarTree.raymondSmudge.desc":
      "レイモンドとスマッジの刻印を持つペニーは価値 +20%、刻印4つごとに無料の刻印を1つ得る。",
    "dollarTree.neverWorkAgain.name": "二度と働かない",
    "dollarTree.neverWorkAgain.quote":
      "働くのをやめるのは死んだときだ。あるいは仕事の癇癪で脳卒中を起こして死んだときだ",
    "dollarTree.neverWorkAgain.desc":
      "CEOパックの価値が3倍になり、毎日5個が無料で届く。パック購入は永久にロックされ、週間ノルマは一律5%下がる。",
    "dollarTree.georgeWashington.name":
      "ジョージ・ワシントンは死ぬまで人を所有していた",
    "dollarTree.georgeWashington.desc":
      "財布のダラー1枚につき、全パックの全ペニーに無料の刻印が1つ付く。",
    "dollarTree.oopsAllSmudge.name": "おっと！全部スマッジペニー",
    "dollarTree.oopsAllSmudge.desc":
      "すべてのペニーが最初にスマッジの印を判定する。",

    "mastery.up.rubberBands.name": "輪ゴム",
    "mastery.up.rubberBands.desc":
      "スタックごとに8%の確率でパックを開けても消費しない。13スタックでパックは永久に無料。5スタックごとにコスト +5 MP。",
    "mastery.up.box.name": "ボックス",
    "mastery.up.box.desc":
      "週間サマリー後、所有する各パックがスタックごとに5%の確率で複製される。",
    "mastery.up.uber.name": "銅のウーバー",
    "mastery.up.uber.desc":
      "毎日、カッパーゴールドのパックが1つ、開封済みで無料で届く。",
    "mastery.up.amazon.name": "銅のアマゾン",
    "mastery.up.amazon.desc":
      "毎日、購入可能な解放済みキャッシュパックを1種類につき1つ買い、開封済みにする。",
    "mastery.up.copperGod.name": "銅こそ彼の神 !!!",
    "mastery.up.copperGod.desc":
      "選択中のパックを、買える分だけ一度に購入して開封する。エネルギーが上限。",
    "mastery.up.electricBands.name": "電動輪ゴム",
    "mastery.up.electricBands.desc":
      "スタックごとにパック開封のエネルギー -15%（下限は1）。コストはスタックごとに倍増。",
    "mastery.up.studentBands.name": "学生の輪ゴム",
    "mastery.up.studentBands.desc":
      "MPを得るたび、スタックごとに20%の確率でボーナスMPを追加獲得。コストはスタックごとに5倍。",
    "mastery.up.preOpen.name": "事前開封",
    "mastery.up.preOpen.desc":
      "スタックごとに、毎日カッパーゴールドのパックが2つ追加で開封済み・無料で届く。コストはスタックごとに倍増。",
    "mastery.up.anyPackOpen.name": "短縮ダイヤルの仕入先",
    "mastery.up.anyPackOpen.desc":
      "スタックごとに、毎日ランダムな解放済みタイプのパックが4つ、開封済み・無料で届く。コストはスタックごとに倍増。",
    "mastery.up.redValue1.name": "レッドペニーの価値 その1",
    "mastery.up.redValue1.desc": "レッドペニーの価値が $2 上がる。",
    "mastery.up.redPackOdds.name": "レッドパックの確率",
    "mastery.up.redPackOdds.desc": "レッドパック内のレッドペニー出現率が2倍。",
    "mastery.up.redValue2.name": "レッドペニーの価値 その2",
    "mastery.up.redValue2.desc": "レッドペニーの価値がさらに $10 上がる。",
    "mastery.up.freeRedDrinkPack.name": "ドリンクで無料レッドパック",
    "mastery.up.freeRedDrinkPack.desc":
      "エナジードリンクを買った日は、レッドパックも1つ無料でもらえる。",
    "mastery.up.redValue3.name": "レッドペニーの価値 その3",
    "mastery.up.redValue3.desc":
      "レッドペニーの恒久的な価値上昇すべてが、総価値の2%分だけ増える。",
    "mastery.up.breakTheGame.name": "ゲームを壊すボタン",
    "mastery.up.breakTheGame.desc":
      "レッドパックの支払いがゴールドになる: 現在のレッドパック価格 × 500,000。",
    "mastery.up.redGoalRisk.name": "レッドダラー安全条項",
    "mastery.up.redGoalRisk.desc":
      "週間ノルマ +100%。一度も借金しなければレッドペニーの価値 +10%。借金するとレイモンドが買い直しを要求する。",
    "mastery.up.redDollar.name": "レッドダラー",
    "mastery.up.redDollar.desc":
      "プラスのものはすべて10倍。マイナスのものはすべて +1000セント。",
    "mastery.up.kuntsButton.name": "クントのボタン",
    "mastery.up.kuntsButton.desc":
      "プレスリリースのコストが半額になり、効果が20%上がる。",
    "mastery.up.freeCoffee.name": "無料コーヒー",
    "mastery.up.freeCoffee.desc":
      "最大エネルギー +25%。エネルギーが15%を下回ると、1日1回だけ自動で無料コーヒーが出る。無料コーヒーは1日3杯まで。",
    "mastery.up.hideSupply.name": "天才の一手",
    "mastery.up.hideSupply.desc":
      "所持金の50%を払い、市場タブで供給を隠す。隠している間、開封したペニー5,000枚ごとに市場活動が1%上昇。",
    "mastery.up.coffeeRaymond6.name": "6枚で無料コーヒー",
    "mastery.up.coffeeRaymond6.desc":
      "同じパック内でペニーを6枚見つけるごとに、1日の上限まで無料コーヒーが1杯。",
    "mastery.up.coffeePunchCard.name": "コーヒースタンプカード",
    "mastery.up.coffeePunchCard.desc":
      "レベルごとに無料コーヒーの1日上限 +1。基本3杯、最大8杯。",
    "mastery.up.smudgeGlizzy.name": "スマッジ・グリジー",
    "mastery.up.smudgeGlizzy.desc":
      "直近7日以内にスマッジペニーを見つけていれば、毎日ホットドッグが1つ無料。",
    "mastery.up.irFriends.name": "IRに友人がいる",
    "mastery.up.irFriends.desc": "市場アクションは、その日最初の1回だけ半額。",
    "mastery.up.marketSetPrice.name": "価格を決める",
    "mastery.up.marketSetPrice.desc":
      "市場の方向を予想する。当たれば本日の利益 +15%。外れればレイモンドが $100 と無料の銅印刷機をくれる。",
    "mastery.up.suedForGlizzies.name":
      "持っているホットドッグの数だけ訴えられる",
    "mastery.up.suedForGlizzies.desc":
      "ホットドッグの代わりに、銅印刷機の20%がパイプとして手に入る。エネルギーを得るたびにスマッジ刻印のペニーも1枚もらえる。",
    "mastery.up.glizzyGentry.name": "グリジー・ジェントリー",
    "mastery.up.glizzyGentry.desc":
      "一気に飲み込め。その日最初に食べたホットドッグは1つ払い戻され、良い週間成績でさらに2つもらえる。",
    "term.bank_markup.name": "銀行の上乗せ",
    "term.bank_markup.desc": "キャッシュパックの価格 +60%。",
    "term.raymonds_share.name": "レイモンドの取り分",
    "term.raymonds_share.desc": "週間ノルマ +25%。",
    "term.sealed_premium.name": "封印されたプレミアム",
    "term.sealed_premium.desc":
      "プレミアム・鑑定済み・レッドの各パックが利用不可。",
    "term.hype_seizure.name": "ハイプ発作",
    "term.hype_seizure.desc": "銅のハイプの変動が2倍激しくなる。",
    "term.error_hunt.name": "エラー狩り",
    "term.error_hunt.desc": "エラーが増え、エラーペニーの売値 +20%。",
    "term.red_weather.name": "レッド日和",
    "term.red_weather.desc": "レッドペニーの出現率が大幅に上がる。",
    "term.copper_crazed.name": "銅狂い",
    "term.copper_crazed.desc": "銅 +15%、亜鉛 -25%。",
    "term.raymonds_friend.name": "レイモンドの友人",
    "term.raymonds_friend.desc": "レイモンドが週間ノルマを12%下げてくれる。",
    "term.raw_deal.name": "生の取引",
    "term.raw_deal.desc": "未鑑定コイン +30%、鑑定済みコイン -10%。",

    "tree.categories": "カテゴリ",
  },
};

const PT_STRINGS = {
  ...STRINGS.en,
  "menu.kicker": "RAYMOND APRESENTA",
  "menu.subtitle":
    "COBRE E VIDA // ROLOS DO BANCO ABERTOS // RAYMOND ESTA DE OLHO",
  "menu.continue": "CONTINUAR",
  "menu.start": "INICIAR",
  "menu.duel": "DUELOS DE RAYMOND",
  "menu.restart": "REINICIAR",
  "menu.credits": "CREDITOS",
  "menu.translation": "IDIOMA",
  "menu.settings": "CONFIGURACOES",
  "menu.active": "Ativo",
  "menu.selectLanguage": "SELECIONAR IDIOMA",
  "menu.languageFoot": "A escolha de idioma vale para o jogo inteiro.",
  "menu.languageSelected": ({ language }) => `${language} selecionado.`,
  "menu.noSave":
    "Nenhum save encontrado. Continuar inicia a introducao do Raymond.",
  "menu.saveFound": ({ week, day }) =>
    `Save encontrado: Semana ${week}, Dia ${day}. Continuar volta ao balcao.`,
  "menu.closeCredits": "Fechar creditos",
  "menu.closeTranslation": "Fechar idioma",
  "tab.openPacks": "ABRIR PACOTES",
  "tab.tree": "ARVORE",
  "tab.collection": "COLECAO",
  "tab.items": "ITENS",
  "tab.shop": "LOJA",
  "tab.crew": "EQUIPE",
  "tab.debt": "DIVIDA",
  "tab.leaderboard": "PLACAR",
  "tab.duel": "DUELO",
  "tab.settings": "CONFIGURACOES",
  "settings.options": "OPCOES",
  "settings.tab.game": "JOGO",
  "settings.tab.sound": "SOM",
  "settings.tab.visuals": "VISUAIS",
  "settings.tab.access": "ACESSIBILIDADE",
  "settings.tab.language": "IDIOMA",
  "settings.redPennies": "Pennies vermelhos:",
  "settings.redPenniesNote": ({ mult }) =>
    `(${mult}x valor do penny, mantido apos resets)`,
  "settings.resetBonus": "Bonus de reset:",
  "settings.clearDebtFirst": ({ amount }) =>
    ` — quite ${amount} de divida primeiro`,
  "settings.resetRun": "REINICIAR RUN",
  "settings.playTutorial": "JOGAR TUTORIAL",
  "settings.saveData": "DADOS DO SAVE",
  "settings.saveDataHint":
    "Baixe um backup ou substitua o progresso deste dispositivo por um save exportado antes.",
  "settings.exportSave": "EXPORTAR SAVE",
  "settings.importSave": "IMPORTAR SAVE",
  "settings.exportSuccess": "Backup do save baixado.",
  "settings.exportFailed": "Nao foi possivel baixar o backup do save.",
  "settings.importConfirm":
    "Importar este backup? Ele substituirá o save atual deste dispositivo.",
  "settings.importInvalid":
    "Este arquivo nao e um backup valido do Penny Quest.",
  "settings.redPerks": "VANTAGENS VERMELHAS",
  "settings.volume": "VOLUME",
  "settings.muteSfx": "Silenciar todos os efeitos sonoros",
  "settings.musicVolume": "VOLUME DA MUSICA",
  "settings.muteMusic": "Silenciar musica",
  "settings.muteMusicHint":
    "Silencia a musica de fundo e das cutscenes, separado dos efeitos sonoros.",
  "settings.soundTest": "TESTE DE SOM",
  "settings.soundClick": "CLIQUE",
  "settings.soundCash": "CAIXA",
  "settings.soundWin": "VITORIA",
  "settings.uiScale": "ESCALA DA UI",
  "settings.visualFilter": "FILTRO VISUAL",
  "settings.reduceFlash": "Reduzir flashes e tremor de tela",
  "settings.reduceMotion": "Reduzir movimento",
  "settings.reduceParticles": "Reduzir particulas",
  "settings.highContrast": "Alto contraste",
  "settings.largeText": "Texto maior",
  "settings.analyticsOptOut": "Sair da analise anonima",
  "tree.unlocked": "DESBLOQUEADO",
  "tree.available": "DISPONIVEL",
  "tree.locked": "BLOQUEADO",
  "tree.cat.draft": "DRAFT DE COBRE",
  "tree.cat.bucket": "BALDE DE COBRE",
  "tree.cat.supplies": "ARVORE DE SUPRIMENTOS",
  "tree.cat.mastery": "ARVORE DE PACOTES",
  "tree.cat.red": "PENNIES VERMELHOS",
  "tree.cat.dollars": "ARVORE DO DOLAR",
  "tree.cat.market": "MERCADO",
  "tree.cat.industry": "INDUSTRIA",
  "tree.cat.clauses": "CLAUSULAS DA RUN",
  "tree.permanentBranch": "RAMO PERMANENTE",
  "tree.weeklyRoute": "ROTA SEMANAL",
  "tree.cashBranch": "RAMO DE DINHEIRO",
  "tree.crewBranch": "RAMO DA EQUIPE",
  "tree.runRules": "REGRAS DA RUN",
  "tree.draftTitle": "ARVORE DO DRAFT DE COBRE",
  "tree.draftCopy":
    "Escolha um de tres alvaras a cada semana. Alvaras obtidos acumulam na run atual.",
  "tree.permitDesk": "BALCAO DE ALVARAS DO RAYMOND",
  "tree.choiceWaiting": "Uma escolha esta aguardando",
  "tree.filedThisWeek": "Registrado para esta semana",
  "tree.choosePermit": "ESCOLHER ALVARA",
  "tree.supplyTitle": "ARVORE DE DESBLOQUEIO DE SUPRIMENTOS",
  "tree.supplyCopy":
    "Siga as linhas de requisito para expandir copos, capacidade, glizzies e o apetite industrial do Raymond.",
  "tree.startsAtCounter": "Comeca no balcao do Raymond",
  "tree.industryTitle": "ARVORE DA INDUSTRIA",
  "tree.industryCopy":
    "Gaste pontos de maestria nos macacos, impressoras e maquinas que sobrevivem a qualquer run.",
  "tree.shopFloor": "CHAO DE FABRICA DO RAYMOND",
  "tree.crewMilestone": "MARCO DA EQUIPE",
  "tree.crewStats": ({ n, energy }) =>
    `${n} macaco${n === 1 ? "" : "s"} · ${energy} energia maxima cada`,
  "tree.crewLockedCopy": ({ week, mp }) =>
    `Alcance a semana ${week} para contratar macacos e revelar a fabrica. Raymond inclui ${mp} MP inicial.`,
  "tree.bankWeekCrew": ({ week }) =>
    `Alcance a semana ${week} para desbloquear a equipe.`,
  "tree.dollarCopy":
    "Nos OR sao escolhas irreversiveis. Efeitos de Dolar contam as seis notas colocadas na carteira de Itens.",
  "tree.sixSlotWallet": "CARTEIRA DE SEIS ESPACOS",
  "tree.walletStats": ({ owned, active, pct }) =>
    `${owned} possuidos · ${active} ativos · chance de Dolar no Gumball ${pct}%`,
  "tree.branch": "RAMO",
  "tree.orShort": "OU",
  "tree.or": " ou ",
  "tree.orLockedBy": ({ name }) => `Escolha OU bloqueada por ${name}.`,
  "tree.requiresEither": ({ list }) => `Requer ${list}.`,
  "tree.max5": "MAX 5",
  "tree.branchAPick": "RAMO A · ESCOLHA UM",
  "tree.branchATitle": "AQUISICAO OU MARCAS",
  "tree.branchBPick": "RAMO B · ESCOLHA UM",
  "tree.branchBTitle": "OS ESPECIALISTAS OU APOSENTADORIA",
  "tree.branchB1": "RAMO B.1 · ESCOLHA UM FINAL",
  "tree.automationTitle": "ARVORE DE AUTOMACAO DE PACOTES",
  "tree.automationCopy":
    "Gaste pontos de maestria de pacotes abertos para abrir mais pacotes, mais rapido.",
  "tree.redTitle": "ARVORE DO PENNY VERMELHO",
  "tree.redCopy":
    "Cara, e paga em pennies vermelhos. Aumenta valor e suprimento vermelho ate Raymond parar de fingir que isto e uma arvore normal.",
  "tree.marketTitle": "ARVORE DE MANIPULACAO DO MERCADO",
  "tree.marketCopy":
    "Comunicados, alavanca de cafe, mesa do cobre e a economia de glizzies que vem depois.",
  "tree.system": "SISTEMA",
  "tree.clauseTitle": "ARVORE DE CLAUSULAS DO RAYMOND",
  "tree.clauseCopy":
    "Tres clausulas entram em cada run. Angulos verdes ajudam; pressao vermelha muda as regras contra voce.",
  "tree.activeCount": ({ n }) => `${n}/3 ATIVAS`,
  "tree.pressure": "PRESSAO",
  "tree.angle": "ANGULO",
  "tree.notFiled": "Nao registrada nesta run.",
  "tree.unlocksWeek": ({ week }) => `Desbloqueia na semana ${week}.`,
  "tree.categories": "CATEGORIAS",
  "branch.automation.title": "AUTOMACAO DE PACOTES",
  "branch.automation.copy":
    "Mantem aqui o conjunto original e os nos de automacao.",
  "branch.red.title": "RAMO DO PENNY VERMELHO",
  "branch.red.copy":
    "A trilha A compra valor vermelho. A trilha B compra suprimento vermelho. Elas se encontram no Dolar Vermelho.",
  "branch.market.title": "RAMO DE MANIPULACAO DO MERCADO",
  "branch.market.copy":
    "Comunicados, alavanca de cafe, negociar a mesa do cobre como se ela te devesse dinheiro e a economia de fast-food que vem depois.",
  "filter.off": "Desligado",
  "filter.off.desc": "Sem filtro de sobreposicao.",
};

const ZH_STRINGS = {
  ...STRINGS.en,
  "menu.kicker": "雷蒙德呈现",
  "menu.subtitle": "铜就是生命 // 银行卷已开放 // 雷蒙德在看着",
  "menu.continue": "继续",
  "menu.start": "开始",
  "menu.duel": "雷蒙德对决",
  "menu.restart": "重新开始",
  "menu.credits": "制作名单",
  "menu.translation": "语言",
  "menu.settings": "设置",
  "menu.active": "当前",
  "menu.selectLanguage": "选择语言",
  "menu.languageFoot": "语言选择会应用到整个游戏。",
  "menu.languageSelected": ({ language }) => `已选择${language}。`,
  "menu.noSave": "没有找到存档。继续会开始雷蒙德的开场。",
  "menu.saveFound": ({ week, day }) =>
    `找到存档：第 ${week} 周，第 ${day} 天。继续会回到柜台。`,
  "menu.closeCredits": "关闭制作名单",
  "menu.closeTranslation": "关闭语言",
  "tab.openPacks": "开包",
  "tab.tree": "树",
  "tab.collection": "收藏",
  "tab.items": "物品",
  "tab.shop": "商店",
  "tab.crew": "队伍",
  "tab.debt": "债务",
  "tab.leaderboard": "排行榜",
  "tab.duel": "对决",
  "tab.settings": "设置",
  "settings.options": "选项",
  "settings.tab.game": "游戏",
  "settings.tab.sound": "声音",
  "settings.tab.visuals": "视觉",
  "settings.tab.access": "无障碍",
  "settings.tab.language": "语言",
  "settings.redPennies": "红便士：",
  "settings.redPenniesNote": ({ mult }) => `（便士价值 ${mult}x，重置后保留）`,
  "settings.resetBonus": "重置奖励：",
  "settings.clearDebtFirst": ({ amount }) => ` — 请先还清 ${amount} 债务`,
  "settings.resetRun": "重置本轮",
  "settings.playTutorial": "播放教程",
  "settings.saveData": "存档数据",
  "settings.saveDataHint": "下载备份，或用之前导出的存档替换此设备上的进度。",
  "settings.exportSave": "导出存档",
  "settings.importSave": "导入存档",
  "settings.exportSuccess": "存档备份已下载。",
  "settings.exportFailed": "无法下载存档备份。",
  "settings.importConfirm": "导入此备份？它会替换此设备上的当前存档。",
  "settings.importInvalid": "此文件不是有效的 Penny Quest 存档备份。",
  "settings.redPerks": "红色特权",
  "settings.volume": "音量",
  "settings.muteSfx": "静音所有音效",
  "settings.musicVolume": "音乐音量",
  "settings.muteMusic": "静音音乐",
  "settings.muteMusicHint": "静音背景音乐和过场动画音乐，与音效分开控制。",
  "settings.soundTest": "声音测试",
  "settings.soundClick": "点击",
  "settings.soundCash": "收款",
  "settings.soundWin": "胜利",
  "settings.uiScale": "界面缩放",
  "settings.visualFilter": "视觉滤镜",
  "settings.reduceFlash": "减少闪光和屏幕震动",
  "settings.reduceMotion": "减少动态效果",
  "settings.reduceParticles": "减少粒子",
  "settings.highContrast": "高对比度",
  "settings.largeText": "更大文字",
  "settings.analyticsOptOut": "退出匿名分析",
  "tree.unlocked": "已解锁",
  "tree.available": "可用",
  "tree.locked": "已锁定",
  "tree.cat.draft": "铜许可",
  "tree.cat.bucket": "铜桶",
  "tree.cat.supplies": "补给树",
  "tree.cat.mastery": "开包树",
  "tree.cat.red": "红便士",
  "tree.cat.dollars": "美元树",
  "tree.cat.market": "市场",
  "tree.cat.industry": "工业",
  "tree.cat.clauses": "本轮条款",
  "tree.permanentBranch": "永久分支",
  "tree.weeklyRoute": "每周路线",
  "tree.cashBranch": "现金分支",
  "tree.crewBranch": "队伍分支",
  "tree.runRules": "本轮规则",
  "tree.draftTitle": "铜许可树",
  "tree.draftCopy": "每周从三个许可中选择一个。已拥有的许可会叠加到当前轮次。",
  "tree.permitDesk": "雷蒙德的许可柜台",
  "tree.choiceWaiting": "有一个选择在等待",
  "tree.filedThisWeek": "本周已提交",
  "tree.choosePermit": "选择许可",
  "tree.supplyTitle": "补给解锁树",
  "tree.supplyCopy": "沿着前置条件线路扩展杯子、容量、热狗和雷蒙德的工业胃口。",
  "tree.startsAtCounter": "从雷蒙德的柜台开始",
  "tree.industryTitle": "工业树",
  "tree.industryCopy": "把精通点花在工人、打印机和能跨越单轮的机器上。",
  "tree.shopFloor": "雷蒙德的车间",
  "tree.crewMilestone": "队伍里程碑",
  "tree.crewStats": ({ n, energy }) => `${n} 名工人 · 每人 ${energy} 最大能量`,
  "tree.crewLockedCopy": ({ week, mp }) =>
    `到达第 ${week} 周即可雇佣工人并显示车间。雷蒙德附送 ${mp} 初始 MP。`,
  "tree.bankWeekCrew": ({ week }) => `到达第 ${week} 周即可解锁队伍。`,
  "tree.dollarCopy":
    "OR 节点是不可逆选择。美元效果会计算物品钱包中的六张纸币。",
  "tree.sixSlotWallet": "六格钱包",
  "tree.walletStats": ({ owned, active, pct }) =>
    `拥有 ${owned} · 生效 ${active} · 扭蛋美元概率 ${pct}%`,
  "tree.branch": "分支",
  "tree.orShort": "或",
  "tree.or": " 或 ",
  "tree.orLockedBy": ({ name }) => `OR 选择已被 ${name} 锁定。`,
  "tree.requiresEither": ({ list }) => `需要 ${list} 之一。`,
  "tree.max5": "最多 5",
  "tree.branchAPick": "分支 A · 选一个",
  "tree.branchATitle": "获取或标记",
  "tree.branchBPick": "分支 B · 选一个",
  "tree.branchBTitle": "专家或退休",
  "tree.branchB1": "分支 B.1 · 选一个终点",
  "tree.automationTitle": "开包自动化树",
  "tree.automationCopy": "花费开包获得的精通点，以更快打开更多包。",
  "tree.redTitle": "红便士树",
  "tree.redCopy":
    "很贵，并且用红便士支付。提升红色价值和红色供给，直到雷蒙德不再假装这是普通的树。",
  "tree.marketTitle": "市场操纵树",
  "tree.marketCopy": "新闻稿、咖啡杠杆、铜交易台，以及随之而来的热狗经济。",
  "tree.system": "系统",
  "tree.clauseTitle": "雷蒙德的条款树",
  "tree.clauseCopy":
    "每轮会提交三条条款。绿色角度帮你，红色压力会把规则改得对你不利。",
  "tree.activeCount": ({ n }) => `${n}/3 生效`,
  "tree.pressure": "压力",
  "tree.angle": "角度",
  "tree.notFiled": "本轮未提交。",
  "tree.unlocksWeek": ({ week }) => `第 ${week} 周解锁。`,
  "tree.categories": "分类",
  "branch.automation.title": "开包自动化",
  "branch.automation.copy": "原始组合和自动化节点保留在这里。",
  "branch.red.title": "红便士分支",
  "branch.red.copy":
    "路线 A 购买红色价值。路线 B 购买红色供给。它们在红美元处汇合。",
  "branch.market.title": "市场操纵分支",
  "branch.market.copy":
    "新闻稿、咖啡杠杆、像讨债一样交易铜柜台，以及随之而来的快餐经济。",
  "filter.off": "关闭",
  "filter.off.desc": "不使用叠层滤镜。",
};

const KO_STRINGS = {
  ...STRINGS.en,
  "menu.kicker": "레이먼드 제공",
  "menu.subtitle": "구리가 생명이다 // 은행 롤 개봉 중 // 레이먼드가 지켜본다",
  "menu.continue": "계속",
  "menu.start": "시작",
  "menu.duel": "레이먼드 결투",
  "menu.restart": "다시 시작",
  "menu.credits": "크레딧",
  "menu.translation": "언어",
  "menu.settings": "설정",
  "menu.active": "선택됨",
  "menu.selectLanguage": "언어 선택",
  "menu.languageFoot": "언어 선택은 게임 전체에 적용됩니다.",
  "menu.languageSelected": ({ language }) => `${language} 선택됨.`,
  "menu.noSave":
    "저장된 게임이 없습니다. 계속하면 레이먼드의 도입부가 시작됩니다.",
  "menu.saveFound": ({ week, day }) =>
    `저장 발견: ${week}주차, ${day}일. 계속하면 카운터로 돌아갑니다.`,
  "menu.closeCredits": "크레딧 닫기",
  "menu.closeTranslation": "언어 닫기",
  "tab.openPacks": "팩 열기",
  "tab.tree": "트리",
  "tab.collection": "컬렉션",
  "tab.items": "아이템",
  "tab.shop": "상점",
  "tab.crew": "크루",
  "tab.debt": "빚",
  "tab.leaderboard": "순위표",
  "tab.duel": "결투",
  "tab.settings": "설정",
  "settings.options": "옵션",
  "settings.tab.game": "게임",
  "settings.tab.sound": "사운드",
  "settings.tab.visuals": "화면",
  "settings.tab.access": "접근성",
  "settings.tab.language": "언어",
  "settings.redPennies": "레드 페니:",
  "settings.redPenniesNote": ({ mult }) =>
    `(페니 가치 ${mult}배, 리셋 후 유지)`,
  "settings.resetBonus": "리셋 보너스:",
  "settings.clearDebtFirst": ({ amount }) => ` — 먼저 빚 ${amount}을 갚으세요`,
  "settings.resetRun": "런 리셋",
  "settings.playTutorial": "튜토리얼 보기",
  "settings.saveData": "저장 데이터",
  "settings.saveDataHint":
    "백업을 다운로드하거나 이전에 내보낸 저장 데이터로 이 기기의 진행 상황을 교체합니다.",
  "settings.exportSave": "저장 내보내기",
  "settings.importSave": "저장 가져오기",
  "settings.exportSuccess": "저장 백업을 다운로드했습니다.",
  "settings.exportFailed": "저장 백업을 다운로드하지 못했습니다.",
  "settings.importConfirm":
    "이 백업을 가져오시겠습니까? 이 기기의 현재 저장 데이터가 교체됩니다.",
  "settings.importInvalid": "이 파일은 올바른 Penny Quest 백업이 아닙니다.",
  "settings.redPerks": "레드 특전",
  "settings.volume": "볼륨",
  "settings.muteSfx": "모든 효과음 끄기",
  "settings.musicVolume": "음악 볼륨",
  "settings.muteMusic": "음악 끄기",
  "settings.muteMusicHint": "효과음과는 별도로 배경 음악과 컷씬 음악을 끕니다.",
  "settings.soundTest": "사운드 테스트",
  "settings.soundClick": "클릭",
  "settings.soundCash": "현금",
  "settings.soundWin": "승리",
  "settings.uiScale": "UI 크기",
  "settings.visualFilter": "화면 필터",
  "settings.reduceFlash": "깜빡임 및 화면 흔들림 줄이기",
  "settings.reduceMotion": "움직임 줄이기",
  "settings.reduceParticles": "파티클 줄이기",
  "settings.highContrast": "고대비",
  "settings.largeText": "큰 글자",
  "settings.analyticsOptOut": "익명 분석 끄기",
  "tree.unlocked": "해제됨",
  "tree.available": "사용 가능",
  "tree.locked": "잠김",
  "tree.cat.draft": "구리 허가",
  "tree.cat.bucket": "구리 양동이",
  "tree.cat.supplies": "보급 트리",
  "tree.cat.mastery": "팩 트리",
  "tree.cat.red": "레드 페니",
  "tree.cat.dollars": "달러 트리",
  "tree.cat.market": "시장",
  "tree.cat.industry": "산업",
  "tree.cat.clauses": "런 조항",
  "tree.permanentBranch": "영구 분기",
  "tree.weeklyRoute": "주간 경로",
  "tree.cashBranch": "현금 분기",
  "tree.crewBranch": "크루 분기",
  "tree.runRules": "런 규칙",
  "tree.draftTitle": "구리 허가 트리",
  "tree.draftCopy":
    "매주 세 허가 중 하나를 선택합니다. 보유한 허가는 현재 런에 누적됩니다.",
  "tree.permitDesk": "레이먼드의 허가 데스크",
  "tree.choiceWaiting": "선택 대기 중",
  "tree.filedThisWeek": "이번 주 제출됨",
  "tree.choosePermit": "허가 선택",
  "tree.supplyTitle": "보급 해금 트리",
  "tree.supplyCopy":
    "선행 조건 선을 따라 컵, 용량, 글리지고 레이먼드의 산업적 식욕을 확장하세요.",
  "tree.startsAtCounter": "레이먼드의 카운터에서 시작",
  "tree.industryTitle": "산업 트리",
  "tree.industryCopy":
    "숙련도 포인트를 크루, 프린터, 그리고 단일 런을 넘어 남는 기계에 사용하세요.",
  "tree.shopFloor": "레이먼드의 작업장",
  "tree.crewMilestone": "크루 이정표",
  "tree.crewStats": ({ n, energy }) => `크루 ${n}명 · 각 최대 에너지 ${energy}`,
  "tree.crewLockedCopy": ({ week, mp }) =>
    `${week}주차에 도달하면 크루를 고용하고 작업장을 공개합니다. 레이먼드는 시작 MP ${mp}를 포함합니다.`,
  "tree.bankWeekCrew": ({ week }) =>
    `${week}주차에 도달하면 크루가 해금됩니다.`,
  "tree.dollarCopy":
    "OR 노드는 되돌릴 수 없는 선택입니다. 달러 효과는 아이템 지갑에 놓인 여섯 장을 계산합니다.",
  "tree.sixSlotWallet": "6칸 지갑",
  "tree.walletStats": ({ owned, active, pct }) =>
    `보유 ${owned} · 활성 ${active} · 검볼 달러 확률 ${pct}%`,
  "tree.branch": "분기",
  "tree.orShort": "또는",
  "tree.or": " 또는 ",
  "tree.orLockedBy": ({ name }) => `${name} 때문에 OR 선택이 잠겼습니다.`,
  "tree.requiresEither": ({ list }) => `${list} 중 하나 필요.`,
  "tree.max5": "최대 5",
  "tree.branchAPick": "분기 A · 하나 선택",
  "tree.branchATitle": "획득 또는 표식",
  "tree.branchBPick": "분기 B · 하나 선택",
  "tree.branchBTitle": "전문가 또는 은퇴",
  "tree.branchB1": "분기 B.1 · 최종 노드 하나 선택",
  "tree.automationTitle": "팩 자동화 트리",
  "tree.automationCopy":
    "열어 본 팩에서 얻은 숙련도 포인트로 더 많은 팩을 더 빠르게 여세요.",
  "tree.redTitle": "레드 페니 트리",
  "tree.redCopy":
    "비싸고 레드 페니로 지불합니다. 레이먼드가 이것을 평범한 트리라고 우기는 것을 멈출 때까지 레드 가치와 공급을 키웁니다.",
  "tree.marketTitle": "시장 조작 트리",
  "tree.marketCopy":
    "보도자료, 커피 레버리지, 구리 데스크, 그리고 그 뒤를 따르는 글리지 경제.",
  "tree.system": "시스템",
  "tree.clauseTitle": "레이먼드의 조항 트리",
  "tree.clauseCopy":
    "각 런에는 세 조항이 제출됩니다. 초록 각도는 돕고, 빨간 압박은 규칙을 불리하게 바꿉니다.",
  "tree.activeCount": ({ n }) => `${n}/3 활성`,
  "tree.pressure": "압박",
  "tree.angle": "각도",
  "tree.notFiled": "이 런에는 제출되지 않았습니다.",
  "tree.unlocksWeek": ({ week }) => `${week}주차에 해금.`,
  "tree.categories": "카테고리",
  "branch.automation.title": "팩 자동화",
  "branch.automation.copy": "원래 묶음과 자동화 노드는 여기에 둡니다.",
  "branch.red.title": "레드 페니 분기",
  "branch.red.copy":
    "레인 A는 레드 가치를 사고, 레인 B는 레드 공급을 삽니다. 둘은 레드 달러에서 만납니다.",
  "branch.market.title": "시장 조작 분기",
  "branch.market.copy":
    "보도자료, 커피 레버리지, 빚진 것처럼 구리 데스크를 거래하기, 그리고 뒤따르는 패스트푸드 경제.",
  "filter.off": "끄기",
  "filter.off.desc": "오버레이 필터 없음.",
};

// Buyer titles are persisted in English for compatibility with existing
// saves, but every place that renders one uses contractTitle() and these
// display translations.
Object.assign(STRINGS.en, {
  "dailyLead.overdriveBoost": "OVERDRIVE · ALL LEADS ×2",
  "contract.sweepReward": "Sweep every buyer today for +1 MP.",
  "dailyLead.buyerMatch": ({ title, have, count }) =>
    `BUYER MATCH · ${title} ${have}/${count}`,
  "contract.oldCopperBuyer": "Old Copper Buyer",
  "contract.errorDealer": "Error Dealer",
  "contract.mintSnob": "Mint Snob",
  "contract.zincScheme": "Raymond's Zinc Scheme",
  "contract.museumClerk": "Museum Clerk",
  "contract.slabCollector": "Slab Collector",
  "contract.redWhisperer": "Red Penny Whisperer",
});
Object.assign(STRINGS.es, {
  "dailyLead.overdriveBoost": "SOBREMARCHA · TODOS LOS LIDERAZGOS ×2",
  "contract.sweepReward": "Completa todos los compradores hoy para +1 MP.",
  "dailyLead.buyerMatch": ({ title, have, count }) =>
    `RUTA DE COMPRADOR · ${title} ${have}/${count}`,
  "contract.oldCopperBuyer": "Comprador de cobre antiguo",
  "contract.errorDealer": "Comerciante de errores",
  "contract.mintSnob": "Esnob de la Casa de Moneda",
  "contract.zincScheme": "El plan de zinc de Raymond",
  "contract.museumClerk": "Empleado del museo",
  "contract.slabCollector": "Coleccionista de slabs",
  "contract.redWhisperer": "Susurrador de monedas rojas",
});
Object.assign(STRINGS.fr, {
  "dailyLead.overdriveBoost": "SURRÉGIME · TOUS LES LEADS ×2",
  "contract.sweepReward": "Terminez tous les acheteurs aujourd’hui pour +1 MP.",
  "dailyLead.buyerMatch": ({ title, have, count }) =>
    `ACHETEUR COMPATIBLE · ${title} ${have}/${count}`,
  "contract.oldCopperBuyer": "Acheteur de cuivre ancien",
  "contract.errorDealer": "Marchand d'erreurs",
  "contract.mintSnob": "Snob de la Monnaie",
  "contract.zincScheme": "Le plan zinc de Raymond",
  "contract.museumClerk": "Employé du musée",
  "contract.slabCollector": "Collectionneur de slabs",
  "contract.redWhisperer": "Chuchoteur de pièces rouges",
  "menu.aria": "Menu principal",
  "menu.actionsAria": "Actions du menu principal",
  "menu.marquee.attack": "ATTAQUE ATTAQUE ATTAQUE",
  "menu.marquee.sue": "TRAITEZ-MOI DE DROGUEUX",
  "menu.marquee.copper": "LE CUIVRE C'EST LA VIE",
  "menu.marquee.watching": "RAYMOND VOUS REGARDE",
  "menu.marquee.ir":
    "Les entreprises cotées qui ont besoin de relations investisseurs externes ne valent pas l'investissement",
  "menu.marquee.parody": "LA PARODIE EST LA LOI",
  "menu.restartConfirm":
    "Recommencer depuis le début ? La partie en cours sera remplacée. Les paramètres sont conservés.",
  "menu.creditsTitle": "L'AVENTURE DE CENTS DE RAYMOND",
  "menu.creditsLede": "Ce jeu est basé sur une histoire réelle.",
  "menu.creditsQuote":
    "Ne jouez pas à ce jeu ou ma famille entière sera poursuivie. Chaque cent que ce jeu rapporte doit aller au roi du cuivre, Raymond.",
  "menu.creditsStatement1":
    "Je vous prie de ne pas y jouer. Si vous le faites, je perdrai mon logement et Celui Dont Le Nom N'Est Pas Évoqué tuera mon chat Smudge. Chaque cent que je gagne ira à lui. En jouant, vous rapprochez ma mort seconde après seconde, comme je vieillis.",
  "menu.creditsStatement2":
    "Pour la forme : je n'ai pas fait cela. Je ne l'ai même pas demandé. Un matin je me suis réveillé et Claude avait fait tout ce travail et me l'avait envoyé par courriel. Bonne raison de ne jamais coder au gré des humeurs. Ce jeu est dédié à Smudge.",
  "menu.creditsByline":
    "Conception, logique du jeu, économie des cents et intégration de l'Engine Koz par",
  "menu.creditsRedacted": "CENSURÉ",
  "menu.creditsRedactedAria": "Nom caché sur avis juridique",
  "menu.creditsCoda":
    "Raymond supervise toutes les opérations au cuivre. Toute diffamation sur le zinc est diégétique.",
  "open.noRoll": "AUCUN ROULEAU OUVERT",
  "open.goCounter": "ALLER AU BANCAIRE",
  "open.crackAria": "Animation d'ouverture de rouleau de cents",
  "open.cracking": "OUVERTURE…",
  "open.copperGold": "OR DE CUIVRE !!!",
  "open.sadThunk": "*boum triste*",
  "open.marketDemand": "DEMANDE MARCHÉ",
  "open.thisPenny": "CE CENT",
  "open.jackpot": "JACKPOT",
  "open.princessMark": "MARQUE DE PRINCESS",
  "open.next": "SUIVANT",
  "open.collectAll": "TOUT RÉCOLTER",
  "open.endDay": "FIN DE JOURNÉE",
  "open.key": "CLÉ !",
  "open.red": "ROUGE !",
  "open.oneCent": "UN CENTIME",
  "open.philly": "P (Philadelphie)",
  "open.copper": "Cuivre",
  "open.zinc": "Zinc",
  "open.special": "SPÉCIAL",
  "open.streak": ({ count }) => `${count}x SÉRIE`,
  "open.princessAdded": ({ mark }) => `Princess Dollar a ajouté ${mark}.`,
  "open.princessTitle": "PRINCESS DOLLAR",
  "open.chooseMarks": ({ count }) =>
    `CHOISISSEZ 1 MARQUE GRATUITE SUR ${count}`,
  "open.princessHelp": ({ count }) =>
    `Princess a tiré ${count} marques au hasard parmi les six disponibles. Un choix par paquet.`,
  "open.baseMultiplier": ({ mult }) => `x${mult} base`,
  "open.pennyProgress": ({ pack, current, total }) =>
    `${pack} — CENT ${current} / ${total}`,
  "open.baseRare": ({ base, rarity }) => `BASE ${base}¢ × ${rarity} RARETÉ`,
  "open.mintLine": ({ mint, metal }) => `Monnaie : ${mint} • ${metal}`,
  "open.rollTotal": ({ amount }) => `TOTAL DU ROULEAU : ${amount}`,
  "open.demandLine": ({ demand, hype, red }) =>
    `${demand}x • ENVOL ${hype}x • ROUGE ${red}x`,
  "open.tier.red": "CENT ROUGE",
  "open.tier.legendary": "TRÉSOR IMPOSSIBLE",
  "open.tier.jackpot": "JACKPOT DE CUIVRE",
  "open.tier.rare": "COINS RARES",
  "open.tier.good": "CONSERVE",
  "open.tier.trash": "VALEUR FACE",
  "open.tier.ordinary": "DÉBITE",
  "open.reaction.red": chooseLocalizedLine([
    "Mets-le quelque part où je ne peux pas l'atteindre.",
    "Rouge. Ça a l'air illégal. Beau.",
    "Ce cent a plus de sécurité au travail que toi.",
  ]),
  "open.reaction.legendary": chooseLocalizedLine([
    "Ne respire pas dessus. Mieux, cesse de respirer.",
    "C'est pour ça que je t'ai engagé. Enfin, exploité.",
    "Le marché du cuivre va bientôt m'entendre hurler.",
  ]),
  "open.reaction.jackpot": chooseLocalizedLine([
    "Voilà un cent avec de l'ambition.",
    "Personne ne bouge. J'appelle trois collectionneurs et je mens à tous.",
    "Du cuivre en or, gamin. Essaie d'avoir l'air employable.",
  ]),
  "open.reaction.rare": chooseLocalizedLine([
    (mark) =>
      mark
        ? `${mark}. Assez rare pour être rentable.`
        : "Les collectionneurs adorent les objets qui demandent d'être plissés des yeux.",
    "Celui-là va sous la bonne lampe.",
    "Moche, inhabituel, précieux. Mes trois traits préférés.",
  ]),
  "open.reaction.good": chooseLocalizedLine([
    "Reste sur ce rythme. Le rouleau se réchauffe.",
    "Pas un argent de retraite. Peut-être l'argent de déjeuner.",
    "Un cercle de cuivre respectable.",
  ]),
  "open.reaction.ordinary": chooseLocalizedLine([
    "Ça peut être dépensé. C'est le plus gentil que je puisse dire.",
    "Un autre soldat pour la pile de cuivre.",
    "Un cent qui prétend avoir un futur.",
  ]),
  "open.reaction.trash": chooseLocalizedLine([
    "La banque nous a volé un cent.",
    "Mets-le avec les cents de soutien émotionnel.",
    "Techniquement de l'argent. Spiritualité peluches.",
  ]),
  "summary.title": "RÉPARTITION DU ROULEAU",
  "summary.totalValue": "Valeur totale",
  "summary.pennyCount": ({ count }) => `${count} cents`,
  "summary.type.bad": "Rouleau mauvais",
  "summary.type.normal": "Rouleau normal",
  "summary.type.good": "Rouleau bon",
  "summary.type.rare": "Rouleau rare",
  "summary.quip.bad": "Raymond soupire. Le cuivre est froid aujourd'hui.",
  "summary.quip.normal": "C'est techniquement de l'argent.",
  "summary.quip.good": "Belle prise, gamin. Raymond hoche la tête.",
  "summary.quip.rare": "RAYMOND CRIE. C'EST DE L'OR DE CUIVRE !",
  "summary.buyerReady": "ACHETEUR PRÊT",
  "summary.buyerBoard": "TABLEAU DES ACHETEURS",
  "summary.newRecord": "NOUVEAU RECORD",
  "summary.marked": "Cents marqués",
  "summary.keyDates": "Dates clés",
  "summary.best": "Meilleur cent",
  "summary.continue": "CONTINUER",
  "summary.crackAnother": "CRÉER UN AUTRE",
  "summary.refill": "recharger",
  "summary.needs": "BESOIN",
});
Object.assign(STRINGS.de, {
  "dailyLead.overdriveBoost": "OVERDRIVE · ALLE LEADS ×2",
  "contract.sweepReward": "Erledige heute alle Käufer für +1 MP.",
  "dailyLead.buyerMatch": ({ title, have, count }) =>
    `KÄUFER-PASSUNG · ${title} ${have}/${count}`,
  "contract.oldCopperBuyer": "Käufer für altes Kupfer",
  "contract.errorDealer": "Fehlerhändler",
  "contract.mintSnob": "Münzstätten-Snob",
  "contract.zincScheme": "Raymonds Zink-Plan",
  "contract.museumClerk": "Museumsangestellter",
  "contract.slabCollector": "Slab-Sammler",
  "contract.redWhisperer": "Rotpenny-Flüsterer",
  "menu.aria": "Hauptmenü",
  "menu.actionsAria": "Aktionen im Hauptmenü",
  "menu.marquee.attack": "ANGRIFF ANGRIFF ANGRIFF",
  "menu.marquee.sue": "VERKLAGE MICH, DROGGER",
  "menu.marquee.copper": "KAUPFER IST LEBEN",
  "menu.marquee.watching": "RAYMOND BEOBACHTET",
  "menu.marquee.ir":
    "Öffentliche Unternehmen mit externer IR sind keine lohnende Investition",
  "menu.marquee.parody": "PARODIE-GESETZ GILT",
  "menu.restartConfirm":
    "Von vorne beginnen? Der aktuelle Lauf wird überschrieben. Einstellungen bleiben.",
  "menu.creditsTitle": "RAYMONDS PENNY-QUERDE",
  "menu.creditsLede": "Dieses Spiel basiert auf einer wahren Geschichte.",
  "menu.creditsQuote":
    "Bitte spielt dieses Spiel nicht, oder meine ganze Familie wird verklagt. Jeder Cent, der hier verdient wird, geht an den König des Kupfers, Raymond.",
  "menu.creditsStatement1":
    "Bitte spielt das Spiel nicht. Wenn ihr es tut, verliere ich mein Zuhause und der namenlose Verdammte wird meine Katze Smudge töten. Jeder rote Cent, den ich mache, geht an ihn. Mit jedem Klick bringt ihr meinen Tod schneller heran.",
  "menu.creditsStatement2":
    "Zur Offenheit: Ich habe das nicht gemacht. Ich habe es nicht einmal programmiert. Eines Tages wachte ich auf und Claude hatte alles fertig und es mir per E-Mail geschickt. Ein Grund, nie nach Gefühl zu coden. Dieses Spiel ist Smudge gewidmet.",
  "menu.creditsByline":
    "Spiel-Design, Logik, Penny-Ökonomie und Koz Engine Integration von",
  "menu.creditsRedacted": "ENTHALTEN",
  "menu.creditsRedactedAria": "Name auf rechtlichen Rat hin geschwärzt",
  "menu.creditsCoda":
    "Raymond leitet alle Kupfer-Operationen. Jede Zink-Verleumdung ist Spielwelt.",
  "open.noRoll": "KEIN ROLLE GEÖFFNET",
  "open.goCounter": "ZUM KASSENBETRIEB",
  "open.crackAria": "Animierte Münzenrolle wird geöffnet",
  "open.cracking": "ÖFFNUNG...",
  "open.copperGold": "KUPFERGOLD!!!",
  "open.sadThunk": "*trauriges Klacken*",
  "open.marketDemand": "MARKTNACHFRAGE",
  "open.thisPenny": "DIESE MÜNZE",
  "open.jackpot": "JACKPOT",
  "open.princessMark": "PRINCESS-MARKE",
  "open.next": "WEITER",
  "open.collectAll": "ALLE SAMMELN",
  "open.endDay": "TAG BEENDEN",
  "open.key": "SCHLÜSSEL!",
  "open.red": "ROT!",
  "open.oneCent": "EIN CENT",
  "open.philly": "P (Philly)",
  "open.copper": "Kupfer",
  "open.zinc": "Zink",
  "open.special": "SPECIAL",
  "open.streak": ({ count }) => `${count}x SEQUENZ`,
  "open.princessAdded": ({ mark }) =>
    `Princess Dollar hat ${mark} hinzugefügt.`,
  "open.princessTitle": "PRINCESS DOLLAR",
  "open.chooseMarks": ({ count }) => `${count} KOSTENLOSE MARKEN WÄHLEN`,
  "open.princessHelp": ({ count }) =>
    `Princess hat ${count} zufällige Marken aus den sechs Verfügbaren gezogen. Einmal pro Pack.`,
  "open.baseMultiplier": ({ mult }) => `${mult}x Basis`,
  "open.pennyProgress": ({ pack, current, total }) =>
    `${pack} — MÜNZE ${current} / ${total}`,
  "open.baseRare": ({ base, rarity }) => `BASIS ${base}¢ × ${rarity} SELTEN`,
  "open.mintLine": ({ mint, metal }) => `Prägung: ${mint} • ${metal}`,
  "open.rollTotal": ({ amount }) => `ROLL-GESAMT: ${amount}`,
  "open.demandLine": ({ demand, hype, red }) =>
    `${demand}x • HYPE ${hype}x • ROT ${red}x`,
  "open.tier.red": "ROTE MÜNZE",
  "open.tier.legendary": "UNMÖGLICHER FUND",
  "open.tier.jackpot": "KUPFER-JACKPOT",
  "open.tier.rare": "SELTEFUND",
  "open.tier.good": "AUFBEWAHREN",
  "open.tier.trash": "NENNWERT",
  "open.tier.ordinary": "GEBRAUCHT",
  "open.reaction.red": chooseLocalizedLine([
    "Leg sie weg, wo ich nicht drankomme.",
    "Rot. Sieht wie illegal aus. Schön.",
    "Diese Münze hat mehr Jobsicherheit als du.",
  ]),
  "open.reaction.legendary": chooseLocalizedLine([
    "Atme nicht drauf. Besser, hör ganz auf zu atmen.",
    "Genau deswegen habe ich dich eingestellt. Ich meine, ausgenutzt.",
    "Der Kupfermarkt hört bald, wie ich schreie.",
  ]),
  "open.reaction.jackpot": chooseLocalizedLine([
    "Das ist wirklich eine Münze mit Ehrgeiz.",
    "Niemand rührt sich. Ich rufe drei Sammler an und belüge sie alle.",
    "Kupfergold, Kleiner. Versuch, anstellbar zu wirken.",
  ]),
  "open.reaction.rare": chooseLocalizedLine([
    (mark) =>
      mark
        ? `${mark}. Selten genug, um profitabel zu sein.`
        : "Sammler lieben alles, wofür sie schielen müssen.",
    "Die kommt unter das gute Licht.",
    "Hässlich, selten, wertvoll. Meine drei Lieblingsmerkmale.",
  ]),
  "open.reaction.good": chooseLocalizedLine([
    "Halte den Rhythmus. Der Roller wärmt sich auf.",
    "Kein Rentengeld. Vielleicht Brotgeld.",
    "Ein respektabler kleiner Kupferkreis.",
  ]),
  "open.reaction.ordinary": chooseLocalizedLine([
    "Es gibt sich für Bargeld aus. Das Beste, was ich sagen kann.",
    "Noch ein Soldat für den Kupferhaufen.",
    "Eine Münze, die vorgibt, eine Zukunft zu haben.",
  ]),
  "open.reaction.trash": chooseLocalizedLine([
    "Die Bank hat uns eine Münze gestohlen.",
    "Leg sie zu den Münzen für emotionale Unterstützung.",
    "Technisch Geld. Spirituell Flusen.",
  ]),
  "summary.title": "ROLLENAUFLÖSUNG",
  "summary.totalValue": "Gesamtwert",
  "summary.pennyCount": ({ count }) => `${count} Münzen`,
  "summary.type.bad": "Schlechte Rolle",
  "summary.type.normal": "Normale Rolle",
  "summary.type.good": "Gute Rolle",
  "summary.type.rare": "Seltene Rolle",
  "summary.quip.bad": "Raymond seufzt. Der Kupferpreis ist heute kalt.",
  "summary.quip.normal": "Es ist technisch gesehen Geld.",
  "summary.quip.good": "Schöne Beute, Kleiner. Raymond nickt zustimmend.",
  "summary.quip.rare": "RAYMOND SCHREIT. DAS IST KUPFERGOLD!",
  "summary.buyerReady": "KAUFMANN BEREIT",
  "summary.buyerBoard": "KAUFMANN-BOARD",
  "summary.newRecord": "NEUER TISCH-REKORD",
  "summary.marked": "Markierte Münzen",
  "summary.keyDates": "Wichtige Daten",
  "summary.best": "Beste Münze",
  "summary.continue": "WEITER",
  "summary.crackAnother": "WEITERE ÖFFNEN",
  "summary.refill": "auffüllen",
  "summary.needs": "BENÖTIGT",
});
Object.assign(STRINGS.ja, {
  "dailyLead.overdriveBoost": "オーバードライブ · 全リード ×2",
  "contract.sweepReward": "今日の買い手を全員達成すると +1 MP。",
  "dailyLead.buyerMatch": ({ title, have, count }) =>
    `買い手一致 · ${title} ${have}/${count}`,
  "contract.oldCopperBuyer": "古い銅の買い手",
  "contract.errorDealer": "エラー商人",
  "contract.mintSnob": "造幣局の目利き",
  "contract.zincScheme": "レイモンドの亜鉛計画",
  "contract.museumClerk": "博物館の係員",
  "contract.slabCollector": "スラブ収集家",
  "contract.redWhisperer": "赤ペニーのささやき屋",
  "menu.aria": "メインメニュー",
  "menu.actionsAria": "メインメニュー操作",
  "menu.marquee.attack": "アタック アタック アタック",
  "menu.marquee.sue": "俺を訴えてみろ クソ野郎",
  "menu.marquee.copper": "銅は命だ",
  "menu.marquee.watching": "レイモンドは見ている",
  "menu.marquee.ir": "外部IRが必要な上場企業は投資に値しない",
  "menu.marquee.parody": "悪の法が支配する",
  "menu.restartConfirm":
    "最初からやり直しますか？現在の進行は上書きされます。設定は保持されます。",
  "menu.creditsTitle": "レイモンドのペニー・クエスト",
  "menu.creditsLede": "このゲームは実話にもとづいています。",
  "menu.creditsQuote":
    "このゲームをプレイしないでくれ、そうしないと家族全員訴えられる。ゲームの稼ぐいくらかはすべて銅の王、レイモンドに入る。",
  "menu.creditsStatement1":
    "どうかこのゲームをやめてくれ。やるなら、私は家を失い、名指しできない相手がわたしの猫スキュッジを殺す。私が稼ぐ赤いセントはすべてあいつに行く。プレイするたびに、私の死を秒ごとに近づける。",
  "menu.creditsStatement2":
    "念のため言う。私がこれを作ったわけではない。作らせてもいない。ある日目覚めると Claude が全部作ってメールしていた。勢いで書かない理由がここにある。 このゲームはスキュッジに捧げる。",
  "menu.creditsByline":
    "デザイン、ゲームロジック、ペニー経済、Koz Engine 統合 by",
  "menu.creditsRedacted": "削除済み",
  "menu.creditsRedactedAria": "法務上の理由で名前は伏せられている",
  "menu.creditsCoda":
    "銅の全作業はレイモンドが監督する。亜鉛に対する中傷はゲーム内設定である。",
  "open.noRoll": "開封済みロールなし",
  "open.goCounter": "カウンターへ移動",
  "open.crackAria": "ペニーのロール開封アニメーション",
  "open.cracking": "開封中…",
  "open.copperGold": "銅のゴールド！！！",
  "open.sadThunk": "（しんん）",
  "open.marketDemand": "市場需要",
  "open.thisPenny": "このペニー",
  "open.jackpot": "ジャックポット",
  "open.princessMark": "姫のマーク",
  "open.next": "次へ",
  "open.collectAll": "まとめて回収",
  "open.endDay": "日付終了",
  "open.key": "キー！",
  "open.red": "レッド！",
  "open.oneCent": "一セント",
  "open.philly": "P（フィラデルフィア）",
  "open.copper": "銅",
  "open.zinc": "亜鉛",
  "open.special": "特別",
  "open.streak": ({ count }) => `連続 ${count}`,
  "open.princessAdded": ({ mark }) =>
    `Princess Dollar が ${mark} を追加しました。`,
  "open.princessTitle": "PRINCESS DOLLAR",
  "open.chooseMarks": ({ count }) =>
    `${count} 個の無料マークから1つを選んでください`,
  "open.princessHelp": ({ count }) =>
    `Princess がランダムに6種類から${count}つのマークを引きます。パックごとに1回だけ選択可能。`,
  "open.baseMultiplier": ({ mult }) => `${mult}倍ベース`,
  "open.pennyProgress": ({ pack, current, total }) =>
    `${pack} — ペニー ${current} / ${total}`,
  "open.baseRare": ({ base, rarity }) => `基本 ${base}¢ × ${rarity} レア`,
  "open.mintLine": ({ mint, metal }) => `造幣局: ${mint} • ${metal}`,
  "open.rollTotal": ({ amount }) => `ロール合計: ${amount}`,
  "open.demandLine": ({ demand, hype, red }) =>
    `${demand}x • HYPE ${hype}x • RED ${red}x`,
  "open.tier.red": "赤ペニー",
  "open.tier.legendary": "超激アングル",
  "open.tier.jackpot": "銅ジャックポット",
  "open.tier.rare": "レア発見",
  "open.tier.good": "良品",
  "open.tier.trash": "額面通り",
  "open.tier.ordinary": "流通貨幣",
  "open.reaction.red": chooseLocalizedLine([
    "触れないほうがいい。呼吸をやめておけ。",
    "赤だ。違法っぽい。綺麗だ。",
    "この1セントはお前より職場が安全だ。",
  ]),
  "open.reaction.legendary": chooseLocalizedLine([
    "息をしないで。というか完全に止めろ。",
    "採用理由はそこ。いや、使い潰したかったからだ。",
    "銅市場が今、叫ぶ準備をしてる。",
  ]),
  "open.reaction.jackpot": chooseLocalizedLine([
    "野心のあるペニーだ。",
    "誰も動くな。俺がコレクター3人に電話し、みんなに嘘をつく。",
    "コッパーゴールド、試しに就職っぽく見えてみろ。",
  ]),
  "open.reaction.rare": chooseLocalizedLine([
    (mark) =>
      mark
        ? `${mark}。珍しさが利益を生む。`
        : "コレクターは目を細めて見るものが大好きだ。",
    "それは良い照明の下に置く。",
    "不細工で、珍しくて、価値がある。",
  ]),
  "open.reaction.good": chooseLocalizedLine([
    "ペースを保て。ロールが温まってる。",
    "退職金には向かない。昼食代くらい。",
    "それなりの銅の輪だ。",
  ]),
  "open.reaction.ordinary": chooseLocalizedLine([
    "使える。これが一番言える。",
    "銅の山に加わる兵士が増える。",
    "未来があるように見せる1セント。",
  ]),
  "open.reaction.trash": chooseLocalizedLine([
    "銀行が1セントを盗んだ。",
    "感情サポートペニーと一緒に置く。",
    "厳密にはお金。気持ちはゴミ。",
  ]),
  "summary.title": "ロール内訳",
  "summary.totalValue": "合計値",
  "summary.pennyCount": ({ count }) => `${count} 枚`,
  "summary.type.bad": "失敗ロール",
  "summary.type.normal": "標準ロール",
  "summary.type.good": "良好ロール",
  "summary.type.rare": "レアロール",
  "summary.quip.bad": "レイモンドはため息をつく。今日は銅の気が冷たい。",
  "summary.quip.normal": "これは技術的にお金だ。",
  "summary.quip.good": "いい戦利品だ、坊や。レイモンドはうなずく。",
  "summary.quip.rare": "レイモンドは叫ぶ！それはコッパーゴールドだ！",
  "summary.buyerReady": "買い手準備完了",
  "summary.buyerBoard": "買い手ボード",
  "summary.newRecord": "新記録",
  "summary.marked": "マーク付きペニー",
  "summary.keyDates": "重要日付",
  "summary.best": "最良のペニー",
  "summary.continue": "続行",
  "summary.crackAnother": "もう1つ開ける",
  "summary.refill": "補充",
  "summary.needs": "必要条件",
});
Object.assign(PT_STRINGS, {
  "dailyLead.overdriveBoost": "SOBREMARCHA · TODAS AS ROTAS ×2",
  "contract.sweepReward": "Conclua todos os compradores hoje para +1 MP.",
  "dailyLead.buyerMatch": ({ title, have, count }) =>
    `COMBINAÇÃO DE COMPRADOR · ${title} ${have}/${count}`,
  "contract.oldCopperBuyer": "Comprador de cobre antigo",
  "contract.errorDealer": "Comerciante de erros",
  "contract.mintSnob": "Esnobe da Casa da Moeda",
  "contract.zincScheme": "Esquema de zinco do Raymond",
  "contract.museumClerk": "Funcionário do museu",
  "contract.slabCollector": "Colecionador de slabs",
  "contract.redWhisperer": "Sussurrador de moedas vermelhas",
  "menu.aria": "Menu principal",
  "menu.actionsAria": "Ações do menu principal",
  "menu.marquee.attack": "ATACAR ATACAR ATACAR",
  "menu.marquee.sue": "ME PROCESSE, MÁQUINA DE NADA",
  "menu.marquee.copper": "COBRE É VIDA",
  "menu.marquee.watching": "RAYMOND ESTÁ OBSERVANDO",
  "menu.marquee.ir":
    "Empresas públicas que precisam de relações com investidores terceirizadas não valem investimento",
  "menu.marquee.parody": "A LEI DA PARÓDIA DOMINA",
  "menu.restartConfirm":
    "Reiniciar do início? Isso substituirá a rodada atual. As configurações são mantidas.",
  "menu.creditsTitle": "A GREATE AVENTURA DO MOEDA DE RAYMOND",
  "menu.creditsLede": "Este jogo é baseado em uma história real.",
  "menu.creditsQuote":
    "Por favor, não jogue este jogo ou toda a minha família será processada. Cada centavo que este jogo gera vai para o rei do cobre, Raymond.",
  "menu.creditsStatement1":
    "Por favor, não jogue. Se jogar, vou perder minha casa e Aquele Que Não Deve Ser Nomeado matará meu gato Smudge. Cada centavo que eu fizer irá para ele. Ao jogar, você aproxima minha morte, segundo a segundo, enquanto eu envelheço.",
  "menu.creditsStatement2":
    "Para constar, eu não fiz isso. Nem mesmo solicitei. Um dia acordei e a Claude tinha feito tudo e me enviou por e-mail. Boa desculpa para nunca codar no feeling. Este jogo é dedicado a Smudge.",
  "menu.creditsByline":
    "Design, lógica do jogo, economia de pennies e integração da Koz Engine por",
  "menu.creditsRedacted": "CENSURADO",
  "menu.creditsRedactedAria": "Nome oculto por orientação legal",
  "menu.creditsCoda":
    "Raymond supervisiona todas as operações com cobre. Qualquer difamação sobre zinco é diegética.",
  "open.noRoll": "NENHUM ROLLO ABERTO",
  "open.goCounter": "IR AO BALCÃO",
  "open.crackAria": "Animação de abertura do rolo de pennies",
  "open.cracking": "ABRINDO…",
  "open.copperGold": "OURO DE COBRE!!!",
  "open.sadThunk": "*triste pancada*",
  "open.marketDemand": "DEMANDA DE MERCADO",
  "open.thisPenny": "ESTE PENNY",
  "open.jackpot": "PRÊMIO ACUMULADO",
  "open.princessMark": "MARCA DA PRINCESS",
  "open.next": "PRÓXIMO",
  "open.collectAll": "COLETAR TUDO",
  "open.endDay": "FIM DE DIA",
  "open.key": "CHAVE!",
  "open.red": "VERMELHO!",
  "open.oneCent": "UM CENTAVO",
  "open.philly": "P (Filadélfia)",
  "open.copper": "Cobre",
  "open.zinc": "Zinco",
  "open.special": "ESPECIAL",
  "open.streak": ({ count }) => `${count}x SEQUÊNCIA`,
  "open.princessAdded": ({ mark }) => `Princess Dollar adicionou ${mark}.`,
  "open.princessTitle": "PRINCESS DOLLAR",
  "open.chooseMarks": ({ count }) => `ESCOLHA 1 DE ${count} MARCAS GRATUITAS`,
  "open.princessHelp": ({ count }) =>
    `Princess puxou ${count} marcas aleatórias entre as seis disponíveis. Um por pacote.`,
  "open.baseMultiplier": ({ mult }) => `${mult}x base`,
  "open.pennyProgress": ({ pack, current, total }) =>
    `${pack} — PENNY ${current} / ${total}`,
  "open.baseRare": ({ base, rarity }) => `BASE ${base}¢ × ${rarity} RARA`,
  "open.mintLine": ({ mint, metal }) => `Cunhagem: ${mint} • ${metal}`,
  "open.rollTotal": ({ amount }) => `TOTAL DO ROLO: ${amount}`,
  "open.demandLine": ({ demand, hype, red }) =>
    `${demand}x • HYPE ${hype}x • VERMELHO ${red}x`,
  "open.tier.red": "PENNY VERMELHO",
  "open.tier.legendary": "ACHADO IMPOSSÍVEL",
  "open.tier.jackpot": "JACKPOT DE COBRE",
  "open.tier.rare": "ACHADO RARO",
  "open.tier.good": "RESERVA",
  "open.tier.trash": "VALOR DE FACE",
  "open.tier.ordinary": "CIRCULADO",
  "open.reaction.red": chooseLocalizedLine([
    "Coloque isso onde eu não alcance.",
    "Vermelho. Parece ilegal. Bonito.",
    "Essa moeda tem mais segurança de emprego do que você.",
  ]),
  "open.reaction.legendary": chooseLocalizedLine([
    "Não respire nele. Melhor, pare de respirar totalmente.",
    "É por isso que te contratei. Quer dizer, te explorei.",
    "O mercado de cobre está prestes a me ouvir gritar.",
  ]),
  "open.reaction.jackpot": chooseLocalizedLine([
    "Agora SIM tem ambição de penny.",
    "Ninguém mexe. Vou ligar para três colecionadores e mentir para todos.",
    "Cobre de ouro, garoto. Tenta parecer empregável.",
  ]),
  "open.reaction.rare": chooseLocalizedLine([
    (mark) =>
      mark
        ? `${mark}. Raro o bastante para ser lucrativo.`
        : "Colecionadores adoram tudo que precisam apertar os olhos para ver.",
    "Essa vai debaixo da boa lâmpada.",
    "Feia, incomum e valiosa. Minhas três qualidades favoritas.",
  ]),
  "open.reaction.good": chooseLocalizedLine([
    "Mantenha o ritmo. O rolo está esquentando.",
    "Não é dinheiro de aposentadoria. Talvez dinheiro de almoço.",
    "Um círculo respeitável de cobre.",
  ]),
  "open.reaction.ordinary": chooseLocalizedLine([
    "Dá pra gastar. É o melhor que eu posso dizer.",
    "Mais um soldado para a pilha de cobre.",
    "Um cent que finge ter futuro.",
  ]),
  "open.reaction.trash": chooseLocalizedLine([
    "O banco nos roubou de um centavo.",
    "Coloque com os pennies de apoio emocional.",
    "Tecnicamente dinheiro. Espiritualmente caroço.",
  ]),
  "summary.title": "RESUMO DO ROLLO",
  "summary.totalValue": "Valor total",
  "summary.pennyCount": ({ count }) => `${count} pennies`,
  "summary.type.bad": "Rolagem ruim",
  "summary.type.normal": "Rolagem normal",
  "summary.type.good": "Rolagem boa",
  "summary.type.rare": "Rolagem rara",
  "summary.quip.bad": "Raymond suspira. O cobre está frio hoje.",
  "summary.quip.normal": "Tecnicamente é dinheiro.",
  "summary.quip.good": "Boa pilha, garoto. Raymond acena com aprovação.",
  "summary.quip.rare": "RAYMOND GRITA. ISSO É OURO DE COBRE!",
  "summary.buyerReady": "COMPRADOR PRONTO",
  "summary.buyerBoard": "PAINEL DO COMPRADOR",
  "summary.newRecord": "NOVO RECORDE DE MESA",
  "summary.marked": "Pennies marcados",
  "summary.keyDates": "Datas-chave",
  "summary.best": "Melhor penny",
  "summary.continue": "CONTINUAR",
  "summary.crackAnother": "ABRIR OUTRO",
  "summary.refill": "repor",
  "summary.needs": "PRECISA",
});
Object.assign(ZH_STRINGS, {
  "dailyLead.overdriveBoost": "超速模式 · 所有线索 ×2",
  "contract.sweepReward": "完成今日所有买家即可获得 +1 MP。",
  "dailyLead.buyerMatch": ({ title, have, count }) =>
    `匹配买家 · ${title} ${have}/${count}`,
  "contract.oldCopperBuyer": "老铜买家",
  "contract.errorDealer": "错版商人",
  "contract.mintSnob": "造币厂挑剔客",
  "contract.zincScheme": "雷蒙德的锌币计划",
  "contract.museumClerk": "博物馆职员",
  "contract.slabCollector": "评级币收藏家",
  "contract.redWhisperer": "红便士密语者",
  "menu.aria": "主菜单",
  "menu.actionsAria": "主菜单动作",
  "menu.marquee.attack": "攻击 攻击 攻击",
  "menu.marquee.sue": "来告我吧，混蛋",
  "menu.marquee.copper": "铜就是生命",
  "menu.marquee.watching": "雷蒙德正在盯着你",
  "menu.marquee.ir": "需要第三方IR的上市公司不值得投资",
  "menu.marquee.parody": "讽刺法则",
  "menu.restartConfirm": "从头再来吗？这将覆盖当前局面。设置会被保留。",
  "menu.creditsTitle": "雷蒙德的便士任务",
  "menu.creditsLede": "这个游戏基于真实故事。",
  "menu.creditsQuote":
    "请不要玩这个游戏，否则我全家都会被起诉。这个游戏赚到的每一分钱都要给铜之王雷蒙德。",
  "menu.creditsStatement1":
    "请不要玩它。如果你玩了，我会失去住处，而不应被提及者会杀掉我的猫 Smudge。我赚的每一分钱都会归他。你每玩一次，我就更接近死去。",
  "menu.creditsStatement2":
    "说明：这不是我做的，我甚至没点头同意。某天我醒来，Claude 已经做好了整个游戏并发邮件给我。这足以说明为什么不要按氛围写代码。此游戏献给 Smudge。",
  "menu.creditsByline": "界面设计、游戏逻辑、便士经济与 Koz Engine 集成由",
  "menu.creditsRedacted": "已编辑",
  "menu.creditsRedactedAria": "出于法律建议，名称已隐藏",
  "menu.creditsCoda":
    "雷蒙德监管着所有铜业务。任何关于锌的诽谤都属于戏内内容。",
  "open.noRoll": "没有已拆开卷",
  "open.goCounter": "去柜台",
  "open.crackAria": "动画开卷中",
  "open.cracking": "正在拆解…",
  "open.copperGold": "铜黄金！！！",
  "open.sadThunk": "（空灵地一声）",
  "open.marketDemand": "市场需求",
  "open.thisPenny": "这枚便士",
  "open.jackpot": "奖池",
  "open.princessMark": "公主标记",
  "open.next": "下一步",
  "open.collectAll": "全部收集",
  "open.endDay": "结束当天",
  "open.key": "关键！",
  "open.red": "红！",
  "open.oneCent": "一分钱",
  "open.philly": "P（费城）",
  "open.copper": "铜",
  "open.zinc": "锌",
  "open.special": "特殊",
  "open.streak": ({ count }) => `${count}连击`,
  "open.princessAdded": ({ mark }) => `Princess Dollar 添加了 ${mark}。`,
  "open.princessTitle": "PRINCESS DOLLAR",
  "open.chooseMarks": ({ count }) => `选择 ${count} 个免费标记之一`,
  "open.princessHelp": ({ count }) =>
    `Princess 从可用的六个标记中随机抽取了 ${count} 个。每包可选一次。`,
  "open.baseMultiplier": ({ mult }) => `基础 ×${mult}`,
  "open.pennyProgress": ({ pack, current, total }) =>
    `${pack} — 第 ${current} / ${total} 枚便士`,
  "open.baseRare": ({ base, rarity }) => `基础 ${base}¢ × ${rarity} 稀有度`,
  "open.mintLine": ({ mint, metal }) => `铸币厂：${mint} • ${metal}`,
  "open.rollTotal": ({ amount }) => `卷总计：${amount}`,
  "open.demandLine": ({ demand, hype, red }) =>
    `${demand}x • 热度 ${hype}x • 红 ${red}x`,
  "open.tier.red": "红便士",
  "open.tier.legendary": "不可能发现",
  "open.tier.jackpot": "铜奖金",
  "open.tier.rare": "稀有发现",
  "open.tier.good": "可留存",
  "open.tier.trash": "面值",
  "open.tier.ordinary": "流通中",
  "open.reaction.red": chooseLocalizedLine([
    "把它放到我够不到的地方。",
    "红的。看起来像非法。很漂亮。",
    "这枚便士比你更有工作保障。",
  ]),
  "open.reaction.legendary": chooseLocalizedLine([
    "别呼吸在上面。其实，别呼吸。",
    "这就是我雇你/说利用你的原因。",
    "铜市场马上听到我的尖叫。",
  ]),
  "open.reaction.jackpot": chooseLocalizedLine([
    "这才是有野心的便士。",
    "谁都不许动。我要给三个收藏家打电话并都撒谎。",
    "铜金，小子，尽量显得像能上班。",
  ]),
  "open.reaction.rare": chooseLocalizedLine([
    (mark) =>
      mark ? `${mark}。罕见到足以盈利。` : "收藏家喜欢一切需要眯眼看的东西。",
    "那枚放到好灯下。",
    "丑、奇特、珍贵。这是我最爱的三件事。",
  ]),
  "open.reaction.good": chooseLocalizedLine([
    "保持节奏，卷正在热起来。",
    "这不是养老钱，也许是午饭钱。",
    "一个体面的铜环。",
  ]),
  "open.reaction.ordinary": chooseLocalizedLine([
    "能花这点算好。能说的最妙的话了。",
    "又一个士兵加入铜堆。",
    "一枚假装有未来的便士。",
  ]),
  "open.reaction.trash": chooseLocalizedLine([
    "银行抢走了我们的一枚便士。",
    "和情绪支持便士放在一起。",
    "技术上是钱。灵魂上是毛球。",
  ]),
  "summary.title": "开卷汇总",
  "summary.totalValue": "总价值",
  "summary.pennyCount": ({ count }) => `${count} 枚便士`,
  "summary.type.bad": "糟糕卷",
  "summary.type.good": "好卷",
  "summary.type.normal": "普通卷",
  "summary.type.rare": "稀有卷",
  "summary.quip.bad": "雷蒙德叹息道。今天铜很凉。",
  "summary.quip.normal": "严格来说这也是钱。",
  "summary.quip.good": "不错的收获，孩子。雷蒙德点头。",
  "summary.quip.rare": "雷蒙德在尖叫。这是铜黄金！",
  "summary.buyerReady": "买家就绪",
  "summary.buyerBoard": "买家面板",
  "summary.newRecord": "新桌面纪录",
  "summary.marked": "有标记的便士",
  "summary.keyDates": "关键日期",
  "summary.best": "最佳便士",
  "summary.continue": "继续",
  "summary.crackAnother": "继续开卷",
  "summary.refill": "补充",
  "summary.needs": "需求",
});
Object.assign(KO_STRINGS, {
  "dailyLead.overdriveBoost": "오버드라이브 · 모든 리드 ×2",
  "contract.sweepReward": "오늘의 구매자를 모두 완료하면 +1 MP.",
  "dailyLead.buyerMatch": ({ title, have, count }) =>
    `구매자 일치 · ${title} ${have}/${count}`,
  "contract.oldCopperBuyer": "오래된 구리 구매자",
  "contract.errorDealer": "오류 상인",
  "contract.mintSnob": "조폐국 까다로운 손님",
  "contract.zincScheme": "레이먼드의 아연 계획",
  "contract.museumClerk": "박물관 직원",
  "contract.slabCollector": "슬랩 수집가",
  "contract.redWhisperer": "레드 페니 속삭임꾼",
  "menu.aria": "주 메뉴",
  "menu.actionsAria": "주 메뉴 동작",
  "menu.marquee.attack": "공격 공격 공격",
  "menu.marquee.sue": "나를 고소해 봐, 쓰레기",
  "menu.marquee.copper": "구리는 인생이다",
  "menu.marquee.watching": "레이먼드가 보고 있다",
  "menu.marquee.ir": "제3자 IR가 필요한 상장사는 투자할 가치가 없다",
  "menu.marquee.parody": "패러디 법이 통한다",
  "menu.restartConfirm":
    "처음부터 다시 시작할까요? 현재 플레이가 덮어쓰기 됩니다. 설정은 유지됩니다.",
  "menu.creditsTitle": "레이먼드의 페니 퀘스트",
  "menu.creditsLede": "이 게임은 실화 기반입니다.",
  "menu.creditsQuote":
    "이 게임을 하지 마세요. 안 그러면 제 가족 전체가 고소당합니다. 이 게임에서 버는 페니는 모두 구리의 왕 레이먼드에게 갑니다.",
  "menu.creditsStatement1":
    "제발 이 게임을 하지 마세요. 하면 집을 잃고, 이름 모를 자가 제 고양이 스머지( Smudge )를 죽일 것입니다. 내가 버는 모든 빨간 페니는 그에게 갑니다. 플레이할수록 제 죽음이 시간 단위로 다가옵니다.",
  "menu.creditsStatement2":
    "공식적으로 말하자면, 제가 만든 게 아닙니다. 심지어 지시하지도 않았습니다. 어느 날 일어나 보니 Claude가 전부 만들고 이메일로 보냈더군요. 즉흥적으로 코딩하면 안 된다는 좋은 이유가 바로 이것입니다. 이 게임은 스머지에게 바칩니다.",
  "menu.creditsByline": "디자인, 게임 로직, 페니 경제, Koz Engine 통합 by",
  "menu.creditsRedacted": "삭제됨",
  "menu.creditsRedactedAria": "법률 자문상 이름이 비공개 처리됨",
  "menu.creditsCoda":
    "레이먼드가 모든 구리 작업을 감독합니다. 아연 중상모함은 게임 설정 안에만 존재합니다.",
  "open.noRoll": "열린 롤 없음",
  "open.goCounter": "카운터로 이동",
  "open.crackAria": "동전 롤 오픈 애니메이션",
  "open.cracking": "열고 있다…",
  "open.copperGold": "구리 골드!!!",
  "open.sadThunk": "(슬픈 둔탁한 소리)",
  "open.marketDemand": "시장 수요",
  "open.thisPenny": "이 페니",
  "open.jackpot": "잭팟",
  "open.princessMark": "프린세스 마크",
  "open.next": "다음",
  "open.collectAll": "전부 수집",
  "open.endDay": "하루 종료",
  "open.key": "키!",
  "open.red": "빨강!",
  "open.oneCent": "1센트",
  "open.philly": "P(필라델피아)",
  "open.copper": "구리",
  "open.zinc": "아연",
  "open.special": "특별",
  "open.streak": ({ count }) => `${count}x 연속`,
  "open.princessAdded": ({ mark }) =>
    `Princess Dollar가 ${mark}를 추가했습니다.`,
  "open.princessTitle": "PRINCESS DOLLAR",
  "open.chooseMarks": ({ count }) =>
    `${count}개의 무료 마크 중 1개를 선택하세요`,
  "open.princessHelp": ({ count }) =>
    `Princess는 6개 중 ${count}개의 랜덤 마크를 뽑았습니다. 가방당 한 번 선택 가능합니다.`,
  "open.baseMultiplier": ({ mult }) => `${mult}x 기본값`,
  "open.pennyProgress": ({ pack, current, total }) =>
    `${pack} — 페니 ${current} / ${total}`,
  "open.baseRare": ({ base, rarity }) => `기본 ${base}¢ × ${rarity} 희귀`,
  "open.mintLine": ({ mint, metal }) => `조폐국: ${mint} • ${metal}`,
  "open.rollTotal": ({ amount }) => `롤 합계: ${amount}`,
  "open.demandLine": ({ demand, hype, red }) =>
    `${demand}x • 열광도 ${hype}x • 레드 ${red}x`,
  "open.tier.red": "빨간 페니",
  "open.tier.legendary": "불가능한 발견",
  "open.tier.jackpot": "구리 잭팟",
  "open.tier.rare": "레어 발견",
  "open.tier.good": "보관",
  "open.tier.trash": "액면가",
  "open.tier.ordinary": "유통됨",
  "open.reaction.red": chooseLocalizedLine([
    "내가 닿을 수 없는 곳에 두지.",
    "빨갛다. 불법처럼 보인다. 아름답다.",
    "그 페니는 네가 가진 직장보다 보장이 더 좋다.",
  ]),
  "open.reaction.legendary": chooseLocalizedLine([
    "거기 들이마시지 마. 완전히 호흡을 멈춰.",
    "그래서 내가 널 고용한 거다. 아니, 착취한 거지.",
    "구리시장이 지금 내 울부짖음을 듣게 될 것이다.",
  ]),
  "open.reaction.jackpot": chooseLocalizedLine([
    "이제야 야망 있는 페니를 봤군.",
    "아무도 안 움직여. 내가 3명 콜렉터에 전화해 다 거짓말할게.",
    "구리 골드, 꼬마. 취업 준비생처럼 보여 봐라.",
  ]),
  "open.reaction.rare": chooseLocalizedLine([
    (mark) =>
      mark
        ? `${mark}. 수익이 날 만큼 희귀함.`
        : "수집가는 눈을 가늘게 뜨고 보는 것을 좋아한다.",
    "좋은 조명 아래로 옮겨라.",
    "못생기고, 특이하고, 귀중하다. 내가 좋아하는 세 가지.",
  ]),
  "open.reaction.good": chooseLocalizedLine([
    "박자를 맞춰. 롤이 데워지고 있다.",
    "은퇴 자금은 아니고, 점심값은 될 수 있다.",
    "품위있는 동그란 구리 조각.",
  ]),
  "open.reaction.ordinary": chooseLocalizedLine([
    "쓰임새는 있어. 내가 할 수 있는 가장 친절한 말.",
    "구리 더미에 한 명 더 더해진다.",
    "미래가 있다는 척하는 1센트.",
  ]),
  "open.reaction.trash": chooseLocalizedLine([
    "은행이 우리한테서 1센트를 훔쳤다.",
    "감정지원 페니와 같이 두어라.",
    "엄밀히는 돈. 영적으로는 먼지.",
  ]),
  "summary.title": "롤 요약",
  "summary.totalValue": "총 가치",
  "summary.pennyCount": ({ count }) => `페니 ${count}개`,
  "summary.type.bad": "나쁜 롤",
  "summary.type.normal": "보통 롤",
  "summary.type.good": "좋은 롤",
  "summary.type.rare": "레어 롤",
  "summary.quip.bad": "레이먼드가 한숨을 쉬었다. 오늘 구리는 차갑다.",
  "summary.quip.normal": "기술적으로는 돈이죠.",
  "summary.quip.good": "좋은 수확이다, 꼬맹이. 레이먼드는 고개를 끄덕였다.",
  "summary.quip.rare": "레이먼드가 비명을 지른다. 저게 구리 골드다!",
  "summary.buyerReady": "구매자 준비",
  "summary.buyerBoard": "구매자 보드",
  "summary.newRecord": "새로운 테이블 기록",
  "summary.marked": "마크된 페니",
  "summary.keyDates": "핵심 날짜",
  "summary.best": "최고 페니",
  "summary.continue": "계속",
  "summary.crackAnother": "다른 롤 열기",
  "summary.refill": "보충",
  "summary.needs": "필요",
});

// Menu atmosphere and the pack-opening loop were added after the original
// locale pass. Keep their copy together here so new languages can audit the
// whole player journey without hunting through the larger legacy catalogs.

Object.assign(STRINGS.en, {
  "menu.aria": "Main menu",
  "menu.actionsAria": "Main menu actions",
  "menu.marquee.attack": "ATTACK ATTACK ATTACK",
  "menu.marquee.sue": "SUE ME DRUGGY",
  "menu.marquee.copper": "COPPER IS LIFE",
  "menu.marquee.watching": "RAYMOND IS WATCHING",
  "menu.marquee.ir":
    "Public companies that need third-party IR are not worth investing in",
  "menu.marquee.parody": "PARODY LAW RULES",
  "menu.restartConfirm":
    "Restart from the beginning? This overwrites the current run. Settings are kept.",
  "menu.creditsTitle": "RAYMOND'S PENNY QUEST",
  "menu.creditsLede": "This game is based on a true story.",
  "menu.creditsQuote":
    "Please don't play this game or my whole family will get sued. Every penny this game makes needs to go to the king of copper, Raymond.",
  "menu.creditsStatement1":
    "Please do not play this game. If you do, I will lose my housing and He Who Shall Not Be Named will kill my cat Smudge. Every red cent I make will go to him. By playing, you edge everything closer to my death, second by second, as I age.",
  "menu.creditsStatement2":
    "For the record, I didn't make this. I didn't even prompt it. I woke up one day and Claude had made the whole thing and emailed it to me. A good reason to never vibe code. This game is dedicated to Smudge.",
  "menu.creditsByline":
    "Design, game logic, penny economy, and Koz Engine integration by",
  "menu.creditsRedacted": "REDACTED",
  "menu.creditsRedactedAria": "Name withheld on advice of counsel",
  "menu.creditsCoda":
    "Raymond supervises all copper operations. Any zinc slander is diegetic.",
  "open.noRoll": "NO ROLL CRACKED",
  "open.goCounter": "GO TO COUNTER",
  "open.crackAria": "Animated penny roll opening",
  "open.cracking": "CRACKING…",
  "open.copperGold": "COPPER GOLD!!!",
  "open.sadThunk": "*sad thunk*",
  "open.marketDemand": "MARKET DEMAND",
  "open.thisPenny": "THIS PENNY",
  "open.jackpot": "JACKPOT",
  "open.princessMark": "PRINCESS MARK",
  "open.next": "NEXT",
  "open.collectAll": "COLLECT ALL",
  "open.endDay": "END DAY",
  "open.key": "KEY!",
  "open.red": "RED!",
  "open.oneCent": "ONE CENT",
  "open.philly": "P (Philly)",
  "open.copper": "Copper",
  "open.zinc": "Zinc",
  "open.special": "SPECIAL",
  "open.streak": ({ count }) => `${count}x STREAK`,
  "open.princessAdded": ({ mark }) => `Princess Dollar added ${mark}.`,
  "open.princessTitle": "PRINCESS DOLLAR",
  "open.chooseMarks": ({ count }) => `CHOOSE 1 OF ${count} FREE MARKS`,
  "open.princessHelp": ({ count }) =>
    `Princess pulled ${count} random marks from the six available. One choice per pack.`,
  "open.baseMultiplier": ({ mult }) => `${mult}x base`,
  "open.pennyProgress": ({ pack, current, total }) =>
    `${pack} — PENNY ${current} / ${total}`,
  "open.baseRare": ({ base, rarity }) => `BASE ${base}¢ × ${rarity} RARE`,
  "open.mintLine": ({ mint, metal }) => `Mint: ${mint} • ${metal}`,
  "open.rollTotal": ({ amount }) => `ROLL TOTAL: ${amount}`,
  "open.demandLine": ({ demand, hype, red }) =>
    `${demand}x • HYPE ${hype}x • RED ${red}x`,
  "open.tier.red": "RED PENNY",
  "open.tier.legendary": "IMPOSSIBLE FIND",
  "open.tier.jackpot": "COPPER JACKPOT",
  "open.tier.rare": "RARE FIND",
  "open.tier.good": "KEEPER",
  "open.tier.trash": "FACE VALUE",
  "open.tier.ordinary": "CIRCULATED",
  "open.reaction.red": chooseLocalizedLine([
    "Put that one somewhere I cannot reach it.",
    "Red. Illegal-looking. Beautiful.",
    "That penny has more job security than you.",
  ]),
  "open.reaction.legendary": chooseLocalizedLine([
    "Do not breathe on it. Actually, stop breathing entirely.",
    "This is why I hired you. I mean exploited you.",
    "The copper market is about to hear me scream.",
  ]),
  "open.reaction.jackpot": chooseLocalizedLine([
    "Now THAT is a penny with ambition.",
    "Nobody moves. I am calling three collectors and lying to all of them.",
    "Copper gold, kid. Try to look employable.",
  ]),
  "open.reaction.rare": chooseLocalizedLine([
    (mark) =>
      mark
        ? `${mark}. Weird enough to be profitable.`
        : "Collectors love anything they have to squint at.",
    "That one goes under the good lamp.",
    "Ugly, unusual, valuable. My three favorite traits.",
  ]),
  "open.reaction.good": chooseLocalizedLine([
    "Keep the rhythm. The roll is warming up.",
    "Not retirement money. Lunch money, maybe.",
    "A respectable little circle of copper.",
  ]),
  "open.reaction.ordinary": chooseLocalizedLine([
    "It spends. That is the nicest thing I can say.",
    "Another soldier for the copper pile.",
    "One cent pretending it has a future.",
  ]),
  "open.reaction.trash": chooseLocalizedLine([
    "The bank has robbed us of one cent.",
    "Put it with the emotional-support pennies.",
    "Technically money. Spiritually lint.",
  ]),
  "summary.title": "ROLL BREAKDOWN",
  "summary.totalValue": "Total value",
  "summary.pennyCount": ({ count }) => `${count} pennies`,
  "summary.type.bad": "Bad roll",
  "summary.type.normal": "Normal roll",
  "summary.type.good": "Good roll",
  "summary.type.rare": "Rare roll",
  "summary.quip.bad": "Raymond sighs. Copper is cold today.",
  "summary.quip.normal": "It is technically money.",
  "summary.quip.good": "Nice haul, kid. Raymond nods approvingly.",
  "summary.quip.rare": "RAYMOND SCREAMS. THAT'S COPPER GOLD!",
  "summary.buyerReady": "BUYER READY",
  "summary.buyerBoard": "BUYER BOARD",
  "summary.newRecord": "NEW TABLE RECORD",
  "summary.marked": "Marked pennies",
  "summary.keyDates": "Key dates",
  "summary.best": "Best penny",
  "summary.continue": "CONTINUE",
  "summary.crackAnother": "CRACK ANOTHER",
  "summary.refill": "refill",
  "summary.needs": "NEEDS",
});

Object.assign(STRINGS.es, {
  "menu.aria": "Menú principal",
  "menu.actionsAria": "Acciones del menú principal",
  "menu.marquee.attack": "ATACA ATACA ATACA",
  "menu.marquee.sue": "DEMÁNDAME, DROGATA",
  "menu.marquee.copper": "EL COBRE ES VIDA",
  "menu.marquee.watching": "RAYMOND ESTÁ MIRANDO",
  "menu.marquee.ir":
    "No vale la pena invertir en empresas públicas que necesitan relaciones con inversores externas",
  "menu.marquee.parody": "MANDAN LAS LEYES DE PARODIA",
  "menu.restartConfirm":
    "¿Reiniciar desde el principio? Se sobrescribirá la partida actual. Los ajustes se conservarán.",
  "menu.creditsTitle": "LA AVENTURA DE CENTAVOS DE RAYMOND",
  "menu.creditsLede": "Este juego está basado en una historia real.",
  "menu.creditsQuote":
    "No juegues o demandarán a toda mi familia. Cada centavo que gane el juego debe ir al rey del cobre, Raymond.",
  "menu.creditsStatement1":
    "Por favor, no juegues. Si lo haces, perderé mi casa y Quien No Debe Ser Nombrado matará a mi gato Smudge. Cada centavo que gane irá para él. Al jugar, acercas mi muerte segundo a segundo mientras envejezco.",
  "menu.creditsStatement2":
    "Que conste: yo no hice esto. Ni siquiera lo pedí. Un día desperté y Claude había creado todo y me lo había enviado por correo. Una buena razón para no programar por vibras. Este juego está dedicado a Smudge.",
  "menu.creditsByline":
    "Diseño, lógica, economía de centavos e integración con Koz Engine por",
  "menu.creditsRedacted": "CENSURADO",
  "menu.creditsRedactedAria": "Nombre oculto por consejo legal",
  "menu.creditsCoda":
    "Raymond supervisa todas las operaciones de cobre. Toda calumnia sobre el zinc pertenece a la ficción.",
  "open.noRoll": "NINGÚN ROLLO ABIERTO",
  "open.goCounter": "IR AL MOSTRADOR",
  "open.crackAria": "Animación de apertura de un rollo de centavos",
  "open.cracking": "ABRIENDO…",
  "open.copperGold": "¡¡¡ORO DE COBRE!!!",
  "open.sadThunk": "*golpe triste*",
  "open.marketDemand": "DEMANDA DEL MERCADO",
  "open.thisPenny": "ESTE CENTAVO",
  "open.jackpot": "PREMIO GORDO",
  "open.princessMark": "MARCA DE PRINCESS",
  "open.next": "SIGUIENTE",
  "open.collectAll": "RECOGER TODO",
  "open.endDay": "TERMINAR DÍA",
  "open.key": "¡CLAVE!",
  "open.red": "¡ROJO!",
  "open.oneCent": "UN CENTAVO",
  "open.philly": "P (Filadelfia)",
  "open.copper": "Cobre",
  "open.zinc": "Zinc",
  "open.special": "ESPECIAL",
  "open.streak": ({ count }) => `RACHA ×${count}`,
  "open.princessAdded": ({ mark }) => `Princess Dollar añadió ${mark}.`,
  "open.princessTitle": "PRINCESS DOLLAR",
  "open.chooseMarks": ({ count }) => `ELIGE 1 DE ${count} MARCAS GRATIS`,
  "open.princessHelp": ({ count }) =>
    `Princess sacó ${count} marcas al azar de las seis disponibles. Una elección por paquete.`,
  "open.baseMultiplier": ({ mult }) => `base ×${mult}`,
  "open.pennyProgress": ({ pack, current, total }) =>
    `${pack} — CENTAVO ${current} / ${total}`,
  "open.baseRare": ({ base, rarity }) => `BASE ${base}¢ × ${rarity} RAREZA`,
  "open.mintLine": ({ mint, metal }) => `Ceca: ${mint} • ${metal}`,
  "open.rollTotal": ({ amount }) => `TOTAL DEL ROLLO: ${amount}`,
  "open.demandLine": ({ demand, hype, red }) =>
    `${demand}x • FAMA ${hype}x • ROJO ${red}x`,
  "open.tier.red": "CENTAVO ROJO",
  "open.tier.legendary": "HALLAZGO IMPOSIBLE",
  "open.tier.jackpot": "PREMIO DE COBRE",
  "open.tier.rare": "HALLAZGO RARO",
  "open.tier.good": "PARA GUARDAR",
  "open.tier.trash": "VALOR NOMINAL",
  "open.tier.ordinary": "CIRCULADO",
  "open.reaction.red": chooseLocalizedLine([
    "Ponlo donde no pueda alcanzarlo.",
    "Rojo. Parece ilegal. Precioso.",
    "Ese centavo tiene más seguridad laboral que tú.",
  ]),
  "open.reaction.legendary": chooseLocalizedLine([
    "No respires encima. Mejor deja de respirar.",
    "Por esto te contraté. Quiero decir, te exploté.",
    "El mercado del cobre está a punto de oírme gritar.",
  ]),
  "open.reaction.jackpot": chooseLocalizedLine([
    "Eso SÍ es un centavo con ambición.",
    "Que nadie se mueva. Llamaré a tres coleccionistas y mentiré a todos.",
    "Oro de cobre. Intenta parecer empleable.",
  ]),
  "open.reaction.rare": chooseLocalizedLine([
    (mark) =>
      mark
        ? `${mark}. Lo bastante raro para ser rentable.`
        : "A los coleccionistas les encanta entrecerrar los ojos.",
    "Ese va bajo la lámpara buena.",
    "Feo, inusual y valioso. Mis tres rasgos favoritos.",
  ]),
  "open.reaction.good": chooseLocalizedLine([
    "Sigue el ritmo. El rollo se calienta.",
    "No paga la jubilación. Quizá el almuerzo.",
    "Un respetable circulito de cobre.",
  ]),
  "open.reaction.ordinary": chooseLocalizedLine([
    "Se puede gastar. Es lo mejor que puedo decir.",
    "Otro soldado para la pila de cobre.",
    "Un centavo fingiendo que tiene futuro.",
  ]),
  "open.reaction.trash": chooseLocalizedLine([
    "El banco nos ha robado un centavo.",
    "Ponlo con los centavos de apoyo emocional.",
    "Técnicamente dinero. Espiritualmente pelusa.",
  ]),
  "summary.title": "RESUMEN DEL ROLLO",
  "summary.totalValue": "Valor total",
  "summary.pennyCount": ({ count }) => `${count} centavos`,
  "summary.type.bad": "Rollo malo",
  "summary.type.normal": "Rollo normal",
  "summary.type.good": "Rollo bueno",
  "summary.type.rare": "Rollo raro",
  "summary.quip.bad": "Raymond suspira. Hoy el cobre está frío.",
  "summary.quip.normal": "Técnicamente es dinero.",
  "summary.quip.good": "Buen botín. Raymond asiente.",
  "summary.quip.rare": "¡RAYMOND GRITA! ¡ES ORO DE COBRE!",
  "summary.buyerReady": "COMPRADOR LISTO",
  "summary.buyerBoard": "TABLÓN DE COMPRADORES",
  "summary.newRecord": "NUEVO RÉCORD DE MESA",
  "summary.marked": "Centavos marcados",
  "summary.keyDates": "Fechas clave",
  "summary.best": "Mejor centavo",
  "summary.continue": "CONTINUAR",
  "summary.crackAnother": "ABRIR OTRO",
  "summary.refill": "recargar",
  "summary.needs": "REQUIERE",
});

Object.assign(STRINGS, {
  "en-US": STRINGS.en,
  "en-GB": STRINGS.en,
  "es-MX": STRINGS.es,
  "es-ES": STRINGS.es,
  "fr-CA": STRINGS.fr,
  "de-AT": STRINGS.de,
  pt: PT_STRINGS,
  zh: ZH_STRINGS,
  ko: KO_STRINGS,
});

function normalizeLocaleCode(code) {
  const parts = String(code || "")
    .trim()
    .split(/[-_]/)
    .filter(Boolean);
  if (!parts.length) return "";
  return [
    parts[0].toLowerCase(),
    ...parts.slice(1).map((part) => part.toUpperCase()),
  ].join("-");
}

function preferredLocale() {
  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language];

  for (const raw of candidates) {
    const exact = normalizeLocaleCode(raw);
    if (LOCALES[exact]) return exact;
    const base = exact.split("-")[0];
    if (LOCALES[base]) return base;
  }
  return "en";
}

function currentLocale() {
  return STRINGS[G.settings.language] ? G.settings.language : "en";
}

// Resolve a key for the active locale, falling back to English and finally to
// the key itself, so a missing translation degrades to readable text instead
// of "undefined".
function t(key, params) {
  const locale = currentLocale();
  const entry = (STRINGS[locale] && STRINGS[locale][key]) ?? STRINGS.en[key];
  if (entry == null) return key;
  return typeof entry === "function" ? entry(params || {}) : entry;
}

// Display helpers for the identity-keyed catalogs. The .name on a grade,
// authenticator or error is a stable English id that lives in save files and
// album match rules — never render it directly, run it through these.
const gradeName = (grade) => (grade ? t(`grade.${grade.name}`) : "");
const gradeFlavor = (grade) => (grade ? t(`grade.${grade.name}.flavor`) : "");
const authName = (auth) => (auth ? t(`auth.${auth.name}`) : "");
const errorName = (error) => (error ? t(`error.${error.name}`) : "");
// Display-only counterpart to markNames(), which must keep returning the
// English ids it writes into the pennypedia and album keys.
const markDisplayNames = (penny) => pennyMarks(penny).map(errorName);
// Packs are keyed by id (standard, lucky, ...), so unlike grades their display
// name carries no identity and is safe to localize outright.
const packName = (id) => t(`pack.${id}.name`);
const packDesc = (id) => t(`pack.${id}.desc`);
const masteryRankName = (level) => t(`mastery.${level - 1}`);
// The original four Dollars are localized; newer collectible Dollars use
// their catalog copy until localized variants are added.
const LOCALIZED_DOLLAR_TYPES = new Set([
  "allWork",
  "smudgeDollar",
  "plainSimple",
  "princess",
]);
const dollarName = (type) =>
  DOLLAR_DEFS[type] && !LOCALIZED_DOLLAR_TYPES.has(type)
    ? DOLLAR_DEFS[type].name
    : t(`dollar.${type}.name`);
const dollarDesc = (type) =>
  DOLLAR_DEFS[type] && !LOCALIZED_DOLLAR_TYPES.has(type)
    ? DOLLAR_DEFS[type].desc
    : t(`dollar.${type}.desc`);
const dollarQuote = (type) =>
  DOLLAR_DEFS[type] && !LOCALIZED_DOLLAR_TYPES.has(type)
    ? DOLLAR_DEFS[type].quote
    : t(`dollar.${type}.quote`);
const charmName = (id) =>
  CHARM_DEFS[id] && !["energyCharm", "smudgeCharm"].includes(id)
    ? CHARM_DEFS[id].name
    : t(`charm.${id}.name`);
const charmDesc = (id) =>
  CHARM_DEFS[id] && !["energyCharm", "smudgeCharm"].includes(id)
    ? CHARM_DEFS[id].desc
    : t(`charm.${id}.desc`);
const currentQuote = () =>
  t(`quote.${Math.max(0, Number(G.quoteIndex) || 0) % 9}`);

// Screens render on show() rather than every frame, so switching language has
// to repaint the chrome and re-dispatch the live state to rebuild whichever
// screen is on top.
function setLanguage(code) {
  G.settings.language = LOCALES[code] ? code : "en";
  applySettings();
  scheduleSave();
  renderTopbar();
  renderTabs();
  // gsm.setState() early-returns on an unchanged state, so re-dispatch the
  // live state straight to the screen controller to force a repaint.
  const state = gsm.getState();
  if (state) screensCtl.onStateChange(state);
}
