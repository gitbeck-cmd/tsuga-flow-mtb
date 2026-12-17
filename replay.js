// Compact Run Replay Recorder & Smooth Interpolated Player
// Records 20 Hz bike/rider/ragdoll keyframes + discrete trick/popup events (~50-75 KB per run)
// and drives the real renderer via Matter.js body transforms + bike.syncPoseForRender().

import { AIR_TRICKS, AIR_TRICK_TIERS } from "./bike.js";

const { Body } = window.Matter;

const SAMPLE_INTERVAL = 0.05; // 20 Hz
const MAX_FRAMES = 2100; // ~105s max at 20 Hz (keeps payload well under 250 KB)
const PHASE_TO_CODE = { idle: 0, windup: 1, holding: 2, recovering: 3 };
const CODE_TO_PHASE = ["idle", "windup", "holding", "recovering"];

function r1(v) {
  return Math.round(v * 10) / 10;
}

function r3(v) {
  return Math.round(v * 1000) / 1000;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpAngle(a, b, t) {
  let diff = (b - a) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function wrapAngleDiff(a, b) {
  let diff = (b - a) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function captureFrame(tMs, bike) {
  const st = bike.state;
  const at = st.airTrick;
  const crashed = Boolean(st.crashed);
  const hasTrick = !crashed && at && at.phase !== "idle" && at.trick;
  const flags = (crashed ? 1 : 0) | (hasTrick ? 2 : 0);

  const frame = [
    Math.round(tMs),
    r1(st.frame.position.x),
    r1(st.frame.position.y),
    r3(st.frame.angle),
    r1(st.rearWheel.position.x),
    r1(st.rearWheel.position.y),
    r3(st.rearWheel.angle),
    r1(st.frontWheel.position.x),
    r1(st.frontWheel.position.y),
    r3(st.frontWheel.angle),
    r1(st.swingarm.position.x),
    r1(st.swingarm.position.y),
    r3(st.swingarm.angle),
    r3(st.frontTravel),
    r3(st.rearTravel),
    r3(st.pedalAngle),
    flags,
  ];

  if (crashed) {
    const rag = [
      r1(st.riderTorso.position.x),
      r1(st.riderTorso.position.y),
      r3(st.riderTorso.angle),
      r1(st.riderHead.position.x),
      r1(st.riderHead.position.y),
      r3(st.riderHead.angle),
    ];
    for (let i = 0; i < st.ragdollBodies.length; i++) {
      const b = st.ragdollBodies[i];
      rag.push(r1(b.position.x), r1(b.position.y), r3(b.angle));
    }
    frame.push(rag);
  } else if (hasTrick) {
    const trickIdx = Math.max(0, AIR_TRICKS.findIndex((t) => t.id === at.trick.id));
    const phaseCode = PHASE_TO_CODE[at.phase] || 0;
    const tierIdx = at.tier
      ? Math.max(0, AIR_TRICK_TIERS.findIndex((t) => t.id === at.tier.id))
      : 0;
    frame.push([
      trickIdx,
      phaseCode,
      tierIdx,
      r3(at.progress || 0),
      r3(at.amplitude || 0),
      r3(at.effectiveHoldTime || 0),
      Math.round(at.currentScore || 0),
    ]);
  }

  return frame;
}

export function createReplayRecorder() {
  let frames = [];
  let events = [];
  let elapsed = 0;
  let sampleAccum = 0;
  let postEndTimer = 0;
  let postEndLimit = 0;
  let stopped = false;

  function reset() {
    frames = [];
    events = [];
    elapsed = 0;
    sampleAccum = SAMPLE_INTERVAL; // Capture t=0 immediately on first step
    postEndTimer = 0;
    postEndLimit = 0;
    stopped = false;
  }

  function markEnded(outcome) {
    if (postEndLimit > 0) return;
    postEndLimit = outcome === "crashed" ? 1.45 : 0.65;
  }

  function step(dt, bike, isEnded) {
    if (stopped || !bike) return;
    elapsed += dt;
    sampleAccum += dt;

    if (isEnded) {
      postEndTimer += dt;
      if (postEndLimit > 0 && postEndTimer >= postEndLimit) {
        if (frames.length < MAX_FRAMES) {
          frames.push(captureFrame(elapsed * 1000, bike));
        }
        stopped = true;
        return;
      }
    }

    if (sampleAccum >= SAMPLE_INTERVAL) {
      sampleAccum -= SAMPLE_INTERVAL;
      if (frames.length < MAX_FRAMES) {
        frames.push(captureFrame(elapsed * 1000, bike));
      } else {
        stopped = true;
      }
    }
  }

  function forceSample(bike) {
    if (stopped || !bike || frames.length >= MAX_FRAMES) return;
    frames.push(captureFrame(elapsed * 1000, bike));
    sampleAccum = 0;
  }

  function recordEvent(typeCode, ...args) {
    if (stopped || events.length >= 240) return;
    events.push([Math.round(elapsed * 1000), typeCode, ...args]);
  }

  return {
    reset,
    step,
    forceSample,
    markEnded,
    recordPopup: (x, y, text) => recordEvent(1, r1(x), r1(y), String(text || "").slice(0, 48)),
    recordConfirm: (level, name, pts, tierId) =>
      recordEvent(
        2,
        String(level || "").slice(0, 24),
        String(name || "").slice(0, 36),
        String(pts || "").slice(0, 20),
        String(tierId || "weak").slice(0, 12)
      ),
    recordScore: (styleScore) => recordEvent(3, Math.round(styleScore || 0)),
    recordCrash: (x, y) => recordEvent(4, r1(x), r1(y)),
    recordFinish: () => recordEvent(5),
    recordBoost: (x, y) => recordEvent(6, r1(x), r1(y)),
    getElapsedMs: () => Math.round(elapsed * 1000),
    hasFrames: () => frames.length >= 2,
    buildPayload: () => ({
      v: 1,
      frames: frames.slice(),
      events: events.slice(),
    }),
  };
}

export function createReplayPlayer(record) {
  const payload = record && record.payload ? record.payload : { frames: [], events: [] };
  const frames = Array.isArray(payload.frames) ? payload.frames : [];
  const events = Array.isArray(payload.events) ? payload.events : [];
  const durationSec =
    frames.length > 0 ? Math.max(0.1, frames[frames.length - 1][0] / 1000) : 0.1;

  let timeSec = 0;
  let frameIdx = 0;
  let nextEventIdx = 0;
  let paused = false;
  let finished = false;
  let ragdollTriggered = false;
  let currentStyleScore = 0;
  let prevAnyGrounded = true;

  function restart() {
    timeSec = 0;
    frameIdx = 0;
    nextEventIdx = 0;
    paused = false;
    finished = false;
    ragdollTriggered = false;
    currentStyleScore = 0;
    prevAnyGrounded = true;
  }

  function togglePause() {
    if (finished) {
      restart();
      return { restarted: true, paused: false };
    }
    paused = !paused;
    return { restarted: false, paused };
  }

  function applyInterpolatedFrame(bike, f0, f1, alpha, level = null) {
    const st = bike.state;

    // Frame, wheels, fork lower, swingarm
    const fx = lerp(f0[1], f1[1], alpha);
    const fy = lerp(f0[2], f1[2], alpha);
    const fa = lerpAngle(f0[3], f1[3], alpha);
    Body.setPosition(st.frame, { x: fx, y: fy });
    Body.setAngle(st.frame, fa);

    const rwx = lerp(f0[4], f1[4], alpha);
    const rwy = lerp(f0[5], f1[5], alpha);
    const rwa = lerp(f0[6], f1[6], alpha); // continuous wheel spin
    Body.setPosition(st.rearWheel, { x: rwx, y: rwy });
    Body.setAngle(st.rearWheel, rwa);

    const fwx = lerp(f0[7], f1[7], alpha);
    const fwy = lerp(f0[8], f1[8], alpha);
    const fwa = lerp(f0[9], f1[9], alpha);
    Body.setPosition(st.frontWheel, { x: fwx, y: fwy });
    Body.setAngle(st.frontWheel, fwa);
    Body.setPosition(st.forkLower, { x: fwx, y: fwy });
    Body.setAngle(st.forkLower, fa);

    const sax = lerp(f0[10], f1[10], alpha);
    const say = lerp(f0[11], f1[11], alpha);
    const saa = lerpAngle(f0[12], f1[12], alpha);
    Body.setPosition(st.swingarm, { x: sax, y: say });
    Body.setAngle(st.swingarm, saa);

    st.frontTravel = lerp(f0[13], f1[13], alpha);
    st.rearTravel = lerp(f0[14], f1[14], alpha);
    st.pedalAngle = lerpAngle(f0[15], f1[15], alpha);

    // Derive velocities, ground contact, pedaling, and suspension compression for procedural audio
    const dtFrames = Math.max(0.016, (f1[0] - f0[0]) / 1000);
    const vx = (f1[1] - f0[1]) / dtFrames;
    const vy = (f1[2] - f0[2]) / dtFrames;
    Body.setVelocity(st.frame, { x: vx / 60, y: vy / 60 });
    const rearOmega = ((f1[6] - f0[6]) / dtFrames) / 60;
    Body.setAngularVelocity(st.rearWheel, rearOmega);

    const pedalSpeed = Math.abs(wrapAngleDiff(f0[15], f1[15])) / dtFrames;
    st.isPedaling = pedalSpeed > 1.2;
    st.frontCompressVel = (f1[13] - f0[13]) / dtFrames;
    st.rearCompressVel = (f1[14] - f0[14]) / dtFrames;
    st.bottomOutPulse = st.frontTravel > 0.94 || st.rearTravel > 0.94 ? 0.55 : 0;

    if (level && typeof level.getTerrainY === "function") {
      const wheelR = (st.dims && st.dims.wheelRadius) || 26;
      const rearTouch = rwy + wheelR >= level.getTerrainY(rwx) - 12;
      const frontTouch = fwy + wheelR >= level.getTerrainY(fwx) - 12;
      const anyGrounded = rearTouch || frontTouch;
      st.rearContacts = rearTouch ? 1 : 0;
      st.frontContacts = frontTouch ? 1 : 0;
      st.rearSurface = "dirt";
      st.frontSurface = "dirt";
      st.isSkidding = anyGrounded && vx > 180 && rearOmega < 0.04;
      st.isBraking = st.isSkidding;
      if (!prevAnyGrounded && anyGrounded && vy > 360) {
        st.lastLandingImpact = Math.min(14, vy / 60);
      }
      prevAnyGrounded = anyGrounded;
    }

    const flags0 = f0[16] || 0;
    const flags1 = f1[16] || 0;
    const crashed = Boolean((flags0 & 1) || (alpha >= 0.5 && (flags1 & 1)));

    if (crashed) {
      if (!ragdollTriggered && !st.crashed) {
        bike.triggerRagdoll("");
        ragdollTriggered = true;
      }
      const rag0 = (flags0 & 1) && Array.isArray(f0[17]) ? f0[17] : null;
      const rag1 = (flags1 & 1) && Array.isArray(f1[17]) ? f1[17] : null;
      const rA = rag0 || rag1;
      const rB = rag1 || rag0;
      const rT = rag0 && rag1 ? alpha : 0;
      if (rA && rB && rA.length >= 6) {
        Body.setPosition(st.riderTorso, {
          x: lerp(rA[0], rB[0], rT),
          y: lerp(rA[1], rB[1], rT),
        });
        Body.setAngle(st.riderTorso, lerpAngle(rA[2], rB[2], rT));
        Body.setPosition(st.riderHead, {
          x: lerp(rA[3], rB[3], rT),
          y: lerp(rA[4], rB[4], rT),
        });
        Body.setAngle(st.riderHead, lerpAngle(rA[5], rB[5], rT));

        for (let i = 0; i < st.ragdollBodies.length; i++) {
          const base = 6 + i * 3;
          if (base + 2 < rA.length && base + 2 < rB.length) {
            Body.setPosition(st.ragdollBodies[i], {
              x: lerp(rA[base], rB[base], rT),
              y: lerp(rA[base + 1], rB[base + 1], rT),
            });
            Body.setAngle(st.ragdollBodies[i], lerpAngle(rA[base + 2], rB[base + 2], rT));
          }
        }
      }
      st.airTrick.phase = "idle";
      st.airTrick.trick = null;
      st.airTrick.amplitude = 0;
    } else {
      const hasT0 = Boolean(flags0 & 2) && Array.isArray(f0[17]);
      const hasT1 = Boolean(flags1 & 2) && Array.isArray(f1[17]);
      if (hasT0 || hasT1) {
        const tA = hasT0 ? f0[17] : f1[17];
        const tB = hasT1 ? f1[17] : f0[17];
        const sameTrick = hasT0 && hasT1 && tA[0] === tB[0];
        const ref = alpha >= 0.5 && hasT1 ? tB : tA;
        st.airTrick.trick = AIR_TRICKS[ref[0]] || AIR_TRICKS[0];
        st.airTrick.phase = CODE_TO_PHASE[ref[1]] || "holding";
        st.airTrick.tier = AIR_TRICK_TIERS[ref[2]] || AIR_TRICK_TIERS[0];
        st.airTrick.progress = sameTrick ? lerp(tA[3], tB[3], alpha) : ref[3];
        st.airTrick.amplitude = sameTrick ? lerp(tA[4], tB[4], alpha) : ref[4];
        st.airTrick.effectiveHoldTime = sameTrick ? lerp(tA[5], tB[5], alpha) : ref[5];
        st.airTrick.holdTime = st.airTrick.effectiveHoldTime;
        st.airTrick.currentScore = Math.round(sameTrick ? lerp(tA[6], tB[6], alpha) : ref[6]);
      } else {
        st.airTrick.phase = "idle";
        st.airTrick.trick = null;
        st.airTrick.tier = AIR_TRICK_TIERS[0];
        st.airTrick.progress = 0;
        st.airTrick.amplitude = 0;
        st.airTrick.holdTime = 0;
        st.airTrick.effectiveHoldTime = 0;
        st.airTrick.currentScore = 0;
      }

      bike.syncPoseForRender();
    }

    return { vx, vy };
  }

  function step(dt, bike, callbacks = {}, level = null) {
    if (frames.length === 0 || !bike) {
      return { vx: 0, vy: 0 };
    }

    if (!paused && !finished) {
      timeSec += dt;
      if (timeSec >= durationSec) {
        timeSec = durationSec;
        finished = true;
      }
    }

    const tMs = timeSec * 1000;

    // Fire discrete replay events up to current time
    while (nextEventIdx < events.length && events[nextEventIdx][0] <= tMs) {
      const ev = events[nextEventIdx++];
      const type = ev[1];
      if (type === 1 && callbacks.onPopup) {
        callbacks.onPopup(ev[2], ev[3], ev[4]);
      } else if (type === 2 && callbacks.onConfirm) {
        callbacks.onConfirm(ev[2], ev[3], ev[4], ev[5]);
      } else if (type === 3) {
        const prevScore = currentStyleScore;
        currentStyleScore = ev[2] || 0;
        if (callbacks.onScore && currentStyleScore > prevScore) {
          callbacks.onScore(currentStyleScore - prevScore);
        }
      } else if (type === 4 && callbacks.onCrash) {
        callbacks.onCrash(ev[2], ev[3]);
      } else if (type === 5 && callbacks.onFinish) {
        callbacks.onFinish();
      } else if (type === 6 && callbacks.onBoost) {
        callbacks.onBoost(ev[2], ev[3]);
      }
    }

    // Advance frameIdx to bracket tMs
    while (frameIdx + 1 < frames.length - 1 && frames[frameIdx + 1][0] <= tMs) {
      frameIdx++;
    }
    const f0 = frames[frameIdx];
    const f1 = frames[Math.min(frameIdx + 1, frames.length - 1)];
    const span = Math.max(1, f1[0] - f0[0]);
    const alpha = f0 === f1 ? 0 : Math.max(0, Math.min(1, (tMs - f0[0]) / span));

    return applyInterpolatedFrame(bike, f0, f1, alpha, level);
  }

  return {
    record,
    durationSec,
    restart,
    togglePause,
    step,
    getTimeSec: () => timeSec,
    getStyleScore: () => currentStyleScore,
    isPaused: () => paused,
    isFinished: () => finished,
  };
}
