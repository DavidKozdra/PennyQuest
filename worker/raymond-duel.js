// Durable Object state machines for private lobbies and public matchmaking.
// Secrets and unrevealed pack values never leave the server-side state.
import { DurableObject } from "cloudflare:workers";

const ROUNDS_TO_WIN = 2;
const PICKS_PER_ROUND = 3;
const PACKS_PER_ROUND = 9;
const PUBLIC_LOBBY_TTL_MS = 5 * 60 * 1000;
const PACK_NAMES = [
  "COPPER GOLD",
  "LUCKY STARS",
  "PREMIUM",
  "ESTATE JAR",
  "CEO PACK",
  "MOLDY PENNIES",
  "AUCTION LOT",
  "RED PACK",
  "SMUDGE PACK",
];

function cleanId(value) {
  return String(value || "")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 64);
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

function randomToken(bytes = 24) {
  const data = new Uint8Array(bytes);
  crypto.getRandomValues(data);
  return Array.from(data, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

const PACK_VALUE_RANGE = 2451;

function randomPackValue() {
  // Plain `% RANGE` over a uint32 is biased: 2**32 is not a multiple of 2451,
  // so the low 1564 values would come up slightly more often. Reject the
  // ragged tail so every pack value is equally likely.
  const limit = Math.floor(0x100000000 / PACK_VALUE_RANGE) * PACK_VALUE_RANGE;
  const data = new Uint32Array(1);
  do {
    crypto.getRandomValues(data);
  } while (data[0] >= limit);
  // A broad, penny-game-like distribution from $0.50 to $25.00.
  return 50 + (data[0] % PACK_VALUE_RANGE);
}

function makeRound(number) {
  return {
    number,
    packs: Array.from({ length: PACKS_PER_ROUND }, (_, index) => ({
      index,
      name: PACK_NAMES[index],
      value: randomPackValue(),
    })),
    picks: {},
    totals: {},
    winnerId: null,
    complete: false,
  };
}

function publicState(state, playerId) {
  const player = state.players.find((entry) => entry.id === playerId);
  if (!player) throw new Error("Player is not in this lobby");
  const opponent = state.players.find((entry) => entry.id !== playerId) || null;
  const round = state.rounds[state.rounds.length - 1];
  const previousRound =
    state.rounds.length > 1 ? state.rounds[state.rounds.length - 2] : null;
  const lastCompletedRound =
    round && round.complete
      ? round
      : previousRound && previousRound.complete
        ? previousRound
        : null;
  const reveal = Boolean(round && round.complete);
  const roundHistory = state.rounds
    .filter((entry) => entry.complete)
    .map((entry) => ({
      number: entry.number,
      winnerId: entry.winnerId,
      yourTotal: entry.totals[playerId],
      opponentTotal: opponent ? entry.totals[opponent.id] : null,
      yourPacks: (entry.picks[playerId] || []).map((index) => ({
        ...entry.packs[index],
      })),
      opponentPacks: opponent
        ? (entry.picks[opponent.id] || []).map((index) => ({
            ...entry.packs[index],
          }))
        : [],
    }));
  return {
    code: state.code,
    visibility: state.visibility,
    status: state.status,
    // Derived, not hardcoded: a tied round awards no win and replays, so the
    // match can run past this many rounds. `winsNeeded` is the honest figure
    // for the client to show.
    bestOf: ROUNDS_TO_WIN * 2 - 1,
    picksPerRound: PICKS_PER_ROUND,
    winsNeeded: ROUNDS_TO_WIN,
    you: { id: player.id, name: player.name, wins: player.wins },
    opponent: opponent
      ? { id: opponent.id, name: opponent.name, wins: opponent.wins }
      : null,
    winnerId: state.winnerId,
    roundHistory,
    lastRound: lastCompletedRound
      ? {
          number: lastCompletedRound.number,
          winnerId: lastCompletedRound.winnerId,
          yourTotal: lastCompletedRound.totals[playerId],
          opponentTotal: opponent
            ? lastCompletedRound.totals[opponent.id]
            : null,
        }
      : null,
    round: round
      ? {
          number: round.number,
          complete: round.complete,
          submitted: Boolean(round.picks[playerId]),
          opponentSubmitted: opponent
            ? Boolean(round.picks[opponent.id])
            : false,
          winnerId: round.winnerId,
          yourTotal: reveal ? round.totals[playerId] : null,
          opponentTotal: reveal && opponent ? round.totals[opponent.id] : null,
          yourPicks: round.picks[playerId] || [],
          // Locked picks become public immediately so the other player cannot
          // choose the same sealed pack. Values remain hidden until resolution.
          opponentPicks: opponent ? round.picks[opponent.id] || [] : [],
          packs: round.packs.map((pack) => ({
            index: pack.index,
            name: pack.name,
            value: reveal ? pack.value : null,
          })),
        }
      : null,
  };
}

export class RaymondDuelLobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS duel_state (
          singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
          state_json TEXT NOT NULL
        )
      `);
    });
  }

  readState() {
    const row = this.ctx.storage.sql
      .exec("SELECT state_json FROM duel_state WHERE singleton = 1")
      .toArray()[0];
    return row ? JSON.parse(row.state_json) : null;
  }

  writeState(state) {
    this.ctx.storage.sql.exec(
      "INSERT INTO duel_state (singleton, state_json) VALUES (1, ?) ON CONFLICT(singleton) DO UPDATE SET state_json = excluded.state_json",
      JSON.stringify(state),
    );
  }

  broadcastState(state) {
    for (const socket of this.ctx.getWebSockets()) {
      try {
        const attachment = socket.deserializeAttachment();
        const playerId = cleanId(attachment && attachment.playerId);
        socket.send(
          JSON.stringify({
            type: "state",
            state: publicState(state, playerId),
          }),
        );
      } catch (_error) {
        try {
          socket.close(1011, "Unable to update duel");
        } catch (_closeError) {
          /* Socket is already gone. */
        }
      }
    }
  }

  // acceptWebSocket() above opts this Durable Object into the WebSocket
  // hibernation API, which delivers socket events through these handlers
  // instead of addEventListener. Without them the runtime has nowhere to
  // deliver a close, so dead sockets pile up in getWebSockets().
  async webSocketMessage() {
    // Clients are receive-only; picks and leaves travel over HTTP.
  }

  async webSocketClose(socket) {
    try {
      socket.close();
    } catch (_error) {
      /* Socket is already gone. */
    }
  }

  async webSocketError(socket) {
    try {
      socket.close();
    } catch (_error) {
      /* Socket is already gone. */
    }
  }

  async fetch(request) {
    if (request.headers.get("upgrade") !== "websocket")
      return new Response("WebSocket required", { status: 426 });
    const url = new URL(request.url);
    const state = this.readState();
    const player = this.authorize(
      state,
      url.searchParams.get("playerId"),
      url.searchParams.get("token"),
    );
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ playerId: player.id });
    server.send(
      JSON.stringify({ type: "state", state: publicState(state, player.id) }),
    );
    return new Response(null, { status: 101, webSocket: client });
  }

  async create(code, visibility, rawPlayer) {
    if (this.readState()) return null;
    const playerId = cleanId(rawPlayer && rawPlayer.playerId);
    if (!playerId) throw new Error("Player id is required");
    const token = randomToken();
    const state = {
      code,
      visibility: visibility === "public" ? "public" : "private",
      status: "waiting",
      players: [
        { id: playerId, name: cleanName(rawPlayer.name), token, wins: 0 },
      ],
      rounds: [],
      winnerId: null,
      createdAt: Date.now(),
    };
    this.writeState(state);
    this.broadcastState(state);
    return { token, state: publicState(state, playerId) };
  }

  async join(rawPlayer) {
    const state = this.readState();
    if (!state) throw new Error("Lobby not found");
    const playerId = cleanId(rawPlayer && rawPlayer.playerId);
    if (!playerId) throw new Error("Player id is required");
    const existing = state.players.find((entry) => entry.id === playerId);
    // A lobby credential is only issued once. Returning it from join() would let
    // anyone impersonate a player whose public id they know.
    if (existing) throw new Error("Player is already in this lobby");
    if (state.players.length >= 2 || state.status !== "waiting")
      throw new Error("Lobby is full");
    const token = randomToken();
    state.players.push({
      id: playerId,
      name: cleanName(rawPlayer.name),
      token,
      wins: 0,
    });
    state.status = "playing";
    state.rounds.push(makeRound(1));
    this.writeState(state);
    this.broadcastState(state);
    return { token, state: publicState(state, playerId) };
  }

  async getState(playerId, token) {
    const state = this.readState();
    this.authorize(state, playerId, token);
    return publicState(state, cleanId(playerId));
  }

  async pick(playerId, token, rawRoundNumber, rawPicks) {
    const state = this.readState();
    const player = this.authorize(state, playerId, token);
    if (state.status !== "playing")
      throw new Error("This duel is not accepting picks");
    const round = state.rounds[state.rounds.length - 1];
    const roundNumber = Number(rawRoundNumber);
    if (
      !Number.isInteger(roundNumber) ||
      !round ||
      round.number !== roundNumber
    ) {
      throw new Error("This round is no longer accepting picks");
    }
    if (round.complete || round.picks[player.id])
      throw new Error("Picks already submitted");
    const picks = Array.isArray(rawPicks)
      ? [...new Set(rawPicks.map(Number))]
      : [];
    if (
      picks.length !== PICKS_PER_ROUND ||
      picks.some(
        (index) =>
          !Number.isInteger(index) || index < 0 || index >= PACKS_PER_ROUND,
      )
    ) {
      throw new Error(`Choose exactly ${PICKS_PER_ROUND} different packs`);
    }
    const opponent = state.players.find((entry) => entry.id !== player.id);
    const lockedByOpponent = new Set(
      opponent ? round.picks[opponent.id] || [] : [],
    );
    if (picks.some((index) => lockedByOpponent.has(index))) {
      throw new Error("One or more packs were already locked by your opponent");
    }
    round.picks[player.id] = picks;
    if (Object.keys(round.picks).length === 2) {
      for (const contender of state.players) {
        round.totals[contender.id] = round.picks[contender.id].reduce(
          (sum, index) => sum + round.packs[index].value,
          0,
        );
      }
      const [first, second] = state.players;
      if (round.totals[first.id] !== round.totals[second.id]) {
        round.winnerId =
          round.totals[first.id] > round.totals[second.id]
            ? first.id
            : second.id;
        state.players.find((entry) => entry.id === round.winnerId).wins += 1;
      }
      round.complete = true;
      const champion = state.players.find(
        (entry) => entry.wins >= ROUNDS_TO_WIN,
      );
      if (champion) {
        state.status = "complete";
        state.winnerId = champion.id;
      } else {
        state.rounds.push(makeRound(round.number + 1));
      }
    }
    this.writeState(state);
    this.broadcastState(state);
    return publicState(state, player.id);
  }

  async leave(playerId, token) {
    const state = this.readState();
    const player = this.authorize(state, playerId, token);
    if (state.status === "complete" || state.status === "abandoned")
      return publicState(state, player.id);
    const opponent = state.players.find((entry) => entry.id !== player.id);
    if (opponent) {
      opponent.wins = ROUNDS_TO_WIN;
      state.winnerId = opponent.id;
      state.status = "complete";
    } else {
      state.status = "abandoned";
    }
    this.writeState(state);
    this.broadcastState(state);
    return publicState(state, player.id);
  }

  authorize(state, rawPlayerId, token) {
    if (!state) throw new Error("Lobby not found");
    const playerId = cleanId(rawPlayerId);
    const player = state.players.find((entry) => entry.id === playerId);
    if (!player || !token || player.token !== token)
      throw new Error("Invalid duel credentials");
    return player;
  }
}

export class RaymondDuelMatchmaker extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS public_queue (
          singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
          lobby_code TEXT NOT NULL,
          player_id TEXT NOT NULL,
          created_at INTEGER NOT NULL DEFAULT 0
        )
      `);
      const columns = this.ctx.storage.sql
        .exec("PRAGMA table_info(public_queue)")
        .toArray();
      if (!columns.some((column) => column.name === "created_at")) {
        this.ctx.storage.sql.exec(
          "ALTER TABLE public_queue ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0",
        );
      }
    });
  }

  async findMatch(rawPlayer) {
    const playerId = cleanId(rawPlayer && rawPlayer.playerId);
    if (!playerId) throw new Error("Player id is required");
    const waiting = this.ctx.storage.sql
      .exec(
        "SELECT lobby_code, player_id, created_at FROM public_queue WHERE singleton = 1",
      )
      .toArray()[0];
    if (
      waiting &&
      waiting.player_id === playerId &&
      Date.now() - waiting.created_at < PUBLIC_LOBBY_TTL_MS
    ) {
      throw new Error("Player is already waiting for a public match");
    }
    if (waiting) {
      // Claim the queue slot before crossing the DO boundary. A second request
      // can now create a new waiting lobby instead of joining the same match.
      this.ctx.storage.sql.exec("DELETE FROM public_queue WHERE singleton = 1");
      if (
        waiting.player_id !== playerId &&
        Date.now() - waiting.created_at < PUBLIC_LOBBY_TTL_MS
      ) {
        const lobby = this.env.RAYMOND_DUELS.getByName(waiting.lobby_code);
        try {
          return await lobby.join(rawPlayer);
        } catch (error) {
          // Expected when the queued lobby was abandoned before anyone joined:
          // fall through and open a fresh one rather than failing the request.
          console.log(
            JSON.stringify({
              event: "duel_match_join_skipped",
              code: waiting.lobby_code,
              reason: String(error),
            }),
          );
        }
      }
    }

    const code = `PUB-${randomToken(6).toUpperCase()}`;
    const lobby = this.env.RAYMOND_DUELS.getByName(code);
    const created = await lobby.create(code, "public", rawPlayer);
    if (!created) throw new Error("Unable to create public lobby");
    this.ctx.storage.sql.exec(
      "INSERT INTO public_queue (singleton, lobby_code, player_id, created_at) VALUES (1, ?, ?, ?) ON CONFLICT(singleton) DO UPDATE SET lobby_code = excluded.lobby_code, player_id = excluded.player_id, created_at = excluded.created_at",
      code,
      playerId,
      Date.now(),
    );
    return created;
  }
}

export function newPrivateCode() {
  return randomToken(4).toUpperCase();
}
