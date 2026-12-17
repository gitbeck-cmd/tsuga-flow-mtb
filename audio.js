// Procedural Web Audio API Sound Engine (Zero External Audio Files)
// Synthesizes: High-engagement freehub buzz, dirt/rock tire crunch & skids,
// pneumatic suspension whoosh/bottom-out, and comical ragdoll crash thud/bonk.

export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let noiseBuffer = null;

  // Continuous tire rolling loop nodes
  let tireSource = null;
  let tireFilter = null;
  let tireGain = null;

  // Continuous dry disc pad-brush + earthy knobby tire gravel scrub nodes
  let brakeNoiseSource = null;
  let brakeNoiseFilter = null;
  let brakeFrictionGain = null;
  let brakeScrubSource = null;
  let brakeScrubFilter = null;
  let brakeScrubGain = null;

  // Freehub buzz phase accumulator & cooldowns
  let clickPhase = 0;
  let whooshCooldown = 0;
  let crunchCooldown = 0;
  const MASTER_GAIN_MAX = 0.75;
  let volume = 1.0;
  let lastNonZeroVolume = 1.0;
  let muted = false;
  let initialized = false;

  // Main Menu theme music state (./menu-theme.mp3)
  const MENU_MUSIC_TARGET_VOL = 0.48;
  let menuMusic = null;
  let menuMusicWanted = false;
  let tabHidden = false;
  let menuFadeRaf = 0;

  function getEffectiveMasterGain() {
    return muted ? 0 : MASTER_GAIN_MAX * volume;
  }

  function getEffectiveMusicVol() {
    return muted ? 0 : MENU_MUSIC_TARGET_VOL * volume;
  }

  function ensureMenuMusic() {
    if (menuMusic) return menuMusic;
    try {
      const audioEl = new Audio("./menu-theme.mp3");
      audioEl.loop = true;
      audioEl.preload = "auto";
      audioEl.volume = 0;
      menuMusic = audioEl;
    } catch {
      menuMusic = null;
    }
    return menuMusic;
  }

  function fadeMenuMusicTo(targetVol, durationMs, pauseOnZero = false) {
    if (menuFadeRaf) {
      cancelAnimationFrame(menuFadeRaf);
      menuFadeRaf = 0;
    }
    if (!menuMusic) return;
    const clampedTarget = Math.max(0, Math.min(1, targetVol));
    if (durationMs <= 0) {
      menuMusic.volume = clampedTarget;
      if (pauseOnZero && clampedTarget <= 0.001) {
        menuMusic.pause();
      }
      return;
    }

    const startVol = menuMusic.volume;
    const startTime = performance.now();
    const stepFade = (nowMs) => {
      if (!menuMusic) {
        menuFadeRaf = 0;
        return;
      }
      const t = Math.min(1, (nowMs - startTime) / durationMs);
      menuMusic.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * t));
      if (t < 1) {
        menuFadeRaf = requestAnimationFrame(stepFade);
      } else {
        menuFadeRaf = 0;
        if (pauseOnZero && clampedTarget <= 0.001) {
          menuMusic.pause();
        }
      }
    };
    menuFadeRaf = requestAnimationFrame(stepFade);
  }

  function syncMenuMusic(immediate = false) {
    ensureMenuMusic();
    if (!menuMusic) return;

    const targetMusicVol = getEffectiveMusicVol();
    if (menuMusicWanted && !muted && volume > 0.001 && !tabHidden) {
      if (menuMusic.paused) {
        menuMusic.volume = 0;
        try {
          const playPromise = menuMusic.play();
          if (playPromise && typeof playPromise.then === "function") {
            playPromise
              .then(() => {
                if (menuMusicWanted && !muted && volume > 0.001 && !tabHidden) {
                  fadeMenuMusicTo(getEffectiveMusicVol(), 450, false);
                } else if (menuMusic) {
                  menuMusic.volume = 0;
                  menuMusic.pause();
                }
              })
              .catch(() => {});
          } else {
            fadeMenuMusicTo(targetMusicVol, 450, false);
          }
        } catch {
          // Browser autoplay policy blocked before user gesture; retries on init()/gesture
        }
      } else {
        fadeMenuMusicTo(targetMusicVol, 350, false);
      }
    } else if (!menuMusic.paused) {
      if (immediate) {
        if (menuFadeRaf) {
          cancelAnimationFrame(menuFadeRaf);
          menuFadeRaf = 0;
        }
        menuMusic.volume = 0;
        menuMusic.pause();
      } else {
        fadeMenuMusicTo(0, 900, true);
      }
    }
  }

  function setMenuMusicActive(active) {
    menuMusicWanted = Boolean(active);
    syncMenuMusic(false);
  }

  function setTabHidden(hidden) {
    tabHidden = Boolean(hidden);
    syncMenuMusic(true);
  }

  // Build 2 seconds of gritty pink-ish noise for dirt/gravel/air synthesis
  function buildNoiseBuffer(audioCtx) {
    const length = audioCtx.sampleRate * 2;
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
      // Blend pink + crisp white grit for realistic gravel texture
      data[i] = Math.max(-1, Math.min(1, pink * 0.72 + white * 0.28));
    }
    return buffer;
  }

  function unlockIosAudio(audioCtx) {
    try {
      const silentBuf = audioCtx.createBuffer(1, 1, 22050);
      const src = audioCtx.createBufferSource();
      src.buffer = silentBuf;
      src.connect(audioCtx.destination);
      src.start(0);
    } catch {
      // Ignore if context is not yet ready for buffer playback
    }
  }

  function init() {
    if (initialized) {
      if (ctx && ctx.state === "suspended") {
        ctx.resume().catch(() => {});
        unlockIosAudio(ctx);
      }
      syncMenuMusic(false);
      return true;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      unlockIosAudio(ctx);
      masterGain = ctx.createGain();
      masterGain.gain.value = getEffectiveMasterGain();
      masterGain.connect(ctx.destination);

      noiseBuffer = buildNoiseBuffer(ctx);

      // Setup continuous tire crunch loop
      tireSource = ctx.createBufferSource();
      tireSource.buffer = noiseBuffer;
      tireSource.loop = true;

      tireFilter = ctx.createBiquadFilter();
      tireFilter.type = "bandpass";
      tireFilter.frequency.value = 950;
      tireFilter.Q.value = 1.5;

      tireGain = ctx.createGain();
      tireGain.gain.value = 0;

      tireSource.connect(tireFilter);
      tireFilter.connect(tireGain);
      tireGain.connect(masterGain);
      tireSource.start();

      // Setup continuous dry disc pad-brush + earthy knobby tire gravel scrub
      brakeNoiseSource = ctx.createBufferSource();
      brakeNoiseSource.buffer = noiseBuffer;
      brakeNoiseSource.loop = true;

      brakeNoiseFilter = ctx.createBiquadFilter();
      brakeNoiseFilter.type = "bandpass";
      brakeNoiseFilter.frequency.value = 1850;
      brakeNoiseFilter.Q.value = 1.5;

      brakeFrictionGain = ctx.createGain();
      brakeFrictionGain.gain.value = 0;

      brakeNoiseSource.connect(brakeNoiseFilter);
      brakeNoiseFilter.connect(brakeFrictionGain);
      brakeFrictionGain.connect(masterGain);
      brakeNoiseSource.start();

      brakeScrubSource = ctx.createBufferSource();
      brakeScrubSource.buffer = noiseBuffer;
      brakeScrubSource.loop = true;

      brakeScrubFilter = ctx.createBiquadFilter();
      brakeScrubFilter.type = "bandpass";
      brakeScrubFilter.frequency.value = 720;
      brakeScrubFilter.Q.value = 1.05;

      brakeScrubGain = ctx.createGain();
      brakeScrubGain.gain.value = 0;

      brakeScrubSource.connect(brakeScrubFilter);
      brakeScrubFilter.connect(brakeScrubGain);
      brakeScrubGain.connect(masterGain);
      brakeScrubSource.start(0, 0.7);

      initialized = true;
      syncMenuMusic(false);
      return true;
    } catch {
      return false;
    }
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (!muted && volume <= 0.001) {
      volume = lastNonZeroVolume > 0.01 ? lastNonZeroVolume : 0.75;
    }
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(getEffectiveMasterGain(), ctx.currentTime, 0.02);
    }
    syncMenuMusic(true);
    return muted;
  }

  function setVolume(nextVol) {
    const num = Number(nextVol);
    if (!Number.isFinite(num)) return getVolume();
    const v = Math.max(0, Math.min(1, num));
    if (v <= 0.001) {
      volume = 0;
      muted = true;
    } else {
      volume = v;
      lastNonZeroVolume = v;
      muted = false;
    }
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(getEffectiveMasterGain(), ctx.currentTime, 0.015);
    }
    ensureMenuMusic();
    if (menuMusic) {
      if (menuMusicWanted && !muted && !tabHidden) {
        if (!menuMusic.paused) {
          if (menuFadeRaf) {
            cancelAnimationFrame(menuFadeRaf);
            menuFadeRaf = 0;
          }
          menuMusic.volume = getEffectiveMusicVol();
        } else {
          syncMenuMusic(false);
        }
      } else if (!menuMusic.paused) {
        if (menuFadeRaf) {
          cancelAnimationFrame(menuFadeRaf);
          menuFadeRaf = 0;
        }
        menuMusic.volume = 0;
        menuMusic.pause();
      }
    }
    return getVolume();
  }

  function getVolume() {
    return muted ? 0 : volume;
  }

  function toggleMute() {
    if (!initialized) init();
    return setMuted(!muted);
  }

  // Trigger a single crisp high-engagement metallic freehub pawl click
  function playFreehubClick(speedNorm) {
    if (!initialized || muted || !ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    // Metallic ratchet click timbre (brighter at higher wheel RPM)
    osc.type = "triangle";
    const baseFreq = 2600 + speedNorm * 1400 + (Math.random() - 0.5) * 240;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, now + 0.0045);

    filter.type = "bandpass";
    filter.frequency.value = 3600 + speedNorm * 900;
    filter.Q.value = 3.2;

    const amp = 0.032 + speedNorm * 0.045;
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.0055);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);

    osc.start(now);
    osc.stop(now + 0.0065);
  }

  // Sharp dirt/gravel impact crunch on landing or braking bite
  function playTireCrunchBurst(intensity = 0.6, surface = "dirt") {
    if (!initialized || muted || !ctx || !noiseBuffer) return;
    const now = ctx.currentTime;
    const clamped = Math.max(0.15, Math.min(1, intensity));

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = false;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    const freq = surface === "rock" ? 1700 : surface === "log" ? 560 : 1050;
    filter.frequency.setValueAtTime(freq, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 0.48, now + 0.11);
    filter.Q.value = surface === "rock" ? 2.6 : 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22 * clamped, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12 + clamped * 0.07);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);

    const startOffset = Math.random() * 1.4;
    src.start(now, startOffset, 0.22);

    // Subtle tire rubber landing thud
    const osc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(surface === "log" ? 135 : 98, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);

    thudGain.gain.setValueAtTime(0.16 * clamped, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(thudGain);
    thudGain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  // Pneumatic air-fork/shock compression whoosh + bottom-out bump-stop thump
  function playSuspensionWhoosh(intensity = 0.6, isBottomOut = false) {
    if (!initialized || muted || !ctx || !noiseBuffer) return;
    const now = ctx.currentTime;
    const clamped = Math.max(0.15, Math.min(1, intensity));

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(820, now + 0.11);
    filter.Q.value = 1.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.13 * clamped, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(now, Math.random() * 1.4, 0.14);

    if (isBottomOut) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(46, now + 0.085);
      g.gain.setValueAtTime(0.18 * clamped, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.095);
    }
  }

  // Comical Ragdoll Crash Thud + Goofy Cartoon Bonk + Metallic Bike Clatter
  function playCrashSound() {
    if (!initialized || muted || !ctx) return;
    const now = ctx.currentTime;

    // 1. Punchy low-frequency pitch-drop thud
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = "sine";
    thud.frequency.setValueAtTime(175, now);
    thud.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    thudGain.gain.setValueAtTime(0.45, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    thud.connect(thudGain);
    thudGain.connect(masterGain);
    thud.start(now);
    thud.stop(now + 0.25);

    // 2. Goofy hollow cartoon "BONK!"
    const bonk = ctx.createOscillator();
    const bonkGain = ctx.createGain();
    bonk.type = "triangle";
    bonk.frequency.setValueAtTime(460, now + 0.015);
    bonk.frequency.exponentialRampToValueAtTime(195, now + 0.085);
    bonk.frequency.exponentialRampToValueAtTime(360, now + 0.16);
    bonkGain.gain.setValueAtTime(0.001, now);
    bonkGain.gain.linearRampToValueAtTime(0.24, now + 0.025);
    bonkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    bonk.connect(bonkGain);
    bonkGain.connect(masterGain);
    bonk.start(now + 0.01);
    bonk.stop(now + 0.21);

    // 3. Staggered bike-frame metallic clatter pings
    const clatterTimes = [0.05, 0.14, 0.25, 0.37];
    const clatterFreqs = [920, 1280, 740, 1090];
    for (let i = 0; i < clatterTimes.length; i++) {
      const t = now + clatterTimes[i];
      const ping = ctx.createOscillator();
      const pGain = ctx.createGain();
      ping.type = "square";
      ping.frequency.setValueAtTime(clatterFreqs[i], t);
      ping.frequency.exponentialRampToValueAtTime(clatterFreqs[i] * 0.6, t + 0.045);

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = clatterFreqs[i] * 1.4;
      bp.Q.value = 5;

      pGain.gain.setValueAtTime(0.075 * (1 - i * 0.18), t);
      pGain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);

      ping.connect(bp);
      bp.connect(pGain);
      pGain.connect(masterGain);
      ping.start(t);
      ping.stop(t + 0.06);
    }

    // Dirt scatter burst
    playTireCrunchBurst(0.95, "dirt");
  }

  // Crisp subtle sketchbook chime when landing tricks or finishing
  function playTrickChime(big = false) {
    if (!initialized || muted || !ctx) return;
    const now = ctx.currentTime;
    const notes = big ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880.0];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  // Per-frame continuous audio modulation driven by live bike physics telemetry
  function update(dt, bike, paused = false) {
    if (!initialized || !ctx || muted) return;
    const now = ctx.currentTime;
    if (paused || !bike) {
      clickPhase = 0;
      if (tireGain) tireGain.gain.setTargetAtTime(0, now, 0.03);
      if (brakeFrictionGain) brakeFrictionGain.gain.setTargetAtTime(0, now, 0.025);
      if (brakeScrubGain) brakeScrubGain.gain.setTargetAtTime(0, now, 0.025);
      return;
    }
    const st = bike.state;

    whooshCooldown = Math.max(0, whooshCooldown - dt);
    crunchCooldown = Math.max(0, crunchCooldown - dt);

    // 1. High-Engagement Freehub Buzz (spinning forward while NOT holding D / pedaling)
    const rearOmega = window.Matter.Body.getAngularVelocity(st.rearWheel);
    if (!st.crashed && !st.isPedaling && rearOmega > 0.025) {
      const radPerSec = rearOmega * 60;
      const poe = 48; // 48 points of engagement per wheel rev (crispy high-engagement hub!)
      const clicksPerSec = Math.min(92, (radPerSec / (Math.PI * 2)) * poe);
      clickPhase += clicksPerSec * dt;
      if (clickPhase >= 1) {
        clickPhase = clickPhase % 1;
        const speedNorm = Math.min(1, clicksPerSec / 85);
        playFreehubClick(speedNorm);
      }
    } else {
      clickPhase = 0;
    }

    // 2. Continuous Tire Rolling Crunch on Dirt / Rocks / Logs
    const rearGrounded = st.rearContacts > 0;
    const frontGrounded = st.frontContacts > 0;
    const anyGrounded = rearGrounded || frontGrounded;
    const speedPx = bike.getSpeed();

    if (anyGrounded && speedPx > 25 && !st.crashed) {
      const surface = rearGrounded ? st.rearSurface : st.frontSurface;
      const speedNorm = Math.min(1, speedPx / 850);
      let targetFreq = surface === "rock" ? 1550 : surface === "log" ? 560 : 940;
      let targetQ = surface === "rock" ? 2.3 : 1.4;
      let targetGain = 0.02 + speedNorm * 0.13;

      if (st.isSkidding) {
        targetFreq += 420;
        targetQ = 1.1;
        targetGain = Math.min(0.24, targetGain + 0.1);
      }

      tireFilter.frequency.setTargetAtTime(targetFreq + speedNorm * 350, now, 0.04);
      tireFilter.Q.setTargetAtTime(targetQ, now, 0.04);
      tireGain.gain.setTargetAtTime(targetGain, now, 0.03);
    } else {
      tireGain.gain.setTargetAtTime(0, now, 0.035);
    }

    // 3. Big-Jump / Big-Drop Landing Crunch Transient
    if (st.lastLandingImpact > 6.8 && crunchCooldown <= 0) {
      const intensity = Math.min(1, (st.lastLandingImpact - 6.2) / 6.5);
      const surface = frontGrounded ? st.frontSurface : st.rearSurface;
      playTireCrunchBurst(intensity, surface);
      crunchCooldown = 0.38;
    }
    st.lastLandingImpact = 0;

    // 4. Suspension Bottom-Out / Heavy Compression Whoosh (only on big drops/hits)
    const maxCompressVel = Math.max(st.frontCompressVel, st.rearCompressVel);
    const deepBottomOut = st.bottomOutPulse > 0.45;
    if ((maxCompressVel > 7.5 || deepBottomOut) && whooshCooldown <= 0 && !st.crashed) {
      const intensity = Math.min(1, Math.max(maxCompressVel / 11.0, st.bottomOutPulse));
      playSuspensionWhoosh(intensity, deepBottomOut);
      whooshCooldown = 0.42;
    }

    // 5. Dry Disc Pad-Brush & Earthy Knobby Tire Gravel Scrub (no high-pitched whine)
    if (brakeFrictionGain && brakeScrubGain) {
      const frontOmega = window.Matter.Body.getAngularVelocity(st.frontWheel);
      const wheelSpin = Math.max(Math.abs(rearOmega), Math.abs(frontOmega));
      const brakingActive =
        !st.crashed && st.isBraking && ((anyGrounded && speedPx > 35) || wheelSpin > 0.06);

      if (brakingActive) {
        const speedNorm = Math.min(1, speedPx / 750);
        const gritMod = Math.sin(now * 19) * 45 + Math.sin(now * 7.3) * 65;

        // Subtle dry pad-on-rotor brush
        brakeNoiseFilter.frequency.setTargetAtTime(
          1650 + speedNorm * 520 + gritMod * 0.5,
          now,
          0.035
        );
        const frictionAmp = (anyGrounded ? 0.028 : 0.014) + speedNorm * 0.036;
        brakeFrictionGain.gain.setTargetAtTime(frictionAmp, now, 0.028);

        // Earthy knobby tire gravel scrub when grounded
        if (anyGrounded && speedPx > 45) {
          const surfaceBase =
            st.rearSurface === "rock" || st.frontSurface === "rock" ? 960 : 620;
          brakeScrubFilter.frequency.setTargetAtTime(
            surfaceBase + speedNorm * 360 + gritMod,
            now,
            0.035
          );
          const scrubAmp = 0.055 + speedNorm * (st.isSkidding ? 0.125 : 0.075);
          brakeScrubGain.gain.setTargetAtTime(scrubAmp, now, 0.028);
        } else {
          brakeScrubGain.gain.setTargetAtTime(0, now, 0.028);
        }
      } else {
        brakeFrictionGain.gain.setTargetAtTime(0, now, 0.028);
        brakeScrubGain.gain.setTargetAtTime(0, now, 0.028);
      }
    }
  }

  return {
    init,
    update,
    toggleMute,
    setMuted,
    setVolume,
    getVolume,
    setMenuMusicActive,
    setTabHidden,
    isMenuMusicPlaying: () => Boolean(menuMusic && !menuMusic.paused),
    isMuted: () => muted,
    isInitialized: () => initialized,
    playCrashSound,
    playTrickChime,
    playTireCrunchBurst,
  };
}
