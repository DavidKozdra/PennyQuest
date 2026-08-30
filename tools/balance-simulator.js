#!/usr/bin/env node
"use strict";

// Deterministic, real-engine balance report. This uses the shipped game bundle
// rather than static pack metadata, so goal-scaled packs, price rules, and the
// live penny generator cannot silently drift away from the tuning evidence.

const { JSDOM } = require("jsdom");

const requestedWeek = Math.max(1, Math.floor(Number(process.argv[2]) || 1));
const welcomeCents = Math.max(0, Math.floor(Number(process.argv[3]) || 2163));
const requestedDailyLead = String(process.argv[4] || "");
const ROLL_SAMPLES = 200;
const STARTING_CASH = 500;
const ENERGY_PER_DAY = 60;

function installDom() {
  const dom = new JSDOM("<!doctype html>", { url: "http://localhost" });
  function AudioStub() {
    this.addEventListener = () => {};
    this.play = () => Promise.resolve();
    this.pause = () => {};
  }
  Object.assign(global, {
    window: dom.window,
    document: dom.window.document,
    localStorage: dom.window.localStorage,
    innerWidth: 1280,
    innerHeight: 900,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    Audio: AudioStub,
  });
  global.addEventListener = dom.window.addEventListener.bind(dom.window);
  global.removeEventListener = dom.window.removeEventListener.bind(dom.window);
  global.matchMedia = () => ({
    matches: false,
    addListener() {},
    removeListener() {},
  });
  return dom;
}

function mean(values) {
  return Math.round(
    values.reduce((total, value) => total + value, 0) /
      Math.max(1, values.length),
  );
}

function percentile(values, ratio) {
  const ordered = [...values].sort((a, b) => a - b);
  const index = Math.max(
    0,
    Math.min(ordered.length - 1, Math.round((ordered.length - 1) * ratio)),
  );
  return ordered[index] || 0;
}

function packStats(core, key, dailyLead = "") {
  const pack = core.PACKS[key];
  const previousLead = core.G.dailyLead;
  const previousStamp = core.G.dailyLeadStamp;
  if (core.DAILY_LEAD_DEFS[dailyLead]) {
    core.G.dailyLead = dailyLead;
    core.G.dailyLeadStamp = `${core.G.week}:${core.G.day}`;
  }
  const values = Array.from({ length: ROLL_SAMPLES }, (_, seed) =>
    core
      .generateRoll(seed + 1, core.G.upgrades, key)
      .reduce((total, penny) => total + core.finalPennyValue(penny), 0),
  );
  core.G.dailyLead = previousLead;
  core.G.dailyLeadStamp = previousStamp;
  const expectedValue = mean(values);
  const cost = core.packCost(key);
  const expectedProfit = expectedValue - cost;
  return {
    id: key,
    cost,
    expectedValue,
    p10Value: percentile(values, 0.1),
    medianValue: percentile(values, 0.5),
    p90Value: percentile(values, 0.9),
    expectedProfit,
    profitPerEnergy: Number(
      (expectedProfit / Math.max(1, core.packEnergyCost(key))).toFixed(3),
    ),
    energyCost: core.packEnergyCost(key),
    samples: ROLL_SAMPLES,
    variance: pack.variance,
  };
}

function run() {
  const dom = installDom();
  // Reuse the browser harness that the test suite uses. The report exercises
  // the exact generated game.js players receive, not a second simulation.
  const { bootGame } = require("../tests/helpers/boot-game");
  const core = bootGame();
  core.G.runTerms = [];
  core.G.modifiers = [];
  const dailyLead = core.DAILY_LEAD_DEFS[requestedDailyLead]
    ? requestedDailyLead
    : "";

  let cash = STARTING_CASH + welcomeCents;
  let debt = 0;
  let starterStandards = 2; // one of the three starter packs was the welcome crack
  const claimedSamples = new Set();
  const weeks = [];

  for (let week = 1; week <= requestedWeek; week += 1) {
    core.G.week = week;
    core.G.day = 1;
    core.G.weeklyGoal = core.calculateWeeklyGoal(week);
    const stats = Object.keys(core.PACKS)
      .filter(
        (key) => core.PACKS[key].currency === "cash" && core.packUnlocked(key),
      )
      .map((key) => packStats(core, key, dailyLead));
    const byId = new Map(stats.map((stat) => [stat.id, stat]));
    const newSamples = stats.filter((stat) => !claimedSamples.has(stat.id));
    for (const stat of newSamples) claimedSamples.add(stat.id);

    const daily = [];
    let opened = 0;
    for (let day = 1; day <= 7; day += 1) {
      let energy = ENERGY_PER_DAY;
      let gain = 0;
      const free = [];
      if (week === 1 && day === 1 && starterStandards > 0) {
        for (let i = 0; i < starterStandards; i += 1)
          free.push(byId.get("standard"));
        starterStandards = 0;
      }
      if (day === 1) free.push(...newSamples);
      free
        .filter(Boolean)
        .sort(
          (a, b) =>
            b.expectedValue / b.energyCost - a.expectedValue / a.energyCost,
        )
        .forEach((pack) => {
          if (energy < pack.energyCost) return;
          energy -= pack.energyCost;
          cash += pack.expectedValue;
          gain += pack.expectedValue;
          opened += 1;
        });

      while (true) {
        const pick = stats
          .filter(
            (pack) =>
              pack.expectedProfit > 0 &&
              pack.cost <= cash &&
              pack.energyCost <= energy,
          )
          .sort(
            (a, b) =>
              b.profitPerEnergy - a.profitPerEnergy ||
              b.expectedProfit - a.expectedProfit,
          )[0];
        if (!pick) break;
        cash += pick.expectedProfit;
        energy -= pick.energyCost;
        gain += pick.expectedProfit;
        opened += 1;
      }
      daily.push({
        day,
        expectedCash: Math.round(cash),
        expectedGain: Math.round(gain),
        energyUnused: energy,
      });
    }

    // Mirror endWeek(): old debt is paid first, then Raymond takes this
    // week's quota from whatever remains. Showing only the pre-payment cash
    // made an unaffordable early route look viable in this diagnostic.
    const cashBeforeQuota = Math.round(cash);
    const debtPaid = Math.min(cash, debt);
    cash -= debtPaid;
    debt -= debtPaid;
    const quotaPaid = Math.min(cash, core.G.weeklyGoal);
    cash -= quotaPaid;
    const quotaShortfall = core.G.weeklyGoal - quotaPaid;
    debt += quotaShortfall;

    weeks.push({
      week,
      goalPayment: core.G.weeklyGoal,
      expectedCashBeforeQuota: cashBeforeQuota,
      quotaPaid,
      quotaShortfall,
      expectedCashAfterQuota: Math.round(cash),
      expectedDebtAfterQuota: Math.round(debt),
      goalCoverage: Number((cashBeforeQuota / core.G.weeklyGoal).toFixed(3)),
      opened,
      freeSamples: newSamples.map((pack) => pack.id),
      unlockedCashPacks: stats,
      daily,
    });
  }

  console.log(
    JSON.stringify(
      {
        scope: `${dailyLead ? `${dailyLead} daily lead assumed every day; ` : "neutral "}real-engine expected route; 200 deterministic rolls per penny pack; excludes contracts, market, items, industry, crew, and Drafts`,
        requestedWeek,
        welcomeCents,
        startingCash: STARTING_CASH,
        weeks,
      },
      null,
      2,
    ),
  );
  dom.window.close();
}

run();
