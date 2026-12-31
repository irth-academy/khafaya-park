// living_idle.js — Reusable Living Creature Secondary Motion & Ground Particles
// Gives standing & sprinting 2D animals real biological life:
//   - Natural periodic eye blinks (smoothly zeroed at loop boundaries!)
//   - Subtle predator ear twitches
//   - Secondary mane/fur wind follow-through
//   - Flying dirt clods & pebbles kicked up behind sprinting paws!

import { clamp } from "./motion_fx.js";

// Natural quick eye blink (0 = open, 1 = fully closed), 0.16s blink duration every `period` seconds
export function computeBlink(t, period = 3.1, offset = 1.15, loopMute = 1.0) {
  if (loopMute <= 0.02) return 0;
  const phase = ((t + offset) % period + period) % period;
  const blinkDur = 0.16;
  if (phase > blinkDur) return 0;
  return Math.sin((phase / blinkDur) * Math.PI) * clamp(loopMute);
}

// Quick alert ear flick (~0.24s double twitch every `period` seconds)
export function computeEarTwitch(t, period = 4.3, offset = 0.6, loopMute = 1.0) {
  if (loopMute <= 0.02) return 0;
  const phase = ((t + offset) % period + period) % period;
  if (phase > 0.24) return 0;
  return Math.sin((phase / 0.24) * Math.PI * 2) * 0.16 * clamp(loopMute);
}

// Gentle wind wave driving mane/tail secondary follow-through
export function computeManeWind(t, strength = 1.0) {
  return (Math.sin(t * 3.1) * 0.65 + Math.sin(t * 5.7 + 1.2) * 0.35) * strength;
}

// Flying dirt clods & pebbles kicked up from planted/pushing paws during fast sprint/gallop
export function drawPawDirtBurst(ctx, pawContacts, t, intensity = 0.0) {
  const k = clamp(intensity);
  if (k <= 0.02 || !pawContacts || !pawContacts.length) return;
  ctx.save();
  for (let pi = 0; pi < pawContacts.length; pi++) {
    const p = pawContacts[pi];
    for (let i = 0; i < 6; i++) {
      const seed = pi * 17 + i * 31;
      const life = ((t * (2.6 + (i % 3) * 0.65) + (seed % 100) / 100) % 1.0);
      const vx = -110 - (seed % 130);
      const vy0 = -95 - (seed % 85);
      const px = p.x - 16 + vx * life * k;
      const py = p.y - 2 + vy0 * life + 260 * life * life;
      if (py > p.y + 18) continue;
      const r = (2.8 + (i % 4) * 1.4) * (1 - life * 0.55) * k;
      const a = (1 - life) * 0.78 * k;
      ctx.fillStyle = i % 2 === 0
        ? `rgba(74, 42, 16, ${a.toFixed(3)})`
        : `rgba(148, 98, 44, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(px, py, r * 1.3, r * 0.85, life * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
