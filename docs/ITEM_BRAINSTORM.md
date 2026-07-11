# Charm and Dollar Brainstorm

These are proposed item concepts. The first three charms are the user's ideas;
the remaining charms and dollars are new proposals for review before implementation.

## Consumed charms

Consumed charms are single-use items. When activated, they leave the inventory,
play a breaking animation, and show the player a short-lived status effect. A
consumed charm should never be passive merely because it is owned.

### Raymond's Snow Day

**Effect:** Add 500% of the current maximum energy to the energy pool for one
week. The bonus energy can be spent, but normal daily refills do not multiply it.

**Balance note:** Treat this as `max energy + 5 × max energy` for the week, with
the normal cap temporarily disabled. It is a spectacular emergency charm, not a
permanent energy upgrade.

### AI AI AI CHARM

**Effect:** Automates the rest of the current week. Each day it summarizes all
currently owned and buyable packs, then buys one of every eligible pack. Coins
found during that week gain **+15% new-mark chance**.

**Balance note:** Automation should respect pack locks, cash/red-penny costs,
daily limits, and available currency. If a purchase cannot be made, it should
be skipped and reported in the weekly summary rather than creating debt.

### GOD DAMN IT GOD DAMN IT

**Effect:** Cut the current weekly goal by 50%. At the start of next week, raise
that week's goal by 20%.

**Balance note:** Apply the 50% reduction to the already-priced current goal;
apply the 20% penalty once to the following week's goal so it cannot compound
from reloads or repeated summary screens.

### Four additional charm ideas

#### Raymond's Rubber Stamp

**Effect:** For the rest of this week, every newly found coin gets one free
random mark. Consumed after activation.

**Tradeoff:** The mark is random and does not replace marks rolled naturally.

#### Copper Panic Button

**Effect:** Instantly converts 25% of the current debt into cash-equivalent
relief, rounded down. If the player has no debt, instead grants 10% of the
current weekly goal as cash.

**Tradeoff:** Once per run-week and intentionally strongest when used late.

#### Seven-Day Lucky Penny

**Effect:** For the next seven days, the first pack opened each day is guaranteed
to contain at least one key-date or higher-rarity coin.

**Tradeoff:** The guarantee applies to one pack per day, not every pack opened.

#### The Unpaid Intern

**Effect:** Immediately restores 100% of maximum energy and refunds the energy
cost of the next three packs opened this week.

**Tradeoff:** The refund does not apply to premium or red-pack currency costs.

## Dollar ideas

Dollars remain collectible objects with marks, but these proposed effects are
active only while the dollar is placed in the six-slot wallet.

### The Compound Interest Dollar

Each dollar in the wallet adds 2% to the value of every coin found that day.
The bonus resets at the next day.

### The Honest Mistake Dollar

The first failed or low-grade pack roll each day is rerolled once, keeping the
better total. The reroll consumes the effect for that day.

### The Emergency Fund Dollar

When a week ends in debt, reduce the new debt by 5% per copy in the wallet. It
does not prevent Raymond's goal from being missed and cannot reduce debt below
zero.

### The Buy-One-Get-One Dollar

The first ordinary pack purchased each day has a 25% chance to grant a second
pack for free. The free pack still obeys the normal pack lock and opening rules.

### The Coin Flip Dollar

Before opening a pack, flip for a 50/50 outcome: either +25% total pack value
or -10% total pack value. The result is shown before the first coin is revealed.

### The Raymond's Favorite Dollar

The first Raymond Mark found each week increases the week's copper price by an
additional 3%. This effect is once per week and stacks with the normal Raymond
Mark behavior.

### The Clean Slate Dollar

If the wallet contains no other marked dollars, newly found coins have a 10%
chance to gain a free mark. The effect turns off as soon as another marked
dollar is equipped.

### The Short-Term Loan Dollar

Once per week, a pack purchase can be made with a temporary 25% discount. At
week's end, repay the discount plus 10% interest or add it to debt.

## Implementation checklist

- Add an explicit `consumable` flag to charm definitions.
- Store active charm effects with `startedWeek`, `startedDay`, and `expiresAt`.
- Add an `activateCharm` action that decrements inventory only after activation
  succeeds and triggers the breaking animation.
- Make save/load normalize expired effects and prevent duplicate week penalties.
- Add an item-card button and a compact active-effects strip to the Charms tab.
- Add focused tests for activation, week rollover, reload idempotence, and wallet
  dollar effects before shipping any of these items.
