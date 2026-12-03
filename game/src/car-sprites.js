// Car rendering: three isometric silhouettes (Dart wedge, Kite wing, Barge hover hull)
// drawn with canvas paths, plus shadows, drift lean, layered boost flames and the
// player tag. Speed streaks and particles live in car-effects.js. Sprites are sized
// in screen pixels so cars stay big and readable.

import { drawSlipstreamStreaks, drawSpeedStreaks } from './car-effects.js';
import { headingAngle, metreLength, project } from './projection.js';
import { roundRect } from './scenery-props.js';

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

function bodyPath(ctx, L, W, classId) {
  ctx.beginPath();
  if (classId === 'dart') {
    ctx.moveTo(L * 0.52, 0);
    ctx.quadraticCurveTo(L * 0.3, -W * 0.34, L * 0.05, -W * 0.42);
    ctx.lineTo(-L * 0.34, -W * 0.46);
    ctx.quadraticCurveTo(-L * 0.5, -W * 0.3, -L * 0.5, 0);
    ctx.quadraticCurveTo(-L * 0.5, W * 0.3, -L * 0.34, W * 0.46);
    ctx.lineTo(L * 0.05, W * 0.42);
    ctx.quadraticCurveTo(L * 0.3, W * 0.34, L * 0.52, 0);
  } else if (classId === 'kite') {
    ctx.moveTo(L * 0.46, 0);
    ctx.quadraticCurveTo(L * 0.28, -W * 0.3, L * 0.02, -W * 0.36);
    ctx.lineTo(-L * 0.3, -W * 0.4);
    ctx.quadraticCurveTo(-L * 0.46, -W * 0.24, -L * 0.46, 0);
    ctx.quadraticCurveTo(-L * 0.46, W * 0.24, -L * 0.3, W * 0.4);
    ctx.lineTo(L * 0.02, W * 0.36);
    ctx.quadraticCurveTo(L * 0.28, W * 0.3, L * 0.46, 0);
  } else {
    // barge: wide rounded hover hull
    ctx.moveTo(L * 0.44, -W * 0.18);
    ctx.quadraticCurveTo(L * 0.5, 0, L * 0.44, W * 0.18);
    ctx.lineTo(L * 0.2, W * 0.44);
    ctx.quadraticCurveTo(-L * 0.1, W * 0.52, -L * 0.36, W * 0.4);
    ctx.quadraticCurveTo(-L * 0.5, W * 0.2, -L * 0.5, 0);
    ctx.quadraticCurveTo(-L * 0.5, -W * 0.2, -L * 0.36, -W * 0.4);
    ctx.quadraticCurveTo(-L * 0.1, -W * 0.52, L * 0.2, -W * 0.44);
    ctx.closePath();
  }
  ctx.closePath();
}

function drawWheels(ctx, L, W) {
  ctx.fillStyle = '#1d2129';
  const ww = L * 0.16;
  const wh = W * 0.16;
  for (const [x, y] of [[L * 0.28, -W * 0.48], [L * 0.28, W * 0.48], [-L * 0.32, -W * 0.48], [-L * 0.32, W * 0.48]]) {
    roundRect(ctx, x - ww / 2, y - wh / 2, ww, wh, wh * 0.4);
    ctx.fill();
  }
}

function drawFans(ctx, L, W, time) {
  for (const y of [-W * 0.3, W * 0.3]) {
    const x = -L * 0.18;
    const r = W * 0.21;
    ctx.fillStyle = '#2b3242';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = time * 22 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(x, y, r * 0.22, 0, Math.PI * 2); ctx.fill();
  }
}

/**
 * Draw one car sprite centred at (x, y), pointing along angle (screen radians).
 * length in pixels. opts: { isPlayer, boosting, drifting, time, number }
 */
export function drawCarSprite(ctx, x, y, angle, length, classId, color, opts = {}) {
  const W = length * (classId === 'barge' ? 0.6 : classId === 'kite' ? 0.52 : 0.44);
  const time = opts.time ?? 0;
  ctx.save();
  ctx.translate(x, y);
  // Shadow (screen-aligned ellipse, drawn before rotation).
  ctx.fillStyle = 'rgba(40, 35, 25, 0.32)';
  ctx.beginPath();
  ctx.ellipse(4, length * 0.1, length * 0.5, W * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  if (classId === 'barge') {
    ctx.fillStyle = 'rgba(120, 220, 255, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, length * 0.08, length * 0.52, W * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.rotate(angle);
  // Boost flame behind the car: layered teardrop (glow, orange body, yellow core,
  // pale tip) long enough to read as thrust at screenshot scale.
  if (opts.boosting) {
    const flick = 0.88 + Math.sin(time * 40) * 0.12;
    const fl = length * 0.64 * flick;
    const baseX = -length * 0.46;
    ctx.fillStyle = 'rgba(255, 110, 40, 0.32)';
    ctx.beginPath();
    ctx.moveTo(baseX, -W * 0.27);
    ctx.quadraticCurveTo(baseX - fl * 0.55, -W * 0.13, baseX - fl * 1.14, 0);
    ctx.quadraticCurveTo(baseX - fl * 0.55, W * 0.13, baseX, W * 0.27);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff7b2e';
    ctx.beginPath();
    ctx.moveTo(baseX, -W * 0.2);
    ctx.quadraticCurveTo(baseX - fl * 0.5, -W * 0.09, baseX - fl, 0);
    ctx.quadraticCurveTo(baseX - fl * 0.5, W * 0.09, baseX, W * 0.2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(baseX, -W * 0.12);
    ctx.quadraticCurveTo(baseX - fl * 0.36, -W * 0.05, baseX - fl * 0.68, 0);
    ctx.quadraticCurveTo(baseX - fl * 0.36, W * 0.05, baseX, W * 0.12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.moveTo(baseX, -W * 0.055);
    ctx.lineTo(baseX - fl * 0.4, 0);
    ctx.lineTo(baseX, W * 0.055);
    ctx.closePath(); ctx.fill();
  }
  if (classId !== 'barge') drawWheels(ctx, length, W);
  // Hull: dark side, then lighter top face offset up for a 3/4 look.
  bodyPath(ctx, length, W, classId);
  ctx.fillStyle = shade(color, 0.62);
  ctx.fill();
  ctx.save();
  ctx.translate(-length * 0.015, -length * 0.045);
  bodyPath(ctx, length * 0.96, W * 0.94, classId);
  ctx.fillStyle = color;
  ctx.fill();
  if (opts.isPlayer) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.2;
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(20,24,34,0.35)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  // Racing stripe.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-length * 0.3, -W * 0.07, length * 0.62, W * 0.14);
  // Canopy.
  ctx.fillStyle = '#22314a';
  ctx.beginPath();
  ctx.ellipse(-length * 0.04, 0, length * 0.17, W * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(170, 225, 255, 0.75)';
  ctx.beginPath();
  ctx.ellipse(length * 0.02, -W * 0.06, length * 0.08, W * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Class features.
  if (classId === 'dart') {
    ctx.fillStyle = shade(color, 0.8);
    ctx.beginPath();
    ctx.moveTo(-length * 0.42, 0);
    ctx.lineTo(-length * 0.24, -W * 0.05);
    ctx.lineTo(-length * 0.24, W * 0.05);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b3242';
    ctx.fillRect(-length * 0.52, -W * 0.3, length * 0.07, W * 0.6);
  } else if (classId === 'kite') {
    ctx.fillStyle = shade(color, 0.78);
    roundRect(ctx, -length * 0.5, -W * 0.72, length * 0.13, W * 1.44, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-length * 0.5, -W * 0.72, length * 0.13, W * 0.16);
    ctx.fillRect(-length * 0.5, W * 0.56, length * 0.13, W * 0.16);
  } else {
    drawFans(ctx, length, W, time);
  }
  // Number roundel.
  if (opts.number !== undefined) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(length * 0.24, 0, W * 0.17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#22252b';
    ctx.font = `bold ${Math.round(W * 0.24)}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(opts.number), length * 0.24, 1);
  }
  ctx.restore();
}

function drawPlayerTag(ctx, x, y, time) {
  const bob = Math.sin(time * 3) * 2;
  const ty = y - 52 + bob;
  ctx.fillStyle = '#ff4b3e';
  roundRect(ctx, x - 26, ty - 12, 52, 22, 7);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  roundRect(ctx, x - 26, ty - 12, 52, 22, 7);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('YOU', x, ty);
  ctx.beginPath();
  ctx.moveTo(x - 6, ty + 11);
  ctx.lineTo(x + 6, ty + 11);
  ctx.lineTo(x, ty + 20);
  ctx.closePath();
  ctx.fillStyle = '#ff4b3e';
  ctx.fill();
}

/** Queue car draw entries (depth-sorted by scenery-island.drawWorld via the entries array). */
export function queueCars(ctx, state, entries, time) {
  const cam = state.cam;
  const playerProgress = state.player.progress;
  for (const racer of state.racers) {
    const w = state.track.worldAt(racer.s, racer.lat);
    const p = project(cam, w.x, w.y, w.z);
    if (p.sx < -180 || p.sx > 1460 || p.sy < -160 || p.sy > 880) continue;
    const baseAngle = headingAngle(w.tx, w.ty);
    const driftAngle = racer.drifting ? racer.driftDir * 0.3 : 0;
    const angle = baseAngle + driftAngle + racer.lean * 0.08;
    const length = Math.max(94, Math.min(150, 5.4 * metreLength(cam, w.tx, w.ty) * 1.55));
    // Speed streaks: full strength on the player, softer on the nearest rivals
    // (within 16 m of track progress) and on anyone boosting, so the pack's
    // velocity reads without every car trailing lines.
    let streak = Math.max(0, Math.min(1, (racer.speed - 33) / 22));
    if (!racer.isPlayer) {
      const nearPlayer = Math.abs(racer.progress - playerProgress) < 16;
      streak = nearPlayer || racer.boosting ? streak * 0.55 : 0;
    }
    entries.push({
      sy: p.sy,
      draw: () => {
        drawSpeedStreaks(ctx, p.sx, p.sy, baseAngle, length, streak, time, racer.gridSlot * 1.31);
        if (racer.slipstream) drawSlipstreamStreaks(ctx, p.sx, p.sy, baseAngle, length, time);
        drawCarSprite(ctx, p.sx, p.sy, angle, length, racer.classId, racer.color, {
          isPlayer: racer.isPlayer,
          boosting: racer.boosting,
          drifting: racer.drifting,
          time,
          number: racer.gridSlot + 1,
        });
        if (racer.isPlayer) drawPlayerTag(ctx, p.sx, p.sy, time);
      },
    });
  }
}

