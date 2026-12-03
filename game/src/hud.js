// Race HUD: slim edge panels that never cover the road centre — lap/position/timer bar
// on top, position tower left, minimap top-right, speed + boost bottom-right, transient
// checkpoint banners, countdown lights and small touch buttons in the corners.

import { FIELD, FONT, RACE } from './config.js';
import { drawMinimap } from './minimap.js';
import { formatTime } from './physics.js';
import { updatePositions } from './race-state.js';
import { roundRect } from './scenery-props.js';

export const TOUCH_BUTTONS = [
  { id: 'left', x: 54, y: 654, r: 30, label: '◀' },
  { id: 'right', x: 128, y: 654, r: 30, label: '▶' },
  { id: 'brake', x: 1136, y: 664, r: 28, label: 'BRAKE' },
  { id: 'gas', x: 1216, y: 660, r: 32, label: 'GAS' },
  { id: 'drift', x: 1224, y: 592, r: 26, label: 'DRIFT' },
];

const PANEL = 'rgba(16, 22, 34, 0.78)';
const PANEL_LINE = 'rgba(255,255,255,0.22)';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1.2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
}

function drawTopBar(ctx, state) {
  const player = state.player;
  const x = FIELD.width / 2 - 248;
  const y = 10;
  panel(ctx, x, y, 496, 46);
  ctx.textBaseline = 'middle';
  const cell = (cx, label, value, color) => {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = `bold 10px ${FONT}`;
    ctx.fillText(label, cx, y + 12);
    ctx.fillStyle = color ?? '#ffffff';
    ctx.font = `bold 21px ${FONT}`;
    ctx.fillText(value, cx, y + 31);
  };
  cell(x + 62, 'LAP', `${Math.min(player.lap, RACE.laps)}/${RACE.laps}`);
  cell(x + 150, 'POS', `${player.pos}/${RACE.racers}`, player.pos <= 3 ? '#7ee787' : '#ffffff');
  cell(x + 262, 'TIME', formatTime(state.time));
  const delta = state.sectorDelta;
  const deltaText = delta === null ? '--' : `${delta <= 0 ? '-' : '+'}${Math.abs(delta).toFixed(2)}`;
  cell(x + 372, 'SECTOR', deltaText, delta === null ? '#ffffff' : delta <= 0 ? '#7ee787' : '#ff8f7a');
  const nextCp = player.cpIndex < 3 ? `NEXT CP${player.cpIndex + 1}` : 'NEXT FINISH';
  cell(x + 452, 'GATE', nextCp.replace('NEXT ', ''), '#ffd23e');
}

function drawTower(ctx, state) {
  const sorted = updatePositions(state);
  const x = 10;
  const y = 66;
  const w = 168;
  const rowH = 21;
  panel(ctx, x, y, w, rowH * 8 + 10);
  ctx.textBaseline = 'middle';
  sorted.forEach((racer, i) => {
    const ry = y + 5 + i * rowH;
    if (racer.isPlayer) {
      ctx.fillStyle = 'rgba(255, 75, 62, 0.85)';
      roundRect(ctx, x + 4, ry, w - 8, rowH - 2, 5);
      ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(`${i + 1}`, x + 10, ry + rowH / 2 - 1);
    ctx.fillStyle = racer.color;
    ctx.fillRect(x + 26, ry + 5, 12, 9);
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.strokeRect(x + 26, ry + 5, 12, 9);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(racer.name, x + 44, ry + rowH / 2 - 1);
    ctx.textAlign = 'right';
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    const gapText = i === 0 ? 'LEAD' : `+${(racer.gap / 30).toFixed(1)}`;
    ctx.fillText(gapText, x + w - 10, ry + rowH / 2 - 1);
  });
}

function drawSpeedCluster(ctx, state, time) {
  const player = state.player;
  const kmh = Math.round(player.speed * 3.6);
  const x = FIELD.width - 14;
  // Panel behind the whole cluster so the readout stays readable over bright sky.
  panel(ctx, x - 244, 448, 238, 114);
  // Slipstream chip.
  if (player.slipstream && state.phase === 'racing') {
    ctx.fillStyle = 'rgba(46, 196, 182, 0.92)';
    roundRect(ctx, x - 150, 412, 150, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SLIPSTREAM', x - 75, 426);
  }
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `bold 62px ${FONT}`;
  ctx.fillStyle = player.boosting ? '#ffd23e' : '#ffffff';
  ctx.fillText(String(kmh), x - 58, 520);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('km/h', x - 8, 520);
  // Boost bar.
  const bw = 210;
  const bx = x - bw - 8;
  const by = 538;
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `bold 10px ${FONT}`;
  ctx.fillText('BOOST', bx, by - 5);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, bx, by, bw, 12, 6);
  ctx.fill();
  const fillW = (player.boost / 100) * bw;
  if (fillW > 2) {
    const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    grad.addColorStop(0, '#ff7b2e');
    grad.addColorStop(1, '#ffd23e');
    ctx.fillStyle = grad;
    roundRect(ctx, bx, by, fillW, 12, 6);
    ctx.fill();
  }
  if (player.boost >= 25 && !player.boosting) {
    ctx.fillStyle = Math.sin(time * 6) > 0 ? '#ffd23e' : '#ffffff';
    ctx.font = `bold 10px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('SHIFT!', bx + bw, by - 5);
  }
}

function drawBanner(ctx, state) {
  const banner = state.banner;
  if (!banner) return;
  const pop = Math.min(1, banner.t * 5);
  const scale = 0.8 + pop * 0.2;
  ctx.save();
  ctx.translate(FIELD.width / 2, 138);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillStyle = 'rgba(12, 18, 30, 0.65)';
  const w = ctx.measureText(banner.text).width + 56;
  roundRect(ctx, -w / 2, -32, w, banner.sub ? 84 : 64, 14);
  ctx.fill();
  ctx.fillStyle = banner.color;
  ctx.fillText(banner.text, 0, banner.sub ? -8 : 0);
  if (banner.sub) {
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillStyle = banner.sub.startsWith('-') ? '#7ee787' : '#ff8f7a';
    ctx.fillText(banner.sub, 0, 26);
  }
  ctx.restore();
}

function drawCountdown(ctx, state) {
  if (state.phase !== 'countdown') return;
  const t = state.countdownT;
  const lit = t > 2.2 ? 1 : t > 1.2 ? 2 : t > 0.2 ? 3 : 3;
  const cx = FIELD.width / 2;
  const cy = 128;
  panel(ctx, cx - 120, cy - 44, 240, 88);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < lit ? '#ff4b3e' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(cx - 56 + i * 56, cy - 8, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${state.track.name} · ${RACE.laps} LAPS`, cx, cy + 28);
}

function drawTouchButtons(ctx, input) {
  for (const btn of TOUCH_BUTTONS) {
    const active = input?.touch?.[btn.id];
    ctx.fillStyle = active ? 'rgba(255, 75, 62, 0.55)' : 'rgba(16, 22, 34, 0.42)';
    ctx.beginPath();
    ctx.arc(btn.x, btn.y, btn.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `bold ${btn.label.length > 2 ? 11 : 17}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(btn.label, btn.x, btn.y + 1);
  }
}

function drawCornerStreaks(ctx, state) {
  const ratio = Math.min(1, state.player.speed / 56);
  if (ratio < 0.55 || state.phase !== 'racing') return;
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${(ratio - 0.55) * 0.5})`;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  const len = 46 + ratio * 60;
  const corners = [[26, 150, 1, 0.32], [26, 560, 1, -0.3], [FIELD.width - 26, 200, -1, 0.3], [FIELD.width - 26, 500, -1, -0.32]];
  for (const [x, y, dx, dy] of corners) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x, y + i * 16);
      ctx.lineTo(x + dx * len, y + i * 16 + dy * len * 0.4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Full HUD for race screens. input is the input module state (for touch highlights). */
export function drawHud(ctx, state, time, input) {
  drawCornerStreaks(ctx, state);
  drawTopBar(ctx, state);
  drawTower(ctx, state);
  drawMinimap(ctx, state, { x: FIELD.width - 216, y: 10, w: 206, h: 156 }, time);
  drawSpeedCluster(ctx, state, time);
  drawBanner(ctx, state);
  drawCountdown(ctx, state);
  drawTouchButtons(ctx, input);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Arrows/WASD drive · SPACE drift · SHIFT boost · P pause · R restart', FIELD.width / 2, FIELD.height - 12);
  if (state.paused) {
    ctx.fillStyle = 'rgba(10, 14, 24, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 52px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 16);
    ctx.font = `18px ${FONT}`;
    ctx.fillText('P resume · R restart · ESC title', FIELD.width / 2, FIELD.height / 2 + 26);
  }
}
