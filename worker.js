const VALID_TRACKS = ["basmati-peak-ridge", "blueslick", "soamer-limpson"];

const DEFAULT_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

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

  if (!username) return null;
  if (!Number.isFinite(time) || time < 3 || time > 3600) return null;
  if (!Number.isFinite(styleScore) || styleScore < 0 || styleScore > 500000) return null;
  if (!Number.isFinite(score) || score < 0 || score > 500000) return null;

  return {
    username,
    characterId: characterId || "bent-creek-dad",
    characterName: characterName || "Neighborhood Dad Tom",
    time: Math.round(time * 1000) / 1000,
    styleScore: Math.round(styleScore),
    score: Math.round(score),
    date,
  };
}

// Keep top 20 by Score, top 20 by Time, and top 20 by Steeze so pure speed or steeze records survive.
function pruneTrailEntries(entries) {
  const byKey = new Map();
  for (const raw of entries) {
    const clean = sanitizeEntry(raw);
    if (!clean) continue;
    const key = `${clean.username}|${clean.characterId}|${clean.time}|${clean.score}|${clean.date}`;
    if (!byKey.has(key)) byKey.set(key, clean);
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
      const results = await Promise.all(
        VALID_TRACKS.map(async (trackId) => {
          const data = await kv.get(`track-${trackId}`, "json");
          return [trackId, Array.isArray(data) ? pruneTrailEntries(data) : []];
        })
      );
      const leaderboards = Object.fromEntries(results);
      return Response.json({ ok: true, leaderboards }, { status: 200, headers: DEFAULT_HEADERS });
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

      return Response.json(
        { ok: true, trackId, entries: pruned },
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/leaderboard") {
      return handleLeaderboard(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
