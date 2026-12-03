// Speed and particle effects that dress the cars: slipstream wakes, wind streaks
// at speed, the frame-edge speed vignette, and world-space particles (drift smoke,
// cloud spray, sparks). Car bodies live in car-sprites.js; skid marks are stamped
// by physics.js and drawn by scenery-island.js.

import { FIELD } from './config.js';
import { headingAngle, project } from './projection.js';

export function drawSlipstreamStreaks(ctx, x, y, angle, length, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (const off of [-0.34, 0, 0.34]) {
    const wob = Math.sin(time * 14 + off * 9) * 3;
    ctx.beginPath();
    ctx.moveTo(-length * 0.55, length * off * 0.5 + wob);
    ctx.quadraticCurveTo(-length * 0.85, length * off * 0.42 + wob, -length * 1.15, length * off * 0.3 + wob);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Thin wind streaks streaming past a fast car along its travel direction.
 * intensity 0..1 scales length and opacity; gradient tails keep them wispy
 * rather than solid sticks, so a still frame reads as motion without clutter.
 */
export function drawSpeedStreaks(ctx, x, y, angle, length, intensity, time, phase) {
  if (intensity <= 0.02) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = 'round';
  const lanes = [-0.6, -0.36, -0.13, 0.13, 0.36, 0.6];
  lanes.forEach((lane, i) => {
    const wob = Math.sin(time * 17 + phase + i * 1.7) * 2.4;
    const startX = -length * (0.3 + (i % 3) * 0.09);
    const len = length * (0.95 + intensity * 1.05) * (0.72 + ((i * 37) % 10) / 24);
    const yy = length * lane * 0.44 + wob;
    const grad = ctx.createLinearGradient(startX, yy, startX - len, yy);
    grad.addColorStop(0, `rgba(255, 255, 255, ${0.64 * intensity})`);
    grad.addColorStop(0.55, `rgba(210, 240, 255, ${0.32 * intensity})`);
    grad.addColorStop(1, 'rgba(210, 240, 255, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.7 + intensity * 1.3;
    ctx.beginPath();
    ctx.moveTo(startX, yy);
    ctx.lineTo(startX - len, yy + wob * 0.35);
    ctx.stroke();
  });
  ctx.restore();
}

/**
 * Subtle wind lines at the frame edges once the player passes 150 km/h,
 * angled against the travel direction. Drawn under the HUD so panels stay clean.
 */
export function drawSpeedVignette(ctx, state, time) {
  const kmh = state.player.speed * 3.6;
  if (kmh <= 150 || state.phase !== 'racing') return;
  const k = Math.min(1, (kmh - 150) / 45);
  const w = state.track.worldAt(state.player.s, state.player.lat);
  const ang = headingAngle(w.tx, w.ty);
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const t = (i * 97.3 + time * 240) % 720;
    const ex = side < 0 ? 20 + (i % 4) * 15 : FIELD.width - 20 - (i % 4) * 15;
    const ey = 50 + t * 0.84;
    const len = (24 + (i % 5) * 9) * (0.6 + k * 0.7);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.18 + k * 0.22})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - dx * len, ey - dy * len);
    ctx.stroke();
  }
  ctx.restore();
}

/** Particles: drift smoke, cloud spray, sparks — projected from world space. */
export function drawParticles(ctx, state) {
  const cam = state.cam;
  for (const p of state.particles) {
    const s = project(cam, p.x, p.y, p.z);
    const fade = 1 - p.life / p.ttl;
    const r = p.size * cam.scale * (0.7 + (p.life / p.ttl) * 0.9);
    if (p.kind === 'smoke') {
      // Layered plume: wide faint halo, denser core, bright top rim — overlapping
      // puffs build a thick drift cloud instead of flat single discs.
      ctx.fillStyle = `rgba(233, 237, 244, ${0.2 * fade})`;
      ctx.beginPath(); ctx.arc(s.sx, s.sy, r * 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(242, 243, 247, ${0.5 * fade})`;
      ctx.beginPath(); ctx.arc(s.sx, s.sy, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${0.34 * fade})`;
      ctx.beginPath(); ctx.arc(s.sx - r * 0.25, s.sy - r * 0.32, r * 0.55, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'spray') {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * fade})`;
      ctx.beginPath(); ctx.arc(s.sx, s.sy, r * 0.7, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = `rgba(255, 190, 60, ${fade})`;
      ctx.beginPath(); ctx.arc(s.sx, s.sy, Math.max(1.6, r * 0.4), 0, Math.PI * 2); ctx.fill();
    }
  }
}
