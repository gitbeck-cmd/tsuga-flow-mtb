const VALID_TRACKS = ["basmati-peak-ridge", "blueslick", "soamer-limpson", "frontdoor", "rampage"];
const MAX_REPLAY_BYTES = 250 * 1024;
const MAX_REPLAY_INDEX = 60;
const ID_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

const DEFAULT_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

function generateReplayId(length = 8) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let id = "";
  for (let i = 0; i < length; i++) {
    id += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  }
  return id;
}

function sanitizeReplayId(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!/^[A-Za-z0-9_-]{6,16}$/.test(trimmed)) return "";
  return trimmed;
}

function sanitizeEntry(raw) {
  if (!raw || typeof raw !== "object") return null;

  const username = String(raw.username || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 18);
  const characterId = String(raw.characterId || "bent-creek-dad")
    .trim()
    .slice(0, 32);
  const characterName = String(raw.characterName || "Neighborhood Dad Tom")
    .trim()
    .slice(0, 32);

  const time = Number(raw.time);
  const styleScore = Number(raw.styleScore ?? 0);
  const score = Number(raw.score);
  const date = Number(raw.date) || Date.now();
  const replayId = sanitizeReplayId(raw.replayId);

  if (!username) return null;
  if (!Number.isFinite(time) || time < 3 || time > 3600) return null;
  if (!Number.isFinite(styleScore) || styleScore < 0 || styleScore > 500000) return null;
  if (!Number.isFinite(score) || score < 0 || score > 500000) return null;

  const clean = {
    username,
    characterId: characterId || "bent-creek-dad",
    characterName: characterName || "Neighborhood Dad Tom",
    time: Math.round(time * 1000) / 1000,
    styleScore: Math.round(styleScore),
    score: Math.round(score),
    date,
  };
  if (replayId) clean.replayId = replayId;
  return clean;
}

// Keep top 20 by Score, top 20 by Time, and top 20 by Steeze so pure speed or steeze records survive.
function pruneTrailEntries(entries) {
  const byKey = new Map();
  for (const raw of entries) {
    const clean = sanitizeEntry(raw);
    if (!clean) continue;
    const key = `${clean.username}|${clean.characterId}|${clean.time}|${clean.score}|${clean.date}`;
    const existing = byKey.get(key);
    if (!existing || (!existing.replayId && clean.replayId)) {
      byKey.set(key, clean);
    }
  }
  const all = Array.from(byKey.values());
  const topScore = [...all].sort((a, b) => b.score - a.score || a.time - b.time).slice(0, 20);
  const topTime = [...all].sort((a, b) => a.time - b.time || b.score - a.score).slice(0, 20);
  const topSteeze = [...all].sort((a, b) => b.styleScore - a.styleScore || a.time - b.time).slice(0, 20);

  const merged = new Map();
  for (const list of [topScore, topTime, topSteeze]) {
    for (const item of list) {
      const k = `${item.username}|${item.characterId}|${item.time}|${item.score}|${item.date}`;
      merged.set(k, item);
    }
  }
  return Array.from(merged.values())
    .sort((a, b) => b.score - a.score || a.time - b.time)
    .slice(0, 60);
}

function sanitizeReplaySummary(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = sanitizeReplayId(raw.id);
  if (!id) return null;
  const trackId = VALID_TRACKS.includes(raw.track_id) ? raw.track_id : "basmati-peak-ridge";
  return {
    id,
    player_name: String(raw.player_name || "Guest Rider").trim().replace(/\s+/g, " ").slice(0, 18) || "Guest Rider",
    character_id: String(raw.character_id || "bent-creek-dad").trim().slice(0, 32),
    character_name: String(raw.character_name || "Neighborhood Dad Tom").trim().slice(0, 32),
    track_id: trackId,
    track_name: String(raw.track_name || "Jasmine Pinnacle Ridge").trim().slice(0, 40),
    outcome: raw.outcome === "crashed" ? "crashed" : "finished",
    score: Math.max(0, Math.min(500000, Math.round(Number(raw.score) || 0))),
    style_score: Math.max(0, Math.min(500000, Math.round(Number(raw.style_score) || 0))),
    duration_ms: Math.max(0, Math.min(3600000, Math.round(Number(raw.duration_ms) || 0))),
    created_at: Number(raw.created_at) || Date.now(),
    source: raw.source === "leaderboard" ? "leaderboard" : "shared",
  };
}

function sanitizeGlobalStats(raw) {
  const runsCompleted = Math.max(0, Math.floor(Number(raw?.runsCompleted) || 0));
  const runsCrashed = Math.max(0, Math.floor(Number(raw?.runsCrashed) || 0));
  return { runsCompleted, runsCrashed };
}

async function handleLeaderboard(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: DEFAULT_HEADERS });
  }

  const kv = env.LEADERBOARD_KV;
  if (!kv) {
    return Response.json(
      { ok: false, error: "LEADERBOARD_KV binding is not configured" },
      { status: 503, headers: DEFAULT_HEADERS }
    );
  }

  try {
    if (request.method === "GET") {
      const [results, rawStats] = await Promise.all([
        Promise.all(
          VALID_TRACKS.map(async (trackId) => {
            const data = await kv.get(`track-${trackId}`, "json");
            return [trackId, Array.isArray(data) ? pruneTrailEntries(data) : []];
          })
        ),
        kv.get("global-stats", "json"),
      ]);
      const leaderboards = Object.fromEntries(results);
      const stats = sanitizeGlobalStats(rawStats);
      return Response.json({ ok: true, leaderboards, stats }, { status: 200, headers: DEFAULT_HEADERS });
    }

    if (request.method === "POST") {
      const body = await request.json();
      const trackId = typeof body?.trackId === "string" ? body.trackId.trim() : "";
      if (!VALID_TRACKS.includes(trackId)) {
        return Response.json(
          { ok: false, error: "Invalid trackId" },
          { status: 400, headers: DEFAULT_HEADERS }
        );
      }

      const entry = sanitizeEntry(body);
      if (!entry) {
        return Response.json(
          { ok: false, error: "Invalid run payload" },
          { status: 400, headers: DEFAULT_HEADERS }
        );
      }

      const existing = await kv.get(`track-${trackId}`, "json");
      const list = Array.isArray(existing) ? existing : [];
      list.push(entry);
      const pruned = pruneTrailEntries(list);
      await kv.put(`track-${trackId}`, JSON.stringify(pruned));

      const madeLeaderboard = pruned.some(
        (item) =>
          item.username === entry.username &&
          item.time === entry.time &&
          item.score === entry.score &&
          item.date === entry.date
      );

      return Response.json(
        { ok: true, trackId, entries: pruned, madeLeaderboard },
        { status: 201, headers: DEFAULT_HEADERS }
      );
    }

    return new Response("Method Not Allowed", { status: 405, headers: DEFAULT_HEADERS });
  } catch (err) {
    return Response.json(
      { ok: false, error: err?.message || "Leaderboard storage error" },
      { status: 500, headers: DEFAULT_HEADERS }
    );
  }
}

async function handleReplays(request, env, replayIdParam = "") {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: DEFAULT_HEADERS });
  }

  const kv = env.LEADERBOARD_KV;
  if (!kv) {
    return Response.json(
      { ok: false, error: "LEADERBOARD_KV binding is not configured" },
      { status: 503, headers: DEFAULT_HEADERS }
    );
  }

  try {
    // GET /api/replays/:id -> fetch full replay
    if (request.method === "GET" && replayIdParam) {
      const id = sanitizeReplayId(replayIdParam);
      if (!id) {
        return Response.json(
          { ok: false, error: "Invalid replay ID" },
          { status: 400, headers: DEFAULT_HEADERS }
        );
      }
      const record = await kv.get(`replay-${id}`, "json");
      if (!record || typeof record !== "object") {
        return Response.json(
          { ok: false, error: "Replay not found" },
          { status: 404, headers: DEFAULT_HEADERS }
        );
      }
      return Response.json({ ok: true, replay: record }, { status: 200, headers: DEFAULT_HEADERS });
    }

    // GET /api/replays -> list recent saved replay summaries
    if (request.method === "GET") {
      const rawIndex = await kv.get("replays-index", "json");
      const list = Array.isArray(rawIndex)
        ? rawIndex.map(sanitizeReplaySummary).filter(Boolean).slice(0, MAX_REPLAY_INDEX)
        : [];
      return Response.json({ ok: true, replays: list }, { status: 200, headers: DEFAULT_HEADERS });
    }

    // POST /api/replays -> validate & store a new replay
    if (request.method === "POST" && !replayIdParam) {
      const rawText = await request.text();
      if (!rawText) {
        return Response.json(
          { ok: false, error: "Empty replay payload" },
          { status: 400, headers: DEFAULT_HEADERS }
        );
      }
      const byteSize = new TextEncoder().encode(rawText).byteLength;
      if (byteSize > MAX_REPLAY_BYTES) {
        return Response.json(
          { ok: false, error: `Replay exceeds max size (${MAX_REPLAY_BYTES} bytes)` },
          { status: 413, headers: DEFAULT_HEADERS }
        );
      }

      let body;
      try {
        body = JSON.parse(rawText);
      } catch {
        return Response.json(
          { ok: false, error: "Invalid JSON payload" },
          { status: 400, headers: DEFAULT_HEADERS }
        );
      }

      const trackId = typeof body?.track_id === "string" ? body.track_id.trim() : "";
      if (!VALID_TRACKS.includes(trackId)) {
        return Response.json(
          { ok: false, error: "Invalid track_id" },
          { status: 400, headers: DEFAULT_HEADERS }
        );
      }

      const payload = body?.payload;
      if (!payload || typeof payload !== "object" || !Array.isArray(payload.frames) || payload.frames.length < 2) {
        return Response.json(
          { ok: false, error: "Replay payload must include frames" },
          { status: 400, headers: DEFAULT_HEADERS }
        );
      }

      const id = generateReplayId(8);
      const summary = sanitizeReplaySummary({
        id,
        player_name: body.player_name,
        character_id: body.character_id,
        character_name: body.character_name,
        track_id: trackId,
        track_name: body.track_name,
        outcome: body.outcome,
        score: body.score,
        style_score: body.style_score,
        duration_ms: body.duration_ms,
        created_at: Date.now(),
        source: body.source,
      });

      const record = {
        ...summary,
        payload,
      };

      await kv.put(`replay-${id}`, JSON.stringify(record));

      // Update recent replays index
      const rawIndex = await kv.get("replays-index", "json");
      const prev = Array.isArray(rawIndex) ? rawIndex.map(sanitizeReplaySummary).filter(Boolean) : [];
      const nextIndex = [summary, ...prev.filter((item) => item.id !== id)].slice(0, MAX_REPLAY_INDEX);
      await kv.put("replays-index", JSON.stringify(nextIndex));

      return Response.json({ ok: true, id, summary }, { status: 201, headers: DEFAULT_HEADERS });
    }

    return new Response("Method Not Allowed", { status: 405, headers: DEFAULT_HEADERS });
  } catch (err) {
    return Response.json(
      { ok: false, error: err?.message || "Replay storage error" },
      { status: 500, headers: DEFAULT_HEADERS }
    );
  }
}

async function handleStats(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: DEFAULT_HEADERS });
  }

  const kv = env.LEADERBOARD_KV;
  if (!kv) {
    return Response.json(
      { ok: false, error: "LEADERBOARD_KV binding is not configured" },
      { status: 503, headers: DEFAULT_HEADERS }
    );
  }

  try {
    if (request.method === "GET") {
      const rawStats = await kv.get("global-stats", "json");
      return Response.json(
        { ok: true, stats: sanitizeGlobalStats(rawStats) },
        { status: 200, headers: DEFAULT_HEADERS }
      );
    }

    if (request.method === "POST") {
      const body = await request.json().catch(() => null);
      const event = typeof body?.event === "string" ? body.event.trim() : "";
      if (event !== "complete" && event !== "crash") {
        return Response.json(
          { ok: false, error: "Invalid stat event" },
          { status: 400, headers: DEFAULT_HEADERS }
        );
      }

      const current = sanitizeGlobalStats(await kv.get("global-stats", "json"));
      if (event === "complete") {
        current.runsCompleted += 1;
      } else if (event === "crash") {
        current.runsCrashed += 1;
      }
      await kv.put("global-stats", JSON.stringify(current));

      return Response.json({ ok: true, stats: current }, { status: 200, headers: DEFAULT_HEADERS });
    }

    return new Response("Method Not Allowed", { status: 405, headers: DEFAULT_HEADERS });
  } catch (err) {
    return Response.json(
      { ok: false, error: err?.message || "Stats storage error" },
      { status: 500, headers: DEFAULT_HEADERS }
    );
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/api/leaderboard") {
      return handleLeaderboard(request, env);
    }
    if (path === "/api/stats") {
      return handleStats(request, env);
    }
    if (path === "/api/replays") {
      return handleReplays(request, env, "");
    }
    if (path.startsWith("/api/replays/")) {
      const replayId = decodeURIComponent(path.slice("/api/replays/".length)).replace(/\/+$/, "");
      return handleReplays(request, env, replayId);
    }

    return env.ASSETS.fetch(request);
  },
};
