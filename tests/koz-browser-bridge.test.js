/**
 * @jest-environment jsdom
 */
"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const ROOT = join(__dirname, "..");

describe("Koz browser bundle", () => {
  test("publishes the installed package contract without making an XMLHttpRequest", () => {
    const bundleSource = readFileSync(join(ROOT, "koz-engine.js"), "utf8");
    const OriginalXHR = window.XMLHttpRequest;

    window.XMLHttpRequest = class ForbiddenXMLHttpRequest {
      constructor() {
        throw new Error(
          "the engine bundle must not use a runtime network loader",
        );
      }
    };

    try {
      window.eval(bundleSource);

      expect(window.KozEngine.packageVersion).toBe("0.1.0");
      expect(
        typeof window.KozEngine.Core.gameStateManager.GameStateManager,
      ).toBe("function");
      expect(typeof window.KozEngine.World.seededRng.SeededStream).toBe(
        "function",
      );
      expect(typeof window.KozEngine.Card.collectionModel.applyDelta).toBe(
        "function",
      );
    } finally {
      window.XMLHttpRequest = OriginalXHR;
      delete window.KozEngine;
    }
  });
});
