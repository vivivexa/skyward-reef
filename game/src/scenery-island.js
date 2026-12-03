// Island surface and world assembly: grass top, rock cliffs, the road ribbon with
// its bridge pass, skid marks, the start line and the waterfall — then drawWorld
// stacks sky (scenery-sky.js) under this surface and props/cars (scenery-props.js)
// over it. Cars themselves are drawn by car-sprites.js via the drawCars callback.

import { FIELD, RACE } from './config.js';
import { project } from './projection.js';
import { drawBalloons, drawCloudPuff, drawCloudSea, drawRain, drawSky } from './scenery-sky.js';
import { collectDecorEntries, drawCheckpointArches, drawFinishGantry } from './scenery-props.js';
import { roadEdgeAt, wrapS } from './tracks.js';

const VIEW_RADIUS = 95; // metres of track drawn around the camera

function ribbonPath(ctx, cam, track, sFrom, sTo, extra, zLift = 0) {
  const stepM = 3;
  const left = [];
  const right = [];
  for (let s = sFrom; s <= sTo; s += stepM) {
    const e = roadEdgeAt(track, wrapS(s, track.length), extra);
    left.push(project(cam, e.left.x, e.left.y, e.left.z + zLift));
    right.push(project(cam, e.right.x, e.right.y, e.right.z + zLift));
  }
  ctx.beginPath();
  left.forEach((p, i) => (i === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].sx, right[i].sy);
  ctx.closePath();
}

function drawIslandAndRoad(ctx, state, cam, time) {
  const track = state.track;
  const theme = track.theme;
  const sMid = state.player.s;
  const half = VIEW_RADIUS + 30;

  // Island shadow cast on the cloud sea.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#7a5a3a';
  ribbonPath(ctx, cam, track, sMid - half, sMid + half, RACE.shoulder + 7, -14);
  ctx.fill();
  ctx.restore();

  // Cliff: extrude the island rim downward.
  const cliffDrop = 30;
  const rimStep = 4;
  ctx.fillStyle = theme.cliff;
  for (let s = sMid - half; s < sMid + half; s += rimStep) {
    const e1 = roadEdgeAt(track, wrapS(s, track.length), RACE.shoulder + 1.2);
    const e2 = roadEdgeAt(track, wrapS(s + rimStep, track.length), RACE.shoulder + 1.2);
    for (const side of ['left', 'right']) {
      const a = project(cam, e1[side].x, e1[side].y, e1[side].z);
      const b = project(cam, e2[side].x, e2[side].y, e2[side].z);
      if (a.sx < -80 || a.sx > FIELD.width + 80 || a.sy < -80 || a.sy > FIELD.height + 120) continue;
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.lineTo(b.sx, b.sy + cliffDrop);
      ctx.lineTo(a.sx, a.sy + cliffDrop);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Cliff shading stripes.
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = theme.cliffDark;
  for (let s = sMid - half; s < sMid + half; s += rimStep * 2) {
    const e1 = roadEdgeAt(track, wrapS(s, track.length), RACE.shoulder + 1.2);
    const a = project(cam, e1.left.x, e1.left.y, e1.left.z);
    if (a.sx < -80 || a.sx > FIELD.width + 80) continue;
    ctx.fillRect(a.sx - 3, a.sy + 4, 5, cliffDrop - 8);
    const b = project(cam, e1.right.x, e1.right.y, e1.right.z);
    ctx.fillRect(b.sx - 3, b.sy + 4, 5, cliffDrop - 8);
  }
  ctx.restore();

  // Grass island top.
  ribbonPath(ctx, cam, track, sMid - half, sMid + half, RACE.shoulder + 1.2);
  ctx.fillStyle = theme.grass;
  ctx.fill();
  // Sand rim just inside the cliff edge.
  ribbonPath(ctx, cam, track, sMid - half, sMid + half, RACE.shoulder + 0.4);
  ctx.fillStyle = theme.sand;
  ctx.fill();
  ribbonPath(ctx, cam, track, sMid - half, sMid + half, RACE.shoulder - 0.6);
  ctx.fillStyle = theme.grass;
  ctx.fill();

  drawRoadPass(ctx, state, cam, sMid, half, false);
  drawRoadPass(ctx, state, cam, sMid, half, true); // elevated bridge pass on top
  drawSkidMarks(ctx, state, cam);
  drawStartLine(ctx, state, cam);
  drawCheckpointArches(ctx, state, cam, time);
  drawWaterfall(ctx, state, cam, time);
}

function drawRoadPass(ctx, state, cam, sMid, half, elevatedOnly) {
  const track = state.track;
  const theme = track.theme;
  const stepM = 3;
  for (let s = sMid - half; s < sMid + half; s += stepM) {
    const p = track.sampleAt(wrapS(s + stepM / 2, track.length));
    const elevated = p.z > 3.2;
    if (elevated !== elevatedOnly) continue;
    if (elevated) {
      // Bridge shadow + pillars under the elevated deck.
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = '#5a4632';
      ribbonPath(ctx, cam, track, s, s + stepM, 0.4, -6.5);
      ctx.fill();
      ctx.restore();
      if (Math.round(s) % 12 === 0) {
        const c = project(cam, p.x, p.y, p.z);
        ctx.fillStyle = theme.cliffDark;
        ctx.fillRect(c.sx - 5, c.sy, 10, 44);
      }
    }
    // Asphalt quad.
    ribbonPath(ctx, cam, track, s, s + stepM + 0.4, 0);
    ctx.fillStyle = Math.round(s / stepM) % 2 === 0 ? theme.road : theme.roadDark;
    ctx.fill();
    // Coral edge lines.
    for (const sideSign of [1, -1]) {
      const a = track.worldAt(wrapS(s, track.length), sideSign * (RACE.roadHalfWidth - 0.45));
      const b = track.worldAt(wrapS(s + stepM, track.length), sideSign * (RACE.roadHalfWidth - 0.45));
      const pa = project(cam, a.x, a.y, a.z);
      const pb = project(cam, b.x, b.y, b.z);
      ctx.strokeStyle = theme.roadEdge;
      ctx.lineWidth = Math.max(2, cam.scale * 0.32);
      ctx.beginPath();
      ctx.moveTo(pa.sx, pa.sy);
      ctx.lineTo(pb.sx, pb.sy);
      ctx.stroke();
    }
    // Centre dashes.
    if (Math.round(s) % 9 < 4) {
      const a = track.worldAt(wrapS(s, track.length), 0);
      const b = track.worldAt(wrapS(s + stepM, track.length), 0);
      const pa = project(cam, a.x, a.y, a.z);
      const pb = project(cam, b.x, b.y, b.z);
      ctx.strokeStyle = theme.line;
      ctx.lineWidth = Math.max(2, cam.scale * 0.3);
      ctx.beginPath();
      ctx.moveTo(pa.sx, pa.sy);
      ctx.lineTo(pb.sx, pb.sy);
      ctx.stroke();
    }
  }
}

/**
 * Twin tyre marks left by drifting cars, stamped into the asphalt by physics.
 * Each stored point is one tyre contact; short overlapping strokes along the
 * travel tangent read as one continuous dark trail that fades over ~16 s.
 */
function drawSkidMarks(ctx, state, cam) {
  const skids = state.skids;
  if (!skids || skids.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (const sk of skids) {
    const age = state.time - sk.t;
    if (age < 0 || age > 16) continue;
    const fade = 1 - age / 16;
    const a = project(cam, sk.x, sk.y, sk.z);
    if (a.sx < -60 || a.sx > FIELD.width + 60 || a.sy < -60 || a.sy > FIELD.height + 60) continue;
    const b = project(cam, sk.x + sk.tx * 2.2, sk.y + sk.ty * 2.2, sk.z);
    // Soft wide underlay, then a dark core: the pair reads as rubber on slate
    // asphalt without turning into a solid black ribbon.
    ctx.strokeStyle = `rgba(20, 22, 28, ${0.2 * fade})`;
    ctx.lineWidth = Math.max(3.4, cam.scale * 0.52);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
    ctx.strokeStyle = `rgba(16, 18, 24, ${0.62 * fade})`;
    ctx.lineWidth = Math.max(2.2, cam.scale * 0.3);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStartLine(ctx, state, cam) {
  const track = state.track;
  const s = track.finishS;
  const cols = 8;
  const rows = 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lat0 = -RACE.roadHalfWidth + (c * 2 * RACE.roadHalfWidth) / cols;
      const lat1 = -RACE.roadHalfWidth + ((c + 1) * 2 * RACE.roadHalfWidth) / cols;
      const s0 = s - 1.2 + r * 1.2;
      const corners = [
        track.worldAt(wrapS(s0, track.length), lat0),
        track.worldAt(wrapS(s0, track.length), lat1),
        track.worldAt(wrapS(s0 + 1.2, track.length), lat1),
        track.worldAt(wrapS(s0 + 1.2, track.length), lat0),
      ].map((w) => project(cam, w.x, w.y, w.z));
      ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#22252b';
      ctx.beginPath();
      corners.forEach((p, i) => (i === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawWaterfall(ctx, state, cam, time) {
  const track = state.track;
  const s = track.waterfallS;
  const side = track.def.waterfallSide ?? -1;
  const w = track.worldAt(s, side * (RACE.roadHalfWidth + RACE.shoulder + 0.8));
  const top = project(cam, w.x, w.y, w.z);
  if (top.sx < -160 || top.sx > FIELD.width + 160 || top.sy < -160 || top.sy > FIELD.height + 160) return;
  const width = cam.scale * 3.4;
  const drop = 120;
  const grad = ctx.createLinearGradient(0, top.sy, 0, top.sy + drop);
  grad.addColorStop(0, 'rgba(150, 225, 255, 0.98)');
  grad.addColorStop(1, 'rgba(100, 190, 240, 0.35)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(top.sx - width / 2, top.sy);
  ctx.lineTo(top.sx + width / 2, top.sy);
  ctx.lineTo(top.sx + width * 0.36, top.sy + drop);
  ctx.lineTo(top.sx - width * 0.36, top.sy + drop);
  ctx.closePath();
  ctx.fill();
  // Falling streaks.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const x = top.sx - width / 2 + (i + 0.5) * (width / 5);
    const off = ((time * 90 + i * 23) % drop);
    ctx.beginPath();
    ctx.moveTo(x, top.sy + off);
    ctx.lineTo(x, top.sy + off + 16);
    ctx.stroke();
  }
  drawCloudPuff(ctx, top.sx, top.sy + drop + 8, width * 0.9, 'rgba(255,255,255,0.9)', 'rgba(230,240,250,0.7)');
}

/**
 * Draw the whole world (sky to decor). Cars are drawn by the caller between decor
 * layers: drawCars receives the depth-entry list and queues car entries into it,
 * then everything is painted in screen-y order under the FINISH gantry.
 */
export function drawWorld(ctx, state, decor, time, drawCars) {
  const cam = state.cam;
  const theme = state.track.theme;
  drawSky(ctx, theme);
  drawCloudSea(ctx, cam, decor, theme);
  drawBalloons(ctx, cam, decor, time);
  drawIslandAndRoad(ctx, state, cam, time);
  // Depth-sorted decor + cars.
  const entries = collectDecorEntries(ctx, cam, decor, time);
  drawCars(entries);
  entries.sort((a, b) => a.sy - b.sy);
  for (const e of entries) e.draw();
  drawFinishGantry(ctx, state, cam);
  if (theme.rain) drawRain(ctx, time);
}

/** Whole-island backdrop for the title screen: island + road + gantry, no cars. */
export function drawIslandBackdrop(ctx, track, cam, decor, time) {
  const fakeState = { track, cam, player: { s: track.finishS, cpIndex: 0 } };
  drawSky(ctx, track.theme);
  for (const c of decor.clouds) {
    const p = project(cam, c.x, c.y, c.z);
    drawCloudPuff(ctx, p.sx, p.sy, c.r * cam.scale * 0.55, track.theme.cloud, track.theme.cloudShade);
  }
  // Full ribbon (both passes) at fit zoom.
  ribbonPath(ctx, cam, track, 0, track.length, RACE.shoulder + 1.2);
  ctx.fillStyle = track.theme.grass;
  ctx.fill();
  ribbonPath(ctx, cam, track, 0, track.length, 0);
  ctx.fillStyle = track.theme.road;
  ctx.fill();
  ctx.strokeStyle = track.theme.roadEdge;
  ctx.lineWidth = 1.6;
  ribbonPath(ctx, cam, track, 0, track.length, 0);
  ctx.stroke();
  drawFinishGantry(ctx, fakeState, cam);
}
