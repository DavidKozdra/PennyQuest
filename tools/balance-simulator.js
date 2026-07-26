#!/usr/bin/env node
"use strict";

// Headless median-strategy check. This intentionally has no browser/game
// dependency, so balance changes can be reviewed in CI and during tuning.
const packs = [
  ["standard", 50, 0.98, 0.12, 15],
  ["premium", 500, 1.08, 0.34, 20],
  ["lucky", 25, 1.02, 0.42, 5],
  ["mold", 1200, 1.01, 0.76, 20],
  ["estate", 2500, 1.03, 0.68, 10],
  ["bankbox", 7500, 0.94, 0.18, 35],
  ["certified", 15000, 1.02, 0.88, 25],
  ["lawsuit", 25000, 1.2, 2.4, 30],
  ["auction", 30000, 1.05, 1.9, 28],
  ["smudge", 100000, 1.06, 0.9, 25],
];
const week = Math.max(1, Number(process.argv[2]) || 3);
const goal = week <= 3
  ? 5000 + (week - 1) * 39000
  : Math.min(Number.MAX_SAFE_INTEGER, Math.round(250000 * Math.pow(2, week - 4)));
const rows = packs.map(([id, baseCost, ratio, variance, energy]) => {
  const cost = id === "certified" ? Math.max(baseCost, Math.round(goal * 0.12)) : baseCost;
  return { id, cost, expectedValue: Math.round(cost * ratio), returnRatio: ratio, variance, energyCost: energy, dailyOpeningLimit: Math.floor(60 / energy) };
});
const ordinary = rows.filter((row) => ["standard", "premium", "lucky", "mold", "estate", "bankbox"].includes(row.id));
const medianReturnRatio = ordinary.reduce((sum, row) => sum + row.returnRatio, 0) / ordinary.length;
const weeklyOpenings = Math.floor((60 * 7) / 15);
const weeklyIncome = Math.round(500 + 3 * 50 + weeklyOpenings * 50 * medianReturnRatio);
console.log(JSON.stringify({ week, goalPayment: goal, weeklyOpenings, weeklyIncome, medianReturnRatio: Number(medianReturnRatio.toFixed(3)), reachable: weeklyIncome >= goal * 0.85, packs: rows }, null, 2));
