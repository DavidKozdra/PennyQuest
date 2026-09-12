// Cloudflare Worker entry point for leaderboard HTTP routes and duel lobby
// routing. Durable Object state machines are implemented in raymond-duel.js.
import { newPrivateCode } from "./raymond-duel.js";

export { RaymondDuelLobby, RaymondDuelMatchmaker } from "./raymond-duel.js";

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "content-type,accept",
};

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  ...CORS_HEADERS,
};

const BOARD_KEY = "global";
const MAX_SCORES = 25;
const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 25;
const SUBMIT_COOLDOWN_SECONDS = 60;
let memoryScores = [];
const memoryCooldowns = new Map();

function duelError(error) {
  const message = error instanceof Error ? error.message : "Duel unavailable";
  const status = /not found/i.test(message)
    ? 404
    : /full|already|(?:not|no longer) accepting/i.test(message)
      ? 409
      : /credentials/i.test(message)
        ? 403
        : 400;
  return json({ error: message }, { status });
}

async function duelPayload(request) {
  try {
    const value = await request.json();
    return value && typeof value === "object" ? value : {};
  } catch (_error) {
    throw new Error("Invalid JSON");
  }
}

async function handleDuels(request, env, url) {
  if (request.method === "OPTIONS")
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  const parts = url.pathname.split("/").filter(Boolean);
  try {
    if (
      request.method === "POST" &&
      parts.length === 3 &&
      parts[2] === "public"
    ) {
      const stub = env.RAYMOND_DUEL_MATCHMAKER.getByName("public-queue");
      return json(await stub.findMatch(await duelPayload(request)), {
        status: 201,
      });
    }
    if (
      request.method === "POST" &&
      parts.length === 3 &&
      parts[2] === "private"
    ) {
      const payload = await duelPayload(request);
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const code = newPrivateCode();
        const result = await env.RAYMOND_DUELS.getByName(code).create(
          code,
          "private",
          payload,
        );
        if (result) return json(result, { status: 201 });
      }
      throw new Error("Unable to create private lobby");
    }
    const code = String(parts[2] || "")
      .replace(/[^a-zA-Z0-9-]/g, "")
      .toUpperCase()
      .slice(0, 20);
    if (!code) throw new Error("Lobby code is required");
    const lobby = env.RAYMOND_DUELS.getByName(code);
    if (request.method === "GET" && parts[3] === "socket")
      return lobby.fetch(request);
    if (request.method === "POST" && parts[3] === "join")
      return json(await lobby.join(await duelPayload(request)));
    if (request.method === "POST" && parts[3] === "pick") {
      const payload = await duelPayload(request);
      return json(
        await lobby.pick(
          payload.playerId,
          payload.token,
          payload.roundNumber,
          payload.picks,
        ),
      );
    }
    if (request.method === "POST" && parts[3] === "leave") {
      const payload = await duelPayload(request);
      return json(await lobby.leave(payload.playerId, payload.token));
    }
    if (request.method === "GET" && parts.length === 3) {
      return json(
        await lobby.getState(
          url.searchParams.get("playerId"),
          url.searchParams.get("token"),
        ),
      );
    }
    return json({ error: "Method not allowed" }, { status: 405 });
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "duel_request_failed",
        path: url.pathname,
        error: String(error),
      }),
    );
    return duelError(error);
  }
}

function json(body, init = {}) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { ...JSON_HEADERS, ...(init.headers || {}) },
  });
}

function cleanName(value) {
  return (
    String(value || "Raymond Fan")
      .replace(/[^\w .'-]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 20) || "Raymond Fan"
  );
}

function cleanPlayerId(value) {
  const id = String(value || "")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 64);
  return id || "";
}

function cleanScore(value) {
  const raw = Number(value);
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(999999999999, Math.floor(raw)));
}

function cleanEntry(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    playerId: cleanPlayerId(source.playerId),
    name: cleanName(source.name),
    score: cleanScore(source.score),
    week: Math.max(1, Math.floor(Number(source.week) || 1)),
    opened: Math.max(0, Math.floor(Number(source.opened) || 0)),
    submittedAt: String(source.submittedAt || new Date().toISOString()),
  };
}

function requestedPage(url) {
  return Math.max(1, Math.floor(Number(url.searchParams.get("page")) || 1));
}

function requestedPageSize(url) {
  const parsed = Math.floor(
    Number(url.searchParams.get("pageSize")) || DEFAULT_PAGE_SIZE,
  );
  return Math.max(1, Math.min(MAX_PAGE_SIZE, parsed));
}

function rankForScore(scores, score) {
  const clean = cleanScore(score);
  if (clean <= 0) return null;
  // A tie ranks behind the entries already on the board, matching the sort
  // used when the score is actually submitted.
  const index = scores.findIndex((entry) => entry.score < clean);
  return index >= 0 ? index + 1 : scores.length + 1;
}

function rankForPlayer(scores, playerId) {
  const id = cleanPlayerId(playerId);
  if (!id) return null;
  const index = scores.findIndex((entry) => entry.playerId === id);
  return index >= 0 ? index + 1 : null;
}

function pagePayload(scores, url, env) {
  const page = requestedPage(url);
  const pageSize = requestedPageSize(url);
  const total = scores.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const storedPlayerRank = rankForPlayer(
    scores,
    url.searchParams.get("playerId"),
  );
  return {
    scores: scores.slice(start, start + pageSize),
    page: safePage,
    pageSize,
    total,
    totalPages,
    playerRank:
      storedPlayerRank || rankForScore(scores, url.searchParams.get("score")),
    playerRankVerified: storedPlayerRank != null,
    writable: Boolean(env.LEADERBOARD),
  };
}

async function readScores(env) {
  if (!env.LEADERBOARD) return memoryScores;
  const stored = await env.LEADERBOARD.get(BOARD_KEY, "json");
  return Array.isArray(stored)
    ? stored.map(cleanEntry).filter((entry) => entry.score > 0)
    : [];
}

async function writeScores(env, scores) {
  if (!env.LEADERBOARD) {
    memoryScores = scores;
    return;
  }
  await env.LEADERBOARD.put(BOARD_KEY, JSON.stringify(scores));
}

async function isCoolingDown(env, playerId) {
  const cooldownKey = `cooldown:${playerId}`;
  if (!env.LEADERBOARD) {
    const until = memoryCooldowns.get(cooldownKey) || 0;
    return until > Date.now();
  }
  return Boolean(await env.LEADERBOARD.get(cooldownKey));
}

async function startCooldown(env, playerId) {
  const cooldownKey = `cooldown:${playerId}`;
  if (!env.LEADERBOARD) {
    memoryCooldowns.set(
      cooldownKey,
      Date.now() + SUBMIT_COOLDOWN_SECONDS * 1000,
    );
    return;
  }
  await env.LEADERBOARD.put(cooldownKey, "1", {
    expirationTtl: SUBMIT_COOLDOWN_SECONDS,
  });
}

async function handleLeaderboard(request, env) {
  const url = new URL(request.url);
  if (request.method === "OPTIONS")
    return new Response(null, { status: 204, headers: CORS_HEADERS });

  if (request.method === "GET") {
    const scores = await readScores(env);
    return json(pagePayload(scores, url, env));
  }

  if (request.method !== "POST")
    return json({ error: "Method not allowed" }, { status: 405 });

  let payload;
  try {
    payload = await request.json();
  } catch (_error) {
    return json({ error: "Invalid JSON" }, { status: 400 });
  }

  const entry = cleanEntry({
    ...payload,
    submittedAt: new Date().toISOString(),
  });
  if (entry.score <= 0)
    return json({ error: "Score must be positive" }, { status: 400 });
  if (!entry.playerId)
    return json({ error: "Player id is required" }, { status: 400 });
  if (await isCoolingDown(env, entry.playerId)) {
    return json(
      { error: "Too many submissions, please wait a moment." },
      { status: 429 },
    );
  }

  const scores = await readScores(env);
  const existingIndex = scores.findIndex(
    (score) => score.playerId === entry.playerId,
  );
  if (existingIndex >= 0) {
    const existing = scores[existingIndex];
    scores[existingIndex] =
      entry.score >= existing.score
        ? entry
        : {
            ...existing,
            name: entry.name,
            week: Math.max(existing.week, entry.week),
            opened: Math.max(existing.opened, entry.opened),
            submittedAt: entry.submittedAt,
          };
  } else {
    scores.push(entry);
  }
  scores.sort(
    (a, b) =>
      b.score - a.score ||
      b.opened - a.opened ||
      a.submittedAt.localeCompare(b.submittedAt),
  );
  const top = scores.slice(0, MAX_SCORES);
  await writeScores(env, top);
  // Only rate-limit once the score is durably stored. Starting the cooldown
  // first would lock a player out for a minute after a failed write.
  await startCooldown(env, entry.playerId);

  return json({ ...pagePayload(top, url, env), entry }, { status: 201 });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/duels"))
      return handleDuels(request, env, url);
    if (url.pathname === "/api/leaderboard") {
      try {
        return await handleLeaderboard(request, env);
      } catch (error) {
        console.error(
          JSON.stringify({
            event: "leaderboard_request_failed",
            path: url.pathname,
            error: String(error),
          }),
        );
        return json({ error: "Leaderboard unavailable" }, { status: 500 });
      }
    }
    return env.ASSETS.fetch(request);
  },
};
