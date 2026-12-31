// virtual_camera.js — Single 2.5D Virtual Camera controlling all multi-plane depth layers,
// exact S01 frame-0 loop matching, damped impact shakes, and world->screen projection.

export const W = 1080;
export const H = 1920;
export const CX = W / 2; // 540
export const CY = H / 2; // 960

// Canonical S01 frame-0 camera pose — MUST be matched identically by S20 end crossfade for a seamless loop!
export const S01_FRAME0_CAM = {
  camX: -115,
  camY: -26,
  zoom: 0.72,
  rot: 0,
  orbitYaw: 0,
  shakeX: 0,
  shakeY: 0,
};

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOutCubic = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const easeInOutCubic = (x) => {
  const t = clamp(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const easeInOutSine = (x) => -(Math.cos(Math.PI * clamp(x)) - 1) / 2;

// Compute transform parameters for a layer at a given parallax factor `p`
// (p = 0.08 sky, 0.20 clouds, 0.36 far hills, 0.52 acacias/far grass, 0.78 prey, 1.00 hero, 1.38 foreground)
export function applyCameraLayer(ctx, cam, parallax = 1.0, extraOrbitShift = 0) {
  const effZoom = 1 + (cam.zoom - 1) * parallax;
  const effX = (cam.camX + cam.shakeX) * parallax + (cam.orbitYaw || 0) * extraOrbitShift;
  const effY = (cam.camY + cam.shakeY) * parallax;
  const effRot = (cam.rot || 0) * Math.min(1, parallax);

  ctx.save();
  ctx.translate(CX, CY);
  ctx.rotate(effRot);
  ctx.scale(effZoom, effZoom);
  ctx.translate(-CX - effX, -CY - effY);
}

// Convert a hero-plane world point (parallax = 1.0) into locked UI screen pixels
// so captions/badges never drift while callipers/arrows remain locked to anatomy!
export function worldToScreen(wx, wy, cam) {
  const dx = wx - (CX + cam.camX + cam.shakeX);
  const dy = wy - (CY + cam.camY + cam.shakeY);
  const r = cam.rot || 0;
  const cos = Math.cos(r), sin = Math.sin(r);
  const rx = (dx * cos - dy * sin) * cam.zoom;
  const ry = (dx * sin + dy * cos) * cam.zoom;
  return { x: CX + rx, y: CY + ry };
}

// ==================== UNIVERSAL LIVING CAMERA CHOREOGRAPHY HELPERS ====================

// 1) Reactive Balance Tilt: smoothly tilts camera (in radians) during an imbalance beat and snaps level!
export function computeBalanceTilt(t, startT, endT, maxTiltDeg = 2.0, attackDur = 0.45, releaseDur = 0.42) {
  if (t < startT || t >= endT) return 0;
  const env = easeOutCubic(clamp((t - startT) / Math.max(0.05, attackDur)))
    * clamp((endT - t) / Math.max(0.05, releaseDur));
  return (maxTiltDeg * Math.PI / 180) * env;
}

// 2) Smooth Pan + Zoom Focus Beat onto a specific anatomical world target or cutaway anchor
export function applyFocusPanZoom(cam, targetWorldX, targetWorldY, targetZoom, progress, offsetX = 0, offsetY = 0) {
  const k = easeInOutSine(clamp(progress));
  if (k <= 0.001) return cam;
  const goalCamX = (targetWorldX - CX) + offsetX;
  const goalCamY = (targetWorldY - CY) + offsetY;
  return {
    ...cam,
    camX: lerp(cam.camX, goalCamX, k),
    camY: lerp(cam.camY, goalCamY, k),
    zoom: lerp(cam.zoom, targetZoom, k),
  };
}

// 3) Planted Heroic Low-Angle Stop (locks camera to a fixed world coordinate for ZERO sliding on scale HUD!)
export function applyPlantedStopFraming(cam, lockedStopWorldX, baseOriginX, targetZoom, progress, offsetX = -70, offsetY = -26) {
  const k = easeInOutSine(clamp(progress));
  if (k <= 0.001) return cam;
  return {
    ...cam,
    camX: lerp(cam.camX, (lockedStopWorldX - baseOriginX) + offsetX, k),
    camY: lerp(cam.camY, offsetY, k),
    zoom: lerp(cam.zoom, targetZoom, k),
  };
}

// 4) Sudden-Stop Camera Overshoot & Elastic Settle (for hard brakes / sudden halts)
export function computeBrakeOvershootSettle(t, brakeStartT, settleDur = 0.55, maxOvershootPx = 56) {
  const u = clamp((t - brakeStartT) / Math.max(0.05, settleDur));
  if (t < brakeStartT || u >= 1.0) return 0;
  return Math.sin(u * Math.PI) * (1 - u) * maxOvershootPx;
}

// 5) Calm Slow Closing Push-In + Smooth Pre-Ease toward Frame-0 Pose (prevents scale jumps on loop!)
export function applyClosingPushInAndLoopPreEase(cam, t, closingStartT, totalDur, frame0Cam, worldOffsetX = 0, opts = {}) {
  const { pushZoom = 0.055, preEaseDur = 1.05, preEaseStrength = 0.55 } = opts;
  let out = { ...cam };
  if (t >= closingStartT) {
    const pushK = easeInOutSine(clamp((t - closingStartT) / Math.max(0.3, totalDur - closingStartT - 0.5)));
    out.zoom += pushZoom * pushK;
  }
  if (t >= totalDur - preEaseDur) {
    const preK = easeInOutSine(clamp((t - (totalDur - preEaseDur)) / Math.max(0.2, preEaseDur * 0.6))) * preEaseStrength;
    out.camX = lerp(out.camX, worldOffsetX + (frame0Cam.camX || 0), preK);
    out.camY = lerp(out.camY, frame0Cam.camY || 0, preK);
    out.zoom = lerp(out.zoom, frame0Cam.zoom || 1.0, preK);
  }
  return out;
}

// 6) Safe Center-Framing Guardrail: shifts/zooms camera so [subjectMinWorldX..subjectMaxWorldX] never clips screen edges!
export function clampCameraToSafeBounds(cam, subjectMinWorldX, subjectMaxWorldX, marginPx = 56) {
  const availW = W - marginPx * 2;
  const spanWorld = Math.max(1, subjectMaxWorldX - subjectMinWorldX);
  let safeZoom = cam.zoom;
  if (spanWorld * safeZoom > availW) {
    safeZoom = availW / spanWorld;
  }
  const halfVisWorld = (W * 0.5 - marginPx) / safeZoom;
  const centerWorld = CX + cam.camX;
  let safeCenterWorld = centerWorld;
  if (subjectMaxWorldX - safeCenterWorld > halfVisWorld) {
    safeCenterWorld = subjectMaxWorldX - halfVisWorld;
  }
  if (safeCenterWorld - subjectMinWorldX > halfVisWorld) {
    safeCenterWorld = subjectMinWorldX + halfVisWorld;
  }
  return {
    ...cam,
    camX: safeCenterWorld - CX,
    zoom: safeZoom,
  };
}

// Compute camera pose for each shot in our story timeline
export function getCameraForShot(shotId, t, shotStart, shotEnd) {
  const p = clamp((t - shotStart) / Math.max(0.01, shotEnd - shotStart));
  const cam = { camX: 0, camY: 0, zoom: 1.0, rot: 0, orbitYaw: 0, shakeX: 0, shakeY: 0 };

  if (shotId === "S01") {
    // Establishing wide -> medium lateral tracking + smooth push-in
    const e = easeInOutSine(p);
    cam.camX = lerp(S01_FRAME0_CAM.camX, 18, e);
    cam.camY = lerp(S01_FRAME0_CAM.camY, 8, e);
    cam.zoom = lerp(S01_FRAME0_CAM.zoom, 1.04, e);
    cam.orbitYaw = lerp(0, 0.04, e);
  } else if (shotId === "S02") {
    // Tilt-down with heavy weight settle, then hold cleanly for reading "200 كيلو وزن"
    const settle = easeOutCubic(clamp(p / 0.56));
    cam.camX = lerp(8, 0, settle);
    cam.camY = lerp(-46, 22, settle);
    cam.zoom = lerp(1.01, 1.06, settle);
    // Crisp damped impact shake when counter slams 200 (6.42s)
    if (t > 6.38 && t < 6.66) {
      const d = 1 - (t - 6.38) / 0.28;
      cam.shakeX = Math.sin(t * 95) * 6.5 * d;
      cam.shakeY = Math.cos(t * 110) * 5.5 * d;
    }
  } else if (shotId === "S03") {
    // Match-cut push-in straight toward the glowing heart, then calm hold for "0.5%"
    const e = easeInOutCubic(clamp(p / 0.58));
    cam.camX = lerp(0, 62, e);
    cam.camY = lerp(8, -22, e);
    cam.zoom = lerp(1.04, 1.18, e);
  } else if (shotId === "S10") {
    // Wide open savannah pull-out + lateral pan following fleeing gazelle
    const e = easeInOutSine(p);
    cam.camX = lerp(-68, 95, e);
    cam.camY = lerp(6, -12, e);
    cam.zoom = lerp(1.02, 0.85, e);
    cam.orbitYaw = lerp(-0.04, 0.06, e);
  } else if (shotId === "S18") {
    // Heroic 2.5D parallax orbit around lion + integrated dark mane collar!
    const e = easeInOutSine(p);
    cam.camX = lerp(-42, 42, e);
    cam.camY = lerp(-8, 6, e);
    cam.zoom = lerp(1.02, 1.09, e);
    cam.orbitYaw = lerp(-0.22, 0.22, e);
  } else if (shotId === "S20") {
    // Subtle orbit -> heroic locked hold -> exact loop match to S01_FRAME0_CAM during final 0.5s!
    if (t < 75.2) {
      const e = easeInOutSine(clamp((t - 73.65) / 1.55));
      cam.orbitYaw = lerp(-0.14, 0.0, e);
      cam.zoom = lerp(1.02, 1.05, e);
    } else if (t < 78.73) {
      cam.zoom = 1.05;
    } else {
      const lp = easeInOutSine(clamp((t - 78.73) / 0.5));
      cam.camX = lerp(0, S01_FRAME0_CAM.camX, lp);
      cam.camY = lerp(0, S01_FRAME0_CAM.camY, lp);
      cam.zoom = lerp(1.05, S01_FRAME0_CAM.zoom, lp);
      cam.orbitYaw = 0;
    }
  }
  return cam;
}
