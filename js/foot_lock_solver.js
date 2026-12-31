// foot_lock_solver.js — Mathematically Zero-Slip World-Space Foot-Locking Locomotion Engine
// Guarantees 0.00 px foot sliding during STANCE across any speed profile:
//   Stand -> Slow Predator Stalk -> Freeze -> Explosive Sprint -> Full Gallop -> Hard Brake Stop!
// Both Creature, Prey, Paw Shadows, and Ground Grass share the EXACT SAME parallax=1.00 world space.
// NOTE (Scope): Tested and verified specifically on 4-legged quadrupeds (2 front + 2 hind limbs).
// Non-quadruped creatures (birds, fish, insects, snakes) require a dedicated locomotion module.

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOutCubic = (t) => {
  const u = clamp(t);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};

export const LION_SCALE = 1.32;
export const LION_BASE_Y = 936;
export const GROUND_LOCAL_Y = 286;
export const GROUND_WORLD_Y = LION_BASE_Y + GROUND_LOCAL_Y * LION_SCALE; // 1313.52 exact shared ground plane!

// Rest shoulder/hip local X offsets (matching lion_rig_full.js)
const LEG_META = [
  { id: "farF",  isFront: true,  isFar: true,  jointLocalX: 134,  jointLocalY: 8,  initOffX: -28, pair: "nearF" },
  { id: "nearF", isFront: true,  isFar: false, jointLocalX: 138,  jointLocalY: 12, initOffX: +42, pair: "farF"  },
  { id: "farH",  isFront: false, isFar: true,  jointLocalX: -196, jointLocalY: 10, initOffX: +36, pair: "nearH" },
  { id: "nearH", isFront: false, isFar: false, jointLocalX: -192, jointLocalY: 14, initOffX: -38, pair: "farH"  },
];

/**
 * Pre-simulates the entire timeline at 120 Hz so any timestamp t can be queried deterministically
 * (supports parallel multi-worker rendering with 100% bit-identical foot states!).
 *
 * `profileFn(t)` returns:
 *   { speed, crouch, gallop }
 */
export function buildLocomotionTrack(durationSec, startWorldX, profileFn, scale = LION_SCALE) {
  const SUB_HZ = 120;
  const dt = 1 / SUB_HZ;
  const steps = Math.ceil(durationSec * SUB_HZ) + 2;

  let worldX = startWorldX;
  const legs = {};
  for (const m of LEG_META) {
    const jx = worldX + m.jointLocalX * scale;
    legs[m.id] = {
      ...m,
      state: "STANCE",
      footWorldX: jx + m.initOffX,
      footWorldY: GROUND_WORLD_Y,
      swingStartX: jx + m.initOffX,
      swingTargetX: jx + m.initOffX,
      swingP: 0,
      swingDur: 0.34,
      liftH: 38,
      stanceId: 0,
    };
  }

  const samples = new Array(steps);
  let gallopPhase = 0;
  let smoothArch = 0;
  let smoothBound = 0;

  for (let i = 0; i < steps; i++) {
    const t = i * dt;
    const prof = profileFn(t);
    const speed = prof.speed || 0;
    const crouch = clamp(prof.crouch || 0);
    const gallop = clamp(prof.gallop || 0);

    // Advance lion body in real world coordinates!
    if (i > 0) {
      worldX += speed * dt;
      gallopPhase += (speed / 44) * gallop * dt;
    }

    // Update each of the 4 legs:
    //   STANCE -> footWorldX is 100% LOCKED CONSTANT (0.000 px drift!) until hip/shoulder passes maxBackReach!
    //   SWING  -> clean parabolic lift & reach ahead to next touchdown world coordinate!
    for (const m of LEG_META) {
      const L = legs[m.id];
      const jointWorldX = worldX + m.jointLocalX * scale;
      const relX = L.footWorldX - jointWorldX;

      if (L.state === "STANCE") {
        // NEVER move footWorldX while planted!
        L.footWorldY = GROUND_WORLD_Y;
        const maxBack = lerp(74, 138, gallop) * (1 - crouch * 0.14);
        const opp = legs[m.pair];
        const oppBlocking = (opp.state === "SWING" && opp.swingP < (gallop > 0.45 ? 0.28 : 0.62));
        if (speed > 8 && relX < -maxBack && !oppBlocking) {
          L.state = "SWING";
          L.swingStartX = L.footWorldX;
          L.swingP = 0;
          // Swing duration scales inversely with speed so fast gallop feels explosive & stalk feels deliberate!
          const baseDur = lerp(0.38, 0.19, gallop);
          L.swingDur = clamp(baseDur * (speed > 380 ? 380 / speed : 1.0), 0.15, 0.42);
          L.liftH = lerp(34, 92, gallop) * (1 - crouch * 0.25);
          // Predict future joint position at touchdown + natural forward reach
          const forwardReach = lerp(72, 146, gallop) * (1 - crouch * 0.12);
          L.swingTargetX = jointWorldX + speed * L.swingDur + forwardReach;
        }
      } else {
        L.swingP += dt / L.swingDur;
        if (L.swingP >= 1.0) {
          L.state = "STANCE";
          L.footWorldX = L.swingTargetX;
          L.footWorldY = GROUND_WORLD_Y;
          L.swingP = 0;
          L.stanceId += 1;
        } else {
          const e = easeInOutCubic(L.swingP);
          L.footWorldX = lerp(L.swingStartX, L.swingTargetX, e);
          L.footWorldY = GROUND_WORLD_Y - Math.sin(L.swingP * Math.PI) * L.liftH;
        }
      }
    }

    // Smooth biomechanical spine flexion COUPLED DIRECTLY to actual front/hind paw gathering!
    //   - Paws gathered close together -> spine smoothly arches UP (+arch)
    //   - Paws extended far apart      -> spine smoothly stretches FLAT (-arch)
    // Low-pass filtered so it NEVER bounces like a fast spring/accordion!
    const avgFrontX = (legs.nearF.footWorldX + legs.farF.footWorldX) * 0.5;
    const avgHindX = (legs.nearH.footWorldX + legs.farH.footWorldX) * 0.5;
    const restSpan = (136 - (-194)) * scale; // ~435.6 px natural standing span
    const spanDelta = (restSpan - (avgFrontX - avgHindX)) / 120; // >0 when gathered, <0 when extended
    const targetArch = gallop > 0.05 ? clamp(spanDelta, -1.0, 1.0) * 8.5 * gallop : 0;
    smoothArch += (targetArch - smoothArch) * 0.12;

    const airborneCount = LEG_META.reduce((acc, m) => acc + (legs[m.id].state === "SWING" ? 1 : 0), 0);
    const targetBound = gallop > 0.10 ? -(airborneCount / 4) * 11.0 * gallop : 0;
    smoothBound += (targetBound - smoothBound) * 0.12;

    samples[i] = {
      t,
      worldX,
      speed,
      crouch,
      gallop,
      gallopPhase,
      boundY: smoothBound,
      spineArch: smoothArch,
      feet: {
        farF:  { x: legs.farF.footWorldX,  y: legs.farF.footWorldY,  stance: legs.farF.state === "STANCE",  lifted: clamp((GROUND_WORLD_Y - legs.farF.footWorldY) / 70),  stanceId: legs.farF.stanceId },
        nearF: { x: legs.nearF.footWorldX, y: legs.nearF.footWorldY, stance: legs.nearF.state === "STANCE", lifted: clamp((GROUND_WORLD_Y - legs.nearF.footWorldY) / 70), stanceId: legs.nearF.stanceId },
        farH:  { x: legs.farH.footWorldX,  y: legs.farH.footWorldY,  stance: legs.farH.state === "STANCE",  lifted: clamp((GROUND_WORLD_Y - legs.farH.footWorldY) / 70),  stanceId: legs.farH.stanceId },
        nearH: { x: legs.nearH.footWorldX, y: legs.nearH.footWorldY, stance: legs.nearH.state === "STANCE", lifted: clamp((GROUND_WORLD_Y - legs.nearH.footWorldY) / 70), stanceId: legs.nearH.stanceId },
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
