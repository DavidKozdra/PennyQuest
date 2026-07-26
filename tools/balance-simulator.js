#!/usr/bin/env node
"use strict";

// Pack-only route forecast for tuning. This deliberately does not claim to
// prove a run is winnable: contracts, items, industry, market timing, crew,
// drafts, and player skill all sit outside this small model. It does show the
// honest floor beneath those systems, using only packs that are actually
// unlocked in the requested week.

const packs = [
  { id: "standard", cost: 50, ratio: 0.98, variance: 0.12, energy: 15, unlockWeek: 1 },
  { id: "premium", cost: 500, ratio: 1.08, variance: 0.34, energy: 20, unlockWeek: 1 },
  { id: "lucky", cost: 25, ratio: 1.02, variance: 0.42, energy: 5, unlockWeek: 3 },
  { id: "mold", cost: 1200, ratio: 1.01, variance: 0.76, energy: 20, unlockWeek: 3 },
  { id: "estate", cost: 2500, ratio: 1.03, variance: 0.68, energy: 10, unlockWeek: 5 },
  { id: "bankbox", cost: 7500, ratio: 0.94, variance: 0.18, energy: 35, unlockWeek: 6 },
  { id: "certified", cost: 15000, ratio: 1.02, variance: 0.88, energy: 25, unlockWeek: 4, goalScaled: true },
  { id: "lawsuit", cost: 25000, ratio: 1.2, variance: 2.4, energy: 30, unlockWeek: 8 },
  { id: "auction", cost: 30000, ratio: 1.05, variance: 1.9, energy: 28, unlockWeek: 7 },
  { id: "smudge", cost: 100000, ratio: 1.06, variance: 0.9, energy: 25, unlockWeek: 10 },
];

const week = Math.max(1, Math.floor(Number(process.argv[2]) || 1));
// $21.63 is the current median from the real 400-seed welcome-roll regression
// in tests/economy.test.js. Pass an explicit cents value as argv[3] to inspect
// a cold or hot opening without silently changing the assumed route.
const welcomeCents = Math.max(0, Math.floor(Number(process.argv[3]) || 2163));
const goal = week === 1
  ? 3500
  : week <= 3
    ? 44000 + (week - 2) * 39000
    : Math.min(Number.MAX_SAFE_INTEGER, Math.round(250000 * Math.pow(2, week - 4)));

const unlocked = packs
  .filter((pack) => pack.unlockWeek <= week)
  .map((pack) => ({
    ...pack,
    cost: pack.goalScaled ? Math.max(pack.cost, Math.round(goal * 0.12)) : pack.cost,
  }))
  .map((pack) => ({
    ...pack,
    expectedValue: Math.round(pack.cost * pack.ratio),
    expectedProfit: Math.round(pack.cost * (pack.ratio - 1)),
    profitPerEnergy: Number(((pack.cost * (pack.ratio - 1)) / pack.energy).toFixed(3)),
    dailyOpeningLimit: Math.floor(60 / pack.energy),
  }));

// Greedy expected-profit-per-energy route. It is intentionally a boring
// baseline: if a tuning change needs a perfect high-roll gamble to clear the
// week, that should be visible rather than hidden behind a "reachable" flag.
let cash = 500 + welcomeCents;
let freeStandard = 2; // one of the three starter packs was the welcome crack
let opened = 1;
const daily = [];
for (let day = 1; day <= 7; day += 1) {
  let energy = 60;
  let dayProfit = 0;
  while (freeStandard > 0 && energy >= 15) {
    freeStandard -= 1;
    energy -= 15;
    cash += 49;
    dayProfit += 49;
    opened += 1;
  }
  while (true) {
    const candidates = unlocked
      .filter((pack) => pack.cost <= cash && pack.energy <= energy && pack.expectedProfit > 0)
      .sort((a, b) => b.profitPerEnergy - a.profitPerEnergy || b.expectedProfit - a.expectedProfit);
    const pick = candidates[0];
    if (!pick) break;
    cash += pick.expectedProfit;
    energy -= pick.energy;
    dayProfit += pick.expectedProfit;
    opened += 1;
  }
  daily.push({ day, expectedCash: Math.round(cash), expectedGain: Math.round(dayProfit), energyUnused: energy });
}

console.log(JSON.stringify({
  scope: "pack-only expected-value floor; excludes contracts, market, items, industry, crew, Drafts, and player choices",
  week,
  goalPayment: goal,
  welcomeCents,
  startingCash: 500,
  unlockedPacks: unlocked.map(({ id, cost, expectedValue, expectedProfit, profitPerEnergy, variance, energy, dailyOpeningLimit }) => ({ id, cost, expectedValue, expectedProfit, profitPerEnergy, variance, energyCost: energy, dailyOpeningLimit })),
  route: { opened, expectedCashAtWeekEnd: Math.round(cash), goalCoverage: Number((cash / goal).toFixed(3)), daily },
}, null, 2));
