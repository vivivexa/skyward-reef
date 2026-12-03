// Race physics: per-racer stepping (throttle, steering, corner scrub, drift/boost,
// slipstream, off-road drag), car-to-car nudges, checkpoint/lap bookkeeping and particles.
// Controls arrive as { throttle, brake, steer, drift, boost } from input or AI.

import { CHECKPOINT_COLORS, PHYSICS, RACE } from './config.js';
import { showBanner, updatePositions } from './race-state.js';
import { sDelta, wrapS } from './tracks.js';

const MAX_PARTICLES = 420;

function spawnParticle(state, p) {
  if (state.particles.length >= MAX_PARTICLES) state.particles.shift();
  state.particles.push(p);
}

function spawnDriftSmoke(state, racer, world) {
  const back = 2.2;
  spawnParticle(state, {
    kind: 'smoke',
    x: world.x - world.tx * back + (state.rng() - 0.5) * 1.9,
    y: world.y - world.ty * back + (state.rng() - 0.5) * 1.9,
    z: world.z + 0.3,
    vx: -world.tx * 2 + (state.rng() - 0.5) * 2,
    vy: -world.ty * 2 + (state.rng() - 0.5) * 2,
    vz: 1.9 + state.rng() * 1.6,
    life: 0,
    ttl: 0.85 + state.rng() * 0.55,
    size: 1.55 + state.rng() * 1.25,
  });
}

const MAX_SKIDS = 1100;

/**
 * Stamp twin tyre marks into the asphalt while drifting: one point per rear
 * tyre every ~1.1 m of travel. scenery-island.drawSkidMarks strokes them into
 * a continuous trail that fades over ~16 s.
 */
function recordSkid(state, racer, world) {
  if (racer.lastSkidS !== undefined) {
    let d = Math.abs(racer.s - racer.lastSkidS);
    d = Math.min(d, state.track.length - d);
    if (d < 1.1) return;
  }
  racer.lastSkidS = racer.s;
  for (const side of [-0.95, 0.95]) {
    state.skids.push({
      x: world.x + world.nx * side,
      y: world.y + world.ny * side,
      z: world.z + 0.02,
      tx: world.tx,
      ty: world.ty,
      t: state.time,
    });
  }
  while (state.skids.length > MAX_SKIDS) state.skids.shift();
}

function spawnSpray(state, racer, world) {
  spawnParticle(state, {
    kind: 'spray',
    x: world.x - world.tx * 1.6 + (state.rng() - 0.5) * 2.2,
    y: world.y - world.ty * 1.6 + (state.rng() - 0.5) * 2.2,
    z: world.z + 0.2,
    vx: -world.tx * 4 + (state.rng() - 0.5) * 3,
    vy: -world.ty * 4 + (state.rng() - 0.5) * 3,
    vz: 2.4 + state.rng() * 2,
    life: 0,
    ttl: 0.4 + state.rng() * 0.3,
    size: 0.7 + state.rng() * 0.7,
  });
}

function spawnSparks(state, world) {
  for (let i = 0; i < 3; i++) {
    spawnParticle(state, {
      kind: 'spark',
      x: world.x, y: world.y, z: world.z + 0.4,
      vx: (state.rng() - 0.5) * 7, vy: (state.rng() - 0.5) * 7, vz: 1 + state.rng() * 2,
      life: 0, ttl: 0.25 + state.rng() * 0.2, size: 0.35,
    });
  }
}

/** Is there a rival directly ahead within slipstream range? Returns that racer or null. */
export function slipstreamTarget(state, racer) {
  let best = null;
  let bestGap = Infinity;
  for (const other of state.racers) {
    if (other === racer || other.finished) continue;
    const gap = sDelta(racer.s, other.s, state.track.length) + (other.lap - racer.lap) * state.track.length;
    if (gap > 3 && gap < PHYSICS.slipstreamRange && Math.abs(other.lat - racer.lat) < PHYSICS.slipstreamLat && gap < bestGap) {
      best = other;
      bestGap = gap;
    }
  }
  return best;
}

function stepRacer(state, racer, control, dt) {
  const track = state.track;
  const cls = racer.cls;
  const world = track.worldAt(racer.s, racer.lat);
  const curv = world.curv;
  const safe = track.safeSpeedAt(racer.s + racer.speed * 0.35, cls.grip);

  racer.slipstream = slipstreamTarget(state, racer) !== null;
  racer.offroad = Math.abs(racer.lat) > RACE.roadHalfWidth;

  // --- longitudinal ---
  const topSpeed = (racer.boosting ? PHYSICS.boostTopSpeed : cls.topSpeed) * (racer.isPlayer ? 1 : racer.skill);
  if (control.throttle > 0) {
    const taper = Math.max(0.12, 1 - racer.speed / (topSpeed * 1.12));
    racer.speed += PHYSICS.accel * control.throttle * taper * dt;
  }
  if (control.brake > 0) racer.speed -= PHYSICS.brakeDecel * control.brake * dt;
  racer.speed -= racer.speed * PHYSICS.drag * dt * 0.4;

  // Boost: fire only with enough meter, drain while active.
  if (control.boost && !racer.boosting && racer.boost >= PHYSICS.boostMinToFire) racer.boosting = true;
  if (racer.boosting) {
    racer.speed += 11 * cls.boost * dt;
    racer.boost -= PHYSICS.boostDrainPerSecond * dt;
    if (racer.boost <= 0) { racer.boost = 0; racer.boosting = false; }
  }

  // Slipstream tow.
  if (racer.slipstream && control.throttle > 0) racer.speed += PHYSICS.slipstreamAccel * dt;

  // Corner scrub: carrying too much speed into curvature bleeds speed and pushes wide.
  const wantDrift = control.drift && Math.abs(control.steer) > 0.25 && racer.speed > 16;
  racer.drifting = wantDrift;
  racer.driftDir = wantDrift ? Math.sign(control.steer) : 0;
  if (racer.speed > safe) {
    const excess = racer.speed - safe;
    const scrub = racer.drifting ? excess * (1 - PHYSICS.driftSpeedKeep) * 2.2 : excess * 1.5;
    racer.speed -= Math.min(excess, scrub * dt * 3);
    const push = Math.sign(curv) * -1; // centrifugal push away from turn centre
    racer.latVel += push * excess * 0.16 * dt * (racer.drifting ? 0.35 : 1);
  }
  if (racer.drifting) {
    racer.boost = Math.min(100, racer.boost + PHYSICS.boostFillPerSecond * dt);
    racer.speed -= racer.speed * 0.05 * dt;
    spawnDriftSmoke(state, racer, world);
    spawnDriftSmoke(state, racer, world);
    spawnDriftSmoke(state, racer, world);
    recordSkid(state, racer, world);
  }

  // Off-road cloud drag.
  if (racer.offroad) {
    if (racer.speed > PHYSICS.offroadCap) racer.speed -= PHYSICS.offroadDrag * dt;
    spawnSpray(state, racer, world);
  }

  racer.speed = Math.max(0, Math.min(PHYSICS.boostTopSpeed + 4, racer.speed));

  // --- lateral ---
  const latSpeed = racer.drifting ? PHYSICS.driftLatSpeed : PHYSICS.steerLatSpeed;
  const speedFactor = Math.min(1, racer.speed / 14);
  racer.latVel += (control.steer * latSpeed * speedFactor - racer.latVel) * Math.min(1, dt * 7);
  racer.lat += racer.latVel * dt;
  const latLimit = RACE.roadHalfWidth + RACE.shoulder + 1.6;
  if (racer.lat > latLimit) { racer.lat = latLimit; racer.latVel = Math.min(0, racer.latVel); spawnSparks(state, world); }
  if (racer.lat < -latLimit) { racer.lat = -latLimit; racer.latVel = Math.max(0, racer.latVel); spawnSparks(state, world); }
  racer.steerVis = control.steer;
  racer.lean += ((racer.drifting ? racer.driftDir * 0.5 : control.steer * 0.22) - racer.lean) * Math.min(1, dt * 8);

  // --- advance along track ---
  const prevRel = racer.rel;
  racer.s = wrapS(racer.s + racer.speed * dt, track.length);
  racer.rel = wrapS(racer.s - track.finishS, track.length);
  racer.progress = (racer.lap - 1) * track.length + racer.rel - (racer.started ? 0 : track.length);

  handleCheckpoints(state, racer, prevRel);
}

function handleCheckpoints(state, racer, prevRel) {
  const track = state.track;
  const crossed = (mark) => prevRel < mark && racer.rel >= mark && racer.rel - prevRel < track.length / 2;
  // Checkpoints CP1..CP3 in order.
  if (racer.cpIndex < 3) {
    const mark = track.checkpointS[racer.cpIndex];
    const markRel = wrapS(mark - track.finishS, track.length);
    if (crossed(markRel) && Math.abs(racer.lat) <= RACE.roadHalfWidth + RACE.shoulder + 1.6) {
      const sectorTime = state.time - racer.sectorStart;
      racer.lastSector = sectorTime;
      const prevBest = racer.bestSectors[racer.cpIndex];
      if (racer.isPlayer) {
        state.sectorDelta = prevBest > 0 ? sectorTime - prevBest : null;
        state.lastCheckpoint = racer.cpIndex;
        showBanner(state, `CHECKPOINT ${racer.cpIndex + 1}`, state.sectorDelta !== null ? `${state.sectorDelta <= 0 ? '-' : '+'}${Math.abs(state.sectorDelta).toFixed(2)}` : '', CHECKPOINT_COLORS[racer.cpIndex], 1.5);
      }
      if (prevBest === 0 || sectorTime < prevBest) racer.bestSectors[racer.cpIndex] = sectorTime;
      racer.sectorStart = state.time;
      racer.cpIndex += 1;
    }
  }
  // Finish line: rel wraps from near length to near 0.
  const wrapped = prevRel > track.length - 30 && racer.rel < 30 && racer.speed > 0;
  if (wrapped && racer.cpIndex >= 3) {
    racer.cpIndex = 0;
    racer.sectorStart = state.time;
    if (racer.lap >= RACE.laps) {
      if (!racer.finished) {
        racer.finished = true;
        racer.finishTime = state.time;
        state.finishedCount += 1;
        if (racer.isPlayer) showBanner(state, 'FINISH!', `P${racer.pos} — ${formatTime(state.time)}`, '#ffd23e', 2.4);
      }
    } else {
      racer.lap += 1;
      if (racer.isPlayer) {
        showBanner(state, racer.lap === RACE.laps ? 'FINAL LAP' : `LAP ${racer.lap}/${RACE.laps}`, '', '#ffffff', 1.5);
      }
    }
    racer.progress = (racer.lap - 1) * track.length + racer.rel;
  } else if (wrapped && !racer.started) {
    // First crossing from the grid: race proper begins, no lap change.
    racer.started = true;
    racer.progress = racer.rel;
    racer.sectorStart = state.time;
  }
}

function resolveCollisions(state) {
  const racers = state.racers;
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i];
      const b = racers[j];
      if (a.finished || b.finished) continue;
      const ds = sDelta(a.s, b.s, state.track.length);
      if (Math.abs(ds) < 4.6 && Math.abs(a.lat - b.lat) < 2.1) {
        const push = (2.1 - Math.abs(a.lat - b.lat)) * 0.5 + 0.15;
        const dir = a.lat <= b.lat ? -1 : 1;
        a.lat += dir * push;
        b.lat -= dir * push;
        const faster = a.speed > b.speed ? a : b;
        const slower = faster === a ? b : a;
        faster.speed = Math.max(slower.speed, faster.speed - 1.6);
        if (a.isPlayer || b.isPlayer) state.shake = Math.min(1, state.shake + 0.35);
      }
    }
  }
}

function updateParticles(state, dt) {
  const list = state.particles;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.life += dt;
    if (p.life >= p.ttl) { list.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.vz -= 1.2 * dt;
  }
}

/** Advance the whole race one fixed step. controls: Map racer -> control object. */
export function stepRace(state, controls, dt) {
  if (state.phase === 'countdown') {
    state.countdownT -= dt;
    if (state.countdownT <= 0) {
      state.phase = 'racing';
      state.time = 0;
      for (const r of state.racers) r.sectorStart = 0;
      showBanner(state, 'GO!', '', '#7ee787', 1.1);
    }
    updateParticles(state, dt);
    return;
  }
  if (state.phase !== 'racing') { updateParticles(state, dt); return; }
  state.time += dt;
  for (const racer of state.racers) {
    if (racer.finished) {
      // Cool-down lap at cruise speed so the field keeps moving behind results.
      racer.speed += (22 - racer.speed) * dt;
      racer.s = wrapS(racer.s + racer.speed * dt, state.track.length);
      continue;
    }
    stepRacer(state, racer, controls.get(racer) ?? { throttle: 0, brake: 0, steer: 0, drift: false, boost: false }, dt);
  }
  resolveCollisions(state);
  updateParticles(state, dt);
  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t >= state.banner.ttl) state.banner = null;
  }
  state.shake = Math.max(0, state.shake - dt * 2.2);
  updatePositions(state);
  if (state.player.finished) state.phase = 'finished';
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
