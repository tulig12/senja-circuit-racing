// Senja Circuit — tuning and track data. One closed loop around the lake:
// the market straight, the mosque hairpin, the rice-paddy S-curves, the long
// lakeside straight, and home through the palm grove.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TOTAL_LAPS = 3;
export const ROAD_HALF = 52;

// Control points of the centreline, clockwise, in world units (y grows down).
// The lake sits in the middle of the loop; the start/finish straight is the
// bottom edge, past the market stalls.
export const TRACK_POINTS = [
  [520, 1180], [900, 1180], [1300, 1180], [1620, 1150],
  [1780, 980], [1800, 700], [1750, 420], [1600, 260],
  [1200, 220], [800, 220], [480, 260], [330, 360],
  [260, 520], [330, 680], [260, 860], [360, 1060],
];

export const LAKE = { x: 1000, y: 700, rx: 430, ry: 265 };

// Where the start/finish gantry stands (a spline fraction along the loop).
export const START_T = 0.06;
// Glowing boost strips across the road, as spline fractions.
export const BOOST_PADS = [0.22, 0.58, 0.86];
// Checkpoints the player must pass in order for a lap to count.
export const CHECKPOINTS = [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 0.99];

export const DRIVERS = [
  { name: 'Rani', car: 'Kancil Kuning', color: '#ffc233', dark: '#c78d00', number: 7, player: true },
  { name: 'Bimo', car: 'Biru Tenang', color: '#3f8cff', dark: '#1d5fc4', number: 12, player: false },
  { name: 'Sari', car: 'Merah Berani', color: '#ff4d4d', dark: '#c22a2a', number: 23, player: false },
  { name: 'Pak Darto', car: 'Hijau Legenda', color: '#37c978', dark: '#1e8f4e', number: 5, player: false },
];

// How each rival drives: cruise speed, how hard they brake for corners, how
// much they wobble off the racing line, and how often they make a mistake.
export const AI_STYLE = {
  Bimo: { cruise: 148, brake: 0.62, wobble: 6, mistake: 0.004 },
  Sari: { cruise: 168, brake: 0.42, wobble: 14, mistake: 0.012 },
  'Pak Darto': { cruise: 156, brake: 0.55, wobble: 4, mistake: 0.006 },
};

export const PLAYER_TUNE = {
  accel: 210, brake: 320, reverse: 110, maxSpeed: 205, maxReverse: 55,
  steer: 2.5, grip: 5.2, offroadGrip: 2.2, offroadMax: 95, drag: 0.35,
};

export const NITRO = { max: 1, drain: 0.45, recharge: 0.09, boost: 1.42 };

// Dusk palette.
export const COLORS = {
  skyTop: '#2b1a4e', skyMid: '#7a2d6e', horizon: '#ff7a2f', sunCore: '#ffd76a',
  grass: '#3d6b34', grassDark: '#33592c', paddy: '#7fae4e', paddyLine: '#5d8a38',
  lakeDeep: '#274b7a', lakeGlow: '#ff9a3d', asphalt: '#23232b', edge: '#f2ead8',
  kerbRed: '#e33e2b', kerbWhite: '#f5f0e0', sand: '#c9a86a',
};
