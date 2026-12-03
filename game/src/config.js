// Skyward Reef tuning: field size, race rules, car classes, palettes.
// Every number the rest of the game reads lives here so balance stays in one place.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60; // fixed simulation step (seconds)
export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export const RACE = {
  laps: 3,
  racers: 8,
  roadHalfWidth: 8, // metres from centre line to road edge
  shoulder: 3.2, // grass shoulder beyond the road edge before the cliff
  gridGap: 9.5, // metres between grid rows
  countdownSeconds: 3.2,
  points: [25, 18, 15, 12, 10, 8, 6, 4], // championship points by finishing place
};

export const PHYSICS = {
  topSpeed: 54, // m/s (~194 km/h)
  boostTopSpeed: 63,
  accel: 16, // m/s^2 at low speed, tapering near top speed
  brakeDecel: 30,
  drag: 0.12,
  steerLatSpeed: 11, // lateral m/s at full steer
  driftLatSpeed: 17,
  driftSpeedKeep: 0.94, // fraction of corner scrub a drift avoids
  offroadCap: 17, // m/s cap on the cloud shoulder
  offroadDrag: 14,
  boostFillPerSecond: 34, // meter points per second of drifting
  boostDrainPerSecond: 55,
  boostMinToFire: 25,
  slipstreamRange: 26, // metres behind a rival
  slipstreamLat: 2.6,
  slipstreamAccel: 7,
  cornerGrip: 12.5, // lateral acceleration budget for safe corner speed
};

export const CAR_CLASSES = [
  {
    id: 'dart',
    name: 'DART',
    blurb: 'Low wedge. Fastest in a straight line.',
    topSpeed: 56,
    grip: 0.92,
    boost: 0.95,
    stats: { speed: 9, grip: 6, boost: 7 },
  },
  {
    id: 'kite',
    name: 'KITE',
    blurb: 'Wide wing. Holds corners, drifts long.',
    topSpeed: 52,
    grip: 1.12,
    boost: 1.05,
    stats: { speed: 7, grip: 9, boost: 8 },
  },
  {
    id: 'barge',
    name: 'BARGE',
    blurb: 'Twin-fan hover hull. Boosts hardest.',
    topSpeed: 50,
    grip: 1.0,
    boost: 1.3,
    stats: { speed: 6, grip: 7, boost: 10 },
  },
];

export const PLAYER_COLOR = '#ff4b3e'; // coral-red, always the player

export const RIVALS = [
  { name: 'MIRA', color: '#ffd23e', classId: 'kite', skill: 0.99 },
  { name: 'JUN', color: '#2ec4b6', classId: 'dart', skill: 0.98 },
  { name: 'PELL', color: '#7b61ff', classId: 'barge', skill: 0.97 },
  { name: 'SORA', color: '#ff8fab', classId: 'dart', skill: 0.96 },
  { name: 'TIMO', color: '#4cc9f0', classId: 'kite', skill: 0.95 },
  { name: 'ADA', color: '#90e06a', classId: 'barge', skill: 0.94 },
  { name: 'REX', color: '#f4f1de', classId: 'dart', skill: 0.93 },
];

// Track themes: sky gradient stops, island colours, weather flag.
export const THEMES = {
  dawn: {
    skyTop: '#7ec8e3',
    skyMid: '#ffd9a0',
    skyLow: '#fff3d6',
    sun: '#ffdf8e',
    cloud: '#ffffff',
    cloudShade: '#f3d9c8',
    grass: '#7ec850',
    grassDark: '#5da83a',
    sand: '#f7e3ac',
    cliff: '#b08968',
    cliffDark: '#8a6a4f',
    road: '#5b6b7f',
    roadDark: '#4a5869',
    roadEdge: '#ff6b57',
    line: '#ffffff',
    rain: false,
  },
  storm: {
    skyTop: '#3d6e8f',
    skyMid: '#7fb3c8',
    skyLow: '#cfe8dd',
    sun: '#e8f4f0',
    cloud: '#eef6f4',
    cloudShade: '#b9d4ce',
    grass: '#4fae8a',
    grassDark: '#3a8a6c',
    sand: '#e6e2b8',
    cliff: '#7d7a6a',
    cliffDark: '#5d5a4e',
    road: '#46586a',
    roadDark: '#374655',
    roadEdge: '#ffd23e',
    line: '#eaf6ff',
    rain: true,
  },
  gilt: {
    skyTop: '#f2a65a',
    skyMid: '#ffd29d',
    skyLow: '#fff0c9',
    sun: '#fff3b0',
    cloud: '#fff6e0',
    cloudShade: '#f0d0a0',
    grass: '#a8c256',
    grassDark: '#84a03e',
    sand: '#ffe9b0',
    cliff: '#c08a4e',
    cliffDark: '#9a6c38',
    road: '#6b5a4e',
    roadDark: '#57473d',
    roadEdge: '#2ec4b6',
    line: '#fff8e0',
    rain: false,
  },
};

export const CHECKPOINT_FRACTIONS = [0.25, 0.5, 0.75]; // CP1..CP3 along the lap
export const CHECKPOINT_COLORS = ['#ff4b3e', '#ffd23e', '#2ec4b6'];
