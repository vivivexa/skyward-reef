// Deterministic screenshot staging (?shot=cover|start|select|results&seed=N).
// Each shot builds a real race state with the pack placed by hand, pre-warms particles,
// snaps the camera, and reports a summary on window.__shotState once rendered.

import { computeResults, createRace, updatePositions } from './race-state.js';
import { wrapS } from './tracks.js';

function place(state, racer, offsetFromFinish, lat, speed, extra = {}) {
  const track = state.track;
  racer.s = wrapS(track.finishS + offsetFromFinish, track.length);
  racer.lat = lat;
  racer.speed = speed;
  racer.lap = extra.lap ?? 2;
  racer.cpIndex = extra.cpIndex ?? 1;
  racer.rel = wrapS(racer.s - track.finishS, track.length);
  racer.started = true;
  racer.progress = (racer.lap - 1) * track.length + racer.rel;
  racer.sectorStart = state.time - 18;
  Object.assign(racer, extra.fields ?? {});
}

function byName(state, name) {
  return state.racers.find((r) => r.name === name);
}

function prewarmSmoke(state, racer, count) {
  const w = state.track.worldAt(racer.s, racer.lat);
  for (let i = 0; i < count; i++) {
    const back = 2 + state.rng() * 11;
    state.particles.push({
      kind: 'smoke',
      x: w.x - w.tx * back + (state.rng() - 0.5) * 3.2,
      y: w.y - w.ty * back + (state.rng() - 0.5) * 3.2,
      z: w.z + 0.3 + state.rng() * 0.9,
      vx: -w.tx * 2, vy: -w.ty * 2, vz: 1.9,
      life: state.rng() * 0.55,
      ttl: 1.15,
      size: 1.5 + state.rng() * 1.5,
    });
  }
}

/** Lay a fresh twin-tyre skid trail along the drift arc behind a staged racer. */
function prewarmSkids(state, racer, metres = 38) {
  const track = state.track;
  const steps = 26;
  for (let i = steps; i >= 0; i--) {
    const back = (i / steps) * metres;
    const s = wrapS(racer.s - back, track.length);
    // The trail starts wider and curves into the car's current line, like a
    // drift that has been tightening toward the apex.
    const lat = racer.lat - racer.driftDir * (back / metres) * 1.9;
    const w = track.worldAt(s, lat);
    for (const side of [-0.95, 0.95]) {
      state.skids.push({
        x: w.x + w.nx * side,
        y: w.y + w.ny * side,
        z: w.z + 0.02,
        tx: w.tx,
        ty: w.ty,
        t: state.time - back * 0.03,
      });
    }
  }
}

function snapCamera(state, lookahead, scale) {
  const w = state.track.worldAt(state.player.s, state.player.lat);
  state.cam.x = w.x + w.tx * lookahead;
  state.cam.y = w.y + w.ty * lookahead;
  state.cam.z = w.z;
  state.cam.scale = scale;
}

function stageCover(app, seed) {
  const state = createRace(app.tracks[0], 'dart', seed, { points: {}, raceIndex: 0 });
  state.phase = 'racing';
  state.time = 84.6;
  state.sectorDelta = -0.42;
  place(state, state.player, -42, 2.6, 51.7, {
    fields: { drifting: true, driftDir: -1, lean: -0.42, steerVis: -0.8, boost: 72, slipstream: true },
  });
  place(state, byName(state, 'JUN'), -34.5, 2.0, 49.5, { fields: { slipstream: true } });
  place(state, byName(state, 'MIRA'), -27, 0.0, 50.5, {});
  place(state, byName(state, 'PELL'), -52, -3.6, 52, { fields: { boosting: true, boost: 40 } });
  place(state, byName(state, 'SORA'), -58, 4.0, 48, {});
  place(state, byName(state, 'TIMO'), -66, -4.4, 47, {});
  place(state, byName(state, 'ADA'), -72, 0.6, 45, {});
  place(state, byName(state, 'REX'), -80, -1.8, 44, {});
  updatePositions(state);
  prewarmSmoke(state, state.player, 48);
  prewarmSmoke(state, byName(state, 'PELL'), 8);
  prewarmSkids(state, state.player);
  snapCamera(state, 5.5, 12.4);
  app.race = state;
  app.screen = 'race';
}

function stageStart(app, seed) {
  const state = createRace(app.tracks[0], 'dart', seed, { points: {}, raceIndex: 0 });
  state.phase = 'countdown';
  state.countdownT = 1.7; // two red lights lit
  state.time = 0;
  updatePositions(state);
  const focus = state.track.worldAt(wrapS(state.track.finishS - 16, state.track.length), 0);
  state.cam.x = focus.x + focus.tx * 9;
  state.cam.y = focus.y + focus.ty * 9;
  state.cam.z = focus.z;
  state.cam.scale = 12.8;
  app.race = state;
  app.screen = 'race';
}

function stageResults(app, seed) {
  const state = createRace(app.tracks[0], 'dart', seed, { points: {}, raceIndex: 0 });
  state.phase = 'finished';
  state.time = 161.3;
  const times = { YOU: 161.3, MIRA: 163.1, JUN: 164.7, PELL: 166.2, SORA: 168.9, TIMO: 171.4, ADA: 174.0, REX: 177.6 };
  state.racers.forEach((racer, i) => {
    racer.finished = true;
    racer.finishTime = times[racer.name] ?? 161.3 + i * 2;
    racer.lap = 3;
    racer.progress = 3 * state.track.length - i;
  });
  state.results = computeResults(state);
  app.race = state;
  app.screen = 'results';
  app.championship = { active: true, points: state.championship.points, raceIndex: 0 };
}

export function stageShot(app, name, seed) {
  if (name === 'cover') stageCover(app, seed);
  else if (name === 'start') stageStart(app, seed);
  else if (name === 'results') stageResults(app, seed);
  else {
    app.screen = 'select';
    app.select = { carIndex: 0, trackIndex: 0, championship: true };
  }
  const player = app.race?.player;
  window.__shotState = {
    shot: name,
    screen: app.screen,
    phase: app.race?.phase ?? null,
    lap: player?.lap ?? null,
    pos: player?.pos ?? null,
    speedKmh: player ? Math.round(player.speed * 3.6) : null,
    racers: app.race?.racers.length ?? 0,
  };
}
