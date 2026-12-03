// Track definitions and spline maths. Each circuit is a closed Catmull-Rom spline through
// hand-placed control points (metres, x east / y north). buildTrack samples it densely and
// precomputes arc length, tangents, curvature and elevation so physics and rendering share
// one source of truth. Racers are positioned by arc length s plus lateral offset.

import { CHECKPOINT_FRACTIONS, PHYSICS, RACE, THEMES } from './config.js';

export const TRACK_DEFS = [
  {
    id: 'kite-reef',
    name: 'KITE REEF',
    tagline: 'Figure-eight knot over dawn clouds, bridge at the crossing',
    theme: THEMES.dawn,
    bridge: true,
    finishNear: [71, 4],
    waterfallNear: [50, 28],
    waterfallSide: 1,
    points: [
      [0, 0], [34, 30], [64, 26], [72, 0], [54, -26], [22, -30],
      [0, 0], [-34, 30], [-64, 26], [-72, 0], [-54, -26], [-22, -30],
    ],
  },
  {
    id: 'storm-atoll',
    name: 'STORM ATOLL',
    tagline: 'Rain-slick ring with a tight chicane on the west shore',
    theme: THEMES.storm,
    bridge: false,
    finishNear: [2, -54],
    waterfallNear: [60, 30],
    points: [
      [0, -55], [38, -48], [62, -22], [58, 8], [66, 30], [38, 52],
      [2, 58], [-30, 50], [-52, 26], [-40, 2], [-56, -20], [-34, -44],
    ],
  },
  {
    id: 'gilt-sky',
    name: 'GILT SKY',
    tagline: 'Golden mesa loop with a hairpin that rewards early braking',
    theme: THEMES.gilt,
    bridge: false,
    finishNear: [2, -47],
    waterfallNear: [-56, -26],
    points: [
      [0, -48], [40, -40], [64, -12], [52, 18], [58, 42], [28, 58],
      [-8, 52], [-24, 30], [-8, 10], [-30, -6], [-52, -2], [-58, -28], [-32, -46],
    ],
  },
];

const SAMPLES_PER_SEGMENT = 60;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function nearestSampleIndex(samples, target) {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const dx = samples[i].x - target[0];
    const dy = samples[i].y - target[1];
    const d = dx * dx + dy * dy;
    if (d < bestDist) { bestDist = d; best = i; }
  }
  return best;
}

/** Build the runtime track: samples with s, tangent, curvature, elevation, plus helpers. */
export function buildTrack(def) {
  const pts = def.points;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / SAMPLES_PER_SEGMENT);
      raw.push({ x, y });
    }
  }
  const count = raw.length;
  const samples = raw.map((p, i) => {
    const prev = raw[(i - 1 + count) % count];
    const next = raw[(i + 1) % count];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len; ty /= len;
    return { x: p.x, y: p.y, tx, ty, nx: -ty, ny: tx, s: 0, curv: 0, z: 0 };
  });
  // Arc length.
  let total = 0;
  for (let i = 0; i < count; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    a.s = total;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  const length = total;
  // Signed curvature from tangent angle change, smoothed over neighbours.
  const rawCurv = samples.map((p, i) => {
    const a = samples[(i - 3 + count) % count];
    const b = samples[(i + 3) % count];
    const angA = Math.atan2(a.ty, a.tx);
    const angB = Math.atan2(b.ty, b.tx);
    let dAng = angB - angA;
    while (dAng > Math.PI) dAng -= Math.PI * 2;
    while (dAng < -Math.PI) dAng += Math.PI * 2;
    const ds = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
    return dAng / ds;
  });
  for (let i = 0; i < count; i++) {
    let sum = 0;
    for (let k = -4; k <= 4; k++) sum += rawCurv[(i + k + count) % count];
    samples[i].curv = sum / 9;
  }
  // Elevation: gentle undulation, plus a bridge hump on the first crossing pass of a knot.
  const bridgeIndex = def.bridge ? nearestSampleIndex(samples.slice(0, Math.floor(count / 2)), [0, 0]) : -1;
  const bridgeS = bridgeIndex >= 0 ? samples[bridgeIndex].s : -1;
  for (const p of samples) {
    let z = 1.1 * Math.sin((p.s / length) * Math.PI * 4) + 0.6 * Math.sin((p.s / length) * Math.PI * 9 + 1.3);
    if (bridgeS >= 0) {
      let d = Math.abs(p.s - bridgeS);
      d = Math.min(d, length - d);
      z += 6.5 * Math.exp(-(d * d) / (2 * 26 * 26));
    }
    p.z = Math.max(0, z);
  }
  const finishIndex = nearestSampleIndex(samples, def.finishNear);
  const finishS = samples[finishIndex].s;
  const waterfallIndex = nearestSampleIndex(samples, def.waterfallNear);
  const checkpointS = CHECKPOINT_FRACTIONS.map((f) => wrapS(finishS + f * length, length));

  const track = {
    def,
    id: def.id,
    name: def.name,
    theme: def.theme,
    samples,
    length,
    finishS,
    checkpointS,
    waterfallS: samples[waterfallIndex].s,
    bounds: computeBounds(samples),
    sampleAt(s) { return sampleAt(track, s); },
    curvatureAt(s) { return sampleAt(track, s).curv; },
    safeSpeedAt(s, grip = 1) {
      const k = Math.abs(sampleAt(track, s).curv);
      const v = Math.sqrt((PHYSICS.cornerGrip * grip) / Math.max(k, 0.0035));
      return Math.min(PHYSICS.boostTopSpeed, Math.max(12.5, v));
    },
    worldAt(s, lat) {
      const p = sampleAt(track, s);
      return { x: p.x + p.nx * lat, y: p.y + p.ny * lat, z: p.z, tx: p.tx, ty: p.ty, nx: p.nx, ny: p.ny, curv: p.curv };
    },
  };
  return track;
}

function computeBounds(samples) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of samples) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, maxX, minY, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

export function wrapS(s, length) {
  const w = s % length;
  return w < 0 ? w + length : w;
}

/** Signed shortest distance from a to b along the lap (positive = b ahead of a). */
export function sDelta(a, b, length) {
  let d = wrapS(b - a, length);
  if (d > length / 2) d -= length;
  return d;
}

function sampleAt(track, s) {
  const samples = track.samples;
  const count = samples.length;
  const target = wrapS(s, track.length);
  let lo = 0;
  let hi = count - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].s <= target) lo = mid; else hi = mid - 1;
  }
  const a = samples[lo];
  const b = samples[(lo + 1) % count];
  const segLen = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const t = Math.min(1, Math.max(0, (target - a.s) / segLen));
  const lerp = (u, v) => u + (v - u) * t;
  let tx = lerp(a.tx, b.tx);
  let ty = lerp(a.ty, b.ty);
  const tl = Math.hypot(tx, ty) || 1;
  tx /= tl; ty /= tl;
  return {
    x: lerp(a.x, b.x),
    y: lerp(a.y, b.y),
    z: lerp(a.z, b.z),
    tx, ty, nx: -ty, ny: tx,
    curv: lerp(a.curv, b.curv),
  };
}

/** Road edge points (left/right) at arc length s, widened by extra metres. */
export function roadEdgeAt(track, s, extra = 0) {
  const p = sampleAt(track, s);
  const half = RACE.roadHalfWidth + extra;
  return {
    left: { x: p.x + p.nx * half, y: p.y + p.ny * half, z: p.z },
    right: { x: p.x - p.nx * half, y: p.y - p.ny * half, z: p.z },
    centre: p,
  };
}
