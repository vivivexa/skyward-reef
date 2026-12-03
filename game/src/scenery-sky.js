// Sky layer: dawn gradient + sun, the cloud sea under the island, distant balloons
// and rain. Everything here is backdrop — it never touches the road surface.
// Island/road rendering lives in scenery-island.js, track furniture in scenery-props.js.

import { FIELD } from './config.js';
import { project } from './projection.js';

/** Balloons + cloud puffs for a track, drawn from the shared decor RNG stream. */
export function buildSkyDecor(track, rng) {
  const balloons = [];
  for (let i = 0; i < 5; i++) {
    const ang = rng() * Math.PI * 2;
    const dist = 130 + rng() * 90;
    balloons.push({
      x: track.bounds.cx + Math.cos(ang) * dist,
      y: track.bounds.cy + Math.sin(ang) * dist,
      z: 26 + rng() * 22,
      scale: 0.7 + rng() * 0.7,
      color: ['#ff6b57', '#2ec4b6', '#ffd23e', '#ff8fab', '#7b61ff'][i % 5],
      phase: rng() * Math.PI * 2,
    });
  }
  // One balloon anchored off the finish straight so hero frames catch it in the sky.
  const finishW = track.worldAt(track.finishS, 0);
  balloons.push({ x: finishW.x - 26, y: finishW.y + 64, z: 30, scale: 1.15, color: '#ff6b57', phase: 1.2 });
  // Cloud puffs under the island, in world space so they parallax against the road.
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: track.bounds.cx + (rng() - 0.5) * 360,
      y: track.bounds.cy + (rng() - 0.5) * 300,
      z: -16 - rng() * 10,
      r: 16 + rng() * 30,
      shade: rng(),
    });
  }
  return { balloons, clouds };
}

export function drawSky(ctx, theme) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, theme.skyTop);
  grad.addColorStop(0.45, theme.skyMid);
  grad.addColorStop(1, theme.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Low dawn sun, upper left, with a soft halo.
  const sunX = 210;
  const sunY = 120;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, theme.sun);
  halo.addColorStop(0.25, 'rgba(255, 223, 142, 0.55)');
  halo.addColorStop(1, 'rgba(255, 223, 142, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = theme.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();
}

export function drawCloudPuff(ctx, x, y, r, fill, shadeFill) {
  ctx.fillStyle = shadeFill;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.16, r, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x - r * 0.3, y, r * 0.55, r * 0.3, 0, 0, Math.PI * 2);
  ctx.ellipse(x + r * 0.25, y - r * 0.08, r * 0.62, r * 0.34, 0, 0, Math.PI * 2);
  ctx.ellipse(x, y + r * 0.06, r * 0.8, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** The cloud sea below the island, culled to the viewport. */
export function drawCloudSea(ctx, cam, decor, theme) {
  for (const c of decor.clouds) {
    const p = project(cam, c.x, c.y, c.z);
    const r = c.r * cam.scale * 0.55;
    if (p.sx < -r * 2 || p.sx > FIELD.width + r * 2 || p.sy < -r || p.sy > FIELD.height + r) continue;
    drawCloudPuff(ctx, p.sx, p.sy, r, theme.cloud, theme.cloudShade);
  }
}

function drawBalloon(ctx, x, y, scale, color) {
  const r = 17 * scale;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.82, r, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(x - r * 0.28, y - r * 0.3, r * 0.3, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(60,50,40,0.6)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.4, y + r * 0.85); ctx.lineTo(x - 3 * scale, y + r * 1.35);
  ctx.moveTo(x + r * 0.4, y + r * 0.85); ctx.lineTo(x + 3 * scale, y + r * 1.35);
  ctx.stroke();
  ctx.fillStyle = '#8a6a4f';
  ctx.fillRect(x - 4 * scale, y + r * 1.35, 8 * scale, 6 * scale);
}

/** Distant balloons floating above the cloud sea. */
export function drawBalloons(ctx, cam, decor, time) {
  for (const b of decor.balloons) {
    const p = project(cam, b.x, b.y, b.z + Math.sin(time * 0.4 + b.phase) * 1.5);
    if (p.sx < -80 || p.sx > FIELD.width + 80 || p.sy < -80 || p.sy > FIELD.height + 80) continue;
    drawBalloon(ctx, p.sx, p.sy, b.scale * Math.max(0.5, cam.scale / 12), b.color);
  }
}

export function drawRain(ctx, time) {
  ctx.save();
  ctx.strokeStyle = 'rgba(220, 240, 255, 0.4)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = ((i * 137.5 + time * 340) % (FIELD.width + 120)) - 60;
    const y = ((i * 89.3 + time * 620) % (FIELD.height + 60)) - 30;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 16);
  }
  ctx.stroke();
  ctx.restore();
}
