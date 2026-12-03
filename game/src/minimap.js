// Minimap: a clean top-down outline of the circuit with car dots, the player ringed,
// checkpoint ticks and a labelled FINISH flag. Also draws track previews for select cards.

import { CHECKPOINT_COLORS } from './config.js';
import { roundRect } from './scenery-props.js';

function mapPoint(track, box, x, y) {
  const b = track.bounds;
  const pad = 14;
  const w = box.w - pad * 2;
  const h = box.h - pad * 2;
  const spanX = Math.max(1, b.maxX - b.minX);
  const spanY = Math.max(1, b.maxY - b.minY);
  const scale = Math.min(w / spanX, h / spanY);
  const ox = box.x + pad + (w - spanX * scale) / 2;
  const oy = box.y + pad + (h - spanY * scale) / 2;
  return { x: ox + (x - b.minX) * scale, y: oy + (b.maxY - y) * scale, scale };
}

function traceOutline(ctx, track, box) {
  ctx.beginPath();
  track.samples.forEach((p, i) => {
    const m = mapPoint(track, box, p.x, p.y);
    if (i === 0) ctx.moveTo(m.x, m.y); else ctx.lineTo(m.x, m.y);
  });
  ctx.closePath();
}

/** Track shape alone (select-screen cards). */
export function drawTrackPreview(ctx, track, box, accent) {
  ctx.save();
  ctx.lineJoin = 'round';
  traceOutline(ctx, track, box);
  ctx.strokeStyle = 'rgba(20, 26, 38, 0.85)';
  ctx.lineWidth = 9;
  ctx.stroke();
  traceOutline(ctx, track, box);
  ctx.strokeStyle = accent ?? '#5b6b7f';
  ctx.lineWidth = 5.5;
  ctx.stroke();
  const f = track.sampleAt(track.finishS);
  const fm = mapPoint(track, box, f.x, f.y);
  ctx.fillStyle = '#ff4b3e';
  ctx.beginPath(); ctx.arc(fm.x, fm.y, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

/** Full race minimap with live car dots. */
export function drawMinimap(ctx, state, box, time) {
  const track = state.track;
  ctx.save();
  ctx.fillStyle = 'rgba(16, 22, 34, 0.78)';
  roundRect(ctx, box.x, box.y, box.w, box.h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, box.x, box.y, box.w, box.h, 12);
  ctx.stroke();
  ctx.lineJoin = 'round';
  traceOutline(ctx, track, box);
  ctx.strokeStyle = '#0e1420';
  ctx.lineWidth = 10;
  ctx.stroke();
  traceOutline(ctx, track, box);
  ctx.strokeStyle = '#8fa3ba';
  ctx.lineWidth = 6.5;
  ctx.stroke();
  traceOutline(ctx, track, box);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Checkpoint ticks.
  track.checkpointS.forEach((s, i) => {
    const p = track.sampleAt(s);
    const m = mapPoint(track, box, p.x, p.y);
    ctx.fillStyle = CHECKPOINT_COLORS[i];
    ctx.beginPath(); ctx.arc(m.x, m.y, 3.2, 0, Math.PI * 2); ctx.fill();
  });
  // Finish flag + label.
  const f = track.sampleAt(track.finishS);
  const fm = mapPoint(track, box, f.x, f.y);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(fm.x, fm.y); ctx.lineTo(fm.x, fm.y - 14); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(fm.x, fm.y - 14, 11, 7);
  ctx.fillStyle = '#22252b';
  ctx.fillRect(fm.x, fm.y - 14, 5.5, 3.5);
  ctx.fillRect(fm.x + 5.5, fm.y - 10.5, 5.5, 3.5);
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  const labelX = Math.min(fm.x + 14, box.x + box.w - 52);
  ctx.fillText('FINISH', labelX, fm.y - 8);
  // Cars.
  for (const racer of state.racers) {
    const w = track.worldAt(racer.s, racer.lat);
    const m = mapPoint(track, box, w.x, w.y);
    if (racer.isPlayer) {
      const pulse = 7 + Math.sin(time * 4) * 1.2;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(m.x, m.y, pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = racer.color;
      ctx.beginPath(); ctx.arc(m.x, m.y, 4.6, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = racer.color;
      ctx.beginPath(); ctx.arc(m.x, m.y, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(10,14,22,0.7)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.restore();
}
