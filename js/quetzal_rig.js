// quetzal_rig.js — v5 Master Organic 2.5D Cel-Shaded Quetzalcoatlus northropi Rig
// Rebuilt cleanly from scratch matching the viral Lion (v5) & T-Rex (v1) channel DNA:
//   - Commanding 5m proportions, sleek curved ribcage & avian sternum keel (ZERO white egg bulge!)
//   - Organic crane/stork S-curved 3m neck (ZERO straight ruler-tube!)
//   - True 3/4-perspective foreshortened soaring wingbeats sweeping UP-BACK & DEEP DOWN-BACK
//     with wrist-lead / tip-lag gull-wing flex (ZERO dragonfly/moth V-shape, ZERO head overlap!)
//   - Real wing-hits-ground slap capability for the failed bipedal takeoff attempt (18-20s)
//   - Seamless fading-ink hip/shoulder contours, mottled prehistoric skin, sunlit dorsal plane,
//     silky anchored pycnofibers, sculpted 3-clawed hands & 4-toed feet, and sleek folded wings!

import {
  clamp, lerp, springOvershoot,
  drawComplementaryWipeReveal, withSequentialOrganWobble,
} from "./motion_fx.js";
import { easeInOutSine, easeInOutCubic } from "./virtual_camera.js";
import { GROUND_LOCAL_Y } from "./quetzal_locomotion.js";

const INK = "#24120B";
const SKIN_INK = "#2A1E15";
const SKIN_INK_FAR = "#3A2D21";

// ==================== MATH & SPLINE HELPERS ====================

function solve2BoneIK(x1, y1, tx, ty, L1, L2, bendSign = 1) {
  const dx = tx - x1, dy = ty - y1;
  const rawD = Math.hypot(dx, dy) || 1;
  const d = Math.max(Math.abs(L1 - L2) + 2, Math.min(L1 + L2 - 2, rawD));
  const baseA = Math.atan2(dy, dx);
  const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const jA = baseA + bendSign * Math.acos(cosA);
  const sc = d / rawD;
  return {
    x1, y1,
    mx: x1 + Math.cos(jA) * L1,
    my: y1 + Math.sin(jA) * L1,
    x2: x1 + dx * sc,
    y2: y1 + dy * sc,
  };
}

function segNormal(ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const d = Math.hypot(dx, dy) || 1;
  return { nx: -dy / d, ny: dx / d };
}

function blendNormal(n1, n2) {
  const x = n1.nx + n2.nx, y = n1.ny + n2.ny;
  const d = Math.hypot(x, y) || 1;
  return { nx: x / d, ny: y / d };
}

function evalCubicBezier(p0, p1, p2, p3, u) {
  const m = 1 - u;
  return {
    x: m * m * m * p0.x + 3 * m * m * u * p1.x + 3 * m * u * u * p2.x + u * u * u * p3.x,
    y: m * m * m * p0.y + 3 * m * m * u * p1.y + 3 * m * u * u * p2.y + u * u * u * p3.y,
  };
}

function evalCubicTangent(p0, p1, p2, p3, u) {
  const m = 1 - u;
  return {
    x: 3 * m * m * (p1.x - p0.x) + 6 * m * u * (p2.x - p1.x) + 3 * u * u * (p3.x - p2.x),
    y: 3 * m * m * (p1.y - p0.y) + 6 * m * u * (p2.y - p1.y) + 3 * u * u * (p3.y - p2.y),
  };
}

function traceSmoothSpline(ctx, pts, closed = true, tension = 0.18) {
  const n = pts.length;
  if (n < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  if (n === 2) {
    ctx.lineTo(pts[1].x, pts[1].y);
    if (closed) ctx.closePath();
    return;
  }
  const count = closed ? n : n - 1;
  for (let i = 0; i < count; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
  }
  if (closed) ctx.closePath();
}

// ==================== 1. SCULPTED ANATOMICAL BONES, HANDS & 4-TOED FEET ====================

function drawSculptedBone(ctx, x1, y1, x2, y2, w1, w2, opts = {}) {
  const { isFar = false, alpha = 1.0, curve = 0, crest = false } = opts;
  if (alpha <= 0.02) return;
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);

  const colMid = isFar ? "#B6A58C" : "#F6EFE0";
  const colSh  = isFar ? "#82725A" : "#C1AD8A";
  const colHi  = isFar ? "#CFC0A8" : "#FFFDF7";

  const r1 = w1 * 0.68, r2 = w2 * 0.66, wm = (w1 + w2) * 0.23;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x1, y1);
  ctx.rotate(ang);

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(0, -r1);
    if (crest) {
      ctx.quadraticCurveTo(len * 0.18, -r1 * 1.80, len * 0.36, -wm + curve);
    } else {
      ctx.quadraticCurveTo(len * 0.20, -wm * 1.04 + curve, len * 0.50, -wm * 0.88 + curve);
    }
    ctx.quadraticCurveTo(len * 0.80, -wm * 1.04 + curve, len, -r2);
    ctx.bezierCurveTo(len + r2 * 0.88, -r2 * 0.82, len + r2 * 0.88, r2 * 0.82, len, r2);
    ctx.quadraticCurveTo(len * 0.80, wm * 1.04 + curve, len * 0.50, wm * 0.88 + curve);
    ctx.quadraticCurveTo(len * 0.20, wm * 1.04 + curve, 0, r1);
    ctx.bezierCurveTo(-r1 * 0.88, r1 * 0.82, -r1 * 0.88, -r1 * 0.82, 0, -r1);
    ctx.closePath();
  };

  trace(); ctx.fillStyle = colMid; ctx.fill();
  ctx.save(); trace(); ctx.clip();
  ctx.fillStyle = colSh;
  ctx.beginPath();
  ctx.moveTo(-r1 * 1.5, wm * 0.10);
  ctx.quadraticCurveTo(len * 0.5, wm * 0.22 + curve, len + r2 * 1.5, wm * 0.10);
  ctx.lineTo(len + r2 * 1.5, r1 + r2 + 24);
  ctx.lineTo(-r1 * 1.5, r1 + r2 + 24);
  ctx.closePath(); ctx.fill();

  ctx.fillStyle = colHi;
  ctx.fillRect(-r1, -r1 * 2.0, len + r1 + r2, r1 * 1.40);
  ctx.restore();

  trace();
  ctx.strokeStyle = isFar ? "#3A261A" : INK;
  ctx.lineWidth = isFar ? 2.0 : 2.55;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();
}

function drawPterosaurWingHand(ctx, kx, ky, wingSpread, armAng, isFar, skinMode) {
  const colDigit = skinMode ? (isFar ? "#3E392E" : "#5B5443") : (isFar ? "#B6A58C" : "#F6EFE0");
  const colClaw  = skinMode ? (isFar ? "#1F1A15" : "#2D251C") : (isFar ? "#7D6F5B" : "#DFD2B8");
  const lw = isFar ? 1.7 : 2.15;

  ctx.save();
  ctx.translate(kx, ky);
  const rot = lerp(0.0, armAng - 0.55, clamp(wingSpread * 1.25));
  ctx.rotate(rot);

  ctx.fillStyle = colDigit;
  ctx.strokeStyle = skinMode ? (isFar ? SKIN_INK_FAR : SKIN_INK) : INK;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.ellipse(2, 3, 9.0, 6.0, 0.15, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  const digits = [
    { ox: -2, oy: 2, mx: 11, my: -1, tx: 19, ty: 5, clawL: 9.5, w: 4.8 },
    { ox:  3, oy: 3, mx: 16, my:  2, tx: 26, ty: 8, clawL: 11.5, w: 5.3 },
    { ox:  6, oy: 5, mx: 13, my:  6, tx: 22, ty: 9, clawL: 9.5, w: 4.6 },
  ];
  for (const d of digits) {
    ctx.fillStyle = colDigit;
    ctx.beginPath();
    ctx.moveTo(d.ox, d.oy - d.w * 0.5);
    ctx.quadraticCurveTo(d.mx, d.my - d.w * 0.45, d.tx, d.ty - d.w * 0.34);
    ctx.lineTo(d.tx, d.ty + d.w * 0.34);
    ctx.quadraticCurveTo(d.mx, d.my + d.w * 0.45, d.ox, d.oy + d.w * 0.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = colClaw;
    ctx.beginPath();
    ctx.moveTo(d.tx - 1, d.ty - d.w * 0.35);
    ctx.quadraticCurveTo(d.tx + d.clawL * 0.78, d.ty - d.w * 0.28, d.tx + d.clawL, d.ty + 3.0);
    ctx.quadraticCurveTo(d.tx + d.clawL * 0.45, d.ty + 1.8, d.tx - 1, d.ty + d.w * 0.32);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawPterosaurHindFoot(ctx, ax, ay, soleY, flightMode, isFar, skinMode, mAlpha = 0) {
  const colFoot = skinMode ? (isFar ? "#3C382D" : "#585140") : (isFar ? "#B6A58C" : "#F6EFE0");
  const colClaw = skinMode ? (isFar ? "#1F1A15" : "#2D251C") : (isFar ? "#7D6F5B" : "#E0D3B8");
  const lw = isFar ? 1.75 : 2.2;

  ctx.save();
  ctx.translate(ax, lerp(soleY, ay + 4, clamp(flightMode)));
  ctx.rotate(lerp(0, 2.60, clamp(flightMode)));

  ctx.fillStyle = colFoot;
  ctx.strokeStyle = skinMode ? (isFar ? SKIN_INK_FAR : SKIN_INK) : INK;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(-12, -10);
  ctx.quadraticCurveTo(-4, -14, 10, -8);
  ctx.lineTo(8, 0);
  ctx.quadraticCurveTo(-4, 1, -12, -2);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  if (!skinMode && mAlpha > 0.1) {
    ctx.fillStyle = isFar ? "#7E1318" : "#C81D25";
    ctx.beginPath(); ctx.ellipse(2, -7, 11, 3.8, 0.15, 0, Math.PI * 2); ctx.fill();
  }

  const toes = [
    { len: 22, yEnd: -2.0, w: 4.3, claw: 8.5 },
    { len: 31, yEnd: -0.5, w: 5.0, claw: 10.2 },
    { len: 36, yEnd:  0.5, w: 5.4, claw: 11.2 },
    { len: 27, yEnd:  1.2, w: 4.5, claw: 9.2 },
  ];
  for (const t of toes) {
    const jx = t.len * 0.55;
    const jy = lerp(-6, t.yEnd - 2, 0.55) - 1.5;
    ctx.fillStyle = colFoot;
    ctx.beginPath();
    ctx.moveTo(2, -7);
    ctx.quadraticCurveTo(jx, jy - t.w * 0.55, t.len, t.yEnd - t.w * 0.40);
    ctx.lineTo(t.len, t.yEnd + t.w * 0.34);
    ctx.quadraticCurveTo(jx, jy + t.w * 0.48, 2, -1);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = colClaw;
    ctx.beginPath();
    ctx.moveTo(t.len - 1, t.yEnd - t.w * 0.40);
    ctx.quadraticCurveTo(t.len + t.claw * 0.80, t.yEnd - t.w * 0.30, t.len + t.claw, t.yEnd + 1.5);
    ctx.quadraticCurveTo(t.len + t.claw * 0.42, t.yEnd + 1.2, t.len - 1, t.yEnd + t.w * 0.30);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// ==================== 2. SCULPTED CEL-SHADED MUSCLES (HYBRID 2+3 DNA) ====================

function drawSculptedMuscle(ctx, x1, y1, x2, y2, opts = {}) {
  const {
    wTop = 30, wBot = 28, peakT = 0.42, curve = 0,
    t1 = 0.14, t2 = 0.14, alpha = 1.0, isFar = false, castShadow = false,
  } = opts;
  if (alpha <= 0.02) return;

  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  const p1 = clamp(peakT * 0.70, 0.14, 0.46);
  const p2 = clamp(peakT + (1 - peakT) * 0.46, 0.52, 0.86);

  const visA = easeInOutCubic(clamp(alpha / 0.65));
  const growW = lerp(0.24, 1.0, easeInOutCubic(clamp(alpha)));

  ctx.save();
  ctx.globalAlpha *= visA;
  ctx.translate(x1, y1);
  ctx.rotate(ang);
  ctx.scale(1.0, growW);

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(-3, -wTop * 0.24);
    ctx.bezierCurveTo(len * p1, -wTop * 1.12 + curve, len * p2, -wTop * 0.88 + curve, len + 3, -wTop * 0.22);
    ctx.lineTo(len + 3, wBot * 0.22);
    ctx.bezierCurveTo(len * p2, wBot * 0.88 + curve, len * p1, wBot * 1.12 + curve, -3, wBot * 0.24);
    ctx.closePath();
  };

  if (castShadow && !isFar) {
    ctx.save();
    ctx.shadowColor = "rgba(24, 5, 4, 0.38)";
    ctx.shadowBlur = 9; ctx.shadowOffsetX = 3; ctx.shadowOffsetY = 5;
    trace(); ctx.fillStyle = "rgba(38, 10, 8, 0.30)"; ctx.fill();
    ctx.restore();
  }

  const colMid = isFar ? "#7E1318" : "#C81D25";
  const colDark = isFar ? "#42060A" : "#620A10";
  const colHi = isFar ? "#9E2224" : "#E13C38";
  const colTendon = isFar ? "#AE9E84" : "#F3EAD6";
  const colTendonSh = isFar ? "#82725A" : "#BEA984";

  trace(); ctx.fillStyle = colMid; ctx.fill();
  ctx.save(); trace(); ctx.clip();

  ctx.fillStyle = colDark;
  ctx.beginPath();
  ctx.moveTo(-6, wBot * 0.08 + curve * 0.4);
  ctx.bezierCurveTo(len * p1, wBot * 0.24 + curve, len * p2, wBot * 0.18 + curve, len + 6, wBot * 0.04 + curve * 0.4);
  ctx.lineTo(len + 6, wBot + Math.abs(curve) + 32);
  ctx.lineTo(-6, wBot + Math.abs(curve) + 32);
  ctx.closePath(); ctx.fill();

  ctx.fillStyle = colHi;
  ctx.beginPath();
  ctx.moveTo(-6, -wTop - Math.abs(curve) - 26);
  ctx.lineTo(len + 6, -wTop - Math.abs(curve) - 26);
  ctx.lineTo(len + 6, -wTop * 0.22 + curve * 0.4);
  ctx.bezierCurveTo(len * p2, -wTop * 0.42 + curve, len * p1, -wTop * 0.48 + curve, -6, -wTop * 0.22 + curve * 0.4);
  ctx.closePath(); ctx.fill();

  const strandCount = Math.max(7, Math.min(14, Math.round((wTop + wBot) * 0.22)));
  for (let i = 1; i < strandCount; i++) {
    const u = i / strandCount;
    const fy = lerp(-wTop * 0.82, wBot * 0.82, u);
    ctx.strokeStyle = isFar ? "rgba(38, 4, 8, 0.48)" : "rgba(52, 4, 8, 0.66)";
    ctx.lineWidth = isFar ? 1.35 : 1.85;
    ctx.beginPath();
    ctx.moveTo(len * 0.04, fy * 0.26);
    ctx.bezierCurveTo(len * p1, fy * 1.02 + curve * 0.75, len * p2, fy * 0.86 + curve * 0.75, len * 0.96, fy * 0.26);
    ctx.stroke();
  }

  if (t1 > 0.02) {
    const tl = len * t1;
    ctx.fillStyle = colTendon;
    ctx.beginPath();
    ctx.moveTo(-6, -wTop); ctx.lineTo(tl * 1.25, -wTop * 0.52);
    ctx.quadraticCurveTo(tl * 0.55, 0, tl * 1.25, wBot * 0.52);
    ctx.lineTo(-6, wBot); ctx.closePath(); ctx.fill();
    ctx.fillStyle = colTendonSh; ctx.fillRect(-6, wBot * 0.14, tl * 1.15, wBot);
  }
  if (t2 > 0.02) {
    const tl = len * t2;
    ctx.fillStyle = colTendon;
    ctx.beginPath();
    ctx.moveTo(len + 6, -wTop); ctx.lineTo(len - tl * 1.25, -wTop * 0.52);
    ctx.quadraticCurveTo(len - tl * 0.55, 0, len - tl * 1.25, wBot * 0.52);
    ctx.lineTo(len + 6, wBot); ctx.closePath(); ctx.fill();
    ctx.fillStyle = colTendonSh; ctx.fillRect(len - tl * 1.15, wBot * 0.14, tl * 1.15, wBot);
  }
  ctx.restore();

  trace();
  ctx.strokeStyle = isFar ? "#3A120E" : INK;
  ctx.lineWidth = isFar ? 1.9 : 2.45;
  ctx.stroke();
  ctx.restore();
}

// ==================== 3. S-CURVED CERVICAL MUSCLE COLUMN & SWALLOW BULGE ====================

function buildNeckCurveStations(kin, bolusProg = 0, N = 14) {
  const { neckP0, neckP1, neckP2, neckP3 } = kin;
  const dorsal = [], ventral = [], center = [], normals = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const c = evalCubicBezier(neckP0, neckP1, neckP2, neckP3, u);
    const tg = evalCubicTangent(neckP0, neckP1, neckP2, neckP3, u);
    const d = Math.hypot(tg.x, tg.y) || 1;
    // Left-hand normal in Y-down points toward VENTRAL (throat/front +X/+Y) when tangent goes up-right!
    const nx = -tg.y / d, ny = tg.x / d;
    // Wait: verify sign! When standing, tangent goes UP-RIGHT (tg.x > 0, tg.y < 0):
    // (-tg.y, tg.x) = (+pos, +pos) -> DOWN-RIGHT = VENTRAL (throat side)!
    // And (-nx, -ny) = UP-LEFT = DORSAL (back of neck)!
    const wD = lerp(26, 13.5, Math.pow(u, 0.72));
    let wV   = lerp(30, 15.5, Math.pow(u, 0.68));
    if (bolusProg > 0.01 && bolusProg < 0.99) {
      const bolusU = 1.0 - bolusProg;
      const dist = (u - bolusU) / 0.18;
      wV += Math.exp(-dist * dist) * 28 * Math.sin(clamp(bolusProg * 1.1) * Math.PI);
    }
    center.push(c);
    normals.push({ nx, ny });
    dorsal.push({ x: c.x - nx * wD, y: c.y - ny * wD });
    ventral.push({ x: c.x + nx * wV, y: c.y + ny * wV });
  }
  return { center, normals, dorsal, ventral, N };
}

function drawCohesiveCervicalMuscles(ctx, kin, alpha, bolusProg = 0) {
  if (alpha <= 0.02) return;
  const { dorsal, ventral, normals, N } = buildNeckCurveStations(kin, bolusProg, 14);

  // Flare the base of the cervical muscle column seamlessly down into shoulder & upper chest (ZERO flat cut seam!)
  const baseBack  = { x: kin.shoulder.x - 24, y: kin.shoulder.y + 18 };
  const baseMid   = { x: lerp(kin.shoulder.x, kin.sternum.x, 0.52) + 4, y: lerp(kin.shoulder.y, kin.sternum.y, 0.52) + 18 };
  const baseFront = { x: kin.sternum.x + 12, y: kin.sternum.y + 14 };

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(baseBack.x, baseBack.y);
    ctx.quadraticCurveTo(dorsal[0].x - 8, dorsal[0].y + 8, dorsal[0].x, dorsal[0].y);
    for (let i = 1; i <= N; i++) ctx.lineTo(dorsal[i].x, dorsal[i].y);
    for (let i = N; i >= 0; i--) ctx.lineTo(ventral[i].x, ventral[i].y);
    ctx.quadraticCurveTo(ventral[0].x + 10, ventral[0].y + 12, baseFront.x, baseFront.y);
    ctx.quadraticCurveTo(baseMid.x, baseMid.y, baseBack.x, baseBack.y);
    ctx.closePath();
  };

  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  trace();
  ctx.fillStyle = "#C81D25";
  ctx.fill();

  ctx.save();
  trace();
  ctx.clip();
  // Ventral throat shadow band
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const mx = lerp(dorsal[i].x, ventral[i].x, 0.56);
    const my = lerp(dorsal[i].y, ventral[i].y, 0.56);
    if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
  }
  for (let i = N; i >= 0; i--) ctx.lineTo(ventral[i].x + normals[i].nx * 14, ventral[i].y + normals[i].ny * 14);
  ctx.closePath();
  ctx.fillStyle = "#620A10";
  ctx.fill();

  // Dorsal highlight ridge
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const px = dorsal[i].x - normals[i].nx * 10, py = dorsal[i].y - normals[i].ny * 10;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  for (let i = N; i >= 0; i--) {
    ctx.lineTo(lerp(dorsal[i].x, ventral[i].x, 0.28), lerp(dorsal[i].y, ventral[i].y, 0.28));
  }
  ctx.closePath();
  ctx.fillStyle = "#E13C38";
  ctx.fill();

  // Longitudinal anatomical striations
  for (let k = 1; k <= 5; k++) {
    const f = k / 6;
    ctx.strokeStyle = "rgba(52, 4, 8, 0.62)";
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const px = lerp(dorsal[i].x, ventral[i].x, f);
      const py = lerp(dorsal[i].y, ventral[i].y, f);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();

  trace();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();
}

// ==================== 4. KINEMATICS & TRUE 3/4 FORESHORTENED WING ENGINE ====================

function computeQuetzalKinematics(opts) {
  const {
    x = 540, y = 1070, scale = 1.0, facing = 1,
    altitudeY = 0,
    hipBobY = 0,
    flightMode = 0.0,
    airBrake = 0.0,
    bodyPitchExtra = 0.0,
    wingSpread = 0.0,
    wingFingerExtend = 1.0,
    flapPhase = 0.0,
    flapAmp = 1.0,
    bipedAttempt = 0.0,
    neckPitch = 0.0,
    neckReveal = 1.0,
    skullReveal = 1.0,
    rudderTilt = 0.0,
    breathPhase = 0.0,
    headIdlePitch = 0.0,
    lockedFeet = null,
    t = 0,
  } = opts;

  const rootWorldX = x;
  const breathBob = Math.sin(breathPhase) * 2.5 * (1 - flightMode);
  const rootWorldY = y + (hipBobY + breathBob) * scale + altitudeY * scale;

  // Regal giraffe-like upright torso when standing (-0.86 rad), sleek horizontal in flight (-0.06 rad), proud flare (-0.52 rad)
  const standTorsoAngle = -0.86;
  const flightTorsoAngle = -0.06;
  const brakeTorsoAngle = -0.52;
  const baseTorsoAng = lerp(
    lerp(standTorsoAngle, flightTorsoAngle, flightMode),
    brakeTorsoAngle,
    airBrake
  ) + bodyPitchExtra;

  const TORSO_LEN = 162;
  const hip = { x: -54, y: 24 };
  const shoulder = {
    x: hip.x + Math.cos(baseTorsoAng) * TORSO_LEN,
    y: hip.y + Math.sin(baseTorsoAng) * TORSO_LEN,
  };
  const midBack = {
    x: lerp(hip.x, shoulder.x, 0.50) - Math.sin(baseTorsoAng) * 14,
    y: lerp(hip.y, shoulder.y, 0.50) + Math.cos(baseTorsoAng) * 14,
  };
  // Sleek anatomical ventral sternum keel (tucked cleanly along chest curve — ZERO bulbous egg!)
  const chestExpand = Math.sin(breathPhase) * 2.8;
  const sternum = {
    x: lerp(hip.x, shoulder.x, 0.72) - Math.sin(baseTorsoAng) * (34 + chestExpand),
    y: lerp(hip.y, shoulder.y, 0.72) + Math.cos(baseTorsoAng) * (34 + chestExpand),
  };

  const toLocalFoot = (f, fallbackX, fallbackY) => {
    if (!f || flightMode > 0.35 || altitudeY < -24) {
      return { x: fallbackX, y: fallbackY, lifted: 1, stance: false };
    }
    return {
      x: (f.x - rootWorldX) / (scale * facing),
      y: (f.y - rootWorldY) / scale,
      lifted: f.lifted || 0,
      stance: f.stance !== false,
    };
  };

  // ---- HIND LEGS ----
  const solveHind = (isFar) => {
    const hHip = { x: hip.x + (isFar ? -8 : 4), y: hip.y + (isFar ? -4 : 2) };
    const fKey = isFar ? "farH" : "nearH";
    const groundFoot = toLocalFoot(lockedFeet && lockedFeet[fKey], isFar ? -68 : -44, GROUND_LOCAL_Y);

    const flyFootX = hip.x - 168 + (isFar ? -10 : 8);
    const flyFootY = hip.y + 20 + (isFar ? -12 : 10) + rudderTilt * (isFar ? -28 : 28);
    const brakeFootX = hip.x + 68 + (isFar ? -12 : 12);
    const brakeFootY = hip.y + 184;

    const airTargetX = lerp(flyFootX, brakeFootX, airBrake);
    const airTargetY = lerp(flyFootY, brakeFootY, airBrake);

    const fX = lerp(groundFoot.x, airTargetX, clamp(flightMode * 1.15));
    const fY = lerp(groundFoot.y - 10, airTargetY, clamp(flightMode * 1.15));

    const ik = solve2BoneIK(hHip.x, hHip.y, fX, fY, 118, 126, -1);
    return {
      hip: hHip,
      knee: { x: ik.mx, y: ik.my },
      ankle: { x: ik.x2, y: ik.y2 },
      footY: fY + 10,
      lifted: groundFoot.lifted,
    };
  };
  const farHind = solveHind(true);
  const nearHind = solveHind(false);

  // ---- TRUE 3/4-PERSPECTIVE FORESHORTENED WINGS (ZERO DRAGONFLY V-SHAPE!) ----
  // In true 3/4 side view (flying left-to-right), the wings extend OUT along the Z-axis (depth)
  // and sweep BACKWARD-UP on the upstroke & BACKWARD-DOWN below the belly on the downstroke!
  // Their apparent 2D projected length foreshortens smoothly with `0.58 + 0.42 * |sin(ph)|`
  // so they NEVER stick straight forward over the head/beak like dragonfly blades!
  const solveWing = (isFar) => {
    const sh = { x: shoulder.x + (isFar ? 14 : -4), y: shoulder.y + (isFar ? -10 : 2) };
    const fKey = isFar ? "farF" : "nearF";
    const groundKnuckle = toLocalFoot(lockedFeet && lockedFeet[fKey], isFar ? 96 : 118, GROUND_LOCAL_Y);

    const humL = 82, ulnaL = 104, metaL = 110;

    // 1) Grounded Quadrupedal Stilt Pose
    const knGX = groundKnuckle.x;
    const knGY = groundKnuckle.y - 10;
    const wrGX = lerp(sh.x, knGX, 0.54) + 12;
    const wrGY = lerp(sh.y, knGY, 0.44);
    const armIK = solve2BoneIK(sh.x, sh.y, wrGX, wrGY, humL, ulnaL, +1);

    const gHumAng  = Math.atan2(armIK.my - sh.y, armIK.mx - sh.x);
    const gUlnaAng = Math.atan2(armIK.y2 - armIK.my, armIK.x2 - armIK.mx);
    const gMetaAng = Math.atan2(knGY - armIK.y2, knGX - armIK.x2);
    const gMetaLen = Math.hypot(knGX - armIK.x2, knGY - armIK.y2);

    // Sleek folded 4th wing finger hugging the back of the forearm (zero 2nd tail!)
    const gF1Ang = -1.92 + (isFar ? -0.04 : 0.0) + Math.sin(t * 2.0) * 0.010;
    const gF2Ang = gF1Ang - 0.03;
    const gF3Ang = gF2Ang - 0.03;
    const gFingerSpan = lerp(22, 232, clamp(wingFingerExtend));

    // 2) True 3/4 Perspective Soaring Wingbeat (OR Real Wing-Slaps-Dirt Bipedal Failure!)
    const bAtt = clamp(bipedAttempt);
    const ph = flapPhase + (isFar ? -0.18 : 0.0);

    // Primary stroke drive: s0 = -1 (high upstroke), 0 (level glide), +1 (deep power downstroke!)
    const s0 = Math.sin(ph) * flapAmp;
    const s1 = Math.sin(ph - 0.46) * flapAmp; // forearm aerodynamic lag
    const s2 = Math.sin(ph - 0.88) * flapAmp; // wrist whip lag
    const s3 = Math.sin(ph - 1.28) * flapAmp; // outer wingtip flex lag!

    // True 3D Z-foreshortening: wings are longest at peak upstroke/downstroke and foreshorten slightly at mid-horizontal!
    const zScale = lerp(0.76, 1.0, Math.pow(Math.abs(s0), 0.7));
    const farScale = isFar ? 0.80 : 1.0;

    let fHumAng, fUlnaAng, fMetaAng, fF1Ang, fF2Ang, fF3Ang;
    let fHumL, fUlnaL, fMetaL, fFingerSpan;

    if (bAtt > 0.01 && flightMode < 0.15) {
      // REAL BIPEDAL FLAP FAILURE (18-20s): wings raise up, then sweep DOWNWARD so the long wingtips
      // literally SLAP THE DIRT (y = GROUND_LOCAL_Y) — visually proving "جناحه هيخبط في الأرض"!
      const downSlap = clamp((s0 + 0.25) / 1.15); // 0 = raised, 1 = slapping dirt!
      fHumAng  = lerp(isFar ? -1.75 : -1.45, isFar ? 0.42 : 0.58, downSlap);
      fUlnaAng = fHumAng + lerp(-0.18, 0.24, downSlap) + (s1 - s0) * 0.22;
      fMetaAng = fUlnaAng + lerp(-0.10, 0.22, downSlap);
      fF1Ang   = fMetaAng + lerp(-0.12, 0.18, downSlap);
      fF2Ang   = fF1Ang   + lerp(-0.08, 0.10, downSlap);
      fF3Ang   = fF2Ang   + lerp(-0.05, 0.08, downSlap);
      fHumL = humL * 0.90; fUlnaL = ulnaL * 0.88; fMetaL = metaL * 0.82;
      fFingerSpan = lerp(24, isFar ? 240 : 285, clamp(wingFingerExtend));
    } else {
      // MAJESTIC EAGLE / PTEROSAUR 3/4 FLIGHT STROKE:
      // - Upstroke (s0 < 0): Shoulder pulls UP-BACK (-1.95 rad), wrist bends gracefully, wingtip trails back-up!
      // - Mid-glide (s0 ≈ 0): Wide gull-wing sweeping gracefully OUT-AND-BACK (-2.55 rad / +2.55 rad foreshortened, NEVER forward over beak!)
      // - Downstroke (s0 > 0): Near wing plunges DEEP DOWN BELOW THE CHEST (+1.38 rad -> +1.85 rad!) pushing massive air!
      // - Air-Brake Flare (airBrake > 0): Both wings cup gracefully forward-up to catch air & decelerate smoothly!
      if (isFar) {
        // Far wing rises high above the back on upstroke (-1.98 rad) and sweeps down behind torso (-0.75 rad) on downstroke
        fHumAng  = lerp(-1.42, -1.68, airBrake) + s0 * 0.62;
        fUlnaAng = fHumAng - 0.18 + (s1 - s0) * 0.34;
        fMetaAng = fUlnaAng - 0.14 + (s2 - s1) * 0.36;
        fF1Ang   = fMetaAng - 0.16 + (s3 - s2) * 0.42;
        fF2Ang   = fF1Ang   - 0.10 + (s3 - s2) * 0.32;
        fF3Ang   = fF2Ang   - 0.08 + (s3 - s2) * 0.24;
      } else {
        // Near wing: sweeps smoothly through a GRAND ~160° vertical arc BEHIND the head!
        // Upstroke (s0 = -1): humAng ≈ -1.65 (high arch above shoulder/back)
        // Glide    (s0 =  0): humAng ≈ +0.42 (swept gracefully back-out below shoulder line, zero head block!)
        // Downstroke (s0 = +1): humAng ≈ +1.68 (deep power stroke plunging straight down below the belly!)
        const upK = clamp(-s0);
        const dnK = clamp(s0);
        // Smooth blend from high back-arch (-1.72) -> mid gull glide (+2.38? No, keep angle continuous via vector/angle!):
        // Wait: continuous angle from -1.85 (up-back) through -2.75 (straight back!) to +2.35 (down-back) ->
        // In screen coords (0 = right, -PI/2 = up, +PI/2 = down, ±PI = left/back):
        // Sweeping THROUGH THE BACK (±PI, i.e., -1.75 -> -2.65 -> -3.55 (= +2.73) -> -4.35 (= +1.93))
        // means the wing ALWAYS sweeps through the BACK side of the shoulder (100% BEHIND the neck/head!)
        // AND plunges deep straight DOWN (+1.78 rad = down-back) on the power downstroke!!
        const baseBack = -2.85; // pointing slightly up-back at mid-glide (foreshortened)
        const strokeAng = baseBack - s0 * 1.18 + airBrake * 0.72; // s0=-1 -> -1.67 (HIGH UP!), s0=+1 -> -4.03 (+2.25 DEEP DOWN!)
        fHumAng  = strokeAng;
        fUlnaAng = fHumAng + 0.16 - (s1 - s0) * 0.34;
        fMetaAng = fUlnaAng + 0.12 - (s2 - s1) * 0.36;
        fF1Ang   = fMetaAng + 0.14 - (s3 - s2) * 0.42;
        fF2Ang   = fF1Ang   + 0.10 - (s3 - s2) * 0.32;
        fF3Ang   = fF2Ang   + 0.08 - (s3 - s2) * 0.24;
      }

      const proj = zScale * farScale;
      fHumL = humL * proj * 0.92;
      fUlnaL = ulnaL * proj * 0.90;
      fMetaL = metaL * proj * 0.88;
      fFingerSpan = lerp(24, (isFar ? 335 : 395) * proj, clamp(wingFingerExtend));
    }

    // 3) Smooth Shortest-Arc Angle Interpolation between Grounded Fold & Open Flight!
    const lerpAngle = (a, b, tVal) => {
      let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      return a + diff * tVal;
    };

    const s = easeInOutSine(clamp(wingSpread));
    const shFly = { x: shoulder.x + (isFar ? 22 : -6), y: shoulder.y + (isFar ? -14 : 4) };
    const shCur = { x: lerp(sh.x, shFly.x, s), y: lerp(sh.y, shFly.y, s) };

    const humAng  = lerpAngle(gHumAng,  fHumAng,  s);
    const ulnaAng = lerpAngle(gUlnaAng, fUlnaAng, s);
    const metaAng = lerpAngle(gMetaAng, fMetaAng, s);
    const f1Ang   = lerpAngle(gF1Ang,   fF1Ang,   s);
    const f2Ang   = lerpAngle(gF2Ang,   fF2Ang,   s);
    const f3Ang   = lerpAngle(gF3Ang,   fF3Ang,   s);

    const curHumL  = lerp(humL,     fHumL,       s);
    const curUlnaL = lerp(ulnaL,    fUlnaL,      s);
    const curMetaL = lerp(gMetaLen, fMetaL,      s);
    const curFSpan = lerp(gFingerSpan, fFingerSpan, s);

    const elbow   = { x: shCur.x + Math.cos(humAng) * curHumL, y: shCur.y + Math.sin(humAng) * curHumL };
    const wrist   = { x: elbow.x + Math.cos(ulnaAng) * curUlnaL, y: elbow.y + Math.sin(ulnaAng) * curUlnaL };
    const knuckle = { x: wrist.x + Math.cos(metaAng) * curMetaL, y: wrist.y + Math.sin(metaAng) * curMetaL };
    let p1 = { x: knuckle.x + Math.cos(f1Ang) * curFSpan * 0.37, y: knuckle.y + Math.sin(f1Ang) * curFSpan * 0.37 };
    let p2 = { x: p1.x + Math.cos(f2Ang) * curFSpan * 0.34, y: p1.y + Math.sin(f2Ang) * curFSpan * 0.34 };
    let tip = { x: p2.x + Math.cos(f3Ang) * curFSpan * 0.29, y: p2.y + Math.sin(f3Ang) * curFSpan * 0.29 };

    // Clamp wingtip cleanly to ground plane during bipedal dirt-slap so it hits dirt without sinking underground!
    let dirtSlap = 0;
    if (bAtt > 0.05 && flightMode < 0.15) {
      const floorY = GROUND_LOCAL_Y - 2;
      if (tip.y > floorY) {
        dirtSlap = clamp((tip.y - floorY) / 40);
        tip.y = floorY;
        if (p2.y > floorY - 6) p2.y = floorY - 6;
      }
    }

    return {
      shoulder: shCur, elbow, wrist, knuckle, p1, p2, tip,
      metaAng, dirtSlap,
      lifted: lerp(groundKnuckle.lifted, 1.0, s),
    };
  };

  const farWing = solveWing(true);
  const nearWing = solveWing(false);

  // ---- ORGANIC S-CURVED 3-METER NECK (CRANE / STORK / AZHDARCHID POSTURE!) ----
  const neckBase = {
    x: shoulder.x + Math.cos(baseTorsoAng) * 8,
    y: shoulder.y + Math.sin(baseTorsoAng) * 8,
  };
  const standNeckAng = -1.24;
  const flyNeckAng   = -0.05;
  const brakeNeckAng = -0.92;
  const baseNeckAng = lerp(
    lerp(standNeckAng, flyNeckAng, flightMode),
    brakeNeckAng,
    airBrake
  ) + neckPitch + headIdlePitch * 0.45;

  const NECK_LEN = 248 * clamp(neckReveal);
  const nCos = Math.cos(baseNeckAng), nSin = Math.sin(baseNeckAng);
  const pNx = -nSin, pNy = nCos; // perpendicular toward ventral/front

  // Subtle regal S-curve amplitude (stronger when standing, sleeker & straighter in aerodynamic flight!)
  const sAmp = lerp(26, 7, flightMode) * clamp(neckReveal);
  const neckP0 = { x: neckBase.x, y: neckBase.y };
  const neckP1 = {
    x: neckBase.x + nCos * NECK_LEN * 0.34 + pNx * sAmp,
    y: neckBase.y + nSin * NECK_LEN * 0.34 + pNy * sAmp,
  };
  const neckP2 = {
    x: neckBase.x + nCos * NECK_LEN * 0.70 - pNx * sAmp * 0.65,
    y: neckBase.y + nSin * NECK_LEN * 0.70 - pNy * sAmp * 0.65,
  };
  const neckP3 = {
    x: neckBase.x + nCos * NECK_LEN,
    y: neckBase.y + nSin * NECK_LEN,
  };
  const neckMid = evalCubicBezier(neckP0, neckP1, neckP2, neckP3, 0.50);
  const headBase = neckP3;

  const standHeadAng = 0.16 + neckPitch * 0.85 + headIdlePitch;
  const flyHeadAng   = 0.02 + neckPitch * 0.65 + bodyPitchExtra * 0.40;
  const headAng = lerp(standHeadAng, flyHeadAng, flightMode) - airBrake * 0.10;

  const beakTip = {
    x: headBase.x + Math.cos(headAng) * 248 * clamp(skullReveal),
    y: headBase.y + Math.sin(headAng) * 248 * clamp(skullReveal),
  };
  const jawClampLocal = {
    x: headBase.x + Math.cos(headAng + 0.06) * 158 * clamp(skullReveal),
    y: headBase.y + Math.sin(headAng + 0.06) * 158 * clamp(skullReveal),
  };
  const gulletLocal = {
    x: headBase.x + Math.cos(headAng + 0.18) * 36 * clamp(skullReveal),
    y: headBase.y + Math.sin(headAng + 0.18) * 36 * clamp(skullReveal),
  };

  const toWorld = (pt) => ({
    x: rootWorldX + pt.x * scale * facing,
    y: rootWorldY + pt.y * scale,
  });

  return {
    rootWorldX, rootWorldY, scale, facing,
    baseTorsoAng, baseNeckAng, headAng,
    hip, midBack, shoulder, sternum,
    farHind, nearHind, farWing, nearWing,
    neckBase, neckP0, neckP1, neckP2, neckP3, neckMid, headBase,
    beakTip, jawClampLocal, gulletLocal,
    toWorld,
  };
}

// ==================== 5. ORGANIC PATAGIUM + SUBSURFACE SUN GLOW & VEINS ====================

function drawWingPatagium(ctx, kin, wing, hind, isFar, opts) {
  const { membraneAlpha = 1.0, skinMode = false, wingSpread = 0, bipedAttempt = 0 } = opts;
  if (membraneAlpha <= 0.01) return;

  const sp = clamp(wingSpread);
  const bAtt = clamp(bipedAttempt);
  const isGrowing = !skinMode && membraneAlpha < 0.995;

  const foldedFlank = {
    x: lerp(kin.midBack.x + 12, kin.shoulder.x - 10, 0.45),
    y: lerp(kin.midBack.y + 8,  kin.shoulder.y + 22, 0.45),
  };
  const spreadFlank = {
    x: lerp(lerp(kin.hip.x, hind.knee.x, 0.58), kin.hip.x + 10, bAtt),
    y: lerp(lerp(kin.hip.y + 8, hind.knee.y + 4, 0.58), kin.hip.y - 4, bAtt),
  };
  const fullFlank = {
    x: lerp(foldedFlank.x, spreadFlank.x, sp),
    y: lerp(foldedFlank.y, spreadFlank.y, sp),
  };
  const axilla = {
    x: lerp(wing.wrist.x - 8, wing.shoulder.x - 6, Math.max(sp, bAtt)),
    y: lerp(wing.wrist.y - 8, wing.shoulder.y + 10, Math.max(sp, bAtt)),
  };

  // Crisp Outward Organic Growth (12.5s - 14.0s)
  if (isGrowing) {
    const g = easeInOutCubic(clamp(membraneAlpha));
    const chain = [wing.shoulder, wing.elbow, wing.wrist, wing.knuckle, wing.p1, wing.p2, wing.tip];
    const cumLen = [0];
    for (let i = 1; i < chain.length; i++) {
      cumLen.push(cumLen[i - 1] + Math.hypot(chain[i].x - chain[i - 1].x, chain[i].y - chain[i - 1].y));
    }
    const totalLen = cumLen[cumLen.length - 1] || 1;
    const targetD = lerp(0.06, 1.0, g) * totalLen;

    const grownPts = [chain[0]];
    for (let i = 1; i < chain.length; i++) {
      if (cumLen[i] <= targetD) {
        grownPts.push(chain[i]);
      } else {
        const segL = Math.max(0.001, cumLen[i] - cumLen[i - 1]);
        const frac = clamp((targetD - cumLen[i - 1]) / segL);
        grownPts.push({ x: lerp(chain[i - 1].x, chain[i].x, frac), y: lerp(chain[i - 1].y, chain[i].y, frac) });
        break;
      }
    }
    const edgeTip = grownPts[grownPts.length - 1];
    const flankCur = { x: lerp(axilla.x - 8, fullFlank.x, clamp(g * 1.15)), y: lerp(axilla.y + 8, fullFlank.y, clamp(g * 1.15)) };
    const camberX = lerp(lerp(edgeTip.x, flankCur.x, 0.5), wing.wrist.x, 0.22);
    const camberY = lerp(lerp(edgeTip.y, flankCur.y, 0.5), wing.wrist.y, 0.22);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(axilla.x, axilla.y);
    for (let i = 0; i < grownPts.length; i++) ctx.lineTo(grownPts[i].x, grownPts[i].y);
    ctx.quadraticCurveTo(camberX, camberY, flankCur.x, flankCur.y);
    ctx.closePath();
    ctx.fillStyle = isFar ? "rgba(128, 70, 50, 0.84)" : "rgba(196, 122, 86, 0.82)";
    ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = isFar ? 2.0 : 2.5; ctx.lineJoin = "round"; ctx.stroke();
    ctx.restore();
    return;
  }

  // Smoothly blended fold factor (1 = folded grounded ribbon, 0 = full soaring membrane)
  const fB = easeInOutSine(1 - clamp(sp / 0.55));
  const flPt = {
    x: lerp(fullFlank.x, skinMode ? lerp(fullFlank.x, wing.p1.x - 10, 0.55) : lerp(fullFlank.x, kin.hip.x + 4, 0.72), fB),
    y: lerp(fullFlank.y, skinMode ? lerp(fullFlank.y, wing.p1.y - 12, 0.55) : lerp(fullFlank.y, kin.hip.y - 6, 0.65), fB),
  };
  const knPt = {
    x: lerp(wing.knuckle.x, skinMode ? lerp(wing.knuckle.x, wing.p1.x + 4, 0.50) : wing.knuckle.x - 2, fB),
    y: lerp(wing.knuckle.y, skinMode ? lerp(wing.knuckle.y, wing.p1.y + 8, 0.50) : wing.knuckle.y - 4, fB),
  };

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(axilla.x, axilla.y);
    if (sp > 0.22) ctx.lineTo(wing.elbow.x, wing.elbow.y);
    ctx.lineTo(wing.wrist.x, wing.wrist.y);
    ctx.lineTo(knPt.x, knPt.y);
    ctx.lineTo(wing.p1.x, wing.p1.y);
    ctx.lineTo(wing.p2.x, wing.p2.y);
    ctx.lineTo(wing.tip.x, wing.tip.y);

    // Classic cambered pterosaur trailing edge (never collapses to a stick, never forms a flat surfboard!)
    const sdx = wing.tip.x - axilla.x, sdy = wing.tip.y - axilla.y;
    const sLen = Math.hypot(sdx, sdy) || 1;
    let pnX = -sdy / sLen, pnY = sdx / sLen;
    const midTx = lerp(wing.tip.x, flPt.x, 0.50);
    const midTy = lerp(wing.tip.y, flPt.y, 0.50);
    if ((flPt.x - midTx) * pnX + (flPt.y - midTy) * pnY < 0) { pnX = -pnX; pnY = -pnY; }

    const openEnv = clamp((sp - 0.14) / 0.45);
    const outOff = Math.max(38, sLen * 0.12) * openEnv;
    const inOff  = Math.max(24, sLen * 0.06) * openEnv;
    const openCp1X = lerp(wing.tip.x, flPt.x, 0.30) + pnX * outOff;
    const openCp1Y = lerp(wing.tip.y, flPt.y, 0.30) + pnY * outOff;
    const openCp2X = lerp(wing.tip.x, flPt.x, 0.72) + pnX * inOff;
    const openCp2Y = lerp(wing.tip.y, flPt.y, 0.72) + pnY * inOff;

    const foldCpX = lerp(lerp(wing.tip.x, flPt.x, 0.50), wing.p2.x, skinMode ? 0.55 : 0.25);
    const foldCpY = lerp(lerp(wing.tip.y, flPt.y, 0.50), wing.p2.y, skinMode ? 0.55 : 0.25);

    ctx.bezierCurveTo(
      lerp(openCp1X, foldCpX, fB), lerp(openCp1Y, foldCpY, fB),
      lerp(openCp2X, lerp(foldCpX, flPt.x, 0.5), fB), lerp(openCp2Y, lerp(foldCpY, flPt.y, 0.5), fB),
      flPt.x, flPt.y
    );
    ctx.quadraticCurveTo(lerp(flPt.x, axilla.x, 0.5), lerp(flPt.y, axilla.y, 0.5), axilla.x, axilla.y);
    ctx.closePath();
  };

  ctx.save();
  trace();
  if (skinMode) {
    const g = ctx.createLinearGradient(wing.shoulder.x, wing.shoulder.y, wing.tip.x, wing.tip.y);
    if (isFar) {
      g.addColorStop(0, "#4F3926"); g.addColorStop(0.55, "#6E5035"); g.addColorStop(1, "#3D2B1C");
    } else {
      g.addColorStop(0, "#8B633F"); g.addColorStop(0.45, "#C2925E"); g.addColorStop(0.84, "#7B5636"); g.addColorStop(1, "#4A3421");
    }
    ctx.fillStyle = g; ctx.fill();
  } else {
    ctx.fillStyle = isFar ? "rgba(128, 70, 50, 0.88)" : "rgba(196, 122, 86, 0.84)";
    ctx.fill();
  }

  ctx.save();
  trace();
  ctx.clip();

  // Warm backlit subsurface sunlight & branching blood vessels in flight
  if (sp > 0.28 && !isFar) {
    const sunX = lerp(wing.knuckle.x, wing.p2.x, 0.45);
    const sunY = lerp(wing.knuckle.y, flPt.y, 0.38);
    const subG = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 220);
    subG.addColorStop(0, `rgba(255, 224, 146, ${(0.34 * sp).toFixed(3)})`);
    subG.addColorStop(0.6, `rgba(242, 172, 92, ${(0.15 * sp).toFixed(3)})`);
    subG.addColorStop(1, "rgba(210, 130, 68, 0)");
    ctx.fillStyle = subG;
    ctx.fillRect(-700, -700, 1400, 1400);

    ctx.strokeStyle = `rgba(124, 36, 22, ${(0.18 * sp).toFixed(3)})`;
    ctx.lineWidth = 1.3;
    for (let v = 0; v < 4; v++) {
      const u = 0.22 + v * 0.20;
      const sx = lerp(wing.knuckle.x, wing.p2.x, u), sy = lerp(wing.knuckle.y, wing.p2.y, u);
      const ex = lerp(flPt.x, wing.tip.x, u * 0.72), ey = lerp(flPt.y, wing.tip.y, u * 0.72);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(lerp(sx, ex, 0.5) + 8, lerp(sy, ey, 0.5) - 6, ex, ey); ctx.stroke();
    }
  }

  // Aktinofibril structural striations
  ctx.strokeStyle = isFar ? "rgba(38, 20, 10, 0.22)" : "rgba(68, 38, 18, 0.24)";
  ctx.lineWidth = isFar ? 1.2 : 1.55;
  for (let i = 1; i <= 7; i++) {
    const u = i / 8;
    ctx.beginPath();
    ctx.moveTo(lerp(wing.knuckle.x, wing.tip.x, u), lerp(wing.knuckle.y, wing.tip.y, u));
    ctx.lineTo(lerp(flPt.x, wing.tip.x, clamp(u * 0.80)), lerp(flPt.y, wing.tip.y, clamp(u * 0.80)));
    ctx.stroke();
  }
  ctx.restore();

  trace();
  ctx.strokeStyle = skinMode ? (isFar ? SKIN_INK_FAR : SKIN_INK) : INK;
  ctx.lineWidth = skinMode ? (isFar ? 1.6 : 2.0) : (isFar ? 2.0 : 2.5);
  ctx.lineJoin = "round"; ctx.stroke();
  ctx.restore();
}

function drawUropatagiumAndTail(ctx, kin, opts, skinMode = false) {
  const { ghostTail = 0.0, tailChopFlash = 0.0, rudderHighlight = 0.0, flightMode = 0.0, t = 0 } = opts;

  const midAnkle = {
    x: (kin.farHind.ankle.x + kin.nearHind.ankle.x) * 0.5,
    y: (kin.farHind.ankle.y + kin.nearHind.ankle.y) * 0.5,
  };
  const stubEnd = { x: kin.hip.x - 34, y: kin.hip.y + 12 };
  const fm = clamp((flightMode - 0.35) * 1.55);

  if (fm > 0.02 || rudderHighlight > 0.05) {
    const upperThigh = { x: lerp(kin.hip.x - 8, kin.nearHind.knee.x, 0.22), y: lerp(kin.hip.y + 14, kin.nearHind.knee.y, 0.22) };
    const uroAttach = { x: lerp(upperThigh.x, midAnkle.x, fm), y: lerp(upperThigh.y, midAnkle.y, fm) };
    const uroInner  = { x: lerp(lerp(kin.hip.x, kin.nearHind.knee.x, 0.28), kin.nearHind.knee.x, fm), y: lerp(lerp(kin.hip.y + 12, kin.nearHind.knee.y, 0.28), kin.nearHind.knee.y, fm) };

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(kin.hip.x, kin.hip.y + 4);
    ctx.lineTo(stubEnd.x, stubEnd.y);
    ctx.quadraticCurveTo(lerp(stubEnd.x, uroAttach.x, 0.55) - 4 * fm, lerp(stubEnd.y, uroAttach.y, 0.55), uroAttach.x, uroAttach.y);
    ctx.lineTo(uroInner.x, uroInner.y);
    ctx.closePath();

    if (rudderHighlight > 0.05) {
      const pulse = 0.55 + 0.35 * Math.sin(t * 9.0);
      ctx.fillStyle = `rgba(253, 227, 70, ${(0.52 * rudderHighlight * pulse).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = "#FDE346"; ctx.lineWidth = 4.2; ctx.stroke();
    } else if (skinMode) {
      ctx.fillStyle = "rgba(104, 78, 52, 0.85)"; ctx.fill();
      ctx.strokeStyle = SKIN_INK; ctx.lineWidth = 1.9; ctx.stroke();
    }
    ctx.restore();
  }

  if (skinMode) {
    ctx.save();
    ctx.fillStyle = "#4A4538"; ctx.strokeStyle = SKIN_INK; ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(kin.hip.x + 4, kin.hip.y - 10);
    ctx.quadraticCurveTo(kin.hip.x - 18, kin.hip.y - 2, stubEnd.x, stubEnd.y);
    ctx.quadraticCurveTo(kin.hip.x - 14, kin.hip.y + 18, kin.hip.x + 6, kin.hip.y + 14);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  } else {
    for (let i = 0; i < 4; i++) {
      const u = i / 3;
      const vx = lerp(kin.hip.x - 6, stubEnd.x, u), vy = lerp(kin.hip.y + 4, stubEnd.y, u);
      const r = lerp(7.0, 2.8, u);
      ctx.fillStyle = "#F6EFE0"; ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.ellipse(vx, vy, r * 1.25, r * 0.82, 0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }

  // REAL SOLID Heavy Long Tail (T-Rex style! Drags rear down & unbalances flight, then shrinks cleanly away!)
  if (ghostTail > 0.02) {
    ctx.save();
    const len = 305 * ghostTail;
    const droop = 98 * ghostTail + Math.sin(t * 8.5) * 14 * ghostTail;
    const p0 = { x: stubEnd.x + 8, y: stubEnd.y - 2 };
    const p1 = { x: stubEnd.x - len * 0.35, y: stubEnd.y + droop * 0.30 };
    const p2 = { x: stubEnd.x - len * 0.72, y: stubEnd.y + droop * 0.80 };
    const p3 = { x: stubEnd.x - len, y: stubEnd.y + droop };

    // Solid sculpted muscular tail tapering smoothly to tip
    const traceTail = () => {
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y - 19 * ghostTail);
      ctx.bezierCurveTo(p1.x, p1.y - 15 * ghostTail, p2.x, p2.y - 9 * ghostTail, p3.x, p3.y);
      ctx.bezierCurveTo(p2.x, p2.y + 11 * ghostTail, p1.x, p1.y + 20 * ghostTail, p0.x, p0.y + 20 * ghostTail);
      ctx.closePath();
    };
    traceTail();
    ctx.fillStyle = "#B81D24";
    ctx.fill();
    ctx.save();
    traceTail();
    ctx.clip();
    ctx.fillStyle = "#620A10";
    ctx.fillRect(p3.x - 10, p0.y + 2, len + 30, droop + 40);
    // Articulated ivory caudal bone beads along the heavy tail spine
    for (let i = 0; i < 8; i++) {
      const u = i / 7;
      const bx = lerp(p0.x - 6, p3.x + 12, u);
      const by = lerp(p0.y, p3.y, u * u * 0.7 + u * 0.3) - 4 * (1 - u);
      const br = lerp(8.5, 2.8, u) * ghostTail;
      ctx.fillStyle = "#F6EFE0";
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(bx, by, br * 1.3, br * 0.8, 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    traceTail();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineJoin = "round"; ctx.stroke();
    ctx.restore();
  }

  if (tailChopFlash > 0.02) {
    ctx.save();
    ctx.globalAlpha *= tailChopFlash;
    ctx.strokeStyle = "#FFF8C8"; ctx.lineWidth = 16 * tailChopFlash; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(stubEnd.x + 18, stubEnd.y - 72); ctx.lineTo(stubEnd.x - 18, stubEnd.y + 72); ctx.stroke();
    ctx.strokeStyle = "#FDE346"; ctx.lineWidth = 7 * tailChopFlash; ctx.stroke();
    ctx.restore();
  }

  // Clean subtle aerodynamic slipstream curves when hind legs act as stealth rudder (ZERO weird floating arrows!)
  if (rudderHighlight > 0.08) {
    ctx.save();
    ctx.globalAlpha *= rudderHighlight * 0.72;
    ctx.strokeStyle = "rgba(255, 250, 220, 0.85)";
    ctx.lineWidth = 3.2; ctx.lineCap = "round";
    for (let s = 0; s < 3; s++) {
      const sy = midAnkle.y - 26 + s * 26;
      const wave = Math.sin(t * 7.5 + s * 1.6) * 8;
      ctx.beginPath();
      ctx.moveTo(midAnkle.x + 36, sy);
      ctx.quadraticCurveTo(midAnkle.x - 36, sy + wave, midAnkle.x - 135, sy + wave * 1.6 + (opts.rudderTilt || 0) * 18);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ==================== 6. FIERCE PREDATOR EYE & CHARISMATIC WINK ====================

function drawQuetzalEye(ctx, cx, cy, opts = {}) {
  const { blink = 0, wink = 0, eyeWiden = 0, eyeLookX = 0 } = opts;
  const rx = 11.2 * (1 + eyeWiden * 0.22);
  const ry = 8.8 * (1 + eyeWiden * 0.24);

  if (wink > 0.04) {
    const w = easeInOutSine(clamp(wink));
    if (w < 0.68) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy + w * 1.5, rx, ry * (1 - w * 0.88), 0, 0, Math.PI * 2);
      ctx.fillStyle = "#F5BE28"; ctx.fill();
      ctx.clip();
      ctx.fillStyle = "#1C100A";
      ctx.beginPath(); ctx.arc(cx + 1.5 + eyeLookX, cy + w, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath(); ctx.arc(cx - 1.5, cy - 2.0 + w, 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(cx, cy + w * 1.5, rx, ry * (1 - w * 0.88), 0, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.save();
      ctx.strokeStyle = INK; ctx.lineWidth = 4.0; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.08, cy + 2.5);
      ctx.quadraticCurveTo(cx + 1, cy - ry * 0.72, cx + rx * 1.08, cy + 1.5);
      ctx.stroke();
      ctx.strokeStyle = "rgba(253, 227, 70, 0.68)"; ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.78, cy - 1.5);
      ctx.quadraticCurveTo(cx + 1, cy - ry * 0.90, cx + rx * 0.78, cy - 2.0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - rx - 3, cy - ry - 1 - w * 2.5);
    ctx.quadraticCurveTo(cx + 2, cy - ry - 6.0 - w * 3.2, cx + rx + 4, cy - ry + 1 - w * 1.2);
    ctx.stroke();
    return;
  }

  if (blink > 0.65) {
    ctx.strokeStyle = INK; ctx.lineWidth = 3.2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(cx - rx, cy); ctx.lineTo(cx + rx, cy); ctx.stroke();
    return;
  }

  ctx.fillStyle = "#F5BE28";
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, -0.05, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = "#1C100A";
  ctx.beginPath(); ctx.arc(cx + 2.0 + eyeLookX, cy, 4.4 * (1 - eyeWiden * 0.20), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath(); ctx.arc(cx - 1.6 + eyeLookX * 0.5, cy - 2.5, 2.0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3.6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(cx - rx - 2, cy - ry - 1); ctx.quadraticCurveTo(cx + 2, cy - ry - 5.5, cx + rx + 4, cy - ry + 2); ctx.stroke();
}

// ==================== 7. SKELETON & PROGRESSIVE LAYERED MUSCLES ====================

function drawSkeletonAndMusclesLayer(ctx, kin, opts) {
  const {
    wingFingerExtend = 1.0,
    muscleProgress = 0.0,
    membraneReveal = 0.0,
    organsProgress = 0.0,
    organAirSacP = 0.0,
    neckReveal = 0.0,
    skullReveal = 0.0,
    jawOpen = 0.0,
    showEye = 0.0,
    blink = 0.0,
    wink = 0.0,
    eyeWiden = 0.0,
    eyeLookX = 0.0,
    bolusProg = 0.0,
    renderPreyInMouth = null,
    t = 0,
  } = opts;

  const mDeep  = easeInOutSine(clamp(muscleProgress / 0.42));
  const mChest = easeInOutSine(clamp((muscleProgress - 0.16) / 0.46));
  const mShld  = easeInOutSine(clamp((muscleProgress - 0.28) / 0.44));
  const mWing  = easeInOutSine(clamp((muscleProgress - 0.40) / 0.42));
  const mThigh = easeInOutSine(clamp((muscleProgress - 0.48) / 0.42));
  const mNeck  = easeInOutSine(clamp((muscleProgress - 0.56) / 0.42));

  const drawWingBonesAndMuscles = (w, isFar) => {
    drawSculptedBone(ctx, w.shoulder.x, w.shoulder.y, w.elbow.x, w.elbow.y, 19, 16, { isFar, crest: true, curve: 4 });
    drawSculptedBone(ctx, w.elbow.x, w.elbow.y, w.wrist.x, w.wrist.y, 15, 12.5, { isFar, curve: -3 });
    drawSculptedBone(ctx, w.wrist.x, w.wrist.y, w.knuckle.x, w.knuckle.y, 12.5, 10.5, { isFar });
    drawPterosaurWingHand(ctx, w.knuckle.x, w.knuckle.y, opts.wingSpread || 0, w.metaAng, isFar, false);

    if (wingFingerExtend > 0.04) {
      const fa = clamp(wingFingerExtend / 0.25);
      drawSculptedBone(ctx, w.knuckle.x, w.knuckle.y, w.p1.x, w.p1.y, 11.5, 9.0, { isFar, alpha: fa });
      drawSculptedBone(ctx, w.p1.x, w.p1.y, w.p2.x, w.p2.y, 8.8, 6.4, { isFar, alpha: fa });
      drawSculptedBone(ctx, w.p2.x, w.p2.y, w.tip.x, w.tip.y, 6.2, 3.0, { isFar, alpha: fa });
    }

    if (mWing > 0.02) {
      drawSculptedMuscle(ctx, w.shoulder.x, w.shoulder.y, w.elbow.x, w.elbow.y, {
        wTop: 28, wBot: 26, curve: -5, t1: 0.10, t2: 0.12, alpha: mWing, isFar, castShadow: !isFar,
      });
      drawSculptedMuscle(ctx, lerp(w.shoulder.x, w.elbow.x, 0.82), lerp(w.shoulder.y, w.elbow.y, 0.82), w.wrist.x, w.wrist.y, {
        wTop: 19, wBot: 16, peakT: 0.34, t1: 0.12, t2: 0.18, alpha: mWing, isFar, castShadow: !isFar,
      });
      drawSculptedMuscle(ctx, w.wrist.x, w.wrist.y, lerp(w.wrist.x, w.knuckle.x, 0.68), lerp(w.wrist.y, w.knuckle.y, 0.68), {
        wTop: 10, wBot: 8.5, peakT: 0.30, t1: 0.15, t2: 0.30, alpha: mWing, isFar,
      });
    }
  };

  const drawHindBonesAndMuscles = (h, isFar) => {
    drawSculptedBone(ctx, h.hip.x, h.hip.y, h.knee.x, h.knee.y, 18, 15, { isFar, curve: 5 });
    drawSculptedBone(ctx, h.knee.x, h.knee.y, h.ankle.x, h.ankle.y, 14, 9.5, { isFar, curve: -3 });
    drawPterosaurHindFoot(ctx, h.ankle.x, h.ankle.y, h.footY, opts.flightMode || 0, isFar, false, mThigh);

    if (mThigh > 0.02) {
      drawSculptedMuscle(ctx, h.hip.x - 4, h.hip.y - 4, h.knee.x, h.knee.y, {
        wTop: 31, wBot: 27, curve: 6, t1: 0.08, t2: 0.14, alpha: mThigh, isFar, castShadow: !isFar,
      });
      drawSculptedMuscle(ctx, lerp(h.hip.x, h.knee.x, 0.85), lerp(h.hip.y, h.knee.y, 0.85), h.ankle.x, h.ankle.y, {
        wTop: 17, wBot: 12, peakT: 0.28, t1: 0.12, t2: 0.24, alpha: mThigh, isFar,
      });
    }
  };

  drawWingPatagium(ctx, kin, kin.farWing, kin.farHind, true, { membraneAlpha: membraneReveal, skinMode: false, wingSpread: opts.wingSpread, bipedAttempt: opts.bipedAttempt });
  drawWingBonesAndMuscles(kin.farWing, true);
  drawHindBonesAndMuscles(kin.farHind, true);
  drawUropatagiumAndTail(ctx, kin, opts, false);

  // Deep Intercostal Core Muscle Wrap
  if (mDeep > 0.02 && organsProgress < 0.8) {
    ctx.save();
    ctx.globalAlpha *= mDeep * (1 - organsProgress * 0.85);
    const nx = -Math.sin(kin.baseTorsoAng), ny = Math.cos(kin.baseTorsoAng);
    ctx.fillStyle = "#881319";
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(kin.hip.x - 10, kin.hip.y - 12);
    ctx.quadraticCurveTo(kin.midBack.x - nx * 18, kin.midBack.y - ny * 18, kin.shoulder.x - nx * 16, kin.shoulder.y - ny * 16);
    ctx.lineTo(kin.sternum.x + 16, kin.sternum.y + 12);
    ctx.quadraticCurveTo(kin.hip.x + 34, kin.hip.y + 32, kin.hip.x - 10, kin.hip.y + 16);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // Sculpted Dorsal Spine with Slanted Thoracic Neural Spines + Pelvis
  const nxT = -Math.sin(kin.baseTorsoAng), nyT = Math.cos(kin.baseTorsoAng);
  for (let i = 0; i <= 7; i++) {
    const u = i / 7;
    const vx = lerp(kin.hip.x, kin.shoulder.x, u);
    const vy = lerp(kin.hip.y, kin.shoulder.y, u) - Math.sin(u * Math.PI) * 8;
    // Subtle slanted neural spine ridge
    ctx.fillStyle = "#EFE4CC"; ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(vx - 5, vy - 3);
    ctx.lineTo(vx - nxT * 14 - 4, vy - nyT * 14);
    ctx.lineTo(vx - nxT * 12 + 4, vy - nyT * 12 + 3);
    ctx.lineTo(vx + 5, vy + 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = "#F6EFE0"; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(vx, vy, 11.5, 8.0, kin.baseTorsoAng, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.save();
  ctx.translate(kin.hip.x, kin.hip.y); ctx.rotate(kin.baseTorsoAng);
  ctx.fillStyle = "#F6EFE0"; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(0, 0, 27, 14, -0.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();

  // Translucent Golden Pneumatic Air Sacs ONLY (zero stray red heart/lung blobs!)
  if (organsProgress > 0.02 && muscleProgress < 0.08) {
    const cx = lerp(kin.hip.x, kin.shoulder.x, 0.54) + 6;
    const cy = lerp(kin.hip.y, kin.shoulder.y, 0.54) + 16;
    withSequentialOrganWobble(ctx, organAirSacP * organsProgress * (1 - clamp(muscleProgress / 0.08)), cx - 8, cy + 6, () => {
      const pulse = 1 + Math.sin(t * 3.8) * 0.05;
      ctx.fillStyle = "rgba(255, 240, 178, 0.56)"; ctx.strokeStyle = "rgba(201, 154, 46, 0.78)"; ctx.lineWidth = 2.0;
      for (const [ox, oy, rx, ry] of [[-22, 8, 19, 13], [-2, 16, 17, 12], [16, 18, 13, 10]]) {
        ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy, rx * pulse, ry * pulse, 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    });
  }

  // Sleek Curved Ribcage & Sculpted Convex Sternum Keel (ZERO white boiled egg!)
  const ribFadeByMuscle = lerp(1.0, 0.0, clamp(mDeep * 1.25));
  const ribAlpha = (organsProgress > 0.05 ? lerp(1.0, 0.85, organsProgress) : 1.0) * ribFadeByMuscle;
  if (ribAlpha > 0.03) {
    ctx.save();
    ctx.globalAlpha *= ribAlpha;
    for (let r = 0; r < 6; r++) {
      const u = 0.20 + r * 0.135;
      const rx = lerp(kin.hip.x, kin.shoulder.x, u), ry = lerp(kin.hip.y, kin.shoulder.y, u);
      const ribLen = 36 + Math.sin((r / 5) * Math.PI) * 24;
      ctx.strokeStyle = INK; ctx.lineWidth = 8.5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx + nxT * ribLen * 0.70 - 8, ry + nyT * ribLen * 0.70 + 6, rx + nxT * ribLen, ry + nyT * ribLen);
      ctx.stroke();
      ctx.strokeStyle = "#F6EFE0"; ctx.lineWidth = 4.6; ctx.stroke();
    }
    // Sleek curved convex sternum keel hugging the front ventral rib tips!
    const stTop = { x: kin.shoulder.x + nxT * 18, y: kin.shoulder.y + nyT * 18 };
    const stBot = { x: lerp(kin.hip.x, kin.shoulder.x, 0.34) + nxT * 42, y: lerp(kin.hip.y, kin.shoulder.y, 0.34) + nyT * 42 };
    ctx.fillStyle = "#F6EFE0"; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(stTop.x, stTop.y);
    ctx.quadraticCurveTo(kin.sternum.x + nxT * 18, kin.sternum.y + nyT * 18, stBot.x, stBot.y);
    ctx.quadraticCurveTo(kin.sternum.x - nxT * 4, kin.sternum.y - nyT * 4, stTop.x - nxT * 8, stTop.y - nyT * 8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // S-Curved 3m Neck (Vertebrae + Cohesive Cervical Muscles)
  if (neckReveal > 0.02) {
    const segs = 7;
    for (let i = 0; i < segs; i++) {
      const p0 = evalCubicBezier(kin.neckP0, kin.neckP1, kin.neckP2, kin.neckP3, i / segs);
      const p1 = evalCubicBezier(kin.neckP0, kin.neckP1, kin.neckP2, kin.neckP3, (i + 1) / segs);
      drawSculptedBone(ctx, p0.x, p0.y, p1.x, p1.y, lerp(22, 15, i / segs), lerp(20, 14, (i + 1) / segs), {
        alpha: clamp(neckReveal * 2) * (1 - mNeck * 0.78),
      });
    }
    if (mNeck > 0.02) {
      drawCohesiveCervicalMuscles(ctx, kin, mNeck * clamp(neckReveal), bolusProg);
    }
  }

  // Superficial Torso & Pectoralis Wrap
  const torsoMA = organsProgress > 0.05 ? mChest * lerp(1.0, 0.20, organsProgress) : mChest;
  if (torsoMA > 0.02) {
    drawSculptedMuscle(ctx, kin.hip.x - 6, kin.hip.y - 2, kin.shoulder.x + 4, kin.shoulder.y - 4, {
      wTop: 34, wBot: 34, curve: -10, t1: 0.12, t2: 0.10, alpha: torsoMA, castShadow: true,
    });
    drawSculptedMuscle(ctx, lerp(kin.hip.x, kin.sternum.x, 0.45), lerp(kin.hip.y, kin.sternum.y, 0.45) + 14, kin.shoulder.x + 12, kin.shoulder.y + 4, {
      wTop: 42, wBot: 46, peakT: 0.52, curve: 14, t1: 0.12, t2: 0.10, alpha: torsoMA, castShadow: true,
    });
    drawSculptedMuscle(ctx, kin.shoulder.x - 12, kin.shoulder.y - 6, lerp(kin.shoulder.x, kin.nearWing.elbow.x, 0.76), lerp(kin.shoulder.y, kin.nearWing.elbow.y, 0.76), {
      wTop: 30, wBot: 26, t1: 0.08, t2: 0.16, alpha: mShld, castShadow: true,
    });
  }

  // Near limbs drawn BEFORE skull so skull/jaw/prey stay crisp
  drawHindBonesAndMuscles(kin.nearHind, false);
  drawWingPatagium(ctx, kin, kin.nearWing, kin.nearHind, false, { membraneAlpha: membraneReveal, skinMode: false, wingSpread: opts.wingSpread, bipedAttempt: opts.bipedAttempt });
  drawWingBonesAndMuscles(kin.nearWing, false);

  // Sculpted Crested Toothless Spear Skull + Anatomical Curved Lower Mandible + Split-Jaw Prey Clamping
  if (skullReveal > 0.02) {
    const sc = springOvershoot(skullReveal, 14, 6);
    ctx.save();
    ctx.translate(kin.headBase.x, kin.headBase.y);
    ctx.rotate(kin.headAng);
    ctx.scale(sc, sc);

    const traceSkull = () => {
      ctx.beginPath();
      ctx.moveTo(-30, -8);
      ctx.bezierCurveTo(-24, -40, 12, -52, 54, -48);
      ctx.bezierCurveTo(82, -45, 98, -28, 120, -21);
      ctx.quadraticCurveTo(188, -11, 250, -1);
      ctx.quadraticCurveTo(240, 6, 220, 7);
      ctx.quadraticCurveTo(118, 9, 26, 10);
      ctx.bezierCurveTo(-6, 14, -26, 8, -30, -8);
      ctx.closePath();
    };
    traceSkull(); ctx.fillStyle = "#F6EFE0"; ctx.fill();
    ctx.save(); traceSkull(); ctx.clip();
    // Subtle bone shading along ventral skull margin & dorsal crest highlight
    ctx.fillStyle = "#D4C2A2";
    ctx.beginPath(); ctx.moveTo(-35, 1); ctx.lineTo(255, 1); ctx.lineTo(255, 22); ctx.lineTo(-35, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255, 253, 245, 0.72)";
    ctx.beginPath(); ctx.ellipse(28, -36, 44, 9, 0.08, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    traceSkull(); ctx.strokeStyle = INK; ctx.lineWidth = 2.7; ctx.lineJoin = "round"; ctx.stroke();

    // Sleek organic teardrop antorbital fenestra (nasal opening)
    ctx.fillStyle = "#2E1C14"; ctx.strokeStyle = INK; ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(46, -15);
    ctx.bezierCurveTo(72, -26, 112, -22, 138, -8);
    ctx.quadraticCurveTo(95, -4, 46, -5);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Sculpted eye orbit + living predator eye
    ctx.fillStyle = "#2A1812";
    ctx.beginPath(); ctx.ellipse(16, -16, 12.5, 10.5, -0.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (showEye > 0.05) {
      ctx.save(); ctx.globalAlpha *= showEye;
      drawQuetzalEye(ctx, 16, -16, { blink, wink, eyeWiden, eyeLookX });
      ctx.restore();
    }

    // Jaw-adductor muscle (adductor mandibulae) bridging skull cheek cleanly to lower jaw hinge
    if (mNeck > 0.1) {
      drawSculptedMuscle(ctx, -18, -2, 22, 12 + jawOpen * 11, { wTop: 14, wBot: 11, t1: 0.12, t2: 0.14, alpha: mNeck });
    }

    if (typeof renderPreyInMouth === "function") {
      ctx.save();
      ctx.beginPath(); ctx.rect(-18, -140, 340, 320); ctx.clip();
      renderPreyInMouth(ctx);
      ctx.restore();
    }

    // Sculpted anatomical lower mandible (curved hinge + tapered pterosaur chin keel + bone shading!)
    ctx.save();
    ctx.translate(16, 10); ctx.rotate(jawOpen * 0.42);
    const traceJaw = () => {
      ctx.beginPath();
      ctx.moveTo(-26, -3);
      ctx.quadraticCurveTo(-10, -7, 14, -5);
      ctx.lineTo(226, -2);
      ctx.quadraticCurveTo(216, 6, 192, 8);
      ctx.bezierCurveTo(126, 16, 48, 20, -14, 15);
      ctx.quadraticCurveTo(-28, 12, -26, -3);
      ctx.closePath();
    };
    traceJaw(); ctx.fillStyle = "#F6EFE0"; ctx.fill();
    ctx.save(); traceJaw(); ctx.clip();
    ctx.fillStyle = "#CBB795";
    ctx.beginPath(); ctx.moveTo(-30, 5); ctx.lineTo(232, 2); ctx.lineTo(232, 24); ctx.lineTo(-30, 24); ctx.closePath(); ctx.fill();
    ctx.restore();
    traceJaw(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineJoin = "round"; ctx.stroke();
    // Subtle jaw hinge joint knob
    ctx.fillStyle = "#E6D8BC"; ctx.strokeStyle = INK; ctx.lineWidth = 1.9;
    ctx.beginPath(); ctx.arc(-14, 2, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();

    ctx.restore();
  }
}

// ==================== 8. MAJESTIC TEXTURED SKIN & PYCNOFIBER LAYER (T-REX / LION DNA) ====================

function drawFullSkinLayer(ctx, kin, opts) {
  const {
    pycnofiberAlpha = 1.0, jawOpen = 0.0, blink = 0.0, wink = 0.0,
    eyeWiden = 0.0, eyeLookX = 0.0, bolusProg = 0.0,
    renderPreyInMouth = null, t = 0,
  } = opts;

  // Seamless Fading-Ink Muscular Hindleg (direct T-Rex DNA!)
  const drawSkinHindLeg = (h, isFar) => {
    const colMid = isFar ? "#423E30" : "#5E5845";
    const colSh  = isFar ? "#29261D" : "#3C382B";
    const colHi  = isFar ? "#55503F" : "#7C745B";

    const n1 = segNormal(h.hip.x, h.hip.y, h.knee.x, h.knee.y);
    const n2 = segNormal(h.knee.x, h.knee.y, h.ankle.x, h.ankle.y);
    const nK = blendNormal(n1, n2);

    const pts = [
      { x: h.hip.x + n1.nx * 26, y: h.hip.y + n1.ny * 26 },
      { x: lerp(h.hip.x, h.knee.x, 0.44) + n1.nx * 29, y: lerp(h.hip.y, h.knee.y, 0.44) + n1.ny * 29 },
      { x: h.knee.x + nK.nx * 15, y: h.knee.y + nK.ny * 15 },
      { x: lerp(h.knee.x, h.ankle.x, 0.42) + n2.nx * 11, y: lerp(h.knee.y, h.ankle.y, 0.42) + n2.ny * 11 },
      { x: h.ankle.x + n2.nx * 7.0, y: h.ankle.y + n2.ny * 7.0 },
      { x: h.ankle.x - n2.nx * 7.0, y: h.ankle.y - n2.ny * 7.0 },
      { x: lerp(h.knee.x, h.ankle.x, 0.36) - n2.nx * 17, y: lerp(h.knee.y, h.ankle.y, 0.36) - n2.ny * 17 },
      { x: h.knee.x - nK.nx * 14, y: h.knee.y - nK.ny * 14 },
      { x: lerp(h.hip.x, h.knee.x, 0.48) - n1.nx * 30, y: lerp(h.hip.y, h.knee.y, 0.48) - n1.ny * 30 },
      { x: h.hip.x - n1.nx * 26, y: h.hip.y - n1.ny * 26 },
    ];
    const trace = () => traceSmoothSpline(ctx, pts, true, 0.16);

    ctx.save();
    trace();
    const lg = ctx.createLinearGradient(h.hip.x + n1.nx * 28, h.hip.y, h.hip.x - n1.nx * 28, h.ankle.y);
    lg.addColorStop(0, colHi); lg.addColorStop(0.48, colMid); lg.addColorStop(1, colSh);
    ctx.fillStyle = lg; ctx.fill();

    // Prehistoric thigh mottling & avian ankle scute creases!
    if (!isFar) {
      ctx.save(); trace(); ctx.clip();
      ctx.fillStyle = "rgba(38, 32, 20, 0.24)";
      for (let i = 0; i < 3; i++) {
        const u = 0.22 + i * 0.22;
        ctx.beginPath(); ctx.ellipse(lerp(h.hip.x, h.knee.x, u), lerp(h.hip.y, h.knee.y, u), 8, 19, -0.35, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Fading hip ink outline on near leg (melts organically into torso!)
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    if (isFar) {
      ctx.strokeStyle = SKIN_INK_FAR; ctx.lineWidth = 1.9;
      trace(); ctx.stroke();
    } else {
      const fg = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[1].x, pts[1].y);
      fg.addColorStop(0, "rgba(42,30,21,0)"); fg.addColorStop(0.7, SKIN_INK);
      ctx.strokeStyle = fg; ctx.lineWidth = 2.35;
      traceSmoothSpline(ctx, pts.slice(0, 5), false, 0.17); ctx.stroke();

      const rg = ctx.createLinearGradient(pts[8].x, pts[8].y, pts[9].x, pts[9].y);
      rg.addColorStop(0, SKIN_INK); rg.addColorStop(1, "rgba(42,30,21,0)");
      ctx.strokeStyle = rg;
      traceSmoothSpline(ctx, pts.slice(5), false, 0.17); ctx.stroke();
    }

    drawPterosaurHindFoot(ctx, h.ankle.x, h.ankle.y, h.footY, opts.flightMode || 0, isFar, true, 0);
    ctx.restore();
  };

  // Seamless Fading-Ink Muscular Forelimb + Sleek 4th Wing-Finger Spar
  const drawSkinWingArm = (w, isFar) => {
    const colArm  = isFar ? "#423D30" : "#625A47";
    const colSh   = isFar ? "#2A261D" : "#3E392C";
    const colHi   = isFar ? "#554F40" : "#7F765E";
    const colSpar = isFar ? "#634F3A" : "#967B5A";
    const strokeC = isFar ? SKIN_INK_FAR : SKIN_INK;

    // 1) Sleek Tapered 4th Wing-Finger Spar
    {
      const sPts = [w.knuckle, w.p1, w.p2, w.tip];
      const sRad = [7.4, 5.4, 3.8, 1.6];
      const sNorms = [];
      for (let i = 0; i < sPts.length - 1; i++) sNorms.push(segNormal(sPts[i].x, sPts[i].y, sPts[i + 1].x, sPts[i + 1].y));
      const sjN = [sNorms[0], blendNormal(sNorms[0], sNorms[1]), blendNormal(sNorms[1], sNorms[2]), sNorms[2]];
      const sLoop = [];
      for (let i = 0; i < sPts.length; i++) sLoop.push({ x: sPts[i].x + sjN[i].nx * sRad[i], y: sPts[i].y + sjN[i].ny * sRad[i] });
      for (let i = sPts.length - 1; i >= 0; i--) sLoop.push({ x: sPts[i].x - sjN[i].nx * sRad[i], y: sPts[i].y - sjN[i].ny * sRad[i] });
      ctx.save();
      traceSmoothSpline(ctx, sLoop, true, 0.14);
      ctx.fillStyle = colSpar; ctx.fill();
      ctx.strokeStyle = strokeC; ctx.lineWidth = isFar ? 1.5 : 1.85; ctx.lineJoin = "round"; ctx.stroke();
      ctx.restore();
    }

    // 2) Muscular Forelimb (shoulder -> elbow -> wrist -> knuckle)
    const pts = [w.shoulder, w.elbow, w.wrist, w.knuckle];
    const rF = [24, 17.5, 12.5, 8.2], rB = [25, 18.5, 13.0, 8.2];
    const norms = [];
    for (let i = 0; i < pts.length - 1; i++) norms.push(segNormal(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y));
    const jN = [norms[0], blendNormal(norms[0], norms[1]), blendNormal(norms[1], norms[2]), norms[2]];

    const sideA = [], sideB = [];
    for (let i = 0; i < pts.length; i++) {
      if (i === 1) {
        const mh = { x: lerp(pts[0].x, pts[1].x, 0.45), y: lerp(pts[0].y, pts[1].y, 0.45) };
        sideA.push({ x: mh.x + norms[0].nx * 26, y: mh.y + norms[0].ny * 26 });
        sideB.push({ x: mh.x - norms[0].nx * 25, y: mh.y - norms[0].ny * 25 });
      } else if (i === 2) {
        const mf = { x: lerp(pts[1].x, pts[2].x, 0.38), y: lerp(pts[1].y, pts[2].y, 0.38) };
        sideA.push({ x: mf.x + norms[1].nx * 16.5, y: mf.y + norms[1].ny * 16.5 });
        sideB.push({ x: mf.x - norms[1].nx * 16.5, y: mf.y - norms[1].ny * 16.5 });
      }
      sideA.push({ x: pts[i].x + jN[i].nx * rF[i], y: pts[i].y + jN[i].ny * rF[i] });
      sideB.push({ x: pts[i].x - jN[i].nx * rB[i], y: pts[i].y - jN[i].ny * rB[i] });
    }
    const armLoop = [...sideA, ...sideB.slice().reverse()];
    const trace = () => traceSmoothSpline(ctx, armLoop, true, 0.16);

    ctx.save();
    trace();
    const ag = ctx.createLinearGradient(w.shoulder.x + jN[0].nx * 24, w.shoulder.y, w.wrist.x - jN[2].nx * 18, w.knuckle.y);
    ag.addColorStop(0, colHi); ag.addColorStop(0.46, colArm); ag.addColorStop(1, colSh);
    ctx.fillStyle = ag; ctx.fill();

    ctx.lineJoin = "round"; ctx.lineCap = "round";
    if (isFar) {
      ctx.strokeStyle = SKIN_INK_FAR; ctx.lineWidth = 1.75;
      trace(); ctx.stroke();
    } else {
      const sg = ctx.createLinearGradient(sideA[0].x, sideA[0].y, sideA[2].x, sideA[2].y);
      sg.addColorStop(0, "rgba(42,30,21,0)"); sg.addColorStop(0.7, SKIN_INK);
      ctx.strokeStyle = sg; ctx.lineWidth = 2.2;
      traceSmoothSpline(ctx, sideA, false, 0.17); ctx.stroke();
      ctx.strokeStyle = SKIN_INK;
      traceSmoothSpline(ctx, sideB, false, 0.17); ctx.stroke();
    }

    drawPterosaurWingHand(ctx, w.knuckle.x, w.knuckle.y, opts.wingSpread || 0, w.metaAng, isFar, true);
    ctx.restore();
  };

  drawWingPatagium(ctx, kin, kin.farWing, kin.farHind, true, { membraneAlpha: 1.0, skinMode: true, wingSpread: opts.wingSpread });
  drawSkinWingArm(kin.farWing, true);
  drawSkinHindLeg(kin.farHind, true);
  drawUropatagiumAndTail(ctx, kin, opts, true);

  // ---- UNIFIED SLEEK VOLUMETRIC TORSO + S-CURVED NECK (ZERO CROOKED CHEST POUCH!) ----
  const nxT = -Math.sin(kin.baseTorsoAng), nyT = Math.cos(kin.baseTorsoAng);
  const { dorsal: nDor, ventral: nVen, normals: nNorms, N } = buildNeckCurveStations(kin, bolusProg, 14);

  const bodyNeckPts = [
    { x: kin.hip.x - 18, y: kin.hip.y - 4 },
    { x: kin.hip.x - 4,  y: kin.hip.y - 20 },
    { x: kin.midBack.x - nxT * 24, y: kin.midBack.y - nyT * 24 },
    nDor[0], nDor[3], nDor[6], nDor[9], nDor[12], nDor[14],
    nVen[14], nVen[12], nVen[9], nVen[6], nVen[3], nVen[0],
    // Sleek athletic pectoral curve (follows anatomical keel cleanly — zero protruding belly bump!)
    { x: kin.sternum.x + nxT * 12, y: kin.sternum.y + nyT * 12 },
    { x: lerp(kin.hip.x, kin.sternum.x, 0.45) + nxT * 22, y: lerp(kin.hip.y, kin.sternum.y, 0.45) + nyT * 22 },
    { x: kin.hip.x + 2, y: kin.hip.y + 24 },
  ];
  const traceBodyNeck = () => traceSmoothSpline(ctx, bodyNeckPts, true, 0.18);

  traceBodyNeck();
  const bodyG = ctx.createLinearGradient(kin.hip.x - 16, kin.hip.y - 90, kin.sternum.x + 42, kin.sternum.y + 62);
  bodyG.addColorStop(0.00, "#756D58");
  bodyG.addColorStop(0.45, "#5A5342");
  bodyG.addColorStop(1.00, "#3D382B");
  ctx.fillStyle = bodyG; ctx.fill();

  ctx.save(); traceBodyNeck(); ctx.clip();
  // Warm parchment-cream ventral throat & sleek breast contour
  const bellyPts = [];
  for (let i = N; i >= 0; i -= 2) {
    bellyPts.push({ x: lerp(nDor[i].x, nVen[i].x, 0.54), y: lerp(nDor[i].y, nVen[i].y, 0.54) });
  }
  bellyPts.push(
    { x: kin.sternum.x - 4, y: kin.sternum.y + 2 },
    { x: kin.hip.x + 12, y: kin.hip.y + 12 },
    { x: kin.hip.x + 68, y: kin.hip.y + 92 },
    { x: kin.sternum.x + 96, y: kin.sternum.y + 82 },
    { x: nVen[N].x + nNorms[N].nx * 46, y: nVen[N].y + nNorms[N].ny * 46 },
  );
  traceSmoothSpline(ctx, bellyPts, true, 0.16);
  const belG = ctx.createLinearGradient(kin.hip.x, kin.sternum.y, kin.headBase.x, kin.headBase.y);
  belG.addColorStop(0, "#CEBC96"); belG.addColorStop(0.55, "#E2D5B6"); belG.addColorStop(1, "#EDE3CA");
  ctx.fillStyle = belG; ctx.fill();

  // Rich Prehistoric Dorsal Mottled Banding along Neck & Back (Channel T-Rex/Lion Signature!)
  ctx.fillStyle = "rgba(42, 36, 24, 0.30)";
  for (let i = 1; i < N; i += 2) {
    const px = lerp(nDor[i].x, nVen[i].x, 0.22);
    const py = lerp(nDor[i].y, nVen[i].y, 0.22);
    ctx.beginPath();
    ctx.ellipse(px, py, 12, 6.5, kin.baseNeckAng + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 4; i++) {
    const u = 0.20 + i * 0.20;
    const bx = lerp(kin.hip.x, kin.shoulder.x, u) - nxT * 12;
    const by = lerp(kin.hip.y, kin.shoulder.y, u) - nyT * 12;
    ctx.beginPath();
    ctx.ellipse(bx, by, 18, 9, kin.baseTorsoAng + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sunlit Dorsal Plane Highlight
  ctx.strokeStyle = "rgba(184, 174, 146, 0.55)"; ctx.lineWidth = 7.5; ctx.lineCap = "round";
  traceSmoothSpline(ctx, [
    { x: kin.hip.x - 4, y: kin.hip.y - 16 },
    { x: kin.midBack.x - nxT * 20, y: kin.midBack.y - nyT * 20 },
    nDor[3], nDor[7], nDor[11], nDor[13],
  ], false, 0.17);
  ctx.stroke();

  // Subtle Volumetric Pectoral Shading
  const pecG = ctx.createRadialGradient(kin.sternum.x, kin.sternum.y + 8, 6, kin.sternum.x, kin.sternum.y + 8, 64);
  pecG.addColorStop(0, "rgba(38, 28, 18, 0.22)");
  pecG.addColorStop(1, "rgba(38, 28, 18, 0)");
  ctx.fillStyle = pecG;
  ctx.beginPath(); ctx.ellipse(kin.sternum.x, kin.sternum.y + 8, 64, 28, kin.baseTorsoAng, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Silky Anchored Pycnofiber Tufts strictly planted INSIDE dorsal contour (ZERO floating dashes!)
  if (pycnofiberAlpha > 0.02) {
    ctx.save(); ctx.globalAlpha *= pycnofiberAlpha;
    const wind = Math.sin(t * 4.8) * 3.0;
    const drawTuft = (px, py, backAng, inNx, inNy, len, col) => {
      ctx.save(); ctx.translate(px + inNx * 4.5, py + inNy * 4.5); ctx.rotate(backAng);
      ctx.fillStyle = col; ctx.strokeStyle = "rgba(42, 30, 21, 0.45)"; ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(0, -1.5);
      ctx.quadraticCurveTo(len * 0.46, -5.0 + wind * 0.35, len, -2.5 + wind * 0.6);
      ctx.quadraticCurveTo(len * 0.42, 4.0 + wind * 0.25, 0, 5.0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    };
    for (let i = 1; i < N; i++) {
      const p = nDor[i];
      const tg = evalCubicTangent(kin.neckP0, kin.neckP1, kin.neckP2, kin.neckP3, i / N);
      const backAng = Math.atan2(-tg.y, -tg.x) + 0.24;
      drawTuft(p.x, p.y, backAng, nNorms[i].nx, nNorms[i].ny, 14 + (i % 3) * 3.5, i % 2 ? "#464034" : "#625947");
    }
    ctx.restore();
  }

  traceBodyNeck(); ctx.strokeStyle = SKIN_INK; ctx.lineWidth = 2.25; ctx.lineJoin = "round"; ctx.stroke();

  // Near Hindleg & Near Wing drawn BEFORE Head so Face/Eye/Beak are ALWAYS 100% Unobstructed!
  drawSkinHindLeg(kin.nearHind, false);
  drawWingPatagium(ctx, kin, kin.nearWing, kin.nearHind, false, { membraneAlpha: 1.0, skinMode: true, wingSpread: opts.wingSpread });
  drawSkinWingArm(kin.nearWing, false);

  // ---- MAJESTIC CRESTED HEAD & 2.5m SPEAR BEAK ----
  ctx.save();
  ctx.translate(kin.headBase.x, kin.headBase.y);
  ctx.rotate(kin.headAng);

  const traceHead = () => {
    ctx.beginPath();
    ctx.moveTo(-28, -12);
    ctx.bezierCurveTo(-18, -46, 18, -56, 62, -50);
    ctx.bezierCurveTo(92, -46, 102, -26, 118, -20);
    ctx.quadraticCurveTo(188, -10, 250, -2);
    ctx.quadraticCurveTo(242, 6, 226, 6);
    ctx.lineTo(20, 9);
    ctx.quadraticCurveTo(-16, 15, -28, -12);
    ctx.closePath();
  };
  traceHead(); ctx.fillStyle = "#5A5342"; ctx.fill();

  ctx.save(); traceHead(); ctx.clip();
  // Rich Crimson-Terracotta Arched Crest with Subtle Keratin Striations!
  const crestG = ctx.createLinearGradient(0, -58, 52, -16);
  crestG.addColorStop(0, "#C94A2E"); crestG.addColorStop(0.58, "#943422"); crestG.addColorStop(1, "rgba(90, 83, 66, 0)");
  ctx.fillStyle = crestG; ctx.fillRect(-28, -66, 152, 52);

  ctx.strokeStyle = "rgba(255, 206, 142, 0.28)"; ctx.lineWidth = 1.6;
  for (let r = 0; r < 4; r++) {
    ctx.beginPath();
    ctx.moveTo(4 + r * 18, -46 + r * 2);
    ctx.quadraticCurveTo(18 + r * 18, -32, 26 + r * 18, -20);
    ctx.stroke();
  }

  // Sculpted Ochre-to-Slate Spear Beak
  const beakG = ctx.createLinearGradient(58, 0, 250, 0);
  beakG.addColorStop(0, "rgba(218, 188, 128, 0)"); beakG.addColorStop(0.18, "#DFC186");
  beakG.addColorStop(0.74, "#C29C5E"); beakG.addColorStop(1, "#3E362B");
  ctx.fillStyle = beakG; ctx.fillRect(52, -32, 208, 48);

  // Cream cheek & chin transition
  ctx.fillStyle = "#E2D5B6";
  ctx.beginPath(); ctx.ellipse(-4, 12, 34, 14, 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  ctx.strokeStyle = SKIN_INK; ctx.lineWidth = 2.3; ctx.lineCap = "round"; ctx.lineJoin = "round";
  traceHead(); ctx.stroke();

  // Slit nostril
  ctx.fillStyle = "#2E2218";
  ctx.beginPath(); ctx.ellipse(98, -11, 10.5, 3.0, 0.08, 0, Math.PI * 2); ctx.fill();

  drawQuetzalEye(ctx, 16, -16, { blink, wink, eyeWiden, eyeLookX });

  if (typeof renderPreyInMouth === "function") {
    ctx.save();
    ctx.beginPath(); ctx.rect(-18, -140, 340, 320); ctx.clip();
    renderPreyInMouth(ctx);
    ctx.restore();
  }

  if (jawOpen > 0.15) {
    ctx.fillStyle = "#A46958";
    ctx.beginPath();
    ctx.moveTo(4, 8);
    ctx.quadraticCurveTo(28, 14 + jawOpen * 26, 62, 9 + jawOpen * 22);
    ctx.lineTo(18, 9); ctx.closePath(); ctx.fill();
  }
  ctx.save();
  ctx.translate(18, 9); ctx.rotate(jawOpen * 0.42);
  ctx.fillStyle = "#D1AE72"; ctx.strokeStyle = SKIN_INK; ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-20, -4); ctx.quadraticCurveTo(106, -4, 228, -2); ctx.quadraticCurveTo(224, 6, 214, 6);
  ctx.quadraticCurveTo(85, 16, -16, 13);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();

  ctx.restore();
}

// ==================== PUBLIC EXPORTS ====================

export function getQuetzalPoints(opts) {
  const kin = computeQuetzalKinematics(opts);
  const footContacts = [
    { x: kin.toWorld(kin.farHind.ankle).x,  radius: 38, lifted: kin.farHind.lifted },
    { x: kin.toWorld(kin.nearHind.ankle).x, radius: 42, lifted: kin.nearHind.lifted },
    { x: kin.toWorld(kin.farWing.knuckle).x,  radius: 36, lifted: kin.farWing.lifted },
    { x: kin.toWorld(kin.nearWing.knuckle).x, radius: 40, lifted: kin.nearWing.lifted },
  ];
  return {
    hip: kin.toWorld(kin.hip),
    shoulder: kin.toWorld(kin.shoulder),
    sternum: kin.toWorld(kin.sternum),
    wingBone: kin.toWorld({
      x: lerp(kin.nearWing.wrist.x, kin.nearWing.knuckle.x, 0.5),
      y: lerp(kin.nearWing.wrist.y, kin.nearWing.knuckle.y, 0.5),
    }),
    wingFinger: kin.toWorld(kin.nearWing.p1),
    wingTip: kin.toWorld(kin.nearWing.tip),
    dirtSlap: kin.nearWing.dirtSlap,
    neckMid: kin.toWorld(kin.neckMid),
    head: kin.toWorld(kin.headBase),
    beakTip: kin.toWorld(kin.beakTip),
    jawClamp: kin.toWorld(kin.jawClampLocal),
    gullet: kin.toWorld(kin.gulletLocal),
    tailBase: kin.toWorld({ x: kin.hip.x - 30, y: kin.hip.y + 12 }),
    footContacts,
  };
}

export function drawQuetzal(ctx, opts = {}) {
  const kin = computeQuetzalKinematics(opts);
  const { skinProgress = 0.0, bankAngle = 0.0, t = 0 } = opts;

  ctx.save();
  ctx.translate(kin.rootWorldX, kin.rootWorldY);
  if (Math.abs(bankAngle) > 0.001) ctx.rotate(bankAngle);
  ctx.scale(kin.scale * kin.facing, kin.scale);

  drawComplementaryWipeReveal(
    ctx,
    skinProgress,
    380,
    -420,
    -740,
    360,
    t,
    () => drawSkeletonAndMusclesLayer(ctx, kin, opts),
    () => drawFullSkinLayer(ctx, kin, opts),
    { spanPad: 1700, glowAlpha: 0.85 }
  );

  ctx.restore();
}
