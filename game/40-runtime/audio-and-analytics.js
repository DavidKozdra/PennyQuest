// -------------------------------------------------------------------------
// Audio registry and privacy-preserving analytics
// -------------------------------------------------------------------------
const sounds = createSoundRegistry();
sounds.register("pop", {
  path: "synth:pop",
  volume: 0.22,
  meta: { seq: [[820, 0.12, "square", 0]] },
});
sounds.register("stamp", {
  path: "synth:stamp",
  volume: 0.3,
  meta: { seq: [[180, 0.18, "sawtooth", 0]] },
});
sounds.register("thud", {
  path: "synth:thud",
  volume: 0.35,
  meta: { seq: [[90, 0.35, "triangle", 0]] },
});
sounds.register("buy", {
  path: "synth:buy",
  volume: 0.2,
  meta: { seq: [[300, 0.12, "sine", 0]] },
});
sounds.register("cash", {
  path: "synth:cash",
  volume: 0.18,
  meta: { seq: [[1200, 0.18, "triangle", 0]] },
});
sounds.register("tick", {
  path: "synth:tick",
  volume: 0.05,
  meta: { seq: [[1400, 0.03, "square", 0]] },
});
sounds.register("crack", {
  path: "synth:crack",
  volume: 0.3,
  meta: {
    seq: [
      [240, 0.08, "square", 0],
      [130, 0.16, "sawtooth", 60],
    ],
  },
});
sounds.register("win", {
  path: "synth:win",
  volume: 0.25,
  meta: {
    seq: [
      [440, 0.2, "square", 0],
      [660, 0.2, "square", 90],
      [880, 0.35, "square", 180],
    ],
  },
});
sounds.register("jackpot", {
  path: "synth:jackpot",
  volume: 0.26,
  meta: {
    seq: [
      [523, 0.15, "square", 0],
      [659, 0.15, "square", 80],
      [784, 0.15, "square", 160],
      [1047, 0.4, "square", 240],
    ],
  },
});

let audioCtx = null;
const audioWarning = (label, error) => {
  if (typeof console !== "undefined" && typeof console.warn === "function") {
    console.warn(`[Penny Quest audio] ${label}`, error);
  }
};
function ensureAudio() {
  const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextCtor) return null;
  if (!audioCtx) audioCtx = new AudioContextCtor();
  return audioCtx;
}
function resumeAudio() {
  try {
    const ctx = ensureAudio();
    if (!ctx || ctx.state !== "suspended") return Promise.resolve(ctx);
    const resumed = ctx.resume();
    return resumed && typeof resumed.then === "function"
      ? resumed.then(() => ctx)
      : Promise.resolve(ctx);
  } catch (error) {
    audioWarning("Unable to start sound effects.", error);
    return Promise.reject(error);
  }
}
function play(id) {
  if (G.settings.muteSfx) return;
  if ((G.settings.volume ?? 0.2) <= 0) return;
  const def = sounds.get(id);
  if (!def) return;
  resumeAudio()
    .then((ctx) => {
      if (!ctx) return;
      for (const [freq, dur, wave, delayMs] of def.meta.seq) {
        setTimeout(() => {
          try {
            const osc = ctx.createOscillator(),
              gain = ctx.createGain();
            osc.type = wave;
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(
              def.volume * (G.settings.volume ?? 0.2),
              ctx.currentTime,
            );
            gain.gain.exponentialRampToValueAtTime(
              0.0001,
              ctx.currentTime + dur,
            );
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + dur);
          } catch (error) {
            audioWarning(`Unable to play “${id}”.`, error);
          }
        }, delayMs);
      }
    })
    .catch(() => {});
}

// -------------------------------------------------------------------------
// Cutscene music — plain looping HTMLAudioElement, separate from the
// synthesized SFX above since it plays a real file over minutes, not a
// procedural blip. One handle at a time: starting a new track stops
// whatever cutscene music was already playing.
let cutsceneMusic = null;
let cutsceneMusicBaseVolume = 0.5;
// jsdom (the Jest DOM) ships a stub HTMLMediaElement whose play() always
// logs "not implemented" and rejects, so skip real playback under it.
const isJsdom =
  typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent || "");
function requestMusicPlayback() {
  if (
    !cutsceneMusic ||
    G.settings.muteMusic ||
    (G.settings.musicVolume ?? 0.2) <= 0
  )
    return Promise.resolve();
  try {
    const started = cutsceneMusic.play();
    if (started && typeof started.catch === "function") {
      return started.catch((error) => {
        audioWarning(
          "Music playback was blocked; waiting for player input.",
          error,
        );
        throw error;
      });
    }
    return Promise.resolve();
  } catch (error) {
    audioWarning("Unable to start music.", error);
    return Promise.reject(error);
  }
}
// Music has its own volume/mute pair, independent of SFX (muteSfx/volume),
// so muting one doesn't silence the other. See applyMusicVolume() for how a
// track already playing picks up a slider change without restarting.
function playCutsceneMusic(
  src,
  { loop = true, volume = 0.5, onEnded = null } = {},
) {
  if (isJsdom) return;
  try {
    if (cutsceneMusic) {
      cutsceneMusic.pause();
      cutsceneMusic.currentTime = 0;
    }
    cutsceneMusic = new Audio(src);
    cutsceneMusic.loop = loop;
    if (typeof onEnded === "function") {
      const activeTrack = cutsceneMusic;
      activeTrack.addEventListener(
        "ended",
        () => {
          if (cutsceneMusic === activeTrack) onEnded();
        },
        { once: true },
      );
    }
    cutsceneMusicBaseVolume = volume;
    cutsceneMusic.volume = Math.max(
      0,
      Math.min(1, cutsceneMusicBaseVolume * (G.settings.musicVolume ?? 0.2)),
    );
    if (G.settings.muteMusic) return;
    requestMusicPlayback().catch(() => {});
  } catch (error) {
    audioWarning("Unable to load music.", error);
  }
}
function stopCutsceneMusic() {
  if (!cutsceneMusic) return;
  try {
    cutsceneMusic.pause();
    cutsceneMusic.currentTime = 0;
  } catch (_e) {}
  cutsceneMusic = null;
}
// Called from the settings screen so dragging the music slider or toggling
// mute takes effect on the track already playing, not just the next one.
function applyMusicVolume() {
  if (!cutsceneMusic) return;
  try {
    cutsceneMusic.volume = Math.max(
      0,
      Math.min(1, cutsceneMusicBaseVolume * (G.settings.musicVolume ?? 0.2)),
    );
    if (G.settings.muteMusic) cutsceneMusic.pause();
    else if (cutsceneMusic.paused) requestMusicPlayback().catch(() => {});
  } catch (error) {
    audioWarning("Unable to update music playback.", error);
  }
}

// Browsers require media and Web Audio to begin inside a player gesture.
// The menu's initial music request happens during boot, so retry it here and
// resume the synth context before the gesture is released.
function unlockAudio() {
  const contextReady = resumeAudio();
  const musicReady = requestMusicPlayback();
  Promise.allSettled([contextReady, musicReady]).then(() => {
    const sfxReady = !audioCtx || audioCtx.state !== "suspended";
    const musicReadyNow =
      !cutsceneMusic ||
      G.settings.muteMusic ||
      (G.settings.musicVolume ?? 0.2) <= 0 ||
      !cutsceneMusic.paused;
    if (sfxReady && musicReadyNow) {
      document.removeEventListener("pointerdown", unlockAudio, true);
      document.removeEventListener("keydown", unlockAudio, true);
    }
  });
}
if (!isJsdom) {
  document.addEventListener("pointerdown", unlockAudio, true);
  document.addEventListener("keydown", unlockAudio, true);
}

// -------------------------------------------------------------------------
// Analytics — provider-agnostic, privacy-first, non-blocking.
//
// track(name, props) is called from a handful of funnel points (first crack,
// first big find, day/week end, run reset, session start). Events are only
// ever sent if window.PQ_ANALYTICS_URL is set AND the player hasn't opted out
// (G.settings.analyticsOptOut). Until an endpoint is configured this is a
// no-op beyond a tiny in-memory ring buffer, so nothing leaves the device and
// there is no third-party dependency. Point PQ_ANALYTICS_URL at Cloudflare Web
// Analytics, Plausible, or our own Worker later — call sites don't change.
// No cookies, no PII: we send an anonymous per-install id and event props only.
// -------------------------------------------------------------------------
const analytics = (() => {
  const recent = [];
  let anonId = null;
  function installId() {
    if (anonId) return anonId;
    try {
      anonId = localStorage.getItem("pq-anon-id");
      if (!anonId) {
        anonId = crypto.randomUUID
          ? crypto.randomUUID()
          : String(Date.now()) + Math.random().toString(36).slice(2);
        localStorage.setItem("pq-anon-id", anonId);
      }
    } catch (_e) {
      anonId = "anon";
    }
    return anonId;
  }
  function track(name, props) {
    const evt = { name, props: props || {}, t: Date.now() };
    recent.push(evt);
    if (recent.length > 50) recent.shift();
    try {
      const url = window.PQ_ANALYTICS_URL;
      if (!url) return; // no endpoint → local no-op
      if (G && G.settings && G.settings.analyticsOptOut) return; // respect opt-out
      const body = JSON.stringify({
        id: installId(),
        name: evt.name,
        props: evt.props,
        t: evt.t,
      });
      // Prefer sendBeacon (survives page unload); fall back to keepalive fetch.
      if (navigator.sendBeacon) navigator.sendBeacon(url, body);
      else
        fetch(url, {
          method: "POST",
          body,
          keepalive: true,
          headers: { "Content-Type": "application/json" },
        }).catch(() => {});
    } catch (_e) {
      /* analytics must never break the game */
    }
  }
  return { track, recent };
})();
function track(name, props) {
  analytics.track(name, props);
}
