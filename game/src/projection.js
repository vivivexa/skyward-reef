// Isometric 3/4 projection and camera. World axes: x east, y north, z up (metres).
// Screen: sx = (x - y) * cos30, sy = (x + y) * 0.5 - z * heightFactor, scaled by camera zoom.

import { FIELD } from './config.js';

const COS30 = 0.8660254;
const HEIGHT_FACTOR = 0.62;

export function createCamera() {
  return { x: 0, y: 0, z: 0, scale: 13, tx: 0, ty: 0 };
}

/** Project a world point to screen pixels. cam is {x, y, z, scale}. */
export function project(cam, x, y, z = 0) {
  const dx = x - cam.x;
  const dy = y - cam.y;
  return {
    sx: FIELD.width / 2 + (dx - dy) * COS30 * cam.scale,
    sy: FIELD.height * 0.54 + (dx + dy) * 0.5 * cam.scale - (z - cam.z) * HEIGHT_FACTOR * cam.scale,
  };
}

/** Screen-space heading angle for a world tangent (tx, ty). */
export function headingAngle(tx, ty) {
  return Math.atan2((tx + ty) * 0.5, (tx - ty) * COS30);
}

/** Screen-space length of one world metre along tangent (tx, ty) at this zoom. */
export function metreLength(cam, tx, ty) {
  const vx = (tx - ty) * COS30;
  const vy = (tx + ty) * 0.5;
  return Math.hypot(vx, vy) * cam.scale;
}

/**
 * Follow the player: camera target sits ahead of the car along its tangent (lookahead grows
 * with speed) and zoom eases out slightly at speed so corners arrive readable.
 */
export function updateCamera(cam, focus, dt, snap = false) {
  const speedRatio = Math.min(1, focus.speed / 56);
  const lookahead = 10 + speedRatio * 16;
  const tx = focus.x + focus.tx * lookahead;
  const ty = focus.y + focus.ty * lookahead;
  const tz = focus.z;
  const targetScale = 15.2 - speedRatio * 3.4;
  if (snap) {
    cam.x = tx; cam.y = ty; cam.z = tz; cam.scale = targetScale;
    return;
  }
  const k = Math.min(1, dt * 4.2);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  cam.z += (tz - cam.z) * k;
  cam.scale += (targetScale - cam.scale) * Math.min(1, dt * 2);
}

/** Camera that fits the whole island in frame (title backdrop, select previews). */
export function fitCamera(track, pad = 26) {
  const b = track.bounds;
  const w = (b.maxX - b.minX + b.maxY - b.minY) * COS30;
  const h = (b.maxX - b.minX + b.maxY - b.minY) * 0.5 + 30;
  const scale = Math.min((FIELD.width - pad * 2) / w, (FIELD.height - pad * 2) / h);
  return { x: b.cx, y: b.cy, z: 2, scale, tx: 0, ty: 0 };
}
