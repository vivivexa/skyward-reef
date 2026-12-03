// Race state: one object holding everything a race needs — track, racers, clock, banners,
// particles and championship points. Screens and physics read/write this; nothing else
// keeps race data.

import { RACE } from './config.js';
import { createField } from './cars.js';
import { createCamera } from './projection.js';
import { sDelta, wrapS } from './tracks.js';

/** Deterministic RNG (mulberry32) so seeded shots and decor are reproducible. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRace(track, playerClassId, seed, championship) {
  const rng = mulberry32(seed);
  const racers = createField(track, playerClassId, rng);
  return {
    track,
    racers,
    player: racers[0],
    rng,
    seed,
    championship: championship ?? { points: {}, raceIndex: 0 },
    phase: 'countdown', // countdown | racing | finished
    countdownT: RACE.countdownSeconds,
    time: 0,
    cam: createCamera(),
    particles: [],
    skids: [], // drift tyre marks stamped by physics, drawn by scenery-island
    banner: null, // { text, sub, color, t, ttl }
    sectorDelta: null,
    lastCheckpoint: -1,
    results: null,
    paused: false,
    finishedCount: 0,
    shake: 0,
  };
}

export function showBanner(state, text, sub, color, ttl = 1.6) {
  state.banner = { text, sub: sub ?? '', color: color ?? '#ffffff', t: 0, ttl };
}

/** Recompute race positions and gaps from progress. Finished racers rank by finish time. */
export function updatePositions(state) {
  const sorted = state.racers.slice().sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  const leader = sorted[0];
  sorted.forEach((racer, i) => {
    racer.pos = i + 1;
    racer.gap = racer === leader ? 0 : Math.max(0, leader.progress - racer.progress);
  });
  return sorted;
}

/** Gap in seconds to the car ahead, approximated from distance and own speed. */
export function gapSeconds(state, racer) {
  const sorted = updatePositions(state);
  const idx = sorted.indexOf(racer);
  if (idx <= 0) return 0;
  const ahead = sorted[idx - 1];
  const dist = Math.max(0, ahead.progress - racer.progress);
  return dist / Math.max(8, racer.speed);
}

/** Final classification with championship points applied. */
export function computeResults(state) {
  const sorted = updatePositions(state);
  const results = sorted.map((racer, i) => ({
    name: racer.name,
    color: racer.color,
    classId: racer.classId,
    isPlayer: racer.isPlayer,
    pos: i + 1,
    time: racer.finished ? racer.finishTime : state.time + racer.gap / Math.max(10, racer.speed),
    points: RACE.points[i] ?? 0,
  }));
  for (const row of results) {
    state.championship.points[row.name] = (state.championship.points[row.name] ?? 0) + row.points;
    row.total = state.championship.points[row.name];
  }
  return results;
}

/** World position + heading of a racer, for camera and rendering. */
export function racerWorld(state, racer) {
  return state.track.worldAt(racer.s, racer.lat);
}

export function progressOf(state, racer) {
  const rel = wrapS(racer.s - state.track.finishS, state.track.length);
  return (racer.lap - 1) * state.track.length + rel;
}

export function aheadDistance(state, a, b) {
  return sDelta(a.s, b.s, state.track.length) + (b.lap - a.lap) * state.track.length;
}
