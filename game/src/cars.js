// Racer factory: builds the 8-car field (player + 7 rivals) and places it on the grid.

import { CAR_CLASSES, PLAYER_COLOR, RACE, RIVALS } from './config.js';
import { wrapS } from './tracks.js';

export function classById(id) {
  return CAR_CLASSES.find((c) => c.id === id) ?? CAR_CLASSES[0];
}

function makeRacer({ name, color, classId, isPlayer, skill }) {
  const cls = classById(classId);
  return {
    name,
    color,
    classId,
    cls,
    isPlayer,
    skill,
    s: 0,
    lat: 0,
    latVel: 0,
    speed: 0,
    lap: 1,
    cpIndex: 0,
    progress: 0,
    rel: 0,
    finished: false,
    started: false,
    finishTime: 0,
    boost: 30,
    boosting: false,
    drifting: false,
    driftDir: 0,
    slipstream: false,
    offroad: false,
    lean: 0,
    steerVis: 0,
    pos: 8,
    gap: 0,
    sectorStart: 0,
    lastSector: 0,
    bestSectors: [0, 0, 0, 0],
    aiOffset: 0,
    aiPhase: 0,
    gridSlot: 0,
  };
}

/** Create the field on the start grid: two columns behind the finish line, player in slot 5. */
export function createField(track, playerClassId, rng) {
  const racers = [];
  const player = makeRacer({ name: 'YOU', color: PLAYER_COLOR, classId: playerClassId, isPlayer: true, skill: 1 });
  racers.push(player);
  for (const rival of RIVALS) {
    racers.push(makeRacer({ name: rival.name, color: rival.color, classId: rival.classId, isPlayer: false, skill: rival.skill }));
  }
  // Grid order: rivals shuffled by seed ahead, player starts 5th so the pack is visible.
  const order = racers.slice(1);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const grid = [order[0], order[1], order[2], order[3], player, order[4], order[5], order[6]];
  grid.forEach((racer, slot) => {
    const row = Math.floor(slot / 2);
    const col = slot % 2;
    racer.gridSlot = slot;
    racer.s = wrapS(track.finishS - 10 - row * RACE.gridGap, track.length);
    racer.lat = col === 0 ? -3.7 : 3.7;
    racer.rel = wrapS(racer.s - track.finishS, track.length);
    racer.progress = racer.rel - track.length; // negative until the line is crossed
    racer.aiOffset = (rng() * 2 - 1) * 2.2;
    racer.aiPhase = rng() * Math.PI * 2;
  });
  return racers;
}
