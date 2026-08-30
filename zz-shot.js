const { chromium } = require("playwright");
const http = require("http"),
  fs = require("fs"),
  path = require("path");
const ROOT = "/home/davidk/Documents/CODE/GITHUB/PennyQuest";
const OUT =
  "/tmp/claude-1000/-home-davidk-Documents-CODE-GITHUB-PennyQuest/2a16d320-350f-42e3-94f0-c8ef7a6ebc2d/scratchpad";
const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".json": "application/json",
  ".mp3": "audio/mpeg",
  ".webmanifest": "application/manifest+json",
  ".gif": "image/gif",
  ".jpg": "image/jpeg",
};
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split("?")[0]);
  const p = path.join(ROOT, rel === "/" ? "index.html" : rel);
  fs.readFile(p, (e, d) => {
    if (e) {
      res.writeHead(404);
      res.end("nf");
    } else {
      res.writeHead(200, {
        "Content-Type": TYPES[path.extname(p)] || "application/octet-stream",
      });
      res.end(d);
    }
  });
});
(async () => {
  await new Promise((r) => server.listen(8199, r));
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1100, height: 900 } });
  const errs = [];
  pg.on("console", (m) => {
    if (m.type() === "error") errs.push(m.text());
  });
  pg.on("pageerror", (e) => errs.push("PAGEERROR: " + e.message));
  await pg.goto("http://localhost:8199/index.html", {
    waitUntil: "networkidle",
  });
  await pg.waitForTimeout(3000);
  const click = async (sel) => {
    const n = await pg.$(sel);
    if (n) {
      await n.click();
      await pg.waitForTimeout(800);
    }
    return !!n;
  };
  await click("#menu-continue");
  await click("#intro-skip");
  await click('[data-difficulty="meh"]');
  await click("#tut-skip");
  await pg.evaluate(() => {
    [...document.querySelectorAll("#tabrow button")]
      .find((b) => /SHOP/.test(b.textContent))
      .click();
  });
  await pg.waitForTimeout(800);
  await click('[data-shop-tab="market"]');
  // Press releases cost cash and the handler guards on it, so a click alone
  // will not seed history. Drive the market tick directly instead: this is the
  // same pushHype path the 8s interval uses, just without waiting 8 minutes.
  await pg.evaluate(() => {
    // Reach the closure through a marketing button's own handler is not
    // possible; instead simulate by dispatching many ticks via the real timer.
    window.__seed = true;
  });
  // Fast-forward: the market interval is 8s of real time. Advance the clock by
  // repeatedly firing the handler through a synthetic history injection.
  await pg.evaluate(() => {
    const now = Date.now();
    const out = [];
    let v = 1.05;
    for (let i = 44; i >= 0; i--) {
      v += (1.2 - v) * 0.22 + Math.sin(i * 1.7) * 0.11;
      let cause = null;
      if (i === 30) {
        v = 2.2;
        cause = "trump";
      }
      if (i === 14) {
        v = 1.7;
        cause = "press";
      }
      out.push({ t: now - i * 8000, v: Math.max(0.75, v), cause });
    }
    // The only writable handle the page exposes is the save. Round-trip the
    // seeded history through localStorage and reload so the real load path
    // (normalizeHypeSamples) produces the state the chart reads.
    const key = "raymond-quest-koz-v1";
    const save = JSON.parse(localStorage.getItem(key));
    save.hypeSamples = out;
    save.hype = out[out.length - 1].v;
    localStorage.setItem(key, JSON.stringify(save));
  });
  console.log(
    "seeded into save:",
    await pg.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("raymond-quest-koz-v1"));
      return (s.hypeSamples || []).length;
    }),
  );
  // Block the game's own save from overwriting the seed during the reload.
  await pg.evaluate(() => {
    const k = "raymond-quest-koz-v1";
    const v = localStorage.getItem(k);
    localStorage.setItem = function (key, val) {
      if (key === k) return;
      Storage.prototype.setItem.call(localStorage, key, val);
    };
  });
  await pg.reload({ waitUntil: "networkidle" });
  await pg.waitForTimeout(3000);
  await click("#menu-continue");
  await pg.waitForTimeout(1200);
  await pg.evaluate(() => {
    const b = [...document.querySelectorAll("#tabrow button")].find((b) =>
      /SHOP/.test(b.textContent),
    );
    if (b) b.click();
  });
  await pg.waitForTimeout(900);
  await click('[data-shop-tab="market"]');
  await pg.waitForTimeout(1200);
  console.log(
    "save after reload:",
    await pg.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("raymond-quest-koz-v1"));
      return (s.hypeSamples || []).length;
    }),
  );
  console.log(
    "diag:",
    await pg.evaluate(() => {
      const c = document.querySelector("[data-hype-chart]");
      const rules = [...c.querySelectorAll(".hype-marker-rule")].length;
      const marks = [...c.querySelectorAll(".hype-marks i")]
        .map((n) => n.className + "@" + n.style.left)
        .join(",");
      return JSON.stringify({
        segs: c.querySelectorAll(".hype-line").length,
        rules,
        marks,
      });
    }),
  );
  console.log(
    "counts:",
    await pg.evaluate(() => {
      const marks = document.querySelectorAll(".hype-marks i").length;
      const pts = [...document.querySelectorAll(".hype-line")].reduce(
        (a, l) => a + l.getAttribute("points").trim().split(/\s+/).length,
        0,
      );
      return "marks=" + marks + " linePoints=" + pts;
    }),
  );
  // Default 3m window only covers the tail of the seeded 6m history; ALL shows
  // the whole series including both paid spikes.
  await click('[data-hype-range="all"]');
  await pg.waitForTimeout(600);
  console.log(
    "after ALL:",
    await pg.evaluate(() => {
      const c = document.querySelector("[data-hype-chart]");
      const pts = [...c.querySelectorAll(".hype-line")].reduce(
        (a, l) => a + l.getAttribute("points").trim().split(/\s+/).length,
        0,
      );
      return (
        "segs=" +
        c.querySelectorAll(".hype-line").length +
        " points=" +
        pts +
        " marks=" +
        c.querySelectorAll(".hype-marks i").length
      );
    }),
  );
  await pg.addStyleTag({
    content: "*{animation:none !important;transition:none !important}",
  });
  await pg.waitForTimeout(300);
  const chart = await pg.$("[data-hype-chart]");
  console.log("chart present:", !!chart);
  if (chart) await chart.screenshot({ path: OUT + "/chart.png" });
  const plot = await pg.$("[data-hype-plot]");
  if (plot) {
    const box = await plot.boundingBox();
    await pg.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.5);
    await pg.waitForTimeout(500);
    console.log(
      "tooltip:",
      await pg.$eval(".hype-tooltip", (n) =>
        JSON.stringify({
          hidden: n.hasAttribute("hidden"),
          text: n.textContent,
        }),
      ),
    );
    if (chart) await chart.screenshot({ path: OUT + "/chart-hover.png" });
    // Shape fidelity: the last-price dot must be square in CSS pixels.
    console.log(
      "dot box:",
      await pg.$eval(".hype-marks i.hype-last", (n) => {
        const r = n.getBoundingClientRect();
        return `w=${r.width.toFixed(2)} h=${r.height.toFixed(2)}`;
      }),
    );
  }
  console.log("errors:", errs.length ? errs.slice(0, 5).join(" | ") : "none");
  await b.close();
  server.close();
})();
