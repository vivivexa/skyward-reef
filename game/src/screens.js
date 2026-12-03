// Menu screens: title, car/track select, and results podium. Race rendering lives in
// scenery-island.js + hud.js; these screens share the sky backdrop and car sprites.

import { CAR_CLASSES, FIELD, FONT, RACE } from './config.js';
import { drawCarSprite } from './car-sprites.js';
import { drawTrackPreview } from './minimap.js';
import { formatTime } from './physics.js';
import { fitCamera, project } from './projection.js';
import { drawIslandBackdrop } from './scenery-island.js';
import { roundRect } from './scenery-props.js';

function drawSkyBackdrop(ctx, theme) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, theme.skyTop);
  grad.addColorStop(0.5, theme.skyMid);
  grad.addColorStop(1, theme.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

export function drawTitle(ctx, app, time) {
  const track = app.tracks[0];
  const cam = fitCamera(track, 60);
  cam.y += 6;
  drawIslandBackdrop(ctx, track, cam, app.decor[track.id], time);
  // Title block.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(12, 18, 30, 0.55)';
  roundRect(ctx, FIELD.width / 2 - 360, 52, 720, 150, 20);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 74px ${FONT}`;
  ctx.fillText('SKYWARD REEF', FIELD.width / 2, 112);
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('a racing game', FIELD.width / 2, 164);
  // Prompt + controls.
  const blink = Math.sin(time * 2.4) > -0.35;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 27px ${FONT}`;
    ctx.shadowColor = 'rgba(10,16,28,0.6)';
    ctx.shadowBlur = 8;
    ctx.fillText('Press ENTER or tap to race', FIELD.width / 2, 596);
    ctx.shadowBlur = 0;
  }
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = '#22314a';
  ctx.fillText('3 sky circuits · 3 car classes · 8 racers · drift to charge boost · slipstream rivals', FIELD.width / 2, 634);
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = '#3d4a61';
  ctx.fillText('Arrows / WASD drive · SPACE drift · SHIFT boost · P pause · R restart', FIELD.width / 2, 660);
}

// --- Select screen -----------------------------------------------------------

export function selectLayout() {
  const carCards = [0, 1, 2].map((i) => ({ x: 70 + i * 390, y: 108, w: 360, h: 252 }));
  const trackCards = [0, 1, 2].map((i) => ({ x: 70 + i * 390, y: 396, w: 360, h: 196 }));
  const champChip = { x: FIELD.width / 2 - 280, y: 612, w: 560, h: 40 };
  return { carCards, trackCards, champChip };
}

function statBar(ctx, x, y, w, label, value, color) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillText(label, x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x + 52, y - 5, w - 52, 10, 5);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x + 52, y - 5, ((w - 52) * value) / 10, 10, 5);
  ctx.fill();
}

export function drawSelect(ctx, app, time) {
  const sel = app.select;
  const track = app.tracks[sel.trackIndex];
  drawSkyBackdrop(ctx, track.theme);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 36px ${FONT}`;
  ctx.shadowColor = 'rgba(10,16,28,0.5)';
  ctx.shadowBlur = 6;
  ctx.fillText('CHOOSE YOUR RIDE', FIELD.width / 2, 46);
  ctx.shadowBlur = 0;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('◀ ▶ car · ▲ ▼ track · ENTER race', FIELD.width / 2, 78);

  const layout = selectLayout();
  // Car cards.
  CAR_CLASSES.forEach((cls, i) => {
    const card = layout.carCards[i];
    const chosen = sel.carIndex === i;
    ctx.fillStyle = chosen ? 'rgba(255, 75, 62, 0.9)' : 'rgba(16, 22, 34, 0.78)';
    roundRect(ctx, card.x, card.y, card.w, card.h, 16);
    ctx.fill();
    ctx.strokeStyle = chosen ? '#ffffff' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = chosen ? 3.4 : 1.4;
    roundRect(ctx, card.x, card.y, card.w, card.h, 16);
    ctx.stroke();
    const classColors = ['#ff4b3e', '#2ec4b6', '#7b61ff'];
    drawCarSprite(ctx, card.x + card.w / 2, card.y + 76, -0.3, 172, cls.id, classColors[i], { isPlayer: chosen, time, number: i + 1 });
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 27px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(cls.name, card.x + card.w / 2, card.y + 152);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(cls.blurb, card.x + card.w / 2, card.y + 174);
    statBar(ctx, card.x + 26, card.y + 196, card.w - 52, 'SPEED', cls.stats.speed, '#ffd23e');
    statBar(ctx, card.x + 26, card.y + 216, card.w - 52, 'GRIP', cls.stats.grip, '#2ec4b6');
    statBar(ctx, card.x + 26, card.y + 236, card.w - 52, 'BOOST', cls.stats.boost, '#ff7b2e');
  });
  // Track cards.
  app.tracks.forEach((t, i) => {
    const card = layout.trackCards[i];
    const chosen = sel.trackIndex === i;
    ctx.fillStyle = chosen ? 'rgba(255, 75, 62, 0.9)' : 'rgba(16, 22, 34, 0.78)';
    roundRect(ctx, card.x, card.y, card.w, card.h, 16);
    ctx.fill();
    ctx.strokeStyle = chosen ? '#ffffff' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = chosen ? 3.4 : 1.4;
    roundRect(ctx, card.x, card.y, card.w, card.h, 16);
    ctx.stroke();
    drawTrackPreview(ctx, t, { x: card.x + 16, y: card.y + 12, w: card.w - 32, h: 108 }, '#aebfd2');
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 23px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(t.name, card.x + card.w / 2, card.y + 140);
    ctx.font = `12.5px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(t.def.tagline, card.x + card.w / 2, card.y + 164);
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(`${RACE.laps} LAPS · ${RACE.racers} RACERS`, card.x + card.w / 2, card.y + 184);
  });
  // Championship chip.
  const chip = layout.champChip;
  ctx.fillStyle = sel.championship ? 'rgba(46, 196, 182, 0.9)' : 'rgba(16, 22, 34, 0.7)';
  roundRect(ctx, chip.x, chip.y, chip.w, chip.h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText(sel.championship ? 'CHAMPIONSHIP ON · 3 tracks · points carry over (C)' : 'CHAMPIONSHIP OFF · single race (C)', FIELD.width / 2, chip.y + chip.h / 2 + 1);
}

// --- Results -----------------------------------------------------------------

export function drawResults(ctx, app, time) {
  const state = app.race;
  const results = state.results ?? [];
  drawSkyBackdrop(ctx, state.track.theme);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 40px ${FONT}`;
  ctx.shadowColor = 'rgba(10,16,28,0.5)';
  ctx.shadowBlur = 6;
  ctx.fillText(`RESULTS — ${state.track.name}`, FIELD.width / 2, 52);
  ctx.shadowBlur = 0;

  // Podium (left-centre): P2, P1, P3 blocks.
  const podium = [results[1], results[0], results[2]].filter(Boolean);
  const heights = [86, 132, 62];
  const baseY = 470;
  podium.forEach((row, i) => {
    const x = 190 + i * 190;
    const h = heights[i];
    ctx.fillStyle = ['#c0c8d4', '#ffd23e', '#e09a5a'][i];
    roundRect(ctx, x - 78, baseY - h, 156, h, 8);
    ctx.fill();
    ctx.fillStyle = '#22252b';
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(String(row.pos), x, baseY - h / 2);
    drawCarSprite(ctx, x, baseY - h - 44, -0.3, 128, row.classId, row.color, { isPlayer: row.isPlayer, time });
    ctx.fillStyle = '#22314a';
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillText(row.isPlayer ? 'YOU' : row.name, x, baseY + 22);
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = '#3d4a61';
    ctx.fillText(formatTime(row.time), x, baseY + 44);
  });

  // Points table (right).
  const tx = 800;
  const ty = 120;
  const tw = 420;
  ctx.fillStyle = 'rgba(16, 22, 34, 0.82)';
  roundRect(ctx, tx, ty, tw, 372, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, tx, ty, tw, 372, 14);
  ctx.stroke();
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 16px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('CHAMPIONSHIP POINTS', tx + 20, ty + 28);
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText('POS', tx + 20, ty + 56);
  ctx.fillText('RACER', tx + 70, ty + 56);
  ctx.textAlign = 'right';
  ctx.fillText('TIME', tx + 270, ty + 56);
  ctx.fillText('PTS', tx + 330, ty + 56);
  ctx.fillText('TOTAL', tx + tw - 18, ty + 56);
  results.forEach((row, i) => {
    const ry = ty + 84 + i * 38;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(255, 75, 62, 0.85)';
      roundRect(ctx, tx + 8, ry - 15, tw - 16, 32, 7);
      ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(String(row.pos), tx + 20, ry);
    ctx.fillStyle = row.color;
    ctx.fillRect(tx + 52, ry - 6, 13, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(row.isPlayer ? 'YOU' : row.name, tx + 72, ry);
    ctx.textAlign = 'right';
    ctx.font = `15px ${FONT}`;
    ctx.fillText(formatTime(row.time), tx + 270, ry);
    ctx.fillText(`+${row.points}`, tx + 330, ry);
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(String(row.total), tx + tw - 18, ry);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#22314a';
  ctx.font = `bold 18px ${FONT}`;
  const nextLabel = app.championship.active && app.championship.raceIndex < 2 ? 'ENTER next race' : 'ENTER race again';
  ctx.fillText(`${nextLabel} · R rematch · ESC title`, FIELD.width / 2, 640);
  const playerRow = results.find((r) => r.isPlayer);
  if (playerRow) {
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillStyle = playerRow.pos === 1 ? '#b57e10' : '#22314a';
    ctx.fillText(playerRow.pos === 1 ? 'You win the sky!' : `You finished P${playerRow.pos} — drift earlier, boost on straights`, FIELD.width / 2, 600);
  }
}
