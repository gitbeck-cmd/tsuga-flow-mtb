// Playable Riders, Track Registry & Sketchbook Mini-Preview SVGs
// Modular definitions for Pisgah Sketchbook MTB

export const CHARACTERS = [
  {
    id: "bent-creek-dad",
    name: "Neighborhood Dad Tom",
    shortName: "Tom",
    crownLabel: "KOM",
    unlockRuns: 0,
    bikeName: "Trek Slash: Fox Factory Everything",
    tagline: "Steady mid-travel trail dad energy.",
    quote: "Hurry up! I got to pick up my kid from daycare.",
    speedLabel: "3/5",
    speedLevel: 3, // 1..5
    steezeLabel: "3/5",
    steezeLevel: 3, // 1..5
    steezeMult: 1.25,
    physics: {
      airDragMult: 0.65,
      pedalForceMult: 1.18,
      pedalMaxOmega: 0.58,
      pedalMaxSpeedX: 12.8,
      coastAssist: 0.0011,
      airPitchMult: 1.0,
      trickSpeedMult: 1.0,
      headAngleRad: 1.1345, // 65 deg classic trail
      forkRestLen: 46,
      forkMinLen: 19,
      forkMaxLen: 48,
      swingarmMaxAngle: 0.56,
    },
    visuals: {
      riderScale: 1.12,
      helmetStyle: "open-face",
      helmetColor: "#C68B59",
      jerseyColor: "#3A5A40",
      shortsColor: "#6F4E37",
      torsoWidth: 12.5,
      torsoFillWidth: 7.5,
      shortsWidth: 5.0,
      kneePads: false,
      frameAccent: "#3A5A40",
      frameWidth: 6.2,
      stanchionColor: "#C68B59",
      stanchionHi: "#E3B486",
      stanchionWidth: 4.6,
      goldSeatpost: true,
      lowerWidth: 9.2,
      tireWidth: 4.6,
      knobLen: 1.8,
      shockStyle: "coil",
      isEbike: false,
      isMullet: false,
    },
  },
  {
    id: "bike-lane-kara",
    name: "Bike Lane Kara",
    shortName: "Kara",
    crownLabel: "QOM",
    unlockRuns: 0,
    bikeName: "Skittles: taste the rainbow",
    tagline: "Urban advocate by day, downhill Swiftie by dusk.",
    quote: "Clearing tabletops, then clearing the city council agenda.",
    speedLabel: "3/5",
    speedLevel: 3, // 1..5
    steezeLabel: "3/5",
    steezeLevel: 3, // 1..5
    steezeMult: 1.25,
    physics: {
      airDragMult: 0.65,
      pedalForceMult: 1.18,
      pedalMaxOmega: 0.58,
      pedalMaxSpeedX: 12.8,
      coastAssist: 0.0011,
      airPitchMult: 1.0,
      trickSpeedMult: 1.0,
      headAngleRad: 1.1345, // 65 deg classic trail
      forkRestLen: 44,
      forkMinLen: 19,
      forkMaxLen: 46,
      swingarmMaxAngle: 0.54,
      dimsOverrides: {
        headTop: { x: 28, y: -20 },
        headBottom: { x: 34, y: -5 },
        handlebar: { x: 33, y: -30 },
      },
    },
    visuals: {
      riderScale: 0.86,
      helmetStyle: "open-face",
      helmetColor: "#E64980",
      hasPonytail: true,
      jerseyColor: "#2C3E50",
      shortsColor: "#4A5568",
      torsoWidth: 11.4,
      torsoFillWidth: 6.8,
      shortsWidth: 4.5,
      kneePads: false,
      frameAccent: "#2EE63B",
      frameWidth: 6.2,
      stanchionColor: "#C68B59",
      stanchionHi: "#E3B486",
      stanchionWidth: 4.4,
      lowerWidth: 8.8,
      tireWidth: 4.4,
      knobLen: 1.7,
      shockStyle: "air",
      isEbike: false,
      isMullet: false,
      isDirtJumper: false,
    },
  },
  {
    id: "xc-kevin",
    name: "XC Kevin",
    shortName: "Kevin",
    crownLabel: "KOM",
    unlockRuns: 2,
    bikeName: "S-works Epic: 32in wheels, 20.69lbs",
    tagline: "Aero lycra rocket built for Strava KOMs.",
    quote: "STRAVA, OUT OF MY WAY",
    speedLabel: "4/5",
    speedLevel: 4, // 1..5
    steezeLabel: "2/5",
    steezeLevel: 2, // 1..5
    steezeMult: 1.0,
    physics: {
      airDragMult: 0.45,
      pedalForceMult: 1.38,
      pedalMaxOmega: 0.68,
      pedalMaxSpeedX: 14.6,
      coastAssist: 0.002,
      airPitchMult: 0.94,
      trickSpeedMult: 0.92,
      headAngleRad: 1.1956, // 68.5 deg snappy XC geometry
      forkRestLen: 39,
      forkMinLen: 21,
      forkMaxLen: 41,
      swingarmMaxAngle: 0.44,
    },
    visuals: {
      riderScale: 1.0,
      helmetStyle: "aero",
      helmetColor: "#DCE3E6",
      jerseyColor: "#2F5D7C",
      shortsColor: "#252525",
      torsoWidth: 10.2,
      torsoFillWidth: 6.0,
      shortsWidth: 3.2,
      kneePads: false,
      frameAccent: "#2F5D7C",
      frameWidth: 4.9,
      stanchionColor: "#B3B8BC",
      stanchionHi: "#E5E9EC",
      stanchionWidth: 3.6,
      lowerWidth: 7.6,
      tireWidth: 3.6,
      knobLen: 1.1,
      shockStyle: "air",
      isEbike: false,
      isMullet: false,
    },
  },
  {
    id: "multi-sport-court",
    name: "Multi-sport Court",
    shortName: "Court",
    crownLabel: "QOM",
    unlockRuns: 2,
    bikeName: "Stumpjumper: SWAT box contents - chalk & carabiners",
    tagline: "Back to back State Champ - sending bikes, crags, and whitewater.",
    quote: "Is this a rock garden or a V4 boulder problem?",
    speedLabel: "4/5",
    speedLevel: 4, // 1..5
    steezeLabel: "2/5",
    steezeLevel: 2, // 1..5
    steezeMult: 1.0,
    physics: {
      airDragMult: 0.45,
      pedalForceMult: 1.38,
      pedalMaxOmega: 0.68,
      pedalMaxSpeedX: 14.6,
      coastAssist: 0.002,
      airPitchMult: 0.94,
      trickSpeedMult: 0.92,
      headAngleRad: 1.1345,
      forkRestLen: 46,
      forkMinLen: 19,
      forkMaxLen: 48,
      swingarmMaxAngle: 0.56,
    },
    visuals: {
      riderScale: 1.0,
      helmetStyle: "climbing",
      helmetColor: "#4A86B8",
      hasPonytail: true,
      ponytailColor: "#4A3222",
      hasClimbingRope: true,
      hasRaftPaddle: true,
      hasSwatBox: true,
      jerseyColor: "#B85D3B",
      shortsColor: "#3D4F4A",
      torsoWidth: 12.0,
      torsoFillWidth: 7.2,
      shortsWidth: 4.8,
      kneePads: false,
      frameAccent: "#4A6D5C",
      frameWidth: 6.2,
      stanchionColor: "#C68B59",
      stanchionHi: "#E3B486",
      stanchionWidth: 4.6,
      goldSeatpost: true,
      lowerWidth: 9.2,
      tireWidth: 4.6,
      knobLen: 1.8,
      shockStyle: "air",
      isEbike: false,
      isMullet: false,
      isDirtJumper: false,
    },
  },
  {
    id: "ebike-steve",
    name: "eBike Brian",
    shortName: "Brian",
    crownLabel: "KOM",
    unlockRuns: 4,
    bikeName: "Amflow PX Pro: Jailbroken 60mph",
    tagline: "Full-power DJI torque & zero trail etiquette.",
    quote: "Who needs cardio when you got torque?",
    speedLabel: "5/5",
    speedLevel: 5, // 1..5
    steezeLabel: "1/5",
    steezeLevel: 1, // 1..5
    steezeMult: 0.75,
    physics: {
      airDragMult: 0.28,
      pedalForceMult: 1.65,
      pedalMaxOmega: 0.78,
      pedalMaxSpeedX: 16.5,
      coastAssist: 0.0028, // Maximum motor-assisted downhill speed
      airPitchMult: 0.86,
      trickSpeedMult: 0.84,
      headAngleRad: 1.1257, // 64.5 deg all-mountain e-MTB
      forkRestLen: 48,
      forkMinLen: 19,
      forkMaxLen: 50,
      swingarmMaxAngle: 0.58,
    },
    visuals: {
      riderScale: 1.0,
      helmetStyle: "open-face",
      helmetColor: "#2B7A78",
      jerseyColor: "#343A40",
      shortsColor: "#5C5346",
      torsoWidth: 13.4,
      torsoFillWidth: 8.2,
      shortsWidth: 5.5,
      kneePads: false,
      frameAccent: "#2B7A78",
      frameWidth: 6.8,
      stanchionColor: "#D1944E",
      stanchionHi: "#F2C98A",
      stanchionWidth: 4.9,
      lowerWidth: 9.8,
      tireWidth: 5.2,
      knobLen: 2.2,
      shockStyle: "air",
      isEbike: true,
      isMullet: false,
    },
  },
  {
    id: "endurbro",
    name: "Endurbro Dennis",
    shortName: "Dennis",
    crownLabel: "KOM",
    unlockRuns: 4,
    bikeName: "2016 Santa Cruz Nomad: Clapped",
    tagline: "Slack 170mm sled & maximum steeze.",
    quote: "Don't DuPont Pisgah.",
    speedLabel: "1/5",
    speedLevel: 1, // 1..5
    steezeLabel: "5/5",
    steezeLevel: 5, // 1..5
    steezeMult: 1.75,
    physics: {
      airDragMult: 1.05,
      pedalForceMult: 0.88,
      pedalMaxOmega: 0.45,
      pedalMaxSpeedX: 10.2,
      coastAssist: 0.0,
      airPitchMult: 1.12,
      trickSpeedMult: 1.16,
      headAngleRad: 1.0996, // 63 deg slack long-travel enduro
      forkRestLen: 52,
      forkMinLen: 18,
      forkMaxLen: 54,
      swingarmMaxAngle: 0.62,
    },
    visuals: {
      riderScale: 1.0,
      helmetStyle: "full-face",
      helmetColor: "#3D423E",
      jerseyColor: "#8A5A3B",
      shortsColor: "#3A443C",
      torsoWidth: 14.4,
      torsoFillWidth: 9.0,
      shortsWidth: 6.2,
      kneePads: true,
      frameAccent: "#B37444",
      frameWidth: 7.4,
      stanchionColor: "#D1944E",
      stanchionHi: "#F2C98A",
      stanchionWidth: 5.4,
      lowerWidth: 10.6,
      tireWidth: 5.5,
      knobLen: 2.5,
      shockStyle: "coil-piggyback",
      isEbike: false,
      isMullet: true,
    },
  },
  {
    id: "grom-greta",
    name: "Grom Greta",
    shortName: "Greta",
    crownLabel: "QOM",
    unlockRuns: 8,
    bikeName: "Transition: PBJ",
    tagline: "Pint sized prodigy with an annual Kanuga pass",
    quote: "Hold my fruit snacks, I'm hitting the big line.",
    speedLabel: "5/5",
    speedLevel: 5, // 1..5
    steezeLabel: "5/5",
    steezeLevel: 5, // 1..5
    steezeMult: 1.75,
    physics: {
      airDragMult: 0.28,
      pedalForceMult: 1.65,
      pedalMaxOmega: 0.96, // scaled for compact 21px DJ wheels
      pedalMaxSpeedX: 16.5,
      coastAssist: 0.0028,
      airPitchMult: 1.12,
      trickSpeedMult: 1.16,
      headAngleRad: 1.2043, // 69 deg snappy dirt-jumper geometry
      forkRestLen: 35,
      forkMinLen: 18,
      forkMaxLen: 37,
      swingarmMinAngle: -0.02,
      swingarmMaxAngle: 0.03,
      isHardtail: true,
      dimsOverrides: {
        wheelRadius: 21,
        bb: { x: -8, y: 15 },
        seatCollar: { x: -20, y: -9 },
        saddle: { x: -21, y: -12 },
        headTop: { x: 24, y: -16 },
        headBottom: { x: 28, y: -4 },
        handlebar: { x: 28, y: -25 },
        crankRadius: 8.5,
        swingarmLength: 39,
        swingarmDrop: 12,
      },
    },
    visuals: {
      riderScale: 0.72,
      helmetStyle: "dj-bucket",
      helmetColor: "#E09F3E",
      hasPonytail: true,
      ponytailColor: "#C78D44",
      jerseyColor: "#7A3E65",
      shortsColor: "#333842",
      torsoWidth: 10.6,
      torsoFillWidth: 6.4,
      shortsWidth: 4.4,
      kneePads: true,
      frameAccent: "#D9822B",
      frameWidth: 5.8,
      stanchionColor: "#C68B59",
      stanchionHi: "#F2C98A",
      stanchionWidth: 4.2,
      lowerWidth: 8.4,
      tireWidth: 4.4,
      knobLen: 1.0,
      shockStyle: "none",
      isEbike: false,
      isMullet: false,
      isDirtJumper: true,
    },
  },
];

export const TRACKS = [
  {
    id: "basmati-peak-ridge",
    name: "Jasmine Pinnacle Ridge",
    subtitle: "Classic Gnarflow",
    difficulty: "blue",
    difficultyLabel: "Blue Trail (Intermediate)",
    unlockRuns: 0,
    unlocked: true,
    badge: "Unlocked",
  },
  {
    id: "blueslick",
    name: "Blueslick",
    subtitle: "Jumps, Rock Gardens & Big Tabletops",
    difficulty: "blue",
    difficultyLabel: "Blue Trail (Intermediate)",
    unlockRuns: 0,
    unlocked: true,
    badge: "Unlocked",
  },
  {
    id: "soamer-limpson",
    name: "Soamer Limpson",
    subtitle: "Short & Steep · Gap Jump, Brake-Check Chutes & Catch Berms",
    difficulty: "black",
    difficultyLabel: "Black Diamond (Advanced)",
    unlockRuns: 0,
    unlocked: true,
    badge: "Unlocked",
  },
  {
    id: "frontdoor",
    name: "Frontdoor",
    subtitle: "Steep, rocky, and relentless — check your speed before the roll.",
    difficulty: "double-black",
    difficultyLabel: "Double Black Diamond (Expert)",
    unlockRuns: 0,
    unlocked: true,
    badge: "Unlocked",
  },
  {
    id: "rampage",
    name: "Brown Border Collie Rampage",
    subtitle: "Red rock, wooden senders, and bottomless canyon gaps. Don't come up short.",
    difficulty: "double-black",
    difficultyLabel: "Double Black Diamond (Expert)",
    unlockRuns: 0,
    unlocked: true,
    badge: "Unlocked",
  },
];

export function getCharacterById(id) {
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
}

export function getTrackById(id) {
  return TRACKS.find((t) => t.id === id) || TRACKS[0];
}

// Stylized angled 3/4-profile bike silhouette rendered behind the fighter on each player card
export function getAngledBikeBackdropSvg(char) {
  const v = char.visuals;
  const isXC = char.id === "xc-kevin";
  const isEnduro = char.id === "endurbro";
  const isEbike = Boolean(v.isEbike);
  const isDJ = Boolean(v.isDirtJumper);
  const isKara = char.id === "bike-lane-kara";
  const hasSwat = Boolean(v.hasSwatBox);

  // Wheel sizing (Greta has compact DJ wheels; Endurbro has Mullet 29" front / 27.5" rear); planted flush on y=100
  const rearR = isDJ ? 14.5 : isEnduro ? 17.5 : isXC || isEbike ? 19.0 : 18.5;
  const frontR = isDJ ? 14.5 : isEnduro ? 20.5 : isXC || isEbike ? 19.0 : 18.5;
  const rearRx = rearR * 0.88;
  const frontRx = frontR * 0.88;

  const rearCx = isDJ ? 88 : 82;
  const rearCy = 100 - rearR;
  const frontCx = isDJ ? 152 : isXC ? 156 : isEnduro ? 162 : 158;
  const frontCy = 100 - frontR;

  // True collinear fork + head tube along exact head angle unit vector u = (-cos(ha), -sin(ha))
  const ha = isDJ
    ? (69 * Math.PI) / 180
    : isXC
    ? (68 * Math.PI) / 180
    : isEnduro
    ? (63 * Math.PI) / 180
    : isEbike
    ? (64.5 * Math.PI) / 180
    : (65.5 * Math.PI) / 180;
  const ux = -Math.cos(ha);
  const uy = -Math.sin(ha);
  const px = -uy; // perpendicular for fork crown & wiper collar
  const py = ux;

  const lowerLen = isDJ ? 17 : isXC ? 19 : isEnduro ? 23 : 21;
  const forkLen = isDJ ? 31 : isXC ? 36 : isEnduro ? 43 : isEbike ? 40 : 39;
  const headTubeLen = isDJ ? 8 : isXC ? 9 : 10;

  const lowerTopX = frontCx + ux * lowerLen;
  const lowerTopY = frontCy + uy * lowerLen;
  const headBotX = frontCx + ux * forkLen;
  const headBotY = frontCy + uy * forkLen;
  const headTopX = headBotX + ux * headTubeLen;
  const headTopY = headBotY + uy * headTubeLen;
  const stemTopX = headTopX + ux * 4.2;
  const stemTopY = headTopY + uy * 4.2;

  // Frame triangle geometry (compact low-slung DJ hardtail vs. ~74 deg MTB)
  const bbX = isDJ ? 115 : 112;
  const bbY = isDJ ? 87 : 84;
  const seatTopX = isDJ ? 107 : isXC ? 104 : 102;
  const seatTopY = isDJ ? 67 : isXC ? 52 : 53;

  // Dropper post (or slammed DJ post) collinear with seat tube axis
  const stDx = seatTopX - bbX;
  const stDy = seatTopY - bbY;
  const stLen = Math.hypot(stDx, stDy);
  const postLen = isDJ ? 3.2 : 8.5;
  const saddleX = seatTopX + (stDx / stLen) * postLen;
  const saddleY = seatTopY + (stDy / stLen) * postLen;

  const lerpPt = (ax, ay, bx, by, t) => ({
    x: ax + (bx - ax) * t,
    y: ay + (by - ay) * t,
  });

  // Rear triangle & suspension shock (Dirt Jumper is a pure hardtail — straight seatstay, zero shock)
  const rockerPivot = lerpPt(bbX, bbY, seatTopX, seatTopY, 0.68);
  let shockSvg = "";
  if (isDJ) {
    shockSvg = "";
  } else if (isXC) {
    // S-Works Epic: clean top-tube-mounted inline air shock anchored between rocker & top tube
    const shockFront = lerpPt(seatTopX, seatTopY, headTopX, headTopY, 0.44);
    const shockRear = { x: rockerPivot.x + 2, y: rockerPivot.y - 4 };
    const shockMid = lerpPt(shockRear.x, shockRear.y, shockFront.x, shockFront.y, 0.56);
    shockSvg = `
      <line x1="${rockerPivot.x.toFixed(1)}" y1="${rockerPivot.y.toFixed(1)}" x2="${shockRear.x.toFixed(1)}" y2="${shockRear.y.toFixed(1)}" stroke="#1E1E1E" stroke-width="2.4" stroke-linecap="round"/>
      <line x1="${shockRear.x.toFixed(1)}" y1="${shockRear.y.toFixed(1)}" x2="${shockFront.x.toFixed(1)}" y2="${shockFront.y.toFixed(1)}" stroke="#8C8A82" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="${shockMid.x.toFixed(1)}" y1="${shockMid.y.toFixed(1)}" x2="${shockFront.x.toFixed(1)}" y2="${shockFront.y.toFixed(1)}" stroke="#1E1E1E" stroke-width="4.2" stroke-linecap="round"/>
      <circle cx="${shockRear.x.toFixed(1)}" cy="${shockRear.y.toFixed(1)}" r="1.8" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="1.1"/>
      <circle cx="${shockFront.x.toFixed(1)}" cy="${shockFront.y.toFixed(1)}" r="1.8" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="1.1"/>
    `;
  } else {
    // Trail / Enduro / Amflow: modern linkage shock anchored cleanly between seat-tube rocker & lower downtube
    const shockTop = { x: rockerPivot.x + 7.5, y: rockerPivot.y - 1.5 };
    const shockBot = lerpPt(bbX, bbY, headBotX, headBotY, 0.24);
    const sx = shockBot.x - shockTop.x;
    const sy = shockBot.y - shockTop.y;
    const sLen = Math.max(8, Math.hypot(sx, sy));
    const sux = sx / sLen;
    const suy = sy / sLen;
    const spx = -suy;
    const spy = sux;

    let bodyDetail = "";
    if (v.shockStyle === "air") {
      bodyDetail = `<line x1="${(shockTop.x + sux * 2).toFixed(1)}" y1="${(shockTop.y + suy * 2).toFixed(1)}" x2="${(shockTop.x + sux * sLen * 0.62).toFixed(1)}" y2="${(shockTop.y + suy * sLen * 0.62).toFixed(1)}" stroke="#1E1E1E" stroke-width="4.4" stroke-linecap="round"/>`;
    } else {
      // Zig-zag coil spring tight around shock shaft
      const cStart = 4;
      const cEnd = sLen - 3;
      const coils = 5;
      let pts = `${(shockTop.x + sux * cStart).toFixed(1)},${(shockTop.y + suy * cStart).toFixed(1)}`;
      for (let i = 0; i < coils; i++) {
        const d1 = cStart + ((cEnd - cStart) * (i + 0.25)) / coils;
        const d2 = cStart + ((cEnd - cStart) * (i + 0.75)) / coils;
        pts += ` ${(shockTop.x + sux * d1 + spx * 2.5).toFixed(1)},${(shockTop.y + suy * d1 + spy * 2.5).toFixed(1)}`;
        pts += ` ${(shockTop.x + sux * d2 - spx * 2.5).toFixed(1)},${(shockTop.y + suy * d2 - spy * 2.5).toFixed(1)}`;
      }
      pts += ` ${(shockTop.x + sux * cEnd).toFixed(1)},${(shockTop.y + suy * cEnd).toFixed(1)}`;
      bodyDetail = `
        <polyline points="${pts}" fill="none" stroke="${v.stanchionColor}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
        ${v.shockStyle === "coil-piggyback" ? `<circle cx="${(shockTop.x + spx * 3.5).toFixed(1)}" cy="${(shockTop.y + spy * 3.5).toFixed(1)}" r="2.6" fill="#1E1E1E"/>` : ""}
      `;
    }

    shockSvg = `
      <line x1="${rockerPivot.x.toFixed(1)}" y1="${rockerPivot.y.toFixed(1)}" x2="${shockTop.x.toFixed(1)}" y2="${shockTop.y.toFixed(1)}" stroke="#1E1E1E" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="${shockTop.x.toFixed(1)}" y1="${shockTop.y.toFixed(1)}" x2="${shockBot.x.toFixed(1)}" y2="${shockBot.y.toFixed(1)}" stroke="#8C8A82" stroke-width="2.6" stroke-linecap="round"/>
      ${bodyDetail}
      <circle cx="${shockTop.x.toFixed(1)}" cy="${shockTop.y.toFixed(1)}" r="1.8" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="1.1"/>
      <circle cx="${shockBot.x.toFixed(1)}" cy="${shockBot.y.toFixed(1)}" r="1.8" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="1.1"/>
    `;
  }

  const tireW = isXC ? 2.6 : isEnduro || isEbike ? 3.8 : 3.2;
  const rearStayTarget = isDJ ? { x: seatTopX, y: seatTopY } : rockerPivot;

  // Amflow integrated-battery downtube & mid-drive motor casing
  const ebikeDetail = isEbike
    ? `<line x1="${bbX}" y1="${bbY}" x2="${headBotX.toFixed(1)}" y2="${headBotY.toFixed(1)}" stroke="#1E1E1E" stroke-width="8.2" stroke-linecap="round"/>
       <line x1="${(bbX + 3).toFixed(1)}" y1="${(bbY - 2.5).toFixed(1)}" x2="${(headBotX - 2).toFixed(1)}" y2="${(headBotY + 2).toFixed(1)}" stroke="${v.frameAccent}" stroke-width="3.0" stroke-linecap="round"/>
       <ellipse cx="${bbX}" cy="${bbY}" rx="9.2" ry="6.8" fill="#2A2E30" stroke="#1E1E1E" stroke-width="1.7"/>
       <path d="M126 67 L123 71.5 L126.5 71.5 L124 76" fill="none" stroke="${v.stanchionHi}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`
    : "";

  const swatDetail = hasSwat
    ? `<line x1="${(bbX + 8).toFixed(1)}" y1="${(bbY - 6).toFixed(1)}" x2="${(headBotX - 10).toFixed(1)}" y2="${(headBotY + 8).toFixed(1)}" stroke="#E6B84D" stroke-width="2.1" stroke-dasharray="4 3" stroke-linecap="round"/>`
    : "";

  const fullPaintFrame = isKara || isDJ
    ? `<path d="M${bbX} ${bbY} L${headBotX.toFixed(1)} ${headBotY.toFixed(1)} L${headTopX.toFixed(1)} ${headTopY.toFixed(1)} L${seatTopX} ${seatTopY} Z" fill="none" stroke="${v.frameAccent}" stroke-width="${isKara ? 2.4 : 2.1}" stroke-linejoin="round"/>`
    : `<line x1="${headTopX.toFixed(1)}" y1="${headTopY.toFixed(1)}" x2="${seatTopX}" y2="${seatTopY}" stroke="${v.frameAccent}" stroke-width="2.1" stroke-linecap="round"/>`;

  return `
    <g class="card-bike-backdrop">
      <!-- Angled Rear & Front Wheels (upright 3/4 ellipses flush on ground y=100) -->
      <g transform="translate(${rearCx}, ${rearCy})">
        <ellipse cx="0" cy="0" rx="${rearRx.toFixed(1)}" ry="${rearR.toFixed(1)}" fill="none" stroke="#1E1E1E" stroke-width="${tireW}"/>
        <ellipse cx="0" cy="0" rx="${(rearRx - 3.0).toFixed(1)}" ry="${(rearR - 3.0).toFixed(1)}" fill="none" stroke="rgba(30,30,30,0.45)" stroke-width="1.1"/>
        <line x1="0" y1="${(-rearR + 3).toFixed(1)}" x2="0" y2="${(rearR - 3).toFixed(1)}" stroke="rgba(30,30,30,0.28)" stroke-width="1"/>
        <line x1="${(-rearRx + 3).toFixed(1)}" y1="0" x2="${(rearRx - 3).toFixed(1)}" y2="0" stroke="rgba(30,30,30,0.28)" stroke-width="1"/>
        <circle cx="0" cy="0" r="${isDJ ? 2.8 : 3.4}" fill="${v.stanchionColor}" stroke="#1E1E1E" stroke-width="1.2"/>
      </g>
      <g transform="translate(${frontCx}, ${frontCy})">
        <ellipse cx="0" cy="0" rx="${frontRx.toFixed(1)}" ry="${frontR.toFixed(1)}" fill="none" stroke="#1E1E1E" stroke-width="${tireW}"/>
        <ellipse cx="0" cy="0" rx="${(frontRx - 3.0).toFixed(1)}" ry="${(frontR - 3.0).toFixed(1)}" fill="none" stroke="rgba(30,30,30,0.45)" stroke-width="1.1"/>
        <line x1="0" y1="${(-frontR + 3).toFixed(1)}" x2="0" y2="${(frontR - 3).toFixed(1)}" stroke="rgba(30,30,30,0.28)" stroke-width="1"/>
        <line x1="${(-frontRx + 3).toFixed(1)}" y1="0" x2="${(frontRx - 3).toFixed(1)}" y2="0" stroke="rgba(30,30,30,0.28)" stroke-width="1"/>
        <circle cx="0" cy="0" r="${isDJ ? 2.8 : 3.4}" fill="${v.stanchionColor}" stroke="#1E1E1E" stroke-width="1.2"/>
      </g>

      <!-- Rear Triangle / Swingarm (hardtail straight seatstay on DJ, suspension shock otherwise) -->
      <path d="M${bbX} ${bbY} L${rearCx} ${rearCy} L${rearStayTarget.x.toFixed(1)} ${rearStayTarget.y.toFixed(1)}" fill="none" stroke="#1E1E1E" stroke-width="${isDJ ? 3.2 : 2.7}" stroke-linejoin="round" stroke-linecap="round"/>
      ${isKara || isDJ ? `<path d="M${bbX} ${bbY} L${rearCx} ${rearCy} L${rearStayTarget.x.toFixed(1)} ${rearStayTarget.y.toFixed(1)}" fill="none" stroke="${v.frameAccent}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>` : ""}
      ${shockSvg}

      <!-- Laser-Straight Collinear Telescoping Front Fork -->
      <line x1="${headBotX.toFixed(1)}" y1="${headBotY.toFixed(1)}" x2="${lowerTopX.toFixed(1)}" y2="${lowerTopY.toFixed(1)}" stroke="#1E1E1E" stroke-width="${isXC || isDJ ? 4.4 : 5.4}" stroke-linecap="round"/>
      <line x1="${headBotX.toFixed(1)}" y1="${headBotY.toFixed(1)}" x2="${lowerTopX.toFixed(1)}" y2="${lowerTopY.toFixed(1)}" stroke="${v.stanchionColor}" stroke-width="${isXC || isDJ ? 2.5 : 3.2}" stroke-linecap="round"/>
      <line x1="${lowerTopX.toFixed(1)}" y1="${lowerTopY.toFixed(1)}" x2="${frontCx}" y2="${frontCy}" stroke="#1E1E1E" stroke-width="${isXC || isDJ ? 4.2 : 5.5}" stroke-linecap="round"/>
      <line x1="${(lowerTopX - px * 3.6).toFixed(1)}" y1="${(lowerTopY - py * 3.6).toFixed(1)}" x2="${(lowerTopX + px * 3.6).toFixed(1)}" y2="${(lowerTopY + py * 3.6).toFixed(1)}" stroke="#1E1E1E" stroke-width="2.1" stroke-linecap="round"/>
      <line x1="${(headBotX - px * 3.4).toFixed(1)}" y1="${(headBotY - py * 3.4).toFixed(1)}" x2="${(headBotX + px * 3.4).toFixed(1)}" y2="${(headBotY + py * 3.4).toFixed(1)}" stroke="#1E1E1E" stroke-width="2.6" stroke-linecap="round"/>

      <!-- Main Frame Triangle -->
      ${ebikeDetail}
      <path d="M${bbX} ${bbY} L${headBotX.toFixed(1)} ${headBotY.toFixed(1)} L${headTopX.toFixed(1)} ${headTopY.toFixed(1)} L${seatTopX} ${seatTopY} Z" fill="none" stroke="#1E1E1E" stroke-width="${isXC ? 3.1 : isEnduro ? 4.5 : isKara ? 4.4 : 3.8}" stroke-linejoin="round"/>
      ${fullPaintFrame}
      ${swatDetail}

      <!-- Dropper Post, Saddle & Stem/Handlebar -->
      ${
        v.goldSeatpost
          ? `<line x1="${seatTopX}" y1="${seatTopY}" x2="${saddleX.toFixed(1)}" y2="${saddleY.toFixed(1)}" stroke="#1E1E1E" stroke-width="4.2" stroke-linecap="round"/>
      <line x1="${seatTopX}" y1="${seatTopY}" x2="${saddleX.toFixed(1)}" y2="${saddleY.toFixed(1)}" stroke="${v.stanchionColor}" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="${seatTopX}" y1="${seatTopY}" x2="${saddleX.toFixed(1)}" y2="${saddleY.toFixed(1)}" stroke="${v.stanchionHi}" stroke-width="0.9" stroke-linecap="round"/>`
          : `<line x1="${seatTopX}" y1="${seatTopY}" x2="${saddleX.toFixed(1)}" y2="${saddleY.toFixed(1)}" stroke="#1E1E1E" stroke-width="2.5" stroke-linecap="round"/>`
      }
      <line x1="${(saddleX - (isDJ ? 5.5 : 6.5)).toFixed(1)}" y1="${saddleY.toFixed(1)}" x2="${(saddleX + (isDJ ? 5.5 : 6.5)).toFixed(1)}" y2="${(saddleY - 0.8).toFixed(1)}" stroke="#1E1E1E" stroke-width="3.2" stroke-linecap="round"/>
      <line x1="${headTopX.toFixed(1)}" y1="${headTopY.toFixed(1)}" x2="${stemTopX.toFixed(1)}" y2="${stemTopY.toFixed(1)}" stroke="#1E1E1E" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M${(stemTopX - 7).toFixed(1)} ${(stemTopY - 2.5).toFixed(1)} Q${stemTopX.toFixed(1)} ${stemTopY.toFixed(1)} ${(stemTopX + 10).toFixed(1)} ${(stemTopY + 1.5).toFixed(1)}" fill="none" stroke="#1E1E1E" stroke-width="2.7" stroke-linecap="round"/>
    </g>
  `;
}

// Hand-drawn animated fighting-game style character portrait + angled bike backdrop
export function getCharacterPreviewSvg(
  char,
  { showGroundLine = true, displayWidth = 184, displayHeight = 114 } = {}
) {
  const v = char.visuals;
  const isXC = char.id === "xc-kevin";
  const isEnduro = char.id === "endurbro";
  const isEbike = char.id === "ebike-steve";
  const isKara = char.id === "bike-lane-kara";
  const isCourt = char.id === "multi-sport-court";
  const isGreta = char.id === "grom-greta";
  const fighterCls = isXC
    ? "fighter-xc"
    : isEnduro
    ? "fighter-enduro"
    : isEbike
    ? "fighter-ebike"
    : isKara
    ? "fighter-kara"
    : isCourt
    ? "fighter-court"
    : isGreta
    ? "fighter-greta"
    : "fighter-dad";

  const scaleX = isGreta ? 0.74 : isKara ? 0.87 : char.id === "bent-creek-dad" ? 1.04 : 1.0;
  const scaleY = isGreta ? 0.72 : isKara ? 0.86 : char.id === "bent-creek-dad" ? 1.11 : 1.0;

  let headSvg = "";
  let torsoSvg = "";
  let legsSvg = "";
  let backArmSvg = "";
  let frontArmSvg = "";
  let backGearSvg = "";

  // Fighter anchored consistently around center x=56, ground y=102 inside viewBox 0 0 184 114
  if (isXC) {
    // XC Kevin: lean coiled racer stance, visorless aero helmet, fitted zip jersey, bib shorts, tall white socks
    headSvg = `
      <g class="fighter-head">
        <line x1="56" y1="42" x2="57" y2="36" stroke="#1E1E1E" stroke-width="4" stroke-linecap="round"/>
        <circle cx="58" cy="29" r="8.2" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="2.1"/>
        <path d="M55 26.5 L67.5 25.5 L66 30.2 L57.5 30.4 Z" fill="#1E1E1E"/>
        <line x1="58" y1="27.5" x2="64" y2="27" stroke="#DCE3E6" stroke-width="1" stroke-linecap="round"/>
        <path d="M58 33.5 L63 33" stroke="#1E1E1E" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M47 27 Q57 15 69 24.5 L65 27.5 L49 28 Z" fill="${v.helmetColor}" stroke="#1E1E1E" stroke-width="2" stroke-linejoin="round"/>
        <line x1="52" y1="21.5" x2="60" y2="21.2" stroke="#1E1E1E" stroke-width="1.3" stroke-linecap="round"/>
        <line x1="54" y1="24" x2="63" y2="23.8" stroke="#1E1E1E" stroke-width="1.2" stroke-linecap="round"/>
      </g>
    `;
    legsSvg = `
      <g class="fighter-legs">
        <path d="M59 67 L67 82 L68 99" fill="none" stroke="#1E1E1E" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M59 67 L64 76" fill="none" stroke="${v.shortsColor}" stroke-width="5.6" stroke-linecap="round"/>
        <line x1="67" y1="87" x2="68" y2="97" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M66 99 L75 99 L74 102 L65 102 Z" fill="#1E1E1E"/>
        <path d="M52 67 L46 82 L45 99" fill="none" stroke="#1E1E1E" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M52 67 L48 77" fill="none" stroke="${v.shortsColor}" stroke-width="5.8" stroke-linecap="round"/>
        <line x1="46" y1="87" x2="45" y2="97" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M43 99 L53 99 L52 102 L42 102 Z" fill="#1E1E1E"/>
      </g>
    `;
    backArmSvg = `
      <g class="fighter-arm-back">
        <path d="M61 45 L70 53 L75 45" fill="none" stroke="#1E1E1E" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M61 45 L66 49.5" fill="none" stroke="${v.jerseyColor}" stroke-width="4.8" stroke-linecap="round"/>
        <circle cx="75.5" cy="44.5" r="3.1" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="1.7"/>
      </g>
    `;
    torsoSvg = `
      <path d="M49 43 L63 43 L61 68 L50 68 Z" fill="${v.jerseyColor}" stroke="#1E1E1E" stroke-width="2.1" stroke-linejoin="round"/>
      <line x1="58" y1="44" x2="58" y2="63" stroke="#DCE3E6" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M50 63 L61 63 L61 69 L50 69 Z" fill="${v.shortsColor}" stroke="#1E1E1E" stroke-width="1.8"/>
    `;
    frontArmSvg = `
      <g class="fighter-arm-front">
        <path d="M50 46 L44 57 L57 58" fill="none" stroke="#1E1E1E" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M50 46 L47 51.5" fill="none" stroke="${v.jerseyColor}" stroke-width="5.2" stroke-linecap="round"/>
        <circle cx="58" cy="58" r="3.3" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="1.8"/>
      </g>
    `;
  } else if (isEnduro) {
    // Endurbro: wide aggressive brawler stance, full-face helmet + bronze goggles, loose 3/4 jersey, knee pads
    headSvg = `
      <g class="fighter-head">
        <line x1="56" y1="42" x2="56" y2="36" stroke="#1E1E1E" stroke-width="5" stroke-linecap="round"/>
        <circle cx="57" cy="28" r="9.4" fill="${v.helmetColor}" stroke="#1E1E1E" stroke-width="2.2"/>
        <path d="M60 19.5 L74 21 L64 24 Z" fill="#1E1E1E"/>
        <path d="M58 29.5 L69 31 L65 36.5 L55 35 Z" fill="${v.helmetColor}" stroke="#1E1E1E" stroke-width="2" stroke-linejoin="round"/>
        <rect x="57.5" y="24" width="9" height="4.8" rx="1.2" fill="#C68B59" stroke="#1E1E1E" stroke-width="1.5"/>
        <line x1="48" y1="26.5" x2="57.5" y2="26.5" stroke="#1E1E1E" stroke-width="2"/>
      </g>
    `;
    legsSvg = `
      <g class="fighter-legs">
        <path d="M62 67 L71 82 L73 99" fill="none" stroke="#1E1E1E" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M62 67 L68 78" fill="none" stroke="${v.shortsColor}" stroke-width="8.5" stroke-linecap="round"/>
        <circle cx="71" cy="82" r="3.6" fill="#1E1E1E"/>
        <path d="M70 98 L81 98 L80 102 L69 102 Z" fill="#1E1E1E"/>
        <path d="M50 67 L40 82 L39 99" fill="none" stroke="#1E1E1E" stroke-width="6.6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M50 67 L44 78" fill="none" stroke="${v.shortsColor}" stroke-width="8.8" stroke-linecap="round"/>
        <circle cx="40" cy="82" r="3.8" fill="#1E1E1E"/>
        <path d="M36 98 L47 98 L46 102 L35 102 Z" fill="#1E1E1E"/>
      </g>
    `;
    backArmSvg = `
      <g class="fighter-arm-back">
        <path d="M62 45 L73 51 L78 40" fill="none" stroke="#1E1E1E" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M62 45 L69 49" fill="none" stroke="${v.jerseyColor}" stroke-width="6.6" stroke-linecap="round"/>
        <circle cx="78.5" cy="39.5" r="3.6" fill="${v.stanchionColor}" stroke="#1E1E1E" stroke-width="1.8"/>
      </g>
    `;
    torsoSvg = `
      <path d="M46 42 L66 42 L64 68 L48 68 Z" fill="${v.jerseyColor}" stroke="#1E1E1E" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="51" y1="50" x2="61" y2="50" stroke="#F2C98A" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M47 64 L65 64 L65 70 L47 70 Z" fill="${v.shortsColor}" stroke="#1E1E1E" stroke-width="2"/>
    `;
    frontArmSvg = `
      <g class="fighter-arm-front">
        <path d="M48 46 L40 56 L52 52" fill="none" stroke="#1E1E1E" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M48 46 L43 52" fill="none" stroke="${v.jerseyColor}" stroke-width="6.8" stroke-linecap="round"/>
        <circle cx="53" cy="51.5" r="3.8" fill="${v.stanchionColor}" stroke="#1E1E1E" stroke-width="1.8"/>
      </g>
    `;
  } else if (isEbike) {
    // eBike Brian: confident arms-crossed / smug turbo stance, teal half-shell helmet + dark visor/shades, vest over tee
    headSvg = `
      <g class="fighter-head">
        <line x1="56" y1="42" x2="56" y2="36" stroke="#1E1E1E" stroke-width="4.6" stroke-linecap="round"/>
        <circle cx="57" cy="29" r="8.8" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="2.1"/>
        <rect x="57" y="26" width="7.8" height="3.4" rx="0.9" fill="#1E1E1E"/>
        <path d="M58 33.2 Q62.5 34.8 65 32.2" fill="none" stroke="#1E1E1E" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M47 27 A9.5 9.5 0 0 1 66 25 Z" fill="${v.helmetColor}" stroke="#1E1E1E" stroke-width="2" stroke-linejoin="round"/>
        <path d="M62 23 L73 24.8 L65 26.8 Z" fill="#1E1E1E"/>
      </g>
    `;
    legsSvg = `
      <g class="fighter-legs">
        <path d="M60 67 L67 83 L69 99" fill="none" stroke="#1E1E1E" stroke-width="5.9" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M60 67 L65 78" fill="none" stroke="${v.shortsColor}" stroke-width="7.8" stroke-linecap="round"/>
        <path d="M66 98.5 L77 98.5 L76 102 L65 102 Z" fill="#1E1E1E"/>
        <path d="M51 67 L44 83 L43 99" fill="none" stroke="#1E1E1E" stroke-width="6.0" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M51 67 L46 78" fill="none" stroke="${v.shortsColor}" stroke-width="8.0" stroke-linecap="round"/>
        <path d="M40 98.5 L51 98.5 L50 102 L39 102 Z" fill="#1E1E1E"/>
      </g>
    `;
    backArmSvg = `
      <g class="fighter-arm-back">
        <path d="M62 45 L71 53 L64 56" fill="none" stroke="#1E1E1E" stroke-width="4.9" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="64" cy="56" r="3.4" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="1.8"/>
      </g>
    `;
    torsoSvg = `
      <path d="M47 43 L65 43 L63 68 L49 68 Z" fill="${v.jerseyColor}" stroke="#1E1E1E" stroke-width="2.1" stroke-linejoin="round"/>
      <!-- Teal Turbo boost bolt emblem -->
      <path d="M57 48 L54 54 L57.5 54 L55 60" fill="none" stroke="#E3B486" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M48.5 64 L63.5 64 L63.5 69 L48.5 69 Z" fill="${v.shortsColor}" stroke="#1E1E1E" stroke-width="1.8"/>
    `;
    frontArmSvg = `
      <g class="fighter-arm-front">
        <path d="M49 46 L42 56 L55 57" fill="none" stroke="#1E1E1E" stroke-width="5.0" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M49 46 L45 51.5" fill="none" stroke="${v.jerseyColor}" stroke-width="5.8" stroke-linecap="round"/>
        <circle cx="56" cy="57" r="3.5" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="1.8"/>
      </g>
    `;
  } else if (isKara) {
    // Bike Lane Kara: crisp trail stance, ponytail out back of open-face helmet, electric-green chest stripe
    headSvg = `
      <g class="fighter-head">
        <path d="M47 30 Q39 33 38 41 Q43 39 48 34 Z" fill="#5A3825" stroke="#1E1E1E" stroke-width="1.6" stroke-linejoin="round"/>
        <line x1="56" y1="42" x2="56" y2="36" stroke="#1E1E1E" stroke-width="4.1" stroke-linecap="round"/>
        <circle cx="57" cy="29" r="8.3" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="2.1"/>
        <rect x="57" y="26" width="7.2" height="3.1" rx="0.8" fill="#1E1E1E"/>
        <path d="M58 33 Q61.5 34.6 64 32.5" fill="none" stroke="#1E1E1E" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M47.5 27 A9.0 9.0 0 0 1 66 25 Z" fill="${v.helmetColor}" stroke="#1E1E1E" stroke-width="2" stroke-linejoin="round"/>
        <path d="M62 23 L72 24.8 L64.5 26.8 Z" fill="#1E1E1E"/>
      </g>
    `;
    legsSvg = `
      <g class="fighter-legs">
        <path d="M59 67 L66 82 L68 99" fill="none" stroke="#1E1E1E" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M59 67 L64 78" fill="none" stroke="${v.shortsColor}" stroke-width="6.6" stroke-linecap="round"/>
        <path d="M65 98.5 L75 98.5 L74 102 L64 102 Z" fill="#1E1E1E"/>
        <path d="M51 67 L44 82 L43 99" fill="none" stroke="#1E1E1E" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M51 67 L46 78" fill="none" stroke="${v.shortsColor}" stroke-width="6.8" stroke-linecap="round"/>
        <path d="M40 98.5 L50 98.5 L49 102 L39 102 Z" fill="#1E1E1E"/>
      </g>
    `;
    backArmSvg = `
      <g class="fighter-arm-back">
        <path d="M61 45 L71 52 L75 43" fill="none" stroke="#1E1E1E" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M61 45 L66 49" fill="none" stroke="${v.jerseyColor}" stroke-width="5.2" stroke-linecap="round"/>
        <circle cx="75.5" cy="42.5" r="3.2" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="1.8"/>
      </g>
    `;
    torsoSvg = `
      <path d="M48.5 43 L63.5 43 L61.5 68 L50.5 68 Z" fill="${v.jerseyColor}" stroke="#1E1E1E" stroke-width="2.1" stroke-linejoin="round"/>
      <line x1="51" y1="53" x2="61" y2="53" stroke="${v.frameAccent}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M50 63.5 L62 63.5 L62 68.5 L50 68.5 Z" fill="${v.shortsColor}" stroke="#1E1E1E" stroke-width="1.8"/>
    `;
    frontArmSvg = `
      <g class="fighter-arm-front">
        <path d="M49 46 L42 56 L55 55" fill="none" stroke="#1E1E1E" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M49 46 L45 51.5" fill="none" stroke="${v.jerseyColor}" stroke-width="5.4" stroke-linecap="round"/>
        <circle cx="56" cy="55" r="3.4" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="1.8"/>
      </g>
    `;
  } else if (isCourt) {
    // Multi-sport Court: climbing helmet + headlamp clips, diagonal raft paddle strapped behind back, coiled climbing rope across torso
    headSvg = `
      <g class="fighter-head">
        <path d="M47 30 Q39 33 38 41 Q43 39 48 34 Z" fill="${v.ponytailColor || "#4A3222"}" stroke="#1E1E1E" stroke-width="1.6" stroke-linejoin="round"/>
        <line x1="56" y1="42" x2="56" y2="36" stroke="#1E1E1E" stroke-width="4.3" stroke-linecap="round"/>
        <circle cx="57" cy="29" r="8.5" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="2.1"/>
        <rect x="57" y="26.2" width="6.8" height="3.0" rx="0.8" fill="#1E1E1E"/>
        <path d="M58 33 Q61.5 34.5 64 32.6" fill="none" stroke="#1E1E1E" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M47 28 A9.4 9.6 0 0 1 66.5 26.5 L65 28.5 L48 28.5 Z" fill="${v.helmetColor}" stroke="#1E1E1E" stroke-width="2" stroke-linejoin="round"/>
        <line x1="52" y1="22.5" x2="54" y2="25.5" stroke="#1E1E1E" stroke-width="1.4" stroke-linecap="round"/>
        <line x1="57" y1="22" x2="59" y2="25.2" stroke="#1E1E1E" stroke-width="1.4" stroke-linecap="round"/>
        <circle cx="65.5" cy="25.2" r="1.5" fill="#F4D35E" stroke="#1E1E1E" stroke-width="1"/>
        <path d="M51 28.5 L55 36.8 L60 36.5" fill="none" stroke="#1E1E1E" stroke-width="1.3" stroke-linejoin="round"/>
      </g>
    `;
    backGearSvg = `
      <g>
        <path d="M45 39 L40 24 L47 21 L52 36 Z" fill="#E07A22" stroke="#1E1E1E" stroke-width="1.7" stroke-linejoin="round"/>
        <line x1="48" y1="36" x2="64" y2="75" stroke="#1E1E1E" stroke-width="2.8" stroke-linecap="round"/>
        <line x1="61" y1="76" x2="67" y2="74" stroke="#E07A22" stroke-width="3.0" stroke-linecap="round"/>
      </g>
    `;
    legsSvg = `
      <g class="fighter-legs">
        <path d="M60 67 L67 82 L69 99" fill="none" stroke="#1E1E1E" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M60 67 L65 78" fill="none" stroke="${v.shortsColor}" stroke-width="7.0" stroke-linecap="round"/>
        <path d="M66 98.5 L76 98.5 L75 102 L65 102 Z" fill="#1E1E1E"/>
        <path d="M51 67 L44 82 L43 99" fill="none" stroke="#1E1E1E" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M51 67 L46 78" fill="none" stroke="${v.shortsColor}" stroke-width="7.2" stroke-linecap="round"/>
        <path d="M40 98.5 L50 98.5 L49 102 L39 102 Z" fill="#1E1E1E"/>
      </g>
    `;
    backArmSvg = `
      <g class="fighter-arm-back">
        <path d="M61 45 L70 53 L75 44" fill="none" stroke="#1E1E1E" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M61 45 L66 49" fill="none" stroke="${v.jerseyColor}" stroke-width="5.3" stroke-linecap="round"/>
        <circle cx="75.5" cy="43.5" r="3.2" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="1.8"/>
      </g>
    `;
    torsoSvg = `
      <path d="M48 43 L64 43 L62 68 L50 68 Z" fill="${v.jerseyColor}" stroke="#1E1E1E" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="M49.5 63.5 L62.5 63.5 L62.5 68.5 L49.5 68.5 Z" fill="${v.shortsColor}" stroke="#1E1E1E" stroke-width="1.8"/>
      <ellipse cx="56" cy="54" rx="10.2" ry="3.3" transform="rotate(-38 56 54)" fill="none" stroke="#1E1E1E" stroke-width="4.4"/>
      <ellipse cx="56" cy="54" rx="10.2" ry="3.3" transform="rotate(-38 56 54)" fill="none" stroke="#E8B84B" stroke-width="2.4"/>
      <ellipse cx="56" cy="54" rx="7.6" ry="2.2" transform="rotate(-38 56 54)" fill="none" stroke="#D95D39" stroke-width="1.4"/>
    `;
    frontArmSvg = `
      <g class="fighter-arm-front">
        <path d="M49 46 L42 56 L54 55" fill="none" stroke="#1E1E1E" stroke-width="4.7" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M49 46 L45 51.5" fill="none" stroke="${v.jerseyColor}" stroke-width="5.5" stroke-linecap="round"/>
        <circle cx="55" cy="55" r="3.4" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="1.8"/>
      </g>
    `;
  } else if (isGreta) {
    // Grom Greta: smallest grom shredder, rounded skate/DJ bucket helmet, big grin, hoodie & knee pads
    headSvg = `
      <g class="fighter-head">
        <path d="M46 31 Q37 33 36 42 Q42 40 47 34 Z" fill="${v.ponytailColor || "#C78D44"}" stroke="#1E1E1E" stroke-width="1.6" stroke-linejoin="round"/>
        <line x1="56" y1="42" x2="56" y2="36" stroke="#1E1E1E" stroke-width="4.2" stroke-linecap="round"/>
        <circle cx="57" cy="28.5" r="9.0" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="2.1"/>
        <rect x="57" y="25.8" width="7.2" height="3.1" rx="0.8" fill="#1E1E1E"/>
        <path d="M57 32.5 Q61 36 65 32" fill="none" stroke="#1E1E1E" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M46 29 A10.5 10.2 0 0 1 67 26.5 L65.5 29 L48 31.5 Z" fill="${v.helmetColor}" stroke="#1E1E1E" stroke-width="2.1" stroke-linejoin="round"/>
        <circle cx="53" cy="23" r="1.1" fill="#1E1E1E"/>
        <circle cx="57" cy="22.5" r="1.1" fill="#1E1E1E"/>
      </g>
    `;
    legsSvg = `
      <g class="fighter-legs">
        <path d="M60 67 L67 82 L69 99" fill="none" stroke="#1E1E1E" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M60 67 L65 78" fill="none" stroke="${v.shortsColor}" stroke-width="6.8" stroke-linecap="round"/>
        <circle cx="67" cy="82" r="3.2" fill="#1E1E1E"/>
        <path d="M66 98.5 L76 98.5 L75 102 L65 102 Z" fill="#1E1E1E"/>
        <path d="M51 67 L44 82 L43 99" fill="none" stroke="#1E1E1E" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M51 67 L46 78" fill="none" stroke="${v.shortsColor}" stroke-width="7.0" stroke-linecap="round"/>
        <circle cx="44" cy="82" r="3.2" fill="#1E1E1E"/>
        <path d="M40 98.5 L50 98.5 L49 102 L39 102 Z" fill="#1E1E1E"/>
      </g>
    `;
    backArmSvg = `
      <g class="fighter-arm-back">
        <path d="M61 45 L72 48 L76 38" fill="none" stroke="#1E1E1E" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M61 45 L68 47" fill="none" stroke="${v.jerseyColor}" stroke-width="5.2" stroke-linecap="round"/>
        <circle cx="76.5" cy="37.5" r="3.2" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="1.8"/>
      </g>
    `;
    torsoSvg = `
      <path d="M48 43 L64 43 L62 68 L50 68 Z" fill="${v.jerseyColor}" stroke="#1E1E1E" stroke-width="2.1" stroke-linejoin="round"/>
      <rect x="52" y="55" width="8" height="7" rx="2" fill="rgba(255,255,255,0.16)" stroke="#1E1E1E" stroke-width="1.2"/>
      <path d="M49.5 63.5 L62.5 63.5 L62.5 68.5 L49.5 68.5 Z" fill="${v.shortsColor}" stroke="#1E1E1E" stroke-width="1.8"/>
    `;
    frontArmSvg = `
      <g class="fighter-arm-front">
        <path d="M49 46 L42 55 L54 53" fill="none" stroke="#1E1E1E" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M49 46 L45 51" fill="none" stroke="${v.jerseyColor}" stroke-width="5.4" stroke-linecap="round"/>
        <circle cx="55" cy="52.5" r="3.3" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="1.8"/>
      </g>
    `;
  } else {
    // Neighborhood Dad Tom: taller athletic trail stance, open-face bronze helmet + brim, shades, smirk, hip-pack strap
    headSvg = `
      <g class="fighter-head">
        <line x1="56" y1="42" x2="56" y2="36" stroke="#1E1E1E" stroke-width="4.4" stroke-linecap="round"/>
        <circle cx="57" cy="29" r="8.6" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="2.1"/>
        <rect x="57" y="26" width="7.2" height="3.2" rx="0.8" fill="#1E1E1E"/>
        <path d="M58 33 Q61.5 35 64 32.8" fill="none" stroke="#1E1E1E" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M47.5 27 A9.2 9.2 0 0 1 66 25 Z" fill="${v.helmetColor}" stroke="#1E1E1E" stroke-width="2" stroke-linejoin="round"/>
        <path d="M62 23 L72 24.8 L64.5 26.8 Z" fill="#1E1E1E"/>
      </g>
    `;
    legsSvg = `
      <g class="fighter-legs">
        <path d="M60 67 L68 82 L70 99" fill="none" stroke="#1E1E1E" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M60 67 L66 78" fill="none" stroke="${v.shortsColor}" stroke-width="7.4" stroke-linecap="round"/>
        <path d="M67 98.5 L77 98.5 L76 102 L66 102 Z" fill="#1E1E1E"/>
        <path d="M51 67 L44 82 L42 99" fill="none" stroke="#1E1E1E" stroke-width="5.8" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M51 67 L46 78" fill="none" stroke="${v.shortsColor}" stroke-width="7.6" stroke-linecap="round"/>
        <path d="M39 98.5 L49 98.5 L48 102 L38 102 Z" fill="#1E1E1E"/>
      </g>
    `;
    backArmSvg = `
      <g class="fighter-arm-back">
        <path d="M61 45 L70 53 L75 44" fill="none" stroke="#1E1E1E" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M61 45 L66 49" fill="none" stroke="${v.jerseyColor}" stroke-width="5.4" stroke-linecap="round"/>
        <circle cx="75.5" cy="43.5" r="3.3" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="1.8"/>
      </g>
    `;
    torsoSvg = `
      <path d="M48 43 L64 43 L62 68 L50 68 Z" fill="${v.jerseyColor}" stroke="#1E1E1E" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="M49.5 63.5 L62.5 63.5 L62.5 68.5 L49.5 68.5 Z" fill="${v.shortsColor}" stroke="#1E1E1E" stroke-width="1.8"/>
      <rect x="54" y="64.2" width="4.5" height="3.2" rx="0.6" fill="#C68B59" stroke="#1E1E1E" stroke-width="1.1"/>
    `;
    frontArmSvg = `
      <g class="fighter-arm-front">
        <path d="M49 46 L42 56 L54 55" fill="none" stroke="#1E1E1E" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M49 46 L45 51.5" fill="none" stroke="${v.jerseyColor}" stroke-width="5.6" stroke-linecap="round"/>
        <circle cx="55" cy="55" r="3.5" fill="#F7F5EE" stroke="#1E1E1E" stroke-width="1.8"/>
      </g>
    `;
  }

  const scaleAttr =
    scaleX !== 1 || scaleY !== 1
      ? ` transform="translate(56, 102) scale(${scaleX}, ${scaleY}) translate(-56, -102)"`
      : "";

  const groundLineSvg = showGroundLine
    ? `<line x1="12" y1="102" x2="174" y2="102" stroke="rgba(30,30,30,0.28)" stroke-width="1.8" stroke-dasharray="5 3" stroke-linecap="round"/>`
    : "";

  return `
    <svg class="char-preview-svg fighter-svg ${fighterCls}" viewBox="0 0 184 114" width="${displayWidth}" height="${displayHeight}" shape-rendering="geometricPrecision" aria-hidden="true">
      ${groundLineSvg}
      ${getAngledBikeBackdropSvg(char)}
      <ellipse class="fighter-shadow" cx="56" cy="102" rx="${(22 * scaleX).toFixed(1)}" ry="3.8" fill="rgba(30,30,30,0.18)"/>
      <g class="fighter-rig">
        <g class="fighter-scale"${scaleAttr}>
          ${legsSvg}
          <g class="fighter-torso">
            ${backGearSvg}
            ${backArmSvg}
            ${torsoSvg}
            ${headSvg}
            ${frontArmSvg}
          </g>
        </g>
      </g>
    </svg>
  `;
}
