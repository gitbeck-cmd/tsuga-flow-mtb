// Browser localStorage Personal Records & Best Run Persistence
// Only crossing the Finish Banner increments a rider's completed run counter.

import {
  CHARACTERS,
  TRACKS,
  getCharacterById,
  getTrackById,
} from "./characters.js";

const STORAGE_KEY = "pisgah_sketchbook_mtb_progress_v1";
const LEADERBOARD_ENDPOINT = "/api/leaderboard";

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
    .map((e) => ({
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
    }))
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
    unlocked[c.id] = true;
    best[c.id] = { bestTime: null, bestScore: 0, highestSteeze: 0 };
  }
  for (const t of TRACKS) {
    trackBest[t.id] = { topSpeedMph: 0, highestSteeze: 0, fastestTime: null };
    leaderboards[t.id] = [];
  }
  return {
    username: "",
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

    // All 7 riders are unlocked immediately (personal records preserved)
    for (const c of CHARACTERS) {
      base.unlocked[c.id] = true;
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
      base.selectedTrackId = candidateTrack.unlocked ? candidateTrack.id : TRACKS[0].id;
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

export function isCharacterUnlocked() {
  return true;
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
    next.unlocked[c.id] = true;
  }

  saveProgress(next);
  return { progress: next, newlyUnlocked: [] };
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
  const totalRuns = progress.runs[activeCharId] || 0;
  const highestSteeze = progress.best[activeCharId]?.highestSteeze || 0;
  return `${activeChar.name} · Completed Runs: ${totalRuns} · Highest Steeze: ${highestSteeze.toLocaleString()} pts`;
}

export async function fetchGlobalLeaderboards() {
  try {
    const resp = await fetch(LEADERBOARD_ENDPOINT, { cache: "no-store" });
    if (!resp.ok) return { online: false, leaderboards: null };
    const data = await resp.json();
    if (!data || !data.ok || !data.leaderboards) {
      return { online: false, leaderboards: null };
    }
    return { online: true, leaderboards: data.leaderboards };
  } catch {
    return { online: false, leaderboards: null };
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
