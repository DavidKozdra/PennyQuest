#!/usr/bin/env node
"use strict";

// Deterministic scale audit against the shipped game bundle. Unlike the route
// simulator, this report isolates each pack at its unlock week and compares
// its real generated payout with the economy metadata used by crew projections.

const { JSDOM } = require("jsdom");

const samples = Math.max(100, Math.floor(Number(process.argv[2]) || 1000));
const requestedPack = String(process.argv[3] || "");

function installDom() {
  const dom = new JSDOM("<!doctype html>", { url: "http://localhost" });
  Object.assign(global, {
    window: dom.window,
    document: dom.window.document,
    localStorage: dom.window.localStorage,
    innerWidth: 1280,
    innerHeight: 900,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    Audio: function AudioStub() {
      this.addEventListener = () => {};
      this.play = () => Promise.resolve();
      this.pause = () => {};
    },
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

function percentile(values, ratio) {
  const ordered = [...values].sort((a, b) => a - b);
  return (
    ordered[
      Math.max(
        0,
        Math.min(ordered.length - 1, Math.floor((ordered.length - 1) * ratio)),
      )
    ] || 0
  );
}

function round(value, digits = 3) {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

function auditPack(core, key) {
  const pack = core.PACKS[key];
  core.G.week = pack.unlockWeek;
  core.G.day = 1;
  core.G.hype = 1;
  core.G.marketSeason = "steady";
  core.G.runTerms = [];
  core.G.modifiers = [];
  core.G.runPerks = {};
  core.G.packMastery = {};
  core.G.packMasteryInvestments = {};
  core.G.packMasteryUpgrades = {};
  core.G.prestige = {};
  core.G.charms = {};
  core.G.dollars = [];
  core.G.wallet = [];
  core.G.weeklyGoal = core.calculateWeeklyGoal(core.G.week);
  const payouts = Array.from({ length: samples }, (_, index) =>
    core
      .generateRoll(index + 1, {}, key)
      .reduce((sum, penny) => sum + core.finalPennyValue(penny), 0),
  );
  const mean = payouts.reduce((sum, value) => sum + value, 0) / payouts.length;
  const cost = core.packCost(key);
  const cashComparable = core.packCurrency(key) === "cash";
  const actualRatio = cashComparable ? mean / Math.max(1, cost) : null;
  const declaredRatio = Number(pack.expectedReturnRatio) || 1;
  const opensPerWeek = Math.floor(
    (core.ENERGY_MAX * 7) / Math.max(1, core.packEnergyCost(key)),
  );
  return {
    id: key,
    unlockWeek: pack.unlockWeek,
    cost,
    mean: Math.round(mean),
    p10: percentile(payouts, 0.1),
    median: percentile(payouts, 0.5),
    p90: percentile(payouts, 0.9),
    declaredRatio,
    actualRatio: actualRatio == null ? null : round(actualRatio),
    ratioDrift: actualRatio == null ? null : round(actualRatio - declaredRatio),
    weeklyProfitAtBaseEnergy: cashComparable
      ? Math.round((mean - cost) * opensPerWeek)
      : null,
    weeklyGoal: core.G.weeklyGoal,
  };
}

function run() {
  const dom = installDom();
  const { bootGame } = require("../tests/helpers/boot-game");
  const core = bootGame();
  const packKeys =
    requestedPack && core.PACKS[requestedPack]
      ? [requestedPack]
      : Object.keys(core.PACKS);
  const packs = packKeys.map((key) => auditPack(core, key));

  core.G.week = 10;
  core.G.runTerms = [];
  core.G.modifiers = [];
  core.G.prestige = {};
  const baseGoal = core.calculateWeeklyGoal(10);
  core.G.prestige.raymondCredit = 10;
  const discountedGoal = core.calculateWeeklyGoal(10);

  const report = {
    samplesPerPack: samples,
    packs,
    scaleChecks: {
      week10Goal: baseGoal,
      week10GoalWithMaxRaymondCredit: discountedGoal,
      goalDiscountEffective: discountedGoal < baseGoal,
      firstPrinterCost: core.printerCost(0),
      firstPrinterDailyIncome: core.printerPenniesPerPrinter(0) * 3,
      firstFactoryCost: core.factoryCost(0),
      firstFactoryDailyIncome: core.factoryDailyIncome(1, 0),
    },
  };
  console.log(JSON.stringify(report, null, 2));
  dom.window.close();
  process.exit(0);
}

run();
