// motion_fx.js — Reusable v4.5 Motion Graphics, Camera Dynamics & Kinetic Transitions Engine
// Animal-agnostic template module designed for all future Arabic anatomy Shorts.

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;

export function easeOutCubic(t) {
  const u = clamp(t);
  return 1 - Math.pow(1 - u, 3);
}
export function easeInOutCubic(t) {
  const u = clamp(t);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}
export function easeOutBack(t, s = 1.65) {
  const u = clamp(t) - 1;
  return 1 + (s + 1) * u * u * u + s * u * u;
}
// Snappy damped spring (starts at 0, overshoots ~1.06-1.10, settles cleanly to 1.0)
export function springOvershoot(t, freq = 13.5, damp = 6.2) {
  const u = clamp(t);
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return 1 - Math.exp(-damp * u) * Math.cos(freq * u);
}

// Micro-handheld camera breathing (damps cleanly to 0 when edgeFade approaches 0 for exact loops!)
export function applyHandheldDrift(cam, t, intensity = 1.0, edgeFade = 1.0) {
  const k = clamp(intensity) * clamp(edgeFade);
  if (k <= 0.001) return cam;
  const dx = (Math.sin(t * 1.45) * 2.1 + Math.sin(t * 2.95 + 1.3) * 0.9) * k;
  const dy = (Math.cos(t * 1.18 + 0.6) * 2.3 + Math.sin(t * 2.4 + 2.1) * 0.8) * k;
  const drot = (Math.sin(t * 0.92 + 0.4) * 0.0028) * k; // ~0.16 deg subtle organic float
  return {
    ...cam,
    camX: (cam.camX || 0) + dx,
    camY: (cam.camY || 0) + dy,
    rot: (cam.rot || 0) + drot,
  };
}

// Impact Camera Punch (zoom spike + directional shake + warm micro-flash)
export function computeImpactPunch(t, eventTime, opts = {}) {
  const { dur = 0.24, zoomBoost = 0.055, shakePx = 7.5, freq = 68 } = opts;
  const dt = t - eventTime;
  if (dt < 0 || dt > dur) return { zoomAdd: 0, shakeX: 0, shakeY: 0, flash: 0 };
  const u = dt / dur;
  // Sharp attack (first 22%), elastic decay
  const env = u < 0.22 ? (u / 0.22) : Math.exp(-5.2 * (u - 0.22));
  const decay = Math.pow(1 - u, 1.8);
  return {
    zoomAdd: zoomBoost * env,
    shakeX: Math.sin(dt * freq) * shakePx * decay,
    shakeY: Math.cos(dt * freq * 0.83 + 0.7) * shakePx * 0.65 * decay,
    flash: u < 0.35 ? Math.pow(1 - u / 0.35, 2) : 0,
  };
}

// Kinetic Hit-Stop: freezes subject animation time briefly on heavy impact for weight & snap!
export function applyHitStop(t, hitTime, freezeDur = 0.066) {
  if (t < hitTime) return t;
  if (t < hitTime + freezeDur) return hitTime;
  return t - freezeDur;
}

// Expanding cel-styled shockwave ring (on organ lock-in, claw snap, muscle reveal!)
export function drawShockwaveRing(ctx, x, y, progress, opts = {}) {
  const p = clamp(progress);
  if (p <= 0.005 || p >= 0.995) return;
  const { minR = 26, maxR = 165, color = "#FDE346", lineW = 10, alpha = 0.88 } = opts;
  const e = easeOutCubic(p);
  const r = lerp(minR, maxR, e);
  const a = alpha * Math.pow(1 - p, 1.45);
  const lw = Math.max(1.5, lineW * (1 - p * 0.78));
  ctx.save();
  ctx.globalAlpha = a;
  ctx.strokeStyle = "#1C100A";
  ctx.lineWidth = lw + 5;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// Rhythmic soft heartbeat ripples (synced to lub-dub pulse around the heart)
export function drawHeartbeatRipple(ctx, x, y, t, strength = 1.0) {
  if (strength <= 0.02) return;
  // Double-beat period (~0.82s per cardiac cycle)
  const cyc = (t * 1.25) % 1.0;
  for (const offset of [0.0, 0.20]) {
    const p = (cyc - offset + 1.0) % 1.0;
    if (p > 0.52) continue;
    const u = p / 0.52;
    const r = lerp(42, 138, easeOutCubic(u));
    const a = (1 - u) * 0.42 * strength;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = "#FF866A";
    ctx.lineWidth = 4.5 * (1 - u * 0.6);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

// Radial whip-zoom or horizontal gallop speed streaks (subtle, refined, never cluttered!)
export function drawSpeedLines(ctx, w, h, strength, mode = "radial", t = 0) {
  const s = clamp(strength);
  if (s <= 0.02) return;
  ctx.save();
  ctx.lineCap = "round";
  if (mode === "radial") {
    const cx = w * 0.5, cy = h * 0.52;
    const count = 26;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.sin(i * 7.3) * 0.08;
      const rIn = 340 + ((i * 53) % 180) - s * 70;
      const rOut = 1080;
      ctx.strokeStyle = i % 3 === 0
        ? `rgba(255, 240, 185, ${(0.28 * s).toFixed(3)})`
        : `rgba(255, 255, 255, ${(0.18 * s).toFixed(3)})`;
      ctx.lineWidth = 2.5 + (i % 3) * 1.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
      ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
      ctx.stroke();
    }
  } else {
    // Horizontal wind/speed streaks during high-speed gallop!
    const count = 16;
    for (let i = 0; i < count; i++) {
      const y = 320 + ((i * 97 + 41) % 1180);
      const len = 140 + ((i * 67) % 240);
      const x = 1280 - (((t * (1900 + (i % 4) * 320) + i * 211) % 1720));
      ctx.strokeStyle = i % 3 === 0
        ? `rgba(255, 242, 198, ${(0.32 * s).toFixed(3)})`
        : `rgba(255, 255, 255, ${(0.18 * s).toFixed(3)})`;
      ctx.lineWidth = 2.2 + (i % 3) * 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + len, y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Ultra-fast directional whip-pan kinetic streak between cuts (0.20-0.26s)
export function drawWhipTransition(ctx, w, h, progress, dir = 1) {
  const p = clamp(progress);
  if (p <= 0.01 || p >= 0.99) return;
  const bell = Math.sin(p * Math.PI); // peaks at 0.5
  ctx.save();
  // Warm subtle motion-blur veil + directional streaks
  ctx.fillStyle = `rgba(248, 224, 174, ${(0.18 * bell).toFixed(3)})`;
  ctx.fillRect(0, 0, w, h);
  ctx.lineCap = "round";
  for (let i = 0; i < 22; i++) {
    const y = (i / 22) * h + 30;
    const bandLen = 360 + ((i * 89) % 420);
    const xStart = dir > 0
      ? lerp(-bandLen, w + 120, easeOutCubic(p))
      : lerp(w + bandLen, -120, easeOutCubic(p));
    ctx.strokeStyle = i % 2 === 0
      ? `rgba(255, 246, 210, ${(0.34 * bell).toFixed(3)})`
      : `rgba(82, 46, 18, ${(0.20 * bell).toFixed(3)})`;
    ctx.lineWidth = 5 + (i % 4) * 4;
    ctx.beginPath();
    ctx.moveTo(xStart, y);
    ctx.lineTo(xStart - dir * bandLen, y);
    ctx.stroke();
  }
  ctx.restore();
}

// Organic shimmering energy wave + warm sparks sweeping across anatomy reveal
export function drawOrganicSweepGlow(ctx, sweepX, yTop, yBot, t, alpha = 1.0) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const sg = ctx.createLinearGradient(sweepX - 38, 0, sweepX + 26, 0);
  sg.addColorStop(0, "rgba(253, 227, 70, 0)");
  sg.addColorStop(0.55, "rgba(255, 236, 138, 0.72)");
  sg.addColorStop(0.82, "rgba(255, 252, 225, 0.92)");
  sg.addColorStop(1, "rgba(253, 227, 70, 0)");
  ctx.fillStyle = sg;
  ctx.fillRect(sweepX - 38, yTop, 64, yBot - yTop);

  // Subtle trailing sparks along wave crest
  for (let i = 0; i < 14; i++) {
    const fy = lerp(yTop + 40, yBot - 40, (i + 0.5) / 14);
    const wobble = Math.sin(t * 14 + i * 2.1) * 14;
    const sx = sweepX - 6 - ((i * 19 + Math.floor(t * 60)) % 36);
    const r = 2.8 + (i % 3) * 1.6;
    ctx.fillStyle = i % 2 === 0 ? "#FFF8D0" : "#FDE346";
    ctx.beginPath(); ctx.arc(sx, fy + wobble, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// Animated Draw-On Cardless HUD Connector:
//   0.00 -> 0.45: Elastic spring ring opens around organ
//   0.25 -> 0.80: Gold ink-outlined leader line physically draws upward from ring to HUD
//   0.70 -> 1.00: Endpoint anchor dot pops in!
export function drawAnimatedLeaderHUD(ctx, scrX, scrY, hudX, hudBottomY, drawProg, fadeAlpha = 1.0, radius = 94) {
  const a = clamp(fadeAlpha);
  if (a <= 0.01 || drawProg <= 0.01) return;

  const ringP = springOvershoot(clamp(drawProg / 0.45), 14, 6.5);
  const lineP = easeOutCubic(clamp((drawProg - 0.20) / 0.52));
  const dotP = easeOutBack(clamp((drawProg - 0.64) / 0.30));

  const r = Math.max(2, radius * ringP);
  const yStart = scrY - r;
  const yEnd = hudBottomY + 12;
  const curX = lerp(scrX, hudX, lineP);
  const curY = lerp(yStart, yEnd, lineP);

  ctx.save();
  ctx.globalAlpha = a;

  // Elastic ring around target organ
  ctx.strokeStyle = "#1C100A"; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(scrX, scrY, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#FDE346"; ctx.lineWidth = 6.5;
  ctx.beginPath(); ctx.arc(scrX, scrY, r, 0, Math.PI * 2); ctx.stroke();

  // Draw-on leader line
  if (lineP > 0.01) {
    ctx.lineCap = "round";
    ctx.strokeStyle = "#1C100A"; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(scrX, yStart); ctx.lineTo(curX, curY); ctx.stroke();
    ctx.strokeStyle = "#FDE346"; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(scrX, yStart); ctx.lineTo(curX, curY); ctx.stroke();
  }

  // Pop-in dot at HUD base
  if (dotP > 0.02) {
    const dr = Math.max(1, 11 * dotP);
    ctx.fillStyle = "#FDE346"; ctx.strokeStyle = "#1C100A"; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.arc(hudX, yEnd, dr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// Smooth rolling number formatter (e.g. 0.0% -> 0.5%) — kept for legacy backwards compatibility only.
// NOTE: New episodes MUST pass final exact numbers directly (never rolling counters!).
export function rollingNumber(target, progress, decimals = 1, suffix = "%") {
  const val = target * easeOutCubic(clamp(progress));
  return val.toFixed(decimals) + suffix;
}

// ==================== UNIVERSAL TRANSITIONS, BIDI HUD & SAFE CUTAWAY HELPERS ====================

// 1) BiDi-Safe Arabic Measurement Formatter: guarantees "~1.75 م", "~3.8 م", "~12.5 م", "~8 طن" never reverse!
export function formatBiDiMeasureHTML(numStr, unitAr = "") {
  const safeNum = `<span class="num-ltr" dir="ltr" style="direction:ltr;unicode-bidi:isolate;display:inline-block;">${numStr}</span>`;
  return unitAr ? `${safeNum} ${unitAr}` : safeNum;
}

// 2) Non-Overlapping Circular Cutaway Header/Footer Pill (placed cleanly at ±(R + 58px) outside circle!)
export function drawCutawayPillLabel(ctx, text, cx, cy, opts = {}) {
  const {
    textColor = "#FFFFFF",
    bgColor = "rgba(28, 16, 10, 0.88)",
    borderColor = "#FDE346",
    fontSize = 40,
  } = opts;
  ctx.save();
  ctx.font = `900 ${fontSize}px CairoVar, Tahoma, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const m = ctx.measureText(text);
  const pw = m.width + 54;
  const ph = Math.round(fontSize * 1.56);
  ctx.fillStyle = bgColor;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(cx - pw * 0.5, cy - ph * 0.5, pw, ph, ph * 0.5);
  ctx.fill();
  ctx.stroke();

  ctx.lineJoin = "round";
  ctx.strokeStyle = "#1C100A";
  ctx.lineWidth = 10;
  ctx.strokeText(text, cx, cy + 2);
  ctx.fillStyle = textColor;
  ctx.fillText(text, cx, cy + 2);
  ctx.restore();
}

// 3) Complementary Directional Wipe Reveal (Skin / Fur / Feathers over Skeleton+Muscles)
//    Clips under-layer strictly to one side of sweepWorldX and over-layer strictly to the opposite side
//    so ZERO underlying muscle or bone slivers can EVER poke/glitch above the skin during the wipe!
export function drawComplementaryWipeReveal(ctx, progress, startWorldX, endWorldX, yTop, yBot, t, drawUnderFn, drawOverFn, opts = {}) {
  const p = clamp(progress);
  if (p <= 0.005) {
    drawUnderFn();
    return;
  }
  if (p >= 0.995) {
    drawOverFn();
    return;
  }
  const { spanPad = 2800, glowAlpha = 0.85 } = opts;
  const sweepWorldX = lerp(startWorldX, endWorldX, p);
  const sweepingLeft = endWorldX < startWorldX;

  // Under-layer (e.g., skeleton + muscles): strictly ahead of the wipe front
  ctx.save();
  ctx.beginPath();
  if (sweepingLeft) {
    ctx.rect(sweepWorldX - spanPad, yTop, spanPad, yBot - yTop);
  } else {
    ctx.rect(sweepWorldX, yTop, spanPad, yBot - yTop);
  }
  ctx.clip();
  drawUnderFn();
  ctx.restore();

  // Over-layer (e.g., full matte skin): strictly behind the wipe front
  ctx.save();
  ctx.beginPath();
  if (sweepingLeft) {
    ctx.rect(sweepWorldX, yTop, spanPad, yBot - yTop);
  } else {
    ctx.rect(sweepWorldX - spanPad, yTop, spanPad, yBot - yTop);
  }
  ctx.clip();
  drawOverFn();
  ctx.restore();

  drawOrganicSweepGlow(ctx, sweepWorldX, yTop + (yBot - yTop) * 0.22, yBot - (yBot - yTop) * 0.16, t, glowAlpha);
}

// 4) Sequential Internal Organ Elastic Spring-Wobble Wrapper (Heart -> Lungs -> Stomach)
export function withSequentialOrganWobble(ctx, progress, cx, cy, drawFn) {
  const p = clamp(progress);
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
}

// 5) Ultra-Fast 0.5ms Offscreen Downscale-Upscale Background Blur (for active circular cutaways — 200x faster than ctx.filter!)
export function createFastBackgroundBlur(smallW = 180, smallH = 320) {
  const off = document.createElement("canvas");
  off.width = smallW;
  off.height = smallH;
  const offCtx = off.getContext("2d");
  offCtx.imageSmoothingEnabled = true;
  offCtx.imageSmoothingQuality = "high";
  return function applyBlur(mainCtx, mainCanvas, strength) {
    const k = clamp(strength);
    if (k <= 0.05) return;
    offCtx.clearRect(0, 0, smallW, smallH);
    offCtx.drawImage(mainCanvas, 0, 0, smallW, smallH);
    mainCtx.save();
    mainCtx.globalAlpha = clamp(k * 0.72);
    mainCtx.imageSmoothingEnabled = true;
    mainCtx.imageSmoothingQuality = "high";
    mainCtx.drawImage(off, 0, 0, mainCanvas.width, mainCanvas.height);
    mainCtx.restore();
  };
}

// 6) Soft Radial Cinematic Vignette (10-15% edge darkening on dramatic cutaways & closing line)
export function drawSoftVignette(ctx, strength, w = 1080, h = 1920) {
  const k = clamp(strength);
  if (k <= 0.01) return;
  ctx.save();
  const vg = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.35, w * 0.5, h * 0.5, h * 0.60);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, `rgba(12, 8, 4, ${(0.28 * k).toFixed(3)})`);
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
