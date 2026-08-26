/** Covers the engine-compat modules that are consumed outside a browser. */
const {
  SeededRNG,
  SeededStream,
  fnv1a,
} = require("../game/engine-compat/seededRng");
const {
  computeStageCosts,
  resolveCurrentStage,
} = require("koz-engine-lib/Economy/stagedAcquisition");
const collectionModel = require("../game/engine-compat/collectionModel");
const { SchemaRegistry } = require("koz-engine-lib/SaveLoad/schemaRegistry");

describe("engine primitives", () => {
  test("SeededStream produces deterministic random, integer, pick, and shuffle results", () => {
    const a = new SeededStream(12345);
    const b = new SeededStream(12345);

    expect(Array.from({ length: 5 }, () => a.random())).toEqual(
      Array.from({ length: 5 }, () => b.random()),
    );
    expect(new SeededStream(9).int(1, 3)).toBeGreaterThanOrEqual(1);
    expect(new SeededStream(9).int(1, 3)).toBeLessThanOrEqual(3);
    expect(new SeededStream(42).pick(["a", "b", "c"])).toBe(
      new SeededStream(42).pick(["a", "b", "c"]),
    );
    expect(new SeededStream(77).shuffle([1, 2, 3, 4])).toEqual(
      new SeededStream(77).shuffle([1, 2, 3, 4]),
    );
  });

  test("nearby seeds diverge on the very first random()", () => {
    // Regression: SeededStream used the raw seed as xorshift32 state, which does
    // not diffuse in one round — seeds 1,2,3... all returned ~0.9640 on their
    // first call. Callers that build a stream and take a single value (roll
    // targets, slot indices) got a near-constant instead of a random number.
    const firsts = Array.from({ length: 32 }, (_, i) =>
      new SeededStream(i + 1).random(),
    );

    // With a real avalanche mix these spread across the unit interval.
    expect(Math.max(...firsts) - Math.min(...firsts)).toBeGreaterThan(0.5);
    expect(new Set(firsts.map((v) => Math.floor(v * 10))).size).toBeGreaterThan(
      4,
    );
  });

  test("first-value int() is not pinned to one bucket across seeds", () => {
    const slots = Array.from({ length: 32 }, (_, i) =>
      new SeededStream(i + 1).int(0, 49),
    );
    expect(new Set(slots).size).toBeGreaterThan(5);
  });

  test("an explicitly restored state is used verbatim, so saves still resume", () => {
    // Only a seed-derived state is mixed; a persisted state must not be remixed
    // or every in-flight run would jump to a different sequence on load.
    const live = new SeededStream(4242);
    live.random();
    live.random();
    const snapshot = live.getState ? live.getState() : live._state;

    const resumed = new SeededStream(4242, snapshot);
    const alsoResumed = new SeededStream(4242, snapshot);
    expect(resumed.random()).toBe(alsoResumed.random());
  });

  test("SeededRNG isolates named streams and can restore state", () => {
    SeededRNG.startRun(8675309, { installGlobalMathRandom: false });
    const first = SeededRNG.stream("rolls").random();
    const saved = SeededRNG.getState();
    const second = SeededRNG.stream("rolls").random();

    SeededRNG.setState(saved);

    expect(SeededRNG.stream("rolls").random()).toBe(second);
    expect(SeededRNG.stream("market").random()).not.toBe(first);
    expect(fnv1a("raymond")).toBe(fnv1a("raymond"));
  });

  test("staged acquisition computes bounded costs and current stage", () => {
    expect(
      computeStageCosts({
        baseValue: 100,
        stages: [
          { key: "one", ratio: 1 },
          { key: "two", ratio: 3, max: 250 },
          { key: "floor", ratio: 0.1, min: 25 },
        ],
      }),
    ).toEqual({ one: 100, two: 250, floor: 25 });

    expect(
      resolveCurrentStage({ stages: ["a", "b", "c"], completedKeys: ["a"] }),
    ).toEqual({
      key: "b",
      index: 1,
      completedCount: 1,
      total: 3,
    });
    expect(
      resolveCurrentStage({ stages: ["a"], completedKeys: ["a"] }).key,
    ).toBe("complete");
  });

  test("collection model normalizes, counts, checks, and applies deltas", () => {
    const collection = collectionModel.normalizeCollection({
      ownerId: " player ",
      entries: [
        { cardId: "1909-S", count: 2 },
        { id: "1914-D", quantity: 1 },
      ],
    });

    expect(collectionModel.count(collection, "1909-S")).toBe(2);
    expect(collectionModel.hasCards(collection, [{ id: "1914-D" }])).toBe(true);

    const next = collectionModel.applyDelta(collection, [
      { cardId: "1909-S", count: -1 },
      { cardId: "1922", count: 4 },
    ]);

    expect(next.cards).toMatchObject({ "1909-s": 1, 1922: 4 });
  });

  test("schema registry rejects invalid registrations and lists valid schemas", () => {
    const registry = new SchemaRegistry();
    expect(() => registry.register("", {})).toThrow("Schema name is required");
    expect(() => registry.register("save", null)).toThrow(
      "Schema definition is required",
    );

    registry.register("save", { version: 1 });

    expect(registry.has("save")).toBe(true);
    expect(registry.get("save")).toEqual({ version: 1 });
    expect(registry.list()).toEqual(["save"]);
  });
});
