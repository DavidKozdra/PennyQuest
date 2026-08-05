/**
 * @jest-environment jsdom
 */
"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const ROOT = join(__dirname, "..");

describe("Koz browser bridge", () => {
  test("boots from embedded module source without making an XMLHttpRequest", () => {
    const bridgeSource = readFileSync(
      join(ROOT, "Koz_Engine_Lib/Core/koz-engine.global.js"),
      "utf8"
    );
    const modulePath = "Koz_Engine_Lib/World/seededRng.js";
    const moduleSource = readFileSync(join(ROOT, modulePath), "utf8");
    const OriginalXHR = window.XMLHttpRequest;

    window.KOZ_MODULES = ["World.seededRng"];
    window.KOZ_AUTO_INIT = false;
    window.KOZ_EMBEDDED_MODULES = { [modulePath]: moduleSource };
    window.XMLHttpRequest = class ForbiddenXMLHttpRequest {
      constructor() {
        throw new Error("embedded modules must not use the network loader");
      }
    };

    try {
      window.eval(bridgeSource);

      expect(typeof window.KozEngine.World.seededRng.SeededStream).toBe("function");
      expect(window.KOZ_EMBEDDED_MODULES).toBeUndefined();
    } finally {
      window.XMLHttpRequest = OriginalXHR;
      delete window.KOZ_MODULES;
      delete window.KOZ_AUTO_INIT;
      delete window.KOZ_EMBEDDED_MODULES;
      delete window.KozEngine;
      delete window.Koz;
    }
  });
});
