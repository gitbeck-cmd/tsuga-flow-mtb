// Multi-Stage Trail Builder: Basmati Peak Ridge & Blueslick (Bent Creek Flow)
// Generates smooth-colliding Matter.js terrain, ordered trail features, jump readability cues,
// height queries for dynamic camera zoom, and deterministic Pisgah/Bent Creek sketchbook scenery.

const { Bodies, Composite } = window.Matter;

export const COLLISION_CAT = {
  TERRAIN: 0x0001,
  BIKE: 0x0002,
  RIDER: 0x0004,
};

// Deterministic PRNG for stable hand-drawn props & scenery
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Evaluate a continuous C0 sculpted jump profile: concave takeoff lip -> sculpted deck -> downhill landing
function evalFlowJumpY(x, j) {
  const lipY = j.startY - j.lipLift;
  const deckEndY = lipY + j.deckDrop;
  if (x <= j.lipX) {
    const t = (x - j.startX) / (j.lipX - j.startX);
    return j.startY - j.lipLift * Math.pow(Math.max(0, t), 1.65);
  }
  if (x <= j.deckEndX) {
    const t = (x - j.lipX) / (j.deckEndX - j.lipX);
    return lerp(lipY, deckEndY, smoothstep(t));
  }
  const t = (x - j.deckEndX) / (j.landEndX - j.deckEndX);
  return lerp(deckEndY, j.landY, smoothstep(t));
}

// ============================================================================
// STAGE 1: BASMATI PEAK RIDGE
// ============================================================================
function sampleBasmatiTerrainY(x) {
  if (x <= 290) return 240;

  // 1. Start Gate & Steep Roll-In (290 .. 1560)
  if (x <= 1180) {
    const t = (x - 290) / (1180 - 290);
    return lerp(240, 740, smoothstep(t));
  }
  if (x <= 1560) {
    const t = (x - 1180) / (1560 - 1180);
    return lerp(740, 845, t);
  }

  // 2. Double Log Jump (1560 .. 2560)
  if (x <= 1755) {
    const t = (x - 1560) / (1755 - 1560);
    return lerp(845, 822, smoothstep(t));
  }
  if (x <= 1965) {
    const t = (x - 1755) / (1965 - 1755);
    return lerp(822, 955, smoothstep(t));
  }
  if (x <= 2165) {
    const t = (x - 1965) / (2165 - 1965);
    return lerp(955, 935, smoothstep(t));
  }
  if (x <= 2560) {
    const t = (x - 2165) / (2560 - 2165);
    return lerp(935, 1080, smoothstep(t));
  }

  // 3. Stair-Step Stone Ledge Drops (2560 .. 3860)
  if (x <= 2720) {
    const t = (x - 2560) / (2720 - 2560);
    return lerp(1080, 1120, t);
  }
  if (x <= 3000) {
    const t = (x - 2720) / (3000 - 2720);
    return lerp(1120, 1142, t);
  }
  if (x <= 3040) return lerp(1142, 1216, (x - 3000) / 40);
  if (x <= 3300) {
    const t = (x - 3040) / (3300 - 3040);
    return lerp(1216, 1238, t);
  }
  if (x <= 3340) return lerp(1238, 1312, (x - 3300) / 40);
  if (x <= 3600) {
    const t = (x - 3340) / (3600 - 3340);
    return lerp(1312, 1334, t);
  }
  if (x <= 3665) {
    const t = (x - 3600) / (3665 - 3600);
    return lerp(1334, 1415, smoothstep(t));
  }
  if (x <= 3860) {
    const t = (x - 3665) / (3860 - 3665);
    return lerp(1415, 1510, smoothstep(t));
  }

  // 4. Step-Down Drop Over a Log (3860 .. 4960)
  if (x <= 4210) {
    const t = (x - 3860) / (4210 - 3860);
    return lerp(1510, 1605, t);
  }
  if (x <= 4295) {
    const t = (x - 4210) / (4295 - 4210);
    return lerp(1605, 1595, smoothstep(t));
  }
  if (x <= 4495) {
    const t = (x - 4295) / (4495 - 4295);
    return lerp(1595, 1775, smoothstep(t));
  }
  if (x <= 4960) {
    const t = (x - 4495) / (4960 - 4495);
    return lerp(1775, 1965, t);
  }

  // 5. Small Gap Jump over Pisgah Creek Ravine (4960 .. 6060)
  if (x <= 5260) {
    const t = (x - 4960) / (5260 - 4960);
    return lerp(1965, 2070, t);
  }
  if (x <= 5425) {
    const t = (x - 5260) / (5425 - 5260);
    return 2070 - 58 * Math.pow(t, 1.65);
  }
  if (x <= 5515) {
    const t = (x - 5425) / (5515 - 5425);
    return lerp(2012, 2235, smoothstep(t));
  }
  if (x <= 5665) {
    const t = (x - 5515) / (5665 - 5515);
    return 2235 + Math.sin(t * Math.PI) * 14;
  }
  if (x <= 5755) {
    const t = (x - 5665) / (5755 - 5665);
    return lerp(2235, 2090, smoothstep(t));
  }
  if (x <= 6060) {
    const t = (x - 5755) / (6060 - 5755);
    return lerp(2090, 2220, smoothstep(t));
  }

  // 6. Rock Garden (6060 .. 7960)
  if (x <= 7960) {
    const t = (x - 6060) / (7960 - 6060);
    const wave = Math.sin(t * Math.PI * 6) * 8;
    return lerp(2220, 2765, t) + wave;
  }

  // 7. Roll Over Stacked Logs (7960 .. 9060)
  if (x <= 8380) {
    const t = (x - 7960) / (8380 - 7960);
    return lerp(2765, 2895, t);
  }
  if (x <= 8455) {
    const t = (x - 8380) / (8455 - 8380);
    return lerp(2895, 2888, smoothstep(t));
  }
  if (x <= 8605) {
    const t = (x - 8455) / (8605 - 8455);
    return lerp(2888, 2925, t);
  }
  if (x <= 9060) {
    const t = (x - 8605) / (9060 - 8605);
    return lerp(2925, 3070, smoothstep(t));
  }

  // 8. High-Speed Infinity Lander Jump (Finale) (9060 .. 12800)
  if (x <= 9800) {
    const t = (x - 9060) / (9800 - 9060);
    return lerp(3070, 3560, smoothstep(t));
  }
  if (x <= 10160) {
    const t = (x - 9800) / (10160 - 9800);
    return 3560 - 135 * Math.pow(t, 1.75);
  }
  if (x <= 10370) {
    const t = (x - 10160) / (10370 - 10160);
    return lerp(3425, 3565, smoothstep(t));
  }
  if (x <= 11820) {
    const t = (x - 10370) / (11820 - 10370);
    return lerp(3565, 4265, t);
  }
  if (x <= 12120) {
    const t = (x - 11820) / (12120 - 11820);
    return lerp(4265, 4345, smoothstep(t));
  }
  if (x <= 12480) {
    return 4345;
  }
  const t = Math.min(1, (x - 12480) / 320);
  return lerp(4345, 4150, smoothstep(t));
}

export const SECTIONS = [
  { id: 1, name: "1. Start Gate & Roll-In", startX: 0, endX: 1560 },
  { id: 2, name: "2. Double Log Jump", startX: 1560, endX: 2560 },
  { id: 3, name: "3. Stair-Step Stone Ledges", startX: 2560, endX: 3860 },
  { id: 4, name: "4. Step-Down Over Log", startX: 3860, endX: 4960 },
  { id: 5, name: "5. Creek Gap Jump", startX: 4960, endX: 6060 },
  { id: 6, name: "6. Pisgah Rock Garden", startX: 6060, endX: 7960 },
  { id: 7, name: "7. Stacked Logs Roller", startX: 7960, endX: 9060 },
  { id: 8, name: "8. Infinity Lander Finale", startX: 9060, endX: 12600 },
];

function buildBasmatiPeakRidgeConfig() {
  return {
    id: "basmati-peak-ridge",
    name: "Jasmine Pinnacle Ridge",
    difficulty: "blue",
    kicker: "LEVEL 1 COMPLETE · PISGAH NATIONAL FOREST",
    parTime: 32,
    seed: 82842,
    minX: -960,
    maxX: 12800,
    startGateX: 245,
    finishX: 11980,
    creekRange: { x0: 5455, x1: 5730, waterY: 2206 },
    sections: SECTIONS,
    jumpZones: [],
    catchBerms: [],
    lipZones: [
      [1620, 1830], // 2. Double Log Jump
      [4210, 4350], // 4. Step-Down Over Log
      [5260, 5480], // 5. Creek Gap Jump
      [8380, 8590], // 7. Stacked Logs
      [9800, 10220], // 8. Infinity Lander Finale
    ],
    signposts: [],
    theme: {
      dirtWash: "rgba(111, 78, 55, 0.22)",
      mossWash: "rgba(58, 90, 64, 0.18)",
      rockJaggedness: 0.08,
    },
    sampleTerrainY: sampleBasmatiTerrainY,
    populateFeatures({ addLog, addGraniteSlab, addBoulder, rand, sampleY }) {
      // Section 2: Double Log Jump
      addLog(1766, sampleY(1766) + 6, 25, -0.4);
      addLog(2168, sampleY(2168) + 7, 24, 0.3);

      // Section 3: Stair-Step Stone Ledge Drops
      addGraniteSlab(2860, 1124, 290, 48, 0.065);
      addGraniteSlab(3155, 1214, 295, 50, 0.065);
      addGraniteSlab(3455, 1310, 295, 54, 0.07);

      // Section 4: Step-Down Drop Over a Log
      addLog(4418, 1700, 35, -0.2);

      // Section 5: Creek Gap decorative creek stones
      for (let cx = 5490; cx <= 5690; cx += 34) {
        const r = 10 + rand() * 8;
        addBoulder(cx, sampleY(cx) + r * 0.5, r, false);
      }

      // Section 6: Pisgah Rock Garden
      let rx = 6135;
      let rockIdx = 0;
      while (rx < 7895) {
        const radius = 20 + (rockIdx % 3 === 0 ? 11 : rockIdx % 2 === 0 ? 5 : 0) + rand() * 7;
        const protrusion = 9 + (rockIdx % 2 === 0 ? 6 : 2.5) + rand() * 4;
        const ty = sampleY(rx);
        addBoulder(rx, ty + radius - protrusion, radius, false);
        rx += 48 + rand() * 24;
        rockIdx++;
      }

      // Section 7: Roll Over Stacked Logs
      const stackCenterX = 8530;
      const baseY = sampleY(stackCenterX) + 4;
      addLog(stackCenterX - 52, baseY - 10, 26, -0.5);
      addLog(stackCenterX, baseY - 2, 27, 0);
      addLog(stackCenterX + 52, baseY + 8, 26, 0.5);
      addLog(stackCenterX, baseY - 41, 24, -0.15);
    },
    skipTrailPropAt(px) {
      return (px > 5440 && px < 5710) || (px > 2710 && px < 3610);
    },
  };
}

// ============================================================================
// STAGE 2: BLUESLICK (Bent Creek Flow · Jumps, Rock Gardens & Big Tabletops)
// ============================================================================
const BLUESLICK_JUMPS = [
  // Part 1 — Opening Flow Jumps
  {
    id: "open-1",
    kind: "flow",
    startX: 1250,
    lipX: 1470,
    deckEndX: 1710,
    landEndX: 2020,
    startY: 670,
    lipLift: 54,
    deckDrop: 24,
    landY: 820,
  },
  {
    id: "open-2",
    kind: "flow",
    startX: 2160,
    lipX: 2375,
    deckEndX: 2635,
    landEndX: 2960,
    startY: 865,
    lipLift: 70,
    deckDrop: 28,
    landY: 1030,
  },
  // Part 3 — Lower Downhill Flow Jumps
  {
    id: "lower-1",
    kind: "flow",
    startX: 7420,
    lipX: 7630,
    deckEndX: 7890,
    landEndX: 8180,
    startY: 1785,
    lipLift: 68,
    deckDrop: 28,
    landY: 1945,
  },
  {
    id: "lower-2",
    kind: "flow",
    startX: 8260,
    lipX: 8475,
    deckEndX: 8735,
    landEndX: 9060,
    startY: 1975,
    lipLift: 74,
    deckDrop: 26,
    landY: 2150,
  },
  // Part 4 — Finale: 4 Large Sculpted Tabletop Jumps (spaced for high-speed Solid & Huge airtime!)
  {
    id: "table-1",
    kind: "tabletop",
    startX: 10680,
    lipX: 10920,
    deckEndX: 11250,
    landEndX: 11860,
    startY: 2720,
    lipLift: 70,
    deckDrop: 18,
    landY: 2953,
  },
  {
    id: "table-2",
    kind: "tabletop",
    startX: 11860,
    lipX: 12105,
    deckEndX: 12445,
    landEndX: 13060,
    startY: 2953,
    lipLift: 74,
    deckDrop: 18,
    landY: 3192,
  },
  {
    id: "table-3",
    kind: "tabletop",
    startX: 13060,
    lipX: 13310,
    deckEndX: 13655,
    landEndX: 14280,
    startY: 3192,
    lipLift: 78,
    deckDrop: 18,
    landY: 3432,
  },
  {
    id: "table-4",
    kind: "tabletop",
    startX: 14280,
    lipX: 14535,
    deckEndX: 14890,
    landEndX: 15560,
    startY: 3432,
    lipLift: 82,
    deckDrop: 18,
    landY: 3678,
  },
];

const BLUESLICK_ROCK_GARDENS = [
  { startX: 3030, endX: 4320, minStep: 46, jitterStep: 22, baseRadius: 21, minProtrude: 10, maxProtrude: 20 },
  { startX: 9130, endX: 10190, minStep: 45, jitterStep: 20, baseRadius: 22, minProtrude: 11, maxProtrude: 21 },
];

function sampleBlueslickTerrainY(x) {
  if (x <= 290) return 240;

  // 1. Start Gate & Bent Creek Drop-In (290 .. 1250)
  if (x <= 1250) {
    const t = (x - 290) / (1250 - 290);
    return lerp(240, 670, smoothstep(t));
  }

  // 2. Opening Flow Jumps (1250 .. 2960)
  if (x <= 2020) return evalFlowJumpY(x, BLUESLICK_JUMPS[0]);
  if (x <= 2160) {
    const t = (x - 2020) / (2160 - 2020);
    return lerp(820, 865, t);
  }
  if (x <= 2960) return evalFlowJumpY(x, BLUESLICK_JUMPS[1]);

  // 3. Upper Rock Garden & Transition into Flat Tech (2960 .. 4850)
  if (x <= 4380) {
    const t = (x - 2960) / (4380 - 2960);
    const wave = Math.sin(t * Math.PI * 5) * 6;
    return lerp(1030, 1405, t) + wave;
  }
  if (x <= 4850) {
    const t = (x - 4380) / (4850 - 4380);
    return lerp(1405, 1485, smoothstep(t));
  }

  // 4. Short Flat Obstacle Section (4850 .. 6900)
  // Gentle ~1.1 deg grade with subtle pump rollers so riders must pedal, pump, or hop obstacles
  if (x <= 6900) {
    const t = (x - 4850) / (6900 - 4850);
    const rollerWave = Math.sin(t * Math.PI * 6) * 7;
    return lerp(1485, 1525, t) + rollerWave;
  }

  // 5. Lower Downhill Flow Jumps (6900 .. 9060)
  if (x <= 7420) {
    const t = (x - 6900) / (7420 - 6900);
    return lerp(1525, 1785, smoothstep(t));
  }
  if (x <= 8180) return evalFlowJumpY(x, BLUESLICK_JUMPS[2]);
  if (x <= 8260) {
    const t = (x - 8180) / (8260 - 8180);
    return lerp(1945, 1975, t);
  }
  if (x <= 9060) return evalFlowJumpY(x, BLUESLICK_JUMPS[3]);

  // 6. Lower Granite Rock Garden (9060 .. 10260)
  if (x <= 10260) {
    const t = (x - 9060) / (10260 - 9060);
    const wave = Math.sin(t * Math.PI * 4) * 6;
    return lerp(2150, 2490, t) + wave;
  }

  // 7. Finale: Speed Approach + 4 Large Tabletop Jumps (10260 .. 15560)
  if (x <= 10680) {
    const t = (x - 10260) / (10680 - 10260);
    return lerp(2490, 2720, smoothstep(t));
  }
  if (x <= 11860) return evalFlowJumpY(x, BLUESLICK_JUMPS[4]);
  if (x <= 13060) return evalFlowJumpY(x, BLUESLICK_JUMPS[5]);
  if (x <= 14280) return evalFlowJumpY(x, BLUESLICK_JUMPS[6]);
  if (x <= 15560) return evalFlowJumpY(x, BLUESLICK_JUMPS[7]);

  // Run-out flat & catch berm after Finish Banner (15560 .. 16200)
  if (x <= 15880) return 3678;
  const t = Math.min(1, (x - 15880) / 320);
  return lerp(3678, 3480, smoothstep(t));
}

const BLUESLICK_SECTIONS = [
  { id: 1, name: "1. Opening Flow Jumps", startX: 0, endX: 2960 },
  { id: 2, name: "2. Upper Rock Garden", startX: 2960, endX: 4850 },
  { id: 3, name: "3. Creekside Flat Tech", startX: 4850, endX: 6900 },
  { id: 4, name: "4. Lower Flow & Rocks", startX: 6900, endX: 10260 },
  { id: 5, name: "5. Big Tabletop Finale", startX: 10260, endX: 16000 },
];

function buildBlueslickConfig() {
  return {
    id: "blueslick",
    name: "Blueslick",
    difficulty: "blue",
    kicker: "STAGE 2 COMPLETE · BENT CREEK FLOW",
    parTime: 36,
    seed: 28828,
    minX: -960,
    maxX: 16200,
    startGateX: 245,
    finishX: 15460,
    creekRange: null,
    sections: BLUESLICK_SECTIONS,
    jumpZones: BLUESLICK_JUMPS,
    catchBerms: [],
    lipZones: [
      ...BLUESLICK_JUMPS.map((j) => [j.startX + 40, j.lipX + 55]),
      [6560, 6700], // Flat Tech exit kicker log
    ],
    signposts: [
      { x: 2880, label: "ROCKS" },
      { x: 4720, label: "FLAT TECH" },
      { x: 8970, label: "ROCKS" },
      { x: 10440, label: "TABLETOPS" },
    ],
    theme: {
      dirtWash: "rgba(138, 86, 52, 0.25)",
      mossWash: "rgba(58, 90, 64, 0.14)",
      rockJaggedness: 0.26,
    },
    sampleTerrainY: sampleBlueslickTerrainY,
    populateFeatures({ addLog, addGraniteSlab, addBoulder, rand, sampleY }) {
      // Part 1 & Part 3: Jagged Granite Rock Gardens
      for (const rg of BLUESLICK_ROCK_GARDENS) {
        let rx = rg.startX;
        let idx = 0;
        while (rx < rg.endX) {
          const radius =
            rg.baseRadius + (idx % 3 === 0 ? 11 : idx % 2 === 0 ? 5 : 0) + rand() * 6;
          const protrusion =
            rg.minProtrude + (idx % 2 === 0 ? 6 : 2) + rand() * (rg.maxProtrude - rg.minProtrude - 6);
          const ty = sampleY(rx);
          addBoulder(rx, ty + radius - protrusion, radius, true);
          rx += rg.minStep + rand() * rg.jitterStep;
          idx++;
        }
      }

      // Part 2: Middle Short Flat Obstacle Section (4850 .. 6900)
      // 1) Low single root-log bump
      addLog(5240, sampleY(5240) + 5, 16, -0.2);

      // 2) Spaced double mossy logs requiring pump or hop
      addLog(5620, sampleY(5620) + 5, 17, -0.35);
      addLog(5800, sampleY(5800) + 5, 18, 0.25);

      // 3) Low granite rock roller flanked by approach/exit kicker stones
      const slabX = 6210;
      const slabY = sampleY(slabX);
      addBoulder(slabX - 96, sampleY(slabX - 96) + 8, 15, true);
      addGraniteSlab(slabX, slabY - 12, 165, 28, -0.02);
      addBoulder(slabX + 98, sampleY(slabX + 98) + 8, 16, true);

      // 4) Exit log kicker leading back into the steep lower drop-in
      addLog(6640, sampleY(6640) + 6, 20, -0.15);
    },
    skipTrailPropAt(px) {
      // Keep sculpted jump lips/decks and flat tech obstacles crisp and uncluttered
      for (let i = 0; i < BLUESLICK_JUMPS.length; i++) {
        const j = BLUESLICK_JUMPS[i];
        if (px > j.startX - 20 && px < j.deckEndX + 35) return true;
      }
      if (px > 6080 && px < 6340) return true;
      return false;
    },
  };
}

// ============================================================================
// STAGE 3: SOAMER LIMPSON (Short & Steep · Gap Jump, Chutes & Catch Berms)
// ============================================================================
const SOAMER_CATCH_BERMS = [
  {
    id: "berm-1",
    label: "BERM 1",
    brakeZoneStartX: 3300,
    triggerStartX: 4410,
    triggerEndX: 4880,
    maxSafeSpeed: 720, // ~17.1 mph max safe entry
    exitSpeedCap: 365,
  },
  {
    id: "berm-2",
    label: "BERM 2",
    brakeZoneStartX: 5200,
    triggerStartX: 6390,
    triggerEndX: 6860,
    maxSafeSpeed: 680, // ~16.1 mph max safe entry
    exitSpeedCap: 345,
  },
  {
    id: "berm-3",
    label: "FINAL BERM",
    brakeZoneStartX: 7300,
    triggerStartX: 8680,
    triggerEndX: 9160,
    maxSafeSpeed: 640, // ~15.2 mph max safe entry
    exitSpeedCap: 420,
  },
];

const SOAMER_LEAF_ZONES = [
  { startX: 3120, endX: 4380 }, // Steep Chute 1
  { startX: 5020, endX: 6360 }, // Steep Chute 2
  { startX: 7000, endX: 8650 }, // Extra-Steep Finale Chute 3
];

function bendCurve(t, y0, dx, m0, m1) {
  return y0 + dx * (m0 * t + 0.5 * (m1 - m0) * t * t);
}

function sampleSoamerLimpsonY(x) {
  if (x <= 280) return 240;

  // 1. Top Section: Quick Drop-In & True Opening Gap Jump (280 .. 2150)
  if (x <= 1100) {
    const t = (x - 280) / (1100 - 280);
    return lerp(240, 680, smoothstep(t));
  }
  if (x <= 1315) {
    const t = (x - 1100) / (1315 - 1100);
    return 680 - 66 * Math.pow(t, 1.65); // concave takeoff lip -> y=614
  }
  if (x <= 1425) {
    const t = (x - 1315) / (1425 - 1315);
    return lerp(614, 980, smoothstep(t)); // void drop-off
  }
  if (x <= 1605) {
    const t = (x - 1425) / (1605 - 1425);
    return 980 + Math.sin(t * Math.PI) * 18; // rocky gap gully floor
  }
  if (x <= 1705) {
    const t = (x - 1605) / (1705 - 1605);
    return lerp(980, 745, smoothstep(t)); // landing mound face
  }
  if (x <= 2150) {
    const t = (x - 1705) / (2150 - 1705);
    return lerp(745, 955, smoothstep(t)); // steep forgiving landing catch
  }

  // Extended post-gap run-out & braking deck (2150 .. 3050)
  if (x <= 2600) {
    const t = (x - 2150) / (2600 - 2150);
    return lerp(955, 995, smoothstep(t)); // extended post-gap run-out
  }
  if (x <= 3050) {
    const t = (x - 2600) / (3050 - 2600);
    return lerp(995, 1015, t); // pre-chute 1 braking deck (m=0.0444)
  }

  // 2. Steep Chute 1 (52.0°) with Sharp Convex Roll-In & Flat Catch Berm 1 (3050 .. 4950)
  if (x <= 3190) {
    const t = (x - 3050) / (3190 - 3050);
    return bendCurve(t, 1015, 140, 0.0444, 1.28); // Roll-In Crest 1 -> y=1107.708
  }
  if (x <= 4190) {
    const t = (x - 3190) / (4190 - 3190);
    return 1107.708 + (x - 3190) * 1.28 + Math.sin(t * Math.PI * 4) * 4.5 * Math.sin(t * Math.PI);
  }
  if (x <= 4410) {
    const t = (x - 4190) / (4410 - 4190);
    return bendCurve(t, 2387.708, 220, 1.28, 0.04); // Bottom concave transition 1 -> y=2532.908
  }
  if (x <= 4950) {
    return 2532.908 + (x - 4410) * 0.04; // Flat Catch Berm 1 -> y=2554.508
  }

  // 3. Steep Chute 2 (56.0°) with Sharp Convex Roll-In & Flat Catch Berm 2 (4950 .. 6930)
  if (x <= 5090) {
    const t = (x - 4950) / (5090 - 4950);
    return bendCurve(t, 2554.508, 140, 0.04, 1.48); // Roll-In Crest 2 -> y=2660.908
  }
  if (x <= 6140) {
    const t = (x - 5090) / (6140 - 5090);
    return 2660.908 + (x - 5090) * 1.48 + Math.sin(t * Math.PI * 5) * 5 * Math.sin(t * Math.PI);
  }
  if (x <= 6390) {
    const t = (x - 6140) / (6390 - 6140);
    return bendCurve(t, 4214.908, 250, 1.48, 0.04); // Bottom concave transition 2 -> y=4404.908
  }
  if (x <= 6930) {
    return 4404.908 + (x - 6390) * 0.04; // Flat Catch Berm 2 -> y=4426.508
  }

  // 4. Extra-Steep Finale Chute 3 (60.0°) & Final Flat Catch Berm (6930 .. 10040)
  if (x <= 7080) {
    const t = (x - 6930) / (7080 - 6930);
    return bendCurve(t, 4426.508, 150, 0.04, 1.73); // Roll-In Crest 3 -> y=4559.258
  }
  if (x <= 8380) {
    const t = (x - 7080) / (8380 - 7080);
    return 4559.258 + (x - 7080) * 1.73 + Math.sin(t * Math.PI * 6) * 5 * Math.sin(t * Math.PI);
  }
  if (x <= 8680) {
    const t = (x - 8380) / (8680 - 8380);
    return bendCurve(t, 6808.258, 300, 1.73, 0.02); // Bottom concave transition 3 -> y=7070.758
  }
  if (x <= 9640) {
    return 7070.758 + (x - 8680) * 0.02; // Final Flat Catch Berm & Finish Run-Out (Finish Banner at x=9350) -> y=7089.958
  }
  const t = Math.min(1, (x - 9640) / (10040 - 9640));
  return lerp(7089.958, 6860, smoothstep(t));
}

const SOAMER_SECTIONS = [
  { id: 1, name: "1. Opening Gap Jump", startX: 0, endX: 2600 },
  { id: 2, name: "2. Steep Chute 1 & Berm", startX: 2600, endX: 4950 },
  { id: 3, name: "3. Steep Chute 2 & Berm", startX: 4950, endX: 6930 },
  { id: 4, name: "4. Extra-Steep Finale", startX: 6930, endX: 10040 },
];

function buildSoamerLimpsonConfig() {
  return {
    id: "soamer-limpson",
    name: "Soamer Limpson",
    difficulty: "black",
    kicker: "STAGE 3 COMPLETE · BENT CREEK STEEPS",
    parTime: 26,
    seed: 70482,
    minX: -960,
    maxX: 10040,
    stepX: 18,
    hardImpactCrashSpeed: 13.0,
    startGateX: 245,
    finishX: 9350,
    creekRange: null,
    sections: SOAMER_SECTIONS,
    jumpZones: [
      {
        id: "soamer-gap",
        kind: "gap",
        startX: 1100,
        lipX: 1315,
        deckEndX: 1705,
        landEndX: 2150,
      },
    ],
    catchBerms: SOAMER_CATCH_BERMS,
    leafZones: SOAMER_LEAF_ZONES,
    lipZones: [[1110, 1365]],
    signposts: [
      { x: 1050, label: "GAP!" },
      { x: 2700, label: "SLOW!" },
      { x: 2990, label: "STEEP!" },
      { x: 3980, label: "BRAKE!" },
      { x: 4890, label: "STEEP!" },
      { x: 5930, label: "BRAKE!" },
      { x: 6870, label: "STEEP!" },
      { x: 8160, label: "BRAKE!" },
    ],
    theme: {
      dirtWash: "rgba(120, 74, 48, 0.27)",
      mossWash: "rgba(58, 90, 64, 0.16)",
      rockJaggedness: 0.28,
    },
    sampleTerrainY: sampleSoamerLimpsonY,
    populateFeatures({ addLog, addBoulder, rand, sampleY }) {
      // Opening gap gully jagged boulders
      for (let cx = 1405; cx <= 1605; cx += 42) {
        const r = 13 + rand() * 8;
        addBoulder(cx, sampleY(cx) + r * 0.4, r, true);
      }

      // Upper steep chute granite boulders & root logs aligned along surface normal (lower brake zones stay clean dirt for traction)
      const chuteTechBands = [
        { startX: 3360, endX: 3940, step: 145 },
        { startX: 5280, endX: 5890, step: 135 },
        { startX: 7300, endX: 8120, step: 130 },
      ];
      let itemIdx = 0;
      for (const band of chuteTechBands) {
        for (let rx = band.startX; rx <= band.endX; rx += band.step + rand() * 45) {
          const slope = Math.atan2(sampleY(rx + 12) - sampleY(rx - 12), 24);
          if (itemIdx % 3 === 1) {
            const logR = 14 + rand() * 4;
            const offset = logR - 6;
            const cx = rx - Math.sin(slope) * offset;
            const cy = sampleY(rx) + Math.cos(slope) * offset;
            addLog(cx, cy, logR, itemIdx % 2 === 0 ? -0.3 : 0.3);
          } else {
            const r = 18 + rand() * 8;
            const protrude = 6 + rand() * 3.5;
            const offset = r - protrude;
            const cx = rx - Math.sin(slope) * offset;
            const cy = sampleY(rx) + Math.cos(slope) * offset;
            addBoulder(cx, cy, r, true);
          }
          itemIdx++;
        }
      }
    },
    skipTrailPropAt(px) {
      if (px > 1280 && px < 1720) return true;
      for (const b of SOAMER_CATCH_BERMS) {
        if (px > b.triggerStartX - 40 && px < b.triggerEndX + 80) return true;
      }
      return false;
    },
  };
}

// ============================================================================
// STAGE 4: FRONTDOOR (Black Diamond Tech · Leafy Chute, Drops, Steep Roll & Gap)
// ============================================================================
const FRONTDOOR_LEAF_ZONES = [{ startX: 380, endX: 1420 }];

const FRONTDOOR_ROCK_ZONES = [
  { startX: 4880, endX: 5520, kind: "roll", mossy: true }, // Feature 4: Shorter Mossy Steep Rock Roll
  { startX: 5790, endX: 6050, kind: "drop" },              // Feature 5: Diving-Board Big Rock Drop bedrock
  { startX: 6900, endX: 8340, kind: "garden" },            // Feature 6: Technical Rock Garden
];

function sampleFrontdoorY(x) {
  if (x <= 280) return 240;

  // 1. Steep Leafy Chute & Swooping Catch Berm (280 .. 2250)
  if (x <= 460) {
    const t = (x - 280) / (460 - 280);
    return bendCurve(t, 240, 180, 0.0, 1.12); // -> 340.8
  }
  if (x <= 1360) {
    const t = (x - 460) / (1360 - 460);
    return 340.8 + (x - 460) * 1.12 + Math.sin(t * Math.PI * 3) * 4 * Math.sin(t * Math.PI); // -> 1348.8
  }
  if (x <= 1760) {
    const t = (x - 1360) / (1760 - 1360);
    return bendCurve(t, 1348.8, 400, 1.12, -0.06); // Swooping 400px catch berm -> 1560.8
  }
  if (x <= 1920) {
    const t = (x - 1760) / (1920 - 1760);
    return bendCurve(t, 1560.8, 160, -0.06, 0.14); // -> 1567.2
  }
  if (x <= 2250) {
    return 1567.2 + (x - 1920) * 0.14; // Approach -> 1613.4
  }

  // 2. Boulder Rock Drop (2250 .. 3180)
  if (x <= 2320) {
    const t = (x - 2250) / (2320 - 2250);
    return bendCurve(t, 1613.4, 70, 0.14, 0.04); // -> 1619.7
  }
  if (x <= 2450) {
    return 1619.7 + (x - 2320) * 0.04; // Boulder drop takeoff -> 1624.9
  }
  if (x <= 2520) {
    const t = (x - 2450) / (2520 - 2450);
    return lerp(1624.9, 1795, smoothstep(t)); // 170px boulder cliff drop
  }
  if (x <= 2880) {
    return 1795 + (x - 2520) * 0.56; // Sloped landing -> 1996.6
  }
  if (x <= 3040) {
    const t = (x - 2880) / (3040 - 2880);
    return bendCurve(t, 1996.6, 160, 0.56, 0.12); // -> 2051.0
  }
  if (x <= 3180) {
    return 2051.0 + (x - 3040) * 0.12; // -> 2067.8
  }

  // 3. Main Dirt Trail Underneath Elevated Ride-Up Granite Slab (3180 .. 4460)
  if (x <= 3320) {
    const t = (x - 3180) / (3320 - 3180);
    return bendCurve(t, 2067.8, 140, 0.12, 0.44); // -> 2107.0
  }
  if (x <= 4180) {
    return 2107.0 + (x - 3320) * 0.44; // Continuous dirt trail under & past elevated slab -> 2485.4
  }
  if (x <= 4460) {
    const t = (x - 4180) / (4460 - 4180);
    return bendCurve(t, 2485.4, 280, 0.44, 0.03); // -> 2551.2
  }

  // 4. Shorter Moss-Covered Near-Vertical Rock Roll (Brake-Check Feature, 4460 .. 5820)
  if (x <= 4960) {
    return 2551.2 + (x - 4460) * 0.03; // Readable braking deck -> 2566.2
  }
  if (x <= 5100) {
    const t = (x - 4960) / (5100 - 4960);
    return bendCurve(t, 2566.2, 140, 0.03, 2.30); // Smooth rounded lip into ~66.5 deg -> 2729.3
  }
  if (x <= 5220) {
    return 2729.3 + (x - 5100) * 2.30; // Compact near-vertical mossy rock roll face -> 3005.3
  }
  if (x <= 5480) {
    const t = (x - 5220) / (5480 - 5220);
    return bendCurve(t, 3005.3, 260, 2.30, 0.08); // Smooth concave runout -> 3314.7
  }
  if (x <= 5820) {
    return 3314.7 + (x - 5480) * 0.08; // Approach to big drop -> 3341.9
  }

  // 5. Big "Diving Board" Rock Drop (5820 .. 6920) — cliff drops away beneath overhanging granite slab
  if (x <= 5920) {
    const t = (x - 5820) / (5920 - 5820);
    return bendCurve(t, 3341.9, 100, 0.08, 0.02); // Anchored shelf -> 3346.9
  }
  if (x <= 6040) {
    const t = (x - 5920) / (6040 - 5920);
    return lerp(3346.9, 3592.1, smoothstep(t)); // Recessed cliff drops away underneath diving-board overhang
  }
  if (x <= 6600) {
    return 3592.1 + (x - 6040) * 0.66; // Steep forgiving landing ramp -> 3961.7
  }
  if (x <= 6920) {
    const t = (x - 6600) / (6920 - 6600);
    return bendCurve(t, 3961.7, 320, 0.66, 0.22); // -> 4102.5
  }

  // 6. Chunky Technical Rock Garden (6920 .. 8320)
  if (x <= 8320) {
    const t = (x - 6920) / (8320 - 6920);
    const env = Math.sin(t * Math.PI);
    return (
      4102.5 +
      (x - 6920) * 0.22 +
      env *
        (Math.sin(t * Math.PI * 10) * 14 +
          Math.sin(t * Math.PI * 19 + 0.7) * 7.5 +
          Math.cos(t * Math.PI * 6) * 8)
    ); // -> 4410.5
  }

  // 7. Gap Jump & Finish Runout (8320 .. 10920)
  if (x <= 8560) {
    const t = (x - 8320) / (8560 - 8320);
    return bendCurve(t, 4410.5, 240, 0.22, 0.38); // -> 4482.5
  }
  if (x <= 8820) {
    return 4482.5 + (x - 8560) * 0.38; // Gap run-in -> 4581.3
  }
  if (x <= 9040) {
    const t = (x - 8820) / (9040 - 8820);
    return bendCurve(t, 4581.3, 220, 0.38, -0.34); // Clean concave takeoff lip -> 4585.7
  }
  if (x <= 9140) {
    const t = (x - 9040) / (9140 - 9040);
    return lerp(4585.7, 4953.0, smoothstep(t)); // Open ravine drop
  }
  if (x <= 9340) {
    const t = (x - 9140) / (9340 - 9140);
    return 4953.0 + Math.sin(t * Math.PI) * 22; // Rocky ravine floor
  }
  if (x <= 9440) {
    const t = (x - 9340) / (9440 - 9340);
    return lerp(4953.0, 4703.0, smoothstep(t)); // Landing knuckle
  }
  if (x <= 9900) {
    return 4703.0 + (x - 9440) * 0.48; // Well-angled landing ramp -> 4923.8
  }
  if (x <= 10140) {
    const t = (x - 9900) / (10140 - 9900);
    return bendCurve(t, 4923.8, 240, 0.48, 0.04); // -> 4986.2
  }
  if (x <= 10580) {
    return 4986.2 + (x - 10140) * 0.04; // Finish runout (Finish at x=10380) -> 5003.8
  }
  const t = Math.min(1, (x - 10580) / (10920 - 10580));
  return lerp(5003.8, 4815.0, smoothstep(t));
}

const FRONTDOOR_SECTIONS = [
  { id: 1, name: "1. Leafy Chute & Catch Berm", startX: 0, endX: 2100 },
  { id: 2, name: "2. Boulder Drop", startX: 2100, endX: 3060 },
  { id: 3, name: "3. Elevated Granite Slab", startX: 3060, endX: 4380 },
  { id: 4, name: "4. Mossy Steep Rock Roll", startX: 4380, endX: 5700 },
  { id: 5, name: "5. Big Rock Drop", startX: 5700, endX: 6800 },
  { id: 6, name: "6. Technical Rock Garden", startX: 6800, endX: 8520 },
  { id: 7, name: "7. Ravine Gap & Finish", startX: 8520, endX: 10920 },
];

function buildFrontdoorConfig() {
  return {
    id: "frontdoor",
    name: "Frontdoor",
    difficulty: "double-black",
    kicker: "STAGE 4 COMPLETE · BLACK DIAMOND TECH",
    parTime: 30,
    seed: 91307,
    minX: -960,
    maxX: 10920,
    stepX: 16,
    hardImpactCrashSpeed: 0,
    hardImpactCrashReason: "",
    stormCountdownSec: 4.5,
    stormSpeed: 295,
    startGateX: 245,
    finishX: 10380,
    creekRange: null,
    sections: FRONTDOOR_SECTIONS,
    jumpZones: [
      {
        id: "frontdoor-gap",
        kind: "gap",
        startX: 8820,
        lipX: 9040,
        deckEndX: 9440,
        landEndX: 9900,
      },
    ],
    catchBerms: [],
    leafZones: FRONTDOOR_LEAF_ZONES,
    rockZones: FRONTDOOR_ROCK_ZONES,
    lipZones: [
      [2290, 2475],
      [3790, 4000],
      [5920, 6155],
      [8830, 9080],
    ],
    signposts: [
      { x: 2150, label: "DROP!" },
      { x: 3090, label: "SLAB!" },
      { x: 4680, label: "SLOW!", sublabel: "STEEP ROLL", style: "steep-roll" },
      { x: 5720, label: "BIG DROP!" },
      { x: 6820, label: "ROCKS!" },
      { x: 8700, label: "GAP!" },
    ],
    theme: {
      dirtWash: "rgba(116, 76, 52, 0.25)",
      mossWash: "rgba(58, 90, 64, 0.16)",
      rockJaggedness: 0.3,
    },
    sampleTerrainY: sampleFrontdoorY,
    populateFeatures({ addGraniteSlab, addBoulder, rand, sampleY }) {
      // Feature 2: Boulder Rock Drop — stacked boulders forming takeoff lip & cliff face
      addBoulder(2315, sampleY(2315) + 22, 24, true);
      addBoulder(2368, sampleY(2368) + 25, 27, true);
      addBoulder(2422, sampleY(2422) + 28, 30, true);
      addBoulder(2410, 1712, 30, true);
      addBoulder(2446, 1682, 34, true);
      addBoulder(2466, 1736, 36, true);
      addBoulder(2492, 1782, 22, true);

      // Feature 3: Elevated Granite Slab — ride-up entry ramp + elevated slab dropping back onto the dirt trail
      addGraniteSlab(3335, 2066, 230, 44, -0.10);
      addGraniteSlab(3705, 2150, 580, 52, 0.34);
      addBoulder(3440, sampleY(3440) - 24, 34, true);
      addBoulder(3650, sampleY(3650) - 34, 42, true);
      addBoulder(3860, sampleY(3860) - 42, 48, true);

      // Feature 5: Big "Diving Board" Rock Drop — cantilevered granite slab jutting ~190px out over the landing
      addGraniteSlab(5972, 3344, 325, 36, 0.015);
      addBoulder(5916, 3398, 28, true);
      addBoulder(5952, 3442, 32, true);
      addBoulder(5995, 3538, 26, true);

      // Feature 6: Technical Rock Garden — embedded low-protrusion boulders so suspension works without dead-stopping
      for (let rx = 7000; rx <= 8240; rx += 125 + rand() * 45) {
        const slope = Math.atan2(sampleY(rx + 12) - sampleY(rx - 12), 24);
        const r = 16 + rand() * 7;
        const protrude = 4.5 + rand() * 3.0;
        const offset = r - protrude;
        const cx = rx - Math.sin(slope) * offset;
        const cy = sampleY(rx) + Math.cos(slope) * offset;
        addBoulder(cx, cy, r, true);
      }

      // Feature 7: Gap ravine jagged floor boulders
      for (let cx = 9130; cx <= 9350; cx += 42) {
        const r = 13 + rand() * 8;
        addBoulder(cx, sampleY(cx) + r * 0.4, r, true);
      }
    },
    skipTrailPropAt(px) {
      if (px > 1480 && px < 1920) return true;
      if (px > 2270 && px < 2540) return true;
      if (px > 3190 && px < 4020) return true;
      if (px > 9000 && px < 9470) return true;
      for (const rz of FRONTDOOR_ROCK_ZONES) {
        if (px > rz.startX - 30 && px < rz.endX + 30) return true;
      }
      return false;
    },
  };
}

// ============================================================================
// STAGE 5: BROWN BORDER COLLIE RAMPAGE (Southern Utah Red-Rock Freeride)
// ============================================================================
const RAMPAGE_TABLETOPS = [
  {
    id: "rampage-table-1",
    kind: "tabletop",
    startX: 8000,
    lipX: 8220,
    deckEndX: 8520,
    landEndX: 8960,
    startY: 3585.0,
    lipLift: 66,
    deckDrop: 18,
    landY: 3795.0,
  },
  {
    id: "rampage-table-2",
    kind: "tabletop",
    startX: 9160,
    lipX: 9380,
    deckEndX: 9700,
    landEndX: 10160,
    startY: 3835.0,
    lipLift: 72,
    deckDrop: 18,
    landY: 4055.0,
  },
  {
    id: "rampage-table-3",
    kind: "tabletop",
    startX: 10360,
    lipX: 10580,
    deckEndX: 10920,
    landEndX: 11400,
    startY: 4095.0,
    lipLift: 76,
    deckDrop: 18,
    landY: 4325.0,
  },
];

const RAMPAGE_VOID_ZONES = [
  { id: "canyon-1", startX: 2040, endX: 2420, deathY: 1620 },      // Feature 2: Huge Chute Gap (380px void)
  { id: "canyon-2", startX: 6200, endX: 6660, deathY: 3420 },      // Feature 4: Massive Wooden Canyon Gap (460px void)
  { id: "canyon-3", startX: 15140, endX: 15640, deathY: 5800 },    // Feature 7: Wooden Mega Boot Gap (500px void)
  { id: "canyon-booter", startX: 18000, endX: 20700, deathY: 7820 }, // Feature 8: Canyon Booter (2700px void — 5.4x biggest gap)
];

const RAMPAGE_BOOTERS = [
  {
    id: "canyon-booter",
    triggerStartX: 17910,
    triggerEndX: 18035,
    minSpeedX: 6.5, // ~390 px/s required (no braking) to clear the 2700px chasm
    targetVx: 23.6, // ~1416 px/s launch horizontal speed
    targetVy: -12.2, // ~-732 px/s launch vertical speed (~27 deg, matching -0.46 lip)
    popupLabel: "CANYON BOOTER!",
  },
];

const RAMPAGE_WOOD_STRUCTURES = [
  { kind: "start-drop", x0: 240, x1: 860, deckThickness: 18, postDepth: 190 },
  { kind: "step-down", x0: 3760, x1: 4160, deckY0: 1796, tilt: 0.015, deckThickness: 28, anchorX: 3945, postDepth: 280 },
  { kind: "kicker", x0: 5860, x1: 6200, deckThickness: 18, postDepth: 230 },
  { kind: "kicker", x0: 14760, x1: 15140, deckThickness: 20, postDepth: 260 },
  { kind: "kicker", x0: 17560, x1: 18000, deckThickness: 24, postDepth: 340 },
];

const RAMPAGE_LOOPS = [
  {
    id: "rampage-loop-1",
    cx: 12700,
    cy: 4679.0 - 245, // 4434.0 (tangent to flat base deck at y = 4679.0)
    r: 245,
    deckY: 4679.0,
    minHoldVt: 3.0, // ~180 px/s tangential speed required to stay glued to upper loop
  },
];

function sampleRampageY(x) {
  if (x <= 280) return 240;

  // 1. Wooden Start Drop-In & Steep Red-Rock Chute (280 .. 1760)
  if (x <= 520) {
    const t = (x - 280) / (520 - 280);
    return bendCurve(t, 240, 240, 0.0, 0.76); // -> 331.2
  }
  if (x <= 840) {
    return 331.2 + (x - 520) * 0.76; // Wooden drop-in ramp -> 574.4
  }
  if (x <= 1100) {
    const t = (x - 840) / (1100 - 840);
    return bendCurve(t, 574.4, 260, 0.76, 0.52); // -> 740.8
  }
  if (x <= 1760) {
    return 740.8 + (x - 1100) * 0.52; // Fast sandstone chute -> 1084.0
  }

  // 2. Huge Chute Gap across Lethal Canyon Void #1 (1760 .. 3460)
  if (x <= 2040) {
    const t = (x - 1760) / (2040 - 1760);
    return bendCurve(t, 1084.0, 280, 0.52, -0.24); // Sandstone takeoff lip -> 1123.2
  }
  if (x < 2420) {
    return 2100; // Open Canyon Void #1 (no Matter.js terrain segments generated)
  }
  if (x <= 3160) {
    return 1295.0 + (x - 2420) * 0.54; // Long steep landing slope -> 1694.6
  }
  if (x <= 3460) {
    const t = (x - 3160) / (3460 - 3160);
    return bendCurve(t, 1694.6, 300, 0.54, 0.04); // -> 1781.6
  }

  // 3. Wooden Cliff-Edge Step-Down (3460 .. 5240)
  if (x <= 3940) {
    return 1781.6 + (x - 3460) * 0.04; // Mesa ledge anchoring wooden platform (3760..4160) -> 1800.8
  }
  if (x <= 4080) {
    const t = (x - 3940) / (4080 - 3940);
    return lerp(1800.8, 2135.0, smoothstep(t)); // Recessed cliff wall beneath wooden step-down
  }
  if (x <= 4900) {
    return 2135.0 + (x - 4080) * 0.54; // Sloped step-down landing -> 2577.8
  }
  if (x <= 5240) {
    const t = (x - 4900) / (5240 - 4900);
    return bendCurve(t, 2577.8, 340, 0.54, 0.26); // -> 2713.8
  }

  // 4. Massive Wooden Canyon Gap across Lethal Canyon Void #2 (5240 .. 7640)
  if (x <= 5860) {
    return 2713.8 + (x - 5240) * 0.26; // Fast canyon approach -> 2875.0
  }
  if (x <= 6200) {
    const t = (x - 5860) / (6200 - 5860);
    return bendCurve(t, 2875.0, 340, 0.26, -0.38); // Large wooden kicker -> 2854.6
  }
  if (x < 6660) {
    return 3900; // Open Canyon Void #2
  }
  if (x <= 7380) {
    return 3045.0 + (x - 6660) * 0.52; // Forgiving steep far-side landing -> 3419.4
  }
  if (x <= 7640) {
    const t = (x - 7380) / (7640 - 7380);
    return bendCurve(t, 3419.4, 260, 0.52, 0.20); // -> 3513.0
  }

  // 5. Sandstone Ridgeline Rollers & 3 Tabletop Jumps (7640 .. 11640)
  if (x <= 8000) {
    const t = (x - 7640) / (8000 - 7640);
    const env = Math.sin(t * Math.PI);
    return (
      3513.0 +
      (x - 7640) * 0.20 +
      env * Math.sin(t * Math.PI * 2) * 14
    ); // -> 3585.0
  }
  if (x <= 8960) return evalFlowJumpY(x, RAMPAGE_TABLETOPS[0]); // 3585.0 -> 3795.0
  if (x <= 9160) {
    const t = (x - 8960) / (9160 - 8960);
    return lerp(3795.0, 3835.0, t) + Math.sin(t * Math.PI) * 8; // -> 3835.0
  }
  if (x <= 10160) return evalFlowJumpY(x, RAMPAGE_TABLETOPS[1]); // 3835.0 -> 4055.0
  if (x <= 10360) {
    const t = (x - 10160) / (10360 - 10160);
    return lerp(4055.0, 4095.0, t) + Math.sin(t * Math.PI) * 8; // -> 4095.0
  }
  if (x <= 11400) return evalFlowJumpY(x, RAMPAGE_TABLETOPS[2]); // 4095.0 -> 4325.0
  if (x <= 11640) {
    return 4325.0 + (x - 11400) * 0.20; // -> 4373.0
  }

  // 6. Speed Chute & Wooden Loop-de-Loop (11640 .. 13840)
  if (x <= 11840) {
    const t = (x - 11640) / (11840 - 11640);
    return bendCurve(t, 4373.0, 200, 0.20, 0.52); // -> 4445.0
  }
  if (x <= 12190) {
    return 4445.0 + (x - 11840) * 0.52; // Steep loop speed-builder chute -> 4627.0
  }
  if (x <= 12390) {
    const t = (x - 12190) / (12390 - 12190);
    return bendCurve(t, 4627.0, 200, 0.52, 0.0); // Smooth level-out into loop deck -> 4679.0
  }
  if (x <= 13020) {
    return 4679.0; // Flat wooden loop base deck (cx=12700)
  }
  if (x <= 13320) {
    const t = (x - 13020) / (13320 - 13020);
    return bendCurve(t, 4679.0, 300, 0.0, 0.20); // Smooth loop exit drop -> 4709.0
  }
  if (x <= 13840) {
    return 4709.0 + (x - 13320) * 0.20; // -> 4813.0
  }

  // 7. Wooden Mega Boot across Lethal Canyon Void #3 (13840 .. 16800)
  if (x <= 14140) {
    const t = (x - 13840) / (14140 - 13840);
    return bendCurve(t, 4813.0, 300, 0.20, 0.44); // -> 4909.0
  }
  if (x <= 14760) {
    return 4909.0 + (x - 14140) * 0.44; // Mega boot speed build -> 5181.8
  }
  if (x <= 15140) {
    const t = (x - 14760) / (15140 - 14760);
    return bendCurve(t, 5181.8, 380, 0.44, -0.40); // Wooden mega boot -> 5189.4
  }
  if (x < 15640) {
    return 6220; // Open Canyon Void #3 (500px)
  }
  if (x <= 16480) {
    return 5415.0 + (x - 15640) * 0.50; // Wide sweeping landing -> 5835.0
  }
  if (x <= 16800) {
    const t = (x - 16480) / (16800 - 16480);
    return bendCurve(t, 5835.0, 320, 0.50, 0.24); // -> 5953.4
  }

  // 8. Finale — Canyon Booter Super-Long Gap (2,700px Open Void) & Sweeping Finish Runout (16800 .. 23600)
  if (x <= 17040) {
    const t = (x - 16800) / (17040 - 16800);
    return bendCurve(t, 5953.4, 240, 0.24, 0.62); // -> 6056.6
  }
  if (x <= 17560) {
    return 6056.6 + (x - 17040) * 0.62; // Steep high-speed sandstone chute -> 6379.0
  }
  if (x <= 18000) {
    const t = (x - 17560) / (18000 - 17560);
    return bendCurve(t, 6379.0, 440, 0.62, -0.46); // Massive wooden Canyon Booter ramp -> 6414.2
  }
  if (x < 20700) {
    return 8500; // Open Canyon Void #4 (2,700px wide — 5.4x biggest gap)
  }
  if (x <= 22100) {
    return 7420.0 + (x - 20700) * 0.56; // Steep forgiving far-side landing -> 8204.0
  }
  if (x <= 22540) {
    const t = (x - 22100) / (22540 - 22100);
    return bendCurve(t, 8204.0, 440, 0.56, 0.04); // -> 8336.0
  }
  if (x <= 23240) {
    return 8336.0 + (x - 22540) * 0.04; // Finish runout (Finish Banner at x=22920) -> 8364.0
  }
  const t = Math.min(1, (x - 23240) / (23600 - 23240));
  return lerp(8364.0, 8140.0, smoothstep(t));
}

const RAMPAGE_SECTIONS = [
  { id: 1, name: "1. Wooden Start Drop-In", startX: 0, endX: 1650 },
  { id: 2, name: "2. Huge Chute Canyon Gap", startX: 1650, endX: 3400 },
  { id: 3, name: "3. Cliff-Edge Step-Down", startX: 3400, endX: 5200 },
  { id: 4, name: "4. Massive Wooden Canyon Gap", startX: 5200, endX: 7600 },
  { id: 5, name: "5. Sandstone Ridgeline Tabletops", startX: 7600, endX: 11640 },
  { id: 6, name: "6. Wooden Loop-de-Loop", startX: 11640, endX: 13840 },
  { id: 7, name: "7. Mega Boot & Canyon Booter", startX: 13840, endX: 23600 },
];

function buildRampageConfig() {
  return {
    id: "rampage",
    name: "Brown Border Collie Rampage",
    difficulty: "double-black",
    kicker: "RAMPAGE COMPLETE · SOUTHERN UTAH",
    parTime: 46,
    seed: 44199,
    minX: -960,
    maxX: 23600,
    stepX: 20, // Divides all void boundaries (2040, 2420, 6200, 6660, 15140, 15640, 18000, 20700) cleanly
    hardImpactCrashSpeed: 0,
    hardImpactCrashReason: "",
    stormCountdownSec: 3.5,
    stormSpeed: 380,
    startGateX: 245,
    finishX: 22920,
    creekRange: null,
    sections: RAMPAGE_SECTIONS,
    jumpZones: [
      { id: "rampage-gap-1", kind: "gap", startX: 1760, lipX: 2040, deckEndX: 2420, landEndX: 3160 },
      { id: "rampage-gap-2", kind: "gap", startX: 5860, lipX: 6200, deckEndX: 6660, landEndX: 7380 },
      ...RAMPAGE_TABLETOPS,
      { id: "rampage-gap-3", kind: "gap", startX: 14760, lipX: 15140, deckEndX: 15640, landEndX: 16480 },
      { id: "rampage-booter", kind: "gap", startX: 17560, lipX: 18000, deckEndX: 20700, landEndX: 22100 },
    ],
    voidZones: RAMPAGE_VOID_ZONES,
    booterZones: RAMPAGE_BOOTERS,
    woodStructures: RAMPAGE_WOOD_STRUCTURES,
    loops: RAMPAGE_LOOPS,
    catchBerms: [],
    leafZones: [],
    rockZones: [],
    lipZones: [
      [1780, 2060],
      [3920, 4175],
      [5880, 6220],
      ...RAMPAGE_TABLETOPS.map((j) => [j.startX + 40, j.lipX + 55]),
      [14780, 15160],
      [17580, 18020],
    ],
    signposts: [
      { x: 1700, label: "CANYON!" },
      { x: 3680, label: "STEP-DOWN!" },
      { x: 5760, label: "MEGA GAP!" },
      { x: 7820, label: "TABLETOPS" },
      { x: 11920, label: "LOOP!", sublabel: "FULL SPEED", style: "loop" },
      { x: 14640, label: "MEGA BOOT!" },
      { x: 17320, label: "BOOTER!", sublabel: "FULL SEND", style: "booter" },
    ],
    theme: {
      biome: "desert",
      dirtFill: "#F2E2D0",
      dirtWash: "rgba(192, 92, 52, 0.34)",
      mossWash: "rgba(218, 146, 82, 0.24)",
      dustColor: "rgba(186, 84, 48, 0.56)",
      dirtColor: "#B85532",
      rockJaggedness: 0.32,
    },
    sampleTerrainY: sampleRampageY,
    populateFeatures({ addWoodDeck, addBoulder, sampleY }) {
      // Feature 3: Cantilevered Wooden Cliff-Edge Step-Down jutting out from mesa shelf
      addWoodDeck(3960, 1796, 400, 28, 0.015);

      // Anchoring red-rock sandstone outcrops tucked under cliff drop shoulders (off ride line)
      addBoulder(3955, 1890, 32, true);
      addBoulder(3985, 1965, 38, true);
      addBoulder(4020, 2045, 36, true);
    },
    skipTrailPropAt(px) {
      if (px > 12310 && px < 13100) return true;
      for (const vz of RAMPAGE_VOID_ZONES) {
        if (px > vz.startX - 80 && px < vz.endX + 80) return true;
      }
      for (const ws of RAMPAGE_WOOD_STRUCTURES) {
        if (px > ws.x0 - 40 && px < ws.x1 + 40) return true;
      }
      return false;
    },
  };
}

// ============================================================================
// SHARED LEVEL BUILDER
// ============================================================================
export function createLevel(world, trackId = "basmati-peak-ridge") {
  const cfg =
    trackId === "blueslick"
      ? buildBlueslickConfig()
      : trackId === "soamer-limpson"
      ? buildSoamerLimpsonConfig()
      : trackId === "frontdoor"
      ? buildFrontdoorConfig()
      : trackId === "rampage"
      ? buildRampageConfig()
      : buildBasmatiPeakRidgeConfig();
  const rand = mulberry32(cfg.seed);
  const stepX = cfg.stepX || 28;
  const minX = cfg.minX;
  const maxX = cfg.maxX;
  const sampleY = cfg.sampleTerrainY;

  const terrainPoints = [];
  for (let x = minX; x <= maxX; x += stepX) {
    terrainPoints.push({ x, y: sampleY(x) });
  }

  const bodies = [];
  const logs = [];
  const slabs = [];
  const woodDecks = [];
  const boulders = [];

  const rockZones = cfg.rockZones || [];
  const voidZones = cfg.voidZones || [];
  const woodStructures = cfg.woodStructures || [];
  const isDesert = cfg.theme?.biome === "desert";

  function isStrictlyInsideVoid(x) {
    for (let i = 0; i < voidZones.length; i++) {
      if (x > voidZones[i].startX && x < voidZones[i].endX) return true;
    }
    return false;
  }

  function isWoodSegment(x) {
    for (let i = 0; i < woodStructures.length; i++) {
      const ws = woodStructures[i];
      if ((ws.kind === "start-drop" || ws.kind === "kicker") && x >= ws.x0 && x <= ws.x1) {
        return true;
      }
    }
    return false;
  }

  // 1. Build continuous smooth-colliding static terrain segments (skipping open canyon voids)
  const segThickness = 64;
  for (let i = 0; i < terrainPoints.length - 1; i++) {
    const p0 = terrainPoints[i];
    const p1 = terrainPoints[i + 1];
    const midX = (p0.x + p1.x) * 0.5;
    if (isStrictlyInsideVoid(p0.x) || isStrictlyInsideVoid(p1.x) || isStrictlyInsideVoid(midX)) {
      continue;
    }

    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);

    const nx = -dy / len;
    const ny = dx / len;
    const cx = midX + nx * (segThickness * 0.5);
    const cy = (p0.y + p1.y) * 0.5 + ny * (segThickness * 0.5);

    let isRockZone = false;
    for (let rzi = 0; rzi < rockZones.length; rzi++) {
      if (midX >= rockZones[rzi].startX && midX <= rockZones[rzi].endX) {
        isRockZone = true;
        break;
      }
    }
    const isWood = !isRockZone && isWoodSegment(midX);

    const seg = Bodies.rectangle(cx, cy, len + 2.5, segThickness, {
      isStatic: true,
      angle,
      friction: isRockZone ? 0.9 : isWood ? 0.88 : 0.92,
      restitution: 0.04,
      collisionFilter: { category: COLLISION_CAT.TERRAIN },
      label: isRockZone ? "terrain-rock" : isWood ? "terrain-wood" : "terrain-dirt",
      plugin: { surface: isRockZone ? "rock" : isWood ? "wood" : "dirt" },
    });
    bodies.push(seg);
  }

  // Vertical sandstone cliff walls framing each open canyon void (no floor connecting gap)
  for (let vi = 0; vi < voidZones.length; vi++) {
    const vz = voidZones[vi];
    const leftTop = sampleY(vz.startX) + 10;
    const rightTop = sampleY(vz.endX) + 10;
    const leftWallH = Math.max(480, vz.deathY - leftTop + 200);
    const rightWallH = Math.max(480, vz.deathY - rightTop + 200);
    bodies.push(
      Bodies.rectangle(vz.startX - 24, leftTop + leftWallH * 0.5, 48, leftWallH, {
        isStatic: true,
        collisionFilter: { category: COLLISION_CAT.TERRAIN },
        label: "canyon-wall-left",
        plugin: { surface: "rock" },
      }),
      Bodies.rectangle(vz.endX + 24, rightTop + rightWallH * 0.5, 48, rightWallH, {
        isStatic: true,
        collisionFilter: { category: COLLISION_CAT.TERRAIN },
        label: "canyon-wall-right",
        plugin: { surface: "rock" },
      })
    );
  }

  // Build dynamic entry/exit collision rings for any Loop-de-Loop structures
  const loops = [];
  const loopConfigs = cfg.loops || [];
  for (let li = 0; li < loopConfigs.length; li++) {
    const lc = loopConfigs[li];
    const segCount = 48;
    const dTheta = (Math.PI * 2) / segCount;
    const thickness = 32;
    const chordLen = 2 * lc.r * Math.sin(dTheta * 0.5) + 3.0;
    const entrySegs = [];
    const exitSegs = [];

    for (let k = 0; k < segCount; k++) {
      const thetaMid = Math.PI * 0.5 - (k + 0.5) * dTheta;
      const segAngle = thetaMid - Math.PI * 0.5;
      const radOut = lc.r + thickness * 0.5;
      const sx = lc.cx + Math.cos(thetaMid) * radOut;
      const sy = lc.cy + Math.sin(thetaMid) * radOut;
      const seg = Bodies.rectangle(sx, sy, chordLen, thickness, {
        isStatic: true,
        angle: segAngle,
        friction: 0.72,
        restitution: 0.0,
        collisionFilter: { category: COLLISION_CAT.TERRAIN },
        label: "terrain-wood",
        plugin: { surface: "wood", isLoop: true },
      });
      bodies.push(seg);
      if (k < segCount / 2) {
        entrySegs.push(seg);
      } else {
        exitSegs.push(seg);
      }
    }

    const loopObj = {
      ...lc,
      phase: "approach",
      reachedTop: false,
      completed: false,
      setPhase(nextPhase) {
        this.phase = nextPhase;
        const entryCat =
          nextPhase === "approach" || nextPhase === "inside" ? COLLISION_CAT.TERRAIN : 0;
        const exitCat =
          nextPhase === "inside" || nextPhase === "exiting" || nextPhase === "done"
            ? COLLISION_CAT.TERRAIN
            : 0;
        for (let i = 0; i < entrySegs.length; i++) {
          entrySegs[i].collisionFilter.category = entryCat;
        }
        for (let i = 0; i < exitSegs.length; i++) {
          exitSegs[i].collisionFilter.category = exitCat;
        }
      },
    };
    loopObj.setPhase("approach");
    loops.push(loopObj);
  }

  // Left start boundary wall so player can't reverse off-screen
  bodies.push(
    Bodies.rectangle(-180, 120, 60, 420, {
      isStatic: true,
      collisionFilter: { category: COLLISION_CAT.TERRAIN },
      label: "boundary-wall",
      plugin: { surface: "rock" },
    })
  );

  // Shared obstacle helpers
  function addLog(x, y, radius, mossSide = -1) {
    const logBody = Bodies.circle(x, y, radius, {
      isStatic: true,
      friction: 0.78,
      restitution: 0.06,
      collisionFilter: { category: COLLISION_CAT.TERRAIN },
      label: "obstacle-log",
      plugin: { surface: "log" },
    });
    bodies.push(logBody);
    logs.push({
      x,
      y,
      r: radius,
      mossAngle: -Math.PI * 0.5 + mossSide * 0.25,
      rings: 3 + Math.floor(rand() * 3),
      seed: rand() * 1000,
    });
  }

  function addGraniteSlab(x, topY, width, height, tilt = 0) {
    const slabBody = Bodies.rectangle(x, topY + height * 0.5, width, height, {
      isStatic: true,
      angle: tilt,
      chamfer: { radius: 7 },
      friction: 0.88,
      restitution: 0.04,
      collisionFilter: { category: COLLISION_CAT.TERRAIN },
      label: "obstacle-rock",
      plugin: { surface: "rock" },
    });
    bodies.push(slabBody);
    slabs.push({
      x,
      y: topY + height * 0.5,
      w: width,
      h: height,
      topY,
      angle: tilt,
      seed: rand() * 1000,
    });
  }

  function addWoodDeck(x, topY, width, height, tilt = 0) {
    const deckBody = Bodies.rectangle(x, topY + height * 0.5, width, height, {
      isStatic: true,
      angle: tilt,
      chamfer: { radius: 4 },
      friction: 0.88,
      restitution: 0.04,
      collisionFilter: { category: COLLISION_CAT.TERRAIN },
      label: "obstacle-wood",
      plugin: { surface: "wood" },
    });
    bodies.push(deckBody);
    woodDecks.push({
      x,
      y: topY + height * 0.5,
      w: width,
      h: height,
      topY,
      angle: tilt,
      seed: rand() * 1000,
    });
  }

  function addBoulder(x, y, r, jagged = false) {
    const bBody = Bodies.circle(x, y, r, {
      isStatic: true,
      friction: 0.9,
      restitution: 0.05,
      collisionFilter: { category: COLLISION_CAT.TERRAIN },
      label: "obstacle-boulder",
      plugin: { surface: "rock" },
    });
    bodies.push(bBody);
    boulders.push({
      x,
      y,
      r,
      seed: rand() * 1000,
      hasMoss: !isDesert && rand() > 0.45,
      isDesert,
      jagged,
    });
  }

  cfg.populateFeatures({ addLog, addGraniteSlab, addWoodDeck, addBoulder, rand, sampleY });

  // Add all static level bodies to the physics world
  Composite.add(world, bodies);

  // 1. Far misty Blue Ridge mountain layers (parallax)
  const mountainLayers = [0, 1, 2].map((layerIdx) => {
    const pts = [];
    const span = 5400;
    const step = 110;
    const baseAmp = 95 - layerIdx * 20;
    const freq1 = 0.0014 + layerIdx * 0.0005;
    const freq2 = 0.0038 + layerIdx * 0.0011;
    const phase = layerIdx * 2.1 + 0.7;
    for (let x = -400; x <= span; x += step) {
      const h =
        Math.sin(x * freq1 + phase) * baseAmp +
        Math.cos(x * freq2 + phase * 1.7) * (baseAmp * 0.42) +
        Math.sin(x * 0.009 + layerIdx) * 14;
      pts.push({ x, y: h });
    }
    return { layerIdx, pts };
  });

  // 2. Midground flora/landforms: Pisgah forest trees or sparse Southern Utah desert scrub & hoodoo spires
  const midgroundTrees = [];
  const treeSpanX = Math.ceil(maxX * 0.72);
  const treeStepBase = isDesert ? 155 : 95;
  for (let tx = -400; tx <= treeSpanX; tx += treeStepBase + rand() * 115) {
    const roll = rand();
    if (isDesert) {
      const type = roll < 0.52 ? "sagebrush" : roll < 0.84 ? "yucca" : "butte-spire";
      midgroundTrees.push({
        x: tx,
        type,
        height: type === "butte-spire" ? 130 + rand() * 95 : type === "yucca" ? 44 + rand() * 28 : 34 + rand() * 24,
        width: type === "butte-spire" ? 56 + rand() * 44 : 44 + rand() * 34,
        lean: (rand() - 0.5) * 0.08,
        seed: rand() * 1000,
        layer: rand() < 0.45 ? 0 : 1,
      });
    } else {
      const type = roll < 0.42 ? "hemlock" : roll < 0.78 ? "poplar" : "rhodo";
      midgroundTrees.push({
        x: tx,
        type,
        height: type === "rhodo" ? 55 + rand() * 35 : 190 + rand() * 140,
        width: type === "rhodo" ? 65 + rand() * 55 : 44 + rand() * 34,
        lean: (rand() - 0.5) * 0.09,
        seed: rand() * 1000,
        layer: rand() < 0.45 ? 0 : 1,
      });
    }
  }

  // 3. Foreground trailside props: sketchy forest flora OR sparse desert sage/scrub/redstone
  const trailProps = [];
  const propMaxX = cfg.finishX + 420;
  const propStepBase = isDesert ? 105 : 65;
  for (let px = 40; px <= propMaxX; px += propStepBase + rand() * 95) {
    if (cfg.skipTrailPropAt(px)) continue;
    const ty = sampleY(px);
    const roll = rand();
    const kind = isDesert
      ? roll < 0.48
        ? "sage"
        : roll < 0.8
        ? "scrub"
        : "redstone"
      : roll < 0.52
      ? "fern"
      : roll < 0.8
      ? "grass"
      : "root";
    trailProps.push({
      x: px,
      y: ty,
      kind,
      scale: 0.7 + rand() * 0.65,
      flip: rand() > 0.5 ? 1 : -1,
      seed: rand() * 1000,
    });
  }

  // 4. Pre-generated brown & orange fall leaf carpet on steep chutes
  const fallLeaves = [];
  const leafZones = cfg.leafZones || [];
  const leafPalette = ["#D96B27", "#E08434", "#B84A24", "#8C522E", "#704225", "#D49A3A"];
  for (let zi = 0; zi < leafZones.length; zi++) {
    const z = leafZones[zi];
    for (let lx = z.startX; lx <= z.endX; lx += 9 + rand() * 5) {
      const ty = sampleY(lx);
      const slope = Math.atan2(sampleY(lx + 10) - sampleY(lx - 10), 20);
      const nx = -Math.sin(slope);
      const ny = Math.cos(slope);
      for (let layer = 0; layer < 2; layer++) {
        const normalOff = (layer === 0 ? -3.5 + rand() * 4.5 : 2 + rand() * 6);
        fallLeaves.push({
          x: lx + nx * normalOff + (rand() - 0.5) * 4,
          y: ty + ny * normalOff + (rand() - 0.5) * 2,
          rx: 5 + rand() * 4,
          ry: 2.6 + rand() * 2.0,
          angle: slope + (rand() - 0.5) * 0.75,
          color: leafPalette[Math.floor(rand() * leafPalette.length)],
        });
      }
    }
  }

  // Fast terrain height lookup (includes slab tops, wood decks & deep open canyon voids)
  function getTerrainY(x) {
    for (let i = 0; i < voidZones.length; i++) {
      const vz = voidZones[i];
      if (x > vz.startX && x < vz.endX) {
        return vz.deathY + 420;
      }
    }
    let y = sampleY(x);
    for (let i = 0; i < slabs.length; i++) {
      const s = slabs[i];
      const hw = s.w * 0.5 * Math.cos(s.angle || 0);
      if (x >= s.x - hw && x <= s.x + hw) {
        const slabY = s.topY + (x - s.x) * Math.tan(s.angle || 0);
        if (slabY < y) y = slabY;
      }
    }
    for (let i = 0; i < woodDecks.length; i++) {
      const d = woodDecks[i];
      const hw = d.w * 0.5 * Math.cos(d.angle || 0);
      if (x >= d.x - hw && x <= d.x + hw) {
        const deckY = d.topY + (x - d.x) * Math.tan(d.angle || 0);
        if (deckY < y) y = deckY;
      }
    }
    return y;
  }

  function getSlopeAngle(x) {
    const y1 = getTerrainY(x - 24);
    const y2 = getTerrainY(x + 24);
    return Math.atan2(y2 - y1, 48);
  }

  function getSectionAt(x) {
    for (let i = cfg.sections.length - 1; i >= 0; i--) {
      if (x >= cfg.sections[i].startX) return cfg.sections[i];
    }
    return cfg.sections[0];
  }

  function isNearJumpLip(x) {
    const zones = cfg.lipZones;
    if (!zones) return false;
    for (let i = 0; i < zones.length; i++) {
      if (x >= zones[i][0] && x <= zones[i][1]) return true;
    }
    return false;
  }

  function isOnLeaves(x) {
    const zones = cfg.leafZones;
    if (!zones) return false;
    for (let i = 0; i < zones.length; i++) {
      if (x >= zones[i].startX && x <= zones[i].endX) return true;
    }
    return false;
  }

  return {
    id: cfg.id,
    name: cfg.name,
    difficulty: cfg.difficulty || "blue",
    kicker: cfg.kicker,
    parTime: cfg.parTime,
    spawn: { x: 145, y: sampleY(145) - 66 },
    startGateX: cfg.startGateX,
    finishX: cfg.finishX,
    finishY: sampleY(cfg.finishX),
    creekRange: cfg.creekRange,
    jumpZones: cfg.jumpZones || [],
    catchBerms: cfg.catchBerms || [],
    leafZones,
    rockZones,
    voidZones,
    booterZones: cfg.booterZones || [],
    woodStructures,
    woodDecks,
    loops,
    fallLeaves,
    hardImpactCrashSpeed: cfg.hardImpactCrashSpeed || 0,
    hardImpactCrashReason: cfg.hardImpactCrashReason || "",
    stormCountdownSec: cfg.stormCountdownSec,
    stormSpeed: cfg.stormSpeed,
    signposts: cfg.signposts || [],
    theme: cfg.theme,
    terrainPoints,
    logs,
    slabs,
    boulders,
    mountainLayers,
    midgroundTrees,
    trailProps,
    sections: cfg.sections,
    getTerrainY,
    getSlopeAngle,
    getSectionAt,
    isNearJumpLip,
    isOnLeaves,
  };
}
