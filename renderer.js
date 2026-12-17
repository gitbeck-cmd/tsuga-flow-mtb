// Pisgah Sketchbook 2D Renderer
// Minimalist hand-drawn ink-on-paper aesthetic (#F7F5EE paper, #1E1E1E ink,
// #3A5A40 forest green, #6F4E37 dirt brown, #C68B59 gold/bronze stanchions).

import { BIKE_DIMS, localToWorld } from "./bike.js";

const COLORS = {
  paper: "#F7F5EE",
  ink: "#1E1E1E",
  inkSoft: "rgba(30, 30, 30, 0.42)",
  inkLight: "rgba(30, 30, 30, 0.2)",
  forest: "#3A5A40",
  forestWash: "rgba(58, 90, 64, 0.24)",
  forestDeep: "rgba(42, 68, 48, 0.34)",
  dirt: "#6F4E37",
  dirtWash: "rgba(111, 78, 55, 0.22)",
  dirtFill: "#EFEAE0",
  graniteWash: "rgba(124, 122, 114, 0.36)",
  bronze: "#C68B59",
  bronzeHi: "#E3B486",
  waterWash: "rgba(86, 134, 136, 0.25)",
  danger: "#9B2C2C",
};

// Fast deterministic hash for non-boiling static sketch jitter
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// Create a seamless offscreen sketchbook paper grain tile once
function createPaperPattern(ctx) {
  const size = 256;
  const off = document.createElement("canvas");
  off.width = size;
  off.height = size;
  const octx = off.getContext("2d");

  octx.fillStyle = COLORS.paper;
  octx.fillRect(0, 0, size, size);

  // Subtle paper tooth speckles
  for (let i = 0; i < 650; i++) {
    const x = hash(i * 1.13) * size;
    const y = hash(i * 2.71 + 19) * size;
    const r = 0.5 + hash(i * 3.9) * 1.1;
    const dark = hash(i * 5.3) > 0.45;
    octx.fillStyle = dark ? "rgba(111, 78, 55, 0.045)" : "rgba(255, 255, 255, 0.35)";
    octx.fillRect(x, y, r, r);
  }

  // Fine organic paper fibers
  octx.strokeStyle = "rgba(111, 78, 55, 0.038)";
  octx.lineWidth = 0.8;
  for (let i = 0; i < 42; i++) {
    const x = hash(i * 7.1 + 100) * size;
    const y = hash(i * 9.3 + 200) * size;
    const a = hash(i * 4.7) * Math.PI * 2;
    const len = 6 + hash(i * 6.2) * 14;
    octx.beginPath();
    octx.moveTo(x, y);
    octx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    octx.stroke();
  }

  return ctx.createPattern(off, "repeat");
}

// Hand-inked slightly organic line with optional double-sketch pass
function sketchLine(ctx, x1, y1, x2, y2, seed = 1, jitter = 1.2) {
  const mx = (x1 + x2) * 0.5 + (hash(seed) - 0.5) * jitter * 2;
  const my = (y1 + y2) * 0.5 + (hash(seed + 11) - 0.5) * jitter * 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(mx, my, x2, y2);
  ctx.stroke();
}

const MAX_VIEW_W = 1280;
const MAX_VIEW_H = 720;
const MAX_DPR = 1.5;

export function createRenderer(canvas) {
  const ctx = canvas.getContext("2d", { alpha: false });
  let paperPattern = createPaperPattern(ctx);

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const parent = canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : null;
    const rawW = rect && rect.width > 0 ? rect.width : window.innerWidth;
    const rawH = rect && rect.height > 0 ? rect.height : window.innerHeight;
    const w = Math.max(320, Math.min(MAX_VIEW_W, Math.round(rawW)));
    const h = Math.max(180, Math.min(MAX_VIEW_H, Math.round(rawH)));
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h, dpr };
  }

  let view = resize();

  canvas.addEventListener("contextrestored", () => {
    paperPattern = createPaperPattern(ctx);
    view = resize();
  });

  // Draw misty Blue Ridge mountains OR Southern Utah stepped red-rock mesas
  function drawBlueRidgeParallax(cam, level, w, h) {
    const isDesert = level && level.theme && level.theme.biome === "desert";
    if (isDesert) {
      // Warm Southern Utah desert canyon sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
      skyGrad.addColorStop(0, "rgba(232, 168, 120, 0.28)");
      skyGrad.addColorStop(0.45, "rgba(245, 212, 174, 0.14)");
      skyGrad.addColorStop(1, "rgba(192, 92, 52, 0.06)");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      const mesaLayers = [
        {
          factorX: 0.045,
          baseY: h * 0.45,
          mesaWidth: 420,
          amp: 78,
          fill: "rgba(196, 108, 72, 0.13)",
          stroke: "rgba(92, 42, 24, 0.22)",
        },
        {
          factorX: 0.09,
          baseY: h * 0.56,
          mesaWidth: 340,
          amp: 64,
          fill: "rgba(182, 86, 48, 0.18)",
          stroke: "rgba(74, 34, 20, 0.28)",
        },
        {
          factorX: 0.15,
          baseY: h * 0.67,
          mesaWidth: 280,
          amp: 48,
          fill: "rgba(156, 68, 38, 0.22)",
          stroke: "rgba(48, 24, 16, 0.34)",
        },
      ];

      for (let i = 0; i < mesaLayers.length; i++) {
        const L = mesaLayers[i];
        const offsetY = L.baseY - cam.y * (L.factorX * 0.11);
        const step = 28;

        ctx.save();
        ctx.beginPath();
        for (let sx = -step; sx <= w + step; sx += step) {
          const wx = sx + cam.x * L.factorX;
          const cell = Math.floor(wx / L.mesaWidth);
          const localT = (wx - cell * L.mesaWidth) / L.mesaWidth;
          const hasMesa = hash(cell * 7.3 + i * 19.1) > 0.32;
          const flatTop = -L.amp * (0.55 + hash(cell * 3.7 + i) * 0.5);
          let profile = 12 * Math.sin(wx * 0.008 + i);
          if (hasMesa) {
            if (localT > 0.14 && localT < 0.26) {
              const up = (localT - 0.14) / 0.12;
              profile = flatTop * (up * up * (3 - 2 * up));
            } else if (localT >= 0.26 && localT <= 0.72) {
              profile = flatTop + Math.sin(wx * 0.014) * 2.5;
            } else if (localT > 0.72 && localT < 0.85) {
              const dn = 1 - (localT - 0.72) / 0.13;
              profile = flatTop * (dn * dn * (3 - 2 * dn));
            }
          }
          const sy = offsetY + profile;
          if (sx === -step) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }

        ctx.strokeStyle = L.stroke;
        ctx.lineWidth = 1.3;
        ctx.stroke();

        ctx.lineTo(w + step, h + 120);
        ctx.lineTo(-step, h + 120);
        ctx.closePath();
        ctx.fillStyle = L.fill;
        ctx.fill();
        ctx.restore();
      }
      return;
    }

    const layers = [
      {
        factorX: 0.045,
        baseY: h * 0.43,
        amp: 92,
        f1: 0.0014,
        f2: 0.0038,
        phase: 0.7,
        fill: "rgba(58, 90, 64, 0.085)",
        stroke: "rgba(30, 30, 30, 0.15)",
      },
      {
        factorX: 0.09,
        baseY: h * 0.53,
        amp: 72,
        f1: 0.0019,
        f2: 0.0049,
        phase: 2.8,
        fill: "rgba(58, 90, 64, 0.125)",
        stroke: "rgba(30, 30, 30, 0.22)",
      },
      {
        factorX: 0.15,
        baseY: h * 0.64,
        amp: 54,
        f1: 0.0024,
        f2: 0.0061,
        phase: 4.9,
        fill: "rgba(58, 90, 64, 0.16)",
        stroke: "rgba(30, 30, 30, 0.27)",
      },
    ];

    // Subtle sunlit ridge watercolor glow in upper sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.65);
    skyGrad.addColorStop(0, "rgba(235, 232, 218, 0.25)");
    skyGrad.addColorStop(0.55, "rgba(247, 245, 238, 0.0)");
    skyGrad.addColorStop(1, "rgba(58, 90, 64, 0.05)");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < layers.length; i++) {
      const L = layers[i];
      const offsetY = L.baseY - cam.y * (L.factorX * 0.12);
      const step = 36;

      ctx.save();
      ctx.beginPath();
      for (let sx = -step; sx <= w + step; sx += step) {
        const wx = sx + cam.x * L.factorX;
        const ridgeH =
          Math.sin(wx * L.f1 + L.phase) * L.amp +
          Math.cos(wx * L.f2 + L.phase * 1.7) * (L.amp * 0.42) +
          Math.sin(wx * 0.009 + i) * 11;
        const sy = offsetY + ridgeH;
        if (sx === -step) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }

      // Stroke clean ridgeline first before closing downward fill polygon
      ctx.strokeStyle = L.stroke;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.lineTo(w + step, h + 120);
      ctx.lineTo(-step, h + 120);
      ctx.closePath();
      ctx.fillStyle = L.fill;
      ctx.fill();
      ctx.restore();
    }
  }

  // Draw Pisgah midground trees (tulip poplars, hemlocks, rhododendron thickets)
  function drawMidgroundForest(cam, level, w, h) {
    for (let layerIdx = 0; layerIdx <= 1; layerIdx++) {
      const parallax = layerIdx === 0 ? 0.24 : 0.42;
      const alpha = layerIdx === 0 ? 0.2 : 0.32;
      const groundHorizon = h * (layerIdx === 0 ? 0.78 : 0.88);
      const wrapSpan = 8600;

      ctx.save();
      for (let i = 0; i < level.midgroundTrees.length; i++) {
        const tree = level.midgroundTrees[i];
        if (tree.layer !== layerIdx) continue;

        let sx = ((tree.x - cam.x * parallax) % wrapSpan + wrapSpan) % wrapSpan - 220;
        if (sx < -160 || sx > w + 160) continue;

        const sy = groundHorizon + Math.sin(tree.x * 0.004) * 32 - (cam.y - 400) * (parallax * 0.08);
        const th = tree.height * (layerIdx === 0 ? 0.82 : 1.0);
        const tw = tree.width * (layerIdx === 0 ? 0.82 : 1.0);

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(tree.lean);

        if (tree.type === "sagebrush") {
          // Sparse silvery-sage desert shrub cluster
          ctx.fillStyle = `rgba(116, 134, 98, ${alpha * 0.85})`;
          ctx.strokeStyle = `rgba(46, 36, 28, ${alpha * 0.95})`;
          ctx.lineWidth = 1.2;
          for (let b = -2; b <= 2; b++) {
            const bx = b * (tw * 0.2);
            const by = 18 - Math.abs(b) * 2 - hash(tree.seed + b) * 10;
            const br = 10 + hash(tree.seed + b * 3) * 8;
            ctx.beginPath();
            ctx.ellipse(bx, by, br * 1.15, br * 0.85, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else if (tree.type === "yucca") {
          // Spiky desert yucca / agave leaves
          ctx.strokeStyle = `rgba(88, 114, 72, ${alpha * 1.2})`;
          ctx.lineWidth = 2.0;
          ctx.lineCap = "round";
          for (let f = -3; f <= 3; f++) {
            const ang = -Math.PI * 0.5 + f * 0.26;
            const len = th * (0.68 + (3 - Math.abs(f)) * 0.08);
            ctx.beginPath();
            ctx.moveTo(0, 24);
            ctx.quadraticCurveTo(Math.cos(ang) * len * 0.55, 24 + Math.sin(ang) * len * 0.45, Math.cos(ang) * len, 24 + Math.sin(ang) * len);
            ctx.stroke();
          }
        } else if (tree.type === "butte-spire") {
          // Tall weathered Utah sandstone spire / hoodoo silhouette
          ctx.fillStyle = `rgba(182, 92, 54, ${alpha * 0.72})`;
          ctx.strokeStyle = `rgba(54, 28, 18, ${alpha * 0.95})`;
          ctx.lineWidth = 1.4;
          const bw = tw * 0.65;
          ctx.beginPath();
          ctx.moveTo(-bw * 0.85, 65);
          ctx.lineTo(-bw * 0.55, -th * 0.55);
          ctx.lineTo(-bw * 0.36, -th * 0.92);
          ctx.lineTo(bw * 0.32, -th * 0.96);
          ctx.lineTo(bw * 0.52, -th * 0.5);
          ctx.lineTo(bw * 0.9, 65);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (tree.type === "hemlock") {
          // Tall tapered Pisgah eastern hemlock with feathery tiered boughs
          ctx.strokeStyle = `rgba(30, 30, 30, ${alpha * 1.15})`;
          ctx.lineWidth = layerIdx === 0 ? 1.5 : 2.1;
          ctx.beginPath();
          ctx.moveTo(0, 60);
          ctx.lineTo(0, -th);
          ctx.stroke();

          ctx.fillStyle = `rgba(58, 90, 64, ${alpha * 0.72})`;
          ctx.strokeStyle = `rgba(30, 30, 30, ${alpha * 0.9})`;
          ctx.lineWidth = 1.1;
          const tiers = 6;
          for (let t = 0; t < tiers; t++) {
            const frac = t / tiers;
            const yTop = -th + frac * th * 0.78;
            const span = tw * (0.25 + frac * 0.85);
            const drop = th * 0.18;
            ctx.beginPath();
            ctx.moveTo(0, yTop);
            ctx.quadraticCurveTo(-span * 0.55, yTop + drop * 0.55, -span, yTop + drop);
            ctx.lineTo(span, yTop + drop);
            ctx.quadraticCurveTo(span * 0.55, yTop + drop * 0.55, 0, yTop);
            ctx.fill();
            ctx.stroke();
          }
        } else if (tree.type === "poplar") {
          // Tall straight Tulip Poplar trunk with high sketchy watercolor canopy
          ctx.strokeStyle = `rgba(111, 78, 55, ${alpha * 1.1})`;
          ctx.lineWidth = layerIdx === 0 ? 3.5 : 5;
          ctx.beginPath();
          ctx.moveTo(0, 65);
          ctx.lineTo(0, -th * 0.74);
          ctx.stroke();

          // Ink bark contour
          ctx.strokeStyle = `rgba(30, 30, 30, ${alpha * 0.95})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-2, 65);
          ctx.lineTo(-1.5, -th * 0.72);
          ctx.moveTo(2, 65);
          ctx.lineTo(1.5, -th * 0.72);
          ctx.stroke();

          // High rounded poplar crown puffs
          ctx.fillStyle = `rgba(58, 90, 64, ${alpha * 0.58})`;
          ctx.strokeStyle = `rgba(30, 30, 30, ${alpha * 0.78})`;
          ctx.lineWidth = 1.1;
          const lobes = [
            { x: 0, y: -th * 0.86, r: tw * 0.62 },
            { x: -tw * 0.44, y: -th * 0.74, r: tw * 0.45 },
            { x: tw * 0.46, y: -th * 0.76, r: tw * 0.48 },
          ];
          for (const l of lobes) {
            ctx.beginPath();
            ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else {
          // Rhododendron thicket cluster
          ctx.fillStyle = `rgba(58, 90, 64, ${alpha * 0.82})`;
          ctx.strokeStyle = `rgba(30, 30, 30, ${alpha * 0.95})`;
          ctx.lineWidth = 1.1;
          for (let b = -2; b <= 2; b++) {
            const bx = b * (tw * 0.22);
            const by = 18 - Math.abs(b) * -4 - hash(tree.seed + b) * 14;
            const br = 16 + hash(tree.seed + b * 3) * 12;
            ctx.beginPath();
            ctx.ellipse(bx, by, br * 1.15, br * 0.78, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      ctx.restore();
    }
  }

  // Draw Start Gate, Finish Banner, Signposts & High-Banked Catch Berms
  function drawLandmarks(level, time, minVisX, maxVisX, bermHud = null) {
    // 1. Start Gate (Timber Pisgah Trailhead Arch)
    const sx = level.startGateX;
    if (sx > minVisX - 240 && sx < maxVisX + 240) {
      const sy = level.getTerrainY(sx);
      ctx.save();
      ctx.translate(sx, sy);

      // Watercolor wooden posts wash
      ctx.fillStyle = "#E5DDD0";
      ctx.fillRect(-10, -148, 12, 152);
      ctx.fillRect(28, -148, 12, 152);
      ctx.fillStyle = "rgba(111, 78, 55, 0.32)";
      ctx.fillRect(-10, -148, 12, 152);
      ctx.fillRect(28, -148, 12, 152);

      // Inked vertical posts & diagonal braces
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.strokeRect(-10, -148, 12, 152);
      ctx.strokeRect(28, -148, 12, 152);
      sketchLine(ctx, 2, -112, 14, -132, 101, 0.8);
      sketchLine(ctx, 28, -112, 16, -132, 102, 0.8);

      // Overhead header timber sign plank (drawn cleanly in front of posts)
      ctx.fillStyle = "#EAE2D4";
      ctx.fillRect(-24, -162, 78, 28);
      ctx.fillStyle = "rgba(111, 78, 55, 0.28)";
      ctx.fillRect(-24, -162, 78, 28);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(-24, -162, 78, 28);

      // Sign text
      ctx.fillStyle = COLORS.ink;
      ctx.font = "900 12px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("START", 15, -144);

      // Forest-green Pisgah trail blaze diamond
      ctx.fillStyle = COLORS.forest;
      ctx.beginPath();
      ctx.moveTo(-4, -84);
      ctx.lineTo(1, -76);
      ctx.lineTo(-4, -68);
      ctx.lineTo(-9, -76);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
    }

    // 2. Finish Banner (Checkered Pennants + Overhead Arch)
    const fx = level.finishX;
    if (fx > minVisX - 260 && fx < maxVisX + 260) {
      const fy = level.getTerrainY(fx);
      ctx.save();
      ctx.translate(fx, fy);

      // Timber poles
      ctx.fillStyle = "rgba(111, 78, 55, 0.35)";
      ctx.fillRect(-46, -182, 11, 186);
      ctx.fillRect(35, -182, 11, 186);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-46, -182, 11, 186);
      ctx.strokeRect(35, -182, 11, 186);

      // Fluttering FINISH banner cloth
      const flutter = Math.sin(time * 5.2) * 3.5;
      ctx.beginPath();
      ctx.moveTo(-42, -174);
      ctx.quadraticCurveTo(0, -178 + flutter, 42, -174);
      ctx.lineTo(42, -138);
      ctx.quadraticCurveTo(0, -142 + flutter, -42, -138);
      ctx.closePath();
      ctx.fillStyle = COLORS.paper;
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Checkered ink edge accent
      for (let i = 0; i < 8; i++) {
        if (i % 2 === 0) {
          ctx.fillStyle = COLORS.ink;
          ctx.fillRect(-38 + i * 9.5, -173, 9.5, 6);
          ctx.fillRect(-38 + i * 9.5, -144, 9.5, 6);
        }
      }

      ctx.fillStyle = COLORS.forest;
      ctx.font = "900 14px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("FINISH", 0, -151 + flutter * 0.4);

      // Sketchy triangular pennant bunting below banner
      for (let p = 0; p < 5; p++) {
        const px = -34 + p * 17;
        const py = -138 + Math.sin(time * 6 + p) * 2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + 13, py);
        ctx.lineTo(px + 6.5, py + 15);
        ctx.closePath();
        ctx.fillStyle = p % 2 === 0 ? COLORS.forestWash : "rgba(198, 139, 89, 0.45)";
        ctx.fill();
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Optional Trail Warning Signposts (high-speed readability ahead of rock gardens / tabletops)
    if (level.signposts && level.signposts.length > 0) {
      for (let i = 0; i < level.signposts.length; i++) {
        const sp = level.signposts[i];
        if (sp.x < minVisX - 120 || sp.x > maxVisX + 120) continue;
        const sy = level.getTerrainY(sp.x);
        ctx.save();
        ctx.translate(sp.x, sy);

        if (sp.style === "steep-roll" || sp.sublabel) {
          // Timber post
          ctx.fillStyle = "#D8C8B4";
          ctx.fillRect(-3.5, -92, 7, 96);
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 1.8;
          ctx.strokeRect(-3.5, -92, 7, 96);

          // Taller amber caution board for steep brake-check roll
          ctx.fillStyle = "#F2C97D";
          ctx.beginPath();
          ctx.roundRect(-34, -118, 68, 56, 7);
          ctx.fill();
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 2.2;
          ctx.stroke();

          // Tiny steep-downhill pitch or circular loop diagram icon
          ctx.strokeStyle = COLORS.danger;
          ctx.lineWidth = 2.2;
          ctx.lineCap = "round";
          if (sp.style === "loop") {
            ctx.beginPath();
            ctx.arc(-4, -99, 8.5, -Math.PI * 0.85, Math.PI * 0.55, false);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(2, -93);
            ctx.lineTo(5, -90);
            ctx.lineTo(-1, -89);
            ctx.stroke();
          } else if (sp.style === "booter") {
            // Upward kicker ramp + parabolic send arc
            ctx.beginPath();
            ctx.moveTo(-20, -90);
            ctx.lineTo(-8, -90);
            ctx.lineTo(-1, -101);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(1, -102);
            ctx.quadraticCurveTo(9, -110, 17, -96);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(12, -97);
            ctx.lineTo(17, -96);
            ctx.lineTo(17, -101);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.moveTo(-20, -108);
            ctx.lineTo(-6, -108);
            ctx.lineTo(10, -90);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(4, -90);
            ctx.lineTo(10, -90);
            ctx.lineTo(10, -96);
            ctx.stroke();
          }

          ctx.fillStyle = COLORS.ink;
          ctx.font = "900 10.5px 'Trebuchet MS', sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(sp.label, 2, -79);
          if (sp.sublabel) {
            ctx.fillStyle = COLORS.danger;
            ctx.font = "900 8.5px 'Trebuchet MS', sans-serif";
            ctx.fillText(sp.sublabel, 0, -68);
          }
        } else {
          // Timber post
          ctx.fillStyle = "#D8C8B4";
          ctx.fillRect(-3, -64, 6, 68);
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 1.8;
          ctx.strokeRect(-3, -64, 6, 68);

          // Diamond trail sign plate
          ctx.beginPath();
          ctx.moveTo(0, -96);
          ctx.lineTo(24, -74);
          ctx.lineTo(0, -52);
          ctx.lineTo(-24, -74);
          ctx.closePath();
          ctx.fillStyle = "#E9C893";
          ctx.fill();
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 2.0;
          ctx.stroke();

          ctx.fillStyle = COLORS.ink;
          ctx.font = "900 8.5px 'Trebuchet MS', sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(sp.label, 0, -71);
        }
        ctx.restore();
      }
    }

    // 4. Flat Catch Berm trailside speed-check signs & live brake warning
    if (level.catchBerms && level.catchBerms.length > 0) {
      for (let i = 0; i < level.catchBerms.length; i++) {
        const berm = level.catchBerms[i];
        const x0 = berm.triggerStartX - 25;
        const x1 = berm.triggerEndX + 55;
        if (x1 < minVisX - 120 || x0 > maxVisX + 120) continue;

        const signX = berm.triggerStartX + 35;
        const groundY = level.getTerrainY(signX);
        const by = groundY - 46;

        ctx.save();

        // Compact trailside wooden post
        ctx.fillStyle = "#C9B79C";
        ctx.fillRect(signX - 3, by + 6, 6, groundY - (by + 6) + 4);
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(signX - 3, by + 6, 6, groundY - (by + 6) + 4);

        // Amber/charcoal double-chevron (>>) speed-check board
        ctx.fillStyle = "#E9C893";
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.roundRect(signX - 24, by - 12, 48, 22, 4);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2.6;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (const cx of [signX - 10, signX + 4]) {
          ctx.beginPath();
          ctx.moveTo(cx - 5, by - 6);
          ctx.lineTo(cx + 3, by - 1);
          ctx.lineTo(cx - 5, by + 4);
          ctx.stroke();
        }

        // Live speed-check tag over approaching berm post
        if (bermHud && bermHud.id === berm.id) {
          const tagText = bermHud.overspeed
            ? `BRAKE! ≤${bermHud.maxMph} MPH`
            : "GOOD SPEED ✓";
          const tagColor = bermHud.overspeed ? COLORS.danger : COLORS.forest;
          ctx.font = "900 13px 'Trebuchet MS', sans-serif";
          ctx.textAlign = "center";
          ctx.lineWidth = 4.2;
          ctx.strokeStyle = COLORS.paper;
          ctx.strokeText(tagText, signX, by - 22);
          ctx.fillStyle = tagColor;
          ctx.fillText(tagText, signX, by - 22);
        }

        ctx.restore();
      }
    }
  }

  // Draw continuous terrain polyline, watercolor topsoil, cross-hatched earth & obstacles
  function drawTerrainAndObstacles(level, time, minVisX, maxVisX, maxVisY) {
    const pts = level.terrainPoints;

    // Find visible slice of terrain points
    let startIdx = 0;
    while (startIdx < pts.length - 1 && pts[startIdx + 1].x < minVisX - 80) startIdx++;
    let endIdx = startIdx;
    while (endIdx < pts.length - 1 && pts[endIdx].x < maxVisX + 80) endIdx++;

    // 1. Creek water (Basmati Peak Ridge Section 5 ravine)
    const cr = level.creekRange;
    if (cr && cr.x1 > minVisX - 100 && cr.x0 < maxVisX + 100) {
      ctx.save();
      ctx.fillStyle = COLORS.waterWash;
      ctx.fillRect(cr.x0, cr.waterY, cr.x1 - cr.x0, 95);
      ctx.strokeStyle = "rgba(30, 30, 30, 0.45)";
      ctx.lineWidth = 1.3;
      for (let r = 0; r < 4; r++) {
        const ry = cr.waterY + 4 + r * 9;
        const shift = Math.sin(time * 3 + r * 1.4) * 8;
        sketchLine(ctx, cr.x0 + 14 + shift, ry, cr.x1 - 14 + shift * 0.6, ry, 500 + r, 1.5);
      }
      ctx.restore();
    }

    // 2. Trailside ferns, roots, and grass tufts (tucked slightly behind crust edge)
    ctx.save();
    for (let i = 0; i < level.trailProps.length; i++) {
      const prop = level.trailProps[i];
      if (prop.x < minVisX - 60 || prop.x > maxVisX + 60) continue;

      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.scale(prop.flip * prop.scale, prop.scale);

      if (prop.kind === "sage") {
        // Desert sagebrush tuft
        ctx.fillStyle = "rgba(124, 144, 108, 0.36)";
        ctx.strokeStyle = "rgba(56, 72, 52, 0.75)";
        ctx.lineWidth = 1.25;
        for (let f = -2; f <= 2; f++) {
          ctx.beginPath();
          ctx.arc(f * 5, -5 - (2 - Math.abs(f)) * 2.5, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (prop.kind === "scrub") {
        // Dry desert scrub bunchgrass
        ctx.strokeStyle = "rgba(148, 112, 62, 0.78)";
        ctx.lineWidth = 1.3;
        for (let g = -2; g <= 2; g++) {
          sketchLine(ctx, g * 2.5, 2, g * 6 + 2, -13 - (2 - Math.abs(g)) * 2, prop.seed + g, 1.0);
        }
      } else if (prop.kind === "redstone") {
        // Small jagged red sandstone chip beside trail
        ctx.fillStyle = "rgba(184, 88, 52, 0.35)";
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-10, 4);
        ctx.lineTo(-5, -5);
        ctx.lineTo(4, -3);
        ctx.lineTo(11, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (prop.kind === "fern") {
        // Pisgah sword fern fronds
        ctx.strokeStyle = COLORS.forest;
        ctx.lineWidth = 1.6;
        for (let f = -1; f <= 1; f++) {
          const ang = -Math.PI * 0.5 + f * 0.48;
          const len = 20 + (f === 0 ? 7 : 0);
          const ex = Math.cos(ang) * len;
          const ey = Math.sin(ang) * len;
          ctx.beginPath();
          ctx.moveTo(0, 2);
          ctx.quadraticCurveTo(ex * 0.5 + f * 5, ey * 0.65, ex, ey);
          ctx.stroke();

          // Tiny fern leaflets
          ctx.strokeStyle = "rgba(30, 30, 30, 0.55)";
          ctx.lineWidth = 1;
          for (let s = 0.35; s < 0.9; s += 0.22) {
            const lx = ex * s;
            const ly = ey * s;
            ctx.beginPath();
            ctx.moveTo(lx, ly);
            ctx.lineTo(lx + 4.5, ly - 2.5);
            ctx.moveTo(lx, ly);
            ctx.lineTo(lx - 4.5, ly - 2.5);
            ctx.stroke();
          }
          ctx.strokeStyle = COLORS.forest;
          ctx.lineWidth = 1.6;
        }
      } else if (prop.kind === "grass") {
        ctx.strokeStyle = "rgba(58, 90, 64, 0.72)";
        ctx.lineWidth = 1.3;
        for (let g = -1; g <= 1; g++) {
          sketchLine(ctx, g * 3, 2, g * 7 + 3, -12 - Math.abs(g) * 2, prop.seed + g, 0.9);
        }
      } else {
        // Exposed knotted trail root
        ctx.strokeStyle = COLORS.dirt;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-14, 4);
        ctx.quadraticCurveTo(-2, -4, 15, 5);
        ctx.stroke();
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    // 3. Base Earth Fill + Watercolor Topsoil Band + Hand-Drawn Cross-Hatching (split cleanly across open canyon voids)
    const isDesert = level.theme && level.theme.biome === "desert";
    const voidZones = level.voidZones || [];
    const isPointInVoid = (px) => {
      for (let vi = 0; vi < voidZones.length; vi++) {
        if (px > voidZones[vi].startX && px < voidZones[vi].endX) return true;
      }
      return false;
    };

    const solidChunks = [];
    let chunkStart = -1;
    for (let i = startIdx; i <= endIdx; i++) {
      if (isPointInVoid(pts[i].x)) {
        if (chunkStart >= 0) {
          if (i - 1 > chunkStart) solidChunks.push([chunkStart, i - 1]);
          chunkStart = -1;
        }
      } else if (chunkStart < 0) {
        chunkStart = i;
      }
    }
    if (chunkStart >= 0 && endIdx > chunkStart) {
      solidChunks.push([chunkStart, endIdx]);
    }

    // Draw open canyon chasm abyss shading behind terrain edges
    for (let vi = 0; vi < voidZones.length; vi++) {
      const vz = voidZones[vi];
      if (vz.endX < minVisX - 80 || vz.startX > maxVisX + 80) continue;
      const gapTop = Math.min(level.getTerrainY(vz.startX), level.getTerrainY(vz.endX)) + 20;
      const gapBottom = maxVisY + 550;
      const gapGrad = ctx.createLinearGradient(0, gapTop, 0, vz.deathY + 180);
      gapGrad.addColorStop(0, "rgba(128, 52, 28, 0.0)");
      gapGrad.addColorStop(0.55, "rgba(128, 52, 28, 0.16)");
      gapGrad.addColorStop(1, "rgba(62, 24, 14, 0.34)");
      ctx.save();
      ctx.fillStyle = gapGrad;
      ctx.fillRect(vz.startX, gapTop, vz.endX - vz.startX, Math.max(200, gapBottom - gapTop));
      ctx.restore();
    }

    for (let ci = 0; ci < solidChunks.length; ci++) {
      const cStart = solidChunks[ci][0];
      const cEnd = solidChunks[ci][1];
      const cMinX = pts[cStart].x;
      const cMaxX = pts[cEnd].x;
      const bottomY = maxVisY + 550;

      // Earth paper-tinted fill (warm sandstone in desert, paper-dirt in Pisgah)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[cStart].x, pts[cStart].y);
      for (let i = cStart + 1; i <= cEnd; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.lineTo(pts[cEnd].x, bottomY);
      ctx.lineTo(pts[cStart].x, bottomY);
      ctx.closePath();
      ctx.fillStyle = (level.theme && level.theme.dirtFill) || COLORS.dirtFill;
      ctx.fill();

      // Clip inside earth polygon for topsoil wash & pen cross-hatching
      ctx.clip();

      // Topsoil watercolor crust band right beneath trail surface
      ctx.beginPath();
      ctx.moveTo(pts[cStart].x, pts[cStart].y);
      for (let i = cStart + 1; i <= cEnd; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      for (let i = cEnd; i >= cStart; i--) {
        ctx.lineTo(pts[i].x, pts[i].y + (isDesert ? 34 : 26) + hash(i * 3.1) * 14);
      }
      ctx.closePath();
      ctx.fillStyle = level.theme?.dirtWash || COLORS.dirtWash;
      ctx.fill();

      // Subtle ochre/moss strip along the very top edge
      ctx.beginPath();
      ctx.moveTo(pts[cStart].x, pts[cStart].y);
      for (let i = cStart + 1; i <= cEnd; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      for (let i = cEnd; i >= cStart; i--) {
        ctx.lineTo(pts[i].x, pts[i].y + 7 + hash(i * 5.7) * 5);
      }
      ctx.closePath();
      ctx.fillStyle = level.theme?.mossWash || "rgba(58, 90, 64, 0.18)";
      ctx.fill();

      if (isDesert) {
        // Horizontal & slanted Utah red-rock geological strata bands beneath sandstone crust
        ctx.strokeStyle = "rgba(138, 56, 30, 0.24)";
        ctx.lineWidth = 1.6;
        const strataStart = Math.max(cMinX, Math.floor(minVisX / 36) * 36 - 40);
        const strataEnd = Math.min(cMaxX, maxVisX + 80);
        ctx.beginPath();
        for (let sx = strataStart; sx <= strataEnd; sx += 36) {
          const ty = level.getTerrainY(sx);
          const off1 = 38 + hash(sx * 0.19) * 18;
          ctx.moveTo(sx - 18, ty + off1);
          ctx.lineTo(sx + 26, ty + off1 + 6);
          const off2 = 82 + hash(sx * 0.41) * 26;
          ctx.moveTo(sx - 12, ty + off2);
          ctx.lineTo(sx + 32, ty + off2 + 4);
        }
        ctx.stroke();
      }

      // Warm brown/orange autumn leaf-bed watercolor wash along steep leaf chutes
      if (level.leafZones && level.leafZones.length > 0) {
        for (let zi = 0; zi < level.leafZones.length; zi++) {
          const lz = level.leafZones[zi];
          if (lz.endX < minVisX - 80 || lz.startX > maxVisX + 80) continue;
          const xStart = Math.max(lz.startX, minVisX - 60);
          const xEnd = Math.min(lz.endX, maxVisX + 60);
          if (xEnd <= xStart) continue;
          ctx.beginPath();
          ctx.moveTo(xStart, level.getTerrainY(xStart));
          for (let x = xStart + 20; x < xEnd; x += 20) {
            ctx.lineTo(x, level.getTerrainY(x));
          }
          ctx.lineTo(xEnd, level.getTerrainY(xEnd));
          ctx.lineTo(xEnd, level.getTerrainY(xEnd) + 14);
          for (let x = xEnd - 20; x > xStart; x -= 20) {
            ctx.lineTo(x, level.getTerrainY(x) + 14);
          }
          ctx.lineTo(xStart, level.getTerrainY(xStart) + 14);
          ctx.closePath();
          ctx.fillStyle = "rgba(196, 102, 36, 0.34)";
          ctx.fill();
        }
      }

      // Exposed granite rock face shading & strata lines along rock drops, slabs, rolls & rock gardens
      if (level.rockZones && level.rockZones.length > 0) {
        for (let rzi = 0; rzi < level.rockZones.length; rzi++) {
          const rz = level.rockZones[rzi];
          if (rz.endX < minVisX - 80 || rz.startX > maxVisX + 80) continue;
          const xStart = Math.max(rz.startX, minVisX - 60);
          const xEnd = Math.min(rz.endX, maxVisX + 60);
          if (xEnd <= xStart) continue;

          const depth = rz.kind === "roll" || rz.kind === "drop" ? 135 : 52;
          const step = 18;

          ctx.beginPath();
          ctx.moveTo(xStart, level.getTerrainY(xStart));
          for (let x = xStart + step; x < xEnd; x += step) {
            ctx.lineTo(x, level.getTerrainY(x));
          }
          ctx.lineTo(xEnd, level.getTerrainY(xEnd));
          ctx.lineTo(xEnd, level.getTerrainY(xEnd) + depth);
          for (let x = xEnd - step; x > xStart; x -= step) {
            ctx.lineTo(x, level.getTerrainY(x) + depth + hash(x * 0.21) * 18);
          }
          ctx.lineTo(xStart, level.getTerrainY(xStart) + depth);
          ctx.closePath();
          ctx.fillStyle = "#DDD9CE";
          ctx.fill();
          ctx.fillStyle = COLORS.graniteWash;
          ctx.fill();

          // Subtle pale granite highlight along the top crust
          ctx.beginPath();
          ctx.moveTo(xStart, level.getTerrainY(xStart));
          for (let x = xStart + step; x < xEnd; x += step) {
            ctx.lineTo(x, level.getTerrainY(x));
          }
          ctx.lineTo(xEnd, level.getTerrainY(xEnd));
          ctx.lineTo(xEnd, level.getTerrainY(xEnd) + 8);
          for (let x = xEnd - step; x > xStart; x -= step) {
            ctx.lineTo(x, level.getTerrainY(x) + 8);
          }
          ctx.closePath();
          ctx.fillStyle = "rgba(255, 253, 246, 0.42)";
          ctx.fill();

          // Crisp angled granite strata & fracture hatch lines across rock face
          ctx.strokeStyle = "rgba(30, 30, 30, 0.30)";
          ctx.lineWidth = 1.3;
          const xBegin = Math.max(xStart + 12, Math.floor(minVisX / 24) * 24);
          const xStop = Math.min(xEnd - 12, maxVisX + 40);
          ctx.beginPath();
          for (let rx = xBegin; rx <= xStop; rx += 24) {
            const topY = level.getTerrainY(rx) + 6;
            const len = (rz.kind === "roll" || rz.kind === "drop" ? 56 : 28) + hash(rx * 0.31) * 34;
            ctx.moveTo(rx, topY);
            ctx.lineTo(rx - len * 0.55, topY + len);
            if (rz.kind === "roll" || rz.kind === "slab") {
              ctx.moveTo(rx - 8, topY + 18);
              ctx.lineTo(rx + 18, topY + 26);
            }
          }
          ctx.stroke();

          // Lush forest-green watercolor moss layer blanketing mossy rock rolls
          if (rz.mossy) {
            ctx.beginPath();
            ctx.moveTo(xStart, level.getTerrainY(xStart));
            for (let x = xStart + step; x < xEnd; x += step) {
              ctx.lineTo(x, level.getTerrainY(x));
            }
            ctx.lineTo(xEnd, level.getTerrainY(xEnd));
            ctx.lineTo(xEnd, level.getTerrainY(xEnd) + 24);
            for (let x = xEnd - step; x > xStart; x -= step) {
              const drip = (hash(x * 0.43 + 7) > 0.62 ? 14 : 0) + hash(x * 0.17) * 8;
              ctx.lineTo(x, level.getTerrainY(x) + 22 + drip);
            }
            ctx.lineTo(xStart, level.getTerrainY(xStart) + 24);
            ctx.closePath();
            ctx.fillStyle = "rgba(52, 92, 56, 0.48)";
            ctx.fill();
          }
        }
      }

      // Highlight sculpted flow jump lips, tabletop decks & landing zones for high-speed readability
      if (level.jumpZones && level.jumpZones.length > 0) {
        for (let j = 0; j < level.jumpZones.length; j++) {
          const jz = level.jumpZones[j];
          if (jz.landEndX < minVisX - 80 || jz.startX > maxVisX + 80) continue;

          // Packed terracotta clay highlight along takeoff lip (startX .. lipX)
          ctx.beginPath();
          const lipStep = 14;
          ctx.moveTo(jz.startX, level.getTerrainY(jz.startX));
          for (let x = jz.startX + lipStep; x < jz.lipX; x += lipStep) {
            ctx.lineTo(x, level.getTerrainY(x));
          }
          ctx.lineTo(jz.lipX, level.getTerrainY(jz.lipX));
          ctx.lineTo(jz.lipX, level.getTerrainY(jz.lipX) + 18);
          for (let x = jz.lipX - lipStep; x > jz.startX; x -= lipStep) {
            ctx.lineTo(x, level.getTerrainY(x) + 14);
          }
          ctx.lineTo(jz.startX, level.getTerrainY(jz.startX) + 10);
          ctx.closePath();
          ctx.fillStyle = jz.kind === "tabletop" ? "rgba(198, 139, 89, 0.34)" : "rgba(198, 139, 89, 0.24)";
          ctx.fill();

          // Groomed tabletop deck stripe (lipX .. deckEndX)
          if (jz.kind === "tabletop") {
            ctx.beginPath();
            ctx.moveTo(jz.lipX, level.getTerrainY(jz.lipX));
            for (let x = jz.lipX + 20; x < jz.deckEndX; x += 20) {
              ctx.lineTo(x, level.getTerrainY(x));
            }
            ctx.lineTo(jz.deckEndX, level.getTerrainY(jz.deckEndX));
            ctx.lineTo(jz.deckEndX, level.getTerrainY(jz.deckEndX) + 11);
            ctx.lineTo(jz.lipX, level.getTerrainY(jz.lipX) + 11);
            ctx.closePath();
            ctx.fillStyle = "rgba(111, 78, 55, 0.26)";
            ctx.fill();
          }

          // Subtle timber lip marker peg + downward landing chevrons on upper landing zone
          const lipY = level.getTerrainY(jz.lipX);
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(jz.lipX - 2, lipY + 2);
          ctx.lineTo(jz.lipX - 2, lipY + 22);
          ctx.stroke();

          ctx.strokeStyle = "rgba(58, 90, 64, 0.42)";
          ctx.lineWidth = 2.0;
          const landSpan = jz.landEndX - jz.deckEndX;
          for (const frac of [0.22, 0.45, 0.68]) {
            const cx = jz.deckEndX + landSpan * frac;
            const cy = level.getTerrainY(cx) + 18;
            const slope = level.getSlopeAngle(cx);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(slope);
            ctx.beginPath();
            ctx.moveTo(-10, -4);
            ctx.lineTo(0, 4);
            ctx.lineTo(10, -4);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Brake-zone warning chevrons & packed-dirt flat catch berm zones
      if (level.catchBerms && level.catchBerms.length > 0) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (let i = 0; i < level.catchBerms.length; i++) {
          const b = level.catchBerms[i];
          if (b.triggerEndX >= minVisX - 80 && b.triggerStartX <= maxVisX + 80) {
            // Packed-dirt flat catch berm surface band
            ctx.beginPath();
            ctx.moveTo(b.triggerStartX, level.getTerrainY(b.triggerStartX));
            for (let x = b.triggerStartX + 24; x < b.triggerEndX; x += 24) {
              ctx.lineTo(x, level.getTerrainY(x));
            }
            ctx.lineTo(b.triggerEndX, level.getTerrainY(b.triggerEndX));
            ctx.lineTo(b.triggerEndX, level.getTerrainY(b.triggerEndX) + 18);
            for (let x = b.triggerEndX - 24; x > b.triggerStartX; x -= 24) {
              ctx.lineTo(x, level.getTerrainY(x) + 18);
            }
            ctx.lineTo(b.triggerStartX, level.getTerrainY(b.triggerStartX) + 18);
            ctx.closePath();
            ctx.fillStyle = "rgba(150, 88, 52, 0.30)";
            ctx.fill();

            ctx.strokeStyle = "rgba(30, 30, 30, 0.28)";
            ctx.lineWidth = 1.25;
            for (const off of [6, 12]) {
              ctx.beginPath();
              ctx.moveTo(b.triggerStartX + 12, level.getTerrainY(b.triggerStartX + 12) + off);
              for (let x = b.triggerStartX + 36; x < b.triggerEndX - 12; x += 28) {
                ctx.lineTo(x, level.getTerrainY(x) + off);
              }
              ctx.stroke();
            }
          }

          if (b.triggerStartX < minVisX - 80 || b.brakeZoneStartX > maxVisX + 80) continue;
          ctx.strokeStyle = "rgba(166, 61, 45, 0.56)";
          ctx.lineWidth = 2.2;
          for (let bx = b.brakeZoneStartX + 40; bx < b.triggerStartX - 30; bx += 95) {
            const by = level.getTerrainY(bx) + 16;
            const slope = level.getSlopeAngle(bx);
            ctx.save();
            ctx.translate(bx, by);
            ctx.rotate(slope);
            ctx.beginPath();
            ctx.moveTo(4, -5);
            ctx.lineTo(-4, 0);
            ctx.lineTo(4, 5);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Sketchbook cross-hatching beneath the trail line
      ctx.strokeStyle = isDesert ? "rgba(110, 44, 24, 0.22)" : "rgba(30, 30, 30, 0.17)";
      ctx.lineWidth = 1.15;
      const hatchStep = 18;
      const hxStart = Math.max(cMinX, Math.floor(minVisX / hatchStep) * hatchStep - 60);
      const hxEnd = Math.min(cMaxX, maxVisX + 120);
      ctx.beginPath();
      for (let hx = hxStart; hx <= hxEnd; hx += hatchStep) {
        const ty = level.getTerrainY(hx);
        const depth = 52 + hash(hx * 0.13) * 58;
        ctx.moveTo(hx, ty + 4);
        ctx.lineTo(hx - depth * 0.65, ty + depth);
      }
      // Secondary counter-hatch closer to surface for rich sketchbook texture
      for (let hx = hxStart; hx <= hxEnd; hx += hatchStep * 2) {
        const ty = level.getTerrainY(hx);
        const depth = 24 + hash(hx * 0.37) * 26;
        ctx.moveTo(hx, ty + 8);
        ctx.lineTo(hx + depth * 0.55, ty + depth + 8);
      }
      ctx.stroke();
      ctx.restore();

      // Crisp double-stroked ink trail surface contour (and vertical canyon wall drop edges)
      ctx.save();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 3.0;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(pts[cStart].x, pts[cStart].y);
      for (let i = cStart + 1; i <= cEnd; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();

      // Secondary wispy sketch pass for organic hand-drawn line weight
      ctx.strokeStyle = "rgba(30, 30, 30, 0.42)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(pts[cStart].x, pts[cStart].y + 1.5);
      for (let i = cStart + 1; i <= cEnd; i++) {
        const jy = (hash(i * 9.1) - 0.5) * 2.2;
        ctx.lineTo(pts[i].x, pts[i].y + 1.5 + jy);
      }
      ctx.stroke();

      // Draw crisp vertical sandstone canyon walls whenever this solid chunk terminates at an open void
      if (voidZones.length > 0) {
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2.6;
        for (let vi = 0; vi < voidZones.length; vi++) {
          const vz = voidZones[vi];
          if (Math.abs(pts[cEnd].x - vz.startX) <= 2) {
            const lipX = pts[cEnd].x;
            const lipY = pts[cEnd].y;
            const wallDepth = Math.max(520, vz.deathY - lipY + 260);
            ctx.beginPath();
            ctx.moveTo(lipX, lipY);
            for (let dy = 36; dy <= wallDepth; dy += 36) {
              const jx = (hash(lipX + dy) - 0.5) * 6;
              ctx.lineTo(lipX - 4 + jx, lipY + dy);
            }
            ctx.stroke();
          }
          if (Math.abs(pts[cStart].x - vz.endX) <= 2) {
            const lipX = pts[cStart].x;
            const lipY = pts[cStart].y;
            const wallDepth = Math.max(520, vz.deathY - lipY + 260);
            ctx.beginPath();
            ctx.moveTo(lipX, lipY);
            for (let dy = 36; dy <= wallDepth; dy += 36) {
              const jx = (hash(lipX + dy + 9) - 0.5) * 6;
              ctx.lineTo(lipX + 4 + jx, lipY + dy);
            }
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    // 3b. Scattered brown & orange fall leaves blanketing steep chutes
    if (level.fallLeaves && level.fallLeaves.length > 0) {
      ctx.save();
      for (let i = 0; i < level.fallLeaves.length; i++) {
        const leaf = level.fallLeaves[i];
        if (leaf.x < minVisX - 30 || leaf.x > maxVisX + 30) continue;
        ctx.save();
        ctx.translate(leaf.x, leaf.y);
        ctx.rotate(leaf.angle);
        ctx.fillStyle = leaf.color;
        ctx.beginPath();
        ctx.moveTo(-leaf.rx, 0);
        ctx.quadraticCurveTo(0, -leaf.ry * 1.45, leaf.rx, 0);
        ctx.quadraticCurveTo(0, leaf.ry * 1.45, -leaf.rx, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(30, 30, 30, 0.72)";
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-leaf.rx * 0.7, 0);
        ctx.lineTo(leaf.rx * 0.65, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // 3c. Thick Appalachian green moss cushions & hand-inked moss tufts on mossy rock zones
    if (level.rockZones && level.rockZones.length > 0) {
      const mossColors = ["#3A5A40", "#4E7A52", "#6B995E"];
      for (let rzi = 0; rzi < level.rockZones.length; rzi++) {
        const rz = level.rockZones[rzi];
        if (!rz.mossy) continue;
        if (rz.endX < minVisX - 60 || rz.startX > maxVisX + 60) continue;
        const xStart = Math.max(rz.startX, minVisX - 60);
        const xEnd = Math.min(rz.endX, maxVisX + 60);
        if (xEnd <= xStart) continue;

        ctx.save();
        for (let mx = xStart; mx <= xEnd; mx += 16) {
          const ty = level.getTerrainY(mx);
          const slope = level.getSlopeAngle(mx);
          const seed = mx * 0.37;
          const rX = 9 + hash(seed) * 6;
          const rY = 4.2 + hash(seed + 3.1) * 2.8;
          const col = mossColors[Math.floor(hash(seed + 7.7) * mossColors.length)];

          ctx.save();
          ctx.translate(mx, ty + 1.5);
          ctx.rotate(slope);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.ellipse(0, 0, rX, rY, 0, Math.PI, Math.PI * 2);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "rgba(24, 42, 26, 0.72)";
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // Tiny sketchy moss-blade flicks
          ctx.beginPath();
          ctx.moveTo(-rX * 0.45, -1);
          ctx.lineTo(-rX * 0.55, -rY * 1.25);
          ctx.moveTo(0, -1);
          ctx.lineTo(1, -rY * 1.4);
          ctx.moveTo(rX * 0.45, -1);
          ctx.lineTo(rX * 0.55, -rY * 1.2);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    // 3d. Hand-drawn Wooden Rampage Senders, Scaffolding & Cantilevered Step-Downs
    if (level.woodStructures && level.woodStructures.length > 0) {
      for (let wi = 0; wi < level.woodStructures.length; wi++) {
        const ws = level.woodStructures[wi];
        if (ws.x1 < minVisX - 100 || ws.x0 > maxVisX + 100) continue;

        ctx.save();
        const span = ws.x1 - ws.x0;
        const postCount = Math.max(3, Math.round(span / 95));
        const step = span / postCount;

        const getSurfaceY = (wx) => {
          if (ws.kind === "step-down") {
            return ws.deckY0 + (wx - ws.x0) * (ws.tilt || 0);
          }
          return level.getTerrainY(wx);
        };

        // Timber scaffolding support posts & diagonal cross-bracing anchored into sandstone wall
        const posts = [];
        for (let p = 0; p <= postCount; p++) {
          const px = ws.x0 + p * step;
          const topY = getSurfaceY(px) + ws.deckThickness * 0.7;
          const botY =
            ws.kind === "step-down"
              ? Math.max(topY + 42, level.getTerrainY(Math.min(px, ws.anchorX || px)) + 34)
              : topY + (ws.postDepth || 180) * (0.35 + (p / postCount) * 0.65);
          posts.push({ x: px, topY, botY });
        }

        // Diagonal X-bracing between adjacent posts
        ctx.strokeStyle = "#8C6239";
        ctx.lineWidth = 5.0;
        ctx.lineCap = "round";
        for (let p = 0; p < posts.length - 1; p++) {
          const a = posts[p];
          const b = posts[p + 1];
          const midAy = a.topY + Math.min(115, (a.botY - a.topY) * 0.72);
          const midBy = b.topY + Math.min(115, (b.botY - b.topY) * 0.72);
          ctx.beginPath();
          ctx.moveTo(a.x, a.topY + 4);
          ctx.lineTo(b.x, midBy);
          ctx.moveTo(b.x, b.topY + 4);
          ctx.lineTo(a.x, midAy);
          ctx.stroke();
        }
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.6;
        for (let p = 0; p < posts.length - 1; p++) {
          const a = posts[p];
          const b = posts[p + 1];
          const midAy = a.topY + Math.min(115, (a.botY - a.topY) * 0.72);
          const midBy = b.topY + Math.min(115, (b.botY - b.topY) * 0.72);
          ctx.beginPath();
          ctx.moveTo(a.x, a.topY + 4);
          ctx.lineTo(b.x, midBy);
          ctx.moveTo(b.x, b.topY + 4);
          ctx.lineTo(a.x, midAy);
          ctx.stroke();
        }

        // Vertical upright support posts
        for (let p = 0; p < posts.length; p++) {
          const pt = posts[p];
          const pw = 8;
          ctx.fillStyle = "#B08254";
          ctx.fillRect(pt.x - pw * 0.5, pt.topY, pw, pt.botY - pt.topY);
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 2.0;
          ctx.strokeRect(pt.x - pw * 0.5, pt.topY, pw, pt.botY - pt.topY);
        }

        // Top timber plank ramp deck
        const deckStep = 18;
        ctx.beginPath();
        ctx.moveTo(ws.x0, getSurfaceY(ws.x0));
        for (let x = ws.x0 + deckStep; x < ws.x1; x += deckStep) {
          ctx.lineTo(x, getSurfaceY(x));
        }
        ctx.lineTo(ws.x1, getSurfaceY(ws.x1));
        ctx.lineTo(ws.x1, getSurfaceY(ws.x1) + ws.deckThickness);
        for (let x = ws.x1 - deckStep; x > ws.x0; x -= deckStep) {
          ctx.lineTo(x, getSurfaceY(x) + ws.deckThickness);
        }
        ctx.lineTo(ws.x0, getSurfaceY(ws.x0) + ws.deckThickness);
        ctx.closePath();
        ctx.fillStyle = "#CFA06B";
        ctx.fill();
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Timber plank seams & bolt dots
        ctx.strokeStyle = "rgba(30, 30, 30, 0.55)";
        ctx.lineWidth = 1.25;
        ctx.fillStyle = COLORS.ink;
        for (let x = ws.x0 + 20; x < ws.x1 - 8; x += 22) {
          const sy = getSurfaceY(x);
          ctx.beginPath();
          ctx.moveTo(x, sy + 1);
          ctx.lineTo(x, sy + ws.deckThickness - 1);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(x - 10, sy + ws.deckThickness * 0.5, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 3e. Hand-drawn Wooden Rampage Loop-de-Loop (A-frame tower + 360 plank ring + base deck)
    if (level.loops && level.loops.length > 0) {
      for (let li = 0; li < level.loops.length; li++) {
        const lp = level.loops[li];
        const outerR = lp.r + 22;
        if (lp.cx + outerR < minVisX - 140 || lp.cx - outerR > maxVisX + 140) continue;

        ctx.save();

        // A-frame timber scaffolding tower anchored onto red-rock deck
        const deckY = lp.deckY;
        const leftFootX = lp.cx - outerR - 58;
        const rightFootX = lp.cx + outerR + 58;
        const leftRimX = lp.cx - outerR * 0.94;
        const rightRimX = lp.cx + outerR * 0.94;
        const rimMidY = lp.cy + outerR * 0.12;
        const topRimY = lp.cy - outerR + 10;

        // Diagonal cross-bracing beams behind loop ring
        ctx.strokeStyle = "#8C6239";
        ctx.lineWidth = 6.0;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(leftFootX + 14, deckY);
        ctx.lineTo(leftRimX + 24, topRimY + 60);
        ctx.moveTo(leftRimX - 4, rimMidY);
        ctx.lineTo(lp.cx - outerR * 0.42, deckY);
        ctx.moveTo(rightFootX - 14, deckY);
        ctx.lineTo(rightRimX - 24, topRimY + 60);
        ctx.moveTo(rightRimX + 4, rimMidY);
        ctx.lineTo(lp.cx + outerR * 0.42, deckY);
        ctx.stroke();

        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Heavy A-frame timber legs supporting left & right sides of loop
        const struts = [
          [leftFootX, deckY, lp.cx - outerR * 0.65, topRimY + 28],
          [lp.cx - outerR * 0.96, deckY, lp.cx - outerR * 0.96, lp.cy],
          [rightFootX, deckY, lp.cx + outerR * 0.65, topRimY + 28],
          [lp.cx + outerR * 0.96, deckY, lp.cx + outerR * 0.96, lp.cy],
        ];
        for (let s = 0; s < struts.length; s++) {
          const [x0, y0, x1, y1] = struts[s];
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 11;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
          ctx.strokeStyle = "#B08254";
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }

        // Flat wooden planked deck across loop base
        const dLeft = lp.cx - outerR - 105;
        const dRight = lp.cx + outerR + 105;
        ctx.fillStyle = "#CFA06B";
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2.4;
        ctx.fillRect(dLeft, deckY, dRight - dLeft, 18);
        ctx.strokeRect(dLeft, deckY, dRight - dLeft, 18);
        ctx.strokeStyle = "rgba(30, 30, 30, 0.5)";
        ctx.lineWidth = 1.1;
        for (let px = dLeft + 20; px < dRight - 8; px += 22) {
          ctx.beginPath();
          ctx.moveTo(px, deckY + 1);
          ctx.lineTo(px, deckY + 17);
          ctx.stroke();
        }

        // 360-degree wooden plank loop track ring (inner radius lp.r .. outerR)
        ctx.beginPath();
        ctx.arc(lp.cx, lp.cy, outerR, 0, Math.PI * 2, false);
        ctx.arc(lp.cx, lp.cy, lp.r, 0, Math.PI * 2, true);
        ctx.closePath();
        ctx.fillStyle = "#CFA06B";
        ctx.fill();

        // Inner & outer dark ink borders
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(lp.cx, lp.cy, outerR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(lp.cx, lp.cy, lp.r, 0, Math.PI * 2);
        ctx.stroke();

        // Radial timber plank seams & bolt dots every 11.25 degrees
        const seamStep = (Math.PI * 2) / 32;
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = "rgba(30, 30, 30, 0.52)";
        ctx.fillStyle = COLORS.ink;
        for (let k = 0; k < 32; k++) {
          const a = k * seamStep;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          ctx.beginPath();
          ctx.moveTo(lp.cx + ca * lp.r, lp.cy + sa * lp.r);
          ctx.lineTo(lp.cx + ca * outerR, lp.cy + sa * outerR);
          ctx.stroke();

          const midR = lp.r + 11;
          ctx.beginPath();
          ctx.arc(
            lp.cx + Math.cos(a + seamStep * 0.5) * midR,
            lp.cy + Math.sin(a + seamStep * 0.5) * midR,
            1.4,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }

        // Subtle painted red directional chevrons on lower-right entry arc
        ctx.strokeStyle = "rgba(166, 61, 45, 0.72)";
        ctx.lineWidth = 2.4;
        for (const a of [0.85, 0.52, 0.2]) {
          const rMid = lp.r + 11;
          const cx = lp.cx + Math.cos(a) * rMid;
          const cy = lp.cy + Math.sin(a) * rMid;
          const tangentAng = a - Math.PI * 0.5;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(tangentAng);
          ctx.beginPath();
          ctx.moveTo(-4, -4);
          ctx.lineTo(3, 0);
          ctx.lineTo(-4, 4);
          ctx.stroke();
          ctx.restore();
        }

        ctx.restore();
      }
    }

    // 4. Granite Stone Ledges (Section 3)
    for (let i = 0; i < level.slabs.length; i++) {
      const s = level.slabs[i];
      if (s.x + s.w < minVisX - 80 || s.x - s.w > maxVisX + 80) continue;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);

      const hw = s.w * 0.5;
      const hh = s.h * 0.5;

      // Stone watercolor wash fill
      ctx.fillStyle = "#E6E3DA";
      ctx.beginPath();
      ctx.roundRect(-hw, -hh, s.w, s.h, 7);
      ctx.fill();
      ctx.fillStyle = COLORS.graniteWash;
      ctx.fill();

      // Granite shading & diagonal cracks
      ctx.strokeStyle = "rgba(30, 30, 30, 0.25)";
      ctx.lineWidth = 1.2;
      for (let hx = -hw + 14; hx < hw - 14; hx += 22) {
        sketchLine(ctx, hx, -hh + 6, hx - 12, hh - 5, s.seed + hx, 1.0);
      }
      // Subtle moss dab on top corner
      ctx.fillStyle = COLORS.forestWash;
      ctx.fillRect(-hw + 12, -hh, 52, 7);

      // Crisp charcoal outline
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-hw, -hh, s.w, s.h, 7);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Rock Garden Boulders (Section 6 & Creek)
    for (let i = 0; i < level.boulders.length; i++) {
      const b = level.boulders[i];
      if (b.x + b.r < minVisX - 40 || b.x - b.r > maxVisX + 40) continue;
      ctx.save();
      ctx.translate(b.x, b.y);

      // Organic hand-drawn polygonal boulder (sharper angular granite facets when b.jagged is true)
      ctx.beginPath();
      const verts = b.jagged ? 7 : 9;
      const jagAmp = b.jagged ? 0.28 : 0.14;
      const jagBase = b.jagged ? 0.85 : 0.93;
      for (let v = 0; v < verts; v++) {
        const a = (v / verts) * Math.PI * 2 + (b.jagged ? hash(b.seed + v) * 0.22 : 0);
        const rad = b.r * (jagBase + hash(b.seed + v * 3.7) * jagAmp);
        const vx = Math.cos(a) * rad;
        const vy = Math.sin(a) * rad;
        if (v === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();

      ctx.fillStyle = b.isDesert
        ? b.jagged
          ? "#D88962"
          : "#DF9A76"
        : b.jagged
        ? "#DFDCD3"
        : "#E7E4DC";
      ctx.fill();
      ctx.fillStyle = b.isDesert ? "rgba(168, 72, 38, 0.28)" : COLORS.graniteWash;
      ctx.fill();

      if (b.hasMoss) {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = "rgba(58, 90, 64, 0.30)";
        ctx.beginPath();
        ctx.ellipse(-b.r * 0.15, -b.r * 0.72, b.r * 0.75, b.r * 0.35, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Sketchy granite fracture lines
      ctx.strokeStyle = b.jagged ? "rgba(30, 30, 30, 0.44)" : "rgba(30, 30, 30, 0.32)";
      ctx.lineWidth = b.jagged ? 1.4 : 1.1;
      sketchLine(ctx, -b.r * 0.45, -b.r * 0.1, b.r * 0.35, b.r * 0.25, b.seed + 1, 1.4);
      sketchLine(ctx, -b.r * 0.2, b.r * 0.35, b.r * 0.45, -b.r * 0.15, b.seed + 2, 1.2);

      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = b.jagged ? 2.6 : 2.3;
      ctx.stroke();
      ctx.restore();
    }

    // 6. Mossy Fallen Logs (Sections 2, 4, 7)
    for (let i = 0; i < level.logs.length; i++) {
      const log = level.logs[i];
      if (log.x + log.r < minVisX - 50 || log.x - log.r > maxVisX + 50) continue;
      ctx.save();
      ctx.translate(log.x, log.y);

      // Base wood tone
      ctx.beginPath();
      ctx.arc(0, 0, log.r, 0, Math.PI * 2);
      ctx.fillStyle = "#DECDBB";
      ctx.fill();
      ctx.fillStyle = "rgba(111, 78, 55, 0.28)";
      ctx.fill();

      // Concentric hand-drawn tree rings
      ctx.strokeStyle = "rgba(111, 78, 55, 0.55)";
      ctx.lineWidth = 1.15;
      for (let r = 1; r <= log.rings; r++) {
        const rr = (log.r * 0.78 * r) / log.rings;
        ctx.beginPath();
        ctx.arc((hash(log.seed + r) - 0.5) * 2, (hash(log.seed + r + 5) - 0.5) * 2, rr, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Radial wood split check
      ctx.strokeStyle = "rgba(30, 30, 30, 0.48)";
      ctx.lineWidth = 1.2;
      sketchLine(ctx, 0, 0, log.r * 0.75, log.r * 0.28, log.seed + 9, 0.8);

      // Thick dark bark ring
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(0, 0, log.r, 0, Math.PI * 2);
      ctx.stroke();

      // Forest-green moss cap along top arc
      ctx.strokeStyle = COLORS.forest;
      ctx.lineWidth = 4.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, log.r - 1.5, log.mossAngle - 0.72, log.mossAngle + 0.72);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Draw a knobby MTB wheel with spokes, disc brake rotor, and optional perspective scale
  function drawWheel(wheel, scaleX = 1, scaleY = 1, isRear = false, visuals = null, wheelRadius = BIKE_DIMS.wheelRadius) {
    const r = wheelRadius || BIKE_DIMS.wheelRadius;
    const rScale = r / 26;
    const tireWidth = visuals ? visuals.tireWidth : 4.6;
    const knobLen = visuals ? visuals.knobLen : 1.8;
    const hubColor = visuals ? visuals.stanchionColor : COLORS.bronze;
    ctx.save();
    ctx.translate(wheel.position.x, wheel.position.y);
    ctx.scale(scaleX, scaleY);
    ctx.rotate(wheel.angle);

    // Spokes
    ctx.strokeStyle = "rgba(30, 30, 30, 0.45)";
    ctx.lineWidth = 1.1;
    const spokes = 10;
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
      ctx.lineTo(Math.cos(a) * (r - 4.5), Math.sin(a) * (r - 4.5));
      ctx.stroke();
    }

    // Disc brake rotor + rear cassette
    ctx.strokeStyle = "rgba(30, 30, 30, 0.72)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, (isRear ? 9.5 : 8.5) * rScale, 0, Math.PI * 2);
    ctx.stroke();
    if (isRear) {
      ctx.fillStyle = "rgba(111, 78, 55, 0.25)";
      ctx.fill();
    }

    // Rim inner line
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, r - 4.5, 0, Math.PI * 2);
    ctx.stroke();

    // Knobby tire casing
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = tireWidth;
    ctx.beginPath();
    ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
    ctx.stroke();

    // Knobby tread lugs around outer edge
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = Math.max(1.5, tireWidth * 0.48);
    const knobs = 18;
    for (let k = 0; k < knobs; k++) {
      const a = (k / knobs) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 0.5), Math.sin(a) * (r - 0.5));
      ctx.lineTo(Math.cos(a) * (r + knobLen), Math.sin(a) * (r + knobLen));
      ctx.stroke();
    }

    // Center hub bolt
    ctx.fillStyle = hubColor;
    ctx.beginPath();
    ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  // Draw visible rear coil/air shock with dynamic spring compression between two world points
  function drawCoilShock(pFrame, pSwingarm, travelRatio, visuals = null) {
    const dx = pSwingarm.x - pFrame.x;
    const dy = pSwingarm.y - pFrame.y;
    const len = Math.max(10, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    const shockStyle = visuals ? visuals.shockStyle : "coil";
    const coilColor = visuals ? visuals.stanchionColor : COLORS.bronze;

    ctx.save();
    ctx.translate(pFrame.x, pFrame.y);
    ctx.rotate(ang);

    if (shockStyle === "air") {
      // Sleek XC inline air shock body + silver stanchion shaft
      ctx.strokeStyle = "#A8ADB0";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(3, 0);
      ctx.lineTo(len - 3, 0);
      ctx.stroke();

      ctx.fillStyle = COLORS.ink;
      ctx.beginPath();
      ctx.roundRect(3, -4, Math.max(10, len * 0.56), 8, 2.5);
      ctx.fill();
      ctx.strokeStyle = "#E5E9EC";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(6, -1.5);
      ctx.lineTo(Math.max(9, len * 0.48), -1.5);
      ctx.stroke();
    } else {
      // Damper shaft (silver/raw steel center rod)
      ctx.strokeStyle = "#8C8A82";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(3, 0);
      ctx.lineTo(len - 3, 0);
      ctx.stroke();

      // Upper shock reservoir / piggyback canister (larger on Endurbro)
      ctx.fillStyle = COLORS.ink;
      ctx.beginPath();
      if (shockStyle === "coil-piggyback") {
        ctx.roundRect(1, -7, 13, 13, 2.5);
      } else {
        ctx.roundRect(2, -5.5, 11, 11, 2);
      }
      ctx.fill();

      // Dynamic compressed coil spring zig-zag (coils bunch tighter as travelRatio increases!)
      const coilStart = 9;
      const coilEnd = Math.max(coilStart + 8, len - 5);
      const coils = 7;
      const coilWidth = (shockStyle === "coil-piggyback" ? 6.0 : 5.2) + travelRatio * 1.1;

      ctx.strokeStyle = coilColor;
      ctx.lineWidth = shockStyle === "coil-piggyback" ? 3.6 : 3.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(coilStart, 0);
      for (let i = 0; i < coils; i++) {
        const t1 = (i + 0.25) / coils;
        const t2 = (i + 0.75) / coils;
        ctx.lineTo(coilStart + (coilEnd - coilStart) * t1, -coilWidth);
        ctx.lineTo(coilStart + (coilEnd - coilStart) * t2, coilWidth);
      }
      ctx.lineTo(coilEnd, 0);
      ctx.stroke();

      // Crisp ink edge over the coil for hand-drawn readability
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }

    // Eyelets at both ends
    for (const ex of [0, len]) {
      ctx.fillStyle = COLORS.paper;
      ctx.beginPath();
      ctx.arc(ex, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.restore();
  }

  // Draw full-suspension MTB chassis with telescoping stanchion fork & rear shock
  function drawBike(bike) {
    const st = bike.state;
    const { frame, swingarm, forkLower, rearWheel, frontWheel } = st;
    const vis = st.character ? st.character.visuals : null;
    const frameAccent = vis ? vis.frameAccent : COLORS.forest;
    const frameWidth = vis ? vis.frameWidth : 6.2;
    const stanchionColor = vis ? vis.stanchionColor : COLORS.bronze;
    const stanchionHi = vis ? vis.stanchionHi : COLORS.bronzeHi;
    const stanchionWidth = vis ? vis.stanchionWidth : 4.6;
    const lowerWidth = vis ? vis.lowerWidth : 9.2;

    const at = st.airTrick;
    const trickId = at && at.trick ? at.trick.id : null;
    const trickAmp = at ? at.amplitude || 0 : 0;
    const whip = trickId === "whip" ? trickAmp : 0;
    const table = trickId === "tabletop" ? trickAmp : 0;
    const isHuge = Boolean(at && at.tier && at.tier.id === "huge");

    ctx.save();

    // Apply mid-air Whip or Tabletop expressive perspective tweak (scaled by Weak / Solid / Huge amplitude)
    if (whip > 0.02 || table > 0.02) {
      const pivot = frame.position;
      ctx.translate(pivot.x, pivot.y);
      ctx.rotate(frame.angle);

      if (whip > 0.02) {
        // Sideways rear-end kick perspective foreshortening + yaw twist
        const sx = Math.max(0.45, 1 - whip * 0.34);
        ctx.scale(sx, 1 + whip * 0.06);
        ctx.transform(1, whip * 0.17, -whip * 0.28, 1, 0, 0);
      }
      if (table > 0.02) {
        // Flat laid-out bike tweak foreshortening vertical profile
        const sy = Math.max(0.36, 1 - table * 0.48);
        ctx.scale(1 + table * 0.08, sy);
        ctx.transform(1, -table * 0.12, table * 0.22, 1, 0, 0);
      }

      ctx.rotate(-frame.angle);
      ctx.translate(-pivot.x, -pivot.y);

      // Expressive comic-sketch motion swoosh arcs around tricking bike
      ctx.save();
      ctx.translate(pivot.x, pivot.y);
      ctx.rotate(frame.angle);
      ctx.strokeStyle = isHuge ? "rgba(166, 61, 45, 0.7)" : "rgba(58, 90, 64, 0.58)";
      ctx.lineWidth = isHuge ? 2.4 : 1.9;
      const intensity = Math.max(whip, table);
      ctx.beginPath();
      ctx.arc(0, 0, 62, -0.5, Math.min(1.4, 0.85 * intensity));
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 72, Math.PI - Math.min(1.1, 0.65 * intensity), Math.PI + 0.5);
      ctx.stroke();
      if (isHuge) {
        ctx.strokeStyle = "rgba(198, 139, 89, 0.65)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 82, -0.35, 0.95);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 1. Wheels
    const dims = st.dims || BIKE_DIMS;
    const isHardtail = Boolean(dims.isHardtail || (vis && vis.isDirtJumper));
    const wheelScaleX = Math.max(0.7, 1 - whip * 0.16);
    const wheelScaleY = Math.max(0.68, 1 - table * 0.18);
    drawWheel(rearWheel, wheelScaleX, wheelScaleY, true, vis, dims.wheelRadius);
    drawWheel(frontWheel, Math.max(0.84, 1 - whip * 0.06), wheelScaleY, false, vis, dims.wheelRadius);

    // Key world-space frame points
    const bb = localToWorld(frame, dims.bb);
    const seatCollar = localToWorld(frame, dims.seatCollar);
    const saddle = localToWorld(frame, dims.saddle);
    const headTop = localToWorld(frame, dims.headTop);
    const headBottom = localToWorld(frame, dims.headBottom);
    const handlebar = localToWorld(frame, dims.handlebar);
    const frameShock = localToWorld(frame, dims.frameShockMount);

    const rearAxle = rearWheel.position;
    const frontAxle = forkLower.position;
    const swingRocker = localToWorld(swingarm, st.swingRockerLocal);

    // 2. Rear Triangle (Rigid hardtail stays for Dirt Jumper OR pivoted swingarm + visible rear shock)
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (isHardtail) {
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = Math.max(3.6, frameWidth * 0.78);
      ctx.beginPath();
      ctx.moveTo(bb.x, bb.y);
      ctx.lineTo(rearAxle.x, rearAxle.y);
      ctx.lineTo(seatCollar.x, seatCollar.y);
      ctx.stroke();

      ctx.strokeStyle = frameAccent;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(bb.x, bb.y);
      ctx.lineTo(rearAxle.x, rearAxle.y);
      ctx.lineTo(seatCollar.x, seatCollar.y);
      ctx.stroke();
    } else {
      // Chainstay + Seatstay + Rocker linkage
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = Math.max(3.6, frameWidth * 0.72);
      ctx.beginPath();
      ctx.moveTo(bb.x, bb.y);
      ctx.lineTo(rearAxle.x, rearAxle.y);
      ctx.lineTo(swingRocker.x, swingRocker.y);
      ctx.lineTo(bb.x, bb.y);
      ctx.stroke();

      // Inner frame-colored highlight on swingarm
      ctx.strokeStyle = frameAccent;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(bb.x, bb.y);
      ctx.lineTo(rearAxle.x, rearAxle.y);
      ctx.lineTo(swingRocker.x, swingRocker.y);
      ctx.stroke();

      // 3. Visible Rear Shock (between front triangle and swingarm rocker!)
      drawCoilShock(frameShock, swingRocker, st.rearTravel, vis);
    }

    // 4. Telescoping Front Fork (Upper Stanchions sliding into Charcoal Lower Legs!)
    const fdx = frontAxle.x - headBottom.x;
    const fdy = frontAxle.y - headBottom.y;
    const fLen = Math.max(14, Math.hypot(fdx, fdy));
    const fux = fdx / fLen;
    const fuy = fdy / fLen;

    // Lower fork leg has fixed physical length scaled to fork travel
    const lowerLegLen = Math.min(24, dims.forkRestLen * 0.56);
    const wiperX = frontAxle.x - fux * lowerLegLen;
    const wiperY = frontAxle.y - fuy * lowerLegLen;

    // Upper Stanchion (exposed length shrinks dynamically on compression!)
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = stanchionWidth + 3.0;
    ctx.beginPath();
    ctx.moveTo(headBottom.x, headBottom.y);
    ctx.lineTo(wiperX, wiperY);
    ctx.stroke();

    ctx.strokeStyle = stanchionColor;
    ctx.lineWidth = stanchionWidth;
    ctx.beginPath();
    ctx.moveTo(headBottom.x, headBottom.y);
    ctx.lineTo(wiperX, wiperY);
    ctx.stroke();

    // Metallic sheen stripe along stanchion
    ctx.strokeStyle = stanchionHi;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(headBottom.x - fuy * 1.1, headBottom.y + fux * 1.1);
    ctx.lineTo(wiperX - fuy * 1.1, wiperY + fux * 1.1);
    ctx.stroke();

    // Lower Fork Leg (dark charcoal sliding casting)
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = lowerWidth;
    ctx.beginPath();
    ctx.moveTo(wiperX, wiperY);
    ctx.lineTo(frontAxle.x, frontAxle.y);
    ctx.stroke();

    ctx.strokeStyle = "#3A3A38";
    ctx.lineWidth = Math.max(3.6, lowerWidth - 3.8);
    ctx.beginPath();
    ctx.moveTo(wiperX, wiperY);
    ctx.lineTo(frontAxle.x, frontAxle.y);
    ctx.stroke();

    // Fork Dust Wiper Seal & Arch collar (moves visibly up & down along stanchion!)
    const perpX = -fuy;
    const perpY = fux;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(wiperX - perpX * 5.8, wiperY - perpY * 5.8);
    ctx.lineTo(wiperX + perpX * 5.8, wiperY + perpY * 5.8);
    ctx.stroke();

    // Fork Crown
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.moveTo(headBottom.x - perpX * 4.5, headBottom.y - perpY * 4.5);
    ctx.lineTo(headBottom.x + perpX * 4.5, headBottom.y + perpY * 4.5);
    ctx.stroke();

    // 5. Main Front Triangle Frame Tubing (Ink + Character Frame Accent)
    if (vis && vis.isEbike) {
      // Amflow e-MTB integrated battery downtube & mid-drive motor casing
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = frameWidth + 6.4;
      ctx.beginPath();
      ctx.moveTo(bb.x, bb.y);
      ctx.lineTo(headBottom.x, headBottom.y);
      ctx.stroke();

      ctx.strokeStyle = frameAccent;
      ctx.lineWidth = frameWidth + 0.8;
      ctx.beginPath();
      ctx.moveTo(bb.x + 2, bb.y - 1);
      ctx.lineTo(headBottom.x - 2, headBottom.y + 1);
      ctx.stroke();

      // Compact DJI mid-drive motor housing around bottom bracket
      ctx.save();
      ctx.translate(bb.x, bb.y);
      ctx.rotate(frame.angle);
      ctx.fillStyle = "#2A2E30";
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(2, -1, 13.5, 10.5, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Subtle electric bolt badge on battery downtube
      ctx.strokeStyle = stanchionHi;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(18, -11);
      ctx.lineTo(14, -5);
      ctx.lineTo(18, -5);
      ctx.lineTo(15, 1);
      ctx.stroke();
      ctx.restore();
    }

    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = frameWidth;
    ctx.beginPath();
    ctx.moveTo(bb.x, bb.y);
    ctx.lineTo(headBottom.x, headBottom.y); // Down tube
    ctx.lineTo(headTop.x, headTop.y); // Head tube
    ctx.lineTo(seatCollar.x, seatCollar.y); // Top tube
    ctx.lineTo(bb.x, bb.y); // Seat tube
    ctx.stroke();

    // Painted front triangle stripe (bright electric green & DJ highlight seat tube too)
    ctx.strokeStyle = frameAccent;
    ctx.lineWidth = Math.max(2.2, frameWidth * 0.46);
    ctx.beginPath();
    ctx.moveTo(bb.x, bb.y);
    ctx.lineTo(headBottom.x, headBottom.y);
    ctx.moveTo(headTop.x, headTop.y);
    ctx.lineTo(seatCollar.x, seatCollar.y);
    if (frameAccent === "#2EE63B" || isHardtail) {
      ctx.lineTo(bb.x, bb.y);
    }
    ctx.stroke();

    // SWAT box storage hatch indicator on Multi-sport Court's Stumpjumper downtube
    if (vis && vis.hasSwatBox) {
      const swatA = {
        x: bb.x + (headBottom.x - bb.x) * 0.24,
        y: bb.y + (headBottom.y - bb.y) * 0.24,
      };
      const swatB = {
        x: bb.x + (headBottom.x - bb.x) * 0.62,
        y: bb.y + (headBottom.y - bb.y) * 0.62,
      };
      ctx.strokeStyle = "#E6B84D";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(swatA.x, swatA.y);
      ctx.lineTo(swatB.x, swatB.y);
      ctx.stroke();
    }

    // Dropper Seatpost & Saddle (slammed low on Dirt Jumper; Kashima gold on Fox Factory builds)
    if (vis && vis.goldSeatpost) {
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(seatCollar.x, seatCollar.y);
      ctx.lineTo(saddle.x, saddle.y);
      ctx.stroke();

      ctx.strokeStyle = stanchionColor;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(seatCollar.x, seatCollar.y);
      ctx.lineTo(saddle.x, saddle.y);
      ctx.stroke();

      ctx.strokeStyle = stanchionHi;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(seatCollar.x, seatCollar.y);
      ctx.lineTo(saddle.x, saddle.y);
      ctx.stroke();
    } else {
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(seatCollar.x, seatCollar.y);
      ctx.lineTo(saddle.x, saddle.y);
      ctx.stroke();
    }

    // Saddle pad
    const saddleHalf = isHardtail ? 8.5 : 10.5;
    const saddleFwd = localToWorld(frame, { x: dims.saddle.x + saddleHalf, y: dims.saddle.y - 1 });
    const saddleBack = localToWorld(frame, { x: dims.saddle.x - saddleHalf + 1, y: dims.saddle.y + 1 });
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = isHardtail ? 4.4 : 5;
    ctx.beginPath();
    ctx.moveTo(saddleBack.x, saddleBack.y);
    ctx.lineTo(saddleFwd.x, saddleFwd.y);
    ctx.stroke();

    // Stem & Riser Handlebar
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(headTop.x, headTop.y);
    ctx.lineTo(handlebar.x, handlebar.y);
    ctx.stroke();
    ctx.fillStyle = COLORS.ink;
    ctx.beginPath();
    ctx.arc(handlebar.x, handlebar.y, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Chainring & Crankset at BB
    ctx.fillStyle = COLORS.paper;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(bb.x, bb.y, isHardtail ? 6.2 : 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Chain line
    ctx.strokeStyle = "rgba(30, 30, 30, 0.5)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(bb.x, bb.y - 6);
    ctx.lineTo(rearAxle.x, rearAxle.y - 6);
    ctx.stroke();

    ctx.restore();
  }

  // Shared large 3-tier progress gauge above rider (used by E Air Tricks & Manuals / Nose Manuals)
  function drawTrickTierIndicator({
    x,
    y,
    label,
    color,
    fillFrac,
    solidRatio,
    hugeRatio,
    showTierZones = true,
    pulseScale = 1,
  }) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.04);
    ctx.scale(pulseScale, pulseScale);

    ctx.font = "900 19px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 5.2;
    ctx.strokeStyle = COLORS.paper;
    ctx.strokeText(label, 0, 0);

    ctx.fillStyle = color;
    ctx.fillText(label, 0, 0);

    const barW = 136;
    const barH = 13;
    const barX = -barW * 0.5;
    const barY = 8;

    // Sketchbook ink shadow
    ctx.fillStyle = "rgba(30, 30, 30, 0.25)";
    ctx.fillRect(barX + 2.5, barY + 2.5, barW, barH);

    // Paper track + subtle Solid / Huge zone tints
    ctx.fillStyle = "rgba(247, 245, 238, 0.96)";
    ctx.fillRect(barX, barY, barW, barH);
    const solidX = barX + barW * solidRatio;
    const hugeX = barX + barW * hugeRatio;
    if (showTierZones) {
      ctx.fillStyle = "rgba(198, 139, 89, 0.14)";
      ctx.fillRect(solidX, barY, hugeX - solidX, barH);
      ctx.fillStyle = "rgba(166, 61, 45, 0.14)";
      ctx.fillRect(hugeX, barY, barX + barW - hugeX, barH);
    }

    // Active progress fill
    ctx.fillStyle = color;
    ctx.fillRect(barX, barY, barW * Math.max(0, Math.min(1, fillFrac)), barH);

    // Bold charcoal border & tier dividers
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(barX, barY, barW, barH);

    if (showTierZones) {
      for (const tx of [solidX, hugeX]) {
        ctx.beginPath();
        ctx.moveTo(tx, barY - 2);
        ctx.lineTo(tx, barY + barH + 2);
        ctx.stroke();
      }
      ctx.font = "800 9px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = COLORS.ink;
      ctx.fillText("W", (barX + solidX) * 0.5, barY + barH + 10);
      ctx.fillText("S", (solidX + hugeX) * 0.5, barY + barH + 10);
      ctx.fillText("H", (hugeX + barX + barW) * 0.5, barY + barH + 10);
    }

    ctx.restore();
  }

  // Multi-sport Court torso/back gear: diagonal raft paddle (behind) & coiled climbing rope (front)
  function drawCourtGear(hip, shoulder, visuals, behindTorso) {
    if (!visuals) return;
    const dx = shoulder.x - hip.x;
    const dy = shoulder.y - hip.y;
    const len = Math.max(12, Math.hypot(dx, dy));
    const midX = (hip.x + shoulder.x) * 0.5;
    const midY = (hip.y + shoulder.y) * 0.5;
    const ang = Math.atan2(dy, dx);

    if (behindTorso && visuals.hasRaftPaddle) {
      ctx.save();
      ctx.translate(midX, midY);
      ctx.rotate(ang - 0.14);
      // Paddle shaft running behind back from below hip past shoulder
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-len * 0.85, -5);
      ctx.lineTo(len * 0.9, -5);
      ctx.stroke();

      // River-orange T-grip near lower back
      ctx.strokeStyle = "#E07A22";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-len * 0.85, -9);
      ctx.lineTo(-len * 0.85, -1);
      ctx.stroke();

      // Broad river-orange paddle blade rising above shoulder
      ctx.fillStyle = "#E07A22";
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(len * 0.72, -10.5, 16, 11, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (!behindTorso && visuals.hasClimbingRope) {
      ctx.save();
      ctx.translate(midX, midY);
      ctx.rotate(ang + 0.35);
      // Coiled climbing rope loops slung diagonally across torso
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 11.5, 4.4, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#E8B84B";
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.ellipse(0, 0, 11.5, 4.4, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#D95D39";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 8.8, 2.9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Draw articulated sketch rider (normal riding IK) OR floppy ragdoll bodies on crash
  function drawRider(bike, manualState = null) {
    const st = bike.state;
    const vis = st.character ? st.character.visuals : null;
    const rs = st.riderScale || 1.0;
    const torsoHalfH = st.torsoHalfH || 15;
    const limbScale = 0.85 + 0.15 * rs;
    const jerseyColor = vis ? vis.jerseyColor : COLORS.forest;
    const shortsColor = vis ? vis.shortsColor : COLORS.dirt;
    const torsoWidth = vis ? vis.torsoWidth : 12.5;
    const torsoFillWidth = vis ? vis.torsoFillWidth : 7.5;
    const shortsWidth = vis ? vis.shortsWidth : 5.0;
    const hasKneePads = Boolean(vis && vis.kneePads);

    if (!st.crashed && st.pose) {
      const p = st.pose;
      const at = st.airTrick;
      const trickId = at && at.trick ? at.trick.id : null;
      const trickAmp = at ? at.amplitude || 0 : 0;
      const table = trickId === "tabletop" ? trickAmp : 0;
      const isHuge = Boolean(at && at.tier && at.tier.id === "huge");

      ctx.save();

      // Subtle matching visual tuck during Tabletop trick
      if (table > 0.02) {
        const pivot = st.frame.position;
        ctx.translate(pivot.x, pivot.y);
        ctx.rotate(st.frame.angle);
        ctx.scale(1, Math.max(0.66, 1 - table * 0.2));
        ctx.rotate(-st.frame.angle);
        ctx.translate(-pivot.x, -pivot.y);
      }

      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Back Arm (rendered behind torso for Suicide No-Hander & Superman silhouettes!)
      if (p.showBackArm && p.elbowBack && p.handBack) {
        ctx.strokeStyle = "rgba(30, 30, 30, 0.58)";
        ctx.lineWidth = 5.6 * limbScale;
        ctx.beginPath();
        ctx.moveTo(p.shoulder.x, p.shoulder.y);
        ctx.lineTo(p.elbowBack.x, p.elbowBack.y);
        ctx.lineTo(p.handBack.x, p.handBack.y);
        ctx.stroke();
      }

      // Back leg (slightly lighter charcoal depth)
      ctx.strokeStyle = "rgba(30, 30, 30, 0.58)";
      ctx.lineWidth = 6.2 * limbScale;
      ctx.beginPath();
      ctx.moveTo(p.hip.x, p.hip.y);
      ctx.lineTo(p.kneeBack.x, p.kneeBack.y);
      ctx.lineTo(p.footBack.x, p.footBack.y);
      ctx.stroke();

      // Multi-sport Court: Raft paddle strapped behind back
      drawCourtGear(p.hip, p.shoulder, vis, true);

      // Torso (Character-styled riding jersey + charcoal ink contour)
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = torsoWidth;
      ctx.beginPath();
      ctx.moveTo(p.hip.x, p.hip.y);
      ctx.lineTo(p.shoulder.x, p.shoulder.y);
      ctx.stroke();

      ctx.strokeStyle = jerseyColor;
      ctx.lineWidth = torsoFillWidth;
      ctx.beginPath();
      ctx.moveTo(p.hip.x, p.hip.y);
      ctx.lineTo(p.shoulder.x, p.shoulder.y);
      ctx.stroke();

      // Multi-sport Court: Coiled climbing rope slung across torso
      drawCourtGear(p.hip, p.shoulder, vis, false);

      // Front leg (crisp dark ink + character trail shorts & optional knee pads)
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 7.2 * limbScale;
      ctx.beginPath();
      ctx.moveTo(p.hip.x, p.hip.y);
      ctx.lineTo(p.kneeFront.x, p.kneeFront.y);
      ctx.lineTo(p.footFront.x, p.footFront.y);
      ctx.stroke();

      ctx.strokeStyle = shortsColor;
      ctx.lineWidth = shortsWidth;
      ctx.beginPath();
      ctx.moveTo(p.hip.x, p.hip.y);
      ctx.lineTo(
        p.hip.x + (p.kneeFront.x - p.hip.x) * 0.74,
        p.hip.y + (p.kneeFront.y - p.hip.y) * 0.74
      );
      ctx.stroke();

      if (hasKneePads) {
        ctx.fillStyle = COLORS.ink;
        ctx.beginPath();
        ctx.arc(p.kneeFront.x, p.kneeFront.y, 4.4 * limbScale, 0, Math.PI * 2);
        ctx.fill();
      }

      // Front Arm (shoulder -> elbow -> handlebar grip or thrown back)
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 6.2 * limbScale;
      ctx.beginPath();
      ctx.moveTo(p.shoulder.x, p.shoulder.y);
      ctx.lineTo(p.elbow.x, p.elbow.y);
      ctx.lineTo(p.hand.x, p.hand.y);
      ctx.stroke();

      // Expressive ink speed/action lines for Superman, No-Hander, and No-Footer (intensified at Huge)
      if (trickAmp > 0.3 && (trickId === "superman" || trickId === "no-hander" || trickId === "no-footer")) {
        ctx.strokeStyle = isHuge ? "rgba(166, 61, 45, 0.72)" : "rgba(58, 90, 64, 0.55)";
        ctx.lineWidth = isHuge ? 2.1 : 1.6;
        const anchor =
          trickId === "no-hander"
            ? p.hand
            : trickId === "superman"
            ? p.footFront
            : p.footBack;
        const lineStep = isHuge ? 5 : 7;
        for (let k = -1; k <= 1; k += isHuge ? 1 : 2) {
          ctx.beginPath();
          ctx.moveTo(anchor.x - 10, anchor.y + k * lineStep);
          ctx.lineTo(anchor.x - (isHuge ? 30 : 24), anchor.y + k * (lineStep + 3));
          ctx.stroke();
        }
      }

      // Neck connecting upright shoulders to steady helmet head
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 4.5 * limbScale;
      ctx.beginPath();
      ctx.moveTo(p.shoulder.x, p.shoulder.y);
      ctx.lineTo(p.head.x, p.head.y);
      ctx.stroke();

      // Head + Character-specific MTB Helmet
      drawHelmetHead(p.head.x, p.head.y, p.head.angle, false, vis);

      // Live escalating 3-tier preview right near the rider (E Air Tricks or active Manual / Nose Manual)
      if (at && at.phase !== "idle" && at.trick) {
        const isRecovering = at.phase === "recovering";
        const tierLabel = at.tier ? at.tier.label : "WEAK SAUCE";
        const tierColor = at.tier ? at.tier.color : COLORS.forest;
        const holdPulse =
          at.phase === "holding"
            ? 1 + Math.sin(at.holdTime * 16) * (isHuge ? 0.065 : 0.04)
            : 1;
        const fillFrac = isRecovering
          ? Math.max(0, Math.min(1, at.progress))
          : Math.max(0.12, Math.min(1, (at.effectiveHoldTime || 0) / 0.85));

        drawTrickTierIndicator({
          x: st.frame.position.x,
          y: st.frame.position.y - 122,
          label: `${tierLabel} ${at.trick.label} +${at.currentScore}`,
          color: isRecovering ? COLORS.dirt : tierColor,
          fillFrac,
          solidRatio: 0.3 / 0.85,
          hugeRatio: 0.68 / 0.85,
          showTierZones: !isRecovering,
          pulseScale: holdPulse,
        });
      } else if (manualState && manualState.active) {
        const span = Math.max(0.1, manualState.maxTime - manualState.minTime);
        const fillFrac = Math.max(
          0.12,
          Math.min(1, (manualState.totalTime - manualState.minTime) / span)
        );
        const tierId = manualState.tier ? manualState.tier.id : "weak";
        const pulseScale =
          tierId === "huge"
            ? 1 + Math.sin(manualState.totalTime * 12) * 0.04
            : 1;

        drawTrickTierIndicator({
          x: st.frame.position.x,
          y: st.frame.position.y - 122,
          label: manualState.label,
          color: manualState.tier ? manualState.tier.color : COLORS.forest,
          fillFrac,
          solidRatio: (manualState.solidTime - manualState.minTime) / span,
          hugeRatio: (manualState.hugeTime - manualState.minTime) / span,
          showTierZones: true,
          pulseScale,
        });
      }

      ctx.restore();
      return;
    }

    // --- CRASHED FLOPPY RAGDOLL RENDERING ---
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Draw all 8 floppy ragdoll limbs
    for (let i = 0; i < st.ragdollBodies.length; i++) {
      const b = st.ragdollBodies[i];
      const isBack = b.label.endsWith("b");
      const verts = b.vertices;
      const p0 = {
        x: (verts[0].x + verts[3].x) * 0.5,
        y: (verts[0].y + verts[3].y) * 0.5,
      };
      const p1 = {
        x: (verts[1].x + verts[2].x) * 0.5,
        y: (verts[1].y + verts[2].y) * 0.5,
      };
      ctx.strokeStyle = isBack ? "rgba(30, 30, 30, 0.58)" : COLORS.ink;
      ctx.lineWidth = (b.label.includes("leg") ? 7.2 : 5.8) * limbScale;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }

    // Ragdoll torso (+ Multi-sport Court paddle/rope)
    const tTop = localToWorld(st.riderTorso, { x: 0, y: -torsoHalfH });
    const tBot = localToWorld(st.riderTorso, { x: 0, y: torsoHalfH });
    drawCourtGear(tBot, tTop, vis, true);
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = torsoWidth + 0.5;
    ctx.beginPath();
    ctx.moveTo(tBot.x, tBot.y);
    ctx.lineTo(tTop.x, tTop.y);
    ctx.stroke();
    ctx.strokeStyle = jerseyColor;
    ctx.lineWidth = torsoFillWidth;
    ctx.stroke();
    drawCourtGear(tBot, tTop, vis, false);

    // Ragdoll helmet head (with goofy cartoon impact stars!)
    drawHelmetHead(st.riderHead.position.x, st.riderHead.position.y, st.riderHead.angle, true, vis);
    ctx.restore();
  }

  function drawHelmetHead(x, y, angle, crashed, visuals = null) {
    const helmetStyle = visuals ? visuals.helmetStyle : "open-face";
    const helmetColor = visuals ? visuals.helmetColor : COLORS.bronze;
    const headScale = visuals && visuals.riderScale ? 0.84 + 0.16 * visuals.riderScale : 1.0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(headScale, headScale);

    // Ponytail trailing cleanly out the back of helmet (Kara, Court, Greta)
    if (visuals && visuals.hasPonytail) {
      ctx.fillStyle = visuals.ponytailColor || "#5A3825";
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-9, -1);
      ctx.quadraticCurveTo(-19, 1, -22, 10);
      ctx.quadraticCurveTo(-15, 8, -9, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Face / chin circle
    ctx.fillStyle = COLORS.paper;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (helmetStyle === "aero") {
      // XC Kevin: Visorless sleek aero helmet with speed vents
      ctx.fillStyle = helmetColor;
      ctx.beginPath();
      ctx.moveTo(-13, -1);
      ctx.quadraticCurveTo(-2, -16, 13, -4);
      ctx.lineTo(9, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.1;
      ctx.stroke();

      // Aero vent stripes
      ctx.strokeStyle = "rgba(30, 30, 30, 0.65)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-5, -8);
      ctx.lineTo(4, -7);
      ctx.moveTo(-7, -5);
      ctx.lineTo(2, -4.5);
      ctx.stroke();
    } else if (helmetStyle === "full-face") {
      // Endurbro: Full-face downhill helmet with chin guard & extended visor
      ctx.fillStyle = helmetColor;
      ctx.beginPath();
      ctx.arc(0, -1, 12.2, Math.PI * 0.72, Math.PI * 2.08);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.3;
      ctx.stroke();

      // Extended downhill peak visor
      ctx.beginPath();
      ctx.moveTo(6, -8);
      ctx.lineTo(18.5, -5.5);
      ctx.lineTo(9, -3);
      ctx.closePath();
      ctx.fillStyle = COLORS.ink;
      ctx.fill();

      // Wrap-around full-face chin bar
      ctx.fillStyle = helmetColor;
      ctx.beginPath();
      ctx.moveTo(1, 3);
      ctx.lineTo(13, 3.5);
      ctx.lineTo(11, 10.5);
      ctx.lineTo(-2, 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Goggle strap along side of shell
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-11, -2);
      ctx.lineTo(3, -2);
      ctx.stroke();
    } else if (helmetStyle === "climbing") {
      // Multi-sport Court: Dome climbing helmet with side vents, headlamp clip & chinstrap
      ctx.fillStyle = helmetColor;
      ctx.beginPath();
      ctx.arc(0, -1, 11.4, Math.PI * 0.9, Math.PI * 2.04);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.1;
      ctx.stroke();

      // Side vent slots & headlamp clip
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-5, -8.5);
      ctx.lineTo(-2.5, -5);
      ctx.moveTo(1, -9);
      ctx.lineTo(3.5, -5.5);
      ctx.stroke();

      ctx.fillStyle = "#F4D35E";
      ctx.beginPath();
      ctx.arc(10.2, -3.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Y-chinstrap
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(-2, 9.5);
      ctx.lineTo(4, 9.5);
      ctx.stroke();
    } else if (helmetStyle === "dj-bucket") {
      // Grom Greta: Rounded skate / dirt-jumper bucket helmet
      ctx.fillStyle = helmetColor;
      ctx.beginPath();
      ctx.arc(0, -1, 12.0, Math.PI * 0.68, Math.PI * 2.04);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Top vent dots
      ctx.fillStyle = COLORS.ink;
      ctx.beginPath();
      ctx.arc(-4, -8, 1.3, 0, Math.PI * 2);
      ctx.arc(1, -8.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Neighborhood Dad Tom / Bike Lane Kara / eBike Brian: Open-face trail helmet with peak visor
      ctx.fillStyle = helmetColor;
      ctx.beginPath();
      ctx.arc(0, -1, 11.4, Math.PI * 0.85, Math.PI * 2.05);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Helmet peak visor
      ctx.beginPath();
      ctx.moveTo(7, -6);
      ctx.lineTo(16.5, -4);
      ctx.lineTo(9, -2);
      ctx.closePath();
      ctx.fillStyle = COLORS.ink;
      ctx.fill();
    }

    // Goggles / Shades / Crash Expression
    if (!crashed) {
      if (helmetStyle === "full-face") {
        ctx.fillStyle = COLORS.bronze;
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.6;
        ctx.fillRect(2.5, -4.5, 8.5, 5.2);
        ctx.strokeRect(2.5, -4.5, 8.5, 5.2);
      } else {
        ctx.fillStyle = COLORS.ink;
        ctx.fillRect(3.5, -3, 6.5, 3.8);
      }
    } else {
      // Comical X-eye on crash!
      ctx.strokeStyle = COLORS.danger;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(4, -3);
      ctx.lineTo(8, 1);
      ctx.moveTo(8, -3);
      ctx.lineTo(4, 1);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Draw ink/dirt skid particles & landing puffs (world-space)
  function drawParticles(particles) {
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (pt.kind === "dirt") {
        ctx.fillStyle = pt.color || COLORS.dirt;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      } else if (pt.kind === "dust") {
        ctx.strokeStyle = pt.color || "rgba(111, 78, 55, 0.55)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (1.4 - alpha * 0.5), 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === "leaf") {
        // Fluttering autumn leaf kicked up by tires
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot || 0);
        ctx.fillStyle = pt.color || "#D96B27";
        ctx.beginPath();
        ctx.moveTo(-pt.size, 0);
        ctx.quadraticCurveTo(0, -pt.size * 0.65, pt.size, 0);
        ctx.quadraticCurveTo(0, pt.size * 0.65, -pt.size, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 0.85;
        ctx.stroke();
      } else {
        // Confetti / ink burst
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot || 0);
        ctx.fillStyle = pt.color || COLORS.forest;
        ctx.fillRect(-pt.size, -pt.size * 0.5, pt.size * 2, pt.size);
      }
      ctx.restore();
    }
  }

  // Draw floating sketchy trick popups (world-space for desktop)
  function drawWorldPopups(popups) {
    for (let i = 0; i < popups.length; i++) {
      const pop = popups[i];
      const t = 1 - pop.life / pop.maxLife;
      const alpha = t < 0.72 ? 1 : Math.max(0, (1 - t) / 0.28);
      const scale = t < 0.14 ? 0.75 + (t / 0.14) * 0.35 : 1.0;

      ctx.save();
      ctx.translate(pop.x, pop.y);
      ctx.rotate(pop.tilt || -0.05);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;

      ctx.font = "900 26px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 6.0;
      ctx.strokeStyle = COLORS.paper;
      ctx.strokeText(pop.text, 0, 0);

      ctx.fillStyle = pop.color || (pop.isBail ? COLORS.danger : COLORS.forest);
      ctx.fillText(pop.text, 0, 0);

      // Sketchy underline flick
      const tw = ctx.measureText(pop.text).width * 0.45;
      ctx.strokeStyle = pop.isBail ? COLORS.danger : COLORS.ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-tw, 5);
      ctx.quadraticCurveTo(0, 8, tw, 4);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Draw scaled-down trick popups anchored in upper-center HUD zone on mobile/compact screens
  function drawCompactHudPopups(popups, w, h, trickConfirmActive) {
    if (!popups || popups.length === 0) return;
    const recent = popups.slice(-3);
    const anchorX = w * 0.5;
    const baseY = trickConfirmActive ? Math.min(108, h * 0.29) : Math.min(64, h * 0.17);

    for (let i = 0; i < recent.length; i++) {
      const pop = recent[recent.length - 1 - i];
      const t = 1 - pop.life / pop.maxLife;
      const alpha = t < 0.72 ? 1 : Math.max(0, (1 - t) / 0.28);
      const scale = t < 0.14 ? 0.8 + (t / 0.14) * 0.24 : 1.0;
      const y = baseY + i * 18 - t * 10;

      ctx.save();
      ctx.translate(anchorX, y);
      ctx.rotate((pop.tilt || -0.04) * 0.5);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;

      ctx.font = "900 16px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 3.8;
      ctx.strokeStyle = COLORS.paper;
      ctx.strokeText(pop.text, 0, 0);

      ctx.fillStyle = pop.color || (pop.isBail ? COLORS.danger : COLORS.forest);
      ctx.fillText(pop.text, 0, 0);

      // Sketchy underline flick
      const tw = ctx.measureText(pop.text).width * 0.44;
      ctx.strokeStyle = pop.isBail ? COLORS.danger : COLORS.ink;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-tw, 9);
      ctx.quadraticCurveTo(0, 11, tw, 8.5);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Draw hand-drawn sketchbook speech bubble with active rider's quote after Drop In
  function drawIntroQuoteBubble(bike, introQuote) {
    if (!introQuote || !introQuote.text || bike.state.crashed) return;
    const head = bike.state.pose ? bike.state.pose.head : bike.state.riderHead.position;
    if (!head) return;

    const elapsed = Math.max(0, introQuote.maxLife - introQuote.life);
    const fadeWindow = 0.55;
    const alpha = introQuote.life < fadeWindow ? Math.max(0, introQuote.life / fadeWindow) : 1;
    const popScale = elapsed < 0.16 ? 0.72 + (elapsed / 0.16) * 0.28 : 1.0;
    const fadeRise = introQuote.life < fadeWindow ? (1 - alpha) * 10 : 0;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = "italic 800 13.5px 'Trebuchet MS', sans-serif";

    // Word-wrap quote cleanly inside maxWidth
    const words = `“${introQuote.text}”`.split(/\s+/);
    const maxWidth = 235;
    const lines = [];
    let currentLine = "";
    for (let i = 0; i < words.length; i++) {
      const testLine = currentLine ? `${currentLine} ${words[i]}` : words[i];
      if (ctx.measureText(testLine).width > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = words[i];
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);

    const lineH = 17;
    let textW = 0;
    for (let i = 0; i < lines.length; i++) {
      const w = ctx.measureText(lines[i]).width;
      if (w > textW) textW = w;
    }

    const padX = 13;
    const padY = 9;
    const boxW = Math.max(84, textW + padX * 2);
    const boxH = lines.length * lineH + padY * 2;

    const anchorX = head.x + 12;
    const anchorY = head.y - 34 - fadeRise;

    ctx.translate(anchorX, anchorY);
    ctx.scale(popScale, popScale);

    const bx = -boxW * 0.42;
    const by = -boxH - 11;

    // Subtle charcoal offset shadow
    ctx.fillStyle = "rgba(30, 30, 30, 0.18)";
    ctx.beginPath();
    ctx.roundRect(bx + 3, by + 3, boxW, boxH, 9);
    ctx.fill();

    // Sketchbook paper bubble body + downward pointer tail
    ctx.fillStyle = COLORS.paper;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 9);
    ctx.fill();
    ctx.stroke();

    // Tail pointing down toward rider's helmet
    const tailLeft = Math.max(bx + 12, -16);
    const tailRight = tailLeft + 12;
    const tailTipX = -8;
    const tailTipY = 0;
    const bottomY = by + boxH;

    ctx.beginPath();
    ctx.moveTo(tailLeft, bottomY - 1);
    ctx.lineTo(tailTipX, tailTipY);
    ctx.lineTo(tailRight, bottomY - 1);
    ctx.closePath();
    ctx.fillStyle = COLORS.paper;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(tailLeft, bottomY);
    ctx.lineTo(tailTipX, tailTipY);
    ctx.lineTo(tailRight, bottomY);
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Quote text lines
    ctx.fillStyle = COLORS.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const textCenterX = bx + boxW * 0.5;
    const firstLineY = by + padY + lineH * 0.5;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], textCenterX, firstLineY + i * lineH);
    }

    ctx.restore();
  }

  // Advancing sketchbook thunderstorm weather front (unclipped organic leading edge)
  function drawThunderstorm(storm, cam, effZoom, w, h, time) {
    if (!storm || !storm.active) return;

    const frontScreenX = w * 0.5 + (storm.frontX - cam.x) * effZoom;
    if (!Number.isFinite(frontScreenX) || frontScreenX < -280) return;

    // Layer A: Wide, smooth sky darkening wash (no sharp vertical band)
    const washStart = frontScreenX - 300;
    const washEnd = frontScreenX + 260;
    if (washEnd > 0) {
      const grad = ctx.createLinearGradient(washStart, 0, washEnd, 0);
      grad.addColorStop(0.0, "rgba(16, 22, 32, 0.48)");
      grad.addColorStop(0.42, "rgba(20, 26, 36, 0.36)");
      grad.addColorStop(0.62, "rgba(24, 31, 42, 0.20)");
      grad.addColorStop(0.82, "rgba(28, 36, 48, 0.08)");
      grad.addColorStop(1.0, "rgba(28, 36, 48, 0)");
      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, Math.min(w, Math.max(0, washEnd)), h);
      ctx.restore();
    }

    // Layer B: Unclipped 3-zone feathered slanted rain streaks (no vertical cutoff)
    {
      ctx.save();
      const dx = 14;
      const dy = 38;
      const rainSpan = w + 260;
      const streakCount = 160;
      ctx.lineCap = "round";

      for (let i = 0; i < streakCount; i++) {
        const h1 = hash(i * 17.3 + 3.1);
        const h2 = hash(i * 31.7 + 9.4);
        const h3 = hash(i * 47.9 + 1.7);
        const rawX =
          (((h1 * rainSpan - cam.x * effZoom * 0.55) % rainSpan) + rainSpan) % rainSpan - 40;
        const speedMult = 0.85 + h3 * 0.35;
        const rawY = ((h2 * (h + 80) + time * 680 * speedMult) % (h + 80)) - 40;
        const x0 = rawX + (rawY / (h + 80)) * 22;
        const y0 = rawY;
        const aheadOfCore = x0 - frontScreenX;

        if (x0 < -30 || x0 > w + 30 || aheadOfCore > 220) continue;

        let density = 1.0;
        let alphaMult = 1.0;
        let lenMult = 1.0;

        if (aheadOfCore > 95) {
          // Leading edge: sparse, scattered stray drops drifting ahead
          const t = (aheadOfCore - 95) / 125;
          density = 0.28 * (1 - t);
          alphaMult = 0.45 * (1 - t * 0.82);
          lenMult = 0.78 - t * 0.28;
        } else if (aheadOfCore > -40) {
          // Mid-transition: staggered thinning
          const t = (aheadOfCore + 40) / 135;
          density = 1.0 - t * 0.72;
          alphaMult = 1.0 - t * 0.55;
          lenMult = 1.0 - t * 0.22;
        }

        const keepRoll = hash(i * 73.1 + 11.7);
        if (keepRoll > density) continue;

        const scale = (0.75 + h3 * 0.45) * lenMult;
        ctx.strokeStyle =
          i % 3 === 0
            ? `rgba(235, 240, 246, ${(0.38 * alphaMult).toFixed(3)})`
            : `rgba(24, 32, 44, ${(0.54 * alphaMult).toFixed(3)})`;
        ctx.lineWidth = (i % 4 === 0 ? 1.7 : 1.15) * (0.75 + 0.25 * lenMult);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 - dx * scale, y0 + dy * scale);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Layer C: Unclipped soft lightning flash & core bolt
    if (storm.lightningFlash > 0.02) {
      const flashAlpha = Math.min(1, storm.lightningFlash);
      const flashEnd = frontScreenX + 180;
      if (flashEnd > 0) {
        ctx.save();
        const fGrad = ctx.createLinearGradient(frontScreenX - 240, 0, flashEnd, 0);
        fGrad.addColorStop(0, `rgba(240, 248, 255, ${(flashAlpha * 0.28).toFixed(3)})`);
        fGrad.addColorStop(1, "rgba(240, 248, 255, 0)");
        ctx.fillStyle = fGrad;
        ctx.fillRect(0, 0, Math.min(w, flashEnd), h);

        ctx.fillStyle = `rgba(245, 250, 255, ${(flashAlpha * 0.06).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);

        if (frontScreenX > 40) {
          const seed = storm.lightningSeed || 1;
          const boltStartX = Math.max(
            28,
            Math.min(w - 28, frontScreenX - 55 - ((seed * 67) % 130))
          );
          const boltStartY = Math.min(90, h * 0.14);
          const boltEndY = h * 0.72;
          const segments = 7;

          ctx.beginPath();
          ctx.moveTo(boltStartX, boltStartY);
          let bx = boltStartX;
          for (let s = 1; s <= segments; s++) {
            const t = s / segments;
            const jitter = (hash(seed * 19.3 + s * 7.1) - 0.48) * 34;
            bx += jitter;
            const by = boltStartY + (boltEndY - boltStartY) * t;
            ctx.lineTo(bx, by);
          }

          ctx.strokeStyle = `rgba(42, 52, 68, ${(flashAlpha * 0.85).toFixed(3)})`;
          ctx.lineWidth = 6;
          ctx.lineJoin = "round";
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 251, 230, ${flashAlpha.toFixed(3)})`;
          ctx.lineWidth = 2.6;
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Layer D: Staggered wind wisps (spread organically across storm edge)
    if (frontScreenX > -140 && frontScreenX < w + 80) {
      ctx.save();
      ctx.lineCap = "round";
      const wispOffsets = [-60, -24, 14, 48, 88, 125];
      for (let g = 0; g < wispOffsets.length; g++) {
        const yOff = ((g * 0.15 + 0.14 + ((time * 0.42 + g * 0.17) % 0.16)) * h) % h;
        const xOff = frontScreenX + wispOffsets[g];
        if (xOff < -30 || xOff > w + 30) continue;
        const edgeRatio = Math.max(0.22, 1 - Math.max(0, wispOffsets[g]) / 160);
        const wave = Math.sin(time * 8.5 + g * 2.1) * 6;
        ctx.strokeStyle =
          g % 2 === 0
            ? `rgba(30, 38, 52, ${(0.44 * edgeRatio).toFixed(3)})`
            : `rgba(74, 88, 108, ${(0.36 * edgeRatio).toFixed(3)})`;
        ctx.lineWidth = g % 2 === 0 ? 1.9 : 1.4;
        ctx.beginPath();
        ctx.moveTo(xOff, yOff);
        ctx.quadraticCurveTo(xOff + 14, yOff + 14 + wave, xOff - 10, yOff + 34);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Layer E: Organic, unclipped rolling cloudbank & anvil wisps
    if (frontScreenX > -240) {
      const cloudMaxY = Math.min(132, h * 0.22);
      const step = 48;
      const coreCloudRight = Math.min(w + 60, frontScreenX - 10);
      ctx.save();

      // Main rolling canopy (anchored softly up to dense core edge)
      if (coreCloudRight >= -80) {
        const maxIdx = Math.ceil(coreCloudRight / step);
        // Back canopy puffs (#2B3442)
        for (let idx = -2; idx <= maxIdx; idx++) {
          const cx = idx * step;
          const r = 32 + hash(idx * 3.17 + 5) * 22;
          const cy =
            cloudMaxY * (0.38 + hash(idx * 5.13 + 2) * 0.22) +
            Math.sin(idx * 0.9 + time * 0.8) * 3;
          ctx.fillStyle = "#2B3442";
          ctx.strokeStyle = "#141920";
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(cx + 18, cy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Front canopy puffs (#1E2530) with hand-inked outline & diagonal hatching
        for (let idx = -2; idx <= maxIdx; idx++) {
          const cx = idx * step;
          const r = 28 + hash(idx * 4.71 + 11) * 20;
          const cy =
            cloudMaxY * (0.28 + hash(idx * 6.37 + 9) * 0.20) +
            Math.cos(idx * 1.1 + time * 0.9) * 2.5;
          ctx.fillStyle = "#1E2530";
          ctx.beginPath();
          ctx.arc(cx + 4, cy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#141920";
          ctx.lineWidth = 2.2;
          ctx.stroke();

          ctx.strokeStyle = "rgba(14, 18, 24, 0.55)";
          ctx.lineWidth = 1.1;
          for (let k = -1; k <= 1; k++) {
            const hx = cx + 4 + k * 8;
            const hy = cy + r * 0.38;
            ctx.beginPath();
            ctx.moveTo(hx - 5, hy + 5);
            ctx.lineTo(hx + 6, hy - 5);
            ctx.stroke();
          }
        }
      }

      // Staggered organic leading-edge puffs & forward anvil wisps (jutting naturally right)
      const leadPuffs = [
        // Towering forward anvil tendrils (drawn behind dense front puffs)
        { dx: 196, yFrac: 0.15, r: 22, layer: "wisp", alpha: 0.36 },
        { dx: 168, yFrac: 0.21, r: 28, layer: "wisp", alpha: 0.48 },
        { dx: 132, yFrac: 0.18, r: 34, layer: "wisp", alpha: 0.62 },
        { dx: 95, yFrac: 0.26, r: 39, layer: "back", alpha: 0.78 },
        // Lower scud wisps & mid-canopy puffs
        { dx: 82, yFrac: 0.56, r: 25, layer: "wisp", alpha: 0.52 },
        { dx: 62, yFrac: 0.36, r: 38, layer: "back", alpha: 0.88 },
        { dx: 46, yFrac: 0.62, r: 27, layer: "back", alpha: 0.72 },
        { dx: 38, yFrac: 0.22, r: 34, layer: "front", alpha: 0.92 },
        { dx: 12, yFrac: 0.44, r: 42, layer: "front", alpha: 0.96 },
        { dx: 5, yFrac: 0.68, r: 26, layer: "back", alpha: 0.80 },
        { dx: -18, yFrac: 0.30, r: 44, layer: "front", alpha: 1.0 },
      ];

      for (let i = 0; i < leadPuffs.length; i++) {
        const p = leadPuffs[i];
        const px = frontScreenX + p.dx;
        if (px + p.r < -20 || px - p.r > w + 40) continue;
        const py = cloudMaxY * p.yFrac + Math.sin(time * 0.9 + i * 1.4) * 3;
        ctx.save();
        ctx.globalAlpha = p.alpha;
        if (p.layer === "front") {
          ctx.fillStyle = "#1E2530";
          ctx.strokeStyle = "#141920";
          ctx.lineWidth = 2.2;
        } else if (p.layer === "back") {
          ctx.fillStyle = "#2B3442";
          ctx.strokeStyle = "#141920";
          ctx.lineWidth = 1.9;
        } else {
          ctx.fillStyle = "#3A4658";
          ctx.strokeStyle = "rgba(20, 25, 32, 0.72)";
          ctx.lineWidth = 1.6;
        }
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (p.layer === "front") {
          ctx.strokeStyle = "rgba(14, 18, 24, 0.5)";
          ctx.lineWidth = 1.1;
          for (let k = -1; k <= 1; k++) {
            const hx = px + k * 8;
            const hy = py + p.r * 0.38;
            ctx.beginPath();
            ctx.moveTo(hx - 5, hy + 5);
            ctx.lineTo(hx + 6, hy - 5);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      ctx.restore();
    }
  }

  // Main render entry point
  function render({
    cam,
    level,
    bike,
    particles,
    popups,
    time,
    manualState = null,
    bermHud = null,
    introQuote = null,
    compactHud = false,
    trickConfirmActive = false,
    thunderstorm = null,
  }) {
    const { w, h, dpr } = view;

    // 1. Always re-apply DPR transform & solid paper base before pattern (immune to GPU context resets)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(0, 0, w, h);
    if (paperPattern) {
      ctx.fillStyle = paperPattern;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();

    // 2. Parallax Pisgah National Forest environment
    drawBlueRidgeParallax(cam, level, w, h);
    drawMidgroundForest(cam, level, w, h);

    const viewScale = Math.min(w / MAX_VIEW_W, h / MAX_VIEW_H);
    const effZoom = cam.zoom * viewScale;

    // 3. World-space camera transform
    ctx.save();
    ctx.translate(w * 0.5, h * 0.54);
    ctx.scale(effZoom, effZoom);
    ctx.translate(-cam.x, -cam.y);

    const halfW = (w * 0.5) / effZoom;
    const halfH = (h * 0.6) / effZoom;
    const minVisX = cam.x - halfW;
    const maxVisX = cam.x + halfW;
    const maxVisY = cam.y + halfH;

    // Landmarks behind rider
    drawLandmarks(level, time, minVisX, maxVisX, bermHud);

    // Trail & obstacles
    drawTerrainAndObstacles(level, time, minVisX, maxVisX, maxVisY);

    // Full-suspension bike & rider/ragdoll
    drawBike(bike);
    drawRider(bike, manualState);

    // Particles & floating trick popups
    drawParticles(particles);
    if (!compactHud) {
      drawWorldPopups(popups);
    }
    drawIntroQuoteBubble(bike, introQuote);

    ctx.restore();

    if (thunderstorm && thunderstorm.active) {
      drawThunderstorm(thunderstorm, cam, effZoom, w, h, time);
    }

    if (compactHud) {
      drawCompactHudPopups(popups, w, h, trickConfirmActive);
    }

    // Subtle sketchbook paper vignette frame around viewport edges
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.35, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    vig.addColorStop(0, "rgba(111, 78, 55, 0)");
    vig.addColorStop(1, "rgba(111, 78, 55, 0.08)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  function handleResize() {
    view = resize();
  }

  return {
    render,
    handleResize,
  };
}
