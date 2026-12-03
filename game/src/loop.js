// Skyward Reef boot + main loop: screen state machine (title -> select -> race ->
// results), fixed-step simulation, rendering dispatch, and the playtest hooks
// (window.__raceState, ?auto=1 autopilot, ?fast=1 time scale, ?shot= staging).

import { aiControl } from './ai.js';
import { createAudio } from './audio.js';
import { drawParticles, drawSpeedVignette } from './car-effects.js';
import { queueCars } from './car-sprites.js';
import { CAR_CLASSES, FIELD, STEP } from './config.js';
import { drawHud } from './hud.js';
import { createInput } from './input.js';
import { stepRace } from './physics.js';
import { updateCamera } from './projection.js';
import { computeResults, createRace, racerWorld } from './race-state.js';
import { drawResults, drawSelect, drawTitle, selectLayout } from './screens.js';
import { drawWorld } from './scenery-island.js';
import { buildDecor } from './scenery-props.js';
import { stageShot } from './shots.js';
import { buildTrack, TRACK_DEFS } from './tracks.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shotName = params.get('shot');
const autopilot = params.get('auto') === '1';
const timeScale = params.get('fast') === '1' ? 7 : 1;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const pageErrors = [];
window.addEventListener('error', (event) => pageErrors.push(String(event.message ?? event.error ?? 'error')));

const tracks = TRACK_DEFS.map(buildTrack);
const decor = {};
for (const track of tracks) decor[track.id] = buildDecor(track, seed);

const app = {
  tracks,
  decor,
  screen: 'title',
  select: { carIndex: 0, trackIndex: 0, championship: true },
  race: null,
  championship: { active: false, points: {}, raceIndex: 0 },
  pointsSnapshot: {},
  resultsTimer: 0,
};

const audio = createAudio();
const input = createInput(canvas, () => audio.ensure());

function startRace(trackIndex) {
  app.pointsSnapshot = { ...app.championship.points };
  const champState = { points: app.championship.points, raceIndex: app.championship.raceIndex };
  app.race = createRace(tracks[trackIndex], CAR_CLASSES[app.select.carIndex].id, seed, champState);
  app.currentTrackIndex = trackIndex;
  app.resultsTimer = 0;
  app.screen = 'race';
  const focus = racerWorld(app.race, app.race.player);
  updateCamera(app.race.cam, { ...focus, speed: 0 }, 0, true);
  if (statusEl) statusEl.textContent = `Racing on ${tracks[trackIndex].name}`;
}

function stepTitle() {
  if (input.pressed('Enter') || input.takeClick()) app.screen = 'select';
}

function stepSelect() {
  const sel = app.select;
  if (input.pressed('ArrowLeft') || input.pressed('KeyA')) sel.carIndex = (sel.carIndex + 2) % 3;
  if (input.pressed('ArrowRight') || input.pressed('KeyD')) sel.carIndex = (sel.carIndex + 1) % 3;
  if (input.pressed('ArrowUp') || input.pressed('KeyW')) sel.trackIndex = (sel.trackIndex + 2) % 3;
  if (input.pressed('ArrowDown') || input.pressed('KeyS')) sel.trackIndex = (sel.trackIndex + 1) % 3;
  if (input.pressed('KeyC')) sel.championship = !sel.championship;
  const click = input.takeClick();
  if (click) {
    const layout = selectLayout();
    const inRect = (r) => click.x >= r.x && click.x <= r.x + r.w && click.y >= r.y && click.y <= r.y + r.h;
    layout.carCards.forEach((card, i) => {
      if (inRect(card)) {
        if (sel.carIndex === i) beginChampionship();
        sel.carIndex = i;
      }
    });
    layout.trackCards.forEach((card, i) => {
      if (inRect(card)) {
        if (sel.trackIndex === i) beginChampionship();
        sel.trackIndex = i;
      }
    });
    if (inRect(layout.champChip)) sel.championship = !sel.championship;
  }
  if (input.pressed('Enter')) beginChampionship();
  if (input.pressed('Escape')) app.screen = 'title';
}

function beginChampionship() {
  app.championship = { active: app.select.championship, points: {}, raceIndex: 0 };
  startRace(app.select.championship ? 0 : app.select.trackIndex);
}

function stepRaceScreen(dt) {
  const state = app.race;
  if (!state) return;
  if (input.pressed('KeyP') || (input.pressed('Escape') && !state.paused)) state.paused = !state.paused;
  if (state.paused) {
    if (input.pressed('Escape')) { app.screen = 'title'; state.paused = false; }
    if (input.pressed('KeyR')) restartRace();
    return;
  }
  if (input.pressed('KeyR')) { restartRace(); return; }
  if (input.pressed('Escape')) { app.screen = 'title'; return; }

  const controls = new Map();
  for (const racer of state.racers) {
    if (racer.isPlayer) controls.set(racer, autopilot ? aiControl(state, racer, true) : input.control());
    else controls.set(racer, aiControl(state, racer));
  }
  stepRace(state, controls, dt);
  const focus = racerWorld(state, state.player);
  updateCamera(state.cam, { ...focus, speed: state.player.speed }, dt);
  audio.update(state);
  if (state.phase === 'finished') {
    app.resultsTimer += dt;
    if (app.resultsTimer > 1.4) {
      state.results = computeResults(state);
      app.screen = 'results';
    }
  }
}

function restartRace() {
  app.championship.points = { ...app.pointsSnapshot };
  startRace(app.currentTrackIndex ?? 0);
}

function stepResults() {
  if (input.pressed('Escape')) { app.screen = 'title'; return; }
  if (input.pressed('KeyR')) { restartRace(); return; }
  if (input.pressed('Enter')) {
    if (app.championship.active && app.championship.raceIndex < 2) {
      app.championship.raceIndex += 1;
      startRace(app.championship.raceIndex);
    } else if (app.championship.active) {
      app.championship = { active: true, points: {}, raceIndex: 0 };
      startRace(0);
    } else {
      restartRace();
    }
  }
}

function step(dt) {
  if (app.screen === 'title') stepTitle();
  else if (app.screen === 'select') stepSelect();
  else if (app.screen === 'race') stepRaceScreen(dt);
  else if (app.screen === 'results') stepResults();
  input.endFrame();
}

function render(time) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  if (app.screen === 'title') drawTitle(ctx, app, time);
  else if (app.screen === 'select') drawSelect(ctx, app, time);
  else if (app.screen === 'results') drawResults(ctx, app, time);
  else if (app.race) {
    const state = app.race;
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake * 7, (Math.random() - 0.5) * state.shake * 7);
    }
    drawWorld(ctx, state, decor[state.track.id], time, (entries) => {
      drawParticles(ctx, state);
      queueCars(ctx, state, entries, time);
    });
    ctx.restore();
    drawSpeedVignette(ctx, state, time);
    drawHud(ctx, state, time, input);
  }
}

// Playtest / verification hook.
window.__raceState = () => {
  const state = app.race;
  return {
    screen: app.screen,
    phase: state?.phase ?? null,
    lap: state?.player.lap ?? null,
    pos: state?.player.pos ?? null,
    speed: state ? Math.round(state.player.speed * 3.6) : null,
    checkpoint: state?.player.cpIndex ?? null,
    finished: state?.player.finished ?? false,
    paused: state?.paused ?? false,
    time: state ? Math.round(state.time * 10) / 10 : null,
    errors: pageErrors.length,
  };
};

if (shotName) stageShot(app, shotName, seed);

let last = performance.now();
let accumulator = 0;
let framesRendered = 0;
function frame(now) {
  const dtReal = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (shotName) {
    render(12.0); // frozen staged frame, stable for screenshots
  } else {
    accumulator += dtReal * timeScale;
    let guard = 0;
    while (accumulator >= STEP && guard < 40) {
      step(STEP);
      accumulator -= STEP;
      guard++;
    }
    render(now / 1000);
  }
  framesRendered++;
  if (shotName && framesRendered >= 6) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
