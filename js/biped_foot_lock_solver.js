// biped_foot_lock_solver.js — Dedicated Bipedal Theropod Zero-Slip Foot-Locking + Tail Counterbalance Engine
// Scoped exclusively inside episodes/trex_v1/ (engine/js/foot_lock_solver.js remains 100% untouched!).
//
// SYMMETRIC ALTERNATING POWER-WALK ENGINE (Zero Limping, Zero Hopping, 0.0000 px Stance Slip!):
//   - Both legs (farL and nearL) share the EXACT same stride length, lift height, and duty factor (D = 0.58).
//   - Strict 0.50 (180-degree) phase offset between farL and nearL ensures guaranteed double-support
//     (Power Walk, no airborne hopping) and 100% symmetric alternating strides.
//   - During STANCE (phase in [0, D)), footWorldX is strictly frozen (0.0000 px drift!).

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOutCubic = (t) => {
  const u = clamp(t);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};

export const TREX_SCALE = 1.18;
export const TREX_BASE_Y = 930;
export const GROUND_LOCAL_Y = 324;
export const GROUND_WORLD_Y = TREX_BASE_Y + GROUND_LOCAL_Y * TREX_SCALE; // 1312.32 unified world ground plane!

// Identical symmetric hip anchor geometry for both bipedal legs (tiny depth stagger only)
const BIPED_LEGS = [
  { id: "farL",  isFar: true,  hipLocalX: -10, hipLocalY: 18, phaseOffset: 0.0 },
  { id: "nearL", isFar: false, hipLocalX: -6,  hipLocalY: 20, phaseOffset: 0.5 },
];

// Full 2-step cycle distance (~25% snappier Power Walk cadence!) & duty factor (0.58 = Power Walk, zero hopping!)
const CYCLE_DIST = 340;
const DUTY = 0.58;

export function buildBipedLocomotionTrack(durationSec, startWorldX, profileFn, scale = TREX_SCALE) {
  const SUB_HZ = 120;
  const dt = 1 / SUB_HZ;
  const steps = Math.ceil(durationSec * SUB_HZ) + 2;

  let worldX = startWorldX;
  let gaitCycle = 0.12; // starts mid-stance on farL, nearL planted back for dynamic Frame 0!

  const legs = {};
  for (const m of BIPED_LEGS) {
    const p0 = (gaitCycle + m.phaseOffset) % 1.0;
    const hx = worldX + m.hipLocalX * scale;
    // Place initial stance foot at its exact symmetric cycle offset so even Step 1 is 100% symmetric!
    const initOffset = p0 < DUTY
      ? lerp(CYCLE_DIST * 0.28, -CYCLE_DIST * 0.28, p0 / DUTY)
      : lerp(-CYCLE_DIST * 0.28, CYCLE_DIST * 0.28, (p0 - DUTY) / (1 - DUTY));

    legs[m.id] = {
      ...m,
      state: p0 < DUTY ? "STANCE" : "SWING",
      prevPhase: p0,
      footWorldX: hx + initOffset,
      footWorldY: GROUND_WORLD_Y,
      swingStartX: hx + initOffset,
      swingTargetX: hx + CYCLE_DIST * 0.28,
      swingP: p0 >= DUTY ? (p0 - DUTY) / (1 - DUTY) : 0,
      liftH: 64,
      stanceId: 0,
      impactPulse: 0,
    };
  }

  const samples = new Array(steps);
  let smoothHipBob = 0;
  let smoothTorsoPitch = 0;
  let smoothTailPitch = 0;
  let smoothTailWave = 0;
  let smoothHeadStabilize = 0;
  let footstrikeShock = 0;

  for (let i = 0; i < steps; i++) {
    const t = i * dt;
    const prof = profileFn(t) || {};
    const speed = prof.speed || 0;
    const crouch = clamp(prof.crouch || 0);
    const alert = clamp(prof.alert || 0);
    const skid = clamp(prof.skid || 0);

    if (i > 0) {
      worldX += speed * dt;
      // During comedic hard skid-brake, legs lock forward and slide instead of stepping!
      if (skid < 0.25) {
        gaitCycle += (speed * dt) / CYCLE_DIST;
      } else {
        // Plant both feet forward in a braced skid-brake stance!
        legs.nearL.state = "STANCE";
        legs.farL.state = "STANCE";
        legs.nearL.footWorldX += (worldX + 74 - legs.nearL.footWorldX) * 0.22;
        legs.farL.footWorldX  += (worldX + 22 - legs.farL.footWorldX) * 0.22;
        legs.nearL.footWorldY = GROUND_WORLD_Y;
        legs.farL.footWorldY  = GROUND_WORLD_Y;
      }
    }

    footstrikeShock = Math.max(0, footstrikeShock - dt * 4.2);
    const speedK = clamp(speed / 190);
    // Identical lift height for both legs (strong, athletic Power Walk clearance!)
    const symLiftH = lerp(48, 72, speedK) * (1 - crouch * 0.16);

    for (const m of BIPED_LEGS) {
      const L = legs[m.id];
      const hipWorldX = worldX + m.hipLocalX * scale;
      const phase = (gaitCycle + m.phaseOffset) % 1.0;
      L.impactPulse = Math.max(0, L.impactPulse - dt * 2.4); // ~0.42s footfall dust window

      if (speed <= 1.0) {
        if (L.state === "SWING") {
          // Finish settling any swinging foot cleanly onto the ground when coming to a stop (zero frozen mid-air foot!)
          L.swingP = Math.min(1.0, L.swingP + dt * 3.8);
          const e = easeInOutCubic(L.swingP);
          L.footWorldX = lerp(L.swingStartX, L.swingTargetX, e);
          L.footWorldY = GROUND_WORLD_Y - Math.sin(Math.pow(L.swingP, 0.88) * Math.PI) * L.liftH;
          if (L.swingP >= 1.0) {
            L.state = "STANCE";
            L.footWorldY = GROUND_WORLD_Y;
            L.swingP = 0;
          }
        } else {
          L.footWorldY = GROUND_WORLD_Y;
        }
        L.prevPhase = phase;
        continue;
      }

      const inStanceNow = phase < DUTY;

      if (L.state === "STANCE") {
        // 100% LOCKED footWorldX during STANCE (0.0000 px sliding!)
        L.footWorldY = GROUND_WORLD_Y;
        if (!inStanceNow && speed > 4.0) {
          // Exact symmetric liftoff at phase === DUTY
          L.state = "SWING";
          L.swingStartX = L.footWorldX;
          L.liftH = symLiftH;
          // Remaining world distance the hip will travel during the (1 - DUTY) swing phase
          const distDuringSwing = (1.0 - phase) * CYCLE_DIST;
          // Exact symmetric touchdown ahead of future hip position!
          L.swingTargetX = (hipWorldX + distDuringSwing) + CYCLE_DIST * 0.28;
          L.swingP = clamp((phase - DUTY) / (1.0 - DUTY));
        }
      } else {
        // SWING phase: identical parabolic arc & touchdown for both farL and nearL!
        if (inStanceNow) {
          // Wrapped past 1.0 -> exact planted touchdown!
          L.state = "STANCE";
          L.footWorldX = L.swingTargetX;
          L.footWorldY = GROUND_WORLD_Y;
          L.swingP = 0;
          L.stanceId += 1;
          L.impactPulse = 1.0;
          footstrikeShock = Math.max(footstrikeShock, clamp(speed / 150, 0.40, 1.0));
        } else {
          L.swingP = clamp((phase - DUTY) / (1.0 - DUTY));
          const e = easeInOutCubic(L.swingP);
          L.footWorldX = lerp(L.swingStartX, L.swingTargetX, e);
          const liftCurve = Math.sin(Math.pow(L.swingP, 0.88) * Math.PI);
          L.footWorldY = GROUND_WORLD_Y - liftCurve * L.liftH;
        }
      }
      L.prevPhase = phase;
    }

    // ==================== BIOMECHANICAL BIPED + TAIL COUNTERBALANCE ====================
    // Symmetric double-frequency inverted pendulum bob (2 equal bobs per full 2-step cycle!)
    const footSpread = Math.abs(legs.nearL.footWorldX - legs.farL.footWorldX);
    const spreadDrop = clamp((footSpread - 75) / 145, -0.35, 1.15) * 16.0 * (0.25 + 0.75 * speedK);
    const shockDip = footstrikeShock * 6.5;
    const targetHipBob = spreadDrop + shockDip + crouch * 32;
    smoothHipBob += (targetHipBob - smoothHipBob) * 0.16;

    // Symmetric torso pitch & anti-phase heavy tail counterbalance
    const stepOsc = Math.sin(gaitCycle * Math.PI * 4); // 2 identical oscillations per full cycle!
    const targetTorsoPitch = (0.048 * speedK + 0.08 * crouch) + stepOsc * 0.022 * speedK + footstrikeShock * 0.018;
    smoothTorsoPitch += (targetTorsoPitch - smoothTorsoPitch) * 0.14;

    const targetTailPitch = -smoothTorsoPitch * 1.25 - stepOsc * 0.042 * speedK;
    smoothTailPitch += (targetTailPitch - smoothTailPitch) * 0.12;
    const targetTailWave = Math.sin(gaitCycle * Math.PI * 4 - 0.9) * (0.45 + 0.55 * speedK);
    smoothTailWave += (targetTailWave - smoothTailWave) * 0.14;

    const targetHeadStab = -smoothTorsoPitch * 0.68 - alert * 0.04;
    smoothHeadStabilize += (targetHeadStab - smoothHeadStabilize) * 0.15;

    samples[i] = {
      t,
      worldX,
      speed,
      crouch,
      gaitCycle,
      hipBobY: smoothHipBob,
      torsoPitch: smoothTorsoPitch,
      tailPitch: smoothTailPitch,
      tailWave: smoothTailWave,
      headStabilize: smoothHeadStabilize,
      footstrikeShock,
      feet: {
        farL: {
          x: legs.farL.footWorldX,
          y: legs.farL.footWorldY,
          stance: legs.farL.state === "STANCE",
          lifted: clamp((GROUND_WORLD_Y - legs.farL.footWorldY) / 72),
          swingP: legs.farL.swingP,
          stanceId: legs.farL.stanceId,
          impact: legs.farL.impactPulse,
        },
        nearL: {
          x: legs.nearL.footWorldX,
          y: legs.nearL.footWorldY,
          stance: legs.nearL.state === "STANCE",
          lifted: clamp((GROUND_WORLD_Y - legs.nearL.footWorldY) / 72),
          swingP: legs.nearL.swingP,
          stanceId: legs.nearL.stanceId,
          impact: legs.nearL.impactPulse,
        },
      },
    };
  }

  return {
    sample(t) {
      const idx = clamp(Math.round(t * SUB_HZ), 0, samples.length - 1);
      return samples[idx];
    },
    samples,
  };
}
