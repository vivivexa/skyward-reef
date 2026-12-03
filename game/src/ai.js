// AI drivers: brake for curvature ahead, follow a racing line, avoid traffic, drift sharp
// corners and spend boost on straights. A light rubber band keeps the field in one pack.
// The same controller drives the player car in autopilot (playtest) mode.

import { PHYSICS, RACE } from './config.js';
import { sDelta } from './tracks.js';

/** Braking-curve target speed: how fast we may go now and still brake to each corner's
 * safe speed by the time we reach it. */
function lookaheadBrake(state, racer) {
  const track = state.track;
  let slowest = Infinity;
  for (let d = 4; d <= 52; d += 4) {
    const vSafe = track.safeSpeedAt(racer.s + d, racer.cls.grip);
    const vAllow = Math.sqrt(vSafe * vSafe + 2 * 16 * d);
    if (vAllow < slowest) slowest = vAllow;
  }
  const bendSign = Math.sign(track.curvatureAt(racer.s + 18));
  return { slowest, bendSign };
}

function racingLineLat(state, racer) {
  const track = state.track;
  const curvAhead = track.curvatureAt(racer.s + 14);
  // Apex on the inside of the bend: positive curvature (left turn) puts the inside at +lat.
  let lat = Math.max(-5.2, Math.min(5.2, curvAhead * 130));
  lat += racer.aiOffset + Math.sin(state.time * 0.35 + racer.aiPhase) * 0.7;
  // Avoid a car directly ahead: shift to the freer side.
  for (const other of state.racers) {
    if (other === racer || other.finished) continue;
    const gap = sDelta(racer.s, other.s, track.length) + (other.lap - racer.lap) * track.length;
    if (gap > 0 && gap < 13 && Math.abs(other.lat - racer.lat) < 3) {
      lat += other.lat >= racer.lat ? -3.4 : 3.4;
    }
  }
  return Math.max(-6.8, Math.min(6.8, lat));
}

export function aiControl(state, racer, isAutopilot = false) {
  const { slowest, bendSign } = lookaheadBrake(state, racer);
  const skill = isAutopilot ? 1.0 : racer.skill;
  let target = Math.min(racer.cls.topSpeed, slowest * (0.97 + skill * 0.05));

  // Rubber band against the player keeps gaps in the -8..-60 m pack range.
  if (!racer.isPlayer) {
    const gapToPlayer = racer.progress - state.player.progress;
    if (gapToPlayer < -45) target *= 1.045;
    else if (gapToPlayer > 45) target *= 0.965;
  }

  const throttle = racer.speed < target ? 1 : 0;
  const brake = racer.speed > target + 2.5 ? Math.min(1, (racer.speed - target) / 8) : 0;

  const latTarget = racingLineLat(state, racer);
  const steer = Math.max(-1, Math.min(1, (latTarget - racer.lat) * 0.55 - racer.latVel * 0.04));

  const cornerAhead = state.track.safeSpeedAt(racer.s + 20, racer.cls.grip);
  const sharpCorner = cornerAhead < 24 && racer.speed > 20;
  const drift = sharpCorner && Math.abs(steer) > 0.3 && (isAutopilot || skill > 0.94);
  const straight = cornerAhead > 44;
  const boost = straight && racer.boost > 55;

  return { throttle, brake, steer, drift, boost };
}

export const IDLE_CONTROL = { throttle: 0, brake: 0, steer: 0, drift: false, boost: false };
