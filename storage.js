// Browser localStorage Personal Records & Best Run Persistence
// Only crossing the Finish Banner increments a rider's completed run counter.

import {
  CHARACTERS,
  TRACKS,
  getCharacterById,
  getTrackById,
} from "./characters.js";

const STORAGE_KEY = "pisgah_sketchbook_mtb_progress_v1";
const LOCAL_REPLAYS_KEY = "pisgah_sketchbook_mtb_local_replays_v1";
const LOCAL_STATS_KEY = "pisgah_sketchbook_mtb_local_stats_v1";
const CONTROL_PRESET_KEY = "tsuga_flow_control_preset_v1";
const LEADERBOARD_ENDPOINT = "/api/leaderboard";
const REPLAYS_ENDPOINT = "/api/replays";
const STATS_ENDPOINT = "/api/stats";

export function loadControlPreset() {
  try {
    const val = window.localStorage.getItem(CONTROL_PRESET_KEY);
    return val === "toms-way" ? "toms-way" : "default";
  } catch {
    return "default";
  }
}

export function saveControlPreset(preset) {
  const clean = preset === "toms-way" ? "toms-way" : "default";
  try {
    window.localStorage.setItem(CONTROL_PRESET_KEY, clean);
  } catch {
    // Ignore storage quota or private-mode restrictions gracefully
  }
}

export function sanitizeLeaderboardList(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter(
      (e) =>
        e &&
        typeof e.username === "string" &&
        typeof e.score === "number" &&
        typeof e.time === "number"
    )
    .map((e) => {
      const item = {
        username: e.username.trim().slice(0, 18) || "Guest Rider",
        characterId: typeof e.characterId === "string" ? e.characterId : CHARACTERS[0].id,
        characterName:
          typeof e.characterName === "string"
            ? e.characterName
            : getCharacterById(e.characterId).name,
        time: e.time,
        styleScore: typeof e.styleScore === "number" ? Math.round(e.styleScore) : 0,
        score: Math.round(e.score),
        date: typeof e.date === "number" ? e.date : 0,
      };
      if (typeof e.replayId === "string" && /^[A-Za-z0-9_-]{6,16}$/.test(e.replayId.trim())) {
        item.replayId = e.replayId.trim();
      }
      return item;
    })
    .sort((a, b) => b.score - a.score || a.time - b.time)
    .slice(0, 60);
}

export function createDefaultProgress() {
  const runs = {};
  const unlocked = {};
  const best = {};
  const trackBest = {};
  const leaderboards = {};
  for (const c of CHARACTERS) {
    runs[c.id] = 0;
    unlocked[c.id] = (c.unlockRuns || 0) === 0;
    best[c.id] = { bestTime: null, bestScore: 0, highestSteeze: 0 };
  }
  for (const t of TRACKS) {
    trackBest[t.id] = { topSpeedMph: 0, highestSteeze: 0, fastestTime: null };
    leaderboards[t.id] = [];
  }
  return {
    username: "",
    completedRuns: 0,
    announcedUnlocks: [],
    runs,
    unlocked,
    best,
    trackBest,
    leaderboards,
    unlockAllDev: false,
    selectedCharacterId: CHARACTERS[0].id,
    selectedTrackId: "basmati-peak-ridge",
  };
}

export function loadProgress() {
  const base = createDefaultProgress();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return base;

    for (const c of CHARACTERS) {
      if (parsed.runs && typeof parsed.runs[c.id] === "number" && parsed.runs[c.id] >= 0) {
        base.runs[c.id] = Math.floor(parsed.runs[c.id]);
      }
      if (parsed.best && parsed.best[c.id]) {
        const b = parsed.best[c.id];
        base.best[c.id] = {
          bestTime: typeof b.bestTime === "number" ? b.bestTime : null,
          bestScore: typeof b.bestScore === "number" ? b.bestScore : 0,
          highestSteeze:
            typeof b.highestSteeze === "number" && b.highestSteeze >= 0
              ? Math.round(b.highestSteeze)
              : 0,
        };
      }
    }

    for (const t of TRACKS) {
      if (parsed.trackBest && parsed.trackBest[t.id]) {
        const tb = parsed.trackBest[t.id];
        base.trackBest[t.id] = {
          topSpeedMph: typeof tb.topSpeedMph === "number" && tb.topSpeedMph >= 0 ? tb.topSpeedMph : 0,
          highestSteeze: typeof tb.highestSteeze === "number" && tb.highestSteeze >= 0 ? tb.highestSteeze : 0,
          fastestTime: typeof tb.fastestTime === "number" ? tb.fastestTime : null,
        };
      }
      if (parsed.leaderboards && Array.isArray(parsed.leaderboards[t.id])) {
        base.leaderboards[t.id] = sanitizeLeaderboardList(parsed.leaderboards[t.id]);
      }
    }

    if (typeof parsed.username === "string") {
      base.username = parsed.username.trim().replace(/\s+/g, " ").slice(0, 18);
    }

    if (typeof parsed.completedRuns === "number" && parsed.completedRuns >= 0) {
      base.completedRuns = Math.floor(parsed.completedRuns);
    }

    if (Array.isArray(parsed.announcedUnlocks)) {
      base.announcedUnlocks = parsed.announcedUnlocks.filter((k) => typeof k === "string");
    }

    for (const c of CHARACTERS) {
      base.unlocked[c.id] = isCharacterUnlocked(base, c.id);
    }

    // Backfill per-rider highestSteeze from saved leaderboards if not stored yet
    for (const t of TRACKS) {
      const entries = base.leaderboards[t.id] || [];
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        if (base.best[e.characterId] && e.styleScore > base.best[e.characterId].highestSteeze) {
          base.best[e.characterId].highestSteeze = Math.round(e.styleScore);
        }
      }
    }

    // Backfill Basmati Peak Ridge fastestTime from any previously saved character best times
    if (
      base.trackBest["basmati-peak-ridge"] &&
      base.trackBest["basmati-peak-ridge"].fastestTime === null
    ) {
      let minTime = null;
      for (const c of CHARACTERS) {
        const bt = base.best[c.id]?.bestTime;
        if (typeof bt === "number" && (minTime === null || bt < minTime)) {
          minTime = bt;
        }
      }
      if (minTime !== null) {
        base.trackBest["basmati-peak-ridge"].fastestTime = minTime;
      }
    }

    base.unlockAllDev = Boolean(parsed.unlockAllDev);
    if (typeof parsed.selectedCharacterId === "string") {
      const candidate = getCharacterById(parsed.selectedCharacterId);
      base.selectedCharacterId = isCharacterUnlocked(base, candidate.id)
        ? candidate.id
        : CHARACTERS[0].id;
    }
    if (typeof parsed.selectedTrackId === "string") {
      const candidateTrack = getTrackById(parsed.selectedTrackId);
      base.selectedTrackId = isTrackUnlocked(base, candidateTrack.id)
        ? candidateTrack.id
        : TRACKS[0].id;
    }
    return base;
  } catch {
    return base;
  }
}

export function saveProgress(progress) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or private-mode restrictions gracefully
  }
}

export function getCompletedRuns(progress) {
  const n = Number(progress?.completedRuns);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

export function isCharacterUnlocked(progress, charId) {
  const char = getCharacterById(charId);
  return getCompletedRuns(progress) >= (char.unlockRuns || 0);
}

export function isTrackUnlocked(progress, trackId) {
  const track = getTrackById(trackId);
  return getCompletedRuns(progress) >= (track.unlockRuns || 0);
}

export function getRunsNeeded(progress, requiredRuns) {
  return Math.max(0, (requiredRuns || 0) - getCompletedRuns(progress));
}

export function formatRunsRemaining(remaining) {
  const n = Math.max(0, Math.floor(Number(remaining) || 0));
  return `Complete ${n} more ${n === 1 ? "run" : "runs"} to unlock`;
}

export function getPendingUnlocks(progress) {
  const completed = getCompletedRuns(progress);
  const announced = new Set(Array.isArray(progress?.announcedUnlocks) ? progress.announcedUnlocks : []);
  const characters = CHARACTERS.filter(
    (c) => (c.unlockRuns || 0) > 0 && completed >= c.unlockRuns && !announced.has(`char:${c.id}`)
  );
  const trails = TRACKS.filter(
    (t) => (t.unlockRuns || 0) > 0 && completed >= t.unlockRuns && !announced.has(`track:${t.id}`)
  );
  const keys = [
    ...characters.map((c) => `char:${c.id}`),
    ...trails.map((t) => `track:${t.id}`),
  ];
  return { characters, trails, keys };
}

export function markUnlocksAnnounced(progress, keys) {
  const existing = Array.isArray(progress?.announcedUnlocks) ? progress.announcedUnlocks : [];
  const merged = Array.from(new Set([...existing, ...(Array.isArray(keys) ? keys : [])]));
  const next = {
    ...progress,
    announcedUnlocks: merged,
  };
  saveProgress(next);
  return next;
}

export function setUsername(progress, rawName) {
  const clean = String(rawName || "").trim().replace(/\s+/g, " ").slice(0, 18);
  const next = {
    ...progress,
    username: clean || "Guest Rider",
  };
  saveProgress(next);
  return next;
}

// Called ONLY when crossing the Finish Banner (never on crash or [R] restart)
export function recordCompletedRun(
  progress,
  charId,
  { time, score, styleScore = 0, topSpeedMph = 0, trackId = "basmati-peak-ridge" }
) {
  const nextLeaderboards = {};
  for (const t of TRACKS) {
    nextLeaderboards[t.id] = Array.isArray(progress.leaderboards?.[t.id])
      ? [...progress.leaderboards[t.id]]
      : [];
  }

  const next = {
    ...progress,
    completedRuns: getCompletedRuns(progress) + 1,
    announcedUnlocks: Array.isArray(progress.announcedUnlocks)
      ? [...progress.announcedUnlocks]
      : [],
    runs: { ...progress.runs },
    unlocked: { ...progress.unlocked },
    best: { ...progress.best },
    trackBest: { ...progress.trackBest },
    leaderboards: nextLeaderboards,
  };

  next.runs[charId] = (next.runs[charId] || 0) + 1;

  const prevBest = next.best[charId] || { bestTime: null, bestScore: 0, highestSteeze: 0 };
  next.best[charId] = {
    bestTime: prevBest.bestTime === null ? time : Math.min(prevBest.bestTime, time),
    bestScore: Math.max(prevBest.bestScore, score),
    highestSteeze: Math.max(prevBest.highestSteeze || 0, Math.round(styleScore)),
  };

  const prevTrack = next.trackBest[trackId] || { topSpeedMph: 0, highestSteeze: 0, fastestTime: null };
  next.trackBest[trackId] = {
    topSpeedMph: Math.max(prevTrack.topSpeedMph || 0, Math.round(topSpeedMph * 10) / 10),
    highestSteeze: Math.max(prevTrack.highestSteeze || 0, Math.round(styleScore)),
    fastestTime: prevTrack.fastestTime === null ? time : Math.min(prevTrack.fastestTime, time),
  };

  const entry = {
    username: next.username || "Guest Rider",
    characterId: charId,
    characterName: getCharacterById(charId).name,
    time,
    styleScore: Math.round(styleScore),
    score: Math.round(score),
    date: Date.now(),
  };
  const board = next.leaderboards[trackId] || [];
  board.push(entry);
  board.sort((a, b) => b.score - a.score || a.time - b.time);
  next.leaderboards[trackId] = board.slice(0, 60);

  for (const c of CHARACTERS) {
    next.unlocked[c.id] = isCharacterUnlocked(next, c.id);
  }

  const newlyUnlocked = getPendingUnlocks(next);
  saveProgress(next);
  return { progress: next, newlyUnlocked };
}

export function resetAllProgress(keepUsername = "") {
  const fresh = createDefaultProgress();
  if (typeof keepUsername === "string" && keepUsername.trim()) {
    fresh.username = keepUsername.trim().slice(0, 18);
  }
  saveProgress(fresh);
  return fresh;
}

// Personal-record summary line for the post-run scorecard
export function getScorecardUnlockNote(progress, activeCharId) {
  const activeChar = getCharacterById(activeCharId);
  const completedRuns = getCompletedRuns(progress);
  const highestSteeze = progress.best[activeCharId]?.highestSteeze || 0;
  return `${activeChar.name} · Total Completed Runs: ${completedRuns} · Highest Steeze: ${highestSteeze.toLocaleString()} pts`;
}

export function loadLocalStats() {
  try {
    const raw = window.localStorage.getItem(LOCAL_STATS_KEY);
    if (!raw) return { runsCompleted: 0, runsCrashed: 0 };
    const parsed = JSON.parse(raw);
    return {
      runsCompleted: Math.max(0, Math.floor(Number(parsed?.runsCompleted) || 0)),
      runsCrashed: Math.max(0, Math.floor(Number(parsed?.runsCrashed) || 0)),
    };
  } catch {
    return { runsCompleted: 0, runsCrashed: 0 };
  }
}

export function saveLocalStats(stats) {
  const clean = {
    runsCompleted: Math.max(0, Math.floor(Number(stats?.runsCompleted) || 0)),
    runsCrashed: Math.max(0, Math.floor(Number(stats?.runsCrashed) || 0)),
  };
  try {
    window.localStorage.setItem(LOCAL_STATS_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota or private-mode restrictions gracefully
  }
  return clean;
}

export async function reportGlobalStatEvent(event) {
  if (event !== "complete" && event !== "crash") {
    return { online: false, stats: loadLocalStats() };
  }
  const local = loadLocalStats();
  if (event === "complete") local.runsCompleted += 1;
  else if (event === "crash") local.runsCrashed += 1;
  saveLocalStats(local);

  try {
    const resp = await fetch(STATS_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event }),
    });
    if (!resp.ok) return { online: false, stats: local };
    const data = await resp.json();
    if (!data || !data.ok || !data.stats) {
      return { online: false, stats: local };
    }
    const synced = saveLocalStats(data.stats);
    return { online: true, stats: synced };
  } catch {
    return { online: false, stats: local };
  }
}

export async function fetchGlobalLeaderboards() {
  try {
    const resp = await fetch(LEADERBOARD_ENDPOINT, { cache: "no-store" });
    if (!resp.ok) return { online: false, leaderboards: null, stats: null };
    const data = await resp.json();
    if (!data || !data.ok || !data.leaderboards) {
      return { online: false, leaderboards: null, stats: null };
    }
    return {
      online: true,
      leaderboards: data.leaderboards,
      stats: data.stats || null,
    };
  } catch {
    return { online: false, leaderboards: null, stats: null };
  }
}

export async function submitGlobalRun(runData) {
  try {
    const resp = await fetch(LEADERBOARD_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(runData),
    });
    if (!resp.ok) return { online: false };
    const data = await resp.json();
    if (!data || !data.ok || !Array.isArray(data.entries)) {
      return { online: false };
    }
    return { online: true, trackId: data.trackId, entries: data.entries };
  } catch {
    return { online: false };
  }
}

export function mergeGlobalLeaderboards(progress, remoteLeaderboards) {
  const nextBoards = { ...(progress.leaderboards || {}) };
  for (const t of TRACKS) {
    if (remoteLeaderboards && Array.isArray(remoteLeaderboards[t.id])) {
      nextBoards[t.id] = sanitizeLeaderboardList(remoteLeaderboards[t.id]);
    } else if (!Array.isArray(nextBoards[t.id])) {
      nextBoards[t.id] = [];
    }
  }
  const next = { ...progress, leaderboards: nextBoards };
  saveProgress(next);
  return next;
}

// Mirrors worker.js pruneTrailEntries (top 20 by Score, top 20 by Time, or top 20 by Steeze)
export function wouldQualifyForLeaderboard(entries, { time, score, styleScore }) {
  const list = Array.isArray(entries) ? entries : [];
  if (list.length < 20) return true;

  const byScore = [...list].sort((a, b) => b.score - a.score || a.time - b.time);
  if (score >= byScore[19].score) return true;

  const byTime = [...list].sort((a, b) => a.time - b.time || b.score - a.score);
  if (time <= byTime[19].time) return true;

  const bySteeze = [...list].sort((a, b) => b.styleScore - a.styleScore || a.time - b.time);
  if (styleScore >= bySteeze[19].styleScore) return true;

  return false;
}

function loadLocalReplayStore() {
  try {
    const raw = window.localStorage.getItem(LOCAL_REPLAYS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalReplayStore(records) {
  try {
    window.localStorage.setItem(LOCAL_REPLAYS_KEY, JSON.stringify(records.slice(0, 6)));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function saveLocalReplay(record) {
  if (!record || !record.id) return;
  const existing = loadLocalReplayStore().filter((r) => r && r.id !== record.id);
  existing.unshift(record);
  saveLocalReplayStore(existing);
}

export function getLocalReplaySummaries() {
  return loadLocalReplayStore()
    .filter((r) => r && r.id)
    .map(({ payload: _payload, ...summary }) => summary);
}

export function getLocalReplayById(id) {
  if (!id) return null;
  return loadLocalReplayStore().find((r) => r && r.id === id) || null;
}

export async function uploadReplay(replayData) {
  try {
    const resp = await fetch(REPLAYS_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(replayData),
    });
    const data = await resp.json().catch(() => null);
    if (!resp.ok || !data || !data.ok || !data.id) {
      return { online: false, error: data?.error || `HTTP ${resp.status}` };
    }
    const fullRecord = {
      ...(data.summary || {}),
      id: data.id,
      payload: replayData.payload,
    };
    saveLocalReplay(fullRecord);
    return { online: true, id: data.id, summary: data.summary };
  } catch {
    return { online: false, error: "Offline" };
  }
}

export async function fetchReplaysIndex() {
  try {
    const resp = await fetch(REPLAYS_ENDPOINT, { cache: "no-store" });
    if (!resp.ok) return { online: false, replays: getLocalReplaySummaries() };
    const data = await resp.json();
    if (!data || !data.ok || !Array.isArray(data.replays)) {
      return { online: false, replays: getLocalReplaySummaries() };
    }
    return { online: true, replays: data.replays };
  } catch {
    return { online: false, replays: getLocalReplaySummaries() };
  }
}

export async function fetchReplayById(id) {
  const cleanId = String(id || "").trim();
  if (!cleanId) return { online: false, replay: null, notFound: true };
  try {
    const resp = await fetch(`${REPLAYS_ENDPOINT}/${encodeURIComponent(cleanId)}`, {
      cache: "no-store",
    });
    if (resp.status === 404) {
      const local = getLocalReplayById(cleanId);
      return local
        ? { online: false, replay: local, notFound: false }
        : { online: true, replay: null, notFound: true };
    }
    if (!resp.ok) {
      const local = getLocalReplayById(cleanId);
      return { online: false, replay: local, notFound: !local };
    }
    const data = await resp.json();
    if (!data || !data.ok || !data.replay) {
      const local = getLocalReplayById(cleanId);
      return { online: false, replay: local, notFound: !local };
    }
    return { online: true, replay: data.replay, notFound: false };
  } catch {
    const local = getLocalReplayById(cleanId);
    return { online: false, replay: local, notFound: !local };
  }
}
