// lion_rig_stage4.js — Master v4+ Cel-Shaded Cumulative Panthera leo Rig (Pass 2 Refined)
// Engineered for anatomical precision, grounded weight, sculpted predator musculature,
// cohesive v4+ cel-shaded heart/organs, and a majestic wild adult Serengeti lion coat.

import { drawOrganicSweepGlow, springOvershoot, easeOutCubic } from "./motion_fx.js";

const INK = "#24120B";
export const GROUND_LOCAL_Y = 286;
// Proven 2-Bone IK limb lengths (matches lion_rig_world.js — zero hyper-extension during deep crouch/gallop!)
const FRONT_L1 = 144, FRONT_L2 = 140;
const HIND_L1 = 144, HIND_L2 = 142;

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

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

// World-Space Zero-Slip 2-Bone IK Solver (locks planted paw to exact footWorldX/Y -> 0.0000 px drift!)
function solveWorldLeg(isFront, isFar, topXBase, topYBase, legState, opts) {
  const { x = 505, y = 936, scale = 1.32, facing = 1, orbitYaw = 0, crouch = 0, gallop = 0, spineArch = 0, boundY = 0 } = opts;
  const fx = 1 - Math.abs(orbitYaw) * 0.06;
  const cDrop = crouch * 66 * (1 - gallop);
  const topX = topXBase + (isFront ? -spineArch * 0.35 : spineArch * 0.45);
  const topY = topYBase + cDrop + (isFront ? -spineArch * 0.14 : spineArch * 0.10);

  const fwX = legState.x ?? legState.footWorldX;
  const fwY = legState.y ?? legState.footWorldY;
  const isStance = legState.stance !== undefined ? legState.stance : (legState.state === "STANCE");

  const pawLocalX = (fwX - x) / (scale * facing * fx);
  const pawLocalY = (fwY - (y + boundY * scale)) / scale;
  const WRIST_H = 22;
  const wrTargetX = pawLocalX - 18;
  const wrTargetY = pawLocalY - WRIST_H;

  const ik = solve2BoneIK(
    topX, topY, wrTargetX, wrTargetY,
    isFront ? FRONT_L1 : HIND_L1, isFront ? FRONT_L2 : HIND_L2,
    isFront ? 1 : -1
  );
  const soleY = ik.endY + WRIST_H;
  return {
    topX: ik.topX, topY: ik.topY, midX: ik.midX, midY: ik.midY,
    wrX: ik.endX, wrY: ik.endY,
    pawX: ik.endX + 18, pawY: soleY,
    lifted: clamp((GROUND_LOCAL_Y - soleY) / 36),
    toePitch: !isStance ? 0.18 * (0.35 + gallop * 0.65) : 0,
    isStance,
    footWorldX: fwX,
    footWorldY: fwY,
  };
}

function computeLegPose(isFront, isFar, topXBase, topYBase, opts) {
  const { stride = 0, walk = null, crouch = 0, gallop = 0, gallopPhase = 0, spineArch = 0 } = opts;
  const walkW = walk !== null ? clamp(walk) : clamp(Math.abs(stride) / 0.35);
  const sWalk = stride + (isFar ? Math.PI : 0);
  const cDrop = crouch * 52;
  const scapulaSlide = isFront ? -Math.cos(sWalk) * 8 * walkW * (1 - crouch * 0.5) * (1 - gallop) : 0;

  // Confident predatory stance: slight stagger so all 4 limbs read clearly & knees/elbows hold natural feline angles!
  const standOffX = isFront ? (isFar ? 38 : 6) : (isFar ? 28 : -16);
  const wTopX = topXBase;
  const wTopY = topYBase + cDrop + scapulaSlide;

  // 65% grounded stance / 35% swing during walk
  const rawLift = Math.max(0, Math.cos(sWalk) - 0.35) / 0.65;
  const walkLift = rawLift * 24 * walkW * (1 - crouch * 0.45);
  const wFootX = topXBase + lerp(standOffX, (isFront ? 16 : -6) + Math.sin(sWalk) * 44 * (1 - crouch * 0.4), walkW);
  const wFootY = GROUND_LOCAL_Y - walkLift;

  const WRIST_H = 22;

  if (gallop <= 0.01) {
    const ik = solve2BoneIK(
      wTopX, wTopY, wFootX, wFootY - WRIST_H,
      isFront ? FRONT_L1 : HIND_L1, isFront ? FRONT_L2 : HIND_L2,
      isFront ? 1 : -1
    );
    const soleY = ik.endY + WRIST_H;
    return {
      topX: ik.topX, topY: ik.topY, midX: ik.midX, midY: ik.midY,
      wrX: ik.endX, wrY: ik.endY,
      pawX: ik.endX + 18, pawY: soleY,
      lifted: clamp((GROUND_LOCAL_Y - soleY) / 28),
      toePitch: 0,
    };
  }

  const gp = gallopPhase + (isFront ? (isFar ? -0.42 : 0) : (isFar ? 2.18 : 2.55));
  const gTopX = topXBase + (isFront ? -spineArch * 0.55 : spineArch * 0.72);
  const gTopY = topYBase + (isFront ? -spineArch * 0.25 : spineArch * 0.15);
  const gFootX = (isFront ? topXBase + 22 : topXBase - 12) + Math.sin(gp) * (isFront ? 156 : 168);
  const gLift = Math.max(0, Math.cos(gp + (isFront ? 0.55 : 0.35))) * (isFront ? 78 : 70);
  const gFootY = GROUND_LOCAL_Y - gLift;

  const ik = solve2BoneIK(
    lerp(wTopX, gTopX, gallop), lerp(wTopY, gTopY, gallop),
    lerp(wFootX, gFootX, gallop), lerp(wFootY, gFootY, gallop) - WRIST_H,
    isFront ? FRONT_L1 : HIND_L1, isFront ? FRONT_L2 : HIND_L2,
    isFront ? 1 : -1
  );
  const soleY = ik.endY + WRIST_H;
  return {
    topX: ik.topX, topY: ik.topY, midX: ik.midX, midY: ik.midY,
    wrX: ik.endX, wrY: ik.endY,
    pawX: ik.endX + 18, pawY: soleY,
    lifted: clamp(gLift / 70),
    toePitch: gallop * Math.sin(gp) * 0.32,
  };
}

export function getLionStage4Points(opts = {}) {
  const {
    x = 505, y = 936, scale = 1.32, facing = 1, orbitYaw = 0, crouch = 0, gallop = 0, gallopPhase = 0,
    stride = 0, walk = null, lockedFeet = null, spineArch: optArch = null, boundY: optBound = null,
  } = opts;
  const boundY = optBound !== null ? optBound : -Math.max(0, Math.sin(gallopPhase)) * 32 * gallop;
  const spineArch = optArch !== null ? optArch : Math.cos(gallopPhase) * 20 * gallop;
  const cDrop = crouch * 66 * (1 - gallop);
  const bodyY = (cDrop + boundY) * scale;
  const fx = 1 - Math.abs(orbitYaw) * 0.06;
  const toWorld = (lx, ly) => ({ x: x + lx * scale * facing * fx, y: y + ly * scale + bodyY });
  const farShift = -orbitYaw * 9, nearShift = orbitYaw * 9;
  const lo = { stride, walk, crouch, gallop, gallopPhase, spineArch };
  const wOpts = { x, y, scale, facing, orbitYaw, crouch, gallop, spineArch, boundY };
  const lFF = lockedFeet ? solveWorldLeg(true, true, 134 + farShift, 8, lockedFeet.farF, wOpts) : computeLegPose(true, true, 134 + farShift, 8, lo);
  const lFH = lockedFeet ? solveWorldLeg(false, true, -196 + farShift, 10, lockedFeet.farH, wOpts) : computeLegPose(false, true, -196 + farShift, 10, lo);
  const lNH = lockedFeet ? solveWorldLeg(false, false, -192 + nearShift, 14, lockedFeet.nearH, wOpts) : computeLegPose(false, false, -192 + nearShift, 14, lo);
  const lNF = lockedFeet ? solveWorldLeg(true, false, 138 + nearShift, 12, lockedFeet.nearF, wOpts) : computeLegPose(true, false, 138 + nearShift, 12, lo);
  const groundY = y + GROUND_LOCAL_Y * scale;
  return {
    // Heart, eye, jaw, throat, and frontPaw world anchor points for HUD & spatial camera targets!
    heart: toWorld(62 + orbitYaw * 4, 4 - spineArch * 0.25),
    eye: toWorld(288 + orbitYaw * 24 + crouch * 24 * (1 - gallop), -148 + crouch * 34 * (1 - gallop) - spineArch * 0.25),
    jaw: toWorld(318 + orbitYaw * 24 + crouch * 24 * (1 - gallop), -102 + crouch * 34 * (1 - gallop) - spineArch * 0.25),
    throat: toWorld(196 + orbitYaw * 16, -78 + crouch * 20 * (1 - gallop) - spineArch * 0.2),
    frontPaw: { x: x + (lNF.pawX + 12) * scale * facing * fx, y: y + (lNF.pawY - 8 + boundY) * scale },
    groundY,
    airborne: clamp(-boundY / 36),
    pawContacts: [
      { x: x + (lFF.pawX + 10) * scale * facing * fx, y: groundY - 3, lift: lFF.lifted, isFar: true },
      { x: x + (lFH.pawX + 8) * scale * facing * fx, y: groundY - 3, lift: lFH.lifted, isFar: true },
      { x: x + (lNH.pawX + 8) * scale * facing * fx, y: groundY + 1, lift: lNH.lifted, isFar: false },
      { x: x + (lNF.pawX + 10) * scale * facing * fx, y: groundY + 1, lift: lNF.lifted, isFar: false },
    ],
  };
}

// Dual-layer grounded contact shadow directly hugging each planted paw!
export function drawPawShadowsStage4(ctx, pawContacts, scale = 1.32) {
  ctx.save();
  for (const p of pawContacts) {
    const k = Math.pow(Math.max(0, 1 - p.lift * 1.15), 1.35);
    if (k < 0.05) continue;
    const rxCast = (p.isFar ? 58 : 70) * scale * (0.74 + 0.26 * k);
    const ryCast = (p.isFar ? 10.5 : 13.5) * scale;
    ctx.fillStyle = `rgba(38, 19, 6, ${(0.38 * k).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(p.x + 15 * scale, p.y + 3 * scale, rxCast, ryCast, 0, 0, Math.PI * 2);
    ctx.fill();

    const rxCore = (p.isFar ? 44 : 54) * scale * (0.80 + 0.20 * k);
    const ryCore = (p.isFar ? 7.2 : 9.0) * scale;
    ctx.fillStyle = `rgba(20, 9, 3, ${(0.82 * k).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(p.x + 3 * scale, p.y + 0.5 * scale, rxCore, ryCore, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ==================== 1. SCULPTED POWERFUL FELINE MUSCLE PRIMITIVE ====================
// Asymmetric anatomical teardrop bellies + curved feathered tendons (zero cylinders, zero fillRect!)
function drawSculptedMuscle(ctx, x1, y1, x2, y2, opts = {}) {
  const {
    wTop = 32,
    wBot = 28,
    peakT = 0.40,
    curve = 0,
    t1 = 0.14,
    t2 = 0.14,
    heat = 0,
    castShadow = false,
    alpha = 1.0,
    isFar = false,
  } = opts;
  if (alpha <= 0.02) return;

  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  const wMax = Math.max(wTop, wBot);

  const p1 = clamp(peakT * 0.70, 0.14, 0.46);
  const p2 = clamp(peakT + (1 - peakT) * 0.46, 0.52, 0.86);

  // Staggered organic Pop + Lock when alpha is animating (0..1)
  const isPopping = alpha > 0.02 && alpha < 0.99;
  const visA = isPopping ? clamp(alpha / 0.30) : alpha;
  const popSc = isPopping ? lerp(0.54, 1.0, springOvershoot(alpha, 15.5, 5.8)) : 1.0;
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
    ctx.shadowBlur = 9;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 6;
    trace();
    ctx.fillStyle = "rgba(38, 10, 8, 0.34)";
    ctx.fill();
    ctx.restore();
  }

  // HYBRID 2+3 MATTE ANATOMICAL CRIMSON (Model 2 Bold Carmine Palette + Model 3 Layered Fascicle Sub-Bundles, ZERO Varnish!)
  const colMid = isFar ? "#7E1318" : (heat > 0.05 ? "#DC3626" : "#C81D25");
  const colDark = isFar ? "#42060A" : (heat > 0.05 ? "#7C1210" : "#620A10");
  const colHi = isFar ? "#9E2224" : (heat > 0.05 ? "#F26646" : "#E13C38");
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

  // Cel Band 2: Matte sunlit upper plane (NO white plastic/varnish rim!)
  ctx.fillStyle = colHi;
  ctx.beginPath();
  ctx.moveTo(-6, -wTop - Math.abs(curve) - 22);
  ctx.lineTo(len + 6, -wTop - Math.abs(curve) - 22);
  ctx.lineTo(len + 6, -wTop * 0.24 + curve * 0.4);
  ctx.bezierCurveTo(len * p2, -wTop * 0.42 + curve, len * p1, -wTop * 0.46 + curve, -6, -wTop * 0.24 + curve * 0.4);
  ctx.closePath();
  ctx.fill();

  // Model 3 Layered Fascicle Sub-Bundles (broad sculpted muscle fiber divisions!)
  if (!isFar && (wTop + wBot) > 26) {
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

  // Dense curved anatomical striations (Model 3 density + Model 2 crisp dark-groove pop!)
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

  // Feathered curved aponeurosis tendons (NO sharp rectangular boxes!)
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
  // Soft warm-mahogany interior linework + brief golden lock-in rim gleam during staggered snap!
  if (lockFlash > 0.04 && !isFar) {
    ctx.strokeStyle = `rgba(255, 236, 138, ${(lockFlash * 0.85).toFixed(3)})`;
    ctx.lineWidth = 4.6;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
  ctx.strokeStyle = isFar ? "#30100C" : INK;
  ctx.lineWidth = isFar ? 2.1 : 2.65;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();
}

// ==================== 2. SCULPTED BONE PRIMITIVE ====================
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
    ctx.moveTo(0, -r * 0.78);
    ctx.arc(0, -r * 0.30, r * 0.52, Math.PI * 1.1, Math.PI * 0.05, false);
    ctx.quadraticCurveTo(len * 0.5, -ht * 0.72, len - r * 0.18, -r * 0.66);
    ctx.arc(len, -r * 0.28, r * 0.48, Math.PI * 0.95, Math.PI * 0.1, false);
    ctx.arc(len, r * 0.28, r * 0.48, Math.PI * 1.9, Math.PI * 0.85, false);
    ctx.quadraticCurveTo(len * 0.5, ht * 0.82, r * 0.18, r * 0.66);
    ctx.arc(0, r * 0.30, r * 0.52, Math.PI * 0.05, Math.PI * 0.9, false);
    ctx.closePath();
  };
  if (!isFar) {
    // Model 2 crisp ivory bone + 2.5D Ambient Occlusion drop shadow
    ctx.save();
    ctx.shadowColor = "rgba(24, 6, 4, 0.36)";
    ctx.shadowBlur = 7;
    ctx.shadowOffsetX = 2.5;
    ctx.shadowOffsetY = 4.5;
    trace();
    ctx.fillStyle = "#F6EFE0";
    ctx.fill();
    ctx.restore();
  } else {
    trace();
    ctx.fillStyle = "#B4A288";
    ctx.fill();
  }
  ctx.save();
  trace();
  ctx.clip();
  ctx.fillStyle = isFar ? "#807058" : "#BEA986";
  ctx.fillRect(-r, ht * 0.12, len + r * 2, r * 2);
  if (!isFar) {
    ctx.fillStyle = "#FFFDF7";
    ctx.fillRect(-r, -r * 1.2, len + r * 2, r * 0.68);
    // Subtle sculpted joint-collar shading at bone condyles
    ctx.fillStyle = "rgba(120, 98, 70, 0.24)";
    ctx.beginPath(); ctx.ellipse(r * 0.45, 0, r * 0.24, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(len - r * 0.45, 0, r * 0.24, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  trace();
  ctx.strokeStyle = INK;
  ctx.lineWidth = isFar ? 2.2 : 2.65;
  ctx.stroke();
  ctx.restore();
}

// Clean ivory caudal vertebra bead (matches @howgodbuiltit crisp ivory tail beads — zero dark clumping!)
function drawCaudalBead(ctx, x1, y1, x2, y2, w) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  const r = Math.max(2.2, w * 0.48);
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(ang);
  ctx.fillStyle = "#EFE5CE";
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.4, Math.min(2.1, w * 0.22));
  ctx.beginPath();
  ctx.roundRect(0, -w * 0.5, len, w, r);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#B8A482";
  ctx.fillRect(0, w * 0.08, len, w * 0.5);
  ctx.fillStyle = "#FFFDF5";
  ctx.fillRect(0, -w * 0.5, len, w * 0.32);
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(0, -w * 0.5, len, w, r);
  ctx.stroke();
  ctx.restore();
}

// ==================== 3. NATIVE V4+ CEL-SHADED ANATOMICAL HEART ====================
// Centered symmetrically around (0,0) including vessels so it frames cleanly inside gold ring!
export function drawHeartV4Plus(ctx, cx, cy, scale = 1.0, pulse = 0) {
  if (scale <= 0.02) return;
  const sc = scale * (1 + pulse * 0.085);
  ctx.save();
  ctx.translate(cx, cy + 5 * sc); // optical center includes aortic arch!
  ctx.scale(sc, sc);
  ctx.rotate(0.18);

  const drawVessel = (traceFn, mid, dark, hi) => {
    traceFn();
    ctx.fillStyle = mid; ctx.fill();
    ctx.save(); traceFn(); ctx.clip();
    ctx.fillStyle = dark; ctx.fillRect(4, -72, 50, 120);
    ctx.fillStyle = hi; ctx.fillRect(-38, -72, 16, 120);
    ctx.restore();
    traceFn(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineJoin = "round"; ctx.stroke();
  };

  // Superior vena cava
  drawVessel(() => {
    ctx.beginPath();
    ctx.moveTo(-26, -12); ctx.lineTo(-26, -50);
    ctx.quadraticCurveTo(-18, -55, -10, -50);
    ctx.lineTo(-9, -10); ctx.closePath();
  }, "#4F789B", "#2F4E6B", "#86AECB");

  // Pulmonary artery branch
  drawVessel(() => {
    ctx.beginPath();
    ctx.moveTo(4, -20);
    ctx.quadraticCurveTo(20, -35, 39, -31);
    ctx.quadraticCurveTo(43, -22, 35, -16);
    ctx.quadraticCurveTo(20, -18, 12, -8);
    ctx.closePath();
  }, "#4F789B", "#2F4E6B", "#86AECB");

  // Aortic arch + 3 ascending stubs
  const traceAorta = () => {
    ctx.beginPath();
    ctx.moveTo(-13, -16);
    ctx.bezierCurveTo(-16, -54, 17, -58, 22, -22);
    ctx.lineTo(11, -14);
    ctx.bezierCurveTo(7, -36, -2, -36, -2, -12);
    ctx.closePath();
  };
  traceAorta(); ctx.fillStyle = "#C9352D"; ctx.fill();
  ctx.save(); traceAorta(); ctx.clip();
  ctx.fillStyle = "#7D1718"; ctx.fillRect(6, -60, 28, 56);
  ctx.fillStyle = "#F27B62"; ctx.fillRect(-20, -60, 16, 52);
  ctx.restore();
  traceAorta(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineJoin = "round"; ctx.stroke();

  for (const [bx, by, h] of [[-6, -46, 12], [2, -49, 13], [10, -45, 11]]) {
    ctx.fillStyle = "#C9352D"; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.roundRect(bx - 3.8, by - h, 7.6, h + 3, 3); ctx.fill(); ctx.stroke();
  }

  // Sculpted Ventricular Myocardium
  const traceBody = () => {
    ctx.beginPath();
    ctx.moveTo(-25, -22);
    ctx.bezierCurveTo(-45, -8, -41, 28, -7, 52);
    ctx.quadraticCurveTo(4, 60, 13, 50);
    ctx.bezierCurveTo(37, 28, 41, -6, 22, -22);
    ctx.bezierCurveTo(10, -32, -12, -30, -25, -22);
    ctx.closePath();
  };
  traceBody(); ctx.fillStyle = "#C8342B"; ctx.fill();

  ctx.save();
  traceBody(); ctx.clip();
  ctx.fillStyle = "#781517";
  ctx.beginPath();
  ctx.moveTo(13, -34);
  ctx.bezierCurveTo(17, 10, -2, 36, -26, 52);
  ctx.lineTo(52, 64); ctx.lineTo(52, -34); ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#EB715A";
  ctx.beginPath();
  ctx.moveTo(-46, -30); ctx.lineTo(6, -30);
  ctx.bezierCurveTo(-10, -10, -15, 10, -30, 32);
  ctx.lineTo(-46, 32); ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#FFD3B2"; ctx.lineWidth = 4.0; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-28, -14); ctx.quadraticCurveTo(-34, 4, -22, 22); ctx.stroke();

  ctx.fillStyle = "#9D2220"; ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-32, -13); ctx.quadraticCurveTo(-17, -4, -9, -15);
  ctx.quadraticCurveTo(-17, -26, -32, -13); ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.strokeStyle = "#3E6B90"; ctx.lineWidth = 3.0; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-4, -18); ctx.quadraticCurveTo(4, 10, 6, 42);
  ctx.moveTo(3, 8); ctx.quadraticCurveTo(15, 15, 22, 22);
  ctx.stroke();
  ctx.strokeStyle = "#F0624C"; ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-1, -16); ctx.quadraticCurveTo(7, 11, 8, 40);
  ctx.moveTo(4, 13); ctx.quadraticCurveTo(-8, 21, -15, 28);
  ctx.stroke();
  ctx.restore();

  traceBody();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.9; ctx.lineJoin = "round"; ctx.stroke();
  ctx.restore();
}

// ==================== 4. CEL-SHADED INTERNAL ORGANS ====================
function drawInternalOrgansCel(ctx, alpha = 1.0) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;

  // Trachea
  ctx.strokeStyle = INK; ctx.lineWidth = 17; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(212, -74); ctx.quadraticCurveTo(162, -46, 106, -24); ctx.stroke();
  ctx.strokeStyle = "#EFE4CD"; ctx.lineWidth = 12; ctx.stroke();
  ctx.strokeStyle = "#9C8868"; ctx.lineWidth = 2.2;
  for (let i = 0; i < 8; i++) {
    const u = i / 7;
    const tx = 204 - u * 90, ty = -68 + u * 40;
    ctx.beginPath(); ctx.moveTo(tx - 2, ty - 6); ctx.lineTo(tx + 2, ty + 6); ctx.stroke();
  }

  // Lungs
  const traceLung = () => {
    ctx.beginPath();
    ctx.moveTo(14, -68);
    ctx.bezierCurveTo(82, -80, 140, -38, 130, 22);
    ctx.bezierCurveTo(106, 60, 36, 56, -16, 36);
    ctx.bezierCurveTo(-38, 8, -28, -44, 14, -68);
    ctx.closePath();
  };
  traceLung(); ctx.fillStyle = "#DC7C7E"; ctx.fill();
  ctx.save(); traceLung(); ctx.clip();
  ctx.fillStyle = "#A24A50"; ctx.fillRect(-46, 10, 200, 74);
  ctx.fillStyle = "#F5B2B2"; ctx.beginPath(); ctx.ellipse(72, -42, 44, 14, 0.22, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  traceLung(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();

  // Diaphragm
  ctx.strokeStyle = INK; ctx.lineWidth = 13; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-20, -60); ctx.quadraticCurveTo(4, 16, -28, 76); ctx.stroke();
  ctx.strokeStyle = "#B43C36"; ctx.lineWidth = 8; ctx.stroke();

  // Liver
  ctx.beginPath(); ctx.ellipse(-52, 10, 38, 46, 0.22, 0, Math.PI * 2);
  ctx.fillStyle = "#7E1E22"; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = "#A83438"; ctx.beginPath(); ctx.ellipse(-62, -16, 30, 22, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.ellipse(-52, 10, 38, 46, 0.22, 0, Math.PI * 2); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();

  // Organic coiled stomach & digestive tract (cleaner curved loops — not stacked jellybeans!)
  ctx.save();
  const traceStomach = () => {
    ctx.beginPath();
    ctx.moveTo(-88, -36);
    ctx.bezierCurveTo(-116, -42, -148, -24, -142, 4);
    ctx.bezierCurveTo(-136, 22, -104, 24, -84, 8);
    ctx.bezierCurveTo(-74, -4, -74, -26, -88, -36);
    ctx.closePath();
  };
  traceStomach(); ctx.fillStyle = "#C57C6A"; ctx.fill();
  ctx.save(); traceStomach(); ctx.clip();
  ctx.fillStyle = "#914E40"; ctx.fillRect(-150, -2, 80, 36);
  ctx.fillStyle = "#E4A896"; ctx.beginPath(); ctx.ellipse(-116, -24, 22, 8, -0.15, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  traceStomach(); ctx.strokeStyle = INK; ctx.lineWidth = 2.3; ctx.stroke();

  // Coiled intestine tube tucked neatly behind stomach
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  const traceCoil = () => {
    ctx.beginPath();
    ctx.moveTo(-98, 22);
    ctx.bezierCurveTo(-124, 34, -158, 30, -168, 12);
    ctx.bezierCurveTo(-176, -8, -148, -12, -138, 8);
    ctx.bezierCurveTo(-128, 26, -156, 40, -184, 22);
  };
  ctx.strokeStyle = INK; ctx.lineWidth = 24; traceCoil(); ctx.stroke();
  ctx.strokeStyle = "#B67362"; ctx.lineWidth = 18.5; traceCoil(); ctx.stroke();
  ctx.strokeStyle = "#DDA290"; ctx.lineWidth = 6.5; traceCoil(); ctx.stroke();
  ctx.restore();

  ctx.restore();
}

// ==================== 5. GROUNDED ANATOMICAL PAW & POWERFUL LIMBS ====================
function drawPawAnat(ctx, wx, wy, px, py, pose = {}, muscleReveal = 1.0, isFar = false) {
  const { hasPads = 0, hasSheaths = 0, clawsOut = 0, toePitch = 0 } = pose;
  ctx.save();
  ctx.translate(wx, wy);
  ctx.rotate(toePitch);
  ctx.translate(-wx, -wy);

  const soleY = py;
  if (muscleReveal > 0.02) {
    ctx.save();
    ctx.globalAlpha *= muscleReveal;
    const tp = () => {
      ctx.beginPath();
      ctx.moveTo(wx - 22, wy - 5);
      ctx.quadraticCurveTo(px + 40, wy - 5, px + 44, soleY - 6);
      ctx.quadraticCurveTo(px + 34, soleY, px - 20, soleY);
      ctx.quadraticCurveTo(wx - 28, soleY - 4, wx - 22, wy - 5);
      ctx.closePath();
    };
    tp(); ctx.fillStyle = isFar ? "#7E221D" : "#BC3428"; ctx.fill();
    ctx.save(); tp(); ctx.clip();
    ctx.fillStyle = isFar ? "#4B1010" : "#761818"; ctx.fillRect(wx - 36, soleY - 10, 124, 18);
    if (!isFar) { ctx.fillStyle = "#EC7660"; ctx.fillRect(wx - 24, wy - 8, 90, 8); }
    ctx.restore();
    tp(); ctx.strokeStyle = INK; ctx.lineWidth = isFar ? 2.1 : 2.5; ctx.stroke();
    ctx.restore();
  }

  if (hasPads > 0.04) {
    ctx.save();
    ctx.globalAlpha *= clamp(hasPads);
    ctx.fillStyle = isFar ? "#A65E50" : "#EB8B76";
    ctx.strokeStyle = INK; ctx.lineWidth = 1.9;
    for (const [ox, rx, ry] of [[-12, 11, 5.2], [6, 13, 5.6], [24, 10, 4.8]]) {
      ctx.beginPath(); ctx.ellipse(px + ox, soleY - 4.5, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  for (let i = 0; i < 3; i++) {
    const ox = i * 11 - 6;
    const knX = px + ox + 4;
    const knY = soleY - 6;
    drawBone(ctx, wx + ox * 0.35, wy + 1, knX, knY, 7.2, 5.4, isFar);
    drawBone(ctx, knX, knY, knX + 16, soleY - 3.5, 6.2, 4.6, isFar);
  }

  const ext = hasSheaths > 0.05 ? clawsOut * 26 : 10;
  ctx.save();
  ctx.translate(px + 25 + ext * 0.62, soleY - 9);
  ctx.rotate(hasSheaths > 0.05 ? (1 - clawsOut) * -0.58 + 0.12 : 0.06);
  ctx.fillStyle = isFar ? "#B6AA92" : "#FBF5E8";
  ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-6, -5);
  ctx.quadraticCurveTo(16, -8, 28, 9);
  ctx.quadraticCurveTo(10, 3, -6, 5);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();

  if (hasSheaths > 0.04) {
    ctx.save();
    ctx.globalAlpha *= clamp(hasSheaths);
    ctx.fillStyle = isFar ? "#531512" : "#7D201C";
    ctx.strokeStyle = isFar ? "#9C7A3D" : "#E5B55C";
    ctx.lineWidth = 2.3;
    ctx.beginPath(); ctx.roundRect(px + 8, soleY - 17, 26, 16, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawLegAnat(ctx, leg, isFront, isFar, heat, pawOpts, mRev, pops = null) {
  const pUpper = pops ? (isFront ? pops.shoulder : pops.thigh) : mRev;
  const pLower = pops ? pops.limbs : mRev;
  ctx.save();
  if (isFront) {
    // POWERFUL sculpted predator forelimb musculature (shoulder pops in Stage 2, forearm/paw in Stage 6!)
    drawSculptedMuscle(ctx, leg.topX - 30, leg.topY - 72, leg.midX - 12, leg.midY + 6, {
      wTop: 58, wBot: 28, peakT: 0.35, curve: -18, t1: 0.14, t2: 0.14, heat, castShadow: true, alpha: pUpper, isFar,
    });
    drawSculptedMuscle(ctx, leg.topX + 8, leg.topY - 36, leg.midX + 14, leg.midY + 10, {
      wTop: 24, wBot: 40, peakT: 0.40, curve: 15, t1: 0.14, t2: 0.15, heat, alpha: pUpper, isFar,
    });
    drawSculptedMuscle(ctx, leg.midX - 8, leg.midY - 8, leg.wrX - 2, leg.wrY - 2, {
      wTop: 36, wBot: 20, peakT: 0.28, curve: -11, t1: 0.10, t2: 0.24, heat, alpha: pLower, isFar,
    });
    drawSculptedMuscle(ctx, leg.midX + 10, leg.midY + 4, leg.wrX + 6, leg.wrY - 2, {
      wTop: 15, wBot: 26, peakT: 0.30, curve: 9, t1: 0.12, t2: 0.22, heat, alpha: pLower, isFar,
    });

    drawBone(ctx, leg.topX + 2, leg.topY + 2, leg.midX, leg.midY, 19, 16, isFar);
    drawBone(ctx, leg.midX, leg.midY, leg.wrX, leg.wrY, 14.5, 11.5, isFar);
    drawPawAnat(ctx, leg.wrX, leg.wrY, leg.pawX, leg.pawY, { ...pawOpts, toePitch: leg.toePitch }, pLower, isFar);
  } else {
    // POWERHOUSE feline hindlimb haunch (thigh pops in Stage 5, calf/paw in Stage 6!)
    drawSculptedMuscle(ctx, leg.topX - 30, leg.topY - 52, leg.midX - 12, leg.midY + 12, {
      wTop: 74, wBot: 38, peakT: 0.35, curve: -24, t1: 0.13, t2: 0.16, heat, castShadow: true, alpha: pUpper, isFar,
    });
    drawSculptedMuscle(ctx, leg.topX + 10, leg.topY - 28, leg.midX + 26, leg.midY + 4, {
      wTop: 28, wBot: 52, peakT: 0.42, curve: 20, t1: 0.14, t2: 0.14, heat, alpha: pUpper, isFar,
    });
    drawSculptedMuscle(ctx, leg.midX - 10, leg.midY - 8, leg.wrX - 6, leg.wrY - 2, {
      wTop: 36, wBot: 20, peakT: 0.26, curve: -13, t1: 0.10, t2: 0.28, heat, alpha: pLower, isFar,
    });
    drawSculptedMuscle(ctx, leg.midX + 10, leg.midY + 6, leg.wrX + 5, leg.wrY - 2, {
      wTop: 15, wBot: 22, peakT: 0.28, curve: 8, t1: 0.12, t2: 0.24, heat, alpha: pLower, isFar,
    });

    drawBone(ctx, leg.topX, leg.topY, leg.midX, leg.midY, 20, 17, isFar);
    drawBone(ctx, leg.midX, leg.midY, leg.wrX, leg.wrY, 15, 12, isFar);
    drawPawAnat(ctx, leg.wrX, leg.wrY, leg.pawX, leg.pawY, { ...pawOpts, toePitch: leg.toePitch }, pLower, isFar);
  }
  ctx.restore();
}

// ==================== 6. SCULPTED FELINE SKULL & FULL NECK MUSCULATURE ====================
function drawSkull(ctx, x, y, pitch, jawOpen, heat, hasEye, mRev, neckAlpha = 1.0, eyeGlow = 0.0, larynxGlow = 0.0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(pitch);

  const nA = mRev * neckAlpha;
  // Full 3-bundle muscular predator neck (turns translucent when neckAlpha < 1 to reveal larynx!)
  drawSculptedMuscle(ctx, -118, 42, -16, 4, {
    wTop: 28, wBot: 28, peakT: 0.46, curve: 0, t1: 0.14, t2: 0.14, heat, alpha: nA,
  });
  drawSculptedMuscle(ctx, -124, 24, -12, -24, {
    wTop: 42, wBot: 24, peakT: 0.42, curve: -16, t1: 0.15, t2: 0.14, heat, castShadow: true, alpha: nA,
  });
  drawSculptedMuscle(ctx, -118, 86, -14, 22, {
    wTop: 24, wBot: 30, peakT: 0.46, curve: 12, t1: 0.14, t2: 0.15, heat, alpha: nA,
  });

  // Glowing square vocal-fold larynx highlight when neck muscles turn translucent!
  if (larynxGlow > 0.02) {
    ctx.save();
    ctx.globalAlpha = clamp(larynxGlow);
    const lg = ctx.createRadialGradient(-68, 52, 6, -68, 52, 46);
    lg.addColorStop(0, "rgba(253, 227, 70, 0.92)");
    lg.addColorStop(0.6, "rgba(253, 227, 70, 0.34)");
    lg.addColorStop(1, "rgba(253, 227, 70, 0)");
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(-68, 52, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#F5CA5C"; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(-84, 38, 32, 26, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // Mandible
  ctx.save();
  ctx.translate(-10, 26);
  ctx.rotate(jawOpen);
  const tm = () => {
    ctx.beginPath();
    ctx.moveTo(-30, -4); ctx.lineTo(76, 12);
    ctx.quadraticCurveTo(88, 22, 78, 34);
    ctx.quadraticCurveTo(56, 38, -18, 30);
    ctx.quadraticCurveTo(-38, 18, -30, -4);
    ctx.closePath();
  };
  tm(); ctx.fillStyle = "#EFE5CE"; ctx.fill();
  ctx.save(); tm(); ctx.clip(); ctx.fillStyle = "#B8A482"; ctx.fillRect(-42, 22, 140, 26); ctx.restore();
  tm(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = "#FFFDF6";
  ctx.beginPath(); ctx.moveTo(58, 10); ctx.quadraticCurveTo(64, -14, 70, -16); ctx.lineTo(74, 13); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();

  // Cranium
  const tc = () => {
    ctx.beginPath();
    ctx.moveTo(-58, 12);
    ctx.quadraticCurveTo(-66, -48, -14, -58);
    ctx.quadraticCurveTo(32, -62, 60, -28);
    ctx.lineTo(90, -12);
    ctx.quadraticCurveTo(100, 8, 86, 26);
    ctx.lineTo(18, 24);
    ctx.lineTo(-46, 32);
    ctx.closePath();
  };
  tc(); ctx.fillStyle = "#EFE5CE"; ctx.fill();
  ctx.save(); tc(); ctx.clip();
  ctx.fillStyle = "#B8A482"; ctx.fillRect(-80, 10, 200, 34);
  ctx.fillStyle = "#FFFDF5"; ctx.beginPath(); ctx.ellipse(6, -48, 72, 18, 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  tc(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();

  ctx.strokeStyle = "#FFF4CC"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-26, -52); ctx.quadraticCurveTo(24, -56, 56, -26); ctx.stroke();

  ctx.fillStyle = "#FFFDF7";
  ctx.beginPath(); ctx.moveTo(64, 18); ctx.quadraticCurveTo(68, 42, 74, 54); ctx.lineTo(82, 18); ctx.closePath();
  ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();

  // Sculpted Masseter jaw muscle
  drawSculptedMuscle(ctx, -34, 4, 28, 20, {
    wTop: 22, wBot: 24, peakT: 0.45, curve: 5, t1: 0.15, t2: 0.15, heat, castShadow: true, alpha: mRev,
  });

  // Shaded empty eye socket
  ctx.fillStyle = "#22100A"; ctx.beginPath(); ctx.ellipse(24, -20, 19, 13.5, -0.18, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = "#3E2014"; ctx.beginPath(); ctx.ellipse(28, -14, 16, 10, -0.18, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(24, -20, 19, 13.5, -0.18, 0, Math.PI * 2); ctx.stroke();

  if (hasEye) {
    if (eyeGlow > 0.02) {
      ctx.save();
      const gl = ctx.createRadialGradient(26, -20, 3, 26, -20, 34);
      gl.addColorStop(0, `rgba(253, 227, 70, ${(0.88 * eyeGlow).toFixed(3)})`);
      gl.addColorStop(0.55, `rgba(110, 232, 218, ${(0.34 * eyeGlow).toFixed(3)})`);
      gl.addColorStop(1, "rgba(110, 232, 218, 0)");
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(26, -20, 34, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    const eg = ctx.createRadialGradient(28, -22, 2, 26, -20, 11);
    eg.addColorStop(0, "#FFE474"); eg.addColorStop(0.65, "#C87A18"); eg.addColorStop(1, "#441E04");
    ctx.fillStyle = eg; ctx.beginPath(); ctx.ellipse(26, -20, 10, 8.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#100804"; ctx.beginPath(); ctx.ellipse(28, -20, 3.2, 6.0, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.arc(30, -23, 2.0, 0, Math.PI * 2); ctx.fill();
  }

  ctx.fillStyle = "#3A2015"; ctx.beginPath(); ctx.ellipse(85, -2, 8.5, 11.5, 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ==================== 7. MAJESTIC WILD PANTHERA LEO COAT (PASS 2 REFINED!) ====================
// Unified organic body+limbs silhouette (ZERO vertical shoulder/hip seam cuts, ZERO floating flank spots!),
// true feline curved hock/elbow anatomy, painterly cel-layered swept mane, regal head, tapered tail tuft!
function drawWildTail(ctx, spineArch, sway, tDrop) {
  const p0 = { x: -214, y: -62 - spineArch * 0.2 };
  const p1 = { x: -292, y: -12 - spineArch * 0.35 };
  const p2 = { x: -344, y: tDrop + sway };
  const p3 = { x: -414, y: tDrop * 0.44 + sway * 0.92 };
  const evalBez = (u) => {
    const m = 1 - u;
    return {
      x: m*m*m*p0.x + 3*m*m*u*p1.x + 3*m*u*u*p2.x + u*u*u*p3.x,
      y: m*m*m*p0.y + 3*m*m*u*p1.y + 3*m*u*u*p2.y + u*u*u*p3.y,
    };
  };
  const N = 16;
  const pts = [], topPts = [], botPts = [];
  for (let i = 0; i <= N; i++) pts.push(evalBez(i / N));
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(N, i + 1)];
    const tx = next.x - prev.x, ty = next.y - prev.y;
    const tl = Math.hypot(tx, ty) || 1;
    const nx = ty / tl, ny = -tx / tl;
    const halfW = lerp(16, 6.2, Math.pow(u, 0.72));
    topPts.push({ x: pts[i].x + nx * halfW, y: pts[i].y + ny * halfW });
    botPts.push({ x: pts[i].x - nx * halfW, y: pts[i].y - ny * halfW });
  }

  const traceTail = () => {
    ctx.beginPath();
    ctx.moveTo(topPts[0].x, topPts[0].y);
    for (let i = 1; i <= N; i++) ctx.lineTo(topPts[i].x, topPts[i].y);
    for (let i = N; i >= 0; i--) ctx.lineTo(botPts[i].x, botPts[i].y);
    ctx.closePath();
  };

  ctx.save();
  traceTail();
  ctx.fillStyle = "#C68B3F";
  ctx.fill();

  ctx.save(); traceTail(); ctx.clip();
  ctx.strokeStyle = "#7D4C1D"; ctx.lineWidth = 14; ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    if (i === 0) ctx.moveTo(botPts[i].x, botPts[i].y + 2);
    else ctx.lineTo(botPts[i].x, botPts[i].y + 2);
  }
  ctx.stroke();
  ctx.strokeStyle = "#F7D996"; ctx.lineWidth = 3.8;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    if (i === 0) ctx.moveTo(topPts[i].x, topPts[i].y + 1);
    else ctx.lineTo(topPts[i].x, topPts[i].y + 1);
  }
  ctx.stroke();
  ctx.restore();

  traceTail();
  ctx.strokeStyle = INK; ctx.lineWidth = 3.0; ctx.lineJoin = "round"; ctx.stroke();

  const tip = pts[N], pre = pts[N - 1];
  const tipAng = Math.atan2(tip.y - pre.y, tip.x - pre.x);
  ctx.translate(tip.x, tip.y);
  ctx.rotate(tipAng);
  const traceTuft = () => {
    ctx.beginPath();
    ctx.moveTo(-8, -5);
    ctx.bezierCurveTo(6, -18, 28, -16, 44, -4);
    ctx.lineTo(56, 0);
    ctx.lineTo(40, 8);
    ctx.bezierCurveTo(24, 18, 4, 16, -8, 6);
    ctx.closePath();
  };
  traceTuft(); ctx.fillStyle = "#2A1409"; ctx.fill();
  ctx.save(); traceTuft(); ctx.clip();
  ctx.fillStyle = "#5B2F14";
  ctx.beginPath(); ctx.ellipse(16, -8, 22, 6, 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  traceTuft(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineJoin = "round"; ctx.stroke();
  ctx.restore();
}

// Helper: traces true curved feline limb silhouette (distinct muscular elbow / curved stifle + hock!)
function traceFelineLimbPath(ctx, leg, isFront) {
  const soleY = leg.pawY;
  ctx.beginPath();
  if (isFront) {
    // Broad shoulder/triceps -> distinct angled elbow -> thick muscular forearm -> flared lion paw
    ctx.moveTo(leg.topX - 64, leg.topY - 70);
    ctx.bezierCurveTo(leg.topX + 46, leg.topY - 78, leg.topX + 78, leg.topY - 8, leg.midX + 54, leg.midY + 6);
    ctx.bezierCurveTo(leg.midX + 44, leg.midY + 42, leg.wrX + 38, leg.wrY - 12, leg.wrX + 36, leg.wrY + 4);
    ctx.bezierCurveTo(leg.pawX + 58, soleY - 15, leg.pawX + 58, soleY, leg.pawX + 40, soleY);
    ctx.lineTo(leg.pawX - 36, soleY);
    ctx.bezierCurveTo(leg.wrX - 44, soleY, leg.wrX - 42, soleY - 14, leg.wrX - 32, leg.wrY - 4);
    // Curved forearm back rising into distinct feline elbow bulge!
    ctx.bezierCurveTo(leg.midX - 42, leg.midY + 34, leg.midX - 66, leg.midY + 8, leg.midX - 60, leg.midY - 24);
    ctx.bezierCurveTo(leg.topX - 80, leg.topY + 14, leg.topX - 78, leg.topY - 38, leg.topX - 64, leg.topY - 70);
    ctx.closePath();
  } else {
    // Massive muscular haunch -> curved forward knee (stifle) -> sweeping S-curve calf & crisp feline HOCK heel!
    const kneeX = lerp(leg.topX, leg.midX, 0.48) + 64;
    const kneeY = lerp(leg.topY, leg.midY, 0.48) + 14;
    const hockX = leg.midX - 46;
    const hockY = leg.midY + 18;
    ctx.moveTo(leg.topX - 62, leg.topY - 76);
    ctx.bezierCurveTo(leg.topX + 54, leg.topY - 86, leg.topX + 94, leg.topY - 6, kneeX + 20, kneeY);
    // Forward thigh tapers smoothly into athletic shin
    ctx.bezierCurveTo(kneeX + 6, kneeY + 34, leg.wrX + 36, leg.wrY - 22, leg.wrX + 34, leg.wrY + 4);
    // Heavy broad hind paw flush with soleY
    ctx.bezierCurveTo(leg.pawX + 52, soleY - 14, leg.pawX + 52, soleY, leg.pawX + 34, soleY);
    ctx.lineTo(leg.pawX - 30, soleY);
    ctx.bezierCurveTo(leg.wrX - 38, soleY, leg.wrX - 38, soleY - 12, leg.wrX - 30, leg.wrY - 4);
    // Crisp feline hock heel (calcaneus notch) sweeping up with butter-smooth C1 rump continuity!
    ctx.bezierCurveTo(leg.wrX - 40, leg.wrY - 38, hockX - 10, hockY + 18, hockX - 12, hockY - 6);
    ctx.bezierCurveTo(hockX - 18, hockY - 36, leg.topX - 96, leg.topY - 12, leg.topX - 62, leg.topY - 76);
    ctx.closePath();
  }
}

function drawWildLeg(ctx, leg, isFront, isFar) {
  const soleY = leg.pawY;
  const baseFill = isFar ? "#915E28" : "#CF9446";
  const shFill = isFar ? "#5E3713" : "#976025";
  const deepFill = isFar ? "#44260B" : "#6D3E16";
  const hiFill = isFar ? "#A77236" : "#E5B464";

  ctx.save();
  traceFelineLimbPath(ctx, leg, isFront);
  ctx.fillStyle = baseFill;
  ctx.fill();

  ctx.save();
  traceFelineLimbPath(ctx, leg, isFront);
  ctx.clip();

  // Cast shadow from body onto top of far legs (HUGE 3D depth boost!)
  if (isFar) {
    ctx.fillStyle = "rgba(48, 24, 6, 0.62)";
    ctx.fillRect(leg.topX - 110, leg.topY - 100, 230, 128);
  }

  // Smooth anatomical shadow plane along inner/right edge of limb (curved, NOT a vertical stripe!)
  ctx.fillStyle = shFill;
  ctx.beginPath();
  if (isFront) {
    ctx.moveTo(leg.topX + 18, leg.topY - 80);
    ctx.bezierCurveTo(leg.topX + 34, leg.topY + 12, leg.midX + 16, leg.midY + 12, leg.wrX + 10, leg.wrY + 2);
    ctx.lineTo(leg.pawX + 64, soleY + 8);
    ctx.lineTo(leg.topX + 104, leg.topY - 80);
    ctx.closePath();
  } else {
    ctx.moveTo(leg.topX + 26, leg.topY - 80);
    ctx.bezierCurveTo(leg.topX + 46, leg.topY + 18, leg.midX + 26, leg.midY + 18, leg.wrX + 12, leg.wrY + 4);
    ctx.lineTo(leg.pawX + 60, soleY + 8);
    ctx.lineTo(leg.topX + 130, leg.topY - 80);
    ctx.closePath();
  }
  ctx.fill();

  // Subtle curved muscular calf / elbow shadow accent on near legs
  if (!isFar) {
    ctx.fillStyle = hiFill;
    ctx.beginPath();
    if (!isFront) {
      ctx.moveTo(leg.topX - 90, leg.topY - 68);
      ctx.bezierCurveTo(leg.topX - 12, leg.topY - 32, leg.midX - 20, leg.midY - 8, leg.wrX - 18, leg.wrY - 10);
      ctx.lineTo(leg.wrX - 58, leg.wrY);
      ctx.lineTo(leg.topX - 106, leg.topY - 20);
      ctx.closePath();
    } else {
      ctx.moveTo(leg.topX - 78, leg.topY - 40);
      ctx.bezierCurveTo(leg.topX - 18, leg.topY - 10, leg.midX - 20, leg.midY + 4, leg.wrX - 12, leg.wrY - 4);
      ctx.lineTo(leg.wrX - 52, leg.wrY);
      ctx.lineTo(leg.topX - 94, leg.topY - 20);
      ctx.closePath();
    }
    ctx.fill();

    // Thin warm sunlight rim stroke strictly hugging left/sunlit outer edge!
    ctx.strokeStyle = "rgba(255, 240, 188, 0.72)";
    ctx.lineWidth = 4.2; ctx.lineCap = "round";
    ctx.beginPath();
    if (!isFront) {
      ctx.moveTo(leg.topX - 66, leg.topY - 56);
      ctx.bezierCurveTo(leg.topX - 88, leg.topY + 12, leg.midX - 54, leg.midY - 6, leg.midX - 52, leg.midY + 16);
    } else {
      ctx.moveTo(leg.midX - 56, leg.midY - 12);
      ctx.bezierCurveTo(leg.midX - 54, leg.midY + 16, leg.wrX - 34, leg.wrY - 12, leg.wrX - 30, leg.wrY - 2);
    }
    ctx.stroke();
  }

  // Deep paw underside occlusion right at ground contact
  ctx.fillStyle = deepFill;
  ctx.fillRect(leg.pawX - 66, soleY - 11, 134, 16);
  ctx.restore();

  // Outer silhouette ink ONLY — open where upper leg flows seamlessly into torso/mane!
  ctx.strokeStyle = INK;
  ctx.lineWidth = isFar ? 2.8 : 3.2;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  if (isFar) {
    traceFelineLimbPath(ctx, leg, isFront);
  } else if (isFront) {
    // Front edge emerges cleanly below mane; rear edge stops cleanly at elbow armpit (NO vertical cut into torso!)
    ctx.moveTo(leg.topX + 54, leg.topY + 26);
    ctx.bezierCurveTo(leg.midX + 44, leg.midY + 42, leg.wrX + 38, leg.wrY - 12, leg.wrX + 36, leg.wrY + 4);
    ctx.bezierCurveTo(leg.pawX + 58, soleY - 15, leg.pawX + 58, soleY, leg.pawX + 40, soleY);
    ctx.lineTo(leg.pawX - 36, soleY);
    ctx.bezierCurveTo(leg.wrX - 44, soleY, leg.wrX - 42, soleY - 14, leg.wrX - 32, leg.wrY - 4);
    ctx.bezierCurveTo(leg.midX - 42, leg.midY + 34, leg.midX - 66, leg.midY + 8, leg.midX - 60, leg.midY - 24);
    ctx.quadraticCurveTo(leg.midX - 58, leg.midY - 48, leg.topX - 58, leg.topY + 62);
  } else {
    const kneeX = lerp(leg.topX, leg.midX, 0.48) + 64;
    const kneeY = lerp(leg.topY, leg.midY, 0.48) + 14;
    const hockX = leg.midX - 46;
    const hockY = leg.midY + 18;
    // Front groin crease curves gently into knee -> shin -> paw -> hock -> smooth C1 rump!
    ctx.moveTo(kneeX + 20, kneeY);
    ctx.bezierCurveTo(kneeX + 6, kneeY + 34, leg.wrX + 36, leg.wrY - 22, leg.wrX + 34, leg.wrY + 4);
    ctx.bezierCurveTo(leg.pawX + 52, soleY - 14, leg.pawX + 52, soleY, leg.pawX + 34, soleY);
    ctx.lineTo(leg.pawX - 30, soleY);
    ctx.bezierCurveTo(leg.wrX - 38, soleY, leg.wrX - 38, soleY - 12, leg.wrX - 30, leg.wrY - 4);
    ctx.bezierCurveTo(leg.wrX - 40, leg.wrY - 38, hockX - 10, hockY + 18, hockX - 12, hockY - 6);
    ctx.bezierCurveTo(hockX - 18, hockY - 36, leg.topX - 96, leg.topY - 12, leg.topX - 62, leg.topY - 76);
  }
  ctx.stroke();

  // Paw toe dividers
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineCap = "round";
  for (const tx of [16, 31]) {
    ctx.beginPath();
    ctx.moveTo(leg.pawX + tx, soleY - 12);
    ctx.quadraticCurveTo(leg.pawX + tx + 3, soleY - 4, leg.pawX + tx + 1, soleY - 1);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRealisticLion(ctx, legs, opts) {
  const {
    gallop = 0, gallopPhase = 0, tailPhase = 0, headPitch = 0, jawOpen = 0.08, orbitYaw = 0,
    breath = 0, blink = 0, earTwitch = 0, maneWind = 0,
  } = opts;
  const spineArch = opts.spineArch !== undefined && opts.spineArch !== null ? opts.spineArch : Math.cos(gallopPhase) * 20 * gallop;
  // +15% clearer breathing chest heave for phone-screen visibility!
  const breathY = -breath * 3.8 * (1 - gallop * 0.6);
  const sway = Math.sin(tailPhase) * (24 + gallop * 22);
  const tDrop = gallop > 0.2 ? 12 : 98;

  // 1) Tapered wild tail with pointed dark tuft
  drawWildTail(ctx, spineArch, sway, tDrop);

  // 2) Far legs (with torso cast shadow for 3D depth)
  drawWildLeg(ctx, legs.farF, true, true);
  drawWildLeg(ctx, legs.farH, false, true);

  // 3) Massive Muscular Torso seamlessly uniting rump -> back -> barrel chest -> athletic flank
  const hipX = legs.nearH.topX, hipY = legs.nearH.topY;
  const kneeX = lerp(legs.nearH.topX, legs.nearH.midX, 0.48) + 64;
  const kneeY = lerp(legs.nearH.topY, legs.nearH.midY, 0.48) + 14;

  const traceTorso = () => {
    ctx.beginPath();
    ctx.moveTo(hipX - 62, hipY - 76);
    // Butter-smooth C1 arched muscular back with clear living chest-breath heave!
    ctx.bezierCurveTo(hipX - 28, hipY - 134 - spineArch * 0.6 + breathY * 0.4, -42, -140 - spineArch + breathY * 0.9, 68, -150 - spineArch * 0.6 + breathY * 1.1);
    ctx.bezierCurveTo(132, -156 + breathY, 188, -152 + breathY * 0.8, 224, -126 + breathY * 0.7);
    ctx.bezierCurveTo(252, -84, 232, 34, 152, 108 - breathY * 0.65);
    ctx.bezierCurveTo(96, 120 - breathY * 0.75, 12, 106 - spineArch * 0.35 - breathY * 0.45, -72, 82 - spineArch * 0.3);
    ctx.bezierCurveTo(-110, 72, kneeX + 26, kneeY + 12, kneeX + 20, kneeY);
    ctx.lineTo(hipX - 40, hipY + 42);
    ctx.bezierCurveTo(hipX - 88, hipY + 12, hipX - 88, hipY - 36, hipX - 62, hipY - 76);
    ctx.closePath();
  };

  traceTorso();
  ctx.fillStyle = "#CF9446";
  ctx.fill();

  ctx.save();
  traceTorso();
  ctx.clip();

  // Smooth curved sunlit upper back plane (follows feline spine & rump volume!)
  ctx.fillStyle = "#E5B464";
  ctx.beginPath();
  ctx.moveTo(-270, -172); ctx.lineTo(240, -172); ctx.lineTo(240, -76);
  ctx.bezierCurveTo(120, -90, -28, -82, -170, -56);
  ctx.bezierCurveTo(-215, -48, -245, -36, -270, -22);
  ctx.closePath();
  ctx.fill();

  // Sculpted lower barrel & curved flank cel-shadow plane (organic contour — NO floating spot!)
  ctx.fillStyle = "#976025";
  ctx.beginPath();
  ctx.moveTo(-250, 26);
  ctx.bezierCurveTo(-125, 38 - spineArch * 0.3, -45, 22, 48, 44);
  ctx.bezierCurveTo(116, 58, 182, 54, 240, 32);
  ctx.lineTo(255, 165); ctx.lineTo(-270, 165); ctx.closePath();
  ctx.fill();

  // Creamy sunlit-bounce underbelly strip cleanly terminating behind elbow armpit (x <= 120!)
  ctx.fillStyle = "#EBD6AE";
  ctx.beginPath();
  ctx.moveTo(-108, 70 - spineArch * 0.3);
  ctx.bezierCurveTo(-18, 92, 68, 106, 118, 104);
  ctx.lineTo(118, 142); ctx.lineTo(-130, 134); ctx.closePath();
  ctx.fill();

  // Cast shadow from heavy mane onto front shoulder & upper chest
  ctx.fillStyle = "rgba(68, 34, 10, 0.56)";
  ctx.beginPath();
  ctx.ellipse(166, -24, 72, 128, 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Crisp narrow warm directional rim light along EXACT upper back contour
  ctx.strokeStyle = "#FFF0BA";
  ctx.lineWidth = 6.2; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(hipX - 50, hipY - 76);
  ctx.bezierCurveTo(hipX - 24, hipY - 131 - spineArch * 0.6, -38, -137 - spineArch, 70, -147 - spineArch * 0.6);
  ctx.quadraticCurveTo(126, -151, 162, -147);
  ctx.stroke();

  ctx.restore();

  // Outer torso top + belly outline (seamlessly meets limbs with ZERO gaps or corner triangles!)
  ctx.strokeStyle = INK; ctx.lineWidth = 3.2; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(hipX - 62, hipY - 76);
  ctx.bezierCurveTo(hipX - 28, hipY - 134 - spineArch * 0.6, -42, -140 - spineArch, 68, -150 - spineArch * 0.6);
  ctx.bezierCurveTo(132, -156, 188, -152, 224, -126);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(legs.nearF.topX - 52, legs.nearF.topY + 96);
  ctx.bezierCurveTo(42, 112 - spineArch * 0.3, -24, 96 - spineArch * 0.3, -72, 82 - spineArch * 0.3);
  ctx.bezierCurveTo(-110, 72, kneeX + 26, kneeY + 12, kneeX + 20, kneeY);
  ctx.stroke();

  // 4) Near legs (drawn organically onto torso with ZERO vertical cut-out lines!)
  drawWildLeg(ctx, legs.nearH, false, false);
  drawWildLeg(ctx, legs.nearF, true, false);

  // Seamless shoulder & hip hide blend (damps gently on extreme gallop crouch so it never glows!)
  ctx.save();
  const hpA = 0.94 * (1 - gallop * 0.62);
  const hpG = ctx.createRadialGradient(hipX - 6, hipY - 22, 14, hipX - 6, hipY - 22, 92);
  hpG.addColorStop(0, `rgba(207, 148, 70, ${hpA.toFixed(3)})`);
  hpG.addColorStop(0.58, `rgba(207, 148, 70, ${(hpA * 0.56).toFixed(3)})`);
  hpG.addColorStop(1, "rgba(207, 148, 70, 0)");
  ctx.fillStyle = hpG;
  ctx.beginPath(); ctx.arc(hipX - 6, hipY - 22, 92, 0, Math.PI * 2); ctx.fill();

  const shA = 0.92 * (1 - gallop * 0.50);
  const shG = ctx.createRadialGradient(legs.nearF.topX - 10, legs.nearF.topY + 14, 14, legs.nearF.topX - 10, legs.nearF.topY + 14, 84);
  shG.addColorStop(0, `rgba(207, 148, 70, ${shA.toFixed(3)})`);
  shG.addColorStop(0.55, `rgba(207, 148, 70, ${(shA * 0.55).toFixed(3)})`);
  shG.addColorStop(1, "rgba(207, 148, 70, 0)");
  ctx.fillStyle = shG;
  ctx.beginPath(); ctx.arc(legs.nearF.topX - 10, legs.nearF.topY + 14, 84, 0, Math.PI * 2); ctx.fill();

  // Short subtle groin flank crease (curves smoothly from belly into thigh — NO lone thigh line!)
  ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(kneeX + 22, kneeY - 12);
  ctx.quadraticCurveTo(kneeX + 18, kneeY + 4, kneeX + 14, kneeY + 18);
  ctx.stroke();
  ctx.restore();

  // 5) PAINTERLY CEL-LAYERED WILD MANE with +15% clearer living wind follow-through & breathing!
  const mx = 198 + orbitYaw * 18, my = -102 + breathY * 0.85;
  const mw = maneWind * (8.2 + gallop * 8.5);
  const traceOuterMane = () => {
    ctx.beginPath();
    ctx.moveTo(mx + 72, my - 118);
    ctx.bezierCurveTo(mx + 22, my - 158, mx - 30, my - 144, mx - 68, my - 114);
    ctx.quadraticCurveTo(mx - 98 - mw * 0.4, my - 106, mx - 114 - mw * 0.6, my - 72);
    ctx.lineTo(mx - 134 - mw, my - 58 + mw * 0.25);
    ctx.quadraticCurveTo(mx - 120 - mw * 0.5, my - 28, mx - 126 - mw * 0.7, my + 4);
    ctx.lineTo(mx - 144 - mw * 1.1, my + 24 + mw * 0.35);
    ctx.quadraticCurveTo(mx - 118 - mw * 0.5, my + 56, mx - 108 - mw * 0.7, my + 84);
    ctx.lineTo(mx - 122 - mw, my + 108 + mw * 0.3);
    ctx.quadraticCurveTo(mx - 88 - mw * 0.4, my + 128, mx - 68 - mw * 0.5, my + 158);
    ctx.bezierCurveTo(mx - 38 - mw * 0.3, my + 196, mx - 6 - mw * 0.4, my + 222, mx + 22 - mw * 0.3, my + 216);
    ctx.quadraticCurveTo(mx + 38, my + 196, mx + 44, my + 178);
    ctx.lineTo(mx + 64, my + 192);
    ctx.bezierCurveTo(mx + 96, my + 154, mx + 114, my + 106, mx + 122, my + 52);
    ctx.bezierCurveTo(mx + 132, my - 14, mx + 122, my - 80, mx + 72, my - 118);
    ctx.closePath();
  };

  traceOuterMane();
  const outerMg = ctx.createLinearGradient(mx - 70, my - 145, mx + 70, my + 220);
  outerMg.addColorStop(0, "#4E2710");
  outerMg.addColorStop(0.45, "#2F1508");
  outerMg.addColorStop(1, "#190A03");
  ctx.fillStyle = outerMg;
  ctx.fill();

  ctx.save();
  traceOuterMane();
  ctx.clip();

  // Sculpted overlapping hair-mass cel tiers (organic broad tapered locks, NOT narrow lines!)
  const celLocks = [
    // Deep mahogany mid-layer sweeping back with gravity
    { pts: [[mx+58, my-122], [mx-16, my-130], [mx-94, my-76], [mx-36, my-74], [mx+36, my-84]], col: "#6D3A18" },
    { pts: [[mx+36, my-92], [mx-36, my-88], [mx-118, my-18], [mx-48, my-14], [mx+22, my-42]], col: "#5D3013" },
    { pts: [[mx+24, my-48], [mx-46, my-32], [mx-122, my+44], [mx-52, my+54], [mx+20, my+6]], col: "#4B250E" },
    { pts: [[mx+30, my+2], [mx-34, my+40], [mx-96, my+126], [mx-28, my+124], [mx+36, my+56]], col: "#3F1E0A" },
    { pts: [[mx+62, my+14], [mx+12, my+82], [mx-16, my+182], [mx+34, my+156], [mx+78, my+78]], col: "#421F0B" },
    { pts: [[mx+88, my+6], [mx+64, my+88], [mx+46, my+170], [mx+84, my+134], [mx+106, my+54]], col: "#361808" },
    // Sunlit warm tawny-ochre crown locks along upper sun-facing crest!
    { pts: [[mx+68, my-118], [mx+14, my-144], [mx-62, my-108], [mx-12, my-108], [mx+48, my-94]], col: "#B27230" },
    { pts: [[mx+20, my-106], [mx-34, my-104], [mx-92, my-56], [mx-46, my-62], [mx+12, my-78]], col: "#925822" },
    // Warm chestnut-gold face ruff bridging seamlessly around cheeks & ears
    { pts: [[mx+62, my-92], [mx+16, my-78], [mx-26, my-20], [mx+6, my+46], [mx+74, my+28]], col: "#8C5220" },
  ];
  for (const lk of celLocks) {
    const p = lk.pts;
    ctx.fillStyle = lk.col;
    ctx.beginPath();
    ctx.moveTo(p[0][0], p[0][1]);
    ctx.quadraticCurveTo(p[1][0], p[1][1], p[2][0], p[2][1]);
    ctx.quadraticCurveTo(p[3][0], p[3][1], p[4][0], p[4][1]);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle tapered dark separations between major hair tiers (crisp cel accent, thin & refined!)
  ctx.strokeStyle = "rgba(24, 9, 3, 0.72)";
  ctx.lineWidth = 2.8; ctx.lineCap = "round";
  for (const [x0, y0, cx1, cy1, x2, y2] of [
    [mx + 22, my - 98, mx - 38, my - 88, mx - 96, my - 42],
    [mx + 2, my - 46, mx - 54, my - 22, mx - 108, my + 34],
    [mx + 12, my + 12, mx - 42, my + 48, mx - 84, my + 114],
    [mx + 48, my + 24, mx + 8, my + 92, mx - 14, my + 174],
  ]) {
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx1, cy1, x2, y2); ctx.stroke();
  }

  // Crisp sunlit golden edge rim along top-left wind-swept mane crown!
  ctx.strokeStyle = "#F5CB78"; ctx.lineWidth = 4.6; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(mx + 62, my - 122);
  ctx.bezierCurveTo(mx + 18, my - 154, mx - 28, my - 140, mx - 64, my - 112);
  ctx.stroke();

  ctx.restore();

  traceOuterMane();
  ctx.strokeStyle = INK; ctx.lineWidth = 3.2; ctx.lineJoin = "round"; ctx.stroke();

  // 6) REGAL WILD PANTHERA LEO HEAD with living ear twitch & natural blink!
  ctx.save();
  ctx.translate(274 + orbitYaw * 24, -138 + breathY * 0.9);
  ctx.scale(1.10, 1.10);
  ctx.rotate(headPitch);

  // Wild ear with subtle alert earTwitch pivot!
  ctx.save();
  ctx.translate(-22, -52);
  ctx.rotate(earTwitch);
  ctx.translate(22, 52);
  ctx.fillStyle = "#241108"; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-40, -50); ctx.quadraticCurveTo(-46, -84, -18, -82);
  ctx.quadraticCurveTo(0, -78, -2, -50); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#C68C42";
  ctx.beginPath(); ctx.ellipse(-22, -62, 12, 11, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#5B3318";
  ctx.beginPath(); ctx.ellipse(-20, -61, 6.2, 5.8, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  const traceHead = () => {
    ctx.beginPath();
    ctx.moveTo(-54, -26);
    ctx.quadraticCurveTo(-34, -68, 14, -64);       // heavy brow ridge
    ctx.lineTo(56, -44);                           // straight Roman feline nasal bridge
    ctx.lineTo(94, -22);                           // broad nose top
    ctx.quadraticCurveTo(108, -6, 102, 18);        // strong squared muzzle
    ctx.quadraticCurveTo(96, 32, 80, 35);
    ctx.lineTo(72, 50 + jawOpen * 26);             // powerful firm jaw/chin!
    ctx.quadraticCurveTo(38, 58 + jawOpen * 16, 2, 48);
    ctx.quadraticCurveTo(-44, 40, -58, 8);
    ctx.quadraticCurveTo(-62, -10, -54, -26);
    ctx.closePath();
  };

  traceHead();
  ctx.fillStyle = "#D49A4C";
  ctx.fill();

  ctx.save();
  traceHead();
  ctx.clip();

  // Sunlit forehead & nose bridge plane
  ctx.fillStyle = "#ECC076";
  ctx.beginPath();
  ctx.moveTo(-46, -72); ctx.lineTo(108, -28); ctx.lineTo(96, -6);
  ctx.lineTo(36, -26); ctx.lineTo(-42, -32); ctx.closePath();
  ctx.fill();

  // Sculpted cheekbone & lower jaw cel shadow
  ctx.fillStyle = "#955E24";
  ctx.beginPath();
  ctx.moveTo(-64, 4);
  ctx.quadraticCurveTo(-4, 20, 86, 25);
  ctx.lineTo(96, 78); ctx.lineTo(-68, 72); ctx.closePath();
  ctx.fill();

  // Subtle cheekbone shadow hollow
  ctx.fillStyle = "rgba(116, 68, 22, 0.36)";
  ctx.beginPath(); ctx.ellipse(4, -4, 28, 10, 0.25, 0, Math.PI * 2); ctx.fill();

  // Pale cream lower muzzle & chin fur
  ctx.fillStyle = "#F0E0BE";
  ctx.beginPath();
  ctx.moveTo(46, 28); ctx.quadraticCurveTo(82, 24, 94, 35);
  ctx.lineTo(84, 58 + jawOpen * 24); ctx.quadraticCurveTo(48, 60, 36, 44);
  ctx.closePath();
  ctx.fill();

  // Crisp sunlit rim hugging forehead & nasal bridge
  ctx.strokeStyle = "#FFF1BE"; ctx.lineWidth = 4.0; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-22, -61); ctx.quadraticCurveTo(12, -63, 54, -43); ctx.lineTo(88, -23);
  ctx.stroke();
  ctx.restore();

  traceHead();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.9; ctx.lineJoin = "round"; ctx.stroke();

  // Heavy dark feline nose pad
  ctx.fillStyle = "#26140D"; ctx.strokeStyle = INK; ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(86, -22); ctx.lineTo(103, -10);
  ctx.quadraticCurveTo(104, 2, 92, 6);
  ctx.quadraticCurveTo(80, -4, 86, -22);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#623C2C";
  ctx.beginPath(); ctx.ellipse(93, -14, 5, 2.5, 0.4, 0, Math.PI * 2); ctx.fill();

  // Stern feline lip line & dark chin edge
  ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(92, 6);
  ctx.quadraticCurveTo(90, 22, 74, 29);
  ctx.quadraticCurveTo(56, 33, 34, 25);
  ctx.stroke();
  ctx.fillStyle = "#2A140B";
  ctx.beginPath(); ctx.ellipse(68, 32, 14, 3.6, -0.1, 0, Math.PI * 2); ctx.fill();

  // Whisker-pad dots
  ctx.fillStyle = "#3D2212";
  for (const [wx, wy] of [[68, 11], [77, 13], [85, 14], [64, 18], [73, 20], [81, 20]]) {
    ctx.beginPath(); ctx.arc(wx, wy, 1.7, 0, Math.PI * 2); ctx.fill();
  }

  // FIERCE PREDATOR EYE tucked under heavy furrowed brow!
  ctx.save();
  ctx.fillStyle = "#201008";
  ctx.beginPath();
  ctx.moveTo(6, -34);
  ctx.quadraticCurveTo(22, -41, 38, -30);
  ctx.quadraticCurveTo(26, -16, 10, -20);
  ctx.quadraticCurveTo(2, -25, 6, -34);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(10, -32); ctx.lineTo(35, -28);
  ctx.quadraticCurveTo(25, -18, 12, -22);
  ctx.closePath();
  ctx.clip();
  const eyeG = ctx.createRadialGradient(23, -25, 1, 22, -25, 12);
  eyeG.addColorStop(0, "#FFE266"); eyeG.addColorStop(0.65, "#D98A18"); eyeG.addColorStop(1, "#743B08");
  ctx.fillStyle = eyeG;
  ctx.beginPath(); ctx.ellipse(22, -26, 10.5, 7.5, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#100703";
  ctx.beginPath(); ctx.ellipse(24, -26, 3.5, 5.2, 0, 0, Math.PI * 2); ctx.fill();
  // Subtle pinpoint catchlight (wild predator, NOT giant Disney sparkle!)
  ctx.fillStyle = "#FFF8DC";
  ctx.beginPath(); ctx.arc(26.2, -28.2, 1.6, 0, Math.PI * 2); ctx.fill();
  // Natural living upper eyelid blink sweep!
  if (blink > 0.02) {
    const lidY = lerp(-36, -16, clamp(blink));
    ctx.fillStyle = "#C88E42";
    ctx.fillRect(6, -38, 34, lidY - (-38));
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(8, lidY); ctx.quadraticCurveTo(22, lidY + 2.5, 36, lidY + 1); ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = INK; ctx.lineWidth = 3.0; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(2, -36); ctx.quadraticCurveTo(22, -42, 41, -30); ctx.stroke();
  ctx.restore();

  // Seamless feathered cheek-mane integration (tapered hair locks sweeping back — NO outline blob!)
  ctx.fillStyle = "#7D481E";
  ctx.beginPath();
  ctx.moveTo(-40, -52);
  ctx.quadraticCurveTo(-56, -32, -44, -14);
  ctx.lineTo(-56, -4);
  ctx.quadraticCurveTo(-48, 12, -38, 22);
  ctx.lineTo(-48, 32);
  ctx.quadraticCurveTo(-36, 46, -16, 48);
  ctx.quadraticCurveTo(-54, 48, -68, 20);
  ctx.quadraticCurveTo(-76, -18, -60, -48);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-40, -50);
  ctx.quadraticCurveTo(-56, -32, -44, -14);
  ctx.lineTo(-56, -4);
  ctx.quadraticCurveTo(-48, 12, -38, 22);
  ctx.lineTo(-48, 32);
  ctx.quadraticCurveTo(-38, 44, -22, 47);
  ctx.stroke();

  ctx.restore();
}

// 6-stage organic muscle snap-in cascade: chest -> shoulder -> back -> neck -> thigh -> limbs!
function getMuscleGroupPops(mRev) {
  if (mRev <= 0.001) return { chest: 0, shoulder: 0, back: 0, neck: 0, thigh: 0, limbs: 0 };
  if (mRev >= 0.999) return { chest: 1, shoulder: 1, back: 1, neck: 1, thigh: 1, limbs: 1 };
  return {
    chest:    clamp((mRev - 0.00) / 0.24),
    shoulder: clamp((mRev - 0.14) / 0.24),
    back:     clamp((mRev - 0.28) / 0.24),
    neck:     clamp((mRev - 0.42) / 0.24),
    thigh:    clamp((mRev - 0.56) / 0.24),
    limbs:    clamp((mRev - 0.70) / 0.30),
  };
}

// ==================== 8. ANATOMICAL LAYER (SKELETON -> ORGANS -> STAGGERED MUSCLES) ====================
function drawAnatomicalLayer(ctx, legs, opts) {
  const {
    stride, walk, headPitch, jawOpen, tailPhase, heartPulse, heartHighlight,
    heat, orbitYaw, crouch, gallop, gallopPhase, breath,
    showOrgans, hasHeart, ribAlpha, hasEye, muscleReveal, hasPads, hasSheaths, clawsOut,
    neckAlpha = 1.0, eyeGlow = 0.0, larynxGlow = 0.0,
  } = opts;
  const pops = getMuscleGroupPops(muscleReveal);
  const spineArch = opts.spineArch !== undefined && opts.spineArch !== null ? opts.spineArch : Math.cos(gallopPhase) * 20 * gallop;
  const cDrop = crouch * 66 * (1 - gallop);
  const bodyY = cDrop;
  const breathScale = 1 + breath * 0.024;
  const sway = Math.sin(tailPhase) * (26 + gallop * 22);
  const pawOpts = { hasPads, hasSheaths, clawsOut };
  const walkW = walk !== null && walk !== undefined ? clamp(walk) : clamp(Math.abs(stride) / 0.35);

  // 1) CRISP ARTICULATED CAUDAL TAIL BEADS (15 ivory tapering vertebrae — clean & legible!)
  ctx.save();
  ctx.translate(-orbitYaw * 14, bodyY * 0.85);
  const tDrop = gallop > 0.2 ? 12 : 94;
  const tp0 = { x: -212, y: -48 };
  const tp1 = { x: -292, y: -4 - spineArch * 0.4 };
  const tp2 = { x: -344, y: tDrop + sway };
  const tp3 = { x: -406, y: tDrop * 0.50 + sway };
  const tailPt = (u) => {
    const m = 1 - u;
    return {
      x: m*m*m*tp0.x + 3*m*m*u*tp1.x + 3*m*u*u*tp2.x + u*u*u*tp3.x,
      y: m*m*m*tp0.y + 3*m*m*u*tp1.y + 3*m*u*u*tp2.y + u*u*u*tp3.y,
    };
  };
  const nCaudal = 15;
  for (let i = 0; i < nCaudal; i++) {
    const a = tailPt((i + 0.06) / nCaudal);
    const b = tailPt((i + 0.86) / nCaudal);
    const u = i / (nCaudal - 1);
    const w = lerp(12.5, 5.2, Math.pow(u, 0.78));
    drawCaudalBead(ctx, a.x, a.y, b.x, b.y, w);
  }
  ctx.restore();

  // 2) Far legs (staggered snap-in pops!)
  drawLegAnat(ctx, legs.farF, true, true, heat, pawOpts, muscleReveal, pops);
  drawLegAnat(ctx, legs.farH, false, true, heat, pawOpts, muscleReveal, pops);

  ctx.save();
  ctx.translate(0, bodyY);

  // 3) CONTINUOUS CERVICAL SPINE C1–C7 (from T1 BEHIND scapula cleanly into skull occiput!)
  const headX = 264 + orbitYaw * 24 + crouch * 24 * (1 - gallop);
  const headY = -128 + crouch * 34 * (1 - gallop) - spineArch * 0.25;
  const cPts = [
    { x: 176, y: -96 },
    { x: 192, y: -101 },
    { x: 207, y: -107 },
    { x: 221, y: -114 },
    { x: 234, y: -119 },
    { x: 247, y: -122 },
  ];
  for (let i = 0; i < cPts.length - 1; i++) {
    const a = cPts[i], b = cPts[i + 1];
    const pull = (i + 1) / cPts.length;
    const ax = lerp(a.x, headX - 54 + i * 7, pull * 0.35);
    const ay = lerp(a.y, headY + 12, pull * 0.35);
    const bx = lerp(b.x, headX - 42 + i * 5, pull * 0.55);
    const by = lerp(b.y, headY + 10, pull * 0.55);
    const ang = Math.atan2(by - ay, bx - ax);
    const segLen = Math.hypot(bx - ax, by - ay);
    ctx.save();
    ctx.translate(ax, ay); ctx.rotate(ang);
    ctx.fillStyle = "#EFE5CE"; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.roundRect(segLen * 0.2, -16, 8, 12, 3); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(-2, -9, segLen + 3, 18, 5); ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = "#B8A482"; ctx.fillRect(-4, 2, segLen + 8, 10); ctx.restore();
    ctx.beginPath(); ctx.roundRect(-2, -9, segLen + 3, 18, 5); ctx.stroke();
    ctx.restore();
  }

  // 4) TIGHTENED Thoracic/Abdominal Cavity Backing (clean contour ending behind sternum x <= 162!)
  const cavAlpha = Math.max(showOrgans, muscleReveal);
  if (cavAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha *= cavAlpha;
    const traceCav = () => {
      ctx.beginPath();
      ctx.moveTo(-206, -46);
      ctx.bezierCurveTo(-124, -96 - spineArch, 28, -116 - spineArch * 0.9, 156, -82);
      ctx.bezierCurveTo(168, -34, 158, 60, 110, 92);
      ctx.bezierCurveTo(32, 104, -68, 64 - spineArch * 0.5, -132, 48 - spineArch * 0.4);
      ctx.bezierCurveTo(-190, 44, -226, 16, -206, -46);
      ctx.closePath();
    };
    traceCav(); ctx.fillStyle = "#521416"; ctx.fill();
    ctx.save(); traceCav(); ctx.clip();
    ctx.fillStyle = "#2F0A0C"; ctx.fillRect(-234, 16, 420, 110);
    if (showOrgans > 0.02) drawInternalOrgansCel(ctx, showOrgans);
    if (hasHeart > 0.01 || heartHighlight > 0.01) {
      const hx = 62 + orbitYaw * 4, hy = 4 - spineArch * 0.25;
      if (heartHighlight > 0.01) {
        const hg = ctx.createRadialGradient(hx, hy, 14, hx, hy, 98);
        hg.addColorStop(0, `rgba(253, 227, 70, ${0.82 * heartHighlight})`);
        hg.addColorStop(0.55, `rgba(253, 227, 70, ${0.26 * heartHighlight})`);
        hg.addColorStop(1, "rgba(253, 227, 70, 0)");
        ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy, 98, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
    traceCav(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
    // Draw heart OUTSIDE cavity clip so parabolic Arc Fly-In is 100% visible descending into the transparent ribcage!
    if (hasHeart > 0.01) {
      const hx = 62 + orbitYaw * 4, hy = 4 - spineArch * 0.25;
      const flyP = clamp(hasHeart);
      const e = easeOutCubic(flyP);
      const arcX = (1 - e) * 96;
      const arcY = (1 - e) * -175 - Math.sin(e * Math.PI) * 34;
      const lockSquash = flyP > 0.72 ? springOvershoot((flyP - 0.72) / 0.28, 16, 6.5) : lerp(0.62, 1.0, e);
      const hScale = 0.92 * (flyP >= 0.995 ? 1.0 : lockSquash);
      drawHeartV4Plus(ctx, hx + arcX, hy + arcY, hScale, heartPulse);
    }
    ctx.restore();
  }

  // 5) Powerful Sculpted Torso Musculature (Stage 1 Chest/Belly -> Stage 3 Back!)
  // Dorsal Longissimus / Latissimus Dorsi (Stage 3: ظهر)
  drawSculptedMuscle(ctx, -202, -52, 162, -74, {
    wTop: 26, wBot: 34, peakT: 0.56, curve: -10 - spineArch * 0.4, t1: 0.14, t2: 0.14, heat, castShadow: true, alpha: pops.back,
  });
  // External Oblique / Rectus Abdominis wrapping curved chest/belly arch (Stage 1: صدر/بطن)
  drawSculptedMuscle(ctx, -172, 34 - spineArch * 0.3, 132, 82, {
    wTop: 22, wBot: 26, peakT: 0.54, curve: 16, t1: 0.14, t2: 0.14, heat, alpha: pops.chest,
  });
  // Deep Pectoralis sealing front of chest cleanly behind shoulder (Stage 1: صدر)
  drawSculptedMuscle(ctx, 158, -14, 114, 82, {
    wTop: 20, wBot: 28, peakT: 0.46, curve: 14, t1: 0.14, t2: 0.14, heat, alpha: pops.chest,
  });

  // 6) 11 Curved Slender Ribs + Anatomically Curved Sternum & Costal Arch (hugs chest & belly curve — NO straight ruler!)
  ctx.save();
  ctx.translate(40, -10); ctx.scale(1.0, breathScale); ctx.translate(-40, 10);
  ctx.globalAlpha *= ribAlpha;
  const ribShift = orbitYaw * 14;
  const ribBottoms = [];
  for (let i = 0; i < 11; i++) {
    const u = i / 10;
    const rx = 144 - u * 214 + ribShift;
    const topY = -92 + u * 22 + Math.pow(u - 0.32, 2) * 20 - spineArch * Math.sin(u * Math.PI) * 0.85;
    // True convex feline chest & belly arch: curves up in front toward manubrium, dips deepest at ribs 3-6, sweeps up into athletic waist!
    const chestDip = Math.sin(Math.pow(u, 0.82) * Math.PI) * 26;
    const botY = 58 - u * 34 + chestDip - spineArch * Math.sin(u * Math.PI) * 0.45;
    const bxEnd = rx + (i < 3 ? -8 + i * 3 : 4);
    ribBottoms.push({ x: bxEnd, y: botY });
    ctx.strokeStyle = INK; ctx.lineWidth = 9.8; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(rx, topY);
    ctx.quadraticCurveTo(rx - 18 - Math.sin(u * Math.PI) * 10, (topY + botY) * 0.5, bxEnd, botY);
    ctx.stroke();
    ctx.strokeStyle = "#EFE5CE"; ctx.lineWidth = 6.0; ctx.stroke();
  }
  // Smooth organic curved Sternum + Costal Cartilage Arch (Catmull/quadratic smooth curve hugging belly!)
  const traceSternumArch = () => {
    ctx.beginPath();
    ctx.moveTo(ribBottoms[0].x, ribBottoms[0].y);
    for (let i = 1; i < ribBottoms.length - 1; i++) {
      const mx = (ribBottoms[i].x + ribBottoms[i + 1].x) * 0.5;
      const my = (ribBottoms[i].y + ribBottoms[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(ribBottoms[i].x, ribBottoms[i].y, mx, my);
    }
    const last = ribBottoms[ribBottoms.length - 1];
    ctx.lineTo(last.x, last.y);
  };
  ctx.strokeStyle = INK; ctx.lineWidth = 10.2; ctx.lineCap = "round"; ctx.lineJoin = "round";
  traceSternumArch(); ctx.stroke();
  ctx.strokeStyle = "#E5D8BC"; ctx.lineWidth = 6.0;
  traceSternumArch(); ctx.stroke();
  ctx.restore();

  // 7) SCULPTED THORACIC & LUMBAR SPINE (tall slanted withers -> tapering lumbar)
  for (let i = 0; i < 20; i++) {
    const u = i / 19;
    const vx = 176 - u * 388;
    const vy = -96 + u * 44 - Math.sin(u * Math.PI) * (12 + spineArch * 0.85);
    const spH = i < 7
      ? 38 - Math.abs(i - 2) * 3.2
      : (i < 13 ? 25 - (i - 7) * 1.4 : 18 + (i - 13) * 0.6);
    const spTilt = i < 12 ? -0.32 : 0.14;

    ctx.save();
    ctx.translate(vx, vy);
    ctx.save();
    ctx.rotate(spTilt);
    ctx.fillStyle = "#EFE5CE"; ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-5.5, 0);
    ctx.lineTo(-4.2, -spH);
    ctx.quadraticCurveTo(0, -spH - 5, 4.2, -spH);
    ctx.lineTo(5.8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = "#FFFDF5"; ctx.fillRect(-6, -spH - 6, 4.2, spH + 6); ctx.restore();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#EFE5CE"; ctx.strokeStyle = INK; ctx.lineWidth = 2.1;
    ctx.beginPath(); ctx.roundRect(-11, -8, 22, 17, 5); ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = "#B8A482"; ctx.fillRect(-12, 2, 24, 9); ctx.restore();
    ctx.beginPath(); ctx.roundRect(-11, -8, 22, 17, 5); ctx.stroke();
    ctx.restore();
  }

  // 8) ANATOMICAL PELVIS & FAN SCAPULA
  const scSlide = -Math.cos(stride) * 8 * walkW * (1 - crouch * 0.5) * (1 - gallop);

  ctx.save();
  ctx.translate(-188 + orbitYaw * 8, -20);
  ctx.rotate(-0.34);
  const tracePelvis = () => {
    ctx.beginPath();
    ctx.moveTo(-56, -8);
    ctx.bezierCurveTo(-48, -32, 8, -34, 46, -16);
    ctx.quadraticCurveTo(60, -4, 48, 16);
    ctx.bezierCurveTo(22, 28, -28, 30, -52, 14);
    ctx.quadraticCurveTo(-62, 4, -56, -8);
    ctx.closePath();
  };
  tracePelvis(); ctx.fillStyle = "#EFE5CE"; ctx.fill();
  ctx.save(); tracePelvis(); ctx.clip();
  ctx.fillStyle = "#B8A482"; ctx.fillRect(-64, 6, 130, 32);
  ctx.fillStyle = "#FFFDF5"; ctx.fillRect(-64, -36, 130, 16);
  ctx.restore();
  tracePelvis(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(136 + orbitYaw * 12, -30 + scSlide);
  ctx.rotate(0.24);
  const traceScap = () => {
    ctx.beginPath();
    ctx.moveTo(-12, -56);
    ctx.bezierCurveTo(24, -60, 42, -32, 34, 10);
    ctx.quadraticCurveTo(24, 46, 6, 56);
    ctx.quadraticCurveTo(-18, 52, -26, 22);
    ctx.bezierCurveTo(-36, -16, -34, -48, -12, -56);
    ctx.closePath();
  };
  traceScap(); ctx.fillStyle = "#EFE5CE"; ctx.fill();
  ctx.save(); traceScap(); ctx.clip();
  ctx.fillStyle = "#B8A482"; ctx.fillRect(6, -64, 40, 130);
  ctx.fillStyle = "#FFFDF5"; ctx.fillRect(-40, -64, 24, 130);
  ctx.strokeStyle = "#9A8767"; ctx.lineWidth = 3.2; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-4, -46); ctx.quadraticCurveTo(2, 4, 4, 46); ctx.stroke();
  ctx.restore();
  traceScap(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();

  ctx.restore(); // end bodyY

  // 9) Near legs (staggered snap-in!)
  drawLegAnat(ctx, legs.nearH, false, false, heat, pawOpts, muscleReveal, pops);
  drawLegAnat(ctx, legs.nearF, true, false, heat, pawOpts, muscleReveal, pops);

  // 10) Skull & muscular neck (Stage 4: رقبة + translucent larynx & night eyeGlow!)
  const headDropY = bodyY + crouch * 34 * (1 - gallop) - spineArch * 0.25;
  drawSkull(
    ctx,
    264 + orbitYaw * 24 + crouch * 24 * (1 - gallop),
    -128 + headDropY,
    headPitch + crouch * 0.14 * (1 - gallop) - gallop * 0.06,
    jawOpen, heat, hasEye, pops.neck, neckAlpha, eyeGlow, larynxGlow
  );
}

// ==================== 9. MAIN EXPORT ====================
export function drawLionStage4(ctx, opts = {}) {
  const {
    x = 505, y = 936, scale = 1.32, facing = 1, stride = 0, walk = null, headPitch = 0, jawOpen = 0.08,
    tailPhase = 0, heartPulse = 0, heartHighlight = 0, heat = 0, orbitYaw = 0,
    crouch = 0, lean = 0, breath = 0, gallop = 0, gallopPhase = 0,
    showOrgans = 0, hasHeart = 0, ribAlpha = 1.0, hasEye = false,
    muscleReveal = 0, hasPads = 0, hasSheaths = 0, clawsOut = 0, furReveal = 0,
    blink = 0, earTwitch = 0, maneWind = 0, sweepT = 0,
    neckAlpha = 1.0, eyeGlow = 0.0, larynxGlow = 0.0,
    lockedFeet = null, spineArch: optArch = null, boundY: optBound = null,
  } = opts;

  const farShift = -orbitYaw * 9, nearShift = orbitYaw * 9;
  const spineArch = optArch !== null ? optArch : Math.cos(gallopPhase) * 20 * gallop;
  const boundY = optBound !== null ? optBound : -Math.max(0, Math.sin(gallopPhase)) * 32 * gallop;
  const lo = { stride, walk, crouch, gallop, gallopPhase, spineArch };
  const wOpts = { x, y, scale, facing, orbitYaw, crouch, gallop, spineArch, boundY };
  const legs = {
    farF: lockedFeet ? solveWorldLeg(true, true, 134 + farShift, 8, lockedFeet.farF, wOpts) : computeLegPose(true, true, 134 + farShift, 8, lo),
    farH: lockedFeet ? solveWorldLeg(false, true, -196 + farShift, 10, lockedFeet.farH, wOpts) : computeLegPose(false, true, -196 + farShift, 10, lo),
    nearH: lockedFeet ? solveWorldLeg(false, false, -192 + nearShift, 14, lockedFeet.nearH, wOpts) : computeLegPose(false, false, -192 + nearShift, 14, lo),
    nearF: lockedFeet ? solveWorldLeg(true, false, 138 + nearShift, 12, lockedFeet.nearF, wOpts) : computeLegPose(true, false, 138 + nearShift, 12, lo),
  };

  ctx.save();
  ctx.translate(x, y + boundY * scale);
  ctx.scale(scale * facing * (1 - Math.abs(orbitYaw) * 0.06), scale);
  if (Math.abs(lean) > 0.001) { ctx.translate(0, 120); ctx.rotate(lean); ctx.translate(0, -120); }

  const aOpts = {
    stride, walk, headPitch, jawOpen, tailPhase, heartPulse, heartHighlight, heat, orbitYaw,
    crouch, gallop, gallopPhase, breath, showOrgans, hasHeart, ribAlpha, hasEye,
    muscleReveal, hasPads, hasSheaths, clawsOut, neckAlpha, eyeGlow, larynxGlow, spineArch,
  };

  if (furReveal <= 0.01) {
    // True Staggered Snap-In assembly (NO vertical straight sweep filter!)
    drawAnatomicalLayer(ctx, legs, aOpts);
  } else if (furReveal >= 0.99) {
    drawRealisticLion(ctx, legs, { ...opts, breath, blink, earTwitch, maneWind, spineArch });
  } else {
    drawAnatomicalLayer(ctx, legs, aOpts);
    ctx.save();
    const sweepX = -470 + furReveal * 940;
    ctx.beginPath(); ctx.rect(-560, -440, sweepX + 560, 980); ctx.clip();
    drawRealisticLion(ctx, legs, { ...opts, breath, blink, earTwitch, maneWind, spineArch });
    ctx.restore();
    drawOrganicSweepGlow(ctx, sweepX, -340, 380, sweepT, Math.sin(furReveal * Math.PI));
  }
  ctx.restore();
}
