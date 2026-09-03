// ---- LEADERBOARD screen ----
const LEADERBOARD_API = "/api/leaderboard";
const LOCAL_LEADERBOARD_KEY = "pq-leaderboard-local-scores";
const LEADERBOARD_PAGE_SIZE = 10;
const LEADERBOARD_MAX_SCORES = 25;
const LEADERBOARD_OBJECTS = [
  "Tree",
  "Coin",
  "Roll",
  "Cottage",
  "Bank",
  "Pocket",
  "Copper",
  "Album",
  "Table",
  "Ledger",
  "Gumball",
  "Factory",
];
const LEADERBOARD_ADJECTIVES = [
  "Lover",
  "Hunter",
  "Wizard",
  "Captain",
  "Friend",
  "Bandit",
  "Scholar",
  "Keeper",
  "Dreamer",
  "Fan",
];
let leaderboardState = {
  status: "idle",
  scores: [],
  writable: false,
  error: "",
  page: 1,
  totalPages: 1,
  total: 0,
  playerRank: null,
};

function randomLeaderboardName() {
  const object =
    LEADERBOARD_OBJECTS[Math.floor(Math.random() * LEADERBOARD_OBJECTS.length)];
  const adjective =
    LEADERBOARD_ADJECTIVES[
      Math.floor(Math.random() * LEADERBOARD_ADJECTIVES.length)
    ];
  const number = Math.floor(1000 + Math.random() * 9000);
  return `${object} ${adjective} ${number}`;
}

function leaderboardIdentity() {
  let playerId = localStorage.getItem("pq-leaderboard-player-id") || "";
  if (!playerId) {
    const bytes = new Uint8Array(12);
    if (window.crypto && window.crypto.getRandomValues)
      window.crypto.getRandomValues(bytes);
    else
      for (let i = 0; i < bytes.length; i += 1)
        bytes[i] = Math.floor(Math.random() * 256);
    playerId = Array.from(bytes, (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    localStorage.setItem("pq-leaderboard-player-id", playerId);
  }
  let name = localStorage.getItem("pq-leaderboard-name") || "";
  if (!name) {
    name = randomLeaderboardName();
    localStorage.setItem("pq-leaderboard-name", name);
  }
  return { playerId, name };
}

function leaderboardApiUrl(params) {
  const localStatic =
    ["localhost", "127.0.0.1"].includes(location.hostname) &&
    location.port &&
    location.port !== "8787";
  const base = localStatic
    ? `${location.protocol}//${location.hostname}:8787${LEADERBOARD_API}`
    : LEADERBOARD_API;
  return `${base}?${params}`;
}

function cleanLeaderboardEntry(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    playerId: String(source.playerId || "")
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 64),
    name:
      String(source.name || "Tree Lover 2000")
        .replace(/[^\w .'-]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 20) || "Tree Lover 2000",
    score: Math.max(0, Math.floor(Number(source.score) || 0)),
    week: Math.max(1, Math.floor(Number(source.week) || 1)),
    opened: Math.max(0, Math.floor(Number(source.opened) || 0)),
    submittedAt: String(source.submittedAt || new Date().toISOString()),
  };
}

function sortedLeaderboardScores(scores) {
  return scores
    .map(cleanLeaderboardEntry)
    .filter((entry) => entry.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.opened - a.opened ||
        a.submittedAt.localeCompare(b.submittedAt),
    )
    .slice(0, LEADERBOARD_MAX_SCORES);
}

function readLocalLeaderboardScores() {
  try {
    const parsed = JSON.parse(
      localStorage.getItem(LOCAL_LEADERBOARD_KEY) || "[]",
    );
    return sortedLeaderboardScores(Array.isArray(parsed) ? parsed : []);
  } catch (_error) {
    return [];
  }
}

function writeLocalLeaderboardScores(scores) {
  localStorage.setItem(
    LOCAL_LEADERBOARD_KEY,
    JSON.stringify(sortedLeaderboardScores(scores)),
  );
}

function localLeaderboardPayload(page, playerId, score) {
  const scores = readLocalLeaderboardScores();
  const safePage = Math.max(1, Math.floor(Number(page) || 1));
  const total = scores.length;
  const totalPages = Math.max(1, Math.ceil(total / LEADERBOARD_PAGE_SIZE));
  const currentPage = Math.min(safePage, totalPages);
  const start = (currentPage - 1) * LEADERBOARD_PAGE_SIZE;
  const playerIndex = scores.findIndex(
    (entry) => entry.playerId && entry.playerId === playerId,
  );
  const cleanScore = Math.max(0, Math.floor(Number(score) || 0));
  const scoreIndex =
    cleanScore > 0
      ? scores.findIndex((entry) => entry.score <= cleanScore)
      : -1;
  return {
    scores: scores.slice(start, start + LEADERBOARD_PAGE_SIZE),
    page: currentPage,
    pageSize: LEADERBOARD_PAGE_SIZE,
    total,
    totalPages,
    playerRank:
      playerIndex >= 0
        ? playerIndex + 1
        : scoreIndex >= 0
          ? scoreIndex + 1
          : null,
    writable: false,
    error:
      "Online leaderboard unavailable. Showing scores saved on this browser.",
  };
}

function saveLocalLeaderboardEntry(entry) {
  const clean = cleanLeaderboardEntry(entry);
  if (!clean.playerId || clean.score <= 0)
    return localLeaderboardPayload(
      leaderboardState.page,
      clean.playerId,
      clean.score,
    );
  const scores = readLocalLeaderboardScores();
  const existingIndex = scores.findIndex(
    (score) => score.playerId === clean.playerId,
  );
  if (existingIndex >= 0) {
    const existing = scores[existingIndex];
    scores[existingIndex] =
      clean.score >= existing.score
        ? clean
        : {
            ...existing,
            name: clean.name,
            week: Math.max(existing.week, clean.week),
            opened: Math.max(existing.opened, clean.opened),
            submittedAt: clean.submittedAt,
          };
  } else {
    scores.push(clean);
  }
  writeLocalLeaderboardScores(scores);
  return {
    ...localLeaderboardPayload(
      leaderboardState.page,
      clean.playerId,
      clean.score,
    ),
    entry: clean,
  };
}

screensCtl.registerScreen("leaderboard", {
  validStates: ["leaderboard"],
  create() {
    const s = makeScreen(screensRoot);
    s.el.innerHTML = `<div class="table-bg" style="padding:1rem;min-height:70vh;"><div id="leaderboard-body" style="max-width:61.25rem;margin:0 auto;"></div></div>`;
    return s;
  },
  show() {
    renderLeaderboard();
    const score = currentLeaderboardScore();
    const lastPosted = Math.floor(
      Number(localStorage.getItem("pq-leaderboard-last-posted")) || 0,
    );
    if (score > 0 && score > lastPosted)
      submitLeaderboardScore(leaderboardIdentity().name, true);
    else loadLeaderboard(leaderboardState.page || 1);
  },
});

function currentLeaderboardScore() {
  return Math.max(
    0,
    Math.floor(
      Math.max(
        Number(G.lifetimeEarned) || 0,
        Number(G.stats && G.stats.totalEarnedCents) || 0,
        Number(G.cash) || 0,
      ),
    ),
  );
}

function applyLeaderboardPayload(data, status) {
  leaderboardState = {
    status,
    scores: Array.isArray(data.scores) ? data.scores : [],
    writable: Boolean(data.writable),
    error: String(data.error || ""),
    page: Math.max(1, Math.floor(Number(data.page) || 1)),
    totalPages: Math.max(1, Math.floor(Number(data.totalPages) || 1)),
    total: Math.max(0, Math.floor(Number(data.total) || 0)),
    playerRank:
      data.playerRank == null
        ? null
        : Math.max(1, Math.floor(Number(data.playerRank) || 1)),
  };
}

function leaderboardSkeletonRows() {
  return Array.from(
    { length: 6 },
    (_, index) => `
      <div class="pixel-border" style="display:grid;grid-template-columns:3rem minmax(0,1fr) 8rem 5rem 6rem;gap:0.5rem;align-items:center;background:#fff;padding:0.625rem;color:#1a0f08;opacity:${0.8 - index * 0.07};">
        <span style="height:0.875rem;background:#d8b06d;"></span>
        <span style="height:0.875rem;background:#d8b06d;"></span>
        <span style="height:0.875rem;background:#d8b06d;"></span>
        <span style="height:0.875rem;background:#d8b06d;"></span>
        <span style="height:0.875rem;background:#d8b06d;"></span>
      </div>
    `,
  ).join("");
}

function leaderboardRows(scores) {
  if (leaderboardState.status === "loading") return leaderboardSkeletonRows();
  if (!scores.length) {
    return `<div class="pixel-border" style="background:#fff;padding:0.75rem;font-family:'VT323';font-size:1.25rem;color:#5a2a0f;">No scores posted yet.</div>`;
  }
  const offset =
    (Math.max(1, leaderboardState.page) - 1) * LEADERBOARD_PAGE_SIZE;
  return scores
    .map(
      (entry, index) => `
      <div class="pixel-border leaderboard-row" style="display:grid;grid-template-columns:3rem minmax(0,1fr) 8rem 5rem 6rem;gap:0.5rem;align-items:center;background:#fff;padding:0.625rem;color:#1a0f08;">
        <b style="font-family:'Press Start 2P';font-size:0.625rem;">#${offset + index + 1}</b>
        <span style="font-family:'Press Start 2P';font-size:0.625rem;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(entry.name || "Tree Lover 2000")}</span>
        <span style="font-family:'VT323';font-size:1.25rem;text-align:right;">${fmt$(Number(entry.score) || 0)}</span>
        <span style="font-family:'VT323';font-size:1.1rem;text-align:right;">Wk ${Math.max(1, Math.floor(Number(entry.week) || 1))}</span>
        <span style="font-family:'VT323';font-size:1.1rem;text-align:right;">${Math.max(0, Math.floor(Number(entry.opened) || 0))} opened</span>
      </div>
    `,
    )
    .join("");
}

function renderLeaderboard() {
  const scr = screensCtl.screens.leaderboard;
  if (!scr || !scr.container) return;
  const body = scr.container.el.querySelector("#leaderboard-body");
  const score = currentLeaderboardScore();
  const busy =
    leaderboardState.status === "loading" ||
    leaderboardState.status === "submitting";
  const disabled = leaderboardState.status === "submitting" || score <= 0;
  const rankText = leaderboardState.playerRank
    ? `Current standing: #${leaderboardState.playerRank}`
    : "Current standing: unranked";
  const identity = leaderboardIdentity();
  body.innerHTML = `
      <div class="paper-bg pixel-border" style="padding:0.875rem;color:#1a0f08;">
        <div style="display:flex;justify-content:space-between;gap:0.75rem;align-items:flex-start;flex-wrap:wrap;">
          <div>
            <div style="font-family:'Press Start 2P';font-size:0.75rem;margin-bottom:0.5rem;">${icon("trophy")} LEADERBOARD</div>
            <div style="font-family:'VT323';font-size:1.2rem;color:#5a2a0f;">Best run score: <b>${fmt$(score)}</b> · ${rankText} · ${leaderboardState.total} posted</div>
          </div>
          <button id="leaderboard-refresh" type="button" ${busy ? "disabled" : ""}>${icon("book")} ${leaderboardState.status === "loading" ? "LOADING" : "REFRESH"}</button>
        </div>
        <div style="display:grid;grid-template-columns:minmax(12rem,1fr) auto;gap:0.5rem;align-items:end;margin-top:0.875rem;">
          <label class="pixel-field-label" for="leaderboard-name">
            <span>PLAYER NAME</span>
            <input class="pixel-input" id="leaderboard-name" maxlength="20" placeholder="Tree Lover 2000" autocomplete="nickname">
          </label>
          <button id="leaderboard-submit" type="button" ${disabled ? "disabled" : ""}>${leaderboardState.status === "submitting" ? "POSTING..." : "POST SCORE"}</button>
        </div>
        <div style="font-family:'VT323';font-size:1.05rem;color:#5a2a0f;margin-top:0.375rem;">Player key: ${escapeHtml(identity.playerId.slice(0, 8))} · This browser updates one leaderboard slot.</div>
        ${leaderboardState.error ? `<div style="font-family:'VT323';font-size:1.1rem;color:#7a1010;margin-top:0.5rem;">${escapeHtml(leaderboardState.error)}</div>` : ""}
        ${!leaderboardState.writable && leaderboardState.status !== "loading" ? `<div style="font-family:'VT323';font-size:1.05rem;color:#5a2a0f;margin-top:0.5rem;">Server connection is live. Scores are temporary until Cloudflare KV is bound.</div>` : ""}
        <div style="display:grid;gap:0.5rem;margin-top:0.875rem;">${leaderboardRows(leaderboardState.scores)}</div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-top:0.875rem;flex-wrap:wrap;">
          <button id="leaderboard-prev" type="button" ${busy || leaderboardState.page <= 1 ? "disabled" : ""}>PREV</button>
          <span style="font-family:'Press Start 2P';font-size:0.625rem;color:#1a0f08;">PAGE ${leaderboardState.page} / ${leaderboardState.totalPages}</span>
          <button id="leaderboard-next" type="button" ${busy || leaderboardState.page >= leaderboardState.totalPages ? "disabled" : ""}>NEXT</button>
        </div>
      </div>`;
  paintIcons(body);
  const name = body.querySelector("#leaderboard-name");
  if (name) name.value = identity.name;
  const refresh = body.querySelector("#leaderboard-refresh");
  if (refresh)
    refresh.addEventListener("click", () => {
      play("pop");
      loadLeaderboard(leaderboardState.page);
    });
  const prev = body.querySelector("#leaderboard-prev");
  if (prev)
    prev.addEventListener("click", () => {
      play("pop");
      loadLeaderboard(Math.max(1, leaderboardState.page - 1));
    });
  const next = body.querySelector("#leaderboard-next");
  if (next)
    next.addEventListener("click", () => {
      play("pop");
      loadLeaderboard(
        Math.min(leaderboardState.totalPages, leaderboardState.page + 1),
      );
    });
  const submit = body.querySelector("#leaderboard-submit");
  if (submit)
    submit.addEventListener("click", () =>
      submitLeaderboardScore(name && name.value),
    );
}

async function loadLeaderboard(page) {
  leaderboardState = {
    ...leaderboardState,
    status: "loading",
    error: "",
    page: Math.max(1, Math.floor(Number(page) || 1)),
  };
  renderLeaderboard();
  try {
    const identity = leaderboardIdentity();
    const params = new URLSearchParams({
      page: String(leaderboardState.page),
      pageSize: String(LEADERBOARD_PAGE_SIZE),
      score: String(currentLeaderboardScore()),
      playerId: identity.playerId,
    });
    const res = await fetch(leaderboardApiUrl(params), {
      headers: { accept: "application/json" },
    });
    if (!res.ok) throw new Error("Leaderboard request failed.");
    applyLeaderboardPayload(await res.json(), "ready");
  } catch (_error) {
    const identity = leaderboardIdentity();
    applyLeaderboardPayload(
      localLeaderboardPayload(
        leaderboardState.page,
        identity.playerId,
        currentLeaderboardScore(),
      ),
      "ready",
    );
  }
  renderLeaderboard();
}

async function submitLeaderboardScore(name, silent) {
  const identity = leaderboardIdentity();
  const clean =
    String(name || identity.name)
      .trim()
      .slice(0, 20) || randomLeaderboardName();
  localStorage.setItem("pq-leaderboard-name", clean);
  leaderboardState = { ...leaderboardState, status: "submitting", error: "" };
  renderLeaderboard();
  try {
    const params = new URLSearchParams({
      page: String(leaderboardState.page),
      pageSize: String(LEADERBOARD_PAGE_SIZE),
      score: String(currentLeaderboardScore()),
      playerId: identity.playerId,
    });
    const res = await fetch(leaderboardApiUrl(params), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        playerId: identity.playerId,
        name: clean,
        score: currentLeaderboardScore(),
        week: G.week,
        opened: G.totalOpened,
      }),
    });
    if (res.status === 429 && silent)
      return loadLeaderboard(leaderboardState.page || 1);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Score was not accepted.");
    applyLeaderboardPayload(data, "ready");
    localStorage.setItem(
      "pq-leaderboard-last-posted",
      String(currentLeaderboardScore()),
    );
    play("cash");
  } catch (error) {
    // Save locally, but leave pq-leaderboard-last-posted alone: a local save
    // is not a post. Advancing it here would make the auto-submit guard in
    // show() skip this score forever once the player is back online.
    applyLeaderboardPayload(
      saveLocalLeaderboardEntry({
        playerId: identity.playerId,
        name: clean,
        score: currentLeaderboardScore(),
        week: G.week,
        opened: G.totalOpened,
        submittedAt: new Date().toISOString(),
      }),
      "ready",
    );
  }
  renderLeaderboard();
}
