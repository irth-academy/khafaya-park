// trex_rig.js — Master Procedural 2.5D Cel-Shaded Tyrannosaurus rex Rig (Hybrid 2+3 Matte Anatomy)
// Engineered for paleontological accuracy (horizontal balanced spine, deep fenestrated skull,
// gastralia belly ribs, massive 3-segment digitigrade hindlegs locked to world ground with 0.00 px slip,
// tiny 2-fingered forelimbs, and Hybrid 2+3 matte crimson fascicle musculature with ZERO varnish!).

import { springOvershoot, drawOrganicSweepGlow } from "./motion_fx.js";
import { GROUND_LOCAL_Y } from "./biped_foot_lock_solver.js";

const INK = "#24120B";
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// 2-Bone IK helper (bendSign: +1 or -1)
function solve2BoneIK(topX, topY, targetX, targetY, L1, L2, bendSign) {
  const dx = targetX - topX, dy = targetY - topY;
  const distRaw = Math.hypot(dx, dy) || 1;
  const d = Math.max(Math.abs(L1 - L2) + 2, Math.min(L1 + L2 - 2, distRaw));
  const baseAng = Math.atan2(dy, dx);
  const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const jAng = baseAng + bendSign * Math.acos(cosA);
  const scaleD = d / distRaw;
  return {
    topX, topY,
    midX: topX + Math.cos(jAng) * L1,
    midY: topY + Math.sin(jAng) * L1,
    endX: topX + dx * scaleD,
    endY: topY + dy * scaleD,
  };
}

// 3-Segment Digitigrade Theropod Leg Solver:
//   Hip -> Knee (forward) -> Ankle (backward) -> Metatarsus -> 3-toed Clawed Foot locked to footWorldX/Y!
function solveBipedLeg(isFar, hipLocalX, hipLocalY, legState, opts) {
  const { x = 520, y = 930, scale = 1.18, facing = 1, orbitYaw = 0, hipBobY = 0 } = opts;
  const fx = 1 - Math.abs(orbitYaw) * 0.06;

  const fwX = legState.x ?? legState.footWorldX;
  const fwY = legState.y ?? legState.footWorldY;
  const isStance = legState.stance !== undefined ? legState.stance : true;
  const lifted = legState.lifted || 0;

  // Convert locked world foot coordinate into local rig space
  const footLocalX = (fwX - x) / (scale * facing * fx);
  const footLocalY = (fwY - (y + hipBobY * scale)) / scale;

  // Foot pad thickness (sole sits cleanly on GROUND_LOCAL_Y)
  const SOLE_H = 16;
  const toeJointX = footLocalX;
  const toeJointY = footLocalY - SOLE_H;

  // Metatarsus rises backward-upward from the toe joint to the mesotarsal ankle
  const META_LEN = 86;
  const metaLean = lerp(-0.42, -0.68, lifted); // crisp digitigrade theropod Z-stance!
  const ankleX = toeJointX + Math.sin(metaLean) * META_LEN;
  const ankleY = toeJointY - Math.cos(metaLean) * META_LEN;

  // Solve Femur (L1 = 128) + Tibia (L2 = 138) with bold forward-bending knee (bendSign = -1 in Y-down)
  const ik = solve2BoneIK(hipLocalX, hipLocalY, ankleX, ankleY, 128, 138, -1);

  return {
    hipX: ik.topX, hipY: ik.topY,
    kneeX: ik.midX, kneeY: ik.midY,
    ankleX: ik.endX, ankleY: ik.endY,
    toeX: toeJointX, toeY: toeJointY,
    soleY: footLocalY,
    lifted,
    isStance,
    footWorldX: fwX,
    footWorldY: fwY,
  };
}

// ==================== 1. HYBRID 2+3 MATTE ANATOMICAL MUSCLE PRIMITIVE ====================
// Exact palette & fascicle density from STYLE_GUIDE.md & lion_rig_full.js — ZERO white plastic varnish!
function drawSculptedMuscle(ctx, x1, y1, x2, y2, opts = {}) {
  const {
    wTop = 30, wBot = 26, peakT = 0.42, curve = 0,
    t1 = 0.14, t2 = 0.14, castShadow = false, alpha = 1.0, isFar = false,
  } = opts;
  if (alpha <= 0.02) return;

  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  const p1 = clamp(peakT * 0.70, 0.14, 0.46);
  const p2 = clamp(peakT + (1 - peakT) * 0.46, 0.52, 0.86);

  const isPopping = alpha > 0.02 && alpha < 0.99;
  const visA = isPopping ? clamp(alpha / 0.30) : alpha;
  const popSc = isPopping ? lerp(0.56, 1.0, springOvershoot(alpha, 15.5, 5.8)) : 1.0;
  const lockFlash = (isPopping && alpha > 0.20 && alpha < 0.86)
    ? Math.sin(((alpha - 0.20) / 0.66) * Math.PI) : 0;

  ctx.save();
  ctx.globalAlpha *= visA;
  ctx.translate(x1, y1);
  ctx.rotate(ang);
  if (isPopping) {
    ctx.translate(len * 0.5, 0);
    ctx.scale(lerp(0.86, 1.0, clamp(popSc, 0, 1.08)), popSc);
    ctx.translate(-len * 0.5, 0);
  }

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(0, -wTop * 0.13);
    ctx.bezierCurveTo(len * p1, -wTop * 1.06 + curve, len * p2, -wTop * 0.84 + curve, len, -wTop * 0.12);
    ctx.lineTo(len, wBot * 0.12);
    ctx.bezierCurveTo(len * p2, wBot * 0.84 + curve, len * p1, wBot * 1.06 + curve, 0, wBot * 0.13);
    ctx.closePath();
  };

  if (castShadow && !isFar) {
    ctx.save();
    ctx.shadowColor = "rgba(28, 6, 4, 0.36)";
    ctx.shadowBlur = 9; ctx.shadowOffsetX = 3; ctx.shadowOffsetY = 6;
    trace();
    ctx.fillStyle = "rgba(38, 10, 8, 0.34)";
    ctx.fill();
    ctx.restore();
  }

  // HYBRID 2+3 MATTE ANATOMICAL CRIMSON
  const colMid = isFar ? "#7E1318" : "#C81D25";
  const colDark = isFar ? "#42060A" : "#620A10";
  const colHi = isFar ? "#9E2224" : "#E13C38";
  const colTendon = isFar ? "#AE9E84" : "#F3EAD6";
  const colTendonSh = isFar ? "#82725A" : "#BEA984";

  trace();
  ctx.fillStyle = colMid;
  ctx.fill();

  ctx.save();
  trace();
  ctx.clip();

  // Cel Band 1: Deep lower underside shadow
  ctx.fillStyle = colDark;
  ctx.beginPath();
  ctx.moveTo(-6, wBot * 0.12 + curve * 0.4);
  ctx.bezierCurveTo(len * p1, wBot * 0.28 + curve, len * p2, wBot * 0.20 + curve, len + 6, wBot * 0.06 + curve * 0.4);
  ctx.lineTo(len + 6, wBot + Math.abs(curve) + 28);
  ctx.lineTo(-6, wBot + Math.abs(curve) + 28);
  ctx.closePath();
  ctx.fill();

  // Cel Band 2: Matte sunlit upper plane (ZERO white varnish!)
  ctx.fillStyle = colHi;
  ctx.beginPath();
  ctx.moveTo(-6, -wTop - Math.abs(curve) - 22);
  ctx.lineTo(len + 6, -wTop - Math.abs(curve) - 22);
  ctx.lineTo(len + 6, -wTop * 0.24 + curve * 0.4);
  ctx.bezierCurveTo(len * p2, -wTop * 0.42 + curve, len * p1, -wTop * 0.46 + curve, -6, -wTop * 0.24 + curve * 0.4);
  ctx.closePath();
  ctx.fill();

  // Model 3 Layered Fascicle Sub-Bundles (3 broad sculpted muscle fiber divisions)
  if (!isFar && (wTop + wBot) > 24) {
    for (let b = 0; b < 3; b++) {
      const f0 = 0.20 + b * 0.26;
      const yMid = lerp(-wTop * 0.65, wBot * 0.65, f0) + curve;
      ctx.strokeStyle = "rgba(42, 4, 8, 0.30)";
      ctx.lineWidth = Math.max(4.0, (wTop + wBot) * 0.08);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(len * (t1 * 0.7), lerp(-wTop * 0.12, wBot * 0.12, f0));
      ctx.bezierCurveTo(len * p1, yMid, len * p2, yMid * 0.88, len * (1 - t2 * 0.7), lerp(-wTop * 0.12, wBot * 0.12, f0));
      ctx.stroke();
    }
  }

  // Dense curved anatomical striations (7-16 grooves)
  const nFib = Math.max(7, Math.min(16, Math.round(((wTop + wBot) / 7.5) * 1.55)));
  ctx.lineCap = "round";
  for (let i = 1; i < nFib; i++) {
    const f = i / nFib;
    const yPeak = lerp(-wTop * 0.86, wBot * 0.86, f) + curve;
    const yEnd = lerp(-wTop * 0.14, wBot * 0.14, f);
    ctx.strokeStyle = isFar ? "rgba(38, 4, 8, 0.50)" : "rgba(52, 4, 8, 0.70)";
    ctx.lineWidth = isFar ? 1.5 : 1.95;
    ctx.beginPath();
    ctx.moveTo(len * (t1 * 0.48), yEnd);
    ctx.bezierCurveTo(len * p1, yPeak, len * p2, yPeak * 0.86, len * (1 - t2 * 0.48), yEnd);
    ctx.stroke();

    if (!isFar && i % 2 === 1) {
      ctx.strokeStyle = "rgba(242, 104, 92, 0.36)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(len * (t1 * 0.56), yEnd - 1.3);
      ctx.bezierCurveTo(len * p1, yPeak - 1.9, len * p2, yPeak * 0.86 - 1.7, len * (1 - t2 * 0.56), yEnd - 1.3);
      ctx.stroke();
    }
  }

  // Feathered curved aponeurosis tendons
  const drawTendonCap = (atEnd) => {
    const tf = atEnd ? t2 : t1;
    if (tf <= 0.02) return;
    const xTip = atEnd ? len + 4 : -4;
    const xIn = atEnd ? len * (1 - tf) : len * tf;
    const xFeath = atEnd ? len * (1 - tf * 1.55) : len * (tf * 1.55);
    ctx.fillStyle = colTendon;
    ctx.beginPath();
    ctx.moveTo(xTip, -wTop - 20);
    ctx.lineTo(xIn, -wTop - 20);
    ctx.quadraticCurveTo(xFeath, -wTop * 0.34 + curve * 0.25, xIn * 0.90 + xTip * 0.10, curve * 0.12);
    ctx.quadraticCurveTo(xFeath, wBot * 0.34 + curve * 0.25, xIn, wBot + 20);
    ctx.lineTo(xTip, wBot + 20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = colTendonSh;
    ctx.beginPath();
    ctx.moveTo(xTip, wBot * 0.08);
    ctx.lineTo(xIn, wBot * 0.12);
    ctx.lineTo(xIn, wBot + 20);
    ctx.lineTo(xTip, wBot + 20);
    ctx.closePath();
    ctx.fill();
  };
  drawTendonCap(false);
  drawTendonCap(true);
  ctx.restore();

  trace();
  if (lockFlash > 0.04 && !isFar) {
    ctx.strokeStyle = `rgba(255, 236, 138, ${(lockFlash * 0.85).toFixed(3)})`;
    ctx.lineWidth = 4.6; ctx.lineJoin = "round"; ctx.stroke();
  }
  ctx.strokeStyle = isFar ? "#30100C" : INK;
  ctx.lineWidth = isFar ? 2.1 : 2.65;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();
}

// ==================== 1B. SPINE-CURVE-BOUND HYBRID 2+3 MUSCLE RIBBON ====================
// Hugs curved tail vertebrae point-by-point (ZERO gaps!) and sweeps M. caudofemoralis directly onto the femur!
function drawSpineBoundMuscle(ctx, upperPts, lowerPts, opts = {}) {
  const { alpha = 1.0, isFar = false, nFib = 9 } = opts;
  if (alpha <= 0.02 || upperPts.length < 2 || lowerPts.length < 2) return;

  const isPopping = alpha > 0.02 && alpha < 0.99;
  const visA = isPopping ? clamp(alpha / 0.30) : alpha;

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(upperPts[0].x, upperPts[0].y);
    for (let i = 1; i < upperPts.length; i++) ctx.lineTo(upperPts[i].x, upperPts[i].y);
    for (let i = lowerPts.length - 1; i >= 0; i--) ctx.lineTo(lowerPts[i].x, lowerPts[i].y);
    ctx.closePath();
  };

  ctx.save();
  ctx.globalAlpha *= visA;

  const colMid = isFar ? "#7E1318" : "#C81D25";
  const colDark = isFar ? "#42060A" : "#620A10";
  const colHi = isFar ? "#9E2224" : "#E13C38";

  trace();
  ctx.fillStyle = colMid;
  ctx.fill();

  ctx.save();
  trace();
  ctx.clip();

  // Lower dark underside band following the exact curve
  ctx.beginPath();
  for (let i = 0; i < upperPts.length; i++) {
    const mx = lerp(upperPts[i].x, lowerPts[i].x, 0.56);
    const my = lerp(upperPts[i].y, lowerPts[i].y, 0.56);
    if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
  }
  for (let i = lowerPts.length - 1; i >= 0; i--) ctx.lineTo(lowerPts[i].x, lowerPts[i].y + 12);
  ctx.closePath();
  ctx.fillStyle = colDark;
  ctx.fill();

  // Upper matte sunlit plane following the exact curve (ZERO white varnish!)
  ctx.beginPath();
  for (let i = 0; i < upperPts.length; i++) {
    if (i === 0) ctx.moveTo(upperPts[i].x, upperPts[i].y - 10);
    else ctx.lineTo(upperPts[i].x, upperPts[i].y - 10);
  }
  for (let i = upperPts.length - 1; i >= 0; i--) {
    ctx.lineTo(lerp(upperPts[i].x, lowerPts[i].x, 0.30), lerp(upperPts[i].y, lowerPts[i].y, 0.30));
  }
  ctx.closePath();
  ctx.fillStyle = colHi;
  ctx.fill();

  // Curved Hybrid 2+3 fascicle sub-bundles & dark striation grooves following every point!
  ctx.lineCap = "round";
  for (let b = 0; b < 3; b++) {
    const f = 0.22 + b * 0.26;
    ctx.strokeStyle = "rgba(42, 4, 8, 0.30)";
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    for (let i = 0; i < upperPts.length; i++) {
      const px = lerp(upperPts[i].x, lowerPts[i].x, f);
      const py = lerp(upperPts[i].y, lowerPts[i].y, f);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  for (let k = 1; k < nFib; k++) {
    const f = k / nFib;
    ctx.strokeStyle = isFar ? "rgba(38, 4, 8, 0.50)" : "rgba(52, 4, 8, 0.70)";
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    for (let i = 0; i < upperPts.length; i++) {
      const px = lerp(upperPts[i].x, lowerPts[i].x, f);
      const py = lerp(upperPts[i].y, lowerPts[i].y, f);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Feathered ivory tendon attachment at femur insertion (front end)
  ctx.fillStyle = "#F3EAD6";
  ctx.beginPath();
  ctx.arc(lerp(upperPts[0].x, lowerPts[0].x, 0.5), lerp(upperPts[0].y, lowerPts[0].y, 0.5), 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  trace();
  ctx.strokeStyle = isFar ? "#30100C" : INK;
  ctx.lineWidth = isFar ? 2.1 : 2.65;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();
}

// ==================== 2. CRISP IVORY BONE PRIMITIVE ====================
function drawBone(ctx, x1, y1, x2, y2, th, jr = null, isFar = false) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  const r = jr || th * 0.78;
  const ht = th * 0.5;
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(ang);

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(len * 0.16, -ht * 0.82, len * 0.5, -ht * 0.76);
    ctx.quadraticCurveTo(len * 0.84, -ht * 0.82, len, -r);
    ctx.arc(len, 0, r, -Math.PI / 2, Math.PI / 2);
    ctx.quadraticCurveTo(len * 0.84, ht * 0.82, len * 0.5, ht * 0.76);
    ctx.quadraticCurveTo(len * 0.16, ht * 0.82, 0, r);
    ctx.arc(0, 0, r, Math.PI / 2, -Math.PI / 2);
    ctx.closePath();
  };

  trace();
  ctx.fillStyle = isFar ? "#B4A288" : "#F6EFE0";
  ctx.fill();

  ctx.save();
  trace();
  ctx.clip();
  ctx.fillStyle = isFar ? "#807058" : "#BEA986";
  ctx.fillRect(-r - 4, ht * 0.12, len + r * 2 + 8, r + 14);
  if (!isFar) {
    ctx.fillStyle = "#FFFDF7";
    ctx.fillRect(-r - 4, -r - 4, len + r * 2 + 8, r * 0.45);
    // Subtle joint ambient occlusion
    ctx.fillStyle = "rgba(120, 98, 70, 0.24)";
    ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(len, 0, r * 0.72, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  trace();
  ctx.strokeStyle = isFar ? "#3A261A" : INK;
  ctx.lineWidth = isFar ? 2.1 : 2.65;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();
}

// ==================== 3. 3-TOED DIGITIGRADE THEROPOD FOOT + CLAWS ====================
function drawTheropodFoot(ctx, toeX, toeY, soleY, isFar, mAlpha) {
  ctx.save();
  ctx.translate(toeX, soleY);

  // Back small hallux (dewclaw)
  drawBone(ctx, -10, -24, -30, -14, 6, 4.5, isFar);

  // Three spreading clawed toes resting flat on soleY (0 = ground plane!)
  const toes = [
    { dx: 48, dy: -3, thick: 11, claw: 18 },
    { dx: 64, dy: 0,  thick: 13, claw: 22 },
    { dx: 34, dy: -2, thick: 9.5, claw: 15 },
  ];

  // Toe muscles / tendons if muscle layer visible
  if (mAlpha > 0.05) {
    drawSculptedMuscle(ctx, -4, -18, 42, -5, { wTop: 9, wBot: 7, alpha: mAlpha, isFar, t1: 0.2, t2: 0.25 });
  }

  for (const t of toes) {
    drawBone(ctx, -4, -14, t.dx * 0.62, t.dy - 7, t.thick, t.thick * 0.62, isFar);
    drawBone(ctx, t.dx * 0.62, t.dy - 7, t.dx, t.dy - 5, t.thick * 0.82, t.thick * 0.55, isFar);
    // Curved keratin claw tip touching ground cleanly
    ctx.beginPath();
    ctx.moveTo(t.dx - 2, t.dy - 10);
    ctx.quadraticCurveTo(t.dx + t.claw * 0.85, t.dy - 8, t.dx + t.claw, t.dy + 1);
    ctx.quadraticCurveTo(t.dx + t.claw * 0.4, t.dy - 1, t.dx - 2, t.dy - 1);
    ctx.closePath();
    ctx.fillStyle = isFar ? "#6E6150" : "#EAE0CA";
    ctx.fill();
    ctx.strokeStyle = isFar ? "#3A261A" : INK;
    ctx.lineWidth = isFar ? 1.8 : 2.3;
    ctx.stroke();
  }
  ctx.restore();
}

// ==================== 3B. SEAMLESS ORGANIC MATTE SKIN HINDLIMB (ZERO PUPPET SEAMS!) ====================
// Draws the entire thigh -> knee -> calf -> ankle -> metatarsus as ONE continuous sculpted contour!
// For the near leg, the upper hip outline stays OPEN so it merges organically into the torso & tail base!
function drawSkinHindLeg(ctx, leg, isFar) {
  const colMid = isFar ? "#4B4830" : "#676340";
  const colDark = isFar ? "#2E2C1B" : "#434127";
  const colHi = isFar ? "#5E5B3E" : "#848054";
  const colRim = isFar ? "#6C6848" : "#A69E6C";
  const colScale = isFar ? "#3E3A26" : "#565136";

  // Helper: outward normal for segment (a -> b)
  const segNorm = (ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay;
    const d = Math.hypot(dx, dy) || 1;
    return { nx: -dy / d, ny: dx / d }; // left-hand normal in Y-down points toward FRONT (+X when going down)
  };

  const hx = leg.hipX - 4, hy = leg.hipY - 8;
  const kx = leg.kneeX,    ky = leg.kneeY;
  const ax = leg.ankleX,   ay = leg.ankleY;
  const tx = leg.toeX,     ty = leg.toeY;

  const nFem = segNorm(hx, hy, kx, ky);
  const nTib = segNorm(kx, ky, ax, ay);
  const nMet = segNorm(ax, ay, tx, ty);

  // Mid-joint blended normals for smooth, pinch-free organic knee & ankle transitions!
  const blendN = (n1, n2) => {
    const x = n1.nx + n2.nx, y = n1.ny + n2.ny;
    const d = Math.hypot(x, y) || 1;
    return { nx: x / d, ny: y / d };
  };
  const nKnee = blendN(nFem, nTib);
  const nAnkle = blendN(nTib, nMet);

  // Heavy muscular apex-predator radii at each anatomical station
  const rHipF = 60, rHipB = 64;   // massive gluteal/caudofemoralis hip swell
  const rMidF = 96, rMidB = 92;   // thick thunder-thigh mid-belly (control-point radius -> ~half on curve)
  const rKneeF = 34, rKneeB = 28; // sculpted muscular knee
  const rCalfF = 44, rCalfB = 60; // heavy gastrocnemius calf belly (control-point radius)
  const rAnkF = 18, rAnkB = 20;   // lean tendon-wrapped ankle
  const rToeF = 16, rToeB = 15;   // avian metatarsus base

  // Front profile points (hip -> mid-thigh -> knee -> mid-calf -> ankle -> toe)
  const fHip  = { x: hx + nFem.nx * rHipF,  y: hy + nFem.ny * rHipF - 10 };
  const fMid  = { x: lerp(hx, kx, 0.48) + nFem.nx * rMidF, y: lerp(hy, ky, 0.48) + nFem.ny * rMidF };
  const fKnee = { x: kx + nKnee.nx * rKneeF + 6, y: ky + nKnee.ny * rKneeF };
  const fCalf = { x: lerp(kx, ax, 0.45) + nTib.nx * rCalfF, y: lerp(ky, ay, 0.45) + nTib.ny * rCalfF };
  const fAnk  = { x: ax + nAnkle.nx * rAnkF, y: ay + nAnkle.ny * rAnkF };
  const fToe  = { x: tx + nMet.nx * rToeF,   y: ty + nMet.ny * rToeF + 4 };

  // Rear profile points (toe -> ankle -> calf belly -> knee back -> hamstring -> rear hip)
  const bToe  = { x: tx - nMet.nx * rToeB,   y: ty - nMet.ny * rToeB + 4 };
  const bAnk  = { x: ax - nAnkle.nx * rAnkB - 5, y: ay - nAnkle.ny * rAnkB };
  const bCalf = { x: lerp(kx, ax, 0.42) - nTib.nx * rCalfB, y: lerp(ky, ay, 0.42) - nTib.ny * rCalfB };
  const bKnee = { x: kx - nKnee.nx * rKneeB, y: ky - nKnee.ny * rKneeB };
  const bMid  = { x: lerp(hx, kx, 0.50) - nFem.nx * rMidB, y: lerp(hy, ky, 0.50) - nFem.ny * rMidB };
  const bHip  = { x: hx - nFem.nx * rHipB - 14, y: hy - nFem.ny * rHipB - 14 };

  const traceFullLeg = () => {
    ctx.beginPath();
    ctx.moveTo(fHip.x, fHip.y);
    ctx.quadraticCurveTo(fMid.x, fMid.y, fKnee.x, fKnee.y);
    ctx.quadraticCurveTo(fCalf.x, fCalf.y, fAnk.x, fAnk.y);
    ctx.lineTo(fToe.x, fToe.y);
    ctx.lineTo(bToe.x, bToe.y);
    ctx.lineTo(bAnk.x, bAnk.y);
    ctx.quadraticCurveTo(bCalf.x, bCalf.y, bKnee.x, bKnee.y);
    ctx.quadraticCurveTo(bMid.x, bMid.y, bHip.x, bHip.y);
    ctx.quadraticCurveTo(hx - 6, hy - 36, fHip.x, fHip.y);
    ctx.closePath();
  };

  // Fill unified organic leg silhouette
  traceFullLeg();
  ctx.fillStyle = colMid;
  ctx.fill();

  ctx.save();
  traceFullLeg();
  ctx.clip();

  // 1) Volumetric matte underside & rear-thigh shadow
  const shGrad = ctx.createLinearGradient(fMid.x, hy, bMid.x - 16, ky + 60);
  shGrad.addColorStop(0, "rgba(42, 38, 22, 0)");
  shGrad.addColorStop(0.55, "rgba(42, 38, 22, 0.24)");
  shGrad.addColorStop(1, isFar ? "rgba(24, 22, 12, 0.65)" : "rgba(38, 35, 20, 0.58)");
  ctx.fillStyle = shGrad;
  ctx.fillRect(hx - 140, hy - 70, 340, 440);

  // 2) Soft blended lower leg scale transition (NO hard horizontal cut across the ankle!)
  const ankGrad = ctx.createLinearGradient(ax, ay - 22, tx, ty + 10);
  ankGrad.addColorStop(0, "rgba(62, 58, 38, 0)");
  ankGrad.addColorStop(0.45, colScale);
  ankGrad.addColorStop(1, colScale);
  ctx.fillStyle = ankGrad;
  ctx.beginPath();
  ctx.moveTo(fAnk.x + 24, fAnk.y - 26);
  ctx.lineTo(bAnk.x - 24, bAnk.y - 26);
  ctx.lineTo(bToe.x - 24, bToe.y + 30);
  ctx.lineTo(fToe.x + 24, fToe.y + 30);
  ctx.closePath();
  ctx.fill();

  // Subtle avian scute scale creases down metatarsus (softened so ankle reads as continuous skin)
  ctx.strokeStyle = isFar ? "rgba(30, 18, 10, 0.16)" : "rgba(30, 18, 10, 0.22)"; ctx.lineWidth = 1.4;
  for (let i = 2; i <= 6; i++) {
    const u = i / 7;
    ctx.beginPath();
    ctx.moveTo(lerp(fAnk.x, fToe.x, u), lerp(fAnk.y, fToe.y, u));
    ctx.lineTo(lerp(bAnk.x, bToe.x, u), lerp(bAnk.y, bToe.y, u));
    ctx.stroke();
  }

  // 3) Subtle warm matte upper thigh sunlit plane + soft rim light (ZERO glossy varnish!)
  if (!isFar) {
    ctx.fillStyle = colHi;
    ctx.beginPath();
    ctx.moveTo(fHip.x + 12, fHip.y - 16);
    ctx.quadraticCurveTo(fMid.x + 6, fMid.y, fKnee.x + 8, fKnee.y);
    ctx.lineTo(fKnee.x - 16, fKnee.y + 6);
    ctx.quadraticCurveTo(fMid.x - 22, fMid.y, fHip.x - 16, fHip.y);
    ctx.closePath();
    ctx.fill();

    // Subtle dark prehistoric thigh mottling stripes
    ctx.fillStyle = "rgba(38, 36, 20, 0.26)";
    for (let i = 0; i < 4; i++) {
      const u = 0.22 + i * 0.19;
      ctx.beginPath();
      ctx.ellipse(lerp(hx, kx, u) + 6, lerp(hy, ky, u), 12, 26, -0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle pebbled micro-scale stipple hints on muscular thigh flank
    ctx.fillStyle = "rgba(32, 26, 16, 0.16)";
    for (let i = 0; i < 14; i++) {
      const sx = lerp(hx - 14, kx + 10, (i * 0.37) % 1.0);
      const sy = lerp(hy + 12, ky - 8, (i * 0.61) % 1.0);
      ctx.beginPath(); ctx.arc(sx, sy, 2.2 + (i % 2) * 0.9, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  // 4) SEAMLESS OUTER INK CONTOUR:
  //    - For FAR leg: full dark contour
  //    - For NEAR leg: OPEN across the top hip so it merges smoothly into the torso & tail base (ZERO puppet oval!)
  ctx.strokeStyle = INK;
  ctx.lineWidth = isFar ? 2.4 : 2.9;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (isFar) {
    // Smooth outer contour only (open at top hip, softened stroke so knee/ankle never cut harshly when lifted!)
    ctx.strokeStyle = "rgba(36, 18, 11, 0.72)";
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(lerp(fHip.x, fMid.x, 0.20), lerp(fHip.y, fMid.y, 0.20));
    ctx.quadraticCurveTo(fMid.x, fMid.y, fKnee.x, fKnee.y);
    ctx.quadraticCurveTo(fCalf.x, fCalf.y, fAnk.x, fAnk.y);
    ctx.lineTo(fToe.x, fToe.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bToe.x, bToe.y);
    ctx.lineTo(bAnk.x, bAnk.y);
    ctx.quadraticCurveTo(bCalf.x, bCalf.y, bKnee.x, bKnee.y);
    ctx.quadraticCurveTo(bMid.x, bMid.y, lerp(bMid.x, bHip.x, 0.65), lerp(bMid.y, bHip.y, 0.65));
    ctx.stroke();
  } else {
    // Front edge (starting naturally below hip fold down to foot)
    const fg = ctx.createLinearGradient(fHip.x, fHip.y, fMid.x, fMid.y);
    fg.addColorStop(0, "rgba(36,18,11,0)"); fg.addColorStop(0.75, "rgba(36,18,11,0.8)"); fg.addColorStop(1, "#24120B");
    ctx.strokeStyle = fg;
    ctx.beginPath();
    ctx.moveTo(lerp(fHip.x, fMid.x, 0.04), lerp(fHip.y, fMid.y, 0.04));
    ctx.quadraticCurveTo(fMid.x, fMid.y, fKnee.x, fKnee.y);
    ctx.quadraticCurveTo(fCalf.x, fCalf.y, fAnk.x, fAnk.y);
    ctx.lineTo(fToe.x, fToe.y);
    ctx.stroke();

    // Rear edge (starting smoothly from rear caudofemoralis/hip curve down to foot)
    const rg = ctx.createLinearGradient(bMid.x, bMid.y, bHip.x, bHip.y);
    rg.addColorStop(0, "#24120B"); rg.addColorStop(0.6, "rgba(36,18,11,0.35)"); rg.addColorStop(1, "rgba(36,18,11,0)");
    ctx.strokeStyle = rg;
    ctx.beginPath();
    ctx.moveTo(bToe.x, bToe.y);
    ctx.lineTo(bAnk.x, bAnk.y);
    ctx.quadraticCurveTo(bCalf.x, bCalf.y, bKnee.x, bKnee.y);
    ctx.quadraticCurveTo(bMid.x, bMid.y, lerp(bMid.x, bHip.x, 0.9), lerp(bMid.y, bHip.y, 0.9));
    ctx.stroke();

    // Very soft upper thigh fold hint ONLY (removed dark cutting line across the knee!)
    ctx.strokeStyle = "rgba(36, 18, 11, 0.24)"; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(fMid.x - 10, fMid.y - 26);
    ctx.quadraticCurveTo(hx + 16, hy + 18, hx + 4, hy + 42);
    ctx.stroke();
  }

  // 5) SCULPTED 3-TOED SCALY FOOT + ARCHED TOE PADS + CURVED DARK KERATIN CLAWS
  ctx.save();
  ctx.translate(leg.toeX, leg.soleY);
  // Rear dewclaw (hallux)
  ctx.fillStyle = colScale; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-8, -26); ctx.quadraticCurveTo(-22, -20, -30, -13); ctx.lineTo(-15, -7); ctx.closePath(); ctx.fill(); ctx.stroke();

  const toes = [
    { dx: 52, dy: -3, h: 17, claw: 28 },
    { dx: 70, dy: 0,  h: 20, claw: 33 },
    { dx: 38, dy: -2, h: 15, claw: 23 },
  ];
  for (const t of toes) {
    // Arched muscular toe with padded sole
    ctx.fillStyle = colScale;
    ctx.beginPath();
    ctx.moveTo(-12, -19);
    ctx.bezierCurveTo(t.dx * 0.25, -t.h - 6, t.dx * 0.68, -t.h - 2, t.dx, t.dy - 9);
    ctx.lineTo(t.dx, t.dy + 1);
    ctx.quadraticCurveTo(t.dx * 0.5, t.dy + 2, -12, 1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.lineJoin = "round"; ctx.stroke();

    // Subtle toe-knuckle scale crease
    ctx.strokeStyle = "rgba(30, 18, 10, 0.42)"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(t.dx * 0.52, -t.h + 2); ctx.lineTo(t.dx * 0.52, t.dy - 1); ctx.stroke();

    // Sharp curved dark keratin talon
    ctx.fillStyle = isFar ? "#261E16" : "#382D20";
    ctx.beginPath();
    ctx.moveTo(t.dx - 5, t.dy - 16);
    ctx.bezierCurveTo(t.dx + t.claw * 0.65, t.dy - 11, t.dx + t.claw * 0.96, t.dy - 5, t.dx + t.claw, t.dy + 2);
    ctx.quadraticCurveTo(t.dx + t.claw * 0.45, t.dy - 2, t.dx - 2, t.dy - 1);
    ctx.closePath();
    ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
  }
  ctx.restore();
}

// ==================== 3C. SEQUENTIAL ELASTIC POP-IN INTERNAL ORGANS (HEART -> LUNGS -> STOMACH) ====================
function drawTrexOrgans(ctx, opts = {}) {
  const { heartP = 1.0, lungP = 1.0, gutP = 1.0, t = 0 } = opts;
  if (heartP <= 0.02 && lungP <= 0.02 && gutP <= 0.02) return;

  const withPopWobble = (p, cx, cy, drawFn) => {
    if (p <= 0.02) return;
    const sc = p < 0.99 ? lerp(0.25, 1.0, springOvershoot(p, 16, 5.2)) : 1.0;
    const wob = p < 0.99 ? Math.sin(p * Math.PI * 5.0) * (1 - p) * 0.14 : 0;
    ctx.save();
    ctx.globalAlpha *= clamp(p / 0.25);
    ctx.translate(cx, cy);
    ctx.rotate(wob);
    ctx.scale(sc, sc);
    ctx.translate(-cx, -cy);
    drawFn();
    ctx.restore();
  };

  // 2) Avian-style Lungs (warm dusty-rose spongy lobes nestled under dorsal spine)
  withPopWobble(lungP, 112, -4, () => {
    const traceLung = () => {
      ctx.beginPath();
      ctx.moveTo(64, -22);
      ctx.bezierCurveTo(104, -36, 152, -32, 162, -10);
      ctx.bezierCurveTo(164, 14, 126, 26, 78, 18);
      ctx.bezierCurveTo(54, 12, 48, -10, 64, -22);
      ctx.closePath();
    };
    traceLung(); ctx.fillStyle = "#E48D88"; ctx.fill();
    ctx.save(); traceLung(); ctx.clip();
    ctx.fillStyle = "#B85D5B"; ctx.fillRect(44, 2, 130, 30);
    ctx.strokeStyle = "rgba(110, 34, 34, 0.38)"; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(76, -8); ctx.quadraticCurveTo(116, -2, 148, -12); ctx.stroke();
    ctx.restore();
    traceLung(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  });

  // 3) Deep Maroon Liver + Warm Digestive Tract (behind heart, above gastralia belly ribs)
  withPopWobble(gutP, 68, 54, () => {
    const traceLiver = () => {
      ctx.beginPath();
      ctx.moveTo(46, 10);
      ctx.bezierCurveTo(86, 4, 114, 22, 106, 56);
      ctx.bezierCurveTo(96, 82, 54, 84, 38, 60);
      ctx.bezierCurveTo(28, 40, 30, 18, 46, 10);
      ctx.closePath();
    };
    traceLiver(); ctx.fillStyle = "#7C2A28"; ctx.fill();
    ctx.save(); traceLiver(); ctx.clip();
    ctx.fillStyle = "#521616"; ctx.fillRect(26, 46, 90, 44);
    ctx.restore();
    traceLiver(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();

    ctx.fillStyle = "#C97D64"; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(54, 68, 32, 18, -0.18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(84, 72, 24, 14, 0.14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });

  // 1) Powerful 4-Chambered Archosaur Heart (pops first with living heartbeat pulse!)
  withPopWobble(heartP, 142, 34, () => {
    const beat = 1.0 + Math.pow(Math.max(0, Math.sin(t * 7.5)), 6) * 0.06;
    ctx.save();
    ctx.translate(142, 34); ctx.scale(beat, beat); ctx.translate(-142, -34);
    const traceHeart = () => {
      ctx.beginPath();
      ctx.moveTo(132, 6);
      ctx.bezierCurveTo(156, -2, 174, 16, 164, 42);
      ctx.bezierCurveTo(154, 62, 128, 66, 118, 48);
      ctx.bezierCurveTo(108, 30, 114, 12, 132, 6);
      ctx.closePath();
    };
    traceHeart(); ctx.fillStyle = "#D62D2A"; ctx.fill();
    ctx.save(); traceHeart(); ctx.clip();
    ctx.fillStyle = "#8C1414"; ctx.fillRect(108, 36, 70, 36);
    ctx.fillStyle = "#F05848"; ctx.fillRect(116, 2, 48, 16);
    ctx.restore();
    traceHeart(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();

    ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(136, 8); ctx.quadraticCurveTo(142, -12, 158, -14); ctx.stroke();
    ctx.strokeStyle = "#D62D2A"; ctx.lineWidth = 4.2; ctx.stroke();
    ctx.restore();
  });
}

// ==================== 3D. FIERCE, HEAVY, BOXY T. REX HEAD & ARTICULATED JAW ====================
function drawTrexSkinHead(ctx, hx, hy, headRot, jawOpen, blink = 0, showFeathers = false, featherSway = 0, featherGrow = 1.0, eyeWiden = 0.0) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(headRot);
  ctx.scale(1.08, 1.14); // broader, deeper, heavier skull & jaw

  const colMid = "#676340";
  const colDark = "#424026";
  const colDeep = "#2E2C19";
  const colHi = "#858154";
  const colRim = "#ABA370";
  const colBelly = "#B4A070";

  // 1) HEAVY DEEP LOWER JAW (MANDIBLE) — seamlessly merged into throat/neck (NO rear vertical cutoff line!)
  ctx.save();
  ctx.translate(4, 34);
  ctx.rotate(jawOpen * 0.48);

  // Dark mouth interior (tapers naturally into fleshy mouth corner)
  ctx.fillStyle = "#4D161A";
  ctx.beginPath();
  ctx.moveTo(14, -8); ctx.quadraticCurveTo(80, -10, 152, -5);
  ctx.lineTo(146, 14); ctx.quadraticCurveTo(70, 14, 10, 8);
  ctx.closePath(); ctx.fill();

  // Lower serrated conical teeth (5 teeth, organically varied lengths — tallest mid-jaw, shorter at ends!)
  const lowTeeth = [
    { x: 46, h: 11, w: 4.0 },
    { x: 70, h: 18, w: 4.8 },
    { x: 96, h: 21, w: 5.2 },
    { x: 120, h: 16, w: 4.6 },
    { x: 140, h: 10, w: 3.8 },
  ];
  for (const t of lowTeeth) {
    ctx.beginPath();
    ctx.moveTo(t.x - t.w, -3);
    ctx.quadraticCurveTo(t.x - 1, -3 - t.h, t.x + 2.0, -3 - t.h * 0.94);
    ctx.quadraticCurveTo(t.x + t.w * 1.1, -3 - t.h * 0.42, t.x + t.w, -3);
    ctx.closePath();
    ctx.fillStyle = "#F8F3E4"; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.9; ctx.stroke();
  }

  const traceLowerSkin = () => {
    ctx.beginPath();
    ctx.moveTo(-48, -24); // extends smoothly back into neck/throat skin!
    ctx.quadraticCurveTo(-8, -14, 24, -6); // organic curved mouth corner (no zipper!)
    ctx.quadraticCurveTo(92, -10, 154, -4);
    ctx.quadraticCurveTo(168, 12, 152, 34); // heavy boxy chin
    ctx.bezierCurveTo(92, 46, 18, 44, -44, 32); // continuous jaw-to-throat underside
    ctx.closePath();
  };
  traceLowerSkin(); ctx.fillStyle = colMid; ctx.fill();
  ctx.save(); traceLowerSkin(); ctx.clip();
  // Unified olive-mid base matching upper skull & neck, shading smoothly only along the lower chin edge
  const lowGrad = ctx.createLinearGradient(0, 6, 0, 46);
  lowGrad.addColorStop(0, "rgba(103, 99, 64, 0)");
  lowGrad.addColorStop(0.55, "rgba(66, 64, 38, 0.45)");
  lowGrad.addColorStop(0.82, colBelly);
  lowGrad.addColorStop(1, colDeep);
  ctx.fillStyle = lowGrad; ctx.fillRect(-56, -24, 230, 78);
  ctx.restore();

  // Stroke ONLY front mouth lip, chin, and underside — leave rear jaw-to-neck junction OPEN!
  ctx.strokeStyle = INK; ctx.lineWidth = 2.9; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(22, -6);
  ctx.quadraticCurveTo(92, -10, 154, -4);
  ctx.quadraticCurveTo(168, 12, 152, 34);
  ctx.bezierCurveTo(92, 46, 22, 44, -26, 36);
  ctx.stroke();
  ctx.restore();

  // 2) UPPER CONICAL SERRATED TEETH (6 teeth, natural uneven apex-predator lengths — tallest in center!)
  const upTeeth = [
    { x: 52,  h: 13, w: 4.5 },
    { x: 76,  h: 24, w: 5.6 },
    { x: 102, h: 32, w: 6.2 },
    { x: 128, h: 27, w: 5.8 },
    { x: 150, h: 19, w: 5.0 },
    { x: 168, h: 12, w: 4.2 },
  ];
  for (const t of upTeeth) {
    ctx.beginPath();
    ctx.moveTo(t.x - t.w, 22);
    ctx.quadraticCurveTo(t.x - 2.2, 22 + t.h, t.x - 4.2, 22 + t.h * 0.96);
    ctx.quadraticCurveTo(t.x + t.w * 1.05, 22 + t.h * 0.52, t.x + t.w, 22);
    ctx.closePath();
    ctx.fillStyle = "#FAF5E6"; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.0; ctx.stroke();
  }

  // 3) MASSIVE BOXY APEX-PREDATOR CRANIUM FLOWING SEAMLESSLY FROM UPPER NECK (ZERO STEP, UNIFIED COLOR!)
  const traceUpperSkin = () => {
    ctx.beginPath();
    ctx.moveTo(-56, -4); // tucks completely inside the broad neck (ZERO exposed corner above neck!)
    ctx.bezierCurveTo(-44, -40, -6, -68, 50, -64); // smooth tangent curve from neck straight into skull crown!
    ctx.bezierCurveTo(96, -58, 146, -48, 178, -28); // deep boxy rugose nasal ridge
    ctx.quadraticCurveTo(196, -12, 186, 20); // blunt heavy square snout tip
    ctx.bezierCurveTo(142, 32, 86, 22, 36, 26); // organic wavy maxillary lip curving up toward mouth corner
    ctx.quadraticCurveTo(12, 32, -8, 42); // muscular pterygoideus cheek blending smoothly into jaw/neck!
    ctx.quadraticCurveTo(-44, 44, -58, 18);
    ctx.closePath();
  };
  traceUpperSkin(); ctx.fillStyle = colMid; ctx.fill();
  ctx.save(); traceUpperSkin(); ctx.clip();

  // UNIFIED matte color & shading matching neck and lower jaw (NO lighter grey-olive block above eye!)
  const headGrad = ctx.createLinearGradient(0, -72, 0, 44);
  headGrad.addColorStop(0, "rgba(30, 28, 14, 0.28)"); // matches dorsalDark on neck/back!
  headGrad.addColorStop(0.30, "rgba(103, 99, 64, 0)");
  headGrad.addColorStop(0.76, "rgba(103, 99, 64, 0)");
  headGrad.addColorStop(1, "rgba(42, 40, 22, 0.42)");
  ctx.fillStyle = headGrad;
  ctx.fillRect(-72, -82, 274, 134);

  // Thin warm sunlit rim light along skull crest matching dorsal rim light
  ctx.strokeStyle = colRim; ctx.lineWidth = 3.8; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-48, -42); ctx.bezierCurveTo(-16, -60, 22, -66, 174, -26);
  ctx.stroke();

  // Subtle dark prehistoric snout stripes & rugose micro-scale texture hints
  ctx.fillStyle = "rgba(38, 36, 20, 0.28)";
  for (const sx of [66, 104, 142]) {
    ctx.beginPath(); ctx.ellipse(sx, -26, 12, 28, 0.26, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "rgba(32, 26, 16, 0.16)";
  for (let i = 0; i < 12; i++) {
    ctx.beginPath(); ctx.arc(62 + i * 10, -4 + (i % 3) * 7, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // OPEN back-of-head contour flowing smoothly from upper neck slope into skull crown -> snout -> lip
  ctx.strokeStyle = INK; ctx.lineWidth = 3.0; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-36, -42);
  ctx.bezierCurveTo(-12, -62, 18, -68, 50, -64);
  ctx.bezierCurveTo(96, -58, 146, -48, 178, -28);
  ctx.quadraticCurveTo(196, -12, 186, 20);
  ctx.bezierCurveTo(142, 32, 86, 22, 36, 26);
  ctx.quadraticCurveTo(22, 28, 12, 33);
  ctx.stroke();

  // Soft cheek-muscle fold hint behind mouth corner (blends head into neck organically)
  ctx.strokeStyle = "rgba(36, 20, 10, 0.34)"; ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-2, 16); ctx.quadraticCurveTo(-16, 28, -26, 40);
  ctx.stroke();

  // 4) FIERCE ENLARGED (+25%) PREDATORY EYE WITH SHARP VERTICAL SLIT & SOFTENED BONY BROW RIDGE!
  // Soft recessed orbital shadow cavity (no harsh helmet slot!)
  ctx.fillStyle = "rgba(38, 34, 18, 0.62)";
  ctx.beginPath();
  ctx.ellipse(26, -22, 17.5, 13.5, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Enlarged (+25%: 10.2 x 9.2) vivid fierce predator eye with sharp vertical slit pupil & comedic widen on brake!
  const eyRx = 10.2 * (1 + eyeWiden * 0.24);
  const eyRy = 9.2 * (1 + eyeWiden * 0.28) * (1 - blink * 0.92);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(27, -22, eyRx, eyRy, 0.08, 0, Math.PI * 2);
  ctx.clip();
  const eg = ctx.createRadialGradient(28, -23, 1.8, 27, -22, 12);
  eg.addColorStop(0, "#F6B846"); eg.addColorStop(0.55, "#CC6A12"); eg.addColorStop(1, "#5C1E06");
  ctx.fillStyle = eg; ctx.fillRect(12, -38, 32, 32);
  ctx.fillStyle = "#120804";
  ctx.beginPath(); ctx.ellipse(28.5, -22, 2.6, 8.4, 0.04, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255, 250, 232, 0.92)";
  ctx.beginPath(); ctx.arc(24.5, -25.5, 2.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#2A180E"; ctx.lineWidth = 1.9;
  ctx.beginPath(); ctx.ellipse(27, -22, eyRx, eyRy, 0.08, 0, Math.PI * 2); ctx.stroke();

  // Sculpted overhanging bony brow ridge — THINNER, SOFTER outline so it never reads like a helmet visor!
  ctx.fillStyle = "#565232"; ctx.strokeStyle = "rgba(42, 34, 20, 0.72)"; ctx.lineWidth = 1.6; ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-4, -41);
  ctx.quadraticCurveTo(20, -61, 59, -34);
  ctx.quadraticCurveTo(54, -27, 41, -28);
  ctx.quadraticCurveTo(22, -37, 2, -29);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Sculpted dark nostril recess + nasal ridge crease
  ctx.fillStyle = "#26160E";
  ctx.beginPath(); ctx.ellipse(160, -14, 10.5, 5.0, -0.24, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.9; ctx.stroke();

  // 5) OPTIONAL COARSE PROTO-FEATHER FILAMENTS ON OCCIPUT (progressive growth from skull -> neck!)
  if (showFeathers && featherGrow > 0.02) drawSweptHeadFeathers(ctx, featherSway, featherGrow);

  ctx.restore();
}

// ==================== 3E. COARSE PROTO-FEATHER FILAMENT CREST (NECK, SHOULDER & UPPER BACK ONLY) ====================
// Deterministic pseudo-random hash (stable across parallel render workers)
const fhash = (i, s) => { const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return v - Math.floor(v); };

// One tapered, swept-back dark filament: thick root -> pointed tip, lying along the skin (NOT standing up!)
function drawFeatherStrand(ctx, bx, by, dx, dy, len, w, color, sway) {
  const nx = dy, ny = -dx; // outward normal
  const tx = bx + dx * len + sway * 5 * (len / 40);
  const ty = by + dy * len + len * 0.10 + sway * 7 * (len / 40);
  const mx = bx + dx * len * 0.52 + nx * len * 0.12;
  const my = by + dy * len * 0.52 + ny * len * 0.12;
  ctx.beginPath();
  ctx.moveTo(bx + nx * w * 0.5, by + ny * w * 0.5);
  ctx.quadraticCurveTo(mx + nx * w * 0.35, my + ny * w * 0.35, tx, ty);
  ctx.quadraticCurveTo(mx - nx * w * 0.35, my - ny * w * 0.35, bx - nx * w * 0.5, by - ny * w * 0.5);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

const FEATHER_COLS = ["#1E1912", "#2A2318", "#352C1C", "#40351F", "#2B2A1B"];

// Coarse hair-like proto-feather crest: grows progressively from skull -> neck -> shoulder!
function drawProtoFeatherCrest(ctx, sway = 0, grow = 1.0) {
  if (grow <= 0.02) return;
  ctx.save();
  const pathPt = (u) => {
    if (u < 0.5) { const k = u / 0.5; return { x: lerp(60, 178, k), y: lerp(-72, -88, k) }; }
    const k = (u - 0.5) / 0.5;
    return { x: lerp(178, 252, k), y: lerp(-88, -144, k) };
  };
  const N = 24;
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1); // u=1 is upper neck behind skull, u=0 is shoulder/upper back
    // Progressive growth wave sweeping backward from neck (u=1) -> shoulder (u=0)!
    const localGrow = clamp((grow - (1 - u) * 0.65) / 0.35);
    if (localGrow <= 0.02) continue;
    const p = pathPt(u);
    const a0 = pathPt(Math.max(0, u - 0.03)), a1 = pathPt(Math.min(1, u + 0.03));
    let tx = a1.x - a0.x, ty = a1.y - a0.y;
    const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    const backX = -tx, backY = -ty;
    const nX = ty, nY = -tx;
    const strands = 3 + (i % 2);
    for (let s = 0; s < strands; s++) {
      const r1 = fhash(i, s + 1), r2 = fhash(i, s + 7), r3 = fhash(i, s + 13);
      const ang = 0.16 + r1 * 0.34;
      let dx = backX * Math.cos(ang) + nX * Math.sin(ang);
      let dy = backY * Math.cos(ang) + nY * Math.sin(ang);
      const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
      const len = lerp(24, 50, u) * (0.7 + r2 * 0.6) * localGrow;
      const w = (3.8 + r3 * 2.6) * Math.min(1, localGrow * 1.4);
      const bx = p.x + tx * (s - 1) * 5 + nX * 4;
      const by = p.y + ty * (s - 1) * 5 + nY * 4 + 3;
      drawFeatherStrand(ctx, bx, by, dx, dy, len, w, FEATHER_COLS[(i + s * 2) % FEATHER_COLS.length], sway * (0.6 + r2 * 0.7));
    }
  }
  ctx.restore();
}

// Swept-back occiput crest (head-local space) — grows first!
function drawSweptHeadFeathers(ctx, sway = 0, grow = 1.0) {
  if (grow <= 0.02) return;
  ctx.save();
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const localGrow = clamp((grow - u * 0.25) / 0.32);
    if (localGrow <= 0.02) continue;
    const bx = lerp(8, -46, u), by = lerp(-64, -40, Math.pow(u, 0.8));
    for (let s = 0; s < 3; s++) {
      const r1 = fhash(i + 40, s + 1), r2 = fhash(i + 40, s + 7);
      const ang = 0.10 + r1 * 0.30;
      const dx = -Math.cos(ang), dy = 0.16 - Math.sin(ang) * 0.55;
      const dl = Math.hypot(dx, dy);
      drawFeatherStrand(ctx, bx + s * 3, by + 3, dx / dl, dy / dl, (26 + r2 * 22) * localGrow, 3.4 + r1 * 2.2, FEATHER_COLS[(i + s) % FEATHER_COLS.length], sway * 0.9);
    }
  }
  ctx.restore();
}

// ==================== 4. COMPLETE DIGITIGRADE HINDLIMB (BONE + HYBRID 2+3 MUSCLES) ====================
function drawHindLeg(ctx, leg, isFar, mThigh, mCalf) {
  // 1) Back-layer bones
  if (mThigh > 0.05) {
    // Deep hamstring / flexor behind femur
    drawSculptedMuscle(ctx, leg.hipX - 18, leg.hipY + 8, leg.kneeX - 14, leg.kneeY + 12, {
      wTop: 28, wBot: 26, peakT: 0.40, curve: 8, alpha: mThigh, isFar, t1: 0.14, t2: 0.18,
    });
  }

  // Femur, Tibia, Metatarsus bones
  drawBone(ctx, leg.hipX, leg.hipY, leg.kneeX, leg.kneeY, 27, 22, isFar);
  drawBone(ctx, leg.kneeX, leg.kneeY, leg.ankleX, leg.ankleY, 21, 16, isFar);
  drawBone(ctx, leg.ankleX, leg.ankleY, leg.toeX, leg.toeY, 15, 12, isFar);

  // 2) Hybrid 2+3 Matte Layered Thigh & Calf Musculature
  if (mThigh > 0.05) {
    // Massive Iliotibialis / Quadriceps (front of femur — signature T. rex thunder thigh!)
    drawSculptedMuscle(ctx, leg.hipX + 10, leg.hipY - 12, leg.kneeX + 4, leg.kneeY - 4, {
      wTop: 34, wBot: 24, peakT: 0.36, curve: -10, castShadow: !isFar, alpha: mThigh, isFar, t1: 0.12, t2: 0.20,
    });
    // Powerful Biceps Femoris (outer-rear thigh belly)
    drawSculptedMuscle(ctx, leg.hipX - 14, leg.hipY - 4, leg.kneeX - 6, leg.kneeY + 18, {
      wTop: 26, wBot: 30, peakT: 0.44, curve: 10, castShadow: !isFar, alpha: mThigh, isFar, t1: 0.15, t2: 0.22,
    });
  }
  if (mCalf > 0.05) {
    // Huge Gastrocnemius calf muscle tapering into long Achilles tendon to ankle!
    drawSculptedMuscle(ctx, leg.kneeX - 6, leg.kneeY + 8, leg.ankleX + 2, leg.ankleY - 4, {
      wTop: 28, wBot: 20, peakT: 0.32, curve: 10, castShadow: !isFar, alpha: mCalf, isFar, t1: 0.12, t2: 0.34,
    });
    // Tibialis anterior
    drawSculptedMuscle(ctx, leg.kneeX + 8, leg.kneeY + 4, leg.ankleX + 6, leg.ankleY + 2, {
      wTop: 14, wBot: 11, peakT: 0.35, curve: -5, alpha: mCalf, isFar, t1: 0.14, t2: 0.30,
    });
  }

  // 3) 3-toed foot locked to ground
  drawTheropodFoot(ctx, leg.toeX, leg.toeY, leg.soleY, isFar, mCalf);
}

// ==================== 5. ICONIC DEEP FENESTRATED T. REX SKULL ====================
function drawTrexSkull(ctx, hx, hy, headRot, jawOpen, opts = {}) {
  const { mJaw = 0, showEye = 0, blink = 0 } = opts;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(headRot);

  // --- LOWER JAW (MANDIBLE) ---
  ctx.save();
  ctx.translate(8, 34);
  ctx.rotate(jawOpen * 0.48);

  const traceMandible = () => {
    ctx.beginPath();
    ctx.moveTo(-18, -8);
    ctx.lineTo(144, -6);
    ctx.quadraticCurveTo(156, 8, 142, 22);
    ctx.bezierCurveTo(86, 28, 22, 26, -24, 18);
    ctx.quadraticCurveTo(-32, 6, -18, -8);
    ctx.closePath();
  };

  // Lower serrated banana-shaped teeth
  for (let i = 0; i < 8; i++) {
    const tx = 36 + i * 13.5;
    const th = 14 + Math.sin((i / 7) * Math.PI) * 9;
    ctx.beginPath();
    ctx.moveTo(tx - 4.2, -5);
    ctx.quadraticCurveTo(tx - 1, -5 - th, tx + 2.5, -5 - th * 0.92);
    ctx.quadraticCurveTo(tx + 5, -5 - th * 0.4, tx + 4.2, -5);
    ctx.closePath();
    ctx.fillStyle = "#FFFDF5"; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.9; ctx.stroke();
  }

  traceMandible();
  ctx.fillStyle = "#F6EFE0"; ctx.fill();
  ctx.save(); traceMandible(); ctx.clip();
  ctx.fillStyle = "#BEA986"; ctx.fillRect(-35, 10, 200, 26);
  ctx.restore();
  traceMandible(); ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.lineJoin = "round"; ctx.stroke();

  // Mandibular fenestra (characteristic oval opening in lower jaw!)
  ctx.fillStyle = "#3E261A";
  ctx.beginPath(); ctx.ellipse(26, 8, 14, 6.5, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.0; ctx.stroke();
  ctx.restore();

  // --- MASSIVE JAW ADDUCTOR MUSCLE (M. adductor mandibulae) ---
  if (mJaw > 0.05) {
    drawSculptedMuscle(ctx, -4, -18, 26, 36 + jawOpen * 16, {
      wTop: 26, wBot: 22, peakT: 0.48, curve: -6, castShadow: true, alpha: mJaw, t1: 0.14, t2: 0.14,
    });
  }

  // --- UPPER CRANIUM + MAXILLA ---
  // Upper massive banana-shaped serrated teeth
  for (let i = 0; i < 9; i++) {
    const tx = 44 + i * 14.2;
    const th = 18 + Math.sin((i / 8) * Math.PI) * 14;
    ctx.beginPath();
    ctx.moveTo(tx - 5, 22);
    ctx.quadraticCurveTo(tx - 2, 22 + th, tx - 4, 22 + th * 0.96);
    ctx.quadraticCurveTo(tx + 5, 22 + th * 0.55, tx + 5, 22);
    ctx.closePath();
    ctx.fillStyle = "#FFFDF5"; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.1; ctx.stroke();
  }

  const traceCranium = () => {
    ctx.beginPath();
    ctx.moveTo(-34, -22);
    ctx.quadraticCurveTo(-8, -56, 34, -50); // iconic raised postorbital brow boss!
    ctx.quadraticCurveTo(96, -42, 162, -22); // heavy boxy fused nasal bridge
    ctx.quadraticCurveTo(182, -10, 174, 16); // deep blunt snout tip
    ctx.bezierCurveTo(132, 30, 74, 26, 26, 26); // curved tooth row
    ctx.lineTo(-14, 30);
    ctx.quadraticCurveTo(-38, 12, -34, -22);
    ctx.closePath();
  };

  traceCranium();
  ctx.fillStyle = "#F6EFE0"; ctx.fill();
  ctx.save(); traceCranium(); ctx.clip();
  ctx.fillStyle = "#BEA986"; ctx.fillRect(-45, 6, 240, 32);
  ctx.fillStyle = "#FFFDF7"; ctx.fillRect(-40, -58, 220, 18);
  ctx.restore();
  traceCranium(); ctx.strokeStyle = INK; ctx.lineWidth = 3.0; ctx.lineJoin = "round"; ctx.stroke();

  // 1) Lateral Temporal Fenestra (weight-saving opening behind eye)
  ctx.fillStyle = "#3A2218";
  ctx.beginPath();
  ctx.moveTo(-16, -24); ctx.quadraticCurveTo(-2, -30, 2, -6);
  ctx.quadraticCurveTo(-6, 14, -18, 8); ctx.closePath();
  ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();

  // 2) Keyhole Orbit (Eye Socket — empty in skeleton stage, fierce golden eye when showEye > 0!)
  ctx.fillStyle = "#2E1A12";
  ctx.beginPath();
  ctx.ellipse(24, -16, 15, 20, 0.14, 0, Math.PI * 2);
  ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();

  if (showEye > 0.05) {
    ctx.save();
    ctx.globalAlpha = showEye;
    ctx.beginPath(); ctx.ellipse(24, -16, 13.5, 16 * (1 - blink * 0.9), 0.1, 0, Math.PI * 2); ctx.clip();
    const eg = ctx.createRadialGradient(25, -17, 2, 24, -16, 15);
    eg.addColorStop(0, "#FFF4A8"); eg.addColorStop(0.55, "#F29C1F"); eg.addColorStop(1, "#9E3B0C");
    ctx.fillStyle = eg; ctx.fillRect(8, -36, 34, 40);
    ctx.fillStyle = "#160C08";
    ctx.beginPath(); ctx.ellipse(26, -16, 4.5, 9.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath(); ctx.arc(22, -21, 3.0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 3) Large Triangular Antorbital Fenestra (signature skull weight-reduction cavity!)
  ctx.fillStyle = "#3A2218";
  ctx.beginPath();
  ctx.moveTo(56, -24);
  ctx.quadraticCurveTo(96, -24, 112, -4);
  ctx.quadraticCurveTo(86, 8, 54, 4);
  ctx.closePath();
  ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();

  // 4) Nostril opening (External Naris)
  ctx.fillStyle = "#3A2218";
  ctx.beginPath(); ctx.ellipse(148, -12, 13, 6.5, -0.22, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.0; ctx.stroke();

  ctx.restore();
}

// ==================== 6. ANCHOR POINTS FOR HUD & CAMERA TARGETING ====================
export function getTrexPoints(opts = {}) {
  const {
    x = 520, y = 930, scale = 1.18, facing = 1, orbitYaw = 0,
    hipBobY = 0, torsoPitch = 0, tailPitch = 0, headStabilize = 0,
    lockedFeet = null,
  } = opts;

  const fx = 1 - Math.abs(orbitYaw) * 0.06;
  const toWorld = (lx, ly) => {
    const c = Math.cos(torsoPitch), s = Math.sin(torsoPitch);
    const rx = lx * c - ly * s;
    const ry = lx * s + ly * c;
    return {
      x: x + rx * scale * facing * fx,
      y: y + (ry + hipBobY) * scale,
    };
  };

  const groundY = y + GROUND_LOCAL_Y * scale;
  const wOpts = { x, y, scale, facing, orbitYaw, hipBobY };
  const lFar = lockedFeet ? solveBipedLeg(true, -12, 16, lockedFeet.farL, wOpts) : null;
  const lNear = lockedFeet ? solveBipedLeg(false, -4, 22, lockedFeet.nearL, wOpts) : null;

  return {
    hip: toWorld(-8, 12),
    femur: toWorld(-4, 96),
    arm: toWorld(170, 74),
    torso: toWorld(72, -16),
    tailMuscle: toWorld(-118, 22),
    skull: toWorld(264, -108),
    eye: toWorld(278, -122),
    jaw: toWorld(335, -80),
    groundY,
    footContacts: [
      { x: lFar ? lFar.footWorldX : x + 46, y: groundY - 2, lift: lFar ? lFar.lifted : 0, isFar: true },
      { x: lNear ? lNear.footWorldX : x - 58, y: groundY + 2, lift: lNear ? lNear.lifted : 0, isFar: false },
    ],
  };
}

// Dual-layer grounded contact shadow directly hugging each planted 3-toed foot!
export function drawBipedFootShadows(ctx, footContacts, scale = 1.18) {
  ctx.save();
  for (const f of footContacts) {
    const k = Math.pow(Math.max(0, 1 - f.lift * 1.15), 1.35);
    if (k < 0.05) continue;
    const rxCast = (f.isFar ? 66 : 78) * scale * (0.76 + 0.24 * k);
    const ryCast = (f.isFar ? 11.5 : 14.5) * scale;
    ctx.fillStyle = `rgba(34, 20, 8, ${(0.38 * k).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(f.x + 28 * scale, f.y + 3 * scale, rxCast, ryCast, 0, 0, Math.PI * 2);
    ctx.fill();

    const rxCore = (f.isFar ? 48 : 58) * scale * (0.80 + 0.20 * k);
    const ryCore = (f.isFar ? 7.8 : 9.6) * scale;
    ctx.fillStyle = `rgba(18, 9, 4, ${(0.84 * k).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(f.x + 18 * scale, f.y + 0.5 * scale, rxCore, ryCore, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ==================== 7. MASTER T. REX DRAW FUNCTION ====================
export function drawTrex(ctx, opts = {}) {
  const {
    x = 520, y = 930, scale = 1.18, facing = 1, orbitYaw = 0,
    hipBobY = 0, torsoPitch = 0, tailPitch = 0, tailWave = 0, headStabilize = 0,
    lockedFeet = null,
    muscleProgress = 0.0, // 0 = pure skeleton, 0..1 = staggered snap-in, 1 = full Hybrid 2+3 matte muscles
    organsProgress = 0.0, // 0..1 = overall rib transparency for internal organs
    organHeartP = 0.0,    // sequential pop-in 1: Heart
    organLungP = 0.0,     // sequential pop-in 2: Lungs
    organGutP = 0.0,      // sequential pop-in 3: Stomach/Liver
    skinProgress = 0.0,   // 0..1 = smooth head-to-tail directional wipe of Full Skin!
    showFeathers = false,
    featherAlpha = 1.0,   // 0..1 progressive skull->neck->shoulder feather growth!
    armFlex = 0.0,        // brief taut muscular tension/flex (NOT loose flapping!)
    armScale = 1.0,       // 1.0 normal -> ~2.4x oversized arms during "لو عملتله إيدين كبار" balance beat!
    eyeWiden = 0.0,       // comedic wide eyes during hard skid-brake!
    footstrikeShock = 0.0,
    t = 0.0,
    ribAlpha = 1.0,
    jawOpen = 0.14,
    showEye = 0.0,
    blink = 0.0,
    skullReveal = 1.0, // 0 during spoiler-free Hook, 1 once skull snaps in!
    armsReveal = 1.0,  // 0 during spoiler-free Hook so tiny T. rex arms don't spoil Frame 0!
    tailReveal = 1.0,  // 0 during spoiler-free Hook, animates 0..1 to build tail vertebrae sequentially!
    sensePulse = 0.0,  // 0..1 subtle golden sensory highlight on eye & olfactory snout!
  } = opts;

  const fx = 1 - Math.abs(orbitYaw) * 0.06;
  const wOpts = { x, y, scale, facing, orbitYaw, hipBobY };

  // Staggered Snap-In (0.75s cascade: tail -> thigh -> back -> chest -> neck -> jaw -> calf)
  const stg = (start, span = 0.34) => clamp((muscleProgress - start) / span);
  const mTail = stg(0.00, 0.30);
  const mThigh = stg(0.10, 0.32);
  const mBack = stg(0.22, 0.32);
  const mChest = stg(0.34, 0.32);
  const mNeck = stg(0.46, 0.30);
  const mJaw = stg(0.58, 0.28);
  const mCalf = stg(0.66, 0.30);

  const lFar = lockedFeet ? solveBipedLeg(true, -10, 18, lockedFeet.farL, wOpts) : null;
  const lNear = lockedFeet ? solveBipedLeg(false, -6, 20, lockedFeet.nearL, wOpts) : null;

  // Compute posterior femur 4th-trochanter anchor in tail-rotated local space so M. caudofemoralis
  // connects seamlessly from the underside of the tail straight onto the moving back of the femur!
  let femurInsertX = 4, femurInsertY = 66;
  if (lNear) {
    const fMidX = lerp(lNear.hipX, lNear.kneeX, 0.42) - 10;
    const fMidY = lerp(lNear.hipY, lNear.kneeY, 0.42) + 4;
    const totAng = -(torsoPitch + tailPitch);
    const ca = Math.cos(totAng), sa = Math.sin(totAng);
    femurInsertX = fMidX * ca - fMidY * sa;
    femurInsertY = fMidX * sa + fMidY * ca;
  }

  // Helper: Full Matte Skin Pass (used both for full reveal & smooth head-to-tail directional wipe!)
  const drawFullSkinPass = () => {
    ctx.save();
    ctx.translate(x, y + hipBobY * scale);
    ctx.scale(scale * facing * fx, scale);

    if (lFar) drawSkinHindLeg(ctx, lFar, true);

    ctx.save();
    ctx.rotate(torsoPitch);

    const colMid = "#676340";
    const colDark = "#424026";
    const colDeep = "#2E2C19";
    const colHi = "#858154";
    const colRim = "#ABA370";
    const colBelly = "#B4A070";

    // Richer elastic tail wave flexibility down the tapered tail!
    const tailUpper = [], tailLower = [];
    const N_TAIL = 15;
    const ct = Math.cos(tailPitch), st = Math.sin(tailPitch);
    for (let i = 0; i <= N_TAIL; i++) {
      const u = i / N_TAIL;
      const lx = -24 - u * 324;
      const waveAmp = lerp(12, 34, Math.pow(u, 1.35));
      const ly = -12 + Math.sin(u * Math.PI * 1.35) * (10 + tailWave * waveAmp) + u * u * 14;
      // Bulkier, heavier tail base (massive caudofemoralis!) tapering smoothly to whip-like tip
      const topH = lerp(58, 4.5, Math.pow(u, 0.82));
      const botH = lerp(74, 4.5, Math.pow(u, 0.78));
      tailUpper.push({ x: lx * ct - (ly - topH) * st, y: lx * st + (ly - topH) * ct });
      tailLower.push({ x: lx * ct - (ly + botH) * st, y: lx * st + (ly + botH) * ct });
    }

    // Unified Body + Thick Tail + Broad Muscular Neck Closed Silhouette
    // Subtle FAR 2-fingered forelimb peeking ahead of brisket for true 2.5D depth!
    ctx.save();
    ctx.fillStyle = "#48452C"; ctx.strokeStyle = INK; ctx.lineWidth = 2.3; ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(206, 46);
    ctx.bezierCurveTo(214, 62, 206, 76, 198, 86);
    ctx.bezierCurveTo(206, 94, 218, 98, 226, 102);
    ctx.lineTo(218, 110);
    ctx.bezierCurveTo(204, 106, 190, 98, 184, 88);
    ctx.bezierCurveTo(184, 72, 190, 56, 196, 44);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    for (const [cx, cy] of [[224, 102], [220, 108]]) {
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx + 12, cy + 4, cx + 10, cy + 14);
      ctx.strokeStyle = INK; ctx.lineWidth = 4.6; ctx.lineCap = "round"; ctx.stroke();
      ctx.strokeStyle = "#2E251A"; ctx.lineWidth = 2.2; ctx.stroke();
    }
    ctx.restore();

    const traceBodySkin = () => {
      ctx.beginPath();
      ctx.moveTo(tailUpper[N_TAIL].x, tailUpper[N_TAIL].y);
      for (let i = N_TAIL - 1; i >= 0; i--) ctx.lineTo(tailUpper[i].x, tailUpper[i].y);
      ctx.bezierCurveTo(32, -74, 120, -82, 178, -86); // broad, heavy dorsal back
      ctx.bezierCurveTo(216, -108, 242, -142, 274, -148); // thick muscular neck merging seamlessly into skull!
      ctx.lineTo(282, -56); // heavy throat under jaw
      ctx.bezierCurveTo(244, -20, 220, 48, 192, 98); // deeper barrel chest
      ctx.bezierCurveTo(140, 148, 68, 150, 16, 124); // deeper muscular belly
      ctx.quadraticCurveTo(-12, 92, tailLower[0].x, tailLower[0].y); // thick caudofemoralis tail base!
      for (let i = 1; i <= N_TAIL; i++) ctx.lineTo(tailLower[i].x, tailLower[i].y);
      ctx.closePath();
    };

    traceBodySkin(); ctx.fillStyle = colMid; ctx.fill();
    ctx.save(); traceBodySkin(); ctx.clip();

    // A) Matte sunlit dorsal plane + crisp warm Rim Light along back & tail crest (ZERO plastic shine!)
    ctx.fillStyle = colHi;
    ctx.beginPath();
    ctx.moveTo(tailUpper[N_TAIL].x, tailUpper[N_TAIL].y - 12);
    for (let i = N_TAIL - 1; i >= 0; i--) ctx.lineTo(tailUpper[i].x, tailUpper[i].y - 12);
    ctx.lineTo(295, -162); ctx.lineTo(295, -112);
    ctx.bezierCurveTo(185, -36, 60, -32, -40, -26);
    for (let i = 1; i <= N_TAIL; i++) ctx.lineTo(tailUpper[i].x, tailUpper[i].y + lerp(26, 2, i / N_TAIL));
    ctx.closePath(); ctx.fill();

    ctx.strokeStyle = colRim; ctx.lineWidth = 4.8; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(tailUpper[11].x, tailUpper[11].y + 2);
    for (let i = 10; i >= 0; i--) ctx.lineTo(tailUpper[i].x, tailUpper[i].y + 2);
    ctx.bezierCurveTo(32, -72, 120, -80, 178, -84);
    ctx.bezierCurveTo(212, -104, 238, -134, 266, -142);
    ctx.stroke();

    // B) Warm sandy-ochre ventral belly + deep volumetric underside shadow (belly, throat & tail base!)
    ctx.fillStyle = colBelly;
    ctx.beginPath();
    ctx.moveTo(288, -64);
    ctx.bezierCurveTo(226, 0, 176, 72, 108, 96);
    ctx.bezierCurveTo(38, 102, -14, 70, tailLower[0].x, tailLower[0].y - 14);
    for (let i = 1; i <= N_TAIL; i++) ctx.lineTo(tailLower[i].x, tailLower[i].y - lerp(16, 1, i / N_TAIL));
    ctx.lineTo(tailLower[N_TAIL].x, tailLower[N_TAIL].y + 44);
    ctx.lineTo(295, 160);
    ctx.closePath(); ctx.fill();

    // Soft volumetric ambient occlusion shadow along lower belly & tail underside
    const bellyAO = ctx.createLinearGradient(0, 62, 0, 138);
    bellyAO.addColorStop(0, "rgba(38, 34, 18, 0)");
    bellyAO.addColorStop(1, "rgba(32, 28, 14, 0.56)");
    ctx.fillStyle = bellyAO;
    ctx.fillRect(-350, 48, 660, 100);

    // Volumetric dorsal darkening (darker back -> lighter sandy belly)
    const dorsalDark = ctx.createLinearGradient(0, -160, 0, 30);
    dorsalDark.addColorStop(0, "rgba(30, 28, 14, 0.38)");
    dorsalDark.addColorStop(1, "rgba(30, 28, 14, 0)");
    ctx.fillStyle = dorsalDark;
    ctx.fillRect(-360, -170, 680, 210);
    // Faint camouflage blotches on body & tail
    ctx.fillStyle = "rgba(52, 50, 28, 0.20)";
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.ellipse(lerp(-330, 190, fhash(i, 3)), lerp(-70, 40, fhash(i, 5)), 18 + fhash(i, 9) * 26, 8 + fhash(i, 11) * 12, fhash(i, 2) * 1.2 - 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle dark prehistoric dorsal stripes/mottling along back & tail
    ctx.fillStyle = "rgba(38, 36, 20, 0.28)";
    for (let i = 0; i < 9; i++) {
      const bx = lerp(-245, 205, i / 8);
      ctx.beginPath(); ctx.ellipse(bx, -26 - (i > 5 ? 24 : 0), 15, 38, 0.22, 0, Math.PI * 2); ctx.fill();
    }

    // Subtle pebbled micro-scale stipple hints along mid-flank
    ctx.fillStyle = "rgba(30, 24, 14, 0.15)";
    for (let i = 0; i < 24; i++) {
      const sx = lerp(-120, 210, (i * 0.29) % 1.0);
      const sy = lerp(-46, 56, (i * 0.43) % 1.0);
      ctx.beginPath(); ctx.arc(sx, sy, 2.2 + (i % 2) * 0.9, 0, Math.PI * 2); ctx.fill();
    }

    // Organic neck & throat skin-fold creases (no sharp robotic seams!)
    ctx.strokeStyle = "rgba(36, 20, 10, 0.42)"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
    for (const [x1, y1, x2, y2] of [[202, -52, 224, -14], [224, -64, 244, -28], [164, -22, 182, 22]]) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo((x1 + x2) * 0.5 - 8, (y1 + y2) * 0.5, x2, y2); ctx.stroke();
    }
    ctx.restore();
    // Stroke body contour leaving the neck-to-head cap OPEN so head & neck merge as ONE piece!
    ctx.strokeStyle = INK; ctx.lineWidth = 3.0; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(tailUpper[N_TAIL].x, tailUpper[N_TAIL].y);
    for (let i = N_TAIL - 1; i >= 0; i--) ctx.lineTo(tailUpper[i].x, tailUpper[i].y);
    ctx.bezierCurveTo(32, -74, 120, -82, 178, -86);
    ctx.bezierCurveTo(216, -108, 242, -142, 268, -147);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(276, -56);
    ctx.bezierCurveTo(244, -20, 220, 48, 192, 98);
    ctx.bezierCurveTo(140, 148, 68, 150, 16, 124);
    ctx.quadraticCurveTo(-12, 92, tailLower[0].x, tailLower[0].y);
    for (let i = 1; i <= N_TAIL; i++) ctx.lineTo(tailLower[i].x, tailLower[i].y);
    ctx.lineTo(tailUpper[N_TAIL].x, tailUpper[N_TAIL].y);
    ctx.stroke();

    // Optional coarse proto-feather filament crest: grows progressively skull -> neck -> shoulder!
    const featherSway = Math.sin(t * 5.2) * 0.45 + footstrikeShock * 0.40 + torsoPitch * 2.5;
    if (showFeathers && featherAlpha > 0.02) {
      drawProtoFeatherCrest(ctx, featherSway, clamp(featherAlpha));
    }

    // SCULPTED ANATOMICAL MUSCULAR FORELIMB (Unified Bezier Silhouette: Deltoid -> Biceps/Triceps -> Elbow -> Tapered Forearm -> Wrist -> 2 Talons!)
    ctx.save();
    const traceSculptedArm = () => {
      ctx.beginPath();
      // Start smoothly inside chest pectoral/deltoid (OPEN upper shoulder merge — ZERO circular cutout!)
      ctx.moveTo(164, 34);
      // Deltoid shoulder dome curving down into front biceps swell
      ctx.bezierCurveTo(192, 32, 208, 48, 204, 66);
      // Biceps bulge dipping into inner elbow crease (cubital fossa)
      ctx.bezierCurveTo(200, 76, 192, 82, 188, 86);
      // Muscular forearm extensor ridge tapering cleanly toward wrist & hand
      ctx.bezierCurveTo(198, 92, 208, 96, 214, 103);
      // Compact 2-fingered wrist & palm tip
      ctx.quadraticCurveTo(216, 110, 207, 115);
      // Underside of forearm curving back to bony olecranon elbow point
      ctx.bezierCurveTo(194, 114, 174, 108, 160, 98);
      // Sharp taut backward-pointing elbow angle!
      ctx.quadraticCurveTo(152, 92, 155, 82);
      // Sculpted triceps sweep rising cleanly back up into rear deltoid
      ctx.bezierCurveTo(156, 68, 154, 50, 164, 34);
      ctx.closePath();
    };

    traceSculptedArm();
    ctx.fillStyle = colMid;
    ctx.fill();

    // Rich volumetric matte shading & muscle-definition sculpting inside the arm!
    ctx.save();
    traceSculptedArm();
    ctx.clip();
    // 1) Sunlit upper deltoid & biceps ridge
    ctx.fillStyle = colHi;
    ctx.beginPath();
    ctx.ellipse(186, 48, 20, 16, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(199, 95, 16, 7, 0.42, 0, Math.PI * 2);
    ctx.fill();
    // 2) Deep matte lower shadow under triceps, elbow & forearm
    ctx.fillStyle = colDark;
    ctx.beginPath();
    ctx.moveTo(150, 82);
    ctx.quadraticCurveTo(176, 98, 218, 108);
    ctx.lineTo(218, 124); ctx.lineTo(146, 124);
    ctx.closePath();
    ctx.fill();
    // 3) Subtle muscular biceps/triceps groove & forearm tendon crease (gives genuine muscular definition!)
    ctx.strokeStyle = "rgba(38, 22, 12, 0.46)"; ctx.lineWidth = 2.0; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(182, 54); ctx.quadraticCurveTo(176, 72, 168, 86); ctx.stroke(); // biceps-triceps groove!
    ctx.beginPath(); ctx.moveTo(172, 95); ctx.quadraticCurveTo(186, 100, 202, 106); ctx.stroke(); // forearm muscle ridge!
    ctx.restore();

    // Seamless ink outline: OPEN across the top deltoid so the shoulder merges organically into the chest!
    ctx.strokeStyle = INK; ctx.lineWidth = 2.7; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(192, 40);
    ctx.bezierCurveTo(206, 48, 208, 60, 204, 68);
    ctx.bezierCurveTo(200, 76, 192, 82, 188, 86);
    ctx.bezierCurveTo(198, 92, 208, 96, 214, 103);
    ctx.quadraticCurveTo(216, 110, 207, 115);
    ctx.bezierCurveTo(194, 114, 174, 108, 160, 98);
    ctx.quadraticCurveTo(152, 92, 155, 82);
    ctx.bezierCurveTo(156, 70, 156, 56, 161, 45);
    ctx.stroke();

    // Subtle organic pectoral/shoulder skin fold crease
    ctx.strokeStyle = "rgba(36, 20, 10, 0.38)"; ctx.lineWidth = 1.9;
    ctx.beginPath(); ctx.moveTo(158, 38); ctx.quadraticCurveTo(178, 30, 194, 38); ctx.stroke();

    // Two sharp curved dark keratin talons anchored cleanly to the compact hand!
    for (const [cx, cy, k] of [[212, 105, 0], [206, 113, 1]]) {
      ctx.fillStyle = "#34291D"; ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(cx, cy - 3);
      ctx.quadraticCurveTo(cx + 18, cy + 1 + k, cx + 15, cy + 17 + k * 2);
      ctx.quadraticCurveTo(cx + 9, cy + 7 + k, cx - 2, cy + 4);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();

    // Fierce, Heavy Boxy Head & Jaw with subtle stride-coupled living head nod & comedic eye widen!
    const strideHeadNod = headStabilize + footstrikeShock * 0.045 + Math.sin(t * 3.8) * 0.015;
    drawTrexSkinHead(ctx, 264, -104, strideHeadNod, jawOpen, blink, showFeathers && featherAlpha > 0.02, featherSway, clamp(featherAlpha), eyeWiden);

    ctx.restore(); // end torsoPitch

    // 3) Near Hindleg Skin — seamlessly merged into torso & tail base (ZERO puppet oval!)
    if (lNear) drawSkinHindLeg(ctx, lNear, false);

    ctx.restore();
  };

  if (skinProgress >= 0.99) {
    drawFullSkinPass();
    return;
  }

  // During smooth head-to-tail directional skin wipe (0.01 < skinProgress < 0.99):
  // Clip skeleton+muscles STRICTLY to the LEFT of sweepWorldX (x <= sweepWorldX)
  // so ZERO muscle sliver can EVER poke above the neck skin!
  const isWiping = skinProgress > 0.01 && skinProgress < 0.99;
  const sweepWorldX = isWiping ? (x + lerp(510, -430, skinProgress) * scale * facing * fx) : 99999;

  ctx.save();
  if (isWiping) {
    ctx.beginPath();
    ctx.rect(sweepWorldX - 2400 * scale, y - 600 * scale, 2400 * scale, 1200 * scale);
    ctx.clip();
  }
  ctx.translate(x, y + hipBobY * scale);
  ctx.scale(scale * facing * fx, scale);

  // 1) FAR HINDLEG (drawn behind pelvis & torso)
  if (lFar) drawHindLeg(ctx, lFar, true, mThigh, mCalf);

  // --- TORSO + TAIL + NECK + SKULL GROUP (pivoted cleanly at hip acetabulum!) ---
  ctx.save();
  ctx.rotate(torsoPitch);

  // 1.5) THEROPOD PELVIS LOWER BONES (Pubis + Slender Tapered Pointed Ischium!)
  // Drawn BEFORE tail/caudofemoralis muscles so Ischium is 100% hidden inside the muscle mass once muscles appear!
  drawBone(ctx, -4, 18, 42, 108, 15, 13, false); // Pubis with pubic boot
  // Slender tapered, gently curved pointed Ischium (NO bulky rounded tip; completely enclosed once mTail > 0!)
  if (mTail < 0.85) {
    ctx.save();
    ctx.globalAlpha *= clamp(1 - mTail * 1.35);
    const traceIschium = () => {
      ctx.beginPath();
      ctx.moveTo(-14, 12);
      ctx.quadraticCurveTo(-30, 42, -52, 74); // clean slender tapered blade!
      ctx.quadraticCurveTo(-56, 78, -50, 79); // pointed tip (no big round bulb!)
      ctx.quadraticCurveTo(-30, 52, -24, 22);
      ctx.closePath();
    };
    traceIschium(); ctx.fillStyle = "#F6EFE0"; ctx.fill();
    ctx.save(); traceIschium(); ctx.clip();
    ctx.fillStyle = "#BEA986"; ctx.fillRect(-60, 42, 60, 42);
    ctx.restore();
    traceIschium(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.lineJoin = "round"; ctx.stroke();
    ctx.restore();
  }

  // 2) HEAVY HORIZONTAL COUNTERBALANCE TAIL (builds sequentially with tailReveal 0..1!)
  if (tailReveal > 0.02) {
    ctx.save();
    ctx.rotate(tailPitch);
    const tailPts = [];
    const N_TAIL = 15;
    for (let i = 0; i <= N_TAIL; i++) {
      const u = i / N_TAIL;
      const tx = -26 - u * 318;
      const ty = -10 + Math.sin(u * Math.PI * 1.15) * (10 + tailWave * 16) + u * u * 16;
      tailPts.push({ x: tx, y: ty, u });
    }
    const maxSegs = Math.max(1, Math.round(N_TAIL * clamp(tailReveal)));

    // Spine-curve-bound Hybrid 2+3 Tail Musculature (ZERO gaps between muscles & vertebrae!)
    if (mTail > 0.05 && maxSegs >= 10) {
      const epTop = [], epBot = [];
      for (let i = 0; i <= 11; i++) {
        const p = tailPts[i];
        const h = lerp(28, 3, i / 11);
        epTop.push({ x: p.x, y: p.y - h });
        epBot.push({ x: p.x, y: p.y + 2 });
      }
      drawSpineBoundMuscle(ctx, epTop, epBot, { alpha: mTail, nFib: 8 });

      const cfTop = [{ x: femurInsertX + 6, y: femurInsertY - 18 }];
      const cfBot = [{ x: femurInsertX - 6, y: femurInsertY + 16 }];
      cfTop.push({ x: -16, y: -4 });
      cfBot.push({ x: -24, y: 54 });
      for (let i = 0; i <= 10; i++) {
        const p = tailPts[i];
        const d = lerp(46, 4, Math.pow(i / 10, 0.85));
        cfTop.push({ x: p.x, y: p.y + 1 });
        cfBot.push({ x: p.x, y: p.y + d });
      }
      drawSpineBoundMuscle(ctx, cfTop, cfBot, { alpha: mTail, nFib: 11 });
    }

    // Articulated caudal vertebrae + neural spines + underside chevrons
    for (let i = 0; i < maxSegs; i++) {
      const p0 = tailPts[i], p1 = tailPts[i + 1];
      const sz = lerp(18, 4.5, p0.u);
      if (i < 11) {
        ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
        ctx.fillStyle = "#EAE0CA";
        ctx.beginPath();
        ctx.rect(p0.x - sz * 0.25, p0.y - sz * 1.18, sz * 0.55, sz * 0.85);
        ctx.fill(); ctx.stroke();
      }
      if (i > 0 && i < 9) {
        ctx.strokeStyle = INK; ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y + sz * 0.45);
        ctx.lineTo(p0.x - sz * 0.55, p0.y + sz * 1.45);
        ctx.stroke();
      }
      drawBone(ctx, p0.x, p0.y, p1.x, p1.y, sz * 0.82, sz * 0.55, false);
    }
    ctx.restore();
  }

  // 4) DEEP DORSAL SPINE + CURVED RIBCAGE + INTERNAL ORGANS + GASTRALIA (BELLY RIBS!)
  const spinePts = [];
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    const sx = lerp(-26, 174, u);
    const sy = -22 - Math.sin(u * Math.PI) * 18 - u * 16;
    spinePts.push({ x: sx, y: sy, u });
  }

  // Deep internal back/chest muscles behind ribs (chest sheet fades cleanly when organs are showcased!)
  if (mBack > 0.05) {
    drawSculptedMuscle(ctx, -18, -28, 166, -46, {
      wTop: 26, wBot: 22, peakT: 0.48, curve: -12, castShadow: true, alpha: mBack, t1: 0.12, t2: 0.12,
    });
  }
  const effChestAlpha = mChest * lerp(1.0, 0.20, organsProgress);
  if (effChestAlpha > 0.05) {
    drawSculptedMuscle(ctx, 22, 14, 164, 8, {
      wTop: 34, wBot: 36, peakT: 0.52, curve: 14, castShadow: true, alpha: effChestAlpha, t1: 0.12, t2: 0.14,
    });
  }

  // Sequential elastic pop-in internal organs (Heart -> Lungs -> Stomach)!
  if (organsProgress > 0.02) {
    drawTrexOrgans(ctx, { heartP: organHeartP, lungP: organLungP, gutP: organGutP, t });
  }

  // Curved ivory ribcage + belly gastralia (semi-transparent when inspecting internal organs)
  ctx.save();
  ctx.globalAlpha *= ribAlpha * lerp(1.0, 0.36, organsProgress);
  for (let i = 1; i <= 9; i++) {
    const sp = spinePts[i];
    const ribLen = 84 + Math.sin(((i - 1) / 8) * Math.PI) * 44;
    ctx.beginPath();
    ctx.moveTo(sp.x, sp.y + 4);
    ctx.bezierCurveTo(sp.x + 14, sp.y + ribLen * 0.35, sp.x + 8, sp.y + ribLen * 0.78, sp.x - 10, sp.y + ribLen);
    ctx.strokeStyle = INK; ctx.lineWidth = 10.5; ctx.lineCap = "round"; ctx.stroke();
    ctx.strokeStyle = "#F6EFE0"; ctx.lineWidth = 6.2; ctx.stroke();
    ctx.strokeStyle = "#BEA986"; ctx.lineWidth = 2.0; ctx.stroke();
  }
  // Gastralia (curved belly ribs connecting chest to pubic boot!)
  ctx.beginPath();
  ctx.moveTo(42, 102);
  ctx.quadraticCurveTo(106, 114, 162, 68);
  ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.lineCap = "round"; ctx.stroke();
  ctx.strokeStyle = "#EAE0CA"; ctx.lineWidth = 5.5; ctx.stroke();
  ctx.restore();

  // Dorsal vertebrae + tall neural spines
  for (let i = 0; i < 10; i++) {
    const p0 = spinePts[i], p1 = spinePts[i + 1];
    ctx.fillStyle = "#F2E8D4"; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(p0.x - 6, p0.y - 32, 11, 24, 3);
    ctx.fill(); ctx.stroke();
    drawBone(ctx, p0.x, p0.y, p1.x, p1.y, 17, 11, false);
  }

  // Broad Blade-like Ilium (top of hip)
  const traceIlium = () => {
    ctx.beginPath();
    ctx.moveTo(-66, -12);
    ctx.bezierCurveTo(-48, -46, 18, -48, 44, -18);
    ctx.quadraticCurveTo(48, 8, 16, 16);
    ctx.quadraticCurveTo(-28, 22, -66, 8);
    ctx.closePath();
  };
  traceIlium(); ctx.fillStyle = "#F6EFE0"; ctx.fill();
  ctx.save(); traceIlium(); ctx.clip();
  ctx.fillStyle = "#BEA986"; ctx.fillRect(-75, -2, 130, 30);
  ctx.fillStyle = "#FFFDF7"; ctx.fillRect(-75, -52, 130, 18);
  ctx.restore();
  traceIlium(); ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.stroke();

  // Scapula + Coracoid + Taut Muscular 2-Fingered Forelimb (scales up to ~2.4x on "إيدين كبار", snaps back taut!)
  drawBone(ctx, 132, -32, 166, 36, 15.5, 11.5, false);
  if (armsReveal > 0.02) {
    ctx.save();
    ctx.globalAlpha *= armsReveal;
    ctx.translate(166, 38);
    // Taut, held-in posture (tiny crisp tension flex ONLY when armFlex > 0, zero loose waving!)
    const tautAngle = -0.10 - armFlex * 0.14;
    ctx.rotate(tautAngle);
    ctx.scale(armScale, armScale);
    ctx.translate(-166, -38);
    drawBone(ctx, 166, 38, 155, 80, 12.5, 9.0, false);
    drawBone(ctx, 155, 80, 178, 102, 10.0, 7.2, false);
    if (mChest > 0.05) {
      const mBulge = 1.0 + armFlex * 0.24 + clamp(armScale - 1.0, 0, 1.5) * 0.22;
      drawSculptedMuscle(ctx, 166, 36, 157, 78, { wTop: 11.5 * mBulge, wBot: 10.0 * mBulge, alpha: mChest, t1: 0.16, t2: 0.16 });
      drawSculptedMuscle(ctx, 157, 78, 176, 99, { wTop: 8.0 * mBulge, wBot: 6.5 * mBulge, alpha: mChest, t1: 0.16, t2: 0.16 });
    }
    for (const [cx, cy] of [[180, 100], [175, 106]]) {
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx + 14, cy + 5, cx + 11, cy + 17);
      ctx.strokeStyle = INK; ctx.lineWidth = 5.2; ctx.lineCap = "round"; ctx.stroke();
      ctx.strokeStyle = "#F6EFE0"; ctx.lineWidth = 2.6; ctx.stroke();
    }
    ctx.restore();
  }

  // 5) POWERFUL S-CURVED NECK — NEVER render floating neck muscles while skull is absent!
  const neckPts = [
    { x: 174, y: -38 }, { x: 196, y: -54 }, { x: 218, y: -74 }, { x: 242, y: -92 }, { x: 266, y: -102 },
  ];
  const mNeckEff = skullReveal > 0.15 ? mNeck * skullReveal : 0;
  const mJawEff  = skullReveal > 0.15 ? mJaw * skullReveal : 0;
  if (mNeckEff > 0.05) {
    drawSculptedMuscle(ctx, 154, -44, 258, -122, {
      wTop: 32, wBot: 26, peakT: 0.44, curve: -12, castShadow: true, alpha: mNeckEff, t1: 0.10, t2: 0.14,
    });
    drawSculptedMuscle(ctx, 166, -12, 260, -76, {
      wTop: 24, wBot: 26, peakT: 0.48, curve: 10, castShadow: true, alpha: mNeckEff, t1: 0.12, t2: 0.14,
    });
  }
  const neckCount = skullReveal > 0.02 ? neckPts.length - 1 : 2;
  for (let i = 0; i < neckCount; i++) {
    drawBone(ctx, neckPts[i].x, neckPts[i].y, neckPts[i + 1].x, neckPts[i + 1].y, 17, 12, false);
  }

  // 6) MASSIVE FENESTRATED T. REX SKULL + EYE HIGHLIGHT + ANIMATED SCENT WAVES INTO NOSTRILS!
  if (skullReveal > 0.02) {
    ctx.save();
    ctx.globalAlpha *= skullReveal;
    drawTrexSkull(ctx, 264, -104, headStabilize, jawOpen, { mJaw: mJawEff, showEye, blink });

    if (sensePulse > 0.02) {
      ctx.save();
      ctx.translate(264, -104);
      ctx.rotate(headStabilize);

      // A) Sleek Golden Binocular Vision Cone projecting forward from the eye!
      const coneG = ctx.createLinearGradient(28, -16, 260, -16);
      coneG.addColorStop(0, `rgba(253, 227, 70, ${(0.44 * sensePulse).toFixed(3)})`);
      coneG.addColorStop(0.65, `rgba(253, 227, 70, ${(0.18 * sensePulse).toFixed(3)})`);
      coneG.addColorStop(1, "rgba(253, 227, 70, 0)");
      ctx.fillStyle = coneG;
      ctx.beginPath();
      ctx.moveTo(28, -16);
      ctx.lineTo(255, -86);
      ctx.lineTo(255, 42);
      ctx.closePath();
      ctx.fill();

      // Golden eye focus pulse rings
      for (const off of [0, 0.5]) {
        const p = (t * 1.9 + off) % 1.0;
        ctx.globalAlpha = sensePulse * (1 - p) * 0.90;
        ctx.strokeStyle = "#FDE346"; ctx.lineWidth = 4.5 * (1 - p * 0.5);
        ctx.beginPath(); ctx.arc(24, -16, 12 + p * 44, 0, Math.PI * 2); ctx.stroke();
      }

      // B) 5 Dense Animated Olfactory Scent Wave Ribbons flowing straight INTO the nostrils!
      ctx.lineCap = "round";
      for (let i = 0; i < 5; i++) {
        const flow = ((t * 1.65 + i * 0.20) % 1.0);
        const startX = 330 - flow * 172;
        const baseY = -48 + i * 18;
        ctx.globalAlpha = sensePulse * Math.sin(flow * Math.PI) * 0.95;
        ctx.strokeStyle = i % 2 === 0 ? "#7CE8FF" : "#BDF4FF";
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.moveTo(startX + 48, baseY + Math.sin(t * 7.5 + i) * 8);
        ctx.quadraticCurveTo(startX + 24, baseY - 14 + Math.cos(t * 6.2 + i) * 7, startX, lerp(baseY, -12, flow));
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.restore(); // end torsoPitch

  // 7) NEAR HINDLEG (drawn in front of pelvis so the thunder thigh & 3-toed foot pop cleanly!)
  if (lNear) drawHindLeg(ctx, lNear, false, mThigh, mCalf);

  ctx.restore();

  // 8) COMPLEMENTARY DIRECTIONAL HEAD-TO-TAIL SKIN WIPE OVERLAY (x >= sweepWorldX — ZERO MUSCLE GLITCH!)
  if (isWiping) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(sweepWorldX, y - 600 * scale, 2400 * scale, 1200 * scale);
    ctx.clip();
    drawFullSkinPass();
    ctx.restore();
    drawOrganicSweepGlow(ctx, sweepWorldX, y - 240 * scale, y + 360 * scale, t, 0.85);
  }
}
