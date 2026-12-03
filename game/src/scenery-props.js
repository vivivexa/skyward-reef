// Track furniture: roadside decor (round trees, kites), checkpoint arches and the
// FINISH gantry, plus the shared roundRect canvas helper the HUD/screens reuse.
// Sky backdrop lives in scenery-sky.js, island/road surface in scenery-island.js.

import { CHECKPOINT_COLORS, FIELD, RACE } from './config.js';
import { project } from './projection.js';
import { mulberry32 } from './race-state.js';
import { buildSkyDecor } from './scenery-sky.js';
import { wrapS } from './tracks.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Deterministic decor set for a track: trees and kites beside the road, sky set far off. */
export function buildDecor(track, seed) {
  const rng = mulberry32(seed * 7919 + track.length);
  const items = [];
  const step = 14;
  for (let s = 0; s < track.length; s += step) {
    if (rng() < 0.28) continue;
    const side = rng() < 0.5 ? -1 : 1;
    const lat = side * (RACE.roadHalfWidth + RACE.shoulder + 1.5 + rng() * 5);
    const w = track.worldAt(s + rng() * 6, lat);
    items.push({ kind: rng() < 0.72 ? 'tree' : 'kite', x: w.x, y: w.y, z: w.z, scale: 0.8 + rng() * 0.55, hue: rng(), phase: rng() * Math.PI * 2 });
  }
  // Guaranteed trees near the finish straight so the hero frames always have greenery.
  for (const [off, side] of [[-58, 1], [-34, -1], [-12, 1], [26, -1], [52, 1]]) {
    const w = track.worldAt(wrapS(track.finishS + off, track.length), side * (RACE.roadHalfWidth + RACE.shoulder + 2.6));
    items.push({ kind: 'tree', x: w.x, y: w.y, z: w.z, scale: 1.05, hue: rng(), phase: rng() * Math.PI * 2 });
  }
  const { balloons, clouds } = buildSkyDecor(track, rng);
  return { items, balloons, clouds };
}

function drawTree(ctx, x, y, scale, hue) {
  const r = 13 * scale;
  ctx.fillStyle = 'rgba(60, 50, 30, 0.25)';
  ctx.beginPath(); ctx.ellipse(x + 3, y + 3, r * 0.9, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a5a3a';
  ctx.lineWidth = 3.5 * scale;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - r * 0.7); ctx.stroke();
  const greens = ['#3f9e4d', '#57b24a', '#7ec850', '#2f8f5b'];
  ctx.fillStyle = greens[Math.floor(hue * greens.length) % greens.length];
  ctx.beginPath(); ctx.arc(x, y - r * 1.05, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 1.3, r * 0.45, 0, Math.PI * 2); ctx.fill();
}

function drawKite(ctx, x, y, scale, hue, time, phase) {
  const bob = Math.sin(time * 1.6 + phase) * 4;
  const ky = y - 46 * scale + bob;
  ctx.strokeStyle = 'rgba(40,50,70,0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 8 * scale, (y + ky) / 2, x, ky + 10 * scale);
  ctx.stroke();
  const colors = ['#ff6b57', '#ffd23e', '#2ec4b6', '#ff8fab'];
  const c = colors[Math.floor(hue * colors.length) % colors.length];
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(x, ky - 13 * scale);
  ctx.lineTo(x + 10 * scale, ky);
  ctx.lineTo(x, ky + 16 * scale);
  ctx.lineTo(x - 10 * scale, ky);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.moveTo(x, ky - 13 * scale);
  ctx.lineTo(x + 10 * scale, ky);
  ctx.lineTo(x, ky);
  ctx.closePath();
  ctx.fill();
}

/**
 * Depth-sorted draw entries for roadside decor, so the world assembler can
 * interleave cars at their correct screen depths.
 */
export function collectDecorEntries(ctx, cam, decor, time) {
  const entries = [];
  for (const item of decor.items) {
    const p = project(cam, item.x, item.y, item.z);
    if (p.sx < -70 || p.sx > FIELD.width + 70 || p.sy < -90 || p.sy > FIELD.height + 70) continue;
    entries.push({ sy: p.sy, draw: () => (item.kind === 'tree' ? drawTree(ctx, p.sx, p.sy, item.scale * cam.scale / 11, item.hue) : drawKite(ctx, p.sx, p.sy, item.scale * cam.scale / 11, item.hue, time, item.phase)) });
  }
  return entries;
}

function drawArch(ctx, cam, track, s, color, label) {
  const half = RACE.roadHalfWidth + 1.6;
  const leftW = track.worldAt(s, half);
  const rightW = track.worldAt(s, -half);
  const l = project(cam, leftW.x, leftW.y, leftW.z);
  const r = project(cam, rightW.x, rightW.y, rightW.z);
  if (l.sx < -220 || l.sx > FIELD.width + 220 || r.sx < -220 || r.sx > FIELD.width + 220) return;
  const lift = cam.scale * 7.2;
  const lt = { sx: l.sx, sy: l.sy - lift };
  const rt = { sx: r.sx, sy: r.sy - lift };
  // Pillars.
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(5, cam.scale * 0.55);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(l.sx, l.sy); ctx.lineTo(lt.sx, lt.sy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(r.sx, r.sy); ctx.lineTo(rt.sx, rt.sy); ctx.stroke();
  // Rainbow band across the top.
  const bands = ['#ff4b3e', '#ffd23e', '#2ec4b6', '#7b61ff'];
  bands.forEach((band, i) => {
    ctx.strokeStyle = band;
    ctx.lineWidth = Math.max(3, cam.scale * 0.34);
    const off = i * cam.scale * 0.34;
    ctx.beginPath();
    ctx.moveTo(lt.sx, lt.sy + off);
    ctx.quadraticCurveTo((lt.sx + rt.sx) / 2, Math.min(lt.sy, rt.sy) - cam.scale * 1.1 + off, rt.sx, rt.sy + off);
    ctx.stroke();
  });
  // Label chip.
  const mx = (lt.sx + rt.sx) / 2;
  const my = Math.min(lt.sy, rt.sy) - cam.scale * 1.5;
  ctx.font = `bold ${Math.max(13, cam.scale * 1.25)}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = 'rgba(20, 26, 38, 0.82)';
  roundRect(ctx, mx - w / 2, my - 13, w, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, mx, my + 1);
}

export function drawCheckpointArches(ctx, state, cam, time) {
  state.track.checkpointS.forEach((s, i) => {
    const isNext = state.player.cpIndex === i;
    const pulse = isNext ? 0.75 + Math.sin(time * 5) * 0.25 : 0.55;
    ctx.save();
    ctx.globalAlpha = pulse;
    drawArch(ctx, cam, state.track, s, CHECKPOINT_COLORS[i], `CP${i + 1}`);
    ctx.restore();
  });
}

/** The big checkered FINISH gantry — drawn after cars so it frames the action. */
export function drawFinishGantry(ctx, state, cam) {
  const track = state.track;
  const s = track.finishS;
  const half = RACE.roadHalfWidth + 2.2;
  const leftW = track.worldAt(s, half);
  const rightW = track.worldAt(s, -half);
  const l = project(cam, leftW.x, leftW.y, leftW.z);
  const r = project(cam, rightW.x, rightW.y, rightW.z);
  if (l.sx < -300 || l.sx > FIELD.width + 300 || r.sx < -300 || r.sx > FIELD.width + 300) return;
  const lift = cam.scale * 8.6;
  const topL = { sx: l.sx, sy: l.sy - lift };
  const topR = { sx: r.sx, sy: r.sy - lift };
  // Pillars rise from their own feet; the beam reads left-to-right so FINISH is never upside down.
  let lt = topL;
  let rt = topR;
  if (rt.sx < lt.sx) { const tmp = lt; lt = rt; rt = tmp; }
  // Pillars with checkered feet.
  for (const [base, top] of [[l, topL], [r, topR]]) {
    ctx.strokeStyle = '#2b3242';
    ctx.lineWidth = Math.max(7, cam.scale * 0.7);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(base.sx, base.sy); ctx.lineTo(top.sx, top.sy); ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(top.sx, top.sy, Math.max(5, cam.scale * 0.45), 0, Math.PI * 2); ctx.fill();
  }
  // Banner beam.
  const beamH = Math.max(26, cam.scale * 2.6);
  ctx.save();
  ctx.translate(lt.sx, lt.sy);
  const ang = Math.atan2(rt.sy - lt.sy, rt.sx - lt.sx);
  const len = Math.hypot(rt.sx - lt.sx, rt.sy - lt.sy);
  ctx.rotate(ang);
  ctx.fillStyle = '#2b3242';
  ctx.fillRect(0, -beamH / 2, len, beamH);
  // Checker strip.
  const cell = beamH / 2;
  for (let x = 0; x < len; x += cell) {
    for (let row = 0; row < 2; row++) {
      ctx.fillStyle = (Math.floor(x / cell) + row) % 2 === 0 ? '#ffffff' : '#22252b';
      ctx.fillRect(x, -beamH / 2 + row * cell, Math.min(cell, len - x), cell);
    }
  }
  // FINISH plate in the middle.
  const plateW = Math.min(len * 0.52, 230);
  ctx.fillStyle = '#ff4b3e';
  roundRect(ctx, len / 2 - plateW / 2, -beamH * 0.78, plateW, beamH * 1.56, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  roundRect(ctx, len / 2 - plateW / 2, -beamH * 0.78, plateW, beamH * 1.56, 8);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${beamH * 0.92}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINISH', len / 2, 2);
  ctx.restore();
}
