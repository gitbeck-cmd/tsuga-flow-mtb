// Main Game Loop, Fixed-Timestep Physics, Dynamic Camera, Trick Detection & HUD
// Level 1: "Basmati Peak Ridge" — Pisgah Sketchbook MTB

import { createLevel } from "./level.js";
import { createBike, AIR_TRICKS } from "./bike.js";
import { createRenderer } from "./renderer.js";
import { createAudioEngine } from "./audio.js";
import { createReplayRecorder, createReplayPlayer } from "./replay.js";
import {
  CHARACTERS,
  TRACKS,
  getCharacterById,
  getTrackById,
  getCharacterPreviewSvg,
} from "./characters.js";
import {
  loadProgress,
  saveProgress,
  recordCompletedRun,
  setUsername,
  resetAllProgress,
  getScorecardUnlockNote,
  fetchGlobalLeaderboards,
  submitGlobalRun,
  mergeGlobalLeaderboards,
  sanitizeLeaderboardList,
  wouldQualifyForLeaderboard,
  uploadReplay,
  fetchReplaysIndex,
  fetchReplayById,
  saveLocalReplay,
  loadControlPreset,
  saveControlPreset,
  getCompletedRuns,
  isCharacterUnlocked,
  isTrackUnlocked,
  getRunsNeeded,
  formatRunsRemaining,
  getPendingUnlocks,
  markUnlocksAnnounced,
  loadLocalStats,
  saveLocalStats,
  reportGlobalStatEvent,
} from "./storage.js";

const { Body, Engine, Events } = window.Matter;

const FIXED_HZ = 120;
const FIXED_DT = 1 / FIXED_HZ;
const FIXED_MS = 1000 / FIXED_HZ;

// Thunderstorm anti-camping mechanic (world px/sec; normal riding averages ~355–425 px/s)
const THUNDERSTORM_COUNTDOWN_SEC = 3.0;
const THUNDERSTORM_SPEED = 450; // Easy-to-tune storm front speed in world px/sec
const THUNDERSTORM_SPAWN_OFFSET = 680; // Spawns off-screen left behind level.spawn.x so it rolls in smoothly
const THUNDERSTORM_CATCH_MARGIN = 48; // Front must pass rider X by this margin to trigger crash
const THUNDERSTORM_EDGE_WARN_DIST = 650; // Off-screen left distance (world px) to show edge indicator

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function wrapAngle(a) {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function formatTime(sec) {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  const whole = Math.floor(rem);
  const hundredths = Math.floor((rem - whole) * 100);
  return `${String(mins).padStart(2, "0")}:${String(whole).padStart(2, "0")}.${String(hundredths).padStart(2, "0")}`;
}

// DOM References
const canvas = document.getElementById("game-canvas");
const elHudTop = document.getElementById("hud-top");
const elHudControls = document.getElementById("hud-controls");
const elHudTrailName = document.getElementById("hud-trail-name");
const elHudRiderName = document.getElementById("hud-rider-name");
const elTimer = document.getElementById("hud-timer");
const elStyle = document.getElementById("hud-style");
const elComboWrap = document.getElementById("hud-combo-wrap");
const elCombo = document.getElementById("hud-combo");
const elLiveBanner = document.getElementById("live-trick-banner");
const elStormCountdownBanner = document.getElementById("storm-countdown-banner");
const elStormCountdownText = document.getElementById("storm-countdown-text");
const elStormEdgeWarning = document.getElementById("storm-edge-warning");
const elStormEdgeLabel = document.getElementById("storm-edge-label");
const elTrickConfirm = document.getElementById("trick-confirm-popup");
const elTrickConfirmLevel = document.getElementById("trick-confirm-level");
const elTrickConfirmName = document.getElementById("trick-confirm-name");
const elTrickConfirmPts = document.getElementById("trick-confirm-pts");

const elMenuOverlay = document.getElementById("main-menu-overlay");
const elUsernameOverlay = document.getElementById("username-overlay");
const elUsernameForm = document.getElementById("username-form");
const elUsernameInput = document.getElementById("username-input");
const elUsernameError = document.getElementById("username-error");
const elUnlockCelebrationOverlay = document.getElementById("unlock-celebration-overlay");
const elUnlockModalKicker = document.getElementById("unlock-modal-kicker");
const elUnlockModalSummary = document.getElementById("unlock-modal-summary");
const elUnlockModalList = document.getElementById("unlock-modal-list");
const btnUnlockDismiss = document.getElementById("btn-unlock-dismiss");
const elMenuPlayerName = document.getElementById("menu-player-name");
const btnSwitchUser = document.getElementById("btn-switch-user");
const tabBtnGame = document.getElementById("tab-btn-game");
const tabBtnControls = document.getElementById("tab-btn-controls");
const tabBtnLeaderboard = document.getElementById("tab-btn-leaderboard");
const tabBtnReplays = document.getElementById("tab-btn-replays");
const tabPanelGame = document.getElementById("tab-panel-game");
const tabPanelControls = document.getElementById("tab-panel-controls");
const tabPanelLeaderboard = document.getElementById("tab-panel-leaderboard");
const tabPanelReplays = document.getElementById("tab-panel-replays");
const elKbDetailTitle = document.getElementById("kb-detail-title");
const elKbDetailDesc = document.getElementById("kb-detail-desc");
const btnPresetDefault = document.getElementById("btn-preset-default");
const btnPresetSwitch = document.getElementById("btn-preset-switch");
const btnPresetToms = document.getElementById("btn-preset-toms");
const elLbStatusPill = document.getElementById("lb-status-pill");
const elLbTotalRuns = document.getElementById("lb-total-runs");
const elLbTotalCrashes = document.getElementById("lb-total-crashes");
const btnLbRefresh = document.getElementById("btn-lb-refresh");
const elLbTrailTabs = document.getElementById("lb-trail-tabs");
const elLeaderboardSections = document.getElementById("leaderboard-sections");
const elReplaysStatusPill = document.getElementById("replays-status-pill");
const elReplaysFilterBar = document.getElementById("replays-filter-bar");
const btnReplaysRefresh = document.getElementById("btn-replays-refresh");
const elReplaysList = document.getElementById("replays-list");
const elGameStepRider = document.getElementById("game-step-rider");
const elGameStepTrail = document.getElementById("game-step-trail");
const elTurntableStage = document.getElementById("turntable-stage");
const elTurntableRiders = document.getElementById("turntable-riders");
const elTurntableDots = document.getElementById("turntable-dots");
const elTurntableCounter = document.getElementById("turntable-counter");
const btnTurntablePrev = document.getElementById("btn-turntable-prev");
const btnTurntableNext = document.getElementById("btn-turntable-next");
const elRiderSpecContent = document.getElementById("rider-spec-content");
const btnToTrails = document.getElementById("btn-to-trails");
const btnBackToRiders = document.getElementById("btn-back-to-riders");
const elSelectedRiderPreview = document.getElementById("selected-rider-preview");
const elSelectedRiderInfo = document.getElementById("selected-rider-info");
const elTrackCards = document.getElementById("track-cards");
const btnDropIn = document.getElementById("btn-drop-in");
const btnDevReset = document.getElementById("btn-dev-reset");

const elCrashOverlay = document.getElementById("crash-overlay");
const elCrashSubtitle = document.getElementById("crash-subtitle");
const elFinishOverlay = document.getElementById("finish-overlay");
const elFinalStageKicker = document.getElementById("final-stage-kicker");
const elFinalTrackName = document.getElementById("final-track-name");
const elFinalRiderLabel = document.getElementById("final-rider-label");
const elUnlockBanner = document.getElementById("unlock-banner");
const elFinalTime = document.getElementById("final-time");
const elFinalStyleLabel = document.getElementById("final-style-label");
const elFinalStyle = document.getElementById("final-style");
const elFinalSpeedBonus = document.getElementById("final-speed-bonus");
const elFinalTotal = document.getElementById("final-total");
const elFinalTrickBreakdown = document.getElementById("final-trick-breakdown");
const elFinalUnlockProgress = document.getElementById("final-unlock-progress");

const btnMenu = document.getElementById("btn-menu");
const hudAudioWrap = document.getElementById("hud-audio-wrap");
const btnAudio = document.getElementById("btn-audio");
const iconSoundOn = document.getElementById("icon-sound-on");
const iconSoundOff = document.getElementById("icon-sound-off");
const hudVolumePopover = document.getElementById("hud-volume-popover");
const btnHudMuteToggle = document.getElementById("btn-hud-mute-toggle");
const sliderVolumeHud = document.getElementById("slider-volume-hud");
const labelVolumeHud = document.getElementById("label-volume-hud");
const menuAudioWrap = document.getElementById("menu-audio-wrap");
const btnAudioMenu = document.getElementById("btn-audio-menu");
const iconMenuSoundOn = document.getElementById("icon-menu-sound-on");
const iconMenuSoundOff = document.getElementById("icon-menu-sound-off");
const menuVolumePopover = document.getElementById("menu-volume-popover");
const btnMenuMuteToggle = document.getElementById("btn-menu-mute-toggle");
const sliderVolumeMenu = document.getElementById("slider-volume-menu");
const labelVolumeMenu = document.getElementById("label-volume-menu");
const btnRestart = document.getElementById("btn-restart");
const btnCrashRestart = document.getElementById("btn-crash-restart");
const btnCrashShare = document.getElementById("btn-crash-share");
const elCrashShareStatus = document.getElementById("crash-share-status");
const btnCrashMenu = document.getElementById("btn-crash-menu");
const btnPlayAgain = document.getElementById("btn-play-again");
const btnFinishShare = document.getElementById("btn-finish-share");
const elFinishShareStatus = document.getElementById("finish-share-status");
const btnFinishMenu = document.getElementById("btn-finish-menu");
const elReplayHud = document.getElementById("replay-hud");
const elReplayHudMeta = document.getElementById("replay-hud-meta");
const elReplayHudTime = document.getElementById("replay-hud-time");
const elReplayProgressFill = document.getElementById("replay-progress-fill");
const btnReplayToggle = document.getElementById("btn-replay-toggle");
const btnReplayRestart = document.getElementById("btn-replay-restart");
const btnReplayCopy = document.getElementById("btn-replay-copy");
const btnReplayPlay = document.getElementById("btn-replay-play");
const btnReplayMenu = document.getElementById("btn-replay-menu");
const elReplayHudStatus = document.getElementById("replay-hud-status");
const elReplayLoadingOverlay = document.getElementById("replay-loading-overlay");
const elReplayLoadingTitle = document.getElementById("replay-loading-title");
const elReplayLoadingMsg = document.getElementById("replay-loading-msg");
const btnReplayLoadingMenu = document.getElementById("btn-replay-loading-menu");
const btnFullscreenMenu = document.getElementById("btn-fullscreen-menu");
const btnFullscreenHud = document.getElementById("btn-fullscreen-hud");
const elMobileControls = document.getElementById("mobile-controls");
const btnTouchBrake = document.getElementById("btn-touch-brake");
const btnTouchHop = document.getElementById("btn-touch-hop");
const btnTouchTrick = document.getElementById("btn-touch-trick");
const btnTouchPedal = document.getElementById("btn-touch-pedal");

const renderer = createRenderer(canvas);
const audio = createAudioEngine();

const VOLUME_STORAGE_KEY = "rhodo_flow_volume";

function loadSavedVolume() {
  try {
    const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    if (raw === null) return 1.0;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.min(1, parsed));
    }
  } catch {
    // Ignore localStorage errors
  }
  return 1.0;
}

function saveVolume(vol) {
  try {
    const v = Math.max(0, Math.min(1, Number(vol)));
    if (Number.isFinite(v)) {
      window.localStorage.setItem(VOLUME_STORAGE_KEY, v.toFixed(2));
    }
  } catch {
    // Ignore localStorage errors
  }
}

audio.setVolume(loadSavedVolume());

// Mobile Touch Device & Orientation Detection (desktop remains untouched)
const coarseMql = typeof window.matchMedia === "function" ? window.matchMedia("(pointer: coarse)") : null;
const fineMql = typeof window.matchMedia === "function" ? window.matchMedia("(pointer: fine)") : null;
function detectTouchDevice() {
  if (coarseMql && coarseMql.matches) return true;
  if (navigator.maxTouchPoints > 0 && (!fineMql || !fineMql.matches)) return true;
  return false;
}
let isTouchDevice = detectTouchDevice();
document.documentElement.classList.toggle("is-touch-device", isTouchDevice);

function isPortraitOrientation() {
  if (typeof window.matchMedia === "function" && window.matchMedia("(orientation: portrait)").matches) {
    return true;
  }
  return window.innerHeight > window.innerWidth;
}

if (isTouchDevice) {
  const riderHintEl = elGameStepRider ? elGameStepRider.querySelector(".section-sub") : null;
  if (riderHintEl) {
    riderHintEl.textContent = "Swipe or tap arrows to spin the trailhead lineup";
  }
}

// Progression & Active Rider / Track Selection
let progress = loadProgress();
let controlPreset = loadControlPreset();
let activeCharacter = getCharacterById(progress.selectedCharacterId);
let activeTrack = getTrackById(progress.selectedTrackId);

// Unified Keyboard + Multi-Touch + Tilt Input State
const input = {
  pedal: false,
  brake: false,
  hop: false,
  pitchForward: false,
  pitchBack: false,
  trick: false,
  tiltPitch: 0,
};
const keyInput = {
  pedal: false,
  brake: false,
  hop: false,
  pitchForward: false,
  pitchBack: false,
  trick: false,
};
const trickKeys = { KeyQ: false, KeyE: false };
const touchPointers = {
  pedal: new Set(),
  brake: new Set(),
  hop: new Set(),
  trick: new Set(),
};
let tiltPitchSmoothed = 0;

function syncInput() {
  input.pedal = keyInput.pedal || touchPointers.pedal.size > 0;
  input.brake = keyInput.brake || touchPointers.brake.size > 0;
  input.hop = keyInput.hop || touchPointers.hop.size > 0;
  input.pitchForward = keyInput.pitchForward;
  input.pitchBack = keyInput.pitchBack;
  input.trick = keyInput.trick || touchPointers.trick.size > 0;
  input.tiltPitch = isTouchDevice ? tiltPitchSmoothed : 0;
}

function clearAllInputs() {
  for (const k of Object.keys(keyInput)) keyInput[k] = false;
  trickKeys.KeyQ = false;
  trickKeys.KeyE = false;
  for (const set of Object.values(touchPointers)) set.clear();
  tiltPitchSmoothed = 0;
  if (elMobileControls) {
    const btns = elMobileControls.querySelectorAll(".mobile-btn.is-pressed");
    for (let i = 0; i < btns.length; i++) {
      btns[i].classList.remove("is-pressed");
    }
  }
  syncInput();
}

function closeVolumePopovers() {
  if (menuVolumePopover) menuVolumePopover.classList.add("hidden");
  if (hudVolumePopover) hudVolumePopover.classList.add("hidden");
  if (btnAudioMenu) btnAudioMenu.setAttribute("aria-expanded", "false");
  if (btnAudio) btnAudio.setAttribute("aria-expanded", "false");
}

function isAnyVolumePopoverOpen() {
  return Boolean(
    (menuVolumePopover && !menuVolumePopover.classList.contains("hidden")) ||
      (hudVolumePopover && !hudVolumePopover.classList.contains("hidden"))
  );
}

function toggleVolumePopover(popoverEl, triggerBtn) {
  if (!popoverEl) return;
  audio.init();
  const willOpen = popoverEl.classList.contains("hidden");
  closeVolumePopovers();
  if (willOpen) {
    popoverEl.classList.remove("hidden");
    if (triggerBtn) triggerBtn.setAttribute("aria-expanded", "true");
    updateAudioIcon();
  }
}

function updateAudioIcon() {
  const isMuted = audio.isMuted();
  const pct = Math.round(audio.getVolume() * 100);
  const pctText = `${pct}%`;

  iconSoundOn.classList.toggle("hidden", isMuted);
  iconSoundOff.classList.toggle("hidden", !isMuted);
  btnAudio.classList.toggle("muted", isMuted);

  if (btnAudioMenu) {
    if (iconMenuSoundOn) iconMenuSoundOn.classList.toggle("hidden", isMuted);
    if (iconMenuSoundOff) iconMenuSoundOff.classList.toggle("hidden", !isMuted);
    btnAudioMenu.classList.toggle("muted", isMuted);
  }

  for (const slider of [sliderVolumeMenu, sliderVolumeHud]) {
    if (slider && slider.value !== String(pct)) {
      slider.value = String(pct);
    }
  }
  for (const lbl of [labelVolumeMenu, labelVolumeHud]) {
    if (lbl) lbl.textContent = pctText;
  }
  for (const muteBtn of [btnMenuMuteToggle, btnHudMuteToggle]) {
    if (muteBtn) {
      muteBtn.textContent = isMuted ? "Unmute" : "Mute";
      muteBtn.classList.toggle("is-muted", isMuted);
    }
  }
}

// Game World & Session State
let engine = null;
let level = null;
let bike = null;

let gameState = "ready"; // 'ready' | 'riding' | 'crashed' | 'finished' | 'menu' | 'replay'
let runTimer = 0;
let styleScore = 0;
let runPeakSpeedMph = 0;
let totalTime = 0;
let crashDelayTimer = 0;
let trickConfirmTimer = 0;
let stageTrickStats = {};
let stageFlipStats = { backflip: {}, frontflip: {} };
let clearedBerms = new Set();
let firedBooters = new Set();

const replayRecorder = createReplayRecorder();
let lastRunMeta = null;
let lastRunReplayId = null;
let lastRunUploadPromise = null;
let activeReplayPlayer = null;
let activeReplayRecord = null;
let replaysIndex = [];
let replaysMode = "local"; // "local" | "syncing" | "global"
let replaysFilterTrack = "all";
let replaysSort = { by: "created_at", dir: "desc" };

let particles = [];
let popups = [];
let introQuote = null;

// Smooth Look-Ahead & Dynamic Zoom Camera
const cam = {
  x: 200,
  y: 220,
  zoom: 0.98,
  smoothVx: 0,
  smoothVy: 0,
};

// Trick & Combo Detection State
let trickState = createFreshTrickState();

function createFreshThunderstormState(spawnX = 145, countdownSec = THUNDERSTORM_COUNTDOWN_SEC) {
  const startCountdown =
    typeof countdownSec === "number" && countdownSec > 0 ? countdownSec : THUNDERSTORM_COUNTDOWN_SEC;
  return {
    enabled: false,
    countdown: startCountdown,
    arrivedBannerTimer: 0,
    active: false,
    frontX: spawnX - THUNDERSTORM_SPAWN_OFFSET,
    lightningFlash: 0,
    nextLightningTimer: 1.6,
    lightningSeed: 1,
    caught: false,
  };
}

let thunderstorm = createFreshThunderstormState(145);

function createFreshTrickState() {
  return {
    airborne: false,
    airTime: 0,
    prevFrameAngle: 0,
    hasPrevFrameAngle: false,
    airRotationAccum: 0,
    frontflipsThisAir: 0,
    backflipsThisAir: 0,
    currentFrontflipEntry: null,
    currentBackflipEntry: null,
    landedStableTime: 0,
    manualMode: "none", // "none" | "manual" | "nose-manual"
    manualTotalTime: 0,
    manualGroundTime: 0,
    manualAirGap: 0,
    manualActive: false,
    pendingTricks: [], // { name, points }
    airEpisodeTricks: [], // Tricks + flips executed during the active jump/air time
    comboChainTimer: 0,
  };
}

function addPopup(x, y, text, isBail = false, color = null) {
  popups.push({
    x,
    y,
    vy: -42,
    text,
    isBail,
    color,
    life: 1.55,
    maxLife: 1.55,
    tilt: (Math.random() - 0.5) * 0.14,
  });
  if (gameState === "riding" || gameState === "ready") {
    replayRecorder.recordPopup(x, y, text);
  }
}

function hideTrickConfirm() {
  trickConfirmTimer = 0;
  elTrickConfirm.classList.add("hidden");
  elTrickConfirm.classList.remove("fading");
  elTrickConfirm.style.animation = "";
}

function showTrickConfirm({ levelText, trickText, ptsText, tierClass = "tier-weak" }) {
  elTrickConfirmLevel.textContent = levelText;
  elTrickConfirmName.textContent = trickText;
  elTrickConfirmPts.textContent = ptsText;
  elTrickConfirm.className = `trick-confirm-popup ${tierClass}`;
  elTrickConfirm.style.animation = "none";
  void elTrickConfirm.offsetWidth; // force keyframe restart reliably on back-to-back tricks
  elTrickConfirm.style.animation = "";
  trickConfirmTimer = 1.9;
  if (gameState === "riding") {
    replayRecorder.recordConfirm(levelText, trickText, ptsText, tierClass);
  }
}

function spawnDirtParticles(x, y, vx, vy, count = 4, color = "#6F4E37") {
  for (let i = 0; i < count; i++) {
    particles.push({
      kind: "dirt",
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 4,
      vx: vx + (Math.random() - 0.5) * 95,
      vy: vy - 30 - Math.random() * 90,
      size: 1.8 + Math.random() * 2.5,
      color,
      life: 0.35 + Math.random() * 0.35,
      maxLife: 0.7,
    });
  }
}

function spawnLandingDust(x, y, intensity = 1, dustColor = null) {
  const count = Math.min(12, Math.floor(4 + intensity * 6));
  const color = dustColor || (level && level.theme && level.theme.dustColor) || null;
  for (let i = 0; i < count; i++) {
    particles.push({
      kind: "dust",
      x: x + (Math.random() - 0.5) * 26,
      y: y + (Math.random() - 0.5) * 6,
      vx: (Math.random() - 0.5) * 90,
      vy: -15 - Math.random() * 45,
      size: 4 + Math.random() * 6,
      color,
      life: 0.4 + Math.random() * 0.3,
      maxLife: 0.7,
    });
  }
}

function spawnFinishBurst(x, y) {
  const palette = ["#3A5A40", "#C68B59", "#6F4E37", "#1E1E1E"];
  for (let i = 0; i < 42; i++) {
    const a = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
    const spd = 110 + Math.random() * 260;
    particles.push({
      kind: "confetti",
      x,
      y: y - 40,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 80,
      size: 3.5 + Math.random() * 3.5,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 9,
      color: palette[i % palette.length],
      life: 1.4 + Math.random() * 0.9,
      maxLife: 2.3,
    });
  }
}

// Balanced combo scoring: Weak Sauce tricks add flat points without boosting the combo multiplier;
// at most 2 Q/E air tricks count toward the combo multiplier per sequence while Flips & Manuals stack up to 3.0x max.
function computeComboScore(entries) {
  const list = Array.isArray(entries) ? entries : [];
  const base = list.reduce((s, t) => s + (t.points || 0), 0);
  let qualifyingCount = 0;
  let airTrickMultCount = 0;
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (t.tierId === "weak") continue;
    const isQeAirTrick = Boolean(t.trickId && t.trickId !== "manual" && t.trickId !== "nose-manual");
    if (isQeAirTrick) {
      if (airTrickMultCount >= 2) continue;
      airTrickMultCount++;
    }
    qualifyingCount++;
  }
  const mult = qualifyingCount >= 2 ? Math.min(3.0, 1.0 + (qualifyingCount - 1) * 0.5) : 1.0;
  const multLabel = Number.isInteger(mult) ? `${mult}×` : `${mult.toFixed(1)}×`;
  const steezeMult = activeCharacter ? activeCharacter.steezeMult : 1.0;
  const total = Math.round(base * mult * steezeMult);
  return {
    count: list.length,
    qualifyingCount,
    base,
    mult,
    multLabel,
    steezeMult,
    total,
  };
}

function getComboDisplayData(entries) {
  const { count, qualifyingCount, base, mult, multLabel, steezeMult, total } =
    computeComboScore(entries);
  const steezeTag = steezeMult !== 1 ? ` · ${steezeMult}×` : "";
  const ptsText = `+${total.toLocaleString()} PTS${steezeTag}`;

  let highestTier = "weak";
  for (const t of entries) {
    if (t.tierId === "huge" || (t.flipCount && t.flipCount >= 3)) {
      highestTier = "huge";
      break;
    }
    if (t.tierId === "solid" || (t.flipCount && t.flipCount === 2)) {
      highestTier = "solid";
    }
  }

  const headline = entries
    .slice(-3)
    .map((t) => t.name)
    .join(" + ");
  const popupColor =
    highestTier === "huge" ? "#A63D2D" : highestTier === "solid" ? "#8A5220" : "#3A5A40";

  return {
    count,
    qualifyingCount,
    base,
    mult,
    multLabel,
    steezeMult,
    total,
    steezeTag,
    ptsText,
    highestTier,
    headline,
    popupColor,
  };
}

function getSingleTrickConfirmData(t, totalOverride = null) {
  const steezeMult = activeCharacter ? activeCharacter.steezeMult : 1.0;
  const displayPts =
    totalOverride !== null ? totalOverride : Math.round(t.points * steezeMult);
  const steezeTag = steezeMult !== 1 ? ` · ${steezeMult}×` : "";
  const ptsText = `+${displayPts.toLocaleString()} PTS${steezeTag}`;

  let levelText = "STOMPED!";
  let trickText = t.name;
  let tierClass = "tier-weak";
  let popupColor = "#3A5A40";

  if (t.trickId && t.tierId) {
    levelText =
      t.tierId === "huge" ? "HUGE" : t.tierId === "solid" ? "SOLID" : "WEAK SAUCE";
    trickText = (t.trickName || t.name).toUpperCase();
    tierClass = `tier-${t.tierId}`;
    popupColor =
      t.tierId === "huge" ? "#A63D2D" : t.tierId === "solid" ? "#8A5220" : "#3A5A40";
  } else if (t.flipId) {
    const fc = t.flipCount || 1;
    levelText =
      fc >= 4
        ? "TRIPLE+ FLIP"
        : fc === 3
        ? "TRIPLE FLIP"
        : fc === 2
        ? "DOUBLE FLIP"
        : "FLIP LANDED";
    trickText = t.name;
    tierClass = fc >= 3 ? "tier-huge" : fc === 2 ? "tier-solid" : "tier-flip";
    popupColor = fc >= 3 ? "#A63D2D" : fc === 2 ? "#8A5220" : "#3A5A40";
  }

  return {
    displayPts,
    steezeTag,
    ptsText,
    levelText,
    trickText,
    tierClass,
    popupColor,
  };
}

function announceAirEpisodeProgress(fx, fy) {
  const entries = trickState.airEpisodeTricks;
  if (!entries || entries.length === 0) return;

  if (entries.length >= 2) {
    const combo = getComboDisplayData(entries);
    const levelHeadline =
      combo.mult > 1 ? `COMBO TRICK ${combo.multLabel}!` : "COMBO TRICK!";
    const popupPrefix = combo.mult > 1 ? `COMBO ${combo.multLabel}!` : "COMBO!";
    showTrickConfirm({
      levelText: levelHeadline,
      trickText: combo.headline,
      ptsText: combo.ptsText,
      tierClass: `tier-${combo.highestTier} is-combo`,
    });
    addPopup(
      fx,
      fy - 82,
      `${popupPrefix} ${combo.headline} (+${combo.total})`,
      false,
      combo.popupColor
    );
  } else {
    const t = entries[0];
    const single = getSingleTrickConfirmData(t);
    showTrickConfirm({
      levelText: single.levelText,
      trickText: single.trickText,
      ptsText: single.ptsText,
      tierClass: single.tierClass,
    });
    addPopup(
      fx,
      fy - 76,
      `${t.name} +${single.displayPts}${single.steezeTag}`,
      false,
      single.popupColor
    );
  }
}

function getPendingTotal() {
  return computeComboScore(trickState.pendingTricks);
}

function bankPendingTricks(fx, fy) {
  if (trickState.pendingTricks.length === 0) return;
  const { total } = getPendingTotal();
  styleScore += total;
  if (gameState === "riding") {
    replayRecorder.recordScore(styleScore);
  }

  // Record per-trick Weak/Solid/Huge + individual Multi-Flip breakdown
  for (const t of trickState.pendingTricks) {
    if (t.flipId && stageFlipStats[t.flipId]) {
      const countKey = Math.min(4, t.flipCount || 1);
      stageFlipStats[t.flipId][countKey] = (stageFlipStats[t.flipId][countKey] || 0) + 1;
    }
    if (t.trickId && t.tierId) {
      if (!stageTrickStats[t.trickId]) {
        stageTrickStats[t.trickId] = {
          name: t.trickName || t.name,
          weak: 0,
          solid: 0,
          huge: 0,
        };
      }
      if (stageTrickStats[t.trickId][t.tierId] !== undefined) {
        stageTrickStats[t.trickId][t.tierId]++;
      }
    }
  }

  const allAnnouncedLive = trickState.pendingTricks.every((t) => Boolean(t.announcedOnRelease));

  if (allAnnouncedLive && trickConfirmTimer > 0) {
    trickConfirmTimer = Math.max(trickConfirmTimer, 1.35);
    elTrickConfirm.classList.remove("fading");
  } else if (trickState.pendingTricks.length === 1) {
    const t = trickState.pendingTricks[0];
    const single = getSingleTrickConfirmData(t, total);
    showTrickConfirm({
      levelText: single.levelText,
      trickText: single.trickText,
      ptsText: single.ptsText,
      tierClass: single.tierClass,
    });
    addPopup(
      fx,
      fy - 76,
      `${t.name} +${total}${single.steezeTag}`,
      false,
      single.popupColor
    );
  } else {
    const combo = getComboDisplayData(trickState.pendingTricks);
    const levelHeadline =
      combo.mult > 1 ? `COMBO TRICK ${combo.multLabel}!` : "COMBO TRICK!";
    const popupPrefix = combo.mult > 1 ? `COMBO ${combo.multLabel}!` : "COMBO!";
    showTrickConfirm({
      levelText: levelHeadline,
      trickText: combo.headline,
      ptsText: combo.ptsText,
      tierClass: `tier-${combo.highestTier} is-combo`,
    });
    addPopup(
      fx,
      fy - 86,
      `${popupPrefix} ${combo.headline} (+${total})`,
      false,
      combo.popupColor
    );
  }

  audio.playTrickChime(total >= 500);
  trickState.pendingTricks = [];
  trickState.currentFrontflipEntry = null;
  trickState.currentBackflipEntry = null;
  trickState.comboChainTimer = 0;
}

const MANUAL_MIN_TIME = 0.5;
const MANUAL_MIN_GROUND = 0.18;
const MANUAL_DROP_GRACE = 0.6;
const NOSE_MANUAL_OTB_AFTER_HUGE = 3.0; // Pitch over the bars 3s after reaching Huge Nose Manual

const MANUAL_TIERS = [
  { id: "weak", label: "WEAK SAUCE", minTime: 0.5, scoreMult: 1.0, color: "#3A5A40" },
  { id: "solid", label: "SOLID", minTime: 1.4, scoreMult: 1.65, color: "#C68B59" },
  { id: "huge", label: "HUGE", minTime: 2.6, scoreMult: 2.5, color: "#A63D2D" },
];
const NOSE_MANUAL_OTB_TIME = MANUAL_TIERS[2].minTime + NOSE_MANUAL_OTB_AFTER_HUGE;

function getManualTierForTime(totalTime) {
  let chosen = MANUAL_TIERS[0];
  for (let i = 0; i < MANUAL_TIERS.length; i++) {
    if (totalTime >= MANUAL_TIERS[i].minTime) {
      chosen = MANUAL_TIERS[i];
    }
  }
  return chosen;
}

function flipThresholdFor(flipNumber) {
  return 4.75 + (flipNumber - 1) * 5.85;
}

function getFlipLabelAndPoints(dir, count) {
  const baseName = dir === "frontflip" ? "Frontflip" : "Backflip";
  const upperBase = dir === "frontflip" ? "FRONTFLIP" : "BACKFLIP";
  if (count === 1) {
    return { displayName: baseName, popupLabel: upperBase, points: 500 };
  }
  if (count === 2) {
    return {
      displayName: `Double ${baseName}`,
      popupLabel: `DOUBLE ${upperBase}`,
      points: 1500,
    };
  }
  if (count === 3) {
    return {
      displayName: `Triple ${baseName}`,
      popupLabel: `TRIPLE ${upperBase}`,
      points: 3000,
    };
  }
  return {
    displayName: `Triple+ ${baseName}`,
    popupLabel: `${count}× ${upperBase}`,
    points: count * 1200,
  };
}

function recordFlipRotation(dir, fx, fy) {
  const isFront = dir === "frontflip";
  const count = isFront ? ++trickState.frontflipsThisAir : ++trickState.backflipsThisAir;
  const info = getFlipLabelAndPoints(dir, count);
  const existing = isFront ? trickState.currentFrontflipEntry : trickState.currentBackflipEntry;

  if (existing && trickState.pendingTricks.includes(existing)) {
    existing.name = info.popupLabel;
    existing.flipCount = count;
    existing.points = info.points;
    existing.announcedOnRelease = true;
    if (!trickState.airEpisodeTricks.includes(existing)) {
      trickState.airEpisodeTricks.push(existing);
    }
  } else {
    const entry = {
      name: info.popupLabel,
      flipId: dir,
      flipCount: count,
      points: info.points,
      announcedOnRelease: true,
    };
    trickState.pendingTricks.push(entry);
    trickState.airEpisodeTricks.push(entry);
    if (isFront) trickState.currentFrontflipEntry = entry;
    else trickState.currentBackflipEntry = entry;
  }

  announceAirEpisodeProgress(fx, fy);
}

function getManualLabelAndPoints() {
  const isNose = trickState.manualMode === "nose-manual";
  const tier = getManualTierForTime(trickState.manualTotalTime);
  const heldExtra = Math.max(0, trickState.manualTotalTime - MANUAL_MIN_TIME);
  const basePts = isNose ? 180 + heldExtra * 190 : 150 + heldExtra * 160;
  const points = Math.round(basePts * tier.scoreMult);
  const shortLabel = isNose ? "NOSE MANUAL" : "MANUAL";
  return {
    name: `${tier.label} ${shortLabel}`,
    shortLabel,
    trickId: isNose ? "nose-manual" : "manual",
    trickName: isNose ? "Nose Manual" : "Manual",
    tierId: tier.id,
    tier,
    points,
  };
}

function bankActiveManualIfQualified(fx, fy, immediateBank = false) {
  if (trickState.manualActive && trickState.manualMode !== "none") {
    trickState.pendingTricks.push(getManualLabelAndPoints());
    if (immediateBank) {
      bankPendingTricks(fx, fy);
    } else {
      trickState.comboChainTimer = Math.max(trickState.comboChainTimer, 0.85);
    }
  }
  trickState.manualMode = "none";
  trickState.manualTotalTime = 0;
  trickState.manualGroundTime = 0;
  trickState.manualAirGap = 0;
  trickState.manualActive = false;
}

function forfeitPendingTricks(fx, fy) {
  const hadPending =
    trickState.pendingTricks.length > 0 ||
    trickState.manualActive ||
    (bike && bike.state.airTrick.phase !== "idle");
  trickState.pendingTricks = [];
  trickState.airEpisodeTricks = [];
  trickState.currentFrontflipEntry = null;
  trickState.currentBackflipEntry = null;
  trickState.manualMode = "none";
  trickState.manualTotalTime = 0;
  trickState.manualGroundTime = 0;
  trickState.manualAirGap = 0;
  trickState.manualActive = false;
  trickState.landedStableTime = 0;
  trickState.comboChainTimer = 0;
  if (bike) {
    bike.state.airTrick.releasedTricks = [];
    bike.state.airTrick.completedTricks = [];
  }
  if (hadPending) {
    addPopup(fx, fy - 72, "CRASH!", true);
  }
  hideTrickConfirm();
}

// Track airborne rotations (120 Hz), E hold-to-extend freestyle tricks, and continuous Manuals
function updateTricks(dt, slopeAngle = 0) {
  if (gameState !== "riding" || bike.state.crashed) {
    return;
  }

  const st = bike.state;
  const at = st.airTrick;
  const fx = st.frame.position.x;
  const fy = st.frame.position.y;

  // Frame-to-frame rotation delta tracked continuously at 120 Hz
  const dAngle = trickState.hasPrevFrameAngle
    ? wrapAngle(st.frame.angle - trickState.prevFrameAngle)
    : 0;
  trickState.prevFrameAngle = st.frame.angle;
  trickState.hasPrevFrameAngle = true;

  // Show immediate trick (or Combo Trick) magnitude & name popup right when Q/E is released
  if (at.releasedTricks && at.releasedTricks.length > 0) {
    while (at.releasedTricks.length > 0) {
      const rel = at.releasedTricks.shift();
      trickState.airEpisodeTricks.push({ ...rel, announcedOnRelease: true });
      announceAirEpisodeProgress(fx, fy);
    }
  }

  // Drain any cleanly-recovered freestyle air tricks into pending combo
  if (at.completedTricks.length > 0) {
    while (at.completedTricks.length > 0) {
      const done = at.completedTricks.shift();
      trickState.pendingTricks.push(done);
    }
  }

  const rearTouch = st.rearContacts > 0;
  const frontTouch = st.frontContacts > 0;
  const anyTouch = rearTouch || frontTouch;

  // 1. Track Airborne Episode & Bulletproof Flip Detection
  if (!anyTouch) {
    if (!trickState.airborne) {
      if (trickState.pendingTricks.length > 0 && !trickState.manualActive) {
        bankPendingTricks(fx, fy);
      }
      trickState.airborne = true;
      trickState.airTime = 0;
      trickState.landedStableTime = 0;
      trickState.airRotationAccum = clamp(wrapAngle(st.frame.angle - slopeAngle), -1.35, 1.35);
      trickState.frontflipsThisAir = 0;
      trickState.backflipsThisAir = 0;
      trickState.currentFrontflipEntry = null;
      trickState.currentBackflipEntry = null;
      trickState.airEpisodeTricks = [];
    }

    trickState.airTime += dt;
    trickState.landedStableTime = 0;
    trickState.airRotationAccum += dAngle;
  } else if (trickState.airborne) {
    // Keep accumulating rotation during initial touchdown so final flip degrees are never dropped
    trickState.airRotationAccum += dAngle;
    trickState.landedStableTime += dt;
  }

  if (trickState.airborne) {
    // Do not count upside-down loop-de-loop travel as a mid-air flip
    let insideLoop = false;
    if (level && level.loops) {
      for (let i = 0; i < level.loops.length; i++) {
        if (level.loops[i].phase === "inside") {
          insideLoop = true;
          break;
        }
      }
    }
    if (insideLoop) {
      trickState.airRotationAccum = 0;
    } else {
      while (trickState.airRotationAccum >= flipThresholdFor(trickState.frontflipsThisAir + 1)) {
        recordFlipRotation("frontflip", fx, fy);
      }
      while (trickState.airRotationAccum <= -flipThresholdFor(trickState.backflipsThisAir + 1)) {
        recordFlipRotation("backflip", fx, fy);
      }
    }
  }

  // Finalize airborne episode once both wheels settle or single wheel settles upright
  const settledUpright =
    (rearTouch && frontTouch) ||
    (trickState.landedStableTime >= 0.12 && Math.abs(wrapAngle(st.frame.angle - slopeAngle)) < 1.35);

  if (trickState.airborne && anyTouch && settledUpright) {
    const airDuration = trickState.airTime;
    trickState.airborne = false;
    trickState.airEpisodeTricks = [];
    trickState.currentFrontflipEntry = null;
    trickState.currentBackflipEntry = null;

    if (airDuration > 0.22) {
      // Big Air bonus on massive clean sends (e.g. Infinity Lander!)
      if (airDuration >= 1.15 && trickState.pendingTricks.length === 0) {
        trickState.pendingTricks.push({ name: "BIG AIR", points: 200 });
      }

      // Spawn dust puff cleanly under wheel contact regardless of wheel size
      const dustY = (st.dims ? st.dims.wheelRadius : 26) - 4;
      spawnLandingDust(st.rearWheel.position.x, st.rearWheel.position.y + dustY, airDuration);
      spawnLandingDust(st.frontWheel.position.x, st.frontWheel.position.y + dustY, airDuration);
    }

    if (trickState.pendingTricks.length > 0) {
      trickState.comboChainTimer = 0.25;
    }
    trickState.airTime = 0;
    trickState.landedStableTime = 0;
  }

  // 2. Single-Wheel Ground Balance (0.5s activation + 0.6s drop-gap bridge regardless of pitch keys)
  const checkManualActivation = () => {
    if (
      !trickState.manualActive &&
      trickState.manualTotalTime >= MANUAL_MIN_TIME &&
      trickState.manualGroundTime >= MANUAL_MIN_GROUND
    ) {
      trickState.manualActive = true;
      addPopup(fx, fy - 72, `${getManualLabelAndPoints().shortLabel}!`);
    }
  };

  if (rearTouch !== frontTouch) {
    const mode = rearTouch ? "manual" : "nose-manual";
    if (trickState.manualMode !== "none" && trickState.manualMode !== mode) {
      bankActiveManualIfQualified(fx, fy, false);
    }
    trickState.manualMode = mode;
    trickState.manualAirGap = 0;
    trickState.manualTotalTime += dt;
    trickState.manualGroundTime += dt;
    checkManualActivation();
  } else if (rearTouch && frontTouch) {
    bankActiveManualIfQualified(fx, fy, true);
  } else if (trickState.manualMode !== "none") {
    trickState.manualAirGap += dt;
    const didAirStunt =
      trickState.frontflipsThisAir > 0 ||
      trickState.backflipsThisAir > 0 ||
      at.phase !== "idle";
    if (!didAirStunt && trickState.manualAirGap <= MANUAL_DROP_GRACE) {
      trickState.manualTotalTime += dt;
      checkManualActivation();
    } else {
      bankActiveManualIfQualified(fx, fy, false);
    }
  }

  // Over-the-bars (OTB) crash if a Nose Manual is held 3s past Huge Nose Manual
  if (
    trickState.manualMode === "nose-manual" &&
    trickState.manualActive &&
    trickState.manualTotalTime >= NOSE_MANUAL_OTB_TIME &&
    !st.crashed
  ) {
    trickState.manualMode = "none";
    trickState.manualActive = false;
    trickState.manualTotalTime = 0;
    trickState.manualGroundTime = 0;
    trickState.manualAirGap = 0;
    bike.triggerRagdoll("Pitched over the bars on a Nose Manual!");
    Body.setAngularVelocity(st.frame, Body.getAngularVelocity(st.frame) + 0.14);
    const tv = Body.getVelocity(st.riderTorso);
    Body.setVelocity(st.riderTorso, { x: tv.x + 3.6, y: tv.y - 3.4 });
    const hv = Body.getVelocity(st.riderHead);
    Body.setVelocity(st.riderHead, { x: hv.x + 4.0, y: hv.y - 3.6 });
    return;
  }

  // Combo bank timer countdown when riding on trail (don't stall on single-wheel chop)
  if (trickState.comboChainTimer > 0 && anyTouch && !trickState.manualActive) {
    trickState.comboChainTimer -= dt;
    if (trickState.comboChainTimer <= 0) {
      bankPendingTricks(fx, fy);
    }
  }
}

function getApproachingBermHud() {
  if (
    gameState !== "riding" ||
    !bike ||
    bike.state.crashed ||
    !level ||
    !level.catchBerms ||
    level.catchBerms.length === 0
  ) {
    return null;
  }
  const fx = bike.state.frame.position.x;
  for (let i = 0; i < level.catchBerms.length; i++) {
    const berm = level.catchBerms[i];
    if (!clearedBerms.has(berm.id) && fx >= berm.brakeZoneStartX && fx < berm.triggerStartX) {
      const curSpeed = bike.getSpeed();
      return {
        id: berm.id,
        curMph: (curSpeed * 0.02372).toFixed(1),
        maxMph: (berm.maxSafeSpeed * 0.02372).toFixed(1),
        overspeed: curSpeed > berm.maxSafeSpeed,
      };
    }
  }
  return null;
}

function updateLiveTrickBanner() {
  if (gameState !== "riding" || !bike || bike.state.crashed) {
    elLiveBanner.classList.add("hidden");
    return;
  }

  const st = bike.state;
  const at = st.airTrick;
  const airborne = st.rearContacts === 0 && st.frontContacts === 0;

  let liveText = "";
  if (trickState.manualActive && trickState.manualMode !== "none") {
    const info = getManualLabelAndPoints();
    if (
      trickState.manualMode === "nose-manual" &&
      trickState.manualTotalTime >= MANUAL_TIERS[2].minTime
    ) {
      const rem = Math.max(0, NOSE_MANUAL_OTB_TIME - trickState.manualTotalTime);
      liveText =
        rem <= 1.5
          ? `${info.name} +${info.points} · OTB IN ${rem.toFixed(1)}s!`
          : `${info.name} +${info.points} · WATCH THE BARS!`;
    } else {
      liveText = `${info.name} +${info.points}`;
    }
  } else if (airborne && at.phase !== "idle" && at.trick) {
    const tierLabel = at.tier ? at.tier.label : "WEAK SAUCE";
    liveText =
      at.phase === "recovering"
        ? `${tierLabel} ${at.trick.label} +${at.currentScore} · RECOVERING!`
        : `${tierLabel} ${at.trick.label} +${at.currentScore} · ${
            isTouchDevice ? "RELEASE TRICK TO LAND" : "RELEASE [Q/E] TO LAND"
          }`;
  } else {
    const bermHud = getApproachingBermHud();
    if (bermHud) {
      liveText = bermHud.overspeed
        ? `BRAKE! ${bermHud.curMph} MPH (MAX ${bermHud.maxMph} MPH)`
        : `BERM SPEED OK · ${bermHud.curMph} MPH`;
    }
  }

  if (liveText) {
    elLiveBanner.textContent = liveText;
    elLiveBanner.classList.remove("hidden");
  } else {
    elLiveBanner.classList.add("hidden");
  }
}

const PADLOCK_SVG = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg>`;

function renderStatPips(level, isSteeze = false) {
  let html = "";
  for (let i = 1; i <= 5; i++) {
    const cls = i <= level ? (isSteeze ? "pip filled steeze" : "pip filled") : "pip";
    html += `<span class="${cls}"></span>`;
  }
  return html;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

let leaderboardMode = "local"; // "local" | "syncing" | "global"
let leaderboardSort = { by: "score", dir: "desc" };
let activeLeaderboardTrackId = TRACKS[0].id;
let globalStats = loadLocalStats();

function renderGlobalStats() {
  if (elLbTotalRuns) {
    elLbTotalRuns.textContent = (globalStats.runsCompleted || 0).toLocaleString();
  }
  if (elLbTotalCrashes) {
    elLbTotalCrashes.textContent = (globalStats.runsCrashed || 0).toLocaleString();
  }
}

function trackStatEvent(event) {
  if (event === "complete") {
    globalStats.runsCompleted = (globalStats.runsCompleted || 0) + 1;
  } else if (event === "crash") {
    globalStats.runsCrashed = (globalStats.runsCrashed || 0) + 1;
  } else {
    return;
  }
  renderGlobalStats();
  reportGlobalStatEvent(event).then((res) => {
    if (res && res.online && res.stats) {
      globalStats = res.stats;
      renderGlobalStats();
    }
  });
}

function updateLeaderboardStatusPill() {
  if (!elLbStatusPill) return;
  elLbStatusPill.classList.remove("is-global", "is-syncing");
  if (leaderboardMode === "global") {
    elLbStatusPill.textContent = "Global Leaderboard · Live";
    elLbStatusPill.classList.add("is-global");
  } else if (leaderboardMode === "syncing") {
    elLbStatusPill.textContent = "Syncing Global Scores…";
    elLbStatusPill.classList.add("is-syncing");
  } else {
    elLbStatusPill.textContent = "Local Leaderboard (Offline / Localhost)";
  }
}

async function refreshGlobalLeaderboards() {
  leaderboardMode = "syncing";
  updateLeaderboardStatusPill();
  const res = await fetchGlobalLeaderboards();
  if (res.online && res.leaderboards) {
    progress = mergeGlobalLeaderboards(progress, res.leaderboards);
    if (res.stats) {
      globalStats = saveLocalStats(res.stats);
    }
    leaderboardMode = "global";
  } else {
    leaderboardMode = "local";
  }
  updateLeaderboardStatusPill();
  renderGlobalStats();
  renderLeaderboard();
}

function sortLeaderboardEntries(entries, { by, dir }) {
  return [...entries].sort((a, b) => {
    let diff = 0;
    if (by === "time") {
      diff = dir === "asc" ? a.time - b.time : b.time - a.time;
      return diff || b.score - a.score;
    }
    if (by === "styleScore") {
      diff = dir === "desc" ? b.styleScore - a.styleScore : a.styleScore - b.styleScore;
      return diff || a.time - b.time;
    }
    diff = dir === "desc" ? b.score - a.score : a.score - b.score;
    return diff || a.time - b.time;
  });
}

function toggleLeaderboardSort(col) {
  if (leaderboardSort.by === col) {
    leaderboardSort.dir = leaderboardSort.dir === "asc" ? "desc" : "asc";
  } else {
    leaderboardSort.by = col;
    leaderboardSort.dir = col === "time" ? "asc" : "desc";
  }
  renderLeaderboard();
}

function renderLeaderboard() {
  renderGlobalStats();
  if (!elLeaderboardSections) return;
  const curNameLower = (progress.username || "").trim().toLowerCase();
  const { by, dir } = leaderboardSort;

  let track = TRACKS.find((t) => t.id === activeLeaderboardTrackId);
  if (!track) {
    track = TRACKS.find((t) => t.id === activeTrack?.id) || TRACKS[0];
    activeLeaderboardTrackId = track.id;
  }

  if (elLbTrailTabs) {
    elLbTrailTabs.innerHTML = TRACKS.map((t) => {
      const entries = Array.isArray(progress.leaderboards?.[t.id])
        ? progress.leaderboards[t.id]
        : [];
      const sorted = sortLeaderboardEntries(entries, leaderboardSort);
      const leader = sorted[0] || null;
      let crownRowHtml = `<span class="lb-tab-crown is-empty">Crown unclaimed</span>`;
      if (leader) {
        const leaderRider = getCharacterById(leader.characterId);
        const crownLabel = leaderRider && leaderRider.crownLabel === "QOM" ? "QOM" : "KOM";
        crownRowHtml = `<span class="lb-tab-crown"><svg class="lb-tab-crown-svg" viewBox="0 0 22 15" width="13" height="9" aria-hidden="true"><path d="M2 13.5 L1 4.5 L6.5 7.5 L11 2 L15.5 7.5 L21 4.5 L20 13.5 Z" fill="#F4C430" stroke="#7A4B08" stroke-width="1.5" stroke-linejoin="round"/></svg><span class="lb-tab-crown-label">${crownLabel}:</span> <span class="lb-tab-crown-holder">${escapeHtml(leader.username)}</span></span>`;
      }
      const isSelected = t.id === track.id;
      return `
        <button type="button" class="lb-trail-tab-btn${isSelected ? " active" : ""}" role="tab" aria-selected="${isSelected ? "true" : "false"}" data-track-id="${escapeHtml(t.id)}">
          <span class="lb-tab-top">
            ${getTrailDifficultyBadgeHtml(t)}
            <span class="lb-tab-name">${escapeHtml(t.name)}</span>
            <span class="lb-tab-count">${entries.length}</span>
          </span>
          ${crownRowHtml}
        </button>
      `;
    }).join("");
  }

  elLeaderboardSections.innerHTML = "";

  const sortHeaderCell = (col, label) => {
    const isActive = by === col;
    const arrow = isActive ? (dir === "asc" ? "▲" : "▼") : "⇅";
    const ariaSort = isActive ? (dir === "asc" ? "ascending" : "descending") : "none";
    const activeCls = isActive ? " active" : "";
    return `<th class="num" aria-sort="${ariaSort}"><button type="button" class="lb-sort-btn${activeCls}" data-sort="${col}">${label} <span class="lb-sort-arrow" aria-hidden="true">${arrow}</span></button></th>`;
  };

  const rawEntries = Array.isArray(progress.leaderboards?.[track.id])
    ? progress.leaderboards[track.id]
    : [];
  const sortedEntries = sortLeaderboardEntries(rawEntries, leaderboardSort);
  const card = document.createElement("section");
  card.className = "lb-trail-card";

  let bodyHtml = "";
  if (sortedEntries.length === 0) {
    bodyHtml = `<div class="lb-empty">No completed runs recorded yet.<br/>Drop in to set the first score!</div>`;
  } else {
    const timeCls = by === "time" ? " lb-sorted-col" : "";
    const steezeCls = by === "styleScore" ? " lb-sorted-col" : "";
    const scoreCls = by === "score" ? " lb-sorted-col" : "";
    const rowsHtml = sortedEntries
      .slice(0, 10)
      .map((e, idx) => {
        const isMe = curNameLower && e.username.trim().toLowerCase() === curNameLower;
        const rankClass = idx === 0 ? " rank-1" : "";
        const meClass = isMe ? " is-current-player" : "";
        const watchBtn = e.replayId
          ? `<button type="button" class="lb-watch-btn" data-replay-id="${escapeHtml(e.replayId)}" title="Watch replay">Watch</button>`
          : "";
        let rankHtml = `#${idx + 1}`;
        if (idx === 0) {
          const riderMeta = getCharacterById(e.characterId);
          const crown = riderMeta && riderMeta.crownLabel === "QOM" ? "QOM" : "KOM";
          const crownTitle = crown === "QOM" ? "Queen of the Mountain" : "King of the Mountain";
          rankHtml = `<span class="lb-crown-badge is-${crown.toLowerCase()}" title="${crownTitle}" aria-label="${crownTitle}"><svg class="lb-crown-svg" viewBox="0 0 54 34" width="44" height="28" aria-hidden="true"><path d="M5 30 L3 10 L15 16.5 L27 5 L39 16.5 L51 10 L49 30 Z" fill="#F4C430" stroke="#7A4B08" stroke-width="2" stroke-linejoin="round"/><circle cx="3.2" cy="9" r="2.2" fill="#FFE066" stroke="#7A4B08" stroke-width="1.4"/><circle cx="27" cy="4.2" r="2.4" fill="#FFE066" stroke="#7A4B08" stroke-width="1.4"/><circle cx="50.8" cy="9" r="2.2" fill="#FFE066" stroke="#7A4B08" stroke-width="1.4"/><text x="27" y="26.8" text-anchor="middle" fill="#4A2B04" font-size="8.6" font-weight="900" font-family="inherit" letter-spacing="0.2">${crown}</text></svg></span>`;
        }
        return `
          <tr class="lb-row${rankClass}${meClass}">
            <td class="lb-rank">${rankHtml}</td>
            <td class="lb-player-cell"><span class="lb-player-name">${escapeHtml(e.username)}</span></td>
            <td class="lb-rider-cell">${escapeHtml(e.characterName)}</td>
            <td class="num${timeCls}">${formatTime(e.time)}</td>
            <td class="num${steezeCls}">${e.styleScore.toLocaleString()}</td>
            <td class="num lb-score-val${scoreCls}">${e.score.toLocaleString()}</td>
            <td class="lb-watch-cell">${watchBtn}</td>
          </tr>
        `;
      })
      .join("");
    bodyHtml = `
      <table class="lb-table" aria-label="${escapeHtml(track.name)} Leaderboard">
        <thead>
          <tr>
            <th>#</th>
            <th>Player</th>
            <th>Rider</th>
            ${sortHeaderCell("time", "Time")}
            ${sortHeaderCell("styleScore", "Steeze")}
            ${sortHeaderCell("score", "Score")}
            <th aria-label="Replay"></th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }

  const countLabel =
    sortedEntries.length > 10
      ? `Top 10 of ${sortedEntries.length} runs`
      : sortedEntries.length === 1
      ? "1 run recorded"
      : sortedEntries.length > 1
      ? `${sortedEntries.length} runs recorded`
      : "No runs yet";

  card.innerHTML = `
    <div class="lb-trail-head">
      <div class="lb-trail-head-left">
        ${getTrailDifficultyBadgeHtml(track)}
        <div>
          <h3>${escapeHtml(track.name)}</h3>
          <span>${escapeHtml(track.subtitle)}</span>
        </div>
      </div>
      <span class="lb-trail-count-note">${countLabel}</span>
    </div>
    ${bodyHtml}
  `;
  elLeaderboardSections.appendChild(card);
}

function buildReplayShareUrl(id) {
  return `${window.location.origin}/?replay=${encodeURIComponent(id)}`;
}

async function copyOrShareReplayUrl(url, titleText, statusEl) {
  const showMsg = (msg, isErr = false) => {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.classList.toggle("is-error", isErr);
    statusEl.classList.remove("hidden");
  };

  if (isTouchDevice && typeof navigator.share === "function") {
    try {
      await navigator.share({ title: titleText || "Rhodo Flow MTB Replay", url });
      showMsg("Replay link shared!");
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
  }

  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(url);
      showMsg("Replay link copied to clipboard!");
      return;
    } catch {
      // Fall through to prompt fallback
    }
  }

  window.prompt("Copy your replay link:", url);
  showMsg("Replay link ready to share!");
}

function updateReplaysStatusPill() {
  if (!elReplaysStatusPill) return;
  elReplaysStatusPill.classList.remove("is-global", "is-syncing");
  if (replaysMode === "global") {
    elReplaysStatusPill.textContent = "Global Replays · Live";
    elReplaysStatusPill.classList.add("is-global");
  } else if (replaysMode === "syncing") {
    elReplaysStatusPill.textContent = "Loading Replays…";
    elReplaysStatusPill.classList.add("is-syncing");
  } else {
    elReplaysStatusPill.textContent = "Local Replays (Offline / Localhost)";
  }
}

async function refreshReplaysList() {
  replaysMode = "syncing";
  updateReplaysStatusPill();
  const res = await fetchReplaysIndex();
  replaysIndex = Array.isArray(res.replays) ? res.replays : [];
  replaysMode = res.online ? "global" : "local";
  updateReplaysStatusPill();
  renderReplaysTab();
}

function formatReplayDate(ts) {
  const n = Number(ts);
  if (!Number.isFinite(n) || n <= 0) return "—";
  try {
    return new Date(n).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

function sortReplaySummaries(entries, { by, dir }) {
  return [...entries].sort((a, b) => {
    let diff = 0;
    if (by === "player_name") {
      diff = String(a.player_name || "").localeCompare(String(b.player_name || ""), undefined, {
        sensitivity: "base",
      });
      return (dir === "asc" ? diff : -diff) || (Number(b.score) || 0) - (Number(a.score) || 0);
    }
    if (by === "character_name") {
      const ca = a.character_name || getCharacterById(a.character_id).name;
      const cb = b.character_name || getCharacterById(b.character_id).name;
      diff = String(ca).localeCompare(String(cb), undefined, { sensitivity: "base" });
      return (dir === "asc" ? diff : -diff) || (Number(b.score) || 0) - (Number(a.score) || 0);
    }
    if (by === "track_name") {
      const ta = a.track_name || getTrackById(a.track_id).name;
      const tb = b.track_name || getTrackById(b.track_id).name;
      diff = String(ta).localeCompare(String(tb), undefined, { sensitivity: "base" });
      return (dir === "asc" ? diff : -diff) || (Number(b.score) || 0) - (Number(a.score) || 0);
    }
    if (by === "duration_ms") {
      const da = Number(a.duration_ms) || 0;
      const db = Number(b.duration_ms) || 0;
      diff = dir === "asc" ? da - db : db - da;
      return diff || (Number(b.score) || 0) - (Number(a.score) || 0);
    }
    if (by === "score") {
      const sa = Number(a.score) || 0;
      const sb = Number(b.score) || 0;
      diff = dir === "desc" ? sb - sa : sa - sb;
      return diff || (Number(a.duration_ms) || 0) - (Number(b.duration_ms) || 0);
    }
    const ta = Number(a.created_at) || 0;
    const tb = Number(b.created_at) || 0;
    diff = dir === "desc" ? tb - ta : ta - tb;
    return diff || (Number(b.score) || 0) - (Number(a.score) || 0);
  });
}

function toggleReplaysSort(col) {
  if (replaysSort.by === col) {
    replaysSort.dir = replaysSort.dir === "asc" ? "desc" : "asc";
  } else {
    replaysSort.by = col;
    replaysSort.dir =
      col === "score" || col === "created_at" ? "desc" : "asc";
  }
  renderReplaysTab();
}

function renderReplaysTab() {
  if (!elReplaysList) return;
  const filtered =
    replaysFilterTrack === "all"
      ? replaysIndex
      : replaysIndex.filter((r) => r.track_id === replaysFilterTrack);

  if (filtered.length === 0) {
    elReplaysList.innerHTML = `<div class="replays-empty">No saved replays yet.<br/>Finish a leaderboard run or click <strong>Save Replay</strong> after any run or crash!</div>`;
    return;
  }

  const sorted = sortReplaySummaries(filtered, replaysSort);
  const { by, dir } = replaysSort;

  const sortHead = (col, label, extraCls = "") => {
    const isActive = by === col;
    const arrow = isActive ? (dir === "asc" ? "▲" : "▼") : "⇅";
    const ariaSort = isActive ? (dir === "asc" ? "ascending" : "descending") : "none";
    const activeCls = isActive ? " active" : "";
    const thCls = extraCls ? ` class="${extraCls}"` : "";
    return `<th${thCls} aria-sort="${ariaSort}"><button type="button" class="replays-sort-btn${activeCls}" data-replay-sort="${col}">${label} <span class="lb-sort-arrow" aria-hidden="true">${arrow}</span></button></th>`;
  };

  const rowsHtml = sorted
    .map((r) => {
      const outcomeCls = r.outcome === "crashed" ? "is-crashed" : "is-finished";
      const outcomeLabel = r.outcome === "crashed" ? "Yard Sale" : "Finished";
      const lbBadge =
        r.source === "leaderboard" ? `<span class="replay-pill is-lb" title="Leaderboard run">LB</span>` : "";
      const timeText = formatTime((Number(r.duration_ms) || 0) / 1000);
      const trackName = r.track_name || getTrackById(r.track_id).name;
      const riderName = r.character_name || getCharacterById(r.character_id).name;
      const dateText = formatReplayDate(r.created_at);

      const playerColCls = by === "player_name" ? " replays-sorted-col" : "";
      const charColCls = by === "character_name" ? " replays-sorted-col" : "";
      const trailColCls = by === "track_name" ? " replays-sorted-col" : "";
      const scoreColCls = by === "score" ? " replays-sorted-col" : "";
      const timeColCls = by === "duration_ms" ? " replays-sorted-col" : "";
      const dateColCls = by === "created_at" ? " replays-sorted-col" : "";

      return `
        <tr class="replays-row">
          <td class="${playerColCls.trim()}">
            <div class="replays-player-cell">
              <span class="replays-player-name">${escapeHtml(r.player_name)}</span>
              <span class="replays-pill-group">
                <span class="replay-pill ${outcomeCls}">${outcomeLabel}</span>
                ${lbBadge}
              </span>
            </div>
          </td>
          <td class="replays-char-cell${charColCls}">${escapeHtml(riderName)}</td>
          <td class="replays-col-trail${trailColCls}">${escapeHtml(trackName)}</td>
          <td class="num replays-score-val${scoreColCls}">${(Number(r.score) || 0).toLocaleString()}</td>
          <td class="num${timeColCls}">${timeText}</td>
          <td class="num replays-date-cell${dateColCls}">${escapeHtml(dateText)}</td>
          <td>
            <div class="replays-actions-cell">
              <button type="button" class="replay-watch-btn" data-watch-replay="${escapeHtml(r.id)}">Watch</button>
              <button type="button" class="replay-copy-btn" data-copy-replay="${escapeHtml(r.id)}" title="Copy shareable link">Copy Link</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  elReplaysList.innerHTML = `
    <table class="replays-table" aria-label="Saved Run Replays">
      <thead>
        <tr>
          ${sortHead("player_name", "Player")}
          ${sortHead("character_name", "Character")}
          ${sortHead("track_name", "Trail", "replays-col-trail")}
          ${sortHead("score", "Score", "num")}
          ${sortHead("duration_ms", "Time", "num")}
          ${sortHead("created_at", "Date", "num")}
          <th class="replays-actions-head">Actions</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  `;
}

async function ensureCurrentRunUploaded(source = "shared") {
  if (lastRunReplayId) {
    return { ok: true, id: lastRunReplayId, online: !lastRunReplayId.startsWith("loc_") };
  }
  if (lastRunUploadPromise) {
    return lastRunUploadPromise;
  }
  if (!lastRunMeta || !replayRecorder.hasFrames()) {
    return { ok: false, error: "No replay frames recorded for this run." };
  }

  const payload = replayRecorder.buildPayload();
  const body = {
    player_name: lastRunMeta.playerName,
    character_id: lastRunMeta.characterId,
    character_name: lastRunMeta.characterName,
    track_id: lastRunMeta.trackId,
    track_name: lastRunMeta.trackName,
    outcome: lastRunMeta.outcome,
    score: lastRunMeta.score,
    style_score: lastRunMeta.styleScore,
    duration_ms: lastRunMeta.durationMs,
    source,
    payload,
  };

  lastRunUploadPromise = uploadReplay(body).then((res) => {
    lastRunUploadPromise = null;
    if (res.online && res.id) {
      lastRunReplayId = res.id;
      return { ok: true, id: res.id, online: true };
    }
    // Offline / localhost fallback so replays still work locally
    const localId = `loc_${Date.now().toString(36).slice(-6)}`;
    saveLocalReplay({
      ...body,
      id: localId,
      created_at: Date.now(),
    });
    lastRunReplayId = localId;
    return { ok: true, id: localId, online: false };
  });

  return lastRunUploadPromise;
}

function markReplaySavedUI(btnEl, statusEl, replayId, isOnline, prefixText = "Replay saved!") {
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.textContent = "Replay Saved ✓";
    btnEl.classList.add("is-saved");
  }
  if (statusEl && replayId) {
    const label = isOnline ? prefixText : "Saved locally (deploy to Cloudflare for global links).";
    statusEl.classList.remove("is-error", "hidden");
    statusEl.innerHTML =
      `<span>${escapeHtml(label)}</span>` +
      `<button type="button" class="share-status-inline-btn" data-copy-saved-id="${escapeHtml(replayId)}">Copy Link</button>` +
      `<button type="button" class="share-status-inline-btn" data-open-replays="1">View Replays</button>`;
  }
}

async function saveCurrentRunReplay(btnEl, statusEl) {
  if (!lastRunMeta || !replayRecorder.hasFrames()) {
    if (statusEl) {
      statusEl.textContent = "Ride a bit first to record a replay!";
      statusEl.classList.add("is-error");
      statusEl.classList.remove("hidden");
    }
    return;
  }
  if (lastRunReplayId) {
    markReplaySavedUI(btnEl, statusEl, lastRunReplayId, !lastRunReplayId.startsWith("loc_"));
    return;
  }
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.textContent = "Saving…";
  }
  const res = await ensureCurrentRunUploaded("shared");
  if (!res.ok || !res.id) {
    if (btnEl) {
      btnEl.disabled = false;
      btnEl.textContent = "Save Replay";
    }
    if (statusEl) {
      statusEl.textContent = res.error || "Could not save replay.";
      statusEl.classList.add("is-error");
      statusEl.classList.remove("hidden");
    }
    return;
  }

  markReplaySavedUI(btnEl, statusEl, res.id, res.online);
  refreshReplaysList();
}

function clearReplayQueryParam() {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has("replay")) {
      url.searchParams.delete("replay");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  } catch {
    // Ignore history API restrictions
  }
}

function updateReplayHud() {
  if (!activeReplayPlayer || !activeReplayRecord) return;
  const cur = activeReplayPlayer.getTimeSec();
  const dur = activeReplayPlayer.durationSec;
  const pct = Math.max(0, Math.min(100, (cur / Math.max(0.01, dur)) * 100));

  if (elReplayHudTime) {
    elReplayHudTime.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
  }
  if (elReplayProgressFill) {
    elReplayProgressFill.style.width = `${pct.toFixed(1)}%`;
  }
  if (btnReplayToggle) {
    btnReplayToggle.textContent = activeReplayPlayer.isFinished()
      ? "Replay"
      : activeReplayPlayer.isPaused()
      ? "Play"
      : "Pause";
  }
  elTimer.textContent = formatTime(cur);
  elStyle.textContent = activeReplayPlayer.getStyleScore().toLocaleString();
}

function startReplayPlayback(record) {
  if (!record || !record.payload || !Array.isArray(record.payload.frames) || record.payload.frames.length < 2) {
    return;
  }

  activeCharacter = getCharacterById(record.character_id);
  activeTrack = getTrackById(record.track_id);
  activeReplayRecord = record;
  activeReplayPlayer = createReplayPlayer(record);

  elMenuOverlay.classList.add("hidden");
  elUsernameOverlay.classList.add("hidden");
  elReplayLoadingOverlay.classList.add("hidden");
  closeVolumePopovers();
  clearAllInputs();

  resetRun({ showHud: false, keepMenuState: false, showIntroQuote: false });
  gameState = "replay";
  audio.setMenuMusicActive(false);
  thunderstorm.enabled = false;
  thunderstorm.active = false;
  thunderstorm.caught = false;
  thunderstorm.arrivedBannerTimer = 0;
  if (elStormCountdownBanner) elStormCountdownBanner.classList.add("hidden");
  if (elStormEdgeWarning) elStormEdgeWarning.classList.add("hidden");
  elHudTop.classList.remove("hidden");
  elHudControls.classList.add("hidden");
  elComboWrap.classList.add("hidden");
  if (elMobileControls) elMobileControls.classList.add("hidden");

  elHudTrailName.textContent = level.name.toUpperCase();
  elHudRiderName.textContent = activeCharacter.name;

  if (elReplayHudMeta) {
    const outcomeTag = record.outcome === "crashed" ? "Yard Sale" : `${(Number(record.score) || 0).toLocaleString()} pts`;
    elReplayHudMeta.textContent = `${record.player_name} · ${activeCharacter.name} · ${level.name} (${outcomeTag})`;
  }
  if (elReplayHudStatus) {
    elReplayHudStatus.textContent = "";
    elReplayHudStatus.classList.add("hidden");
  }
  if (elReplayHud) elReplayHud.classList.remove("hidden");

  // Snap initial replay frame immediately so camera & bike start cleanly
  activeReplayPlayer.step(0, bike, {});
  cam.x = bike.state.frame.position.x + 165;
  cam.y = bike.state.frame.position.y - 10;
  cam.zoom = 0.96;
  updateReplayHud();
}

async function loadAndStartReplayById(id) {
  if (!id) return;
  audio.setMenuMusicActive(false);
  elMenuOverlay.classList.add("hidden");
  elUsernameOverlay.classList.add("hidden");
  elReplayLoadingTitle.textContent = "Loading Replay…";
  elReplayLoadingMsg.textContent = "Fetching trail telemetry…";
  btnReplayLoadingMenu.classList.add("hidden");
  elReplayLoadingOverlay.classList.remove("hidden");

  const res = await fetchReplayById(id);
  if (res.replay && res.replay.payload && Array.isArray(res.replay.payload.frames)) {
    startReplayPlayback(res.replay);
    return;
  }

  elReplayLoadingTitle.textContent = "Replay Not Found";
  elReplayLoadingMsg.textContent =
    "This replay link may have expired or does not exist yet.";
  btnReplayLoadingMenu.classList.remove("hidden");
}

let gameMenuStep = "rider"; // "rider" (Step 1) | "trail" (Step 2)

const TURNTABLE_STEP = (Math.PI * 2) / CHARACTERS.length;
const TURNTABLE_ANIM_MS = 400;
let turntableTargetStep = 0;
let turntableCurrentAngle = 0;
let turntableAnimStartAngle = 0;
let turntableAnimTargetAngle = 0;
let turntableAnimStartTime = 0;
let turntableAnimating = false;
let turntableLayoutDirty = true;
let turntablePreviewSyncPending = false;
let turntableSlotEls = [];
let turntableDotEls = [];

function getActiveCharacterIndex() {
  const idx = CHARACTERS.findIndex((c) => c.id === activeCharacter.id);
  return idx >= 0 ? idx : 0;
}

function buildTurntableSlots() {
  if (!elTurntableRiders || turntableSlotEls.length > 0) return;
  elTurntableRiders.innerHTML = "";
  if (elTurntableDots) elTurntableDots.innerHTML = "";
  turntableSlotEls = [];
  turntableDotEls = [];

  for (let i = 0; i < CHARACTERS.length; i++) {
    const char = CHARACTERS[i];
    const slot = document.createElement("div");
    slot.className = "turntable-slot";
    slot.dataset.charId = char.id;
    slot.setAttribute("aria-hidden", "true");
    const scaleY = (char.visuals && char.visuals.riderScale) || 1.0;
    const headTopY = 102 - 84 * scaleY;
    const lockTopPct = Math.max(4, ((headTopY - 10) / 114) * 100);
    slot.innerHTML = `
      <div class="slot-ground-shadow"></div>
      <div class="slot-lock-badge" style="top: ${lockTopPct.toFixed(1)}%;" aria-hidden="true">${PADLOCK_SVG}</div>
      ${getCharacterPreviewSvg(char, {
        showGroundLine: false,
        displayWidth: 392,
        displayHeight: 242,
      })}
    `;
    elTurntableRiders.appendChild(slot);
    turntableSlotEls.push(slot);

    if (elTurntableDots) {
      const dot = document.createElement("span");
      dot.className = "turntable-dot";
      elTurntableDots.appendChild(dot);
      turntableDotEls.push(dot);
    }
  }
  syncTurntableLockStates();
  turntableLayoutDirty = true;
}

function syncTurntableLockStates() {
  for (let i = 0; i < turntableSlotEls.length; i++) {
    const slot = turntableSlotEls[i];
    const unlocked = isCharacterUnlocked(progress, slot.dataset.charId);
    slot.classList.toggle("is-locked", !unlocked);
    if (turntableDotEls[i]) {
      turntableDotEls[i].classList.toggle("is-locked", !unlocked);
    }
  }
}

function updateTurntableIndicators() {
  const activeIdx = getActiveCharacterIndex();
  if (elTurntableCounter) {
    elTurntableCounter.textContent = `${activeIdx + 1} / ${CHARACTERS.length}`;
  }
  for (let i = 0; i < turntableDotEls.length; i++) {
    turntableDotEls[i].classList.toggle("active", i === activeIdx);
  }
}

function layoutTurntable(now = performance.now()) {
  if (!elTurntableStage || turntableSlotEls.length === 0) return;

  if (turntableAnimating) {
    const elapsed = Math.max(0, now - turntableAnimStartTime);
    const t = Math.min(1, elapsed / TURNTABLE_ANIM_MS);
    const eased = 1 - Math.pow(1 - t, 3);
    turntableCurrentAngle =
      turntableAnimStartAngle + (turntableAnimTargetAngle - turntableAnimStartAngle) * eased;
    if (t >= 1) {
      turntableAnimating = false;
      turntableCurrentAngle = turntableAnimTargetAngle;
      if (turntablePreviewSyncPending) {
        turntablePreviewSyncPending = false;
        resetRun({ showHud: false, keepMenuState: true });
      }
    }
  } else if (!turntableLayoutDirty) {
    return;
  }

  const stageW = elTurntableStage.clientWidth;
  const stageH = elTurntableStage.clientHeight;
  if (stageW <= 0 || stageH <= 0) return;

  turntableLayoutDirty = false;
  elTurntableStage.classList.toggle("is-spinning", turntableAnimating);
  const activeIdx = getActiveCharacterIndex();
  const cx = stageW * 0.5;
  const cy = stageH * 0.56;
  const rx = stageW * 0.415;
  const ry = stageH * 0.255;

  for (let i = 0; i < turntableSlotEls.length; i++) {
    const slot = turntableSlotEls[i];
    const theta = wrapAngle(i * TURNTABLE_STEP - turntableCurrentAngle);
    const depth = (Math.cos(theta) + 1) * 0.5; // 1 = front featured, 0 = back
    const x = cx + Math.sin(theta) * rx;
    const y = cy + Math.cos(theta) * ry;
    // Normalized to native 392x242 slot size so front rider stays strictly <= 1.0x (never upscaled)
    const scale = Math.min(1, (0.32 + 0.15 * depth + 0.85 * Math.pow(depth, 7.5)) / 1.32);
    const opacity = 0.20 + 0.80 * Math.pow(depth, 0.85);
    const zIndex = Math.round(10 + depth * 110);

    if (!turntableAnimating && scale >= 0.999) {
      slot.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-58%, -89.5%)`;
    } else {
      slot.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(4)}) translate(-58%, -89.5%)`;
    }
    slot.style.opacity = opacity.toFixed(3);
    slot.style.zIndex = String(zIndex);
    slot.style.filter =
      depth < 0.65
        ? `contrast(${(0.62 + depth * 0.48).toFixed(2)}) saturate(${(0.38 + depth * 0.72).toFixed(2)})`
        : "none";
    slot.classList.toggle("is-featured", i === activeIdx);
  }
}

function syncTurntableToActiveCharacter(instant = true) {
  buildTurntableSlots();
  const idx = getActiveCharacterIndex();
  turntableTargetStep = idx;
  if (instant) {
    turntableAnimating = false;
    turntablePreviewSyncPending = false;
    turntableCurrentAngle = idx * TURNTABLE_STEP;
    turntableAnimStartAngle = turntableCurrentAngle;
    turntableAnimTargetAngle = turntableCurrentAngle;
  } else {
    turntableAnimStartAngle = turntableCurrentAngle;
    turntableAnimTargetAngle = idx * TURNTABLE_STEP;
    turntableAnimStartTime = performance.now();
    turntableAnimating = true;
  }
  turntableLayoutDirty = true;
  updateTurntableIndicators();
  layoutTurntable(performance.now());
}

function stepTurntable(delta) {
  if (!delta) return;
  buildTurntableSlots();
  const count = CHARACTERS.length;
  turntableTargetStep += delta;
  const nextIdx = ((turntableTargetStep % count) + count) % count;
  activeCharacter = CHARACTERS[nextIdx];
  if (isCharacterUnlocked(progress, activeCharacter.id)) {
    progress.selectedCharacterId = activeCharacter.id;
    saveProgress(progress);
  }

  turntableAnimStartAngle = turntableCurrentAngle;
  turntableAnimTargetAngle = turntableTargetStep * TURNTABLE_STEP;
  turntableAnimStartTime = performance.now();
  turntableAnimating = true;
  turntableLayoutDirty = true;
  turntablePreviewSyncPending = true;

  syncTurntableLockStates();
  updateTurntableIndicators();
  renderRiderSpecPanel();
  renderSelectedRiderBar();
  layoutTurntable(performance.now());
}

function updateActionButtonLocks() {
  const charUnlocked = isCharacterUnlocked(progress, activeCharacter.id);
  const trackUnlocked = isTrackUnlocked(progress, activeTrack.id);
  if (btnToTrails) {
    btnToTrails.disabled = !charUnlocked;
    if (charUnlocked) {
      btnToTrails.innerHTML = "Select Trail &rarr;";
    } else {
      const rem = getRunsNeeded(progress, activeCharacter.unlockRuns);
      btnToTrails.textContent = `Locked · ${rem} More ${rem === 1 ? "Run" : "Runs"}`;
    }
  }
  if (btnDropIn) {
    btnDropIn.disabled = !(charUnlocked && trackUnlocked);
  }
}

function renderRiderSpecPanel() {
  if (!elRiderSpecContent || !activeCharacter) return;
  const char = activeCharacter;
  const idx = getActiveCharacterIndex();
  const unlocked = isCharacterUnlocked(progress, char.id);
  const runsRemaining = getRunsNeeded(progress, char.unlockRuns);
  const runsCompleted = progress.runs[char.id] || 0;
  const best = progress.best[char.id] || { bestTime: null, bestScore: 0, highestSteeze: 0 };
  const bestTimeText = best.bestTime !== null ? formatTime(best.bestTime) : "--:--.--";
  const highestSteezeText = `${(best.highestSteeze || 0).toLocaleString()} pts`;

  const lockBannerHtml = !unlocked
    ? `<div class="dossier-lock-banner" role="status">${PADLOCK_SVG}<span>${escapeHtml(
        formatRunsRemaining(runsRemaining)
      )}</span></div>`
    : "";

  elRiderSpecContent.innerHTML = `
    <div class="dossier-head">
      <div class="dossier-kicker">TRAILHEAD DOSSIER · RIDER ${idx + 1} OF ${CHARACTERS.length}</div>
      <h3 class="dossier-name">${escapeHtml(char.name)}</h3>
      <div class="dossier-tagline">${escapeHtml(char.tagline)}</div>
    </div>
    ${lockBannerHtml}
    <blockquote class="dossier-quote">“${escapeHtml(char.quote)}”</blockquote>
    <div class="dossier-bike-box">
      <span class="dossier-bike-label">Bike</span>
      <span class="dossier-bike-name">${escapeHtml(char.bikeName)}</span>
    </div>
    <div class="dossier-stats">
      <div class="dossier-stat-row">
        <span>Speed</span>
        <div class="stat-pips">${renderStatPips(char.speedLevel, false)}<span class="stat-text-tag">${char.speedLevel}/5</span></div>
      </div>
      <div class="dossier-stat-row">
        <span>Steeze</span>
        <div class="stat-pips">${renderStatPips(char.steezeLevel, true)}<span class="stat-text-tag">${char.steezeLevel}/5</span></div>
      </div>
    </div>
    <div class="dossier-records" aria-label="Rider Personal Records">
      <div class="dossier-record-cell">
        <span class="dossier-record-label">Runs</span>
        <strong class="dossier-record-val">${runsCompleted}</strong>
      </div>
      <div class="dossier-record-cell">
        <span class="dossier-record-label">Best Time</span>
        <strong class="dossier-record-val">${bestTimeText}</strong>
      </div>
      <div class="dossier-record-cell">
        <span class="dossier-record-label">High Steeze</span>
        <strong class="dossier-record-val is-steeze">${highestSteezeText}</strong>
      </div>
    </div>
  `;
  updateActionButtonLocks();
}

function renderSelectedRiderBar() {
  if (!elSelectedRiderPreview || !elSelectedRiderInfo || !activeCharacter) return;
  const char = activeCharacter;
  const runsCompleted = progress.runs[char.id] || 0;
  elSelectedRiderPreview.innerHTML = getCharacterPreviewSvg(char);
  elSelectedRiderInfo.innerHTML = `
    <div class="selected-rider-head">
      <span class="selected-rider-name">${escapeHtml(char.name)}</span>
      <span class="selected-rider-sub">${escapeHtml(char.bikeName)}</span>
    </div>
    <div class="selected-rider-stats">
      <span class="selected-rider-stat-chip">Speed ${renderStatPips(char.speedLevel, false)} <span>${char.speedLevel}/5</span></span>
      <span class="selected-rider-stat-chip">Steeze ${renderStatPips(char.steezeLevel, true)} <span>${char.steezeLevel}/5</span></span>
      <span class="selected-rider-stat-chip">Runs: <strong>${runsCompleted}</strong></span>
    </div>
  `;
}

function setGameMenuStep(step) {
  if (step === "trail" && !isCharacterUnlocked(progress, activeCharacter.id)) {
    updateActionButtonLocks();
    return;
  }
  gameMenuStep = step === "trail" ? "trail" : "rider";
  if (elGameStepRider) elGameStepRider.classList.toggle("hidden", gameMenuStep !== "rider");
  if (elGameStepTrail) elGameStepTrail.classList.toggle("hidden", gameMenuStep !== "trail");
  if (gameMenuStep === "trail") {
    if (turntablePreviewSyncPending) {
      turntablePreviewSyncPending = false;
      resetRun({ showHud: false, keepMenuState: true });
    }
    renderSelectedRiderBar();
  } else {
    turntableLayoutDirty = true;
    layoutTurntable(performance.now());
  }
  updateActionButtonLocks();
  updateViewportUiScale();
}

function getTrailDifficultyBadgeHtml(track) {
  const diff = track?.difficulty || "blue";
  if (diff === "double-black") {
    const label = escapeHtml(track?.difficultyLabel || "Double Black Diamond (Expert)");
    return `<span class="trail-diff-badge is-double-black" title="${label}" aria-label="${label}"><svg viewBox="0 0 32 18" width="25" height="14" aria-hidden="true"><polygon points="8.5,2 15,9 8.5,16 2,9" fill="#1E1E1E" stroke="#1E1E1E" stroke-width="1.0" stroke-linejoin="round"/><polygon points="23.5,2 30,9 23.5,16 17,9" fill="#1E1E1E" stroke="#1E1E1E" stroke-width="1.0" stroke-linejoin="round"/></svg></span>`;
  }
  if (diff === "black") {
    const label = escapeHtml(track?.difficultyLabel || "Black Diamond (Advanced)");
    return `<span class="trail-diff-badge is-black" title="${label}" aria-label="${label}"><svg viewBox="0 0 18 18" width="14" height="14" aria-hidden="true"><polygon points="9,1.8 16.2,9 9,16.2 1.8,9" fill="#1E1E1E" stroke="#1E1E1E" stroke-width="1.1" stroke-linejoin="round"/></svg></span>`;
  }
  const label = escapeHtml(track?.difficultyLabel || "Blue Trail (Intermediate)");
  return `<span class="trail-diff-badge is-blue" title="${label}" aria-label="${label}"><svg viewBox="0 0 18 18" width="14" height="14" aria-hidden="true"><rect x="2.5" y="2.5" width="13" height="13" rx="2" fill="#2364AA" stroke="#1E1E1E" stroke-width="1.6"/></svg></span>`;
}

function renderMainMenu() {
  if (!isCharacterUnlocked(progress, progress.selectedCharacterId)) {
    progress.selectedCharacterId = CHARACTERS[0].id;
  }
  if (!isTrackUnlocked(progress, progress.selectedTrackId)) {
    progress.selectedTrackId = TRACKS[0].id;
  }
  activeCharacter = getCharacterById(activeCharacter.id);

  elMenuPlayerName.textContent = progress.username || "Guest Rider";
  buildTurntableSlots();
  syncTurntableLockStates();
  updateTurntableIndicators();
  renderRiderSpecPanel();
  renderSelectedRiderBar();
  renderLeaderboard();
  turntableLayoutDirty = true;

  // Render 3 Trail Cards with total-run unlock progression
  if (!activeTrack || !isTrackUnlocked(progress, activeTrack.id)) {
    activeTrack = TRACKS[0];
    progress.selectedTrackId = activeTrack.id;
  }

  elTrackCards.innerHTML = "";
  for (const track of TRACKS) {
    const unlocked = isTrackUnlocked(progress, track.id);
    const remaining = getRunsNeeded(progress, track.unlockRuns);
    const selected = unlocked && activeTrack.id === track.id;
    const card = document.createElement("button");
    card.type = "button";
    card.className = `sketch-option-card track-card${selected ? " selected" : ""}${unlocked ? "" : " locked"}`;
    card.disabled = !unlocked;
    card.dataset.trackId = track.id;

    const badge = !unlocked
      ? `<span class="card-badge badge-soon">${PADLOCK_SVG} Locked</span>`
      : selected
      ? `<span class="card-badge badge-active">Selected</span>`
      : `<span class="card-badge badge-mult">Playable</span>`;

    const tBest = (progress.trackBest && progress.trackBest[track.id]) || {
      topSpeedMph: 0,
      highestSteeze: 0,
      fastestTime: null,
    };
    const timeText = tBest.fastestTime !== null ? formatTime(tBest.fastestTime) : "--:--.--";
    const steezeText = tBest.highestSteeze > 0 ? `${tBest.highestSteeze.toLocaleString()} pts` : "0 pts";
    const lockNoteHtml = !unlocked
      ? `<div class="track-lock-note">${PADLOCK_SVG}<span>${escapeHtml(formatRunsRemaining(remaining))}</span></div>`
      : "";

    card.innerHTML = `
      <div class="card-top-row">
        <div class="track-title-group">
          ${getTrailDifficultyBadgeHtml(track)}
          <span class="card-title">${track.name}</span>
        </div>
        ${badge}
      </div>
      <div class="card-tagline">${track.subtitle}</div>
      ${lockNoteHtml}
      <div class="track-highscores" aria-label="Trail High Scores">
        <div class="track-hs-item">
          <span class="track-hs-label">Fastest Time</span>
          <strong class="track-hs-value">${timeText}</strong>
        </div>
        <div class="track-hs-item">
          <span class="track-hs-label">Highest Steeze</span>
          <strong class="track-hs-value steeze-val">${steezeText}</strong>
        </div>
      </div>
    `;

    if (unlocked) {
      card.addEventListener("click", () => {
        activeTrack = track;
        progress.selectedTrackId = track.id;
        saveProgress(progress);
        renderMainMenu();
        // Preview selected trail live behind the menu
        resetRun({ showHud: false, keepMenuState: true });
      });
    }

    elTrackCards.appendChild(card);
  }
  updateActionButtonLocks();
}

function updateMobileControlsVisibility() {
  if (!elMobileControls) return;
  const activeRun = gameState === "ready" || gameState === "riding";
  elMobileControls.classList.toggle("hidden", !(isTouchDevice && activeRun));
}

function setHudVisible(visible) {
  elHudTop.classList.toggle("hidden", !visible);
  elHudControls.classList.toggle("hidden", !visible);
  updateMobileControlsVisibility();
}

function isUsernameModalOpen() {
  return !elUsernameOverlay.classList.contains("hidden");
}

function openUsernamePrompt() {
  elUsernameInput.value = progress.username || "";
  elUsernameError.classList.add("hidden");
  elUsernameOverlay.classList.remove("hidden");
  setTimeout(() => {
    elUsernameInput.focus();
    elUsernameInput.select();
  }, 20);
}

let pendingCelebrationKeys = [];

function isUnlockModalOpen() {
  return Boolean(elUnlockCelebrationOverlay && !elUnlockCelebrationOverlay.classList.contains("hidden"));
}

function formatUnlockSummarySentence(characters, trails) {
  const parts = [
    ...characters.map((c) => c.name),
    ...trails.map((t) => `the ${t.name} trail`),
  ];
  if (parts.length === 0) return "";
  if (parts.length === 1) return `You unlocked ${parts[0]}!`;
  if (parts.length === 2) return `You unlocked ${parts[0]} and ${parts[1]}!`;
  return `You unlocked ${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}!`;
}

function maybeShowUnlockCelebration() {
  if (!elUnlockCelebrationOverlay || isUsernameModalOpen() || gameState !== "menu") return;
  const pending = getPendingUnlocks(progress);
  if (!pending.keys || pending.keys.length === 0) {
    elUnlockCelebrationOverlay.classList.add("hidden");
    return;
  }

  pendingCelebrationKeys = pending.keys;
  const completed = getCompletedRuns(progress);
  if (elUnlockModalKicker) {
    elUnlockModalKicker.textContent = `MILESTONE REACHED · ${completed} COMPLETED ${completed === 1 ? "RUN" : "RUNS"}`;
  }
  if (elUnlockModalSummary) {
    elUnlockModalSummary.textContent = formatUnlockSummarySentence(pending.characters, pending.trails);
  }
  if (elUnlockModalList) {
    const itemsHtml = [
      ...pending.characters.map(
        (c) => `
          <div class="unlock-item-chip">
            <span class="unlock-item-name">${escapeHtml(c.name)}</span>
            <span class="unlock-item-type is-rider">Rider Unlocked</span>
          </div>
        `
      ),
      ...pending.trails.map(
        (t) => `
          <div class="unlock-item-chip">
            <span class="unlock-item-name">${escapeHtml(t.name)}</span>
            <span class="unlock-item-type is-trail">Trail Unlocked</span>
          </div>
        `
      ),
    ];
    elUnlockModalList.innerHTML = itemsHtml.join("");
  }

  elUnlockCelebrationOverlay.classList.remove("hidden");
}

function dismissUnlockCelebration() {
  if (pendingCelebrationKeys.length > 0) {
    progress = markUnlocksAnnounced(progress, pendingCelebrationKeys);
    pendingCelebrationKeys = [];
  }
  if (elUnlockCelebrationOverlay) {
    elUnlockCelebrationOverlay.classList.add("hidden");
  }
  renderMainMenu();
}

function submitUsername(e) {
  e.preventDefault();
  const clean = elUsernameInput.value.trim().replace(/\s+/g, " ");
  if (!clean) {
    elUsernameError.classList.remove("hidden");
    elUsernameInput.focus();
    return;
  }
  elUsernameError.classList.add("hidden");
  progress = setUsername(progress, clean);
  elUsernameOverlay.classList.add("hidden");
  renderMainMenu();
  maybeShowUnlockCelebration();
}

function setActiveMenuTab(tabId) {
  const tabs = [
    { id: "game", btn: tabBtnGame, panel: tabPanelGame },
    { id: "controls", btn: tabBtnControls, panel: tabPanelControls },
    { id: "leaderboard", btn: tabBtnLeaderboard, panel: tabPanelLeaderboard },
    { id: "replays", btn: tabBtnReplays, panel: tabPanelReplays },
  ];
  for (const t of tabs) {
    const active = t.id === tabId;
    t.btn.classList.toggle("active", active);
    t.btn.setAttribute("aria-selected", active ? "true" : "false");
    t.panel.classList.toggle("hidden", !active);
  }
  if (tabId === "leaderboard") {
    renderLeaderboard();
    refreshGlobalLeaderboards();
  } else if (tabId === "replays") {
    renderReplaysTab();
    refreshReplaysList();
  } else if (tabId === "game") {
    turntableLayoutDirty = true;
    layoutTurntable(performance.now());
  }
  updateViewportUiScale();
}

function openMainMenu() {
  closeVolumePopovers();
  clearAllInputs();
  clearReplayQueryParam();
  activeReplayPlayer = null;
  activeReplayRecord = null;
  if (!isCharacterUnlocked(progress, activeCharacter.id)) {
    activeCharacter = getCharacterById(progress.selectedCharacterId);
  }
  if (!isTrackUnlocked(progress, activeTrack.id)) {
    activeTrack = getTrackById(progress.selectedTrackId);
  }
  resetRun({ showHud: false, keepMenuState: true });
  introQuote = null;
  gameState = "menu";
  audio.setMenuMusicActive(true);
  thunderstorm.enabled = false;
  thunderstorm.active = false;
  thunderstorm.caught = false;
  thunderstorm.arrivedBannerTimer = 0;
  elCrashOverlay.classList.add("hidden");
  elFinishOverlay.classList.add("hidden");
  elLiveBanner.classList.add("hidden");
  if (elStormCountdownBanner) elStormCountdownBanner.classList.add("hidden");
  if (elStormEdgeWarning) elStormEdgeWarning.classList.add("hidden");
  if (elReplayHud) elReplayHud.classList.add("hidden");
  if (elReplayLoadingOverlay) elReplayLoadingOverlay.classList.add("hidden");
  hideTrickConfirm();
  setHudVisible(false);
  setActiveMenuTab("game");
  renderMainMenu();
  setGameMenuStep("rider");
  elMenuOverlay.classList.remove("hidden");
  updateViewportUiScale();
  syncTurntableToActiveCharacter(true);
  maybeShowUnlockCelebration();
}

function startRun() {
  if (!isCharacterUnlocked(progress, activeCharacter.id) || !isTrackUnlocked(progress, activeTrack.id)) {
    updateActionButtonLocks();
    return;
  }
  audio.init();
  audio.setMenuMusicActive(false);
  closeVolumePopovers();
  clearAllInputs();
  progress.selectedCharacterId = activeCharacter.id;
  progress.selectedTrackId = activeTrack.id;
  saveProgress(progress);
  elMenuOverlay.classList.add("hidden");
  resetRun({ showHud: true, keepMenuState: false, showIntroQuote: true });
}

function resetRun({ showHud = true, keepMenuState = false, showIntroQuote = false } = {}) {
  // Rebuild clean Matter.js physics engine & world
  engine = Engine.create({
    gravity: { x: 0, y: 1.05, scale: 0.001 },
    positionIterations: 10,
    velocityIterations: 8,
    constraintIterations: 6,
  });

  level = createLevel(engine.world, activeTrack.id);
  bike = createBike(engine.world, level.spawn.x, level.spawn.y, activeCharacter, {
    hardImpactCrashSpeed: level.hardImpactCrashSpeed || 0,
    hardImpactCrashReason: level.hardImpactCrashReason || "",
  });

  // Wire per-substep collision events for wheel ground contact, surface detection, and rider crashes
  Events.on(engine, "collisionStart", (evt) => {
    for (let i = 0; i < evt.pairs.length; i++) {
      const pair = evt.pairs[i];
      bike.handleCollision(pair.bodyA, pair.bodyB, pair.collision, true);
    }
  });

  Events.on(engine, "collisionActive", (evt) => {
    for (let i = 0; i < evt.pairs.length; i++) {
      const pair = evt.pairs[i];
      bike.handleCollision(pair.bodyA, pair.bodyB, pair.collision, false);
    }
  });

  gameState = keepMenuState ? "menu" : "ready";
  runTimer = 0;
  styleScore = 0;
  runPeakSpeedMph = 0;
  crashDelayTimer = 0;
  stageTrickStats = {};
  stageFlipStats = { backflip: {}, frontflip: {} };
  clearedBerms = new Set();
  firedBooters = new Set();
  particles = [];
  popups = [];
  introQuote =
    showIntroQuote && !keepMenuState && activeCharacter && activeCharacter.quote
      ? { text: activeCharacter.quote, life: 3.2, maxLife: 3.2 }
      : null;
  trickState = createFreshTrickState();
  thunderstorm = createFreshThunderstormState(level.spawn.x, level.stormCountdownSec);
  thunderstorm.enabled = !keepMenuState;
  replayRecorder.reset();
  lastRunMeta = null;
  lastRunReplayId = null;
  lastRunUploadPromise = null;

  // Snap camera smoothly to Start Gate
  cam.x = level.spawn.x + 165;
  cam.y = level.spawn.y - 10;
  cam.zoom = 0.96;
  cam.smoothVx = 0;
  cam.smoothVy = 0;

  // Hide gameplay overlays
  elCrashOverlay.classList.add("hidden");
  elFinishOverlay.classList.add("hidden");
  elLiveBanner.classList.add("hidden");
  if (elStormCountdownBanner) {
    elStormCountdownBanner.classList.add("hidden");
    elStormCountdownBanner.classList.remove("is-arrived");
  }
  if (elStormEdgeWarning) {
    elStormEdgeWarning.classList.add("hidden");
    elStormEdgeWarning.classList.remove("is-urgent");
  }
  if (elReplayHud) elReplayHud.classList.add("hidden");
  if (elCrashShareStatus) {
    elCrashShareStatus.innerHTML = "";
    elCrashShareStatus.classList.remove("is-error");
    elCrashShareStatus.classList.add("hidden");
  }
  if (elFinishShareStatus) {
    elFinishShareStatus.innerHTML = "";
    elFinishShareStatus.classList.remove("is-error");
    elFinishShareStatus.classList.add("hidden");
  }
  if (btnCrashShare) {
    btnCrashShare.disabled = false;
    btnCrashShare.textContent = "Save Replay";
    btnCrashShare.classList.remove("is-saved");
  }
  if (btnFinishShare) {
    btnFinishShare.disabled = false;
    btnFinishShare.textContent = "Save Replay";
    btnFinishShare.classList.remove("is-saved");
  }
  hideTrickConfirm();
  setHudVisible(showHud);
  updateHUD();
}

function triggerFinish() {
  if (gameState === "finished" || gameState === "crashed" || gameState === "menu") return;
  gameState = "finished";
  trackStatEvent("complete");
  updateMobileControlsVisibility();

  const fx = bike.state.frame.position.x;
  const fy = bike.state.frame.position.y;
  bankActiveManualIfQualified(fx, fy, false);
  bankPendingTricks(fx, fy);
  hideTrickConfirm();

  spawnFinishBurst(level.finishX, level.finishY);
  audio.playTrickChime(true);

  // Speed bonus: faster runs earn up to 2500 bonus points
  const targetParSec = level.parTime || 32;
  const speedBonus = Math.max(
    200,
    Math.round(Math.max(0, targetParSec + 30 - runTimer) * 55 + (runTimer < targetParSec ? 500 : 0))
  );
  const totalScore = styleScore + speedBonus;

  // Persist completed run & check rider unlock milestones (only on crossing Finish Banner!)
  const existingTrackEntries = progress.leaderboards?.[activeTrack.id] || [];
  const qualifiesForLeaderboard = wouldQualifyForLeaderboard(existingTrackEntries, {
    time: runTimer,
    score: totalScore,
    styleScore,
  });

  replayRecorder.recordScore(styleScore);
  replayRecorder.recordFinish();
  replayRecorder.markEnded("finished");
  replayRecorder.forceSample(bike);

  lastRunMeta = {
    playerName: progress.username || "Guest Rider",
    characterId: activeCharacter.id,
    characterName: activeCharacter.name,
    trackId: activeTrack.id,
    trackName: level.name,
    outcome: "finished",
    score: totalScore,
    styleScore,
    durationMs: Math.round(runTimer * 1000),
  };

  const res = recordCompletedRun(progress, activeCharacter.id, {
    time: runTimer,
    score: totalScore,
    styleScore,
    topSpeedMph: runPeakSpeedMph,
    trackId: activeTrack.id,
  });
  progress = res.progress;

  // Auto-record replay if run qualifies for the leaderboard, then attach replayId to global leaderboard
  const runSubmissionPayload = {
    trackId: activeTrack.id,
    username: progress.username || "Guest Rider",
    characterId: activeCharacter.id,
    characterName: activeCharacter.name,
    time: runTimer,
    styleScore,
    score: totalScore,
  };

  (async () => {
    let replayId = "";
    if (qualifiesForLeaderboard && replayRecorder.hasFrames()) {
      const up = await ensureCurrentRunUploaded("leaderboard");
      if (up.ok && up.id) {
        replayId = up.id;
        // Also attach replayId to the just-saved local leaderboard entry
        const localBoard = progress.leaderboards?.[runSubmissionPayload.trackId];
        if (Array.isArray(localBoard)) {
          const match = localBoard.find(
            (e) =>
              e.username === runSubmissionPayload.username &&
              e.score === runSubmissionPayload.score &&
              Math.abs(e.time - runSubmissionPayload.time) < 0.01 &&
              !e.replayId
          );
          if (match) {
            match.replayId = replayId;
            saveProgress(progress);
          }
        }
        if (gameState === "finished") {
          markReplaySavedUI(
            btnFinishShare,
            elFinishShareStatus,
            replayId,
            !replayId.startsWith("loc_"),
            "Auto-saved for Leaderboard!"
          );
        }
      }
    }

    const remote = await submitGlobalRun(
      replayId && !replayId.startsWith("loc_")
        ? { ...runSubmissionPayload, replayId }
        : runSubmissionPayload
    );
    if (remote.online && Array.isArray(remote.entries)) {
      progress.leaderboards[runSubmissionPayload.trackId] = sanitizeLeaderboardList(remote.entries);
      saveProgress(progress);
      leaderboardMode = "global";
      updateLeaderboardStatusPill();
      renderLeaderboard();
    }
  })();

  elFinalStageKicker.textContent = level.kicker || "STAGE COMPLETE · PISGAH NATIONAL FOREST";
  elFinalTrackName.textContent = level.name.toUpperCase();
  const playerTag = progress.username ? `${progress.username} · ` : "";
  elFinalRiderLabel.textContent = `${playerTag}${activeCharacter.name} · ${activeCharacter.steezeMult}× Steeze`;
  elFinalStyleLabel.textContent = `Style Points (${activeCharacter.steezeMult}× Steeze)`;
  elFinalTime.textContent = formatTime(runTimer);
  elFinalStyle.textContent = styleScore.toLocaleString();
  elFinalSpeedBonus.textContent = `+${speedBonus.toLocaleString()}`;
  elFinalTotal.textContent = totalScore.toLocaleString();

  if (res.newlyUnlocked && res.newlyUnlocked.keys && res.newlyUnlocked.keys.length > 0) {
    elUnlockBanner.textContent = "NEW UNLOCKS! RETURN TO MAIN MENU!";
    elUnlockBanner.classList.remove("hidden");
  } else {
    elUnlockBanner.classList.add("hidden");
  }

  elFinalUnlockProgress.textContent = getScorecardUnlockNote(progress, activeCharacter.id);

  // End-of-stage trick breakdown (Weak Sauce / Solid / Huge + Backflip / Frontflip counts)
  const stageTrickCatalog = [
    ...AIR_TRICKS,
    { id: "manual", name: "Manual" },
    { id: "nose-manual", name: "Nose Manual" },
  ];
  const performedTricks = stageTrickCatalog.filter((t) => stageTrickStats[t.id]);
  const rows = performedTricks.map((t) => {
    const s = stageTrickStats[t.id];
    return `
      <div class="trick-breakdown-row">
        <span class="tb-name">${t.name}</span>
        <span class="tb-tiers">
          <span class="tb-pill tb-weak">Weak Sauce: <strong>${s.weak}</strong></span>
          <span class="tb-pill tb-solid">Solid: <strong>${s.solid}</strong></span>
          <span class="tb-pill tb-huge">Huge: <strong>${s.huge}</strong></span>
        </span>
      </div>
    `;
  });

  for (const dir of ["backflip", "frontflip"]) {
    const countMap = stageFlipStats[dir] || {};
    const flipCounts = Object.keys(countMap)
      .map(Number)
      .filter((n) => countMap[n] > 0)
      .sort((a, b) => a - b);
    for (const flipCount of flipCounts) {
      const landedCount = countMap[flipCount];
      const { displayName } = getFlipLabelAndPoints(dir, flipCount);
      const pillCls = flipCount >= 3 ? "tb-huge" : flipCount === 2 ? "tb-solid" : "tb-flip";
      rows.push(`
        <div class="trick-breakdown-row">
          <span class="tb-name">${displayName}</span>
          <span class="tb-tiers">
            <span class="tb-pill ${pillCls}">Landed: <strong>${landedCount}</strong></span>
          </span>
        </div>
      `);
    }
  }

  if (rows.length > 0) {
    elFinalTrickBreakdown.innerHTML = `
      <div class="trick-breakdown-header">Stage Trick Breakdown</div>
      ${rows.join("")}
    `;
  } else {
    elFinalTrickBreakdown.innerHTML = `
      <div class="trick-breakdown-empty">No tricks landed — hold [Q/E] mid-air, flip, or hold a Manual!</div>
    `;
  }

  elFinishOverlay.classList.remove("hidden");
}

function updateHUD() {
  elTimer.textContent = formatTime(runTimer);
  elStyle.textContent = styleScore.toLocaleString();
  elHudTrailName.textContent = level.name.toUpperCase();
  elHudRiderName.textContent = activeCharacter.name;

  // Pending Combo pill (includes live accumulating Manual / Nose Manual points)
  const activeManual =
    gameState === "riding" && trickState.manualActive && trickState.manualMode !== "none"
      ? getManualLabelAndPoints()
      : null;
  const pendingItems = activeManual
    ? [...trickState.pendingTricks, activeManual]
    : trickState.pendingTricks;
  const { mult, multLabel, total } = computeComboScore(pendingItems);

  if (total > 0 && !bike.state.crashed) {
    elCombo.textContent = mult > 1 ? `+${total} (${multLabel})` : `+${total}`;
    elComboWrap.classList.remove("hidden");
  } else {
    elComboWrap.classList.add("hidden");
  }

  updateThunderstormHud();
}

function updateThunderstormHud() {
  const canShowHud =
    thunderstorm.enabled &&
    (gameState === "ready" || gameState === "riding") &&
    !bike.state.crashed;

  if (elStormCountdownBanner && elStormCountdownText) {
    if (canShowHud && !thunderstorm.active && thunderstorm.countdown > 0) {
      const sec = Math.ceil(thunderstorm.countdown);
      elStormCountdownText.textContent = `THUNDERSTORM INCOMING: ${sec}...`;
      elStormCountdownBanner.classList.remove("is-arrived");
      elStormCountdownBanner.classList.remove("hidden");
    } else if (canShowHud && thunderstorm.arrivedBannerTimer > 0) {
      elStormCountdownText.textContent = "THUNDERSTORM ON TRAIL — KEEP MOVING!";
      elStormCountdownBanner.classList.add("is-arrived");
      elStormCountdownBanner.classList.remove("hidden");
    } else {
      elStormCountdownBanner.classList.add("hidden");
      elStormCountdownBanner.classList.remove("is-arrived");
    }
  }

  if (elStormEdgeWarning && elStormEdgeLabel) {
    if (canShowHud && thunderstorm.active) {
      const viewW = canvas.clientWidth || 1280;
      const viewH = canvas.clientHeight || 720;
      const viewScale = Math.min(viewW / 1280, viewH / 720);
      const effZoom = Math.max(0.1, cam.zoom * viewScale);
      const leftVisX = cam.x - (viewW * 0.5) / effZoom;
      const distOffscreen = leftVisX - thunderstorm.frontX;
      if (distOffscreen > 0 && distOffscreen <= THUNDERSTORM_EDGE_WARN_DIST) {
        const isUrgent = distOffscreen < 240;
        elStormEdgeWarning.classList.toggle("is-urgent", isUrgent);
        elStormEdgeLabel.textContent = isUrgent ? "STORM CLOSE!" : "STORM";
        elStormEdgeWarning.classList.remove("hidden");
      } else {
        elStormEdgeWarning.classList.add("hidden");
        elStormEdgeWarning.classList.remove("is-urgent");
      }
    } else {
      elStormEdgeWarning.classList.add("hidden");
      elStormEdgeWarning.classList.remove("is-urgent");
    }
  }
}

function updateThunderstorm(dt) {
  if (!thunderstorm.enabled || gameState === "menu" || gameState === "replay") return;

  thunderstorm.lightningFlash = Math.max(0, thunderstorm.lightningFlash - dt * 4.2);
  if (thunderstorm.arrivedBannerTimer > 0) {
    thunderstorm.arrivedBannerTimer = Math.max(0, thunderstorm.arrivedBannerTimer - dt);
  }

  if ((gameState !== "ready" && gameState !== "riding") || bike.state.crashed) {
    return;
  }

  if (!thunderstorm.active) {
    thunderstorm.countdown = Math.max(0, thunderstorm.countdown - dt);
    if (thunderstorm.countdown <= 0) {
      thunderstorm.active = true;
      const viewW = canvas.clientWidth || 1280;
      const viewH = canvas.clientHeight || 720;
      const viewScale = Math.min(viewW / 1280, viewH / 720);
      const effZoom = Math.max(0.1, cam.zoom * viewScale);
      const leftVisX = cam.x - (viewW * 0.5) / effZoom;
      const spawnLeadMargin = 290 / effZoom; // Clear +260px wash & leading cloud/rain wisps
      thunderstorm.frontX = Math.min(
        level.spawn.x - THUNDERSTORM_SPAWN_OFFSET,
        leftVisX - spawnLeadMargin
      );
      thunderstorm.arrivedBannerTimer = 0.85;
      thunderstorm.lightningFlash = 0;
      thunderstorm.nextLightningTimer = 1.4 + Math.random() * 1.8;
      thunderstorm.lightningSeed += 1;
    }
  } else {
    const activeStormSpeed =
      level && typeof level.stormSpeed === "number" && level.stormSpeed > 0
        ? level.stormSpeed
        : THUNDERSTORM_SPEED;
    thunderstorm.frontX += activeStormSpeed * dt;
    thunderstorm.nextLightningTimer -= dt;
    if (thunderstorm.nextLightningTimer <= 0) {
      thunderstorm.lightningFlash = 0.72 + Math.random() * 0.28;
      thunderstorm.lightningSeed += 1;
      thunderstorm.nextLightningTimer = 2.0 + Math.random() * 3.0;
    }

    if (thunderstorm.frontX >= bike.state.frame.position.x + THUNDERSTORM_CATCH_MARGIN) {
      thunderstorm.caught = true;
      bike.triggerRagdoll("Caught in the Thunderstorm!");
    }
  }
}

function applyWideVoidCameraFraming(fx, targetX, targetY, targetZoom, crashed) {
  if (!level || !level.voidZones || level.voidZones.length === 0 || crashed) {
    return { targetX, targetY, targetZoom };
  }
  for (let i = 0; i < level.voidZones.length; i++) {
    const vz = level.voidZones[i];
    if (vz.endX - vz.startX < 1000) continue;
    if (fx >= vz.startX - 380 && fx <= vz.endX + 480) {
      let blend = 1;
      if (fx < vz.startX + 120) {
        blend = clamp((fx - (vz.startX - 380)) / 500, 0, 1);
      } else if (fx > vz.endX - 80) {
        blend = clamp(1 - (fx - (vz.endX - 80)) / 560, 0, 1);
      }
      return {
        targetX: targetX + 180 * blend,
        targetY: targetY + 110 * blend,
        targetZoom: Math.min(targetZoom, 1.0 - (1.0 - 0.42) * blend),
      };
    }
  }
  return { targetX, targetY, targetZoom };
}

function updateCamera(dt) {
  const st = bike.state;
  const focusBody = st.crashed ? st.riderTorso : st.frame;
  const fv = Body.getVelocity(focusBody);
  const vx = fv.x * 60; // px/s
  const vy = fv.y * 60;

  // Low-pass filter velocity so tiny low-speed suspension bobs never jitter camera look-ahead
  const velLerp = 1 - Math.exp(-dt * 4.5);
  cam.smoothVx += (vx - cam.smoothVx) * velLerp;
  cam.smoothVy += (vy - cam.smoothVy) * velLerp;
  const speed = Math.hypot(cam.smoothVx, cam.smoothVy);

  // Altitude above terrain for dynamic zoom-out so landings are readable
  const terrainY = level.getTerrainY(focusBody.position.x);
  const altitude = Math.max(0, terrainY - focusBody.position.y - 60);

  // Smooth look-ahead horizontally & down steep slopes for high-speed readability
  const aheadSlope = level.getSlopeAngle(focusBody.position.x + 150);
  const slopeDrop = Math.max(0, Math.sin(aheadSlope) - 0.25) * 215;
  const lookAheadX = st.crashed ? 45 : clamp(185 + cam.smoothVx * 0.36, 130, 440);
  const lookAheadY = st.crashed ? -15 : clamp(cam.smoothVy * 0.22 + 24 + slopeDrop, -45, 290);

  let targetX = focusBody.position.x + lookAheadX;
  let targetY = focusBody.position.y + lookAheadY;

  // Dynamic zoom-out with speed & altitude
  const speedZoomOut = clamp((speed - 230) / 1350, 0, 0.3);
  const altZoomOut = clamp(altitude / 500, 0, 0.24);
  let targetZoom = clamp(1.0 - speedZoomOut - altZoomOut, 0.56, 1.0);

  // Frame the entire wooden Loop-de-Loop cleanly when approaching or riding inside it
  if (level && level.loops && level.loops.length > 0 && !st.crashed) {
    for (let i = 0; i < level.loops.length; i++) {
      const lp = level.loops[i];
      const dx = Math.abs(focusBody.position.x - lp.cx);
      if (dx < lp.r + 360) {
        const blend = 1 - clamp(dx / (lp.r + 360), 0, 1);
        targetZoom = Math.min(targetZoom, 0.7);
        targetX += (lp.cx - targetX) * (0.45 * blend);
        targetY += (lp.cy + 20 - targetY) * (0.55 * blend);
        break;
      }
    }
  }

  // Zoom out cleanly over massive canyon voids (e.g. Canyon Booter) so the gorge & far landing stay readable
  const wideFramed = applyWideVoidCameraFraming(
    focusBody.position.x,
    targetX,
    targetY,
    targetZoom,
    st.crashed
  );
  targetX = wideFramed.targetX;
  targetY = wideFramed.targetY;
  targetZoom = wideFramed.targetZoom;

  const posLerp = 1 - Math.exp(-dt * 8.0);
  const zoomLerp = 1 - Math.exp(-dt * 3.2);

  cam.x += (targetX - cam.x) * posLerp;
  cam.y += (targetY - cam.y) * posLerp;
  cam.zoom += (targetZoom - cam.zoom) * zoomLerp;
}

function updateParticlesAndPopups(dt) {
  // Emit dirt/ink skid particles when braking on dirt (or red sandstone dust in desert biome)
  const themeDirtColor = (level && level.theme && level.theme.dirtColor) || "#6F4E37";
  if (bike.state.isSkidding && Math.random() < 0.65) {
    const skidWheel =
      bike.state.frontContacts > 0 && bike.state.rearContacts === 0
        ? bike.state.frontWheel
        : bike.state.rearWheel;
    spawnDirtParticles(
      skidWheel.position.x - 6,
      skidWheel.position.y + 23,
      -Body.getVelocity(bike.state.frame).x * 22,
      -35,
      2,
      Math.random() > 0.35 ? themeDirtColor : "#1E1E1E"
    );
  }

  // Southern Utah red-rock dust roost kicked up behind grounded tires at speed
  if (
    level &&
    level.theme &&
    level.theme.biome === "desert" &&
    !bike.state.crashed &&
    (bike.state.rearContacts > 0 || bike.state.frontContacts > 0) &&
    bike.getSpeed() > 240 &&
    Math.random() < 0.45
  ) {
    const wheel = bike.state.rearContacts > 0 ? bike.state.rearWheel : bike.state.frontWheel;
    const fv = Body.getVelocity(bike.state.frame);
    particles.push({
      kind: "dust",
      x: wheel.position.x - 10 + (Math.random() - 0.5) * 8,
      y: wheel.position.y + 18 + (Math.random() - 0.5) * 5,
      vx: -fv.x * 18 - 15 - Math.random() * 35,
      vy: -12 - Math.random() * 28,
      size: 3.5 + Math.random() * 4.5,
      color: level.theme.dustColor || "rgba(186, 84, 48, 0.56)",
      life: 0.32 + Math.random() * 0.25,
      maxLife: 0.57,
    });
  }

  // Emit brown & orange autumn leaves when carving or sliding across leaf-blanketed chutes
  if (bike.state.onLeaves && !bike.state.crashed) {
    const spd = bike.getSpeed();
    const leafChance = bike.state.isSkidding ? 0.72 : 0.38;
    if (spd > 160 && Math.random() < leafChance) {
      const fv = Body.getVelocity(bike.state.frame);
      const leafColors = ["#D96B27", "#E08434", "#B84A24", "#8C522E", "#D49A3A"];
      const count = bike.state.isSkidding ? 2 : 1;
      for (let i = 0; i < count; i++) {
        particles.push({
          kind: "leaf",
          x: bike.state.rearWheel.position.x - 8 + (Math.random() - 0.5) * 14,
          y: bike.state.rearWheel.position.y + 18 + (Math.random() - 0.5) * 8,
          vx: -fv.x * 18 + (Math.random() - 0.5) * 90,
          vy: -45 - Math.random() * 85,
          size: 4.5 + Math.random() * 3.0,
          life: 0.45 + Math.random() * 0.4,
          maxLife: 0.85,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 12,
          color: leafColors[Math.floor(Math.random() * leafColors.length)],
        });
      }
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === "dirt") {
      p.vy += 460 * dt;
    } else if (p.kind === "leaf") {
      p.vy += 170 * dt;
      p.vx *= 0.975;
      p.rot += p.vrot * dt;
    } else if (p.kind === "confetti") {
      p.vy += 260 * dt;
      p.vx *= 0.985;
      p.rot += p.vrot * dt;
    } else {
      p.vx *= 0.94;
      p.vy *= 0.94;
    }
  }

  for (let i = popups.length - 1; i >= 0; i--) {
    const pop = popups[i];
    pop.life -= dt;
    if (pop.life <= 0) {
      popups.splice(i, 1);
      continue;
    }
    pop.y += pop.vy * dt;
    pop.vy *= 0.95;
  }

  if (trickConfirmTimer > 0) {
    trickConfirmTimer -= dt;
    if (trickConfirmTimer <= 0.28) {
      elTrickConfirm.classList.add("fading");
    }
    if (trickConfirmTimer <= 0) {
      hideTrickConfirm();
    }
  }

  if (introQuote) {
    if (bike.state.crashed) {
      introQuote = null;
    } else {
      introQuote.life -= dt;
      if (introQuote.life <= 0) introQuote = null;
    }
  }
}

// Fixed-Timestep Physics Step (120 Hz)
function physicsSubstep() {
  // Start timer as soon as player gives input or rolls past Start Gate
  if (
    gameState === "ready" &&
    (input.pedal || input.hop || bike.state.frame.position.x > level.startGateX - 45)
  ) {
    gameState = "riding";
  }

  if (gameState === "riding") {
    runTimer += FIXED_DT;
    const mph = bike.getSpeed() * 0.02372;
    if (mph > runPeakSpeedMph) runPeakSpeedMph = mph;
  }

  const wasCrashed = bike.state.crashed;
  const fxLoop = bike.state.frame.position.x;
  const fyLoop = bike.state.frame.position.y;
  let slopeAngle = level.getSlopeAngle(fxLoop);
  let activeLoopCtx = null;

  // Evaluate dynamic Rampage Loop-de-Loop entry/exit gates & speed-fail detection
  if (level.loops && level.loops.length > 0 && !wasCrashed) {
    for (let li = 0; li < level.loops.length; li++) {
      const lp = level.loops[li];
      const distFromCenter = Math.hypot(fxLoop - lp.cx, fyLoop - lp.cy);

      if (
        lp.phase === "approach" &&
        fxLoop > lp.cx + lp.r * 0.25 &&
        fyLoop < lp.cy + lp.r * 0.60 &&
        distFromCenter < lp.r + 45
      ) {
        lp.setPhase("inside");
      } else if (lp.phase === "inside" && !lp.reachedTop && fyLoop > lp.cy + lp.r * 0.72 && fxLoop < lp.cx + 10) {
        lp.setPhase("approach");
      }

      if (lp.phase === "inside" && fyLoop < lp.cy - lp.r * 0.25) {
        lp.reachedTop = true;
      }

      if (lp.phase === "inside" && lp.reachedTop && fxLoop < lp.cx - 35 && fyLoop < lp.cy + lp.r * 0.40) {
        lp.setPhase("exiting");
      }

      if (lp.phase === "exiting" && fxLoop > lp.cx + 14 && fyLoop > lp.cy + lp.r * 0.45) {
        lp.setPhase("done");
        bike.state.loopFallCrash = false;
        if (!lp.completed) {
          lp.completed = true;
          trickState.pendingTricks.push({ name: "LOOP-DE-LOOP", points: 1500 });
          trickState.comboChainTimer = Math.max(trickState.comboChainTimer, 0.45);
          addPopup(fxLoop, fyLoop - 76, "LOOP-DE-LOOP! +1500");
          audio.playTrickChime(true);
        }
      }

      // Flag fall-from-ceiling crash if rider loses speed or detaches into hollow loop interior
      if (
        (lp.phase === "inside" || lp.phase === "exiting") &&
        lp.reachedTop &&
        bike.state.groundCoyoteTimer <= 0 &&
        distFromCenter < lp.r - 85 &&
        fyLoop < lp.cy + lp.r * 0.35 &&
        Body.getVelocity(bike.state.frame).y > 3.5
      ) {
        bike.state.loopFallCrash = true;
      }

      const ridingLoop =
        (lp.phase === "inside" ||
          (lp.phase === "exiting" && fxLoop <= lp.cx + 14) ||
          (lp.phase === "approach" &&
            fxLoop >= lp.cx - 4 &&
            fxLoop < lp.cx + lp.r + 30 &&
            fyLoop < lp.deckY + 30)) &&
        distFromCenter < lp.r + 45;

      if (ridingLoop) {
        activeLoopCtx = lp;
        slopeAngle = wrapAngle(Math.atan2(fyLoop - lp.cy, fxLoop - lp.cx) - Math.PI * 0.5);
        break;
      }
    }
  }

  const onJumpLip = level.isNearJumpLip
    ? level.isNearJumpLip(fxLoop)
    : false;
  const onLeaves = level.isOnLeaves
    ? level.isOnLeaves(fxLoop)
    : false;

  bike.step(
    FIXED_DT,
    gameState === "finished" ? { brake: true } : input,
    slopeAngle,
    onJumpLip,
    onLeaves,
    activeLoopCtx
  );
  if (bike.state.lipBoostPulse) {
    addPopup(bike.state.frame.position.x, bike.state.frame.position.y - 68, "BOOSTED!");
    spawnLandingDust(bike.state.rearWheel.position.x, bike.state.rearWheel.position.y + 22, 0.7);
    replayRecorder.recordBoost(bike.state.rearWheel.position.x, bike.state.rearWheel.position.y + 22);
  }
  bike.beginStepContacts();
  Engine.update(engine, FIXED_MS);

  // Detect flips & >2s manuals strictly on the 120 Hz physics grid
  updateTricks(FIXED_DT, slopeAngle);

  // Catch Berm speed-check mechanic (e.g. Soamer Limpson steep chutes)
  if (
    gameState === "riding" &&
    !bike.state.crashed &&
    level.catchBerms &&
    level.catchBerms.length > 0
  ) {
    const fx = bike.state.frame.position.x;
    const fy = bike.state.frame.position.y;
    const anyGrounded = bike.state.rearContacts > 0 || bike.state.frontContacts > 0;
    const nearBermGround = anyGrounded || fy >= level.getTerrainY(fx) - 72;
    for (let i = 0; i < level.catchBerms.length; i++) {
      const berm = level.catchBerms[i];
      if (!clearedBerms.has(berm.id) && fx >= berm.triggerStartX && fx <= berm.triggerEndX && nearBermGround) {
        clearedBerms.add(berm.id);
        const entrySpeed = bike.getSpeed();
        if (entrySpeed > berm.maxSafeSpeed) {
          const mph = (entrySpeed * 0.02372).toFixed(1);
          const limitMph = (berm.maxSafeSpeed * 0.02372).toFixed(1);
          const brakeKey = controlPreset === "toms-way" ? "S" : "A";
          bike.triggerRagdoll(
            `Blew ${berm.label} at ${mph} mph (max ${limitMph} mph)! Hit [${brakeKey}] to brake!`
          );
          const tv = Body.getVelocity(bike.state.riderTorso);
          Body.setVelocity(bike.state.riderTorso, { x: tv.x + 2.5, y: tv.y - 3.8 });
          spawnDirtParticles(fx, fy, 140, -140, 18, "#6F4E37");
        } else {
          bike.applyBermCatch(berm.exitSpeedCap);
          spawnDirtParticles(
            bike.state.rearWheel.position.x,
            bike.state.rearWheel.position.y + 20,
            -140,
            -90,
            10,
            "#6F4E37"
          );
          trickState.pendingTricks.push({ name: "CLEAN BERM", points: 150 });
          trickState.comboChainTimer = Math.max(trickState.comboChainTimer, 0.35);
          addPopup(fx, fy - 76, "RAILED BERM!");
        }
        break;
      }
    }
  }

  // Speed-gated Canyon Booter mega-launch assist (fires once when hitting lip at speed without braking)
  if (
    gameState === "riding" &&
    !bike.state.crashed &&
    level.booterZones &&
    level.booterZones.length > 0
  ) {
    const fx = bike.state.frame.position.x;
    const fy = bike.state.frame.position.y;
    const fv = Body.getVelocity(bike.state.frame);
    for (let i = 0; i < level.booterZones.length; i++) {
      const bz = level.booterZones[i];
      if (
        !firedBooters.has(bz.id) &&
        fx >= bz.triggerStartX &&
        fx <= bz.triggerEndX &&
        !input.brake &&
        fv.x >= bz.minSpeedX
      ) {
        firedBooters.add(bz.id);
        bike.applyLaunchBoost(bz.targetVx, bz.targetVy);
        addPopup(fx, fy - 84, bz.popupLabel || "CANYON BOOTER!");
        spawnLandingDust(bike.state.rearWheel.position.x, bike.state.rearWheel.position.y + 22, 1.0);
        audio.playTireCrunchBurst(0.85, "dirt");
        replayRecorder.recordBoost(bike.state.rearWheel.position.x, bike.state.rearWheel.position.y + 22);
        break;
      }
    }
  }

  // Lethal Canyon Void crash check (e.g., Brown Border Collie Rampage bottomless canyon gaps)
  if (
    (gameState === "ready" || gameState === "riding") &&
    !bike.state.crashed &&
    level.voidZones &&
    level.voidZones.length > 0
  ) {
    const fx = bike.state.frame.position.x;
    const fy = bike.state.frame.position.y;
    for (let i = 0; i < level.voidZones.length; i++) {
      const vz = level.voidZones[i];
      if (fx >= vz.startX - 40 && fx <= vz.endX + 40 && fy > vz.deathY) {
        bike.triggerRagdoll("Fell into the Canyon!");
        break;
      }
    }
  }

  // Advance Thunderstorm anti-camping countdown & storm front
  updateThunderstorm(FIXED_DT);

  // Detect fresh ragdoll crash transition
  if (!wasCrashed && bike.state.crashed) {
    gameState = "crashed";
    trackStatEvent("crash");
    updateMobileControlsVisibility();
    crashDelayTimer = 0.65;
    forfeitPendingTricks(bike.state.frame.position.x, bike.state.frame.position.y);
    audio.playCrashSound();
    spawnDirtParticles(
      bike.state.riderHead.position.x,
      bike.state.riderHead.position.y,
      0,
      -80,
      12,
      (level && level.theme && level.theme.dirtColor) || "#6F4E37"
    );
    replayRecorder.recordCrash(bike.state.riderHead.position.x, bike.state.riderHead.position.y);
    replayRecorder.markEnded("crashed");
    replayRecorder.forceSample(bike);
    lastRunMeta = {
      playerName: progress.username || "Guest Rider",
      characterId: activeCharacter.id,
      characterName: activeCharacter.name,
      trackId: activeTrack.id,
      trackName: level.name,
      outcome: "crashed",
      score: styleScore,
      styleScore,
      durationMs: Math.round(runTimer * 1000),
    };
  }

  if (gameState === "crashed" && crashDelayTimer > 0) {
    crashDelayTimer -= FIXED_DT;
    if (crashDelayTimer <= 0) {
      elCrashSubtitle.textContent = bike.state.crashReason || "Pending combo lost in the rhododendrons.";
      elCrashOverlay.classList.remove("hidden");
    }
  }

  // Check Finish Banner crossing
  if (gameState === "riding" && bike.state.frame.position.x >= level.finishX) {
    triggerFinish();
  }

  // Sample compact 20 Hz replay keyframes during active riding and short post-crash/finish tail
  if (gameState === "riding" || gameState === "crashed" || gameState === "finished") {
    replayRecorder.step(FIXED_DT, bike, gameState === "crashed" || gameState === "finished");
  }
}

const CONTROL_PRESET_KEYS = {
  default: {
    KeyW: {
      role: "role-trick",
      sub: "Fwd/Flip",
      title: "W — Pitch Forward / Nose Manual / Frontflip",
      desc: "In the air: spin forward for a Frontflip (stack with Q/E for a Combo Trick!). On the ground: brake front wheel & shift forward into a Nose Manual.",
    },
    KeyS: {
      role: "role-trick",
      sub: "Back/Flip",
      title: "S — Pitch Back / Manual / Backflip",
      desc: "In the air: spin backward for a Backflip (stack with Q/E for a Combo Trick!). On the ground: lift the front wheel to balance a Manual.",
    },
    KeyA: {
      role: "role-brake",
      sub: "Brake",
      title: "A — Brake",
      desc: "Apply front & rear braking resistance and carve dirt skids. Essential for scrubbing speed before steep Soamer Limpson chutes & catch berms!",
    },
    KeyD: {
      role: "role-drive",
      sub: "Pedal",
      title: "D — Pedal",
      desc: "Apply forward drive torque when the rear wheel is grounded to sprint out of the gate or recover momentum.",
    },
    ArrowUp: {
      role: "role-trick",
      sub: "Fwd/Flip",
      title: "↑ Arrow — Pitch Forward / Nose Manual / Frontflip",
      desc: "Alt control for W: spin forward for Frontflips mid-air, or pitch onto the front wheel for a Nose Manual.",
    },
    ArrowDown: {
      role: "role-trick",
      sub: "Back/Flip",
      title: "↓ Arrow — Pitch Back / Manual / Backflip",
      desc: "Alt control for S: spin backward for Backflips mid-air, or hold a Manual on the rear wheel.",
    },
    ArrowLeft: {
      role: "role-brake",
      sub: "Brake",
      title: "← Arrow — Brake",
      desc: "Alt control for A: brake both wheels to scrub speed before rough tech and steep catch berms.",
    },
    ArrowRight: {
      role: "role-drive",
      sub: "Pedal",
      title: "→ Arrow — Pedal",
      desc: "Alt control for D: pedal forward when the rear tire is grounded.",
    },
  },
  "toms-way": {
    KeyW: {
      role: "role-drive",
      sub: "Pedal",
      title: "W — Pedal",
      desc: "Apply forward drive torque when the rear wheel is grounded to sprint out of the gate or recover momentum.",
    },
    KeyS: {
      role: "role-brake",
      sub: "Brake",
      title: "S — Brake",
      desc: "Apply front & rear braking resistance and carve dirt skids. Essential for scrubbing speed before steep Soamer Limpson chutes & catch berms!",
    },
    KeyA: {
      role: "role-trick",
      sub: "Back/Flip",
      title: "A — Pitch Back / Manual / Backflip",
      desc: "In the air: spin backward for a Backflip (stack with Q/E for a Combo Trick!). On the ground: lift the front wheel to balance a Manual.",
    },
    KeyD: {
      role: "role-trick",
      sub: "Fwd/Flip",
      title: "D — Pitch Forward / Nose Manual / Frontflip",
      desc: "In the air: spin forward for a Frontflip (stack with Q/E for a Combo Trick!). On the ground: brake front wheel & shift forward into a Nose Manual.",
    },
    ArrowUp: {
      role: "role-drive",
      sub: "Pedal",
      title: "↑ Arrow — Pedal",
      desc: "Alt control for W: pedal forward when the rear tire is grounded.",
    },
    ArrowDown: {
      role: "role-brake",
      sub: "Brake",
      title: "↓ Arrow — Brake",
      desc: "Alt control for S: brake both wheels to scrub speed before rough tech and steep catch berms.",
    },
    ArrowLeft: {
      role: "role-trick",
      sub: "Back/Flip",
      title: "← Arrow — Pitch Back / Manual / Backflip",
      desc: "Alt control for A: spin backward for Backflips mid-air, or hold a Manual on the rear wheel.",
    },
    ArrowRight: {
      role: "role-trick",
      sub: "Fwd/Flip",
      title: "→ Arrow — Pitch Forward / Nose Manual / Frontflip",
      desc: "Alt control for D: spin forward for Frontflips mid-air, or pitch onto the front wheel for a Nose Manual.",
    },
  },
};

function applyControlPresetUI() {
  const isTomsWay = controlPreset === "toms-way";

  if (btnPresetDefault) {
    btnPresetDefault.classList.toggle("active", !isTomsWay);
    btnPresetDefault.setAttribute("aria-pressed", !isTomsWay ? "true" : "false");
  }
  if (btnPresetSwitch) {
    btnPresetSwitch.classList.toggle("is-toms-way", isTomsWay);
    btnPresetSwitch.setAttribute("aria-checked", isTomsWay ? "true" : "false");
  }
  if (btnPresetToms) {
    btnPresetToms.classList.toggle("active", isTomsWay);
    btnPresetToms.setAttribute("aria-pressed", isTomsWay ? "true" : "false");
  }

  const keyMap = CONTROL_PRESET_KEYS[isTomsWay ? "toms-way" : "default"];
  if (tabPanelControls) {
    for (const [code, cfg] of Object.entries(keyMap)) {
      const keyEl = tabPanelControls.querySelector(`.kb-key[data-code="${code}"]`);
      if (!keyEl) continue;
      keyEl.classList.remove("role-drive", "role-brake", "role-trick");
      keyEl.classList.add(cfg.role);
      const subEl = keyEl.querySelector(".kb-sub");
      if (subEl) subEl.textContent = cfg.sub;
      keyEl.dataset.title = cfg.title;
      keyEl.dataset.desc = cfg.desc;
    }

    const selectedKey = tabPanelControls.querySelector(".kb-key.kb-selected");
    if (selectedKey) {
      showKbDetail(selectedKey);
    } else if (elKbDetailTitle && elKbDetailDesc) {
      elKbDetailTitle.textContent = "Combo Tricks & Air Tiers";
      const flipKeys = isTomsWay ? "A/D" : "W/S";
      elKbDetailDesc.textContent = `Hold Q or E mid-air to climb Weak Sauce → Solid → Huge (release before landing!). Tap Q/E multiple times in one jump or combine with ${flipKeys} flips for a Combo Trick!`;
    }
  }

  if (elHudControls) {
    if (isTomsWay) {
      elHudControls.innerHTML =
        `<div class="ctrl-row"><kbd>W</kbd><span>Pedal</span><kbd>S</kbd><span>Brake</span><kbd>Space</kbd><span>Hop</span></div>` +
        `<div class="ctrl-row"><kbd>A</kbd><kbd>D</kbd><span>Pitch / Manual</span><kbd>Q</kbd><kbd>E</kbd><span>Hold: Air Trick</span><kbd>M</kbd><span>Menu</span></div>`;
    } else {
      elHudControls.innerHTML =
        `<div class="ctrl-row"><kbd>D</kbd><span>Pedal</span><kbd>A</kbd><span>Brake</span><kbd>Space</kbd><span>Hop</span></div>` +
        `<div class="ctrl-row"><kbd>W</kbd><kbd>S</kbd><span>Pitch / Manual</span><kbd>Q</kbd><kbd>E</kbd><span>Hold: Air Trick</span><kbd>M</kbd><span>Menu</span></div>`;
    }
  }
}

function setControlPreset(nextPreset) {
  controlPreset = nextPreset === "toms-way" ? "toms-way" : "default";
  saveControlPreset(controlPreset);
  clearAllInputs();
  clearKbPressed();
  applyControlPresetUI();
}

// Keyboard Event Listeners
function setKey(code, pressed) {
  if (controlPreset === "toms-way") {
    switch (code) {
      case "KeyW":
      case "ArrowUp":
        keyInput.pedal = pressed;
        syncInput();
        return true;
      case "KeyS":
      case "ArrowDown":
        keyInput.brake = pressed;
        syncInput();
        return true;
      case "KeyA":
      case "ArrowLeft":
        keyInput.pitchBack = pressed;
        syncInput();
        return true;
      case "KeyD":
      case "ArrowRight":
        keyInput.pitchForward = pressed;
        syncInput();
        return true;
      case "Space":
        keyInput.hop = pressed;
        syncInput();
        return true;
      case "KeyQ":
      case "KeyE":
        trickKeys[code] = pressed;
        keyInput.trick = trickKeys.KeyQ || trickKeys.KeyE;
        syncInput();
        return true;
      default:
        return false;
    }
  }

  switch (code) {
    case "KeyD":
    case "ArrowRight":
      keyInput.pedal = pressed;
      syncInput();
      return true;
    case "KeyA":
    case "ArrowLeft":
      keyInput.brake = pressed;
      syncInput();
      return true;
    case "Space":
      keyInput.hop = pressed;
      syncInput();
      return true;
    case "KeyW":
    case "ArrowUp":
      keyInput.pitchForward = pressed;
      syncInput();
      return true;
    case "KeyS":
    case "ArrowDown":
      keyInput.pitchBack = pressed;
      syncInput();
      return true;
    case "KeyQ":
    case "KeyE":
      trickKeys[code] = pressed;
      keyInput.trick = trickKeys.KeyQ || trickKeys.KeyE;
      syncInput();
      return true;
    default:
      return false;
  }
}

function showKbDetail(keyEl) {
  if (!keyEl || !elKbDetailTitle || !elKbDetailDesc) return;
  const prev = tabPanelControls.querySelectorAll(".kb-key.kb-selected");
  for (let i = 0; i < prev.length; i++) {
    prev[i].classList.remove("kb-selected");
  }
  keyEl.classList.add("kb-selected");
  elKbDetailTitle.textContent = keyEl.dataset.title || "";
  elKbDetailDesc.textContent = keyEl.dataset.desc || "";
}

function clearKbPressed() {
  if (!tabPanelControls) return;
  const pressed = tabPanelControls.querySelectorAll(".kb-key.kb-pressed");
  for (let i = 0; i < pressed.length; i++) {
    pressed[i].classList.remove("kb-pressed");
  }
}

window.addEventListener("keydown", (e) => {
  if (
    isUsernameModalOpen() ||
    (document.activeElement?.tagName === "INPUT" && document.activeElement.type !== "range")
  ) {
    return;
  }

  if (e.code === "Escape" && !e.repeat && isAnyVolumePopoverOpen()) {
    e.preventDefault();
    closeVolumePopovers();
    return;
  }

  if (isUnlockModalOpen()) {
    if ((e.code === "Enter" || e.code === "Escape" || e.code === "Space") && !e.repeat) {
      e.preventDefault();
      dismissUnlockCelebration();
    }
    return;
  }

  // Initialize Web Audio API cleanly on first user keypress
  audio.init();

  if (gameState === "menu") {
    const onControlsTab = tabPanelControls && !tabPanelControls.classList.contains("hidden");
    if (onControlsTab) {
      const keyEl = tabPanelControls.querySelector(`.kb-key.kb-active[data-code="${e.code}"]`);
      if (keyEl) {
        keyEl.classList.add("kb-pressed");
        showKbDetail(keyEl);
        if (e.code === "Space" || e.code.startsWith("Arrow") || e.code === "Enter") {
          e.preventDefault();
        }
        if (e.code === "Enter") return;
      }
    }
    if (e.code === "KeyV" && !e.repeat) {
      e.preventDefault();
      audio.toggleMute();
      updateAudioIcon();
      return;
    }
    const onGameTab = tabPanelGame && !tabPanelGame.classList.contains("hidden");
    if (onGameTab && gameMenuStep === "rider") {
      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        e.preventDefault();
        stepTurntable(-1);
        return;
      }
      if (e.code === "ArrowRight" || e.code === "KeyD") {
        e.preventDefault();
        stepTurntable(1);
        return;
      }
    }
    if (e.code === "Escape" && !e.repeat && onGameTab && gameMenuStep === "trail") {
      e.preventDefault();
      setGameMenuStep("rider");
      return;
    }
    if (e.code === "Enter" && !e.repeat && onGameTab) {
      e.preventDefault();
      if (gameMenuStep === "rider") {
        setGameMenuStep("trail");
      } else {
        startRun();
      }
    }
    return;
  }

  if (e.code === "KeyV" && !e.repeat) {
    e.preventDefault();
    audio.toggleMute();
    updateAudioIcon();
    return;
  }

  if ((e.code === "KeyM" || e.code === "Escape") && !e.repeat) {
    e.preventDefault();
    openMainMenu();
    return;
  }

  if (gameState === "replay") {
    if (e.code === "Space" && !e.repeat && activeReplayPlayer) {
      e.preventDefault();
      const toggled = activeReplayPlayer.togglePause();
      if (toggled.restarted && activeReplayRecord) {
        startReplayPlayback(activeReplayRecord);
      } else {
        updateReplayHud();
      }
      return;
    }
    if (e.code === "KeyR" && !e.repeat && activeReplayRecord) {
      e.preventDefault();
      startReplayPlayback(activeReplayRecord);
      return;
    }
    return;
  }

  if (e.code === "KeyR" && !e.repeat && (gameState === "crashed" || gameState === "finished")) {
    e.preventDefault();
    resetRun({ showHud: true, keepMenuState: false });
    return;
  }

  if (setKey(e.code, true)) {
    e.preventDefault();
  }
});

window.addEventListener("keyup", (e) => {
  if (gameState === "menu" && tabPanelControls && !tabPanelControls.classList.contains("hidden")) {
    const keyEl = tabPanelControls.querySelector(`.kb-key.kb-active[data-code="${e.code}"]`);
    if (keyEl) {
      keyEl.classList.remove("kb-pressed");
    }
  }
  if (setKey(e.code, false)) {
    e.preventDefault();
  }
});

window.addEventListener("blur", () => {
  clearAllInputs();
  clearKbPressed();
});

document.addEventListener("visibilitychange", () => {
  audio.setTabHidden(document.hidden);
  if (document.hidden) {
    clearAllInputs();
  }
});

// Multi-Touch PointerEvent Gameplay Controls
const touchButtons = [
  { el: btnTouchBrake, action: "brake" },
  { el: btnTouchHop, action: "hop" },
  { el: btnTouchTrick, action: "trick" },
  { el: btnTouchPedal, action: "pedal" },
];

function releaseTouchPointer(action, pointerId, btnEl) {
  const set = touchPointers[action];
  if (!set || !set.has(pointerId)) return;
  set.delete(pointerId);
  if (btnEl) {
    btnEl.classList.toggle("is-pressed", set.size > 0);
  }
  syncInput();
}

for (let i = 0; i < touchButtons.length; i++) {
  const { el, action } = touchButtons[i];
  if (!el) continue;
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    audio.init();
    touchPointers[action].add(e.pointerId);
    el.classList.add("is-pressed");
    syncInput();
  });
  const onEnd = (e) => {
    e.preventDefault();
    releaseTouchPointer(action, e.pointerId, el);
  };
  el.addEventListener("pointerup", onEnd);
  el.addEventListener("pointercancel", onEnd);
  el.addEventListener("pointerleave", onEnd);
}

window.addEventListener("pointerup", (e) => {
  for (let i = 0; i < touchButtons.length; i++) {
    const { el, action } = touchButtons[i];
    releaseTouchPointer(action, e.pointerId, el);
  }
});

window.addEventListener("pointercancel", (e) => {
  for (let i = 0; i < touchButtons.length; i++) {
    const { el, action } = touchButtons[i];
    releaseTouchPointer(action, e.pointerId, el);
  }
});

if (elMobileControls) {
  elMobileControls.addEventListener("contextmenu", (e) => {
    if (isTouchDevice) e.preventDefault();
  });
}

if (canvas) {
  canvas.addEventListener("contextmenu", (e) => {
    if (isTouchDevice) e.preventDefault();
  });
}

// Unlock Web Audio & Main Menu theme music reliably on first user gesture (desktop & iOS Safari)
function unlockAudioOnGesture() {
  if (
    !audio.isInitialized() ||
    (gameState === "menu" && !audio.isMuted() && !audio.isMenuMusicPlaying())
  ) {
    audio.init();
  }
  if (
    audio.isInitialized() &&
    (gameState !== "menu" || audio.isMuted() || audio.isMenuMusicPlaying())
  ) {
    document.removeEventListener("pointerdown", unlockAudioOnGesture);
    document.removeEventListener("keydown", unlockAudioOnGesture);
  }
}
document.addEventListener("pointerdown", unlockAudioOnGesture, { passive: true });
document.addEventListener("keydown", unlockAudioOnGesture, { passive: true });

// Prevent accidental double-tap zoom & Safari pinch-zoom gestures during gameplay
document.addEventListener(
  "dblclick",
  (e) => {
    e.preventDefault();
  },
  { passive: false }
);

let lastTouchEndTs = 0;
document.addEventListener(
  "touchend",
  (e) => {
    const target = e.target;
    const isTextField =
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable);
    if (isTextField) return;
    if (e.touches && e.touches.length > 0) return;
    const now = Date.now();
    if (now - lastTouchEndTs <= 300) {
      e.preventDefault();
    }
    lastTouchEndTs = now;
  },
  { passive: false }
);

const preventSafariGesture = (e) => {
  e.preventDefault();
};
document.addEventListener("gesturestart", preventSafariGesture, { passive: false });
document.addEventListener("gesturechange", preventSafariGesture, { passive: false });
document.addEventListener("gestureend", preventSafariGesture, { passive: false });

// Fullscreen Mode & Landscape Orientation Lock (Android Chrome + iOS Fallback)
function isInFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

function lockLandscapeOrientation() {
  try {
    if (window.screen && window.screen.orientation && typeof window.screen.orientation.lock === "function") {
      window.screen.orientation.lock("landscape").catch(() => {});
    }
  } catch {
    // Orientation lock not supported on this browser
  }
}

function enterFullscreenAndLockLandscape() {
  const root = document.documentElement;
  try {
    const req = root.requestFullscreen || root.webkitRequestFullscreen;
    if (typeof req === "function") {
      const res = req.call(root);
      if (res && typeof res.then === "function") {
        res.then(lockLandscapeOrientation).catch(lockLandscapeOrientation);
      } else {
        lockLandscapeOrientation();
      }
      return;
    }
  } catch {
    // Fullscreen blocked or unsupported
  }
  lockLandscapeOrientation();
}

function toggleFullscreen() {
  if (isInFullscreen()) {
    try {
      const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
      if (typeof exitFn === "function") {
        const res = exitFn.call(document);
        if (res && typeof res.catch === "function") res.catch(() => {});
      }
    } catch {
      // Ignore exit errors
    }
  } else {
    enterFullscreenAndLockLandscape();
  }
}

function updateFullscreenButtons() {
  const active = isInFullscreen();
  const fsBtns = [btnFullscreenMenu, btnFullscreenHud];
  for (let i = 0; i < fsBtns.length; i++) {
    const btn = fsBtns[i];
    if (!btn) continue;
    btn.setAttribute("aria-pressed", active ? "true" : "false");
    const enterIcon = btn.querySelector(".icon-fs-enter");
    const exitIcon = btn.querySelector(".icon-fs-exit");
    if (enterIcon) enterIcon.classList.toggle("hidden", active);
    if (exitIcon) exitIcon.classList.toggle("hidden", !active);
  }
}

const onFullscreenChange = () => {
  updateFullscreenButtons();
  updateViewportUiScale();
  renderer.handleResize();
  turntableLayoutDirty = true;
};
document.addEventListener("fullscreenchange", onFullscreenChange);
document.addEventListener("webkitfullscreenchange", onFullscreenChange);

// Orientation-Aware Tilt-to-Pitch (DeviceOrientationEvent)
const TILT_DEADZONE_DEG = 5;
const TILT_MAX_DEG = 28;
let tiltListenerAttached = false;

function getOrientationAngle() {
  if (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === "number") {
    return ((window.screen.orientation.angle % 360) + 360) % 360;
  }
  if (typeof window.orientation === "number") {
    return ((window.orientation % 360) + 360) % 360;
  }
  return 90;
}

function handleDeviceOrientation(e) {
  if (!isTouchDevice || isPortraitOrientation() || e.beta == null) {
    if (tiltPitchSmoothed !== 0) {
      tiltPitchSmoothed = 0;
      syncInput();
    }
    return;
  }
  const foldedBeta = (Math.asin(Math.sin((e.beta * Math.PI) / 180)) * 180) / Math.PI;
  const angle = getOrientationAngle();
  const tiltDeg = angle === 270 ? -foldedBeta : foldedBeta;
  const absTilt = Math.abs(tiltDeg);
  const rawPitch =
    absTilt <= TILT_DEADZONE_DEG
      ? 0
      : Math.sign(tiltDeg) * Math.min(1, (absTilt - TILT_DEADZONE_DEG) / (TILT_MAX_DEG - TILT_DEADZONE_DEG));
  tiltPitchSmoothed += (rawPitch - tiltPitchSmoothed) * 0.35;
  if (Math.abs(tiltPitchSmoothed) < 0.01 && rawPitch === 0) {
    tiltPitchSmoothed = 0;
  }
  input.tiltPitch = tiltPitchSmoothed;
}

function requestTiltPermissionAndAttach() {
  if (!isTouchDevice || typeof window.DeviceOrientationEvent === "undefined") return;
  if (typeof window.DeviceOrientationEvent.requestPermission === "function") {
    try {
      window.DeviceOrientationEvent.requestPermission()
        .then((res) => {
          if (res === "granted" && !tiltListenerAttached) {
            window.addEventListener("deviceorientation", handleDeviceOrientation);
            tiltListenerAttached = true;
          }
        })
        .catch(() => {});
    } catch {
      // Ignore motion permission errors
    }
  } else if (!tiltListenerAttached) {
    window.addEventListener("deviceorientation", handleDeviceOrientation);
    tiltListenerAttached = true;
  }
}

// Step 1 Turntable Touch-Swipe Navigation
if (elTurntableStage) {
  let ttSwipe = null;
  elTurntableStage.addEventListener("pointerdown", (e) => {
    if (gameState !== "menu" || gameMenuStep !== "rider") return;
    ttSwipe = { id: e.pointerId, startX: e.clientX, startY: e.clientY, triggered: false };
  });
  elTurntableStage.addEventListener("pointermove", (e) => {
    if (!ttSwipe || ttSwipe.id !== e.pointerId || ttSwipe.triggered) return;
    const dx = e.clientX - ttSwipe.startX;
    const dy = e.clientY - ttSwipe.startY;
    if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      ttSwipe.triggered = true;
      stepTurntable(dx < 0 ? 1 : -1);
    }
  });
  const endTtSwipe = (e) => {
    if (ttSwipe && ttSwipe.id === e.pointerId) {
      ttSwipe = null;
    }
  };
  elTurntableStage.addEventListener("pointerup", endTtSwipe);
  elTurntableStage.addEventListener("pointercancel", endTtSwipe);
}

const gameRootEl = document.getElementById("game-root");
const menuOverlayEl = document.getElementById("main-menu-overlay");
const menuSheetEl = menuOverlayEl ? menuOverlayEl.querySelector(".menu-sheet") : null;

/**
 * Scale the fixed-aspect main menu sheet proportionally when the viewport is
 * smaller than 1280x720 so every card and the Drop In button remain visible
 * without clipping or scrollbars.
 */
function updateViewportUiScale() {
  if (!gameRootEl) return;
  isTouchDevice = detectTouchDevice();
  document.documentElement.classList.toggle("is-touch-device", isTouchDevice);
  const rect = gameRootEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  let scale = Math.min(1, rect.width / 1280, rect.height / 720);
  if (isTouchDevice && menuOverlayEl && menuSheetEl) {
    const cs = window.getComputedStyle(menuOverlayEl);
    const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    const availW = Math.max(240, rect.width - padX);
    const availH = Math.max(180, rect.height - padY);
    const sheetH = Math.max(625, (menuSheetEl.offsetHeight || 625) + 14);
    scale = Math.min(1, availW / 1222, availH / sheetH);
  }

  const scaledDown = scale < 0.999;
  gameRootEl.classList.toggle("is-scaled-down", scaledDown);
  gameRootEl.style.setProperty("--menu-scale", scale.toFixed(4));
}

updateViewportUiScale();

window.addEventListener("resize", () => {
  updateViewportUiScale();
  renderer.handleResize();
  turntableLayoutDirty = true;
});

window.addEventListener("orientationchange", () => {
  clearAllInputs();
  updateViewportUiScale();
  renderer.handleResize();
  turntableLayoutDirty = true;
  setTimeout(() => {
    updateViewportUiScale();
    renderer.handleResize();
    turntableLayoutDirty = true;
  }, 140);
});

if (gameRootEl && typeof ResizeObserver !== "undefined") {
  const rootResizeObserver = new ResizeObserver(() => {
    updateViewportUiScale();
    renderer.handleResize();
    turntableLayoutDirty = true;
  });
  rootResizeObserver.observe(gameRootEl);
}

if (btnTurntablePrev) {
  btnTurntablePrev.addEventListener("click", () => {
    stepTurntable(-1);
    btnTurntablePrev.blur();
  });
}

if (btnTurntableNext) {
  btnTurntableNext.addEventListener("click", () => {
    stepTurntable(1);
    btnTurntableNext.blur();
  });
}

if (btnToTrails) {
  btnToTrails.addEventListener("click", () => {
    setGameMenuStep("trail");
    btnToTrails.blur();
  });
}

if (btnBackToRiders) {
  btnBackToRiders.addEventListener("click", () => {
    setGameMenuStep("rider");
    btnBackToRiders.blur();
  });
}

if (btnFullscreenMenu) {
  btnFullscreenMenu.addEventListener("click", () => {
    toggleFullscreen();
    btnFullscreenMenu.blur();
  });
}

if (btnFullscreenHud) {
  btnFullscreenHud.addEventListener("click", () => {
    toggleFullscreen();
    btnFullscreenHud.blur();
  });
}

if (btnUnlockDismiss) {
  btnUnlockDismiss.addEventListener("click", () => {
    dismissUnlockCelebration();
    btnUnlockDismiss.blur();
  });
}

btnDropIn.addEventListener("click", () => {
  if (isTouchDevice) {
    enterFullscreenAndLockLandscape();
  }
  requestTiltPermissionAndAttach();
  startRun();
  btnDropIn.blur();
});

tabBtnGame.addEventListener("click", () => {
  setActiveMenuTab("game");
  tabBtnGame.blur();
});

tabBtnControls.addEventListener("click", () => {
  setActiveMenuTab("controls");
  tabBtnControls.blur();
});

tabBtnLeaderboard.addEventListener("click", () => {
  setActiveMenuTab("leaderboard");
  tabBtnLeaderboard.blur();
});

if (tabBtnReplays) {
  tabBtnReplays.addEventListener("click", () => {
    setActiveMenuTab("replays");
    tabBtnReplays.blur();
  });
}

if (elReplaysFilterBar) {
  elReplaysFilterBar.addEventListener("click", (e) => {
    const btn = e.target.closest(".replays-filter-btn");
    if (!btn || !btn.dataset.track) return;
    replaysFilterTrack = btn.dataset.track;
    const all = elReplaysFilterBar.querySelectorAll(".replays-filter-btn");
    for (let i = 0; i < all.length; i++) {
      all[i].classList.toggle("active", all[i] === btn);
    }
    renderReplaysTab();
    btn.blur();
  });
}

if (btnReplaysRefresh) {
  btnReplaysRefresh.addEventListener("click", () => {
    refreshReplaysList();
    btnReplaysRefresh.blur();
  });
}

if (elReplaysList) {
  elReplaysList.addEventListener("click", (e) => {
    const sortBtn = e.target.closest(".replays-sort-btn");
    if (sortBtn && sortBtn.dataset.replaySort) {
      toggleReplaysSort(sortBtn.dataset.replaySort);
      sortBtn.blur();
      return;
    }
    const watchBtn = e.target.closest("[data-watch-replay]");
    if (watchBtn && watchBtn.dataset.watchReplay) {
      audio.init();
      loadAndStartReplayById(watchBtn.dataset.watchReplay);
      watchBtn.blur();
      return;
    }
    const copyBtn = e.target.closest("[data-copy-replay]");
    if (copyBtn && copyBtn.dataset.copyReplay) {
      const id = copyBtn.dataset.copyReplay;
      const url = buildReplayShareUrl(id);
      copyOrShareReplayUrl(url, "Rhodo Flow MTB Replay", null);
      const prevText = copyBtn.textContent;
      copyBtn.textContent = "Copied!";
      setTimeout(() => {
        copyBtn.textContent = prevText;
      }, 1500);
      copyBtn.blur();
    }
  });
}

if (btnPresetDefault) {
  btnPresetDefault.addEventListener("click", () => {
    setControlPreset("default");
    btnPresetDefault.blur();
  });
}

if (btnPresetSwitch) {
  btnPresetSwitch.addEventListener("click", () => {
    setControlPreset(controlPreset === "toms-way" ? "default" : "toms-way");
    btnPresetSwitch.blur();
  });
}

if (btnPresetToms) {
  btnPresetToms.addEventListener("click", () => {
    setControlPreset("toms-way");
    btnPresetToms.blur();
  });
}

tabPanelControls.addEventListener("mouseover", (e) => {
  const keyEl = e.target.closest(".kb-key.kb-active");
  if (keyEl) showKbDetail(keyEl);
});

tabPanelControls.addEventListener("focusin", (e) => {
  const keyEl = e.target.closest(".kb-key.kb-active");
  if (keyEl) showKbDetail(keyEl);
});

tabPanelControls.addEventListener("click", (e) => {
  const keyEl = e.target.closest(".kb-key.kb-active");
  if (keyEl) showKbDetail(keyEl);
});

if (elLbTrailTabs) {
  elLbTrailTabs.addEventListener("click", (e) => {
    const tabBtn = e.target.closest(".lb-trail-tab-btn");
    if (!tabBtn || !tabBtn.dataset.trackId) return;
    activeLeaderboardTrackId = tabBtn.dataset.trackId;
    renderLeaderboard();
    tabBtn.blur();
  });
}

elLeaderboardSections.addEventListener("click", (e) => {
  const watchBtn = e.target.closest(".lb-watch-btn");
  if (watchBtn && watchBtn.dataset.replayId) {
    audio.init();
    loadAndStartReplayById(watchBtn.dataset.replayId);
    watchBtn.blur();
    return;
  }
  const btn = e.target.closest(".lb-sort-btn");
  if (!btn || !btn.dataset.sort) return;
  toggleLeaderboardSort(btn.dataset.sort);
  btn.blur();
});

btnLbRefresh.addEventListener("click", () => {
  refreshGlobalLeaderboards();
  btnLbRefresh.blur();
});

elUsernameForm.addEventListener("submit", submitUsername);

btnSwitchUser.addEventListener("click", () => {
  openUsernamePrompt();
  btnSwitchUser.blur();
});

btnDevReset.addEventListener("click", () => {
  progress = resetAllProgress(progress.username);
  activeCharacter = getCharacterById(progress.selectedCharacterId);
  activeTrack = getTrackById(progress.selectedTrackId);
  renderMainMenu();
  setGameMenuStep("rider");
  syncTurntableToActiveCharacter(true);
  resetRun({ showHud: false, keepMenuState: true });
  btnDevReset.blur();
});

btnMenu.addEventListener("click", () => {
  openMainMenu();
  btnMenu.blur();
});

btnAudio.addEventListener("click", (e) => {
  e.stopPropagation();
  toggleVolumePopover(hudVolumePopover, btnAudio);
  btnAudio.blur();
});

if (btnAudioMenu) {
  btnAudioMenu.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleVolumePopover(menuVolumePopover, btnAudioMenu);
    btnAudioMenu.blur();
  });
}

for (const slider of [sliderVolumeMenu, sliderVolumeHud]) {
  if (!slider) continue;
  slider.addEventListener("input", () => {
    audio.init();
    const v = Number(slider.value) / 100;
    audio.setVolume(v);
    saveVolume(v);
    updateAudioIcon();
  });
  slider.addEventListener("change", () => {
    slider.blur();
  });
}

for (const muteBtn of [btnMenuMuteToggle, btnHudMuteToggle]) {
  if (!muteBtn) continue;
  muteBtn.addEventListener("click", () => {
    audio.toggleMute();
    saveVolume(audio.getVolume());
    updateAudioIcon();
    muteBtn.blur();
  });
}

document.addEventListener("pointerdown", (e) => {
  if (!isAnyVolumePopoverOpen()) return;
  const target = e.target;
  if (
    (menuAudioWrap && menuAudioWrap.contains(target)) ||
    (hudAudioWrap && hudAudioWrap.contains(target))
  ) {
    return;
  }
  closeVolumePopovers();
});

btnRestart.addEventListener("click", () => {
  audio.init();
  resetRun({ showHud: true, keepMenuState: false });
  btnRestart.blur();
});

btnCrashRestart.addEventListener("click", () => {
  audio.init();
  resetRun({ showHud: true, keepMenuState: false });
  btnCrashRestart.blur();
});

if (btnCrashShare) {
  btnCrashShare.addEventListener("click", () => {
    saveCurrentRunReplay(btnCrashShare, elCrashShareStatus);
    btnCrashShare.blur();
  });
}

btnCrashMenu.addEventListener("click", () => {
  openMainMenu();
  btnCrashMenu.blur();
});

btnPlayAgain.addEventListener("click", () => {
  audio.init();
  resetRun({ showHud: true, keepMenuState: false });
  btnPlayAgain.blur();
});

if (btnFinishShare) {
  btnFinishShare.addEventListener("click", () => {
    saveCurrentRunReplay(btnFinishShare, elFinishShareStatus);
    btnFinishShare.blur();
  });
}

for (const statusEl of [elCrashShareStatus, elFinishShareStatus]) {
  if (!statusEl) continue;
  statusEl.addEventListener("click", (e) => {
    const copyBtn = e.target.closest("[data-copy-saved-id]");
    if (copyBtn && copyBtn.dataset.copySavedId) {
      const id = copyBtn.dataset.copySavedId;
      const url = buildReplayShareUrl(id);
      const title = lastRunMeta
        ? `${lastRunMeta.playerName} on ${lastRunMeta.trackName} — Rhodo Flow MTB`
        : "Rhodo Flow MTB Replay";
      copyOrShareReplayUrl(url, title, null);
      copyBtn.textContent = "Copied!";
      setTimeout(() => {
        copyBtn.textContent = "Copy Link";
      }, 1500);
      copyBtn.blur();
      return;
    }
    const openReplaysBtn = e.target.closest("[data-open-replays]");
    if (openReplaysBtn) {
      openMainMenu();
      setActiveMenuTab("replays");
      openReplaysBtn.blur();
    }
  });
}

btnFinishMenu.addEventListener("click", () => {
  openMainMenu();
  btnFinishMenu.blur();
});

if (btnReplayToggle) {
  btnReplayToggle.addEventListener("click", () => {
    audio.init();
    if (!activeReplayPlayer) return;
    const toggled = activeReplayPlayer.togglePause();
    if (toggled.restarted && activeReplayRecord) {
      startReplayPlayback(activeReplayRecord);
    } else {
      updateReplayHud();
    }
    btnReplayToggle.blur();
  });
}

if (btnReplayRestart) {
  btnReplayRestart.addEventListener("click", () => {
    audio.init();
    if (activeReplayRecord) {
      startReplayPlayback(activeReplayRecord);
    }
    btnReplayRestart.blur();
  });
}

if (btnReplayCopy) {
  btnReplayCopy.addEventListener("click", () => {
    if (activeReplayRecord && activeReplayRecord.id) {
      const url = buildReplayShareUrl(activeReplayRecord.id);
      copyOrShareReplayUrl(
        url,
        `${activeReplayRecord.player_name} — Rhodo Flow MTB Replay`,
        elReplayHudStatus
      );
    }
    btnReplayCopy.blur();
  });
}

if (btnReplayPlay) {
  btnReplayPlay.addEventListener("click", () => {
    clearReplayQueryParam();
    activeReplayPlayer = null;
    activeReplayRecord = null;
    if (!isCharacterUnlocked(progress, activeCharacter.id)) {
      activeCharacter = getCharacterById(progress.selectedCharacterId || CHARACTERS[0].id);
      if (!isCharacterUnlocked(progress, activeCharacter.id)) activeCharacter = CHARACTERS[0];
    }
    if (!isTrackUnlocked(progress, activeTrack.id)) {
      activeTrack = getTrackById(progress.selectedTrackId || TRACKS[0].id);
      if (!isTrackUnlocked(progress, activeTrack.id)) activeTrack = TRACKS[0];
    }
    if (isTouchDevice) {
      enterFullscreenAndLockLandscape();
    }
    requestTiltPermissionAndAttach();
    startRun();
    btnReplayPlay.blur();
  });
}

if (btnReplayMenu) {
  btnReplayMenu.addEventListener("click", () => {
    openMainMenu();
    btnReplayMenu.blur();
  });
}

if (btnReplayLoadingMenu) {
  btnReplayLoadingMenu.addEventListener("click", () => {
    openMainMenu();
    if (!progress.username) openUsernamePrompt();
    btnReplayLoadingMenu.blur();
  });
}

// Animation Loop with Fixed-Timestep Accumulator
let lastTimestamp = performance.now();
let accumulator = 0;

function loop(now) {
  const frameDt = Math.min(0.05, Math.max(0, (now - lastTimestamp) / 1000));
  lastTimestamp = now;
  totalTime += frameDt;

  if (gameState === "menu") {
    accumulator = 0;
    audio.update(frameDt, bike, true);
    if (gameMenuStep === "rider" && tabPanelGame && !tabPanelGame.classList.contains("hidden")) {
      layoutTurntable(now);
    }
  } else if (gameState === "replay" && activeReplayPlayer) {
    accumulator = 0;
    const replayVel = activeReplayPlayer.step(
      frameDt,
      bike,
      {
        onPopup: (x, y, text) => addPopup(x, y, text),
        onConfirm: (levelText, trickText, ptsText, tierClass) =>
          showTrickConfirm({ levelText, trickText, ptsText, tierClass }),
        onScore: (delta) => {
          audio.playTrickChime(delta >= 500);
        },
        onCrash: (x, y) => {
          audio.playCrashSound();
          spawnDirtParticles(x, y, 0, -80, 12, "#6F4E37");
        },
        onFinish: () => {
          spawnFinishBurst(level.finishX, level.finishY);
          audio.playTrickChime(true);
        },
        onBoost: (x, y) => {
          spawnLandingDust(x, y, 0.7);
          audio.playTireCrunchBurst(0.6, "dirt");
        },
      },
      level
    );
    const replayAudioPaused =
      activeReplayPlayer.isPaused() ||
      activeReplayPlayer.isFinished() ||
      (isTouchDevice && isPortraitOrientation());
    audio.update(frameDt, bike, replayAudioPaused);
    // Smooth replay camera tracking using interpolated velocity
    const focusBody = bike.state.crashed ? bike.state.riderTorso : bike.state.frame;
    const velLerp = 1 - Math.exp(-frameDt * 4.5);
    cam.smoothVx += (replayVel.vx - cam.smoothVx) * velLerp;
    cam.smoothVy += (replayVel.vy - cam.smoothVy) * velLerp;
    const speed = Math.hypot(cam.smoothVx, cam.smoothVy);
    const terrainY = level.getTerrainY(focusBody.position.x);
    const altitude = Math.max(0, terrainY - focusBody.position.y - 60);
    const aheadSlope = level.getSlopeAngle(focusBody.position.x + 150);
    const slopeDrop = Math.max(0, Math.sin(aheadSlope) - 0.25) * 215;
    const lookAheadX = bike.state.crashed ? 45 : clamp(185 + cam.smoothVx * 0.36, 130, 440);
    const lookAheadY = bike.state.crashed ? -15 : clamp(cam.smoothVy * 0.22 + 24 + slopeDrop, -45, 290);
    const speedZoomOut = clamp((speed - 230) / 1350, 0, 0.3);
    const altZoomOut = clamp(altitude / 500, 0, 0.24);
    const wideFramed = applyWideVoidCameraFraming(
      focusBody.position.x,
      focusBody.position.x + lookAheadX,
      focusBody.position.y + lookAheadY,
      clamp(1.0 - speedZoomOut - altZoomOut, 0.56, 1.0),
      bike.state.crashed
    );
    const posLerp = 1 - Math.exp(-frameDt * 8.0);
    const zoomLerp = 1 - Math.exp(-frameDt * 3.2);
    cam.x += (wideFramed.targetX - cam.x) * posLerp;
    cam.y += (wideFramed.targetY - cam.y) * posLerp;
    cam.zoom += (wideFramed.targetZoom - cam.zoom) * zoomLerp;

    updateParticlesAndPopups(frameDt);
    updateReplayHud();
  } else if (isTouchDevice && isPortraitOrientation()) {
    accumulator = 0;
    clearAllInputs();
    audio.update(frameDt, bike, true);
  } else {
    accumulator += frameDt;
    while (accumulator >= FIXED_DT) {
      physicsSubstep();
      accumulator -= FIXED_DT;
    }

    bike.syncPoseForRender();
    updateLiveTrickBanner();
    updateCamera(frameDt);
    updateParticlesAndPopups(frameDt);
    audio.update(frameDt, bike, false);
    updateHUD();
  }

  const manualInfo =
    gameState === "riding" &&
    !bike.state.crashed &&
    trickState.manualActive &&
    trickState.manualMode !== "none"
      ? getManualLabelAndPoints()
      : null;
  const manualState = manualInfo
    ? {
        active: true,
        label: `${manualInfo.name} +${manualInfo.points}`,
        tier: manualInfo.tier,
        totalTime: trickState.manualTotalTime,
        minTime: MANUAL_MIN_TIME,
        solidTime: 1.4,
        hugeTime: 2.6,
        maxTime: 3.1,
      }
    : null;

  const compactHud = isTouchDevice || (window.innerWidth <= 960 && window.innerHeight <= 540);

  renderer.render({
    cam,
    level,
    bike,
    particles,
    popups,
    time: totalTime,
    manualState,
    bermHud: getApproachingBermHud(),
    introQuote,
    compactHud,
    trickConfirmActive: trickConfirmTimer > 0,
    thunderstorm: thunderstorm.enabled && thunderstorm.active ? thunderstorm : null,
  });

  requestAnimationFrame(loop);
}

// Expose read-only telemetry helper for debugging/verification
window.__mtbGame = {
  getState: () => ({
    gameState,
    character: activeCharacter.id,
    steezeMult: activeCharacter.steezeMult,
    runs: progress.runs,
    runTimer,
    styleScore,
    x: Math.round(bike.state.frame.position.x),
    y: Math.round(bike.state.frame.position.y),
    speed: Math.round(bike.getSpeed()),
    frontTravel: Number(bike.state.frontTravel.toFixed(3)),
    rearTravel: Number(bike.state.rearTravel.toFixed(3)),
    frontContacts: bike.state.frontContacts,
    rearContacts: bike.state.rearContacts,
    manualMode: trickState.manualMode,
    manualTime: Number(trickState.manualTotalTime.toFixed(3)),
    manualActive: trickState.manualActive,
    slopeAngle: Number(level.getSlopeAngle(bike.state.frame.position.x).toFixed(3)),
    airTrickPhase: bike.state.airTrick.phase,
    airTrickName: bike.state.airTrick.trick ? bike.state.airTrick.trick.name : null,
    airTrickScore: bike.state.airTrick.currentScore,
    airTrickProgress: Number(bike.state.airTrick.progress.toFixed(3)),
    crashed: bike.state.crashed,
    ragdollCount: bike.state.ragdollBodies.length,
    audioInitialized: audio.isInitialized(),
    audioMuted: audio.isMuted(),
    section: level.getSectionAt(bike.state.frame.position.x).name,
    zoom: Number(cam.zoom.toFixed(3)),
    stormActive: thunderstorm.active,
    stormCountdown: Number(thunderstorm.countdown.toFixed(2)),
    stormX: Math.round(thunderstorm.frontX),
  }),
  resetRun,
  openMainMenu,
};

// Boot into Replay Mode if ?replay=<id> is in the URL; otherwise Pisgah Sketchbook Main Menu
applyControlPresetUI();
const bootReplayId = new URLSearchParams(window.location.search).get("replay");
if (bootReplayId && bootReplayId.trim()) {
  openMainMenu();
  updateLeaderboardStatusPill();
  refreshGlobalLeaderboards();
  updateAudioIcon();
  loadAndStartReplayById(bootReplayId.trim());
} else {
  openMainMenu();
  openUsernamePrompt();
  updateLeaderboardStatusPill();
  refreshGlobalLeaderboards();
  updateAudioIcon();
}
requestAnimationFrame(loop);
