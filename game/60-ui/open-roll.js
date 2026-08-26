// ---- OPEN screen ----
let stampTimer = null,
  valueAnimToken = 0,
  advanceTimer = null;
// Hot-streak combo: pure juice, no economy impact. Counts consecutive "good"
// reveals (Mint/Mid grade, key, red, or a non-bad mark) within the roll
// currently on the table. A single flat/bad pull resets it to zero. Session
// state only — never saved, never touches penny value.
let comboCount = 0;
screensCtl.registerScreen("open", {
  validStates: ["open"],
  create() {
    const s = makeScreen(screensRoot);
    s.el.innerHTML = `
        <div class="table-bg" style="min-height:72vh;padding:0.875rem;position:relative;overflow:hidden;">
          <div id="open-empty" style="max-width:35rem;margin:3.75rem auto;text-align:center;display:none;">
            <div id="open-empty-title" style="font-family:'Press Start 2P';font-size:0.875rem;margin-bottom:0.875rem;color:#1a0f08;"></div>
            <button id="btn-go-counter" style="background:var(--accent);color:white;"></button>
          </div>

          <div id="open-crack" style="display:none;text-align:center;padding:2.5rem 0;">
            <div id="crack-title" class="crack-wave"></div>
            <canvas id="crack-sprite" width="384" height="264" role="img" style="width:24rem;height:16.5rem;max-width:92vw;"></canvas>
          </div>

          <div id="open-active" style="max-width:56.25rem;margin:0 auto;position:relative;display:none;">
            <div style="display:flex;justify-content:center;align-items:center;gap:0.5rem;margin-bottom:0.625rem;flex-wrap:wrap;">
              <div id="open-roll-chip" class="roll-rect open-roll-chip"></div>
              <div id="combo-badge" class="combo-badge" style="display:none;"></div>
            </div>
            <div id="raymond-inspection" class="raymond-inspection" aria-live="polite">
              <div class="raymond-inspection-portrait">${pixelIcon("raymond", 2.5)}</div>
              <div class="raymond-inspection-copy">
                <span id="raymond-inspection-kicker"></span>
                <strong id="raymond-inspection-line"></strong>
              </div>
            </div>
            <div class="paper-bg pixel-border cards-3d" style="display:flex;gap:1.125rem;padding:1rem;flex-wrap:wrap;position:relative;min-height:20rem;">
              <div style="display:flex;flex-direction:column;align-items:center;gap:0.625rem;min-width:12.5rem;flex:0 0 auto;">
                <div class="pcard" id="pcard">
                  <div class="holo"></div>
                  <div class="penny-circle" id="penny-face"></div>
                  <div class="shine"></div>
                  <div id="key-badge" style="display:none;position:absolute;top:-0.375rem;right:-0.375rem;background:var(--accent);color:white;font-family:'Press Start 2P';font-size:0.4375rem;padding:0.25rem 0.375rem;border:0.125rem solid #000;"></div>
                </div>
                <div id="base-line" style="font-family:'Press Start 2P';font-size:0.5rem;background:#1a0f08;color:white;padding:0.375rem 0.5rem;"></div>
                <div id="gold-line" style="display:none;font-family:'Press Start 2P';font-size:0.6875rem;color:var(--accent);animation:casinoPop 400ms ease-out;"></div>
                <div id="sad-line" style="display:none;font-family:'VT323';font-size:1.25rem;color:#8d5a2b;"></div>
              </div>

              <div style="flex:1;min-width:16.25rem;color:#1a0f08;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.625rem;flex-wrap:wrap;">
                  <div>
                    <div id="p-year" style="font-family:'Press Start 2P';font-size:1.375rem;line-height:1.1;"></div>
                    <div id="p-mintline" style="font-family:'VT323';font-size:1.125rem;color:#5a2a0f;"></div>
                  </div>
                  <div id="p-sofar" style="font-family:'Press Start 2P';font-size:0.625rem;background:#1a0f08;color:white;padding:0.375rem 0.5rem;"></div>
                </div>
                <div style="margin-top:0.75rem;display:grid;grid-template-columns:1fr;gap:0.5rem;">
                  <div class="pixel-border" style="background:#fff;padding:0.5rem;position:relative;overflow:hidden;">
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                      <span id="open-grade-label" style="font-family:'Press Start 2P';font-size:0.5625rem;"></span>
                      <span id="p-grademult" style="font-family:'Press Start 2P';font-size:0.5625rem;color:#fff;background:#1a0f08;padding:0.125rem 0.375rem;"></span>
                    </div>
                    <div style="display:flex;align-items:center;gap:0.625rem;margin-top:0.375rem;position:relative;height:1.75rem;">
                      <span id="p-gradename" style="font-family:'VT323';font-size:1.375rem;"></span>
                      <span id="p-stamp" style="display:none;font-family:'Press Start 2P';font-size:0.6875rem;color:white;background:#1a0f08;padding:0.25rem 0.5rem;transform:rotate(-12deg);animation:stampSlam 220ms ease-out;position:absolute;left:8.125rem;top:-0.125rem;"></span>
                    </div>
                    <div id="p-gradeflavor" style="font-family:'VT323';font-size:1rem;opacity:.8;margin-top:0.25rem;"></div>
                  </div>
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;">
                    <div class="pixel-border" style="background:#fff;padding:0.5rem;">
                      <div id="open-marks-label" style="font-family:'Press Start 2P';font-size:0.5rem;"></div>
                      <div id="p-error" style="font-family:'VT323';font-size:1.125rem;margin-top:0.25rem;"></div>
                    </div>
                    <div class="pixel-border" style="background:#fff;padding:0.5rem;">
                      <div id="open-auth-label" style="font-family:'Press Start 2P';font-size:0.5rem;"></div>
                      <div id="p-auth" style="font-family:'VT323';font-size:1rem;margin-top:0.25rem;line-height:1.1;"></div>
                    </div>
                  </div>
                  <div class="pixel-border" style="background:#fff;padding:0.5rem;">
                    <div style="display:flex;justify-content:space-between;">
                      <span id="open-market-label" style="font-family:'Press Start 2P';font-size:0.5rem;"></span>
                      <span id="p-demandnum" style="font-family:'Press Start 2P';font-size:0.5rem;"></span>
                    </div>
                    <div class="demand-bar" style="margin-top:0.375rem;"><div id="p-demandfill" class="demand-fill"></div></div>
                  </div>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:0.625rem;flex-wrap:wrap;margin-top:0.25rem;">
                    <div style="font-family:'Press Start 2P';font-size:0.625rem;display:flex;align-items:baseline;gap:0.5rem;flex-wrap:wrap;">
                      <span id="open-value-label" style="opacity:.7;"></span>
                      <span id="p-final" style="font-size:1.75rem;"></span>
                      <span id="p-jackpot" style="display:none;font-size:0.625rem;background:var(--accent);color:white;padding:0.125rem 0.375rem;"></span>
                    </div>
                    <div style="display:flex;gap:0.5rem;">
                      <button id="btn-princess-mark" style="display:none;background:#ff8fcb;color:#1a0f08;"></button>
                      <button id="btn-keep" style="background:var(--mint);min-width:5.625rem;"></button>
                      <button id="btn-collect-all" style="background:var(--copper);color:white;"></button>
                      <button id="btn-open-endday" style="display:none;background:#1a0f08;color:#f4e4bc;"></button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="tally" id="live-tally"></div>
          </div>
        </div>`;
    s.el
      .querySelector("#btn-go-counter")
      .addEventListener("click", () => gsm.setState("counter"));
    s.el.querySelector("#btn-keep").addEventListener("click", keepCurrent);
    s.el
      .querySelector("#btn-collect-all")
      .addEventListener("click", collectAllAndContinue);
    s.el
      .querySelector("#btn-princess-mark")
      .addEventListener("click", showPrincessMarkPicker);
    // Collect the rest of the roll, skip the summary modal entirely, end the day.
    s.el.querySelector("#btn-open-endday").addEventListener("click", () => {
      if (G.openRoll && G.openRoll.phase === "reveal")
        collectAllAndContinue(false, { forEndDay: true });
      requestEndDay();
    });
    attachTilt(s.el.querySelector("#pcard"));
    return s;
  },
  show() {
    renderOpen();
  },
  hide() {
    clearTimeout(advanceTimer);
    clearTimeout(stampTimer);
  },
});

function openEls() {
  const el = screensCtl.screens.open.container.el;
  return {
    el,
    empty: el.querySelector("#open-empty"),
    crack: el.querySelector("#open-crack"),
    active: el.querySelector("#open-active"),
  };
}

function renderOpen() {
  const scr = screensCtl.screens.open;
  if (!scr || !scr.container) return;
  const { empty, crack, active } = openEls();
  const el = openEls().el;
  el.querySelector("#open-empty-title").textContent = t("open.noRoll");
  el.querySelector("#btn-go-counter").textContent = t("open.goCounter");
  el.querySelector("#crack-sprite").setAttribute(
    "aria-label",
    t("open.crackAria"),
  );
  el.querySelector("#gold-line").textContent = t("open.copperGold");
  el.querySelector("#sad-line").textContent = t("open.sadThunk");
  el.querySelector("#open-grade-label").textContent =
    t("penny.grade").toUpperCase();
  el.querySelector("#open-marks-label").textContent =
    t("penny.marks").toUpperCase();
  el.querySelector("#open-auth-label").textContent =
    t("penny.auth").toUpperCase();
  el.querySelector("#open-market-label").textContent = t("open.marketDemand");
  el.querySelector("#open-value-label").textContent = t("open.thisPenny");
  el.querySelector("#p-jackpot").textContent = t("open.jackpot");
  el.querySelector("#btn-princess-mark").textContent = t("open.princessMark");
  el.querySelector("#btn-keep").textContent = `${t("open.next")} ▶`;
  el.querySelector("#btn-collect-all").textContent =
    `${t("open.collectAll")} ▶▶`;
  el.querySelector("#btn-open-endday").innerHTML =
    `${escapeHtml(t("open.endDay"))} ${icon("moon")}`;
  const roll = G.openRoll;
  empty.style.display = !roll ? "block" : "none";
  crack.style.display = roll && roll.phase === "crack" ? "block" : "none";
  active.style.display = roll && roll.phase === "reveal" ? "block" : "none";
  if (roll && roll.phase === "crack") startCrackAnimation();
  else if (roll && roll.phase === "reveal") renderCurrentPenny();
}

// "CRACKING…" as individual letters so each can bounce on its own delay,
// producing a wave that travels across the word.
function paintCrackTitle() {
  const title = openEls().el.querySelector("#crack-title");
  const locale = currentLocale();
  if (!title || title.dataset.locale === locale) return;
  const word = t("open.cracking");
  title.innerHTML = [...word]
    .map(
      (ch, i) =>
        `<span style="animation-delay:${(i * 0.07).toFixed(2)}s;">${ch}</span>`,
    )
    .join("");
  title.dataset.locale = locale;
}

let crackPlaying = false;
function startCrackAnimation() {
  if (crackPlaying) return;
  crackPlaying = true;
  comboCount = 0;
  paintCrackTitle();
  const canvas = openEls().el.querySelector("#crack-sprite");
  const packKey = G.openRoll ? G.openRoll.pack : "standard";
  const spr = PACK_SPRITES[packKey] || PACK_SPRITES.standard;
  play("pop");
  playSprite(canvas, {
    from: 0,
    to: SPR.frames - 1,
    fps: packKey === "certified" ? 10 : packKey === "lucky" ? 16 : 13,
    sheet: getRollSheet(packKey),
    onFrame(f) {
      if (f === 4) play("crack");
      if (f === 7) {
        play("crack");
        shake();
        burstAtEl(canvas, { count: 30, color: spr.coin, speed: 200 });
        burstAtEl(canvas, { count: 12, color: spr.spark, speed: 140, size: 4 });
      }
    },
    onDone() {
      crackPlaying = false;
      if (!G.openRoll) return;
      G.openRoll.phase = "reveal";
      revealPenny(0);
      renderOpen();
    },
  });
}

// A "good" pull keeps the streak alive; anything flat or bad breaks it.
function isGoodPull(p) {
  if (p.isKey || p.isRed) return true;
  if (p.grade && (p.grade.name === "Mint" || p.grade.name === "Mid"))
    return true;
  return pennyMarks(p).some((mark) => !mark.bad);
}

function pennyRevealTier(p) {
  const value = finalPennyValue(p);
  const marks = pennyMarks(p);
  if (p.isRed) return { id: "red", label: t("open.tier.red"), rank: 5 };
  if (p.isKey && marks.some((mark) => mark.rare))
    return { id: "legendary", label: t("open.tier.legendary"), rank: 5 };
  if (p.isKey || value >= 500)
    return { id: "jackpot", label: t("open.tier.jackpot"), rank: 4 };
  if (marks.some((mark) => mark.rare) || value >= 100)
    return { id: "rare", label: t("open.tier.rare"), rank: 3 };
  if (isGoodPull(p) || value >= 25)
    return { id: "good", label: t("open.tier.good"), rank: 2 };
  if (p.value <= 1)
    return { id: "trash", label: t("open.tier.trash"), rank: 0 };
  return { id: "ordinary", label: t("open.tier.ordinary"), rank: 1 };
}

function raymondPennyReaction(p) {
  const tier = pennyRevealTier(p);
  const marks = pennyMarks(p);
  const mark =
    marks.find((entry) => entry.rare) ||
    marks.find((entry) => !entry.bad) ||
    marks[0];
  const seed =
    (Number(p.year) || 0) +
    String(p.mint || "P").charCodeAt(0) +
    Math.round(finalPennyValue(p));
  return {
    tier,
    line: t(`open.reaction.${tier.id}`, {
      index: Math.abs(seed) % 3,
      mark: mark ? errorName(mark) : "",
    }),
  };
}

function renderRaymondInspection(p) {
  const box = openEls().el.querySelector("#raymond-inspection");
  if (!box) return;
  const reaction = raymondPennyReaction(p);
  box.dataset.tier = reaction.tier.id;
  box.querySelector("#raymond-inspection-kicker").textContent =
    reaction.tier.label;
  box.querySelector("#raymond-inspection-line").textContent =
    `“${reaction.line}”`;
  box.classList.remove("arrive");
  void box.offsetWidth;
  box.classList.add("arrive");
}

function revealPenny(index) {
  const roll = G.openRoll;
  if (!roll) return;
  roll.index = index;
  G.current = roll.pennies[index];
  const payoutValue = finalPennyValue(G.current);
  comboCount = isGoodPull(G.current) ? comboCount + 1 : 0;
  const comboScale = Math.min(2.5, 1 + comboCount * 0.15);
  if (payoutValue > 60) {
    play("jackpot");
    shake();
    copperExplosion(openEls().el.querySelector("#pcard"));
  } else if (G.current.value <= 1) {
    play("thud");
  } else {
    play("pop");
    if (comboCount >= 3) {
      if (comboCount % 5 === 0) shake();
      burstAtEl(openEls().el.querySelector("#pcard"), {
        count: Math.round(10 * comboScale),
        color: "#ffd700",
        speed: 130 * comboScale,
        size: 11,
        glyph: "¢",
      });
    }
  }
  renderComboBadge();
  renderCurrentPenny();
}

function renderComboBadge() {
  const badge = openEls().el.querySelector("#combo-badge");
  if (!badge) return;
  if (comboCount < 3) {
    badge.style.display = "none";
    return;
  }
  badge.style.display = "inline-block";
  badge.textContent = t("open.streak", { count: comboCount });
  badge.style.animation = "none";
  void badge.offsetWidth;
  badge.style.animation = "casinoPop 320ms ease-out";
}

function usePrincessDollarMark(markValue) {
  const roll = G.openRoll;
  if (
    !roll ||
    roll.phase !== "reveal" ||
    !G.current ||
    roll.princessUsed ||
    !hasWalletDollar("princess")
  )
    return false;
  const mark = markDefinition(markValue);
  if (!mark) return false;
  const options = princessDollarOptions(roll);
  if (!options.includes(mark.name)) return false;
  if (!addPennyMark(G.current, mark)) return false;
  roll.princessUsed = true;
  balanceSmudgeRoll(roll.pennies);
  play("win");
  toast(t("open.princessAdded", { mark: errorName(mark) }));
  scheduleSave();
  renderCurrentPenny();
  return true;
}

function princessDollarOptions(roll = G.openRoll) {
  if (!roll) return [];
  const current =
    roll === G.openRoll && G.current
      ? G.current
      : Array.isArray(roll.pennies)
        ? roll.pennies[roll.index || 0]
        : null;
  const owned = new Set(markNames(current));
  const saved = Array.isArray(roll.princessOptions)
    ? [
        ...new Set(
          roll.princessOptions
            .filter(
              (name) =>
                markDefinition(name) && !owned.has(markDefinition(name).name),
            )
            .map((name) => markDefinition(name).name),
        ),
      ]
    : [];
  const savedSet = new Set(saved);
  const pool = bonusMarkPool()
    .map((mark) => mark.name)
    .filter((name) => !owned.has(name) && !savedSet.has(name));
  const rng = new SeededStream(
    (roll.seed >>> 0) ^ fnv1a(`princess-options-${roll.index || 0}`),
  );
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(rng.random() * (index + 1));
    [pool[index], pool[swap]] = [pool[swap], pool[index]];
  }
  roll.princessOptions = [...saved, ...pool].slice(0, PRINCESS_DOLLAR_CHOICES);
  return roll.princessOptions;
}

function showPrincessMarkPicker() {
  const roll = G.openRoll;
  if (!roll || roll.princessUsed || !G.current || !hasWalletDollar("princess"))
    return;
  const options = princessDollarOptions(roll);
  if (!options.length) return;
  const wrap = document.createElement("div");
  wrap.className = "modal-wrap princess-mark-modal";
  wrap.innerHTML = `
      <div class="paper-bg pixel-border princess-mark-picker">
        <div class="princess-mark-head"><div><span>${escapeHtml(t("open.princessTitle"))}</span><h2>${escapeHtml(t("open.chooseMarks", { count: options.length }))}</h2></div><button data-princess-close aria-label="${escapeHtml(t("menu.closeTranslation"))}">×</button></div>
        <p>${escapeHtml(t("open.princessHelp", { count: options.length }))}</p>
        <div class="princess-mark-grid">${options
          .map((name) => markDefinition(name))
          .filter(Boolean)
          .map(
            (mark) =>
              `<button data-princess-mark="${escapeHtml(mark.name)}"><b>${escapeHtml(errorName(mark))}</b><small>${mark.bonus === 1 ? escapeHtml(t("open.special")) : escapeHtml(t("open.baseMultiplier", { mult: mark.bonus }))}</small></button>`,
          )
          .join("")}</div>
      </div>`;
  overlayRoot.appendChild(wrap);
  wrap
    .querySelector("[data-princess-close]")
    .addEventListener("click", () => wrap.remove());
  wrap.addEventListener("click", (event) => {
    if (event.target === wrap) {
      wrap.remove();
      return;
    }
    const button = event.target.closest("[data-princess-mark]");
    if (!button) return;
    if (usePrincessDollarMark(button.dataset.princessMark)) wrap.remove();
  });
}

function renderCurrentPenny() {
  const p = G.current,
    roll = G.openRoll;
  if (!p || !roll) return;
  const el = openEls().el;
  const finalValue = finalPennyValue(p);
  const revealTier = pennyRevealTier(p);
  renderRaymondInspection(p);
  el.dataset.revealTier = revealTier.id;

  const chip = el.querySelector("#open-roll-chip");
  const chipPack = PACKS[roll.pack] || PACKS.standard;
  // The pack gradient is the chip's identity, but every pack has a light stop,
  // so white text directly on it is unreadable. Put the label on a dark inset
  // plate instead: the gradient becomes a frame, contrast is guaranteed.
  chip.innerHTML = `<span class="chip-plate"></span>`;
  chip.querySelector(".chip-plate").textContent = t("open.pennyProgress", {
    pack: packName(roll.pack),
    current: roll.index + 1,
    total: roll.pennies.length,
  });
  chip.style.background = `linear-gradient(135deg, ${chipPack.colors[0]}, ${chipPack.colors[1]})`;
  const face = el.querySelector("#penny-face");
  face.innerHTML = `<div style="transform:rotate(-8deg);">
        <div>${escapeHtml(p.year)}</div>
        <div style="font-size:1rem;margin-top:0.25rem;">${escapeHtml(p.mint || "•")}</div>
        <div style="font-size:0.4375rem;margin-top:0.375rem;opacity:.8;">${escapeHtml(t("open.oneCent"))}</div>
      </div>`;
  face.style.animation = "none";
  void face.offsetWidth;
  face.style.animation =
    p.value <= 1
      ? "thud 260ms ease-out"
      : "popIn 420ms cubic-bezier(.2,1.5,.6,1)";
  face.style.background = p.isRed
    ? "radial-gradient(circle at 30% 30%, #ff9a8a 0%, #cc3322 40%, #661111 100%)"
    : "";
  el.querySelector("#pcard").classList.toggle(
    "rare",
    p.isKey || p.isRed || finalValue > 60,
  );
  el.querySelector("#pcard").dataset.tier = revealTier.id;
  const badge = el.querySelector("#key-badge");
  badge.style.display = p.isKey || p.isRed ? "block" : "none";
  badge.textContent = p.isRed ? t("open.red") : t("open.key");
  el.querySelector("#base-line").textContent = t("open.baseRare", {
    base: p.base,
    rarity: p.rarityMod.toFixed(1),
  });
  el.querySelector("#gold-line").style.display =
    finalValue > 60 ? "block" : "none";
  el.querySelector("#sad-line").style.display = p.value <= 1 ? "block" : "none";

  el.querySelector("#p-year").textContent = p.year;
  el.querySelector("#p-mintline").textContent = t("open.mintLine", {
    mint: p.mint || t("open.philly"),
    metal: p.isCopper ? t("open.copper") : t("open.zinc"),
  });
  el.querySelector("#p-sofar").textContent = t("open.rollTotal", {
    amount: fmt$(roll.collectedCents),
  });
  el.querySelector("#p-grademult").textContent = `${p.grade.mult}x`;
  el.querySelector("#p-gradename").textContent = gradeName(p.grade);
  el.querySelector("#p-gradeflavor").textContent = gradeFlavor(p.grade);
  const err = el.querySelector("#p-error");
  const marks = pennyMarks(p);
  err.textContent = marks.length
    ? marks
        .map(
          (mark) =>
            `${errorName(mark)}${mark.bonus !== 1 ? ` (${mark.bonus}x)` : ""}`,
        )
        .join(" · ")
    : t("error.None");
  err.style.color = marks.some((mark) => mark.bad)
    ? "#a05a00"
    : marks.some((mark) => mark.rare)
      ? "#7a00ff"
      : "#1a0f08";
  err.style.animation =
    marks.length && marks.some((mark) => !mark.bad)
      ? "glitch 0.4s steps(2) infinite"
      : "";
  el.querySelector("#p-auth").innerHTML =
    `${escapeHtml(authName(p.authenticator))} <span style="font-family:'Press Start 2P';font-size:0.5rem;">×${p.authenticator.mult}</span>`;
  el.querySelector("#p-demandnum").textContent = t("open.demandLine", {
    demand: p.marketDemand.toFixed(2),
    hype: G.hype.toFixed(2),
    red: redPennyValueMult().toFixed(2),
  });
  el.querySelector("#p-demandfill").style.width =
    `${Math.min(100, (p.marketDemand / 1.85) * 100)}%`;

  // stamp slam (delayed, with sound)
  const stamp = el.querySelector("#p-stamp");
  stamp.style.display = "none";
  clearTimeout(stampTimer);
  stampTimer = setTimeout(() => {
    stamp.textContent = gradeName(p.grade).toUpperCase();
    stamp.style.border = `0.1875rem solid ${p.grade.color}`;
    stamp.style.background =
      p.grade.color === "#ff4444" ? "#ff4444" : "#1a0f08";
    stamp.style.display = "inline-block";
    play("stamp");
  }, 300);

  // count-up value animation
  const finalEl = el.querySelector("#p-final");
  finalEl.style.color = finalValue > 60 ? "var(--accent)" : "#1a0f08";
  el.querySelector("#p-jackpot").style.display =
    finalValue > 100 ? "inline-block" : "none";
  const token = ++valueAnimToken;
  const t0 = performance.now(),
    dur = 620;
  (function step(t) {
    if (token !== valueAnimToken) return;
    const k = Math.min(1, (t - t0) / dur);
    finalEl.textContent = fmt$(
      Math.floor((1 - Math.pow(1 - k, 3)) * finalValue),
    );
    if (k < 1) requestAnimationFrame(step);
  })(t0);

  el.querySelector("#btn-keep").disabled = false;
  const princess = el.querySelector("#btn-princess-mark");
  if (princess) {
    const available =
      hasWalletDollar("princess") &&
      !roll.princessUsed &&
      princessDollarOptions(roll).length > 0;
    princess.style.display = available ? "inline-block" : "none";
    princess.disabled = !available;
  }
  // When the player is out of energy to crack any owned pack, surface an END DAY
  // button on the card itself (to the right of collect) instead of routing them
  // through the TOO TIRED modal afterward. Collecting the current roll stays
  // free, so Next / Collect All remain active to finish it.
  const outOfEnergy = G.energy < minimumOwnedPackEnergy();
  const endBtn = el.querySelector("#btn-open-endday");
  if (endBtn) endBtn.style.display = outOfEnergy ? "inline-block" : "none";
  renderLiveTally();
}

function renderLiveTally() {
  const roll = G.openRoll;
  if (!roll) return;
  const box = openEls().el.querySelector("#live-tally");
  if (!roll.collected.length) {
    box.innerHTML = "";
    return;
  }
  const b = computeBreakdown(roll.collected);
  const parts = [];
  for (const g of GRADES) {
    // byGrade is keyed by the English identity name; only the label localizes.
    if (!b.byGrade[g.name]) continue;
    const label =
      g.name === "GOD DAMN IT GOD DAMN IT"
        ? t("grade.cursed.short")
        : gradeName(g).toUpperCase();
    parts.push(
      `<span class="t" style="border-color:${g.color}">${escapeHtml(label)} ×${b.byGrade[g.name]}</span>`,
    );
  }
  if (b.errors)
    parts.push(
      `<span class="t" style="border-color:#7a00ff">${escapeHtml(t("tally.markedPennies"))} ×${b.errors}</span>`,
    );
  if (b.keys.length)
    parts.push(
      `<span class="t" style="border-color:var(--accent)">${escapeHtml(t("tally.keys"))} ×${b.keys.length}</span>`,
    );
  box.innerHTML = parts.join("");
}

// ---- collect / advance ----
// Keep the live collection at the same size the save can hold, so the count in
// the COLLECTION tab is the count that survives a reload.
