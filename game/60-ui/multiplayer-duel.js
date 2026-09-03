// ---- MULTIPLAYER RAYMOND DUEL screen ----
const DUEL_API = "/api/duels";
let multiplayerDuel = {
  status: "home",
  state: null,
  code: "",
  token: "",
  picks: [],
  submitting: false,
  error: "",
};
let multiplayerDuelPoll = null;
let multiplayerDuelSocket = null;

function duelIdentity() {
  const identity = leaderboardIdentity();
  return { playerId: identity.playerId, name: identity.name };
}

function duelApiPath(path) {
  // The Worker serves both the game and its API in development and production.
  // Keeping requests same-origin also makes custom Wrangler ports work.
  return `${DUEL_API}${path}`;
}

async function duelRequest(path, options = {}) {
  const response = await fetch(duelApiPath(path), {
    ...options,
    headers: {
      accept: "application/json",
      ...(options.body ? { "content-type": "application/json" } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(data.error || "Raymond's table is unavailable.");
  return data;
}

function rememberDuel(result) {
  multiplayerDuel = {
    status: "lobby",
    state: result.state,
    code: result.state.code,
    token: result.token,
    picks: [],
    submitting: false,
    error: "",
  };
  sessionStorage.setItem(
    "pq-duel-session",
    JSON.stringify({ code: result.state.code, token: result.token }),
  );
  connectMultiplayerDuelSocket();
  scheduleMultiplayerDuelPoll();
  renderMultiplayerDuel();
}

function closeMultiplayerDuelSocket() {
  if (multiplayerDuelSocket) multiplayerDuelSocket.close(1000, "Leaving duel");
  multiplayerDuelSocket = null;
}

function connectMultiplayerDuelSocket() {
  closeMultiplayerDuelSocket();
  if (!multiplayerDuel.code || !multiplayerDuel.token) return;
  const identity = duelIdentity();
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const query = new URLSearchParams({
    playerId: identity.playerId,
    token: multiplayerDuel.token,
  });
  const socket = new WebSocket(
    `${protocol}//${location.host}${DUEL_API}/${multiplayerDuel.code}/socket?${query}`,
  );
  multiplayerDuelSocket = socket;
  socket.addEventListener("message", (event) => {
    // A socket being replaced can still deliver a queued frame; ignore anything
    // that is no longer the live connection so stale state cannot overwrite.
    if (multiplayerDuelSocket !== socket) return;
    try {
      const message = JSON.parse(event.data);
      if (message.type !== "state" || !message.state) return;
      const previousRound =
        multiplayerDuel.state && multiplayerDuel.state.round;
      const nextRound = message.state.round;
      const roundChanged =
        previousRound && nextRound && previousRound.number !== nextRound.number;
      const unavailable = new Set(
        nextRound ? nextRound.opponentPicks || [] : [],
      );
      multiplayerDuel = {
        ...multiplayerDuel,
        status: "lobby",
        state: message.state,
        picks: roundChanged
          ? []
          : multiplayerDuel.picks.filter((index) => !unavailable.has(index)),
        submitting: false,
        error: "",
      };
      renderMultiplayerDuel();
    } catch (_error) {
      /* Polling remains the fallback for malformed frames. */
    }
  });
}

async function startMultiplayerDuel(mode, code) {
  multiplayerDuel = { ...multiplayerDuel, status: "loading", error: "" };
  renderMultiplayerDuel();
  try {
    const path =
      mode === "join"
        ? `/${String(code || "")
            .trim()
            .toUpperCase()}/join`
        : `/${mode}`;
    const result = await duelRequest(path, {
      method: "POST",
      body: JSON.stringify(duelIdentity()),
    });
    rememberDuel(result);
  } catch (error) {
    multiplayerDuel = {
      ...multiplayerDuel,
      status: "home",
      error: error.message,
    };
    renderMultiplayerDuel();
  }
}

async function refreshMultiplayerDuel() {
  if (!multiplayerDuel.code || !multiplayerDuel.token) return;
  try {
    const identity = duelIdentity();
    const query = new URLSearchParams({
      playerId: identity.playerId,
      token: multiplayerDuel.token,
    });
    const state = await duelRequest(`/${multiplayerDuel.code}?${query}`);
    const roundChanged =
      multiplayerDuel.state &&
      multiplayerDuel.state.round &&
      state.round &&
      multiplayerDuel.state.round.number !== state.round.number;
    const unavailable = new Set(
      state.round ? state.round.opponentPicks || [] : [],
    );
    multiplayerDuel = {
      ...multiplayerDuel,
      status: "lobby",
      state,
      picks: roundChanged
        ? []
        : multiplayerDuel.picks.filter((index) => !unavailable.has(index)),
      submitting: false,
      error: "",
    };
    renderMultiplayerDuel();
  } catch (error) {
    multiplayerDuel = { ...multiplayerDuel, error: error.message };
    renderMultiplayerDuel();
  }
}

function scheduleMultiplayerDuelPoll() {
  clearInterval(multiplayerDuelPoll);
  multiplayerDuelPoll = setInterval(() => {
    if (gsm.is("duel")) refreshMultiplayerDuel();
  }, 1800);
}

function multiplayerDuelHome(error) {
  return `<div class="paper-bg pixel-border" style="padding:1rem;color:#1a0f08;max-width:52rem;margin:0 auto;">
      <div style="font-family:'Press Start 2P';font-size:0.85rem;line-height:1.5;">${icon("trophy")} MULTIPLAYER RAYMOND DUEL</div>
      <p style="font-family:'VT323';font-size:1.35rem;">Pick three sealed packs each round; the highest table wins the round. First to two round wins takes the match — a tied round is replayed.</p>
      ${error ? `<p style="font-family:'VT323';font-size:1.2rem;color:#8b1515;">${escapeHtml(error)}</p>` : ""}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(13rem,1fr));gap:0.75rem;">
        <button id="duel-public" type="button">FIND PUBLIC MATCH</button>
        <button id="duel-private" type="button">CREATE PRIVATE LOBBY</button>
      </div>
      <div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0.5rem;align-items:end;margin-top:0.75rem;">
        <label class="pixel-field-label" for="duel-code">
          <span>PRIVATE LOBBY CODE</span>
          <input class="pixel-input" id="duel-code" maxlength="20" placeholder="PRIVATE CODE" autocomplete="off" autocapitalize="characters" spellcheck="false" style="font-family:'Press Start 2P';font-size:0.7rem;text-transform:uppercase;">
        </label>
        <button id="duel-join" type="button">JOIN</button>
      </div>
      <button id="duel-main-menu" type="button" style="width:100%;margin-top:0.75rem;">MAIN MENU</button>
    </div>`;
}

function multiplayerDuelLobby(state) {
  if (!state) return multiplayerDuelHome(multiplayerDuel.error);
  const waiting = state.status === "waiting";
  const complete = state.status === "complete";
  const round = state.round;
  const selected = new Set(multiplayerDuel.picks);
  const revealedYourPicks = new Set(
    round && round.complete ? round.yourPicks : [],
  );
  const opponentPicks = new Set(round ? round.opponentPicks || [] : []);
  const packs = round
    ? round.packs
        .map(
          (
            pack,
          ) => `<button type="button" data-mp-pack="${pack.index}" ${round.submitted || complete || multiplayerDuel.submitting || opponentPicks.has(pack.index) ? "disabled" : ""} class="pixel-border${selected.has(pack.index) ? " selected" : ""}" style="min-height:5.5rem;padding:0.45rem;background:${selected.has(pack.index) ? "var(--copper)" : opponentPicks.has(pack.index) ? "#ead8cf" : "#fff"};color:${selected.has(pack.index) ? "#fff" : "#1a0f08"};font-family:'Press Start 2P';font-size:0.52rem;line-height:1.45;">
      ${escapeHtml(pack.name)}${pack.value == null ? '<br><span style="font-size:1rem">?</span>' : `<br><span style="font-family:'VT323';font-size:1.25rem;">${fmt$(pack.value)}</span>`}
      ${selected.has(pack.index) && !round.complete ? '<br><small style="color:inherit;">YOUR PICK</small>' : ""}
      ${revealedYourPicks.has(pack.index) ? '<br><small style="color:#146b48;">YOU PICKED</small>' : ""}
      ${opponentPicks.has(pack.index) ? `<br><small style="color:#8b1515;">${escapeHtml(state.opponent ? state.opponent.name : "OPPONENT")} ${round.complete ? "PICKED" : "LOCKED"}</small>` : ""}
    </button>`,
        )
        .join("")
    : "";
  const result = complete
    ? state.winnerId === state.you.id
      ? "YOU WIN THE MATCH"
      : "OPPONENT WINS THE MATCH"
    : "";
  const roundHistory = (state.roundHistory || [])
    .map(
      (
        pastRound,
      ) => `<div class="pixel-border" style="padding:0.65rem;background:#fff;">
      <div style="font-family:'Press Start 2P';font-size:0.55rem;margin-bottom:0.55rem;">ROUND ${pastRound.number} · ${pastRound.winnerId == null ? "TIE" : pastRound.winnerId === state.you.id ? "YOU WON" : `${escapeHtml(state.opponent ? state.opponent.name : "OPPONENT")} WON`}</div>
      <div style="display:grid;grid-template-columns:1fr auto;gap:0.35rem 0.75rem;font-family:'VT323';font-size:1.15rem;">
        <span>YOU · ${pastRound.yourPacks.map((pack) => escapeHtml(pack.name)).join(" + ")}</span><b>${fmt$(pastRound.yourTotal)}</b>
        <span>${escapeHtml(state.opponent ? state.opponent.name : "OPPONENT")} · ${pastRound.opponentPacks.map((pack) => escapeHtml(pack.name)).join(" + ")}</span><b>${fmt$(pastRound.opponentTotal)}</b>
      </div>
    </div>`,
    )
    .join("");
  return `<div class="paper-bg pixel-border" style="padding:1rem;color:#1a0f08;max-width:58rem;margin:0 auto;">
      <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:center;flex-wrap:wrap;">
        <div><b style="font-family:'Press Start 2P';font-size:0.75rem;">${state.visibility.toUpperCase()} DUEL · ${escapeHtml(state.code)}</b><div style="font-family:'VT323';font-size:1.2rem;">${state.visibility === "private" ? "Share this code with your opponent." : "Public matchmaking table."}</div></div>
        ${state.visibility === "private" ? '<button id="duel-copy" type="button">COPY CODE</button>' : ""}
      </div>
      <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:0.6rem;align-items:center;margin:1rem 0;text-align:center;font-family:'Press Start 2P';font-size:0.6rem;">
        <div class="pixel-border" style="padding:0.7rem;background:#fff;">${escapeHtml(state.you.name)}<br><span style="font-family:'VT323';font-size:1.7rem;">${state.you.wins}</span></div><b>VS</b>
        <div class="pixel-border" style="padding:0.7rem;background:#fff;">${state.opponent ? escapeHtml(state.opponent.name) : "WAITING..."}<br><span style="font-family:'VT323';font-size:1.7rem;">${state.opponent ? state.opponent.wins : "-"}</span></div>
      </div>
      ${waiting ? `<div style="font-family:'VT323';font-size:1.4rem;text-align:center;">Waiting for another penny hunter…</div>` : ""}
      ${result ? `<div style="font-family:'Press Start 2P';font-size:0.9rem;text-align:center;color:${state.winnerId === state.you.id ? "#146b48" : "#8b1515"};margin:1rem;">${result}</div>` : ""}
      ${roundHistory ? `<div style="display:grid;gap:0.5rem;margin-bottom:0.75rem;">${roundHistory}</div>` : ""}
      ${round && !complete ? `<div style="font-family:'VT323';font-size:1.25rem;text-align:center;margin-bottom:0.6rem;">Round ${round.number} · ${round.submitted ? (round.opponentSubmitted ? "Scoring…" : "Picks locked. Waiting for opponent…") : multiplayerDuel.submitting ? "Locking picks…" : `Choose ${state.picksPerRound} packs (${selected.size}/${state.picksPerRound})`}</div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.5rem;">${packs}</div><button id="duel-submit" type="button" ${selected.size !== state.picksPerRound || round.submitted || multiplayerDuel.submitting ? "disabled" : ""} style="width:100%;margin-top:0.75rem;">${multiplayerDuel.submitting ? "LOCKING…" : "LOCK PICKS"}</button>` : ""}
      ${multiplayerDuel.error ? `<p style="font-family:'VT323';font-size:1.15rem;color:#8b1515;">${escapeHtml(multiplayerDuel.error)}</p>` : ""}
      <button id="duel-home" type="button" style="margin-top:0.75rem;">LEAVE TABLE</button>
    </div>`;
}

screensCtl.registerScreen("duel", {
  validStates: ["duel"],
  create() {
    const s = makeScreen(screensRoot);
    s.el.innerHTML = `<div class="table-bg" style="padding:1rem;min-height:70vh;"><div id="multiplayer-duel-body"></div></div>`;
    return s;
  },
  show() {
    try {
      const saved = JSON.parse(
        sessionStorage.getItem("pq-duel-session") || "null",
      );
      if (!multiplayerDuel.code && saved && saved.code && saved.token)
        multiplayerDuel = {
          ...multiplayerDuel,
          status: "lobby",
          code: saved.code,
          token: saved.token,
        };
    } catch (_error) {
      sessionStorage.removeItem("pq-duel-session");
    }
    renderMultiplayerDuel();
    if (multiplayerDuel.code) {
      refreshMultiplayerDuel();
      connectMultiplayerDuelSocket();
      scheduleMultiplayerDuelPoll();
    }
  },
  hide() {
    clearInterval(multiplayerDuelPoll);
    multiplayerDuelPoll = null;
    closeMultiplayerDuelSocket();
  },
});

function renderMultiplayerDuel() {
  const screen = screensCtl.screens.duel;
  if (!screen || !screen.container) return;
  const body = screen.container.el.querySelector("#multiplayer-duel-body");
  body.innerHTML =
    multiplayerDuel.status === "home" || multiplayerDuel.status === "loading"
      ? multiplayerDuelHome(
          multiplayerDuel.status === "loading"
            ? "Finding a table…"
            : multiplayerDuel.error,
        )
      : multiplayerDuelLobby(multiplayerDuel.state);
  paintIcons(body);
  body
    .querySelector("#duel-public")
    ?.addEventListener("click", () => startMultiplayerDuel("public"));
  body
    .querySelector("#duel-private")
    ?.addEventListener("click", () => startMultiplayerDuel("private"));
  body
    .querySelector("#duel-join")
    ?.addEventListener("click", () =>
      startMultiplayerDuel("join", body.querySelector("#duel-code")?.value),
    );
  body
    .querySelector("#duel-main-menu")
    ?.addEventListener("click", () => gsm.setState("menu"));
  body
    .querySelector("#duel-copy")
    ?.addEventListener("click", () =>
      navigator.clipboard?.writeText(multiplayerDuel.code),
    );
  body.querySelector("#duel-home")?.addEventListener("click", () => {
    const identity = duelIdentity();
    if (
      multiplayerDuel.code &&
      multiplayerDuel.token &&
      multiplayerDuel.state &&
      !["complete", "abandoned"].includes(multiplayerDuel.state.status)
    ) {
      void duelRequest(`/${multiplayerDuel.code}/leave`, {
        method: "POST",
        body: JSON.stringify({
          playerId: identity.playerId,
          token: multiplayerDuel.token,
        }),
      }).catch(() => {});
    }
    clearInterval(multiplayerDuelPoll);
    sessionStorage.removeItem("pq-duel-session");
    closeMultiplayerDuelSocket();
    multiplayerDuel = {
      status: "home",
      state: null,
      code: "",
      token: "",
      picks: [],
      submitting: false,
      error: "",
    };
    renderMultiplayerDuel();
  });
  body.querySelectorAll("[data-mp-pack]").forEach((button) =>
    button.addEventListener("click", () => {
      const index = Number(button.dataset.mpPack);
      const limit =
        (multiplayerDuel.state && multiplayerDuel.state.picksPerRound) || 3;
      const picks = multiplayerDuel.picks.includes(index)
        ? multiplayerDuel.picks.filter((pick) => pick !== index)
        : [...multiplayerDuel.picks, index].slice(-limit);
      multiplayerDuel = { ...multiplayerDuel, picks };
      renderMultiplayerDuel();
    }),
  );
  body
    .querySelector("#duel-submit")
    ?.addEventListener("click", submitMultiplayerDuelPicks);
}

async function submitMultiplayerDuelPicks() {
  const roundNumber =
    multiplayerDuel.state &&
    multiplayerDuel.state.round &&
    multiplayerDuel.state.round.number;
  if (multiplayerDuel.submitting || !Number.isInteger(roundNumber)) return;
  const requestCode = multiplayerDuel.code;
  const requestToken = multiplayerDuel.token;
  const picks = [...multiplayerDuel.picks];
  multiplayerDuel = { ...multiplayerDuel, submitting: true, error: "" };
  renderMultiplayerDuel();
  try {
    const identity = duelIdentity();
    const state = await duelRequest(`/${requestCode}/pick`, {
      method: "POST",
      body: JSON.stringify({
        playerId: identity.playerId,
        token: requestToken,
        roundNumber,
        picks,
      }),
    });
    if (
      multiplayerDuel.code !== requestCode ||
      multiplayerDuel.token !== requestToken
    )
      return;
    multiplayerDuel = {
      ...multiplayerDuel,
      state,
      picks: state.round && state.round.submitted ? picks : [],
      submitting: false,
      error: "",
    };
    play("cash");
    renderMultiplayerDuel();
  } catch (error) {
    if (
      multiplayerDuel.code !== requestCode ||
      multiplayerDuel.token !== requestToken
    )
      return;
    multiplayerDuel = {
      ...multiplayerDuel,
      submitting: false,
      error: error.message,
    };
    renderMultiplayerDuel();
  }
}
