// Full-Suspension MTB Physics, Active Kinematics & Articulated Rider / Ragdoll Rig
// Uses Matter.js multi-body rigid-body + spring-damper constraints at 120 Hz fixed timestep.

import { COLLISION_CAT } from "./level.js";
import { CHARACTERS } from "./characters.js";

const { Bodies, Body, Composite, Constraint, Vector } = window.Matter;

export const BIKE_DIMS = {
  wheelRadius: 26,
  // Frame local attachment points (origin near center of front triangle)
  bb: { x: -10, y: 18 },
  seatCollar: { x: -24, y: -18 },
  saddle: { x: -27, y: -22 },
  headTop: { x: 31, y: -22 },
  headBottom: { x: 37, y: -6 },
  handlebar: { x: 37, y: -33 },
  frameShockMount: { x: 18, y: -6 },
  // 65-degree slack enduro head angle (pointing down-forward along fork)
  forkAxis: { x: Math.cos(1.1345), y: Math.sin(1.1345) }, // ~ (0.4226, 0.9063)
  forkMinLen: 19, // bottom-out
  forkRestLen: 46, // full extension
  forkMaxLen: 48, // top-out
  // Swingarm local points (origin at swingarm COM; pivot at +24, -6 relative to COM)
  swingarmLength: 48,
  swingarmDrop: 14,
  swingarmRocker: { x: -8, y: -22 }, // relative to BB pivot
  swingarmMinAngle: -0.09, // top-out
  swingarmMaxAngle: 0.56, // bottom-out (~26px rear wheel travel)
};

// Modular Freestyle Air Trick Registry (hold E while airborne to extend & escalate points)
export const AIR_TRICKS = [
  {
    id: "whip",
    name: "Whip",
    label: "WHIP",
    basePoints: 200,
    holdRate: 300,
    bailReason: "Landed sideways in a Whip!",
  },
  {
    id: "tabletop",
    name: "Tabletop",
    label: "TABLETOP",
    basePoints: 200,
    holdRate: 300,
    bailReason: "Landed flat in a Tabletop!",
  },
  {
    id: "superman",
    name: "Superman",
    label: "SUPERMAN",
    basePoints: 300,
    holdRate: 320,
    bailReason: "Didn't get feet back from a Superman!",
  },
  {
    id: "no-hander",
    name: "Suicide No-Hander",
    label: "NO-HANDER",
    basePoints: 300,
    holdRate: 320,
    bailReason: "Landed with hands off the bars!",
  },
  {
    id: "no-footer",
    name: "No-Footer",
    label: "NO-FOOTER",
    basePoints: 250,
    holdRate: 300,
    bailReason: "Missed the pedals on a No-Footer!",
  },
];

const TRICK_WINDUP_SEC = 0.1;
const TRICK_RECOVER_SEC = 0.18;
// Diminishing point scale for chaining multiple Q/E air tricks in a single jump (unlimited tricks, no score inflation)
const AIR_TRICK_CHAIN_DECAY = [1.0, 0.55, 0.25, 0.1];

export const AIR_TRICK_TIERS = [
  { id: "weak", label: "WEAK SAUCE", minHold: 0.0, scoreMult: 0.45, ampScale: 0.58, color: "#3A5A40" },
  { id: "solid", label: "SOLID", minHold: 0.3, scoreMult: 1.75, ampScale: 0.88, color: "#C68B59" },
  { id: "huge", label: "HUGE", minHold: 0.68, scoreMult: 2.9, ampScale: 1.24, color: "#A63D2D" },
];

export function getTrickTierForHold(effectiveHoldTime) {
  let chosen = AIR_TRICK_TIERS[0];
  for (let i = 0; i < AIR_TRICK_TIERS.length; i++) {
    if (effectiveHoldTime >= AIR_TRICK_TIERS[i].minHold) {
      chosen = AIR_TRICK_TIERS[i];
    }
  }
  return chosen;
}

function lerpVal(a, b, t) {
  return a + (b - a) * t;
}

function lerpPt(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function easeOutQuad(t) {
  const c = clamp(t, 0, 1);
  return 1 - (1 - c) * (1 - c);
}

function wrapAngle(a) {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

// Convert frame-local coordinates to world space
export function localToWorld(body, localPt) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return {
    x: body.position.x + localPt.x * c - localPt.y * s,
    y: body.position.y + localPt.x * s + localPt.y * c,
  };
}

// 2-bone analytical IK in 2D (bendDir = +1 or -1 for knee/elbow bend direction)
export function solve2BoneIK(root, target, l1, l2, bendDir = 1) {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const dist = Math.max(0.001, Math.min(l1 + l2 - 0.5, Math.hypot(dx, dy)));
  const baseAngle = Math.atan2(dy, dx);
  const cosAngle = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const offset = Math.acos(cosAngle) * bendDir;
  const jointAngle = baseAngle + offset;
  return {
    x: root.x + Math.cos(jointAngle) * l1,
    y: root.y + Math.sin(jointAngle) * l1,
  };
}

export function createBike(world, spawnX, rawSpawnY, character = CHARACTERS[0], opts = {}) {
  const phys = character.physics;
  const vis = character.visuals || {};
  const riderScale = vis.riderScale || 1.0;
  const torsoHalfH = 15 * riderScale;
  const headRadius = 11.5 * (0.82 + 0.18 * riderScale);
  const hardImpactCrashSpeed = opts.hardImpactCrashSpeed || 0;
  const hardImpactCrashReason =
    opts.hardImpactCrashReason || "Overshot the steep chute! Brake before the drop-in!";
  const dims = {
    ...BIKE_DIMS,
    ...(phys.dimsOverrides || {}),
    forkAxis: { x: Math.cos(phys.headAngleRad), y: Math.sin(phys.headAngleRad) },
    forkRestLen: phys.forkRestLen,
    forkMinLen: phys.forkMinLen,
    forkMaxLen: phys.forkMaxLen,
    swingarmMinAngle: phys.swingarmMinAngle ?? BIKE_DIMS.swingarmMinAngle,
    swingarmMaxAngle: phys.swingarmMaxAngle,
    isHardtail: Boolean(phys.isHardtail),
  };
  const rearWheelDrop = dims.bb.y + dims.swingarmDrop + dims.wheelRadius;
  const frontWheelDrop = dims.headBottom.y + dims.forkRestLen * dims.forkAxis.y + dims.wheelRadius;
  const maxWheelDrop = Math.max(rearWheelDrop, frontWheelDrop);
  const spawnY = rawSpawnY + (62 - maxWheelDrop);

  const bikeGroup = -1;
  const bikeFilter = {
    group: bikeGroup,
    category: COLLISION_CAT.BIKE,
    mask: COLLISION_CAT.TERRAIN,
  };
  const riderFilter = {
    group: bikeGroup,
    category: COLLISION_CAT.RIDER,
    mask: COLLISION_CAT.TERRAIN,
  };

  // 1. Main Front Triangle Frame
  const frame = Bodies.rectangle(spawnX, spawnY, dims.isHardtail ? 52 : 64, dims.isHardtail ? 26 : 34, {
    density: 0.0024,
    friction: 0.4,
    frictionAir: 0.00055 * phys.airDragMult,
    restitution: 0.06,
    collisionFilter: { ...bikeFilter },
    label: "bike-frame",
  });

  // 2. Pivoted Rear Swingarm / Chainstay Triangle
  const bbWorld = { x: spawnX + dims.bb.x, y: spawnY + dims.bb.y };
  const rearAxleInit = {
    x: bbWorld.x - dims.swingarmLength,
    y: bbWorld.y + dims.swingarmDrop,
  };
  const swingarmCenter = {
    x: (bbWorld.x + rearAxleInit.x) * 0.5,
    y: (bbWorld.y + rearAxleInit.y) * 0.5,
  };
  const swingarm = Bodies.rectangle(
    swingarmCenter.x,
    swingarmCenter.y,
    Math.max(36, dims.swingarmLength + 2),
    14,
    {
      density: 0.0016,
      friction: 0.35,
      frictionAir: 0.0005 * phys.airDragMult,
      restitution: 0.05,
      collisionFilter: { ...bikeFilter },
      label: "bike-swingarm",
    }
  );

  // Local offsets on swingarm relative to swingarmCenter
  const swingPivotLocal = {
    x: bbWorld.x - swingarmCenter.x,
    y: bbWorld.y - swingarmCenter.y,
  };
  const swingAxleLocal = {
    x: rearAxleInit.x - swingarmCenter.x,
    y: rearAxleInit.y - swingarmCenter.y,
  };
  const swingRockerLocal = {
    x: bbWorld.x + dims.swingarmRocker.x - swingarmCenter.x,
    y: bbWorld.y + dims.swingarmRocker.y - swingarmCenter.y,
  };

  // 3. Telescoping Front Fork Lower Assembly
  const crownInit = {
    x: spawnX + dims.headBottom.x,
    y: spawnY + dims.headBottom.y,
  };
  const frontAxleInit = {
    x: crownInit.x + dims.forkAxis.x * dims.forkRestLen,
    y: crownInit.y + dims.forkAxis.y * dims.forkRestLen,
  };
  const forkLower = Bodies.circle(frontAxleInit.x, frontAxleInit.y, 10, {
    density: 0.0022,
    friction: 0.3,
    frictionAir: 0.0005 * phys.airDragMult,
    restitution: 0.05,
    collisionFilter: { ...bikeFilter },
    label: "bike-fork-lower",
  });

  // 4. Front & Rear MTB Wheels (grippy knobby tires, low rolling drag & zero low-speed stick-slip)
  const wheelOpts = {
    density: 0.0024,
    friction: 0.88,
    frictionStatic: 0.5,
    frictionAir: 0.00035 * phys.airDragMult,
    restitution: 0.04,
    slop: 0.05,
    collisionFilter: { ...bikeFilter },
  };
  const rearWheel = Bodies.circle(rearAxleInit.x, rearAxleInit.y, dims.wheelRadius, {
    ...wheelOpts,
    label: "wheel-rear",
  });
  const frontWheel = Bodies.circle(frontAxleInit.x, frontAxleInit.y, dims.wheelRadius, {
    ...wheelOpts,
    label: "wheel-front",
  });

  // 5. Bike Suspension & Pivot Constraints
  // Main swingarm pivot pin (revolute joint)
  const mainPivot = Constraint.create({
    bodyA: frame,
    pointA: { ...dims.bb },
    bodyB: swingarm,
    pointB: { ...swingPivotLocal },
    length: 0,
    stiffness: 1,
    damping: 0.05,
    label: "pivot-swingarm",
  });

  // Rear wheel axle pin
  const rearAxlePin = Constraint.create({
    bodyA: swingarm,
    pointA: { ...swingAxleLocal },
    bodyB: rearWheel,
    pointB: { x: 0, y: 0 },
    length: 0,
    stiffness: 1,
    damping: 0.001,
    label: "axle-rear",
  });

  // Front wheel axle pin
  const frontAxlePin = Constraint.create({
    bodyA: forkLower,
    pointA: { x: 0, y: 0 },
    bodyB: frontWheel,
    pointB: { x: 0, y: 0 },
    length: 0,
    stiffness: 1,
    damping: 0.001,
    label: "axle-front",
  });

  // Rear Coil/Air Shock spring-damper constraint between front triangle & swingarm rocker
  const shockFramePt = localToWorld(frame, dims.frameShockMount);
  const shockRockerPt = localToWorld(swingarm, swingRockerLocal);
  const shockRestLen = Vector.magnitude(Vector.sub(shockFramePt, shockRockerPt));
  const rearShock = Constraint.create({
    bodyA: frame,
    pointA: { ...dims.frameShockMount },
    bodyB: swingarm,
    pointB: { ...swingRockerLocal },
    length: shockRestLen,
    stiffness: dims.isHardtail ? 0.95 : 0.085,
    damping: dims.isHardtail ? 0.35 : 0.16,
    label: "rear-shock",
  });

  // Front Telescoping Fork spring-damper constraint along head-tube axis
  const frontForkSpring = Constraint.create({
    bodyA: frame,
    pointA: { ...dims.headBottom },
    bodyB: forkLower,
    pointB: { x: 0, y: 0 },
    length: dims.forkRestLen,
    stiffness: 0.068,
    damping: 0.14,
    label: "front-fork-spring",
  });

  // 6. Articulated Rider Core Bodies (Real collision bodies tracked to frame via Attack Position rig)
  const riderTorso = Bodies.rectangle(
    spawnX + dims.bb.x - 3 * riderScale,
    spawnY + dims.bb.y - 66 * riderScale,
    16 * clamp(riderScale, 0.8, 1.08),
    32 * riderScale,
    {
      angle: 0.5,
      density: 0.0012,
      friction: 0.6,
      frictionAir: 0.0012 * phys.airDragMult,
      restitution: 0.15,
      collisionFilter: { ...riderFilter },
      label: "rider-torso",
    }
  );

  const riderHead = Bodies.circle(
    spawnX + dims.bb.x + 15 * riderScale,
    spawnY + dims.bb.y - 93 * riderScale,
    headRadius,
    {
      density: 0.0009,
      friction: 0.6,
      frictionAir: 0.0012 * phys.airDragMult,
      restitution: 0.25,
      collisionFilter: { ...riderFilter },
      label: "rider-head",
    }
  );

  const bikeBodies = [frame, swingarm, forkLower, rearWheel, frontWheel];
  const riderBodies = [riderTorso, riderHead];
  const bikeConstraints = [mainPivot, rearAxlePin, frontAxlePin, rearShock, frontForkSpring];

  Composite.add(world, [
    ...bikeBodies,
    ...riderBodies,
    ...bikeConstraints,
  ]);

  // Dynamic state & telemetry
  const state = {
    world,
    character,
    dims,
    riderScale,
    torsoHalfH,
    frame,
    swingarm,
    forkLower,
    rearWheel,
    frontWheel,
    riderTorso,
    riderHead,
    swingPivotLocal,
    swingAxleLocal,
    swingRockerLocal,
    shockRestLen,
    bikeBodies,
    riderBodies,
    bikeConstraints,
    ragdollBodies: [],
    ragdollConstraints: [],

    // Ground & contact telemetry (updated by collision events)
    rearContacts: 0,
    frontContacts: 0,
    rearSurface: "dirt",
    frontSurface: "dirt",
    rearNormal: { x: 0, y: -1 },
    frontNormal: { x: 0, y: -1 },
    airTime: 0,
    lastAirTime: 0,
    lastLandingImpact: 0,
    frameGrounded: false,

    // Active suspension telemetry (0 = extended, 1 = bottomed out)
    frontTravel: 0,
    rearTravel: 0,
    prevFrontTravel: 0,
    prevRearTravel: 0,
    frontCompressVel: 0,
    rearCompressVel: 0,
    bottomOutPulse: 0,

    // Controls & trick state
    pedalAngle: 0,
    isPedaling: false,
    isBraking: false,
    isSkidding: false,
    onLeaves: false,
    hopBufferTimer: 0,
    groundCoyoteTimer: 0,
    lipCoyoteTimer: 0,
    hopCooldown: 0,
    hopVisualTimer: 0,
    prevHopHeld: false,
    lipBoostPulse: false,
    airTrick: {
      phase: "idle", // 'idle' | 'windup' | 'holding' | 'recovering'
      trick: null,
      tier: AIR_TRICK_TIERS[0],
      lastTrickId: null,
      progress: 0, // 0 = neutral stance, 1 = full hold progression
      amplitude: 0, // visual amplitude driven by active tier (Weak ~0.58, Solid ~0.88, Huge ~1.24)
      holdTime: 0,
      effectiveHoldTime: 0,
      currentScore: 0,
      prevKeyHeld: false,
      tricksThisJump: 0,
      retriggerCooldown: 0,
      releasedTricks: [],
      completedTricks: [],
    },
    leanAmount: 0, // -1 back, +1 forward
    riderCrouch: 0,
    headLookAngle: 0,

    // Crash / ragdoll state
    crashed: false,
    crashReason: "",
    loopFallCrash: false,
    ragdollTime: 0,
    graceTimer: 0.35, // brief spawn settle grace

    // Cached rider IK pose for renderer & seamless ragdoll spawn
    pose: null,
  };

  // Matter.js 0.20 stores step displacement in .velocity at 120 Hz while setVelocity/setAngularVelocity
  // expect 60 Hz (_baseDelta) units. Always read via getVel/getOmega so read-modify-writes never halve speed!
  const getVel = (b) => Body.getVelocity(b);
  const getOmega = (b) => Body.getAngularVelocity(b);

  // Coordinated multi-body pitch/flip helpers (rotate whole bike assembly around a pivot!)
  const bikeAssembly = [frame, swingarm, forkLower, rearWheel, frontWheel];
  const bikeSpinBodies = [frame, swingarm, forkLower];

  function getAssemblyCOM(bodies) {
    let totalMass = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      totalMass += b.mass;
      cx += b.position.x * b.mass;
      cy += b.position.y * b.mass;
    }
    return { x: cx / totalMass, y: cy / totalMass };
  }

  function rotateAssemblyAroundPivot(bodies, pivot, dOmega, bodiesToSpin) {
    if (Math.abs(dOmega) < 1e-7) return;
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      const rx = b.position.x - pivot.x;
      const ry = b.position.y - pivot.y;
      const v = getVel(b);
      Body.setVelocity(b, {
        x: v.x - dOmega * ry,
        y: v.y + dOmega * rx,
      });
    }
    for (let i = 0; i < bodiesToSpin.length; i++) {
      const b = bodiesToSpin[i];
      Body.setAngularVelocity(b, getOmega(b) + dOmega);
    }
  }

  // Keep standing Attack Position torso & upright forward-looking head locked cleanly to bike
  // through fast 360 flips while still flexing with suspension travel & preloads.
  function updateRiderRig(dt) {
    const hopPop =
      state.hopVisualTimer > 0
        ? Math.sin((state.hopVisualTimer / 0.14) * Math.PI) * 9
        : 0;
    const targetCrouch = clamp(
      (state.frontTravel + state.rearTravel) * 7.5 + hopPop,
      0,
      18
    );
    if (dt > 0) {
      state.riderCrouch += (targetCrouch - state.riderCrouch) * Math.min(1, dt * 18);
    } else {
      state.riderCrouch = targetCrouch;
    }

    const fv = getVel(frame);
    const fw = getOmega(frame);

    // Blend torso posture smoothly into active freestyle air trick (Superman, No-Hander, Tabletop, etc.)
    const trickId = state.airTrick.trick ? state.airTrick.trick.id : null;
    const trickAmt = state.airTrick.amplitude || 0;

    let torsoLocalX = (dims.bb.x - 3) + state.leanAmount * (8 * riderScale);
    let torsoLocalY = dims.bb.y - 66 * riderScale + state.riderCrouch * riderScale;
    let torsoTilt = 0.5 + state.leanAmount * 0.14 + state.riderCrouch * 0.014;

    if (trickAmt > 0.001) {
      if (trickId === "superman") {
        // Horizontal stretched Superman behind the handlebars
        torsoLocalX = lerpVal(torsoLocalX, dims.bb.x - 8 * riderScale, trickAmt);
        torsoLocalY = lerpVal(torsoLocalY, dims.bb.y - 72 * riderScale, trickAmt);
        torsoTilt = lerpVal(torsoTilt, 1.38, trickAmt);
      } else if (trickId === "no-hander") {
        // Tall proud upright Suicide No-Hander stance on the pedals
        torsoLocalX = lerpVal(torsoLocalX, dims.bb.x - 5 * riderScale, trickAmt);
        torsoLocalY = lerpVal(torsoLocalY, dims.bb.y - 76 * riderScale, trickAmt);
        torsoTilt = lerpVal(torsoTilt, 0.1, trickAmt);
      } else if (trickId === "tabletop") {
        // Tucked compact over flattened bike
        torsoLocalX = lerpVal(torsoLocalX, dims.bb.x, trickAmt);
        torsoLocalY = lerpVal(torsoLocalY, dims.bb.y - 58 * riderScale, trickAmt);
        torsoTilt = lerpVal(torsoTilt, 0.72, trickAmt);
      } else if (trickId === "no-footer") {
        // Compact forward-leaning upper body over bars while legs splay out
        torsoLocalX = lerpVal(torsoLocalX, dims.bb.x + 2 * riderScale, trickAmt);
        torsoLocalY = lerpVal(torsoLocalY, dims.bb.y - 68 * riderScale, trickAmt);
        torsoTilt = lerpVal(torsoTilt, 0.62, trickAmt);
      }
    }

    const torsoLocal = { x: torsoLocalX, y: torsoLocalY };
    const torsoWorld = localToWorld(frame, torsoLocal);
    const torsoAngle = frame.angle + torsoTilt;

    Body.setPosition(riderTorso, torsoWorld);
    Body.setAngle(riderTorso, torsoAngle);

    const trx = torsoWorld.x - frame.position.x;
    const try_ = torsoWorld.y - frame.position.y;
    Body.setVelocity(riderTorso, {
      x: fv.x - fw * try_,
      y: fv.y + fw * trx,
    });
    Body.setAngularVelocity(riderTorso, fw);

    // Place head upright above shoulders looking steadily down the trail
    const shoulderWorld = localToWorld(riderTorso, { x: 0, y: -torsoHalfH });
    const fwdX = Math.cos(frame.angle);
    const fwdY = Math.sin(frame.angle);
    const upX = Math.sin(frame.angle);
    const upY = -Math.cos(frame.angle);
    const headWorld = {
      x: shoulderWorld.x + upX * (16 * riderScale) + fwdX * (5 * riderScale),
      y: shoulderWorld.y + upY * (16 * riderScale) + fwdY * (5 * riderScale),
    };

    const fa = wrapAngle(frame.angle);
    const uprightBlend = clamp(Math.cos(fa), 0, 1);
    const steadyForward = clamp(fa * 0.22, -0.22, 0.18);
    state.headLookAngle = fa * (1 - uprightBlend) + steadyForward * uprightBlend;

    Body.setPosition(riderHead, headWorld);
    Body.setAngle(riderHead, state.headLookAngle);

    const hrx = headWorld.x - frame.position.x;
    const hry = headWorld.y - frame.position.y;
    Body.setVelocity(riderHead, {
      x: fv.x - fw * hry,
      y: fv.y + fw * hrx,
    });
    Body.setAngularVelocity(riderHead, fw);
  }

  // Airborne pitch control: fast, responsive 360 frontflips & backflips (scaled per rider Steeze/air agility)
  function applyAirPitch(pitchVal) {
    const pitchScale = phys.airPitchMult || 1.0;
    const AIR_MAX_OMEGA = 0.165 * pitchScale; // ~9.9 rad/s baseline -> full 360 flip in ~0.63s
    const AIR_ACCEL = 0.01 * pitchScale;
    const com = getAssemblyCOM(bikeAssembly);
    const fw = getOmega(frame);
    const mag = Math.abs(pitchVal);
    if (mag > 0.001) {
      const cap = AIR_MAX_OMEGA * mag;
      const dir = Math.sign(pitchVal);
      if (dir * fw > cap) {
        const nextOmega = fw + (dir * cap - fw) * 0.12;
        rotateAssemblyAroundPivot(bikeAssembly, com, nextOmega - fw, bikeSpinBodies);
      } else {
        let nextOmega = clamp(fw + pitchVal * AIR_ACCEL, -AIR_MAX_OMEGA, AIR_MAX_OMEGA);
        if (dir > 0) nextOmega = Math.min(nextOmega, cap);
        else nextOmega = Math.max(nextOmega, -cap);
        rotateAssemblyAroundPivot(bikeAssembly, com, nextOmega - fw, bikeSpinBodies);
      }
    } else {
      rotateAssemblyAroundPivot(bikeAssembly, com, -fw * 0.04, bikeSpinBodies);
    }
  }

  // Ground pitch control: gentle, deliberate Manuals (S) & front-braking Nose Manuals (W)
  function applyGroundPitch(input, pitchVal, slopeAngle, rearGrounded, frontGrounded) {
    const pitchRelSlope = wrapAngle(frame.angle - slopeAngle);
    const fw = getOmega(frame);
    const pitchFwdMag = input.pitchForward ? 1 : Math.max(0, pitchVal);
    const pitchBackMag = input.pitchBack ? 1 : Math.max(0, -pitchVal);

    // W (or strong forward tilt) while grounded engages front-wheel braking (endo / nose manual + speed scrub)
    if ((input.pitchForward || pitchFwdMag > 0.35) && frontGrounded) {
      const brakeOmegaMult = 1 - 0.09 * pitchFwdMag;
      Body.setAngularVelocity(frontWheel, getOmega(frontWheel) * brakeOmegaMult);
      state.isBraking = true;
      const fv = getVel(frame);
      const spd = Math.hypot(fv.x, fv.y);
      if (spd > 1.8) {
        const velDampX = 1 - 0.007 * pitchFwdMag;
        const velDampY = 1 - 0.004 * pitchFwdMag;
        for (let i = 0; i < bikeAssembly.length; i++) {
          const b = bikeAssembly[i];
          const bv = getVel(b);
          Body.setVelocity(b, { x: bv.x * velDampX, y: bv.y * velDampY });
        }
        if (spd > 3.4 && state.frontSurface === "dirt") {
          state.isSkidding = true;
        }
      }
    }

    if (pitchBackMag > 0.05) {
      if (frontGrounded && !rearGrounded) {
        // Feathering S while nose-manualing gently lowers the rear wheel
        rotateAssemblyAroundPivot(bikeAssembly, frontWheel.position, -0.0032 * pitchBackMag, bikeSpinBodies);
      } else {
        // Manual (S / back tilt): smooth PD target balance (~30 deg nose-up) so player doesn't loop out easily
        const pivot = rearGrounded ? rearWheel.position : getAssemblyCOM(bikeAssembly);
        const TARGET_MANUAL = -0.52 * pitchBackMag;
        const GROUND_MAX_OMEGA = 0.042 * pitchBackMag;
        const err = TARGET_MANUAL - pitchRelSlope;
        const desiredOmega = clamp(err * 0.1, -GROUND_MAX_OMEGA, 0.025);
        const maxDelta = 0.0045 * pitchBackMag;
        const dOmega = clamp((desiredOmega - fw) * 0.18, -maxDelta, maxDelta);
        rotateAssemblyAroundPivot(bikeAssembly, pivot, dOmega, bikeSpinBodies);

        if (rearGrounded && !frontGrounded && pitchRelSlope < -0.68) {
          rotateAssemblyAroundPivot(bikeAssembly, pivot, 0.003, bikeSpinBodies);
        }
      }
    } else if (pitchFwdMag > 0.05) {
      if (rearGrounded && !frontGrounded) {
        // Feathering W while manualing gently lowers the front wheel
        rotateAssemblyAroundPivot(bikeAssembly, rearWheel.position, 0.0032 * pitchFwdMag, bikeSpinBodies);
      } else {
        // Nose Manual (W / forward tilt): smooth PD target balance (~27.5 deg nose-down)
        const pivot = frontGrounded ? frontWheel.position : getAssemblyCOM(bikeAssembly);
        const TARGET_NOSE = 0.48 * pitchFwdMag;
        const GROUND_MAX_OMEGA = 0.038 * pitchFwdMag;
        const err = TARGET_NOSE - pitchRelSlope;
        const desiredOmega = clamp(err * 0.1, -0.025, GROUND_MAX_OMEGA);
        const maxDelta = 0.0042 * pitchFwdMag;
        const dOmega = clamp((desiredOmega - fw) * 0.18, -maxDelta, maxDelta);
        rotateAssemblyAroundPivot(bikeAssembly, pivot, dOmega, bikeSpinBodies);

        if (frontGrounded && !rearGrounded && pitchRelSlope > 0.64) {
          rotateAssemblyAroundPivot(bikeAssembly, pivot, -0.003, bikeSpinBodies);
        }
      }
    } else if (rearGrounded !== frontGrounded) {
      // Settle smoothly when neither pitch key nor tilt is active on one wheel
      const pivot = rearGrounded ? rearWheel.position : frontWheel.position;
      rotateAssemblyAroundPivot(bikeAssembly, pivot, -fw * 0.04, bikeSpinBodies);
    }
  }

  // Compute exact rider joint positions in world space (used by renderer + ragdoll transition)
  function computeRidingPose() {
    const hip = localToWorld(riderTorso, { x: 0, y: torsoHalfH });
    const shoulder = localToWorld(riderTorso, { x: 0, y: -torsoHalfH });
    const barGrip = localToWorld(frame, dims.handlebar);

    // Pedals rotate around BB as rear wheel pedals
    const crankR = dims.crankRadius || 11;
    const pAngle = state.pedalAngle;
    const pedalFront = localToWorld(frame, {
      x: dims.bb.x + Math.cos(pAngle) * crankR,
      y: dims.bb.y + Math.sin(pAngle) * crankR,
    });
    const pedalBack = localToWorld(frame, {
      x: dims.bb.x - Math.cos(pAngle) * crankR,
      y: dims.bb.y - Math.sin(pAngle) * crankR,
    });

    const trickId = state.airTrick.trick ? state.airTrick.trick.id : null;
    const trickAmt = state.airTrick.amplitude || 0;

    let hand = barGrip;
    let handBack = barGrip;
    let footFront = pedalFront;
    let footBack = pedalBack;
    let elbowBendDir = 1;
    let kneeFrontBend = -1;
    let kneeBackBend = -1;
    let legL1 = 29 * riderScale;
    let legL2 = 29 * riderScale;
    const armL = dims.isHardtail
      ? 22.5
      : riderScale >= 1
      ? 27 * riderScale + 2.5 * (riderScale - 1) * 10
      : Math.max(26.5, 27 * Math.pow(riderScale, 0.35));
    let showBackArm = false;

    if (trickAmt > 0.001) {
      if (trickId === "superman") {
        // Hands stay locked on grips while both legs kick straight out behind the bike!
        const superFootF = localToWorld(frame, {
          x: dims.bb.x - 79 * riderScale,
          y: dims.bb.y - 60 * riderScale,
        });
        const superFootB = localToWorld(frame, {
          x: dims.bb.x - 73 * riderScale,
          y: dims.bb.y - 51 * riderScale,
        });
        footFront = lerpPt(pedalFront, superFootF, trickAmt);
        footBack = lerpPt(pedalBack, superFootB, trickAmt);
        legL1 = lerpVal(29 * riderScale, 31 * riderScale, trickAmt);
        legL2 = lerpVal(29 * riderScale, 31 * riderScale, trickAmt);
        showBackArm = true;
      } else if (trickId === "no-hander") {
        // Feet stay planted on pedals while BOTH arms fly straight back behind the torso!
        const backHandF = localToWorld(frame, {
          x: dims.bb.x - 48 * riderScale,
          y: dims.bb.y - 74 * riderScale,
        });
        const backHandB = localToWorld(frame, {
          x: dims.bb.x - 42 * riderScale,
          y: dims.bb.y - 64 * riderScale,
        });
        hand = lerpPt(barGrip, backHandF, trickAmt);
        handBack = lerpPt(barGrip, backHandB, trickAmt);
        elbowBendDir = -1;
        showBackArm = true;
      } else if (trickId === "no-footer") {
        // Hands hold bars while both legs kick off pedals and splay wide front & back!
        const splayFront = localToWorld(frame, {
          x: dims.bb.x + 36 * riderScale,
          y: dims.bb.y - 8 * riderScale,
        });
        const splayBack = localToWorld(frame, {
          x: dims.bb.x - 54 * riderScale,
          y: dims.bb.y - 14 * riderScale,
        });
        footFront = lerpPt(pedalFront, splayFront, trickAmt);
        footBack = lerpPt(pedalBack, splayBack, trickAmt);
        kneeBackBend = 1;
      } else if (trickId === "tabletop") {
        // Knees tuck higher over the flattened frame
        const tuckFront = localToWorld(frame, { x: dims.bb.x + 12, y: dims.bb.y - 10 });
        const tuckBack = localToWorld(frame, { x: dims.bb.x - 8, y: dims.bb.y - 8 });
        footFront = lerpPt(pedalFront, tuckFront, trickAmt);
        footBack = lerpPt(pedalBack, tuckBack, trickAmt);
      }
    }

    // Solve 2-bone IK for legs & arms
    const kneeFront = solve2BoneIK(hip, footFront, legL1, legL2, kneeFrontBend);
    const kneeBack = solve2BoneIK(hip, footBack, legL1, legL2, kneeBackBend);
    const elbow = solve2BoneIK(shoulder, hand, armL, armL, elbowBendDir);
    const elbowBack = solve2BoneIK(shoulder, handBack, armL, armL, elbowBendDir);

    state.pose = {
      head: { x: riderHead.position.x, y: riderHead.position.y, angle: state.headLookAngle },
      hip,
      shoulder,
      hand,
      elbow,
      handBack,
      elbowBack,
      showBackArm,
      kneeFront,
      footFront,
      kneeBack,
      footBack,
    };
    return state.pose;
  }

  // Enforce zero-flop telescoping prismatic axis on front fork using equal-and-opposite
  // critically-damped forces (zero net force/torque -> zero low-speed inchworming!).
  function enforceForkPrismatic() {
    const crown = localToWorld(frame, dims.headBottom);
    const ca = Math.cos(frame.angle);
    const sa = Math.sin(frame.angle);
    // World-space fork axis unit vector (down-forward) & perpendicular normal
    const ux = dims.forkAxis.x * ca - dims.forkAxis.y * sa;
    const uy = dims.forkAxis.x * sa + dims.forkAxis.y * ca;
    const nx = -uy;
    const ny = ux;

    const relX = forkLower.position.x - crown.x;
    const relY = forkLower.position.y - crown.y;

    let axial = relX * ux + relY * uy;
    const perp = relX * nx + relY * ny;

    // Relative velocity subtracting rigid-body ω × r so 360 flips experience zero drag
    const fv = getVel(frame);
    const fw = getOmega(frame);
    const lv = getVel(forkLower);
    const rfx = forkLower.position.x - frame.position.x;
    const rfy = forkLower.position.y - frame.position.y;
    const dvx = lv.x - (fv.x - fw * rfy);
    const dvy = lv.y - (fv.y + fw * rfx);
    const perpVel = dvx * nx + dvy * ny;
    const axialVel = dvx * ux + dvy * uy;

    // Critically-damped lateral prismatic guide force (mass-split 12% forkLower / 88% frontWheel)
    const fLat = clamp(-(perp * 0.0045 + perpVel * 0.013), -0.14, 0.14);
    Body.applyForce(forkLower, forkLower.position, { x: nx * fLat * 0.12, y: ny * fLat * 0.12 });
    Body.applyForce(frontWheel, frontWheel.position, { x: nx * fLat * 0.88, y: ny * fLat * 0.88 });
    Body.applyForce(frame, forkLower.position, { x: -nx * fLat, y: -ny * fLat });

    // Extreme crash-only safety clamp so severe impacts can't derail fork stanchions
    if (Math.abs(perp) > 8) {
      const excess = perp - Math.sign(perp) * 8;
      Body.translate(forkLower, { x: -nx * excess * 0.5, y: -ny * excess * 0.5 });
      Body.translate(frontWheel, { x: -nx * excess * 0.5, y: -ny * excess * 0.5 });
    }

    // Axial travel stops (bottom-out & top-out) via equal-and-opposite forces
    let hitBottom = 0;
    if (axial < dims.forkMinLen) {
      const pen = dims.forkMinLen - axial;
      const fAxial = clamp(pen * 0.006 + Math.max(0, -axialVel) * 0.012, 0, 0.14);
      Body.applyForce(forkLower, forkLower.position, { x: ux * fAxial * 0.12, y: uy * fAxial * 0.12 });
      Body.applyForce(frontWheel, frontWheel.position, { x: ux * fAxial * 0.88, y: uy * fAxial * 0.88 });
      Body.applyForce(frame, forkLower.position, { x: -ux * fAxial, y: -uy * fAxial });
      if (axialVel < -0.6) {
        hitBottom = Math.min(1, -axialVel * 0.18);
      }
      axial = dims.forkMinLen;
    } else if (axial > dims.forkMaxLen) {
      const pen = axial - dims.forkMaxLen;
      const fAxial = -clamp(pen * 0.006 + Math.max(0, axialVel) * 0.008, 0, 0.12);
      Body.applyForce(forkLower, forkLower.position, { x: ux * fAxial * 0.12, y: uy * fAxial * 0.12 });
      Body.applyForce(frontWheel, frontWheel.position, { x: ux * fAxial * 0.88, y: uy * fAxial * 0.88 });
      Body.applyForce(frame, forkLower.position, { x: -ux * fAxial, y: -uy * fAxial });
      axial = dims.forkMaxLen;
    }

    Body.setAngle(forkLower, frame.angle);
    Body.setAngularVelocity(forkLower, fw);

    // Normalize travel 0 (extended) .. 1 (bottomed out)
    const range = dims.forkRestLen - dims.forkMinLen;
    state.frontTravel = clamp((dims.forkRestLen - axial) / range, 0, 1);
    return hitBottom;
  }

  // Enforce smooth angular travel stops on rear swingarm (or rigid lock on hardtail DJ)
  function enforceSwingarmLimits() {
    if (dims.isHardtail) {
      Body.setAngle(swingarm, frame.angle);
      Body.setAngularVelocity(swingarm, getOmega(frame));
      state.rearTravel = 0;
      return 0;
    }

    const relAngle = wrapAngle(swingarm.angle - frame.angle);
    let hitBottom = 0;
    const sw = getOmega(swingarm);
    const fw = getOmega(frame);
    const relOmega = sw - fw;

    if (relAngle > dims.swingarmMaxAngle) {
      const excess = relAngle - dims.swingarmMaxAngle;
      const tau = clamp(excess * 0.14 + Math.max(0, relOmega) * 0.18, 0, 0.25);
      swingarm.torque -= tau;
      frame.torque += tau;
      if (relOmega > 0.03) {
        hitBottom = Math.min(1, relOmega * 2.5);
      }
      if (excess > 0.08) {
        Body.setAngle(swingarm, frame.angle + dims.swingarmMaxAngle + 0.08);
      }
    } else if (relAngle < dims.swingarmMinAngle) {
      const excess = dims.swingarmMinAngle - relAngle;
      const tau = clamp(excess * 0.14 + Math.max(0, -relOmega) * 0.18, 0, 0.25);
      swingarm.torque += tau;
      frame.torque -= tau;
      if (excess > 0.08) {
        Body.setAngle(swingarm, frame.angle + dims.swingarmMinAngle - 0.08);
      }
    }

    // Compute normalized rear travel (0 = extended, 1 = bottomed out)
    const clampedRel = clamp(
      wrapAngle(swingarm.angle - frame.angle),
      0,
      dims.swingarmMaxAngle
    );
    state.rearTravel = clampedRel / dims.swingarmMaxAngle;
    return hitBottom;
  }

  // Trigger hilarious floppy ragdoll crash state
  function triggerRagdoll(reason = "Head over handlebars!") {
    if (state.crashed) return false;
    state.crashed = true;
    state.crashReason = reason;
    state.ragdollTime = 0;

    // Make sure pose is fresh
    const pose = computeRidingPose();

    // Move rider torso & head to their own negative group (-2) so they collide with
    // both terrain AND the tumbling bike, without violent limb self-collision
    const ragFilter = {
      group: -2,
      category: COLLISION_CAT.RIDER,
      mask: COLLISION_CAT.TERRAIN | COLLISION_CAT.BIKE,
    };
    riderTorso.collisionFilter = { ...ragFilter };
    riderHead.collisionFilter = { ...ragFilter };
    riderTorso.restitution = 0.32;
    riderHead.restitution = 0.42;

    // Give rider a comical slight pop/tumble velocity
    const rv = getVel(riderTorso);
    const vx = rv.x;
    const vy = rv.y;
    const fw = getOmega(frame);
    Body.setVelocity(riderTorso, { x: vx * 1.05, y: vy - 2.2 });
    Body.setAngularVelocity(riderTorso, fw * 1.3 + (Math.random() - 0.5) * 0.14);
    Body.setVelocity(riderHead, { x: vx * 1.08, y: vy - 2.8 });

    // Re-link neck loosely so head flops hilariously on shoulders
    const floppyNeck = Constraint.create({
      bodyA: riderTorso,
      pointA: { x: 2, y: -(torsoHalfH + 1) },
      bodyB: riderHead,
      pointB: { x: 0, y: headRadius * 0.78 },
      length: 3,
      stiffness: 0.65,
      damping: 0.08,
    });

    // Helper to spawn a capsule/limb segment between points pA and pB
    function makeLimb(pA, pB, thickness, label) {
      const cx = (pA.x + pB.x) * 0.5;
      const cy = (pA.y + pB.y) * 0.5;
      const len = Math.max(12, Math.hypot(pB.x - pA.x, pB.y - pA.y));
      const ang = Math.atan2(pB.y - pA.y, pB.x - pA.x);
      const b = Bodies.rectangle(cx, cy, len, thickness, {
        angle: ang,
        density: 0.0007,
        friction: 0.55,
        frictionAir: 0.006,
        restitution: 0.28,
        collisionFilter: { ...ragFilter },
        label,
      });
      Body.setVelocity(b, {
        x: vx + (Math.random() - 0.5) * 1.6,
        y: vy - 1.5 + (Math.random() - 0.5) * 1.6,
      });
      Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.18);
      return { body: b, halfLen: len * 0.5 };
    }

    function pinJoint(bodyA, pointA, bodyB, pointB) {
      return Constraint.create({
        bodyA,
        pointA,
        bodyB,
        pointB,
        length: 0,
        stiffness: 0.72,
        damping: 0.06,
      });
    }

    // Spawn 2 arms (upper + forearm) and 2 legs (thigh + shin) from exact current trick/riding pose
    const upperArmF = makeLimb(pose.shoulder, pose.elbow, 7, "rag-arm-uf");
    const foreArmF = makeLimb(pose.elbow, pose.hand, 6, "rag-arm-ff");
    const upperArmB = makeLimb(pose.shoulder, pose.elbowBack || pose.elbow, 7, "rag-arm-ub");
    const foreArmB = makeLimb(pose.elbowBack || pose.elbow, pose.handBack || pose.hand, 6, "rag-arm-fb");

    const thighF = makeLimb(pose.hip, pose.kneeFront, 8.5, "rag-leg-tf");
    const shinF = makeLimb(pose.kneeFront, pose.footFront, 7, "rag-leg-sf");
    const thighB = makeLimb(pose.hip, pose.kneeBack, 8.5, "rag-leg-tb");
    const shinB = makeLimb(pose.kneeBack, pose.footBack, 7, "rag-leg-sb");

    const ragBodies = [
      upperArmF.body,
      foreArmF.body,
      upperArmB.body,
      foreArmB.body,
      thighF.body,
      shinF.body,
      thighB.body,
      shinB.body,
    ];

    const ragConstraints = [
      floppyNeck,
      pinJoint(riderTorso, { x: 0, y: -torsoHalfH }, upperArmF.body, { x: -upperArmF.halfLen, y: 0 }),
      pinJoint(upperArmF.body, { x: upperArmF.halfLen, y: 0 }, foreArmF.body, { x: -foreArmF.halfLen, y: 0 }),
      pinJoint(riderTorso, { x: 0, y: -torsoHalfH }, upperArmB.body, { x: -upperArmB.halfLen, y: 0 }),
      pinJoint(upperArmB.body, { x: upperArmB.halfLen, y: 0 }, foreArmB.body, { x: -foreArmB.halfLen, y: 0 }),
      pinJoint(riderTorso, { x: 0, y: torsoHalfH }, thighF.body, { x: -thighF.halfLen, y: 0 }),
      pinJoint(thighF.body, { x: thighF.halfLen, y: 0 }, shinF.body, { x: -shinF.halfLen, y: 0 }),
      pinJoint(riderTorso, { x: 0, y: torsoHalfH }, thighB.body, { x: -thighB.halfLen, y: 0 }),
      pinJoint(thighB.body, { x: thighB.halfLen, y: 0 }, shinB.body, { x: -shinB.halfLen, y: 0 }),
    ];

    state.ragdollBodies = ragBodies;
    state.ragdollConstraints = ragConstraints;
    Composite.add(world, [...ragBodies, ...ragConstraints]);
    return true;
  }

  // Fixed-timestep update called at 120 Hz from main.js
  function step(dt, input, slopeAngle = 0, onJumpLip = false, onLeaves = false, loopCtx = null) {
    state.graceTimer = Math.max(0, state.graceTimer - dt);
    state.lipBoostPulse = false;
    state.prevFrontTravel = state.frontTravel;
    state.prevRearTravel = state.rearTravel;

    // 1. Enforce mechanical suspension geometry (zero-flop fork + swingarm travel stops)
    const frontHit = enforceForkPrismatic();
    const rearHit = enforceSwingarmLimits();

    state.frontCompressVel = (state.frontTravel - state.prevFrontTravel) / dt;
    state.rearCompressVel = (state.rearTravel - state.prevRearTravel) / dt;
    state.bottomOutPulse = Math.max(frontHit, rearHit);

    if (state.crashed) {
      state.ragdollTime += dt;
      state.isPedaling = false;
      state.isBraking = false;
      state.isSkidding = false;
      state.airTrick.progress *= 0.88;
      state.airTrick.amplitude *= 0.88;
      if (state.airTrick.progress < 0.01 && state.airTrick.amplitude < 0.01) {
        state.airTrick.phase = "idle";
        state.airTrick.trick = null;
        state.airTrick.tier = AIR_TRICK_TIERS[0];
        state.airTrick.progress = 0;
        state.airTrick.amplitude = 0;
        state.airTrick.holdTime = 0;
        state.airTrick.effectiveHoldTime = 0;
        state.airTrick.currentScore = 0;
      }
      return;
    }

    const rearGrounded = state.rearContacts > 0;
    const frontGrounded = state.frontContacts > 0;
    const anyGrounded = rearGrounded || frontGrounded;
    const airborne = !anyGrounded;
    if (airborne) {
      state.airTime += dt;
      state.lastAirTime = state.airTime;
    } else {
      state.airTime = 0;
    }
    state.onLeaves = Boolean(onLeaves && anyGrounded);

    // 2. Pedal (D / Right Arrow) & Character Speed Scaling
    state.isPedaling = Boolean(input.pedal);
    const rw = getOmega(rearWheel);
    const fvLoop = getVel(frame);
    let speedForward = fvLoop.x;
    let loopTx = 1;
    let loopTy = 0;
    if (loopCtx) {
      const lTheta = Math.atan2(frame.position.y - loopCtx.cy, frame.position.x - loopCtx.cx);
      loopTx = Math.sin(lTheta);
      loopTy = -Math.cos(lTheta);
      speedForward = fvLoop.x * loopTx + fvLoop.y * loopTy;
    }

    if (input.pedal && rearGrounded) {
      const maxOmega = phys.pedalMaxOmega;
      if (rw < maxOmega) {
        const torqueBoost =
          0.032 * phys.pedalForceMult * (1 - clamp(rw / maxOmega, 0, 0.85));
        Body.setAngularVelocity(rearWheel, rw + torqueBoost);
      }
      const pedalMax = loopCtx ? Math.max(phys.pedalMaxSpeedX, 12.2) : phys.pedalMaxSpeedX;
      if (speedForward < pedalMax) {
        const taper = 1 - clamp(speedForward / pedalMax, 0, 1);
        const fMag = 0.0058 * phys.pedalForceMult * taper;
        Body.applyForce(rearWheel, rearWheel.position, {
          x: loopTx * fMag,
          y: loopTy * fMag,
        });
      }
      state.pedalAngle += 0.16;
    } else if (rearGrounded && rw > 0.04) {
      // Coasting (freehub clicks!): pedals stay level in attack position!
      const targetAngle = 0.05;
      state.pedalAngle += wrapAngle(targetAngle - state.pedalAngle) * 0.08;
    }

    // Speed-gated Loop-de-Loop centripetal grip & chord assist (fail/brake on upper loop -> fall off!)
    let loopGuiding = false;
    if (loopCtx && !state.crashed) {
      const lTheta = Math.atan2(frame.position.y - loopCtx.cy, frame.position.x - loopCtx.cx);
      const rx = Math.cos(lTheta);
      const ry = Math.sin(lTheta);
      const tx = Math.sin(lTheta);
      const ty = -Math.cos(lTheta);
      const fv = getVel(frame);
      const vt = fv.x * tx + fv.y * ty;
      const vr = fv.x * rx + fv.y * ry;
      const minVt = loopCtx.minHoldVt ?? 3.0;
      const isUpperHalf = frame.position.y < loopCtx.cy + loopCtx.r * 0.15;
      const nearLoopSurface = anyGrounded || state.groundCoyoteTimer > 0;

      if (!input.brake && !state.loopFallCrash && nearLoopSurface && vt >= minVt) {
        loopGuiding = true;
        const climbComp = Math.max(0, -ty) * 0.162;
        const speedAssist = vt < 8.5 ? (8.5 - vt) * 0.012 : 0;
        const tBoost = climbComp + speedAssist;
        const rPress = vr < 0.55 ? Math.max(0, -ry) * 0.165 + 0.03 : 0;
        for (let i = 0; i < bikeAssembly.length; i++) {
          const b = bikeAssembly[i];
          const bv = getVel(b);
          Body.setVelocity(b, {
            x: bv.x + tx * tBoost + rx * rPress,
            y: bv.y + ty * tBoost + ry * rPress,
          });
        }
        const targetWheelSpin = Math.max(vt + tBoost, minVt) / dims.wheelRadius;
        if (getOmega(rearWheel) < targetWheelSpin) {
          Body.setAngularVelocity(rearWheel, targetWheelSpin);
        }
        if (getOmega(frontWheel) < targetWheelSpin) {
          Body.setAngularVelocity(frontWheel, targetWheelSpin);
        }
        const rEff = Math.max(120, Math.hypot(frame.position.x - loopCtx.cx, frame.position.y - loopCtx.cy));
        const orbitOmega = -Math.max(vt, minVt) / rEff;
        const targetAng = lTheta - Math.PI * 0.5;
        const dAng = wrapAngle(targetAng - frame.angle);
        const fw = getOmega(frame);
        const desiredOmega = clamp(orbitOmega + dAng * 0.14, -0.22, 0.12);
        const dOmega = clamp((desiredOmega - fw) * 0.3, -0.025, 0.025);
        rotateAssemblyAroundPivot(
          bikeAssembly,
          getAssemblyCOM(bikeAssembly),
          dOmega,
          bikeSpinBodies
        );
      } else if (isUpperHalf && (input.brake || vt < minVt)) {
        state.loopFallCrash = true;
      }
    }

    // High-Speed rider rolling efficiency (XC Kevin & Endurbro carry more downhill coast speed)
    if (
      !loopCtx &&
      phys.coastAssist > 0 &&
      anyGrounded &&
      slopeAngle > 0.06 &&
      speedForward > 1.5 &&
      !input.brake &&
      !((input.pitchForward || (input.tiltPitch || 0) > 0.35) && frontGrounded)
    ) {
      const maxCoast = 16.5 * (phys.pedalMaxSpeedX / 11.2);
      if (speedForward < maxCoast) {
        const taper = 1 - clamp(speedForward / maxCoast, 0, 1);
        const fCoast = phys.coastAssist * Math.sin(slopeAngle) * taper;
        Body.applyForce(frame, frame.position, {
          x: Math.cos(slopeAngle) * fCoast,
          y: Math.sin(slopeAngle) * fCoast,
        });
      }
    }

    // Slippery autumn leaf carpet acceleration on steep chutes (rockets downhill unless braking)
    if (state.onLeaves && slopeAngle > 0.2 && !input.brake) {
      const tx = Math.cos(slopeAngle);
      const ty = Math.sin(slopeAngle);
      const fv = getVel(frame);
      const vtFrame = fv.x * tx + fv.y * ty;
      const maxLeafSpeed = 28.0;
      if (vtFrame < maxLeafSpeed) {
        const boost = 0.068 * Math.sin(slopeAngle) * (1 - clamp(vtFrame / maxLeafSpeed, 0, 1));
        for (let i = 0; i < bikeAssembly.length; i++) {
          const b = bikeAssembly[i];
          const bv = getVel(b);
          Body.setVelocity(b, {
            x: bv.x + tx * boost,
            y: bv.y + ty * boost,
          });
        }
        const targetSpin = (vtFrame + boost) / dims.wheelRadius;
        if (getOmega(rearWheel) < targetSpin) {
          Body.setAngularVelocity(rearWheel, targetSpin);
        }
        if (getOmega(frontWheel) < targetSpin) {
          Body.setAngularVelocity(frontWheel, targetSpin);
        }
      }
    }

    // 3. Brake (A / Left Arrow) — slope-tangential deceleration + dirt skid
    state.isBraking = Boolean(input.brake);
    state.isSkidding = false;
    if (input.brake) {
      Body.setAngularVelocity(rearWheel, getOmega(rearWheel) * 0.91);
      Body.setAngularVelocity(frontWheel, getOmega(frontWheel) * 0.92);
      if (anyGrounded) {
        const tx = Math.cos(slopeAngle);
        const ty = Math.sin(slopeAngle);
        const nx = -ty;
        const ny = tx;
        const fv = getVel(frame);
        const vtFrame = fv.x * tx + fv.y * ty;
        const isExtremeSlope = slopeAngle > 0.92;
        if (vtFrame > 1.4 || isExtremeSlope) {
          for (let i = 0; i < bikeAssembly.length; i++) {
            const b = bikeAssembly[i];
            const bv = getVel(b);
            const vt = bv.x * tx + bv.y * ty;
            const vn = bv.x * nx + bv.y * ny;
            const decel = isExtremeSlope
              ? Math.max(vt * 0.025, 0.078)
              : Math.max(vt * 0.0175, 0.056);
            const newVt = vt > 1.2 ? Math.max(1.2, vt - decel) : vt;
            const newVn = isExtremeSlope ? Math.max(vn, 0.14) : vn;
            Body.setVelocity(b, {
              x: newVt * tx + newVn * nx,
              y: newVt * ty + newVn * ny,
            });
          }
          if (vtFrame > 3.2 && (state.rearSurface === "dirt" || state.frontSurface === "dirt")) {
            state.isSkidding = true;
          }
        }
      }
    }

    // 4. Pitch (Separate ground manual sensitivity vs. fast airborne flip sensitivity)
    const keyPitch = (input.pitchForward ? 1 : 0) - (input.pitchBack ? 1 : 0);
    const pitchVal = keyPitch !== 0 ? keyPitch : clamp(input.tiltPitch || 0, -1, 1);
    state.leanAmount += (pitchVal - state.leanAmount) * 0.14;

    if (!loopGuiding) {
      if (airborne) {
        applyAirPitch(pitchVal);
      } else {
        applyGroundPitch(input, pitchVal, slopeAngle, rearGrounded, frontGrounded);
      }
    }

    // 5. Instant Buffered + Coyote-Time Bunny Hop (Spacebar) with +25% Lip Boost
    state.hopCooldown = Math.max(0, state.hopCooldown - dt);
    state.hopVisualTimer = Math.max(0, state.hopVisualTimer - dt);
    state.groundCoyoteTimer = anyGrounded
      ? 0.12
      : Math.max(0, state.groundCoyoteTimer - dt);
    const risingLip = Boolean(onJumpLip) || (anyGrounded && slopeAngle < -0.055);
    state.lipCoyoteTimer = risingLip
      ? 0.16
      : Math.max(0, state.lipCoyoteTimer - dt);

    const hopHeld = Boolean(input.hop);
    if (hopHeld && !state.prevHopHeld) {
      state.hopBufferTimer = 0.15;
    } else {
      state.hopBufferTimer = Math.max(0, state.hopBufferTimer - dt);
    }
    state.prevHopHeld = hopHeld;

    if (
      state.hopBufferTimer > 0 &&
      state.groundCoyoteTimer > 0 &&
      state.hopCooldown <= 0
    ) {
      const isLipBoost = state.lipCoyoteTimer > 0;
      const FLAT_HOP_VY = -9.2;
      const LIP_VY_MULT = Math.sqrt(1.25); // 1.118034 -> +25% apex height off jump lips
      const hopVy = isLipBoost ? FLAT_HOP_VY * LIP_VY_MULT : FLAT_HOP_VY;

      for (const b of bikeAssembly) {
        const bv = getVel(b);
        const baseUp = Math.min(bv.y, 0);
        const targetVy = isLipBoost
          ? Math.min(baseUp, Math.max(-16.2, baseUp * 0.72 + hopVy))
          : baseUp + hopVy;
        Body.setVelocity(b, {
          x: bv.x + (isLipBoost ? 0.65 : 0.45),
          y: targetVy,
        });
      }

      // Crisp nose-pop torque for clean MTB bunny hop feel
      const fw = getOmega(frame);
      const targetPopOmega = isLipBoost
        ? clamp(fw - 0.048, -0.08, 0.045)
        : clamp(fw - 0.04, -0.07, 0.04);
      rotateAssemblyAroundPivot(
        bikeAssembly,
        getAssemblyCOM(bikeAssembly),
        targetPopOmega - fw,
        bikeSpinBodies
      );

      state.hopBufferTimer = 0;
      state.groundCoyoteTimer = 0;
      state.lipCoyoteTimer = 0;
      state.hopCooldown = 0.18;
      state.hopVisualTimer = 0.14;
      state.lipBoostPulse = isLipBoost;
    }

    // 6. Three-Tier Single-Key Freestyle Air Tricks (Weak / Solid / Huge):
    // Hold E while airborne to extend amplitude & climb tiers; release to recover before landing!
    const at = state.airTrick;
    const trickHeld = Boolean(input.trick);
    const trickSpeed = phys.trickSpeedMult || 1.0;

    if (airborne) {
      const getChainDecay = () => {
        const idx = Math.max(0, at.tricksThisJump - 1);
        return AIR_TRICK_CHAIN_DECAY[Math.min(idx, AIR_TRICK_CHAIN_DECAY.length - 1)];
      };

      const startNewTrick = () => {
        const pool = AIR_TRICKS.filter((t) => t.id !== at.lastTrickId);
        const chosen = pool[Math.floor(Math.random() * pool.length)] || AIR_TRICKS[0];
        at.trick = chosen;
        at.tier = AIR_TRICK_TIERS[0];
        at.lastTrickId = chosen.id;
        at.phase = "windup";
        at.progress = 0;
        at.amplitude = 0;
        at.holdTime = 0;
        at.effectiveHoldTime = 0;
        at.tricksThisJump += 1;
        at.currentScore = Math.max(
          15,
          Math.round(chosen.basePoints * AIR_TRICK_TIERS[0].scoreMult * getChainDecay())
        );
      };
      const queueRelease = () => {
        if (!at.trick) return;
        at.releasedTricks.push({
          name: `${at.tier.label} ${at.trick.label}`,
          trickId: at.trick.id,
          trickName: at.trick.name,
          tierId: at.tier.id,
          tierLabel: at.tier.label,
          color: at.tier.color,
          points: at.currentScore,
        });
      };
      const finalizeRecoveredTrick = () => {
        if (at.trick) {
          at.completedTricks.push({
            name: `${at.tier.label} ${at.trick.label}`,
            trickId: at.trick.id,
            trickName: at.trick.name,
            tierId: at.tier.id,
            tierLabel: at.tier.label,
            color: at.tier.color,
            points: at.currentScore,
            announcedOnRelease: true,
          });
        }
        at.phase = "idle";
        at.trick = null;
        at.tier = AIR_TRICK_TIERS[0];
        at.progress = 0;
        at.amplitude = 0;
        at.holdTime = 0;
        at.effectiveHoldTime = 0;
        at.currentScore = 0;
      };

      if (at.phase === "idle") {
        if (trickHeld && !at.prevKeyHeld) {
          startNewTrick();
        }
      } else if (at.phase === "windup") {
        if (trickHeld) {
          at.progress = Math.min(1, at.progress + (dt * trickSpeed) / TRICK_WINDUP_SEC);
          at.amplitude = easeOutQuad(at.progress) * at.tier.ampScale;
          if (at.progress >= 1) {
            at.phase = "holding";
          }
        } else {
          queueRelease();
          at.phase = "recovering";
        }
      } else if (at.phase === "holding") {
        if (trickHeld) {
          at.progress = 1;
          at.holdTime += dt;
          at.effectiveHoldTime += dt * trickSpeed;
          at.tier = getTrickTierForHold(at.effectiveHoldTime);
          at.amplitude += (at.tier.ampScale - at.amplitude) * Math.min(1, dt * 11);
          at.currentScore = Math.max(
            15,
            Math.round(
              (at.trick.basePoints * at.tier.scoreMult +
                at.holdTime * at.trick.holdRate * at.tier.scoreMult) *
                getChainDecay()
            )
          );
        } else {
          queueRelease();
          at.phase = "recovering";
        }
      } else if (at.phase === "recovering") {
        if (trickHeld && !at.prevKeyHeld) {
          // Allow chaining as many tricks as desired in one jump (with diminishing points!)
          finalizeRecoveredTrick();
          startNewTrick();
        } else {
          at.progress = Math.max(0, at.progress - dt / TRICK_RECOVER_SEC);
          at.amplitude = easeOutQuad(at.progress) * at.tier.ampScale;
          if (at.progress <= 0) {
            finalizeRecoveredTrick();
          }
        }
      }
    } else if (at.phase !== "idle") {
      // Touched down with either wheel while still holding OR mid-recovery -> RAGDOLL CRASH!
      const bailMsg = at.trick ? at.trick.bailReason : "Landed mid-trick!";
      at.releasedTricks = [];
      at.completedTricks = [];
      at.tricksThisJump = 0;
      triggerRagdoll(bailMsg);
    } else {
      at.tricksThisJump = 0;
    }

    at.prevKeyHeld = trickHeld;

    if (state.crashed) {
      return;
    }

    // Keep rider torso & upright forward-looking head synced to bike frame
    updateRiderRig(dt);

    // 7. Check upside-down crash condition while colliding with terrain
    if (state.graceTimer <= 0) {
      if (loopCtx && !state.loopFallCrash) {
        const relLoopAngle = Math.abs(wrapAngle(frame.angle - slopeAngle));
        if (state.frameGrounded && relLoopAngle > 1.98) {
          triggerRagdoll("Over-cooked the landing!");
        }
      } else {
        const normAngle = Math.abs(wrapAngle(frame.angle));
        if (state.frameGrounded && normAngle > 1.98) {
          triggerRagdoll(
            state.loopFallCrash
              ? "Not enough speed for the Loop-de-Loop!"
              : "Over-cooked the landing!"
          );
        }
      }
    }

    computeRidingPose();
  }

  // Reset per-substep contact counts immediately before Engine.update()
  function beginStepContacts() {
    state.rearContacts = 0;
    state.frontContacts = 0;
    state.frameGrounded = false;
  }

  // Called from main.js Matter.js collisionStart (isStart=true) & collisionActive (isStart=false)
  function handleCollision(bodyA, bodyB, collision, isStart = true) {
    const a = bodyA.label;
    const b = bodyB.label;

    const checkPair = (partLabel, terrainBody, sign) => {
      if (!terrainBody.isStatic) return;
      const surface = terrainBody.plugin?.surface || "dirt";
      const normal = {
        x: collision.normal.x * sign,
        y: collision.normal.y * sign,
      };

      if (partLabel === "wheel-rear" || partLabel === "wheel-front") {
        const isRear = partLabel === "wheel-rear";
        const wheelBody = isRear ? rearWheel : frontWheel;
        if (isRear) {
          state.rearContacts++;
          state.rearSurface = surface;
          state.rearNormal = normal;
        } else {
          state.frontContacts++;
          state.frontSurface = surface;
          state.frontNormal = normal;
        }
        if (isStart) {
          const wv = getVel(wheelBody);
          const vn = Math.abs(wv.x * normal.x + wv.y * normal.y);
          // Only register a landing bump on true perpendicular impacts after real airtime or big drops
          if ((state.airTime >= 0.34 || vn >= 8.2) && vn > state.lastLandingImpact) {
            state.lastLandingImpact = vn;
          }
          if (!state.crashed && state.graceTimer <= 0 && state.loopFallCrash && Math.abs(wv.y) > 4.2) {
            triggerRagdoll("Not enough speed for the Loop-de-Loop!");
          } else if (!state.crashed && state.graceTimer <= 0 && hardImpactCrashSpeed > 0 && vn > hardImpactCrashSpeed) {
            triggerRagdoll(hardImpactCrashReason);
          }
        }
      } else if (partLabel === "bike-frame") {
        state.frameGrounded = true;
      } else if (
        !state.crashed &&
        state.graceTimer <= 0 &&
        (partLabel === "rider-head" || partLabel === "rider-torso")
      ) {
        triggerRagdoll(
          state.loopFallCrash
            ? "Not enough speed for the Loop-de-Loop!"
            : partLabel === "rider-head"
            ? "Helmet met Pisgah granite!"
            : "Over the bars into the ferns!"
        );
      }
    };

    checkPair(a, bodyB, 1);
    checkPair(b, bodyA, -1);
  }

  function getSpeed() {
    const v = getVel(frame);
    return Math.hypot(v.x, v.y) * 60; // true px/s (getVelocity returns 1/60s normalized units)
  }

  function applyBermCatch(maxExitSpeedPxSec) {
    const curSpd = getSpeed();
    if (curSpd > maxExitSpeedPxSec && curSpd > 1) {
      const ratio = maxExitSpeedPxSec / curSpd;
      for (let i = 0; i < bikeAssembly.length; i++) {
        const b = bikeAssembly[i];
        const bv = getVel(b);
        Body.setVelocity(b, {
          x: bv.x * ratio,
          y: Math.min(bv.y * ratio, Math.max(bv.y, 0.2)),
        });
      }
      Body.setAngularVelocity(rearWheel, getOmega(rearWheel) * 0.72);
      Body.setAngularVelocity(frontWheel, getOmega(frontWheel) * 0.72);
    }
  }

  function applyLaunchBoost(targetVx, targetVy) {
    const fv = getVel(frame);
    const dvx = Math.max(0, targetVx - fv.x);
    const dvy = Math.min(0, targetVy - fv.y);
    const allBodies = [...bikeAssembly, riderTorso, riderHead];
    for (let i = 0; i < allBodies.length; i++) {
      const b = allBodies[i];
      const bv = getVel(b);
      Body.setVelocity(b, { x: bv.x + dvx, y: bv.y + dvy });
    }
    const minWheelOmega = targetVx / dims.wheelRadius;
    Body.setAngularVelocity(rearWheel, Math.max(getOmega(rearWheel), minWheelOmega));
    Body.setAngularVelocity(frontWheel, Math.max(getOmega(frontWheel), minWheelOmega));
  }

  function syncPoseForRender() {
    if (!state.crashed) {
      updateRiderRig(0);
      computeRidingPose();
    }
  }

  // Initial pose
  updateRiderRig(0);
  computeRidingPose();

  return {
    state,
    step,
    triggerRagdoll,
    beginStepContacts,
    handleCollision,
    handleCollisionStart: (a, b, c) => handleCollision(a, b, c, true),
    getSpeed,
    applyBermCatch,
    applyLaunchBoost,
    computeRidingPose,
    syncPoseForRender,
  };
}
