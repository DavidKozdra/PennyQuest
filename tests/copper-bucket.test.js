/**
 * Copper Bucket away-time progression, exercised against the shipped game.
 *
 * @jest-environment jsdom
 */
"use strict";

const { bootGame } = require("./helpers/boot-game");

let core;
beforeEach(() => {
  core = bootGame();
});

describe("away earnings", () => {
  test("collects one penny per full minute at the base rate", () => {
    core.G.copperBucket.lastActiveAt = 1000;
    const before = core.G.cash;
    const result = core.collectCopperBucket(1000 + 90 * 60000);

    expect(result.pennies).toBe(90);
    expect(result.collectedPennies).toBe(3);
    // Roll charms can push live generation above the neutral baseline used to
    // scale bucket pennies, so the advertised total is a floor, not a cap.
    expect(result.collectedCents).toBeGreaterThanOrEqual(90);
    expect(core.G.cash).toBe(before + result.collectedCents);
    expect(core.G.copperBucket.lifetimeCollected).toBe(result.collectedCents);
    expect(core.G.collection.slice(0, 3)).toHaveLength(3);
    expect(
      core.G.collection
        .slice(0, 3)
        .every((penny) => penny.sourcePack === "bucket"),
    ).toBe(true);
  });

  test("caps the base bucket at four hours", () => {
    const result = core.calculateCopperBucketAccrual(0, 3 * 24 * 60 * 60000);
    expect(result.pennies).toBe(240);
    expect(result.capped).toBe(true);
  });

  test("clock reversal never removes money or creates earnings", () => {
    core.G.copperBucket.lastActiveAt = 500000;
    const before = core.G.cash;
    const result = core.collectCopperBucket(1000);
    expect(result.pennies).toBe(0);
    expect(core.G.cash).toBe(before);
  });

  test("upgrades, timestamp, and lifetime total survive a save reload", () => {
    core.G.copperBucket.upgrades.biggerBucket = 3;
    core.G.copperBucket.lastActiveAt = 1200;
    core.G.copperBucket.lifetimeCollected = 456;
    core.saveNow();
    const raw = window.localStorage.getItem("raymond-quest-koz-v1");

    const reloaded = bootGame({
      localStorage: { "raymond-quest-koz-v1": raw },
    });
    expect(reloaded.G.copperBucket.upgrades.biggerBucket).toBe(3);
    expect(reloaded.G.copperBucket.lifetimeCollected).toBe(456);
    expect(reloaded.G.copperBucket.lastActiveAt).toBe(1337);
  });
});

describe("upgrade tree", () => {
  test("rate and capacity upgrades change the bucket stats", () => {
    core.G.copperBucket.upgrades.biggerBucket = 2;
    core.G.copperBucket.upgrades.copperLid = 2;
    core.G.copperBucket.upgrades.pennyMagnet = 1;
    const stats = core.copperBucketStats();
    expect(stats.capacityMinutes).toBe(12 * 60);
    expect(stats.penniesPerMinute).toBe(2);
  });

  test("away income scales sub-linearly with the weekly quota", () => {
    core.G.week = 5;
    core.G.copperBucket.upgrades = {
      biggerBucket: 5,
      copperLid: 4,
      pennyMagnet: 3,
      nightShift: 1,
    };
    const stats = core.copperBucketStats();

    // Week five's $5,000 quota is 100× the $50 onboarding goal, so the
    // square-root bucket rate is √(500000 / 5000). The maxed 48-hour
    // bucket returns about $1,080: meaningful, but well below
    // the weekly target and increasingly smaller as quotas continue doubling.
    expect(stats.quotaScale).toBeCloseTo(Math.sqrt(500000 / 5000), 8);
    expect(stats.penniesPerMinute).toBeCloseTo(
      3.75 * Math.sqrt(500000 / 5000),
      8,
    );
    expect(stats.capacityMinutes).toBe(48 * 60);
    expect(stats.capacityPennies).toBe(108000);
  });

  test("costs escalate and purchases charge mastery points", () => {
    core.G.packMasteryPoints = 20;
    expect(core.copperBucketUpgradeCost("biggerBucket")).toBe(4);
    expect(core.buyCopperBucketUpgrade("biggerBucket")).toBe(true);
    expect(core.G.packMasteryPoints).toBe(16);
    expect(core.copperBucketUpgradeCost("biggerBucket")).toBe(8);
  });

  test("capstone remains locked until both branches are started", () => {
    expect(core.copperBucketUpgradeUnlocked("nightShift")).toBe(false);
    core.G.copperBucket.upgrades.biggerBucket = 1;
    core.G.copperBucket.upgrades.copperLid = 1;
    core.G.copperBucket.upgrades.pennyMagnet = 1;
    expect(core.copperBucketUpgradeUnlocked("nightShift")).toBe(true);
  });

  test("bucket category is reachable from the rendered mobile-first Tree", () => {
    core.gsm.setState("run");
    const button = document.querySelector('[data-tree-category="bucket"]');
    expect(button).not.toBeNull();
    button.click();
    expect(
      document.querySelector("#tree-category-panel").textContent,
    ).toContain("COPPER BUCKET");
  });
});
