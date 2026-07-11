/** @jest-environment jsdom */
"use strict";
const { bootGame } = require("./helpers/boot-game");

test("does the skip button survive typing?", () => {
  const core = bootGame();
  core.startOverAfterLoss();

  const buttons = document.querySelector("#intro-buttons");
  const skip = () => document.querySelector("#intro-skip");

  // Watch the skip button's identity across re-renders. renderIntro() runs on
  // every tw.onChange, and the typewriter emits one per revealed character.
  let rebuilds = 0;
  let last = skip();
  const obs = new window.MutationObserver(() => {
    const now = skip();
    if (now !== last) { rebuilds += 1; last = now; }
  });
  obs.observe(buttons, { childList: true });

  const first = skip();
  console.log("skip present at start:", !!first);

  // Force the re-render path the typewriter drives: any onChange re-runs renderIntro.
  // Simulate a line typing out by advancing the dialogue's own change emission.
  for (let i = 0; i < 10; i += 1) core.gsm.setState("intro"); // re-enter -> show() -> renderIntro()

  console.log("skip node replaced?", skip() !== first);
  console.log("old node still attached?", document.contains(first));

  // The decisive check: a press interrupted by a re-render produces NO click.
  let clicks = 0;
  const target = skip();
  target.addEventListener("click", () => { clicks += 1; });
  target.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true }));
  core.gsm.setState("shop"); core.gsm.setState("intro"); // re-render mid-press
  const replacement = skip();
  replacement.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true }));
  console.log("clicks landed on the node the user pressed:", clicks);
  console.log("pressed node === node under cursor at mouseup:", target === replacement);
});
