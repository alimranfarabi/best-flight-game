// Skylark Run — central tuning and shared constants.
// One job: every number the rest of the game agrees on lives here.

export const WORLD = {
  size: 2400, // terrain is size x size metres, centred on (0, 0)
  segments: 160, // heightmap grid resolution
  runway: { x: 0, z: 0, length: 620, width: 44, heading: 0 }, // along +Z
  riverY: 0.6, // water plane height
  maxAltitude: 420, // soft ceiling; above it the plane is pushed down
};

export const PLANE = {
  maxSpeed: 58, // m/s at full throttle
  cruiseSpeed: 34,
  stallSpeed: 17, // below this the nose drops
  minSpeed: 8,
  climbRate: 9, // m/s at full throttle, level
  sinkRate: 4.5, // m/s at idle throttle, level
  pitchRate: 0.85, // rad/s at full stick
  rollRate: 1.6, // rad/s at full stick
  yawRate: 0.5, // rad/s at full rudder
  turnFromBank: 0.55, // heading change per second per radian of bank
  accel: 14, // m/s^2 toward target speed
  fuelDrain: 0.22, // % per second at full throttle
  fuelRefill: 6, // % per second while parked on the runway
  gearHeight: 1.6, // clearance of the fuselage above the ground when landed
  crashVerticalSpeed: 9, // m/s downward on touchdown = crash
  hardVerticalSpeed: 5, // m/s downward = damage
  maxDamage: 100,
};

export const MISSIONS = {
  rings: {
    id: 'rings',
    name: 'Ring Run',
    goal: 'Fly through all 8 rings along the valley.',
    ringCount: 8,
    timeLimit: 0, // no clock
    fuelStart: 100,
  },
  landing: {
    id: 'landing',
    name: 'Landing Challenge',
    goal: 'Touch down on the runway, gently and on the centreline.',
    ringCount: 0,
    timeLimit: 0,
    fuelStart: 60,
  },
  timed: {
    id: 'timed',
    name: 'Timed Course',
    goal: 'Clear all 10 rings before the 150 second clock runs out.',
    ringCount: 10,
    timeLimit: 150,
    fuelStart: 100,
  },
};

export const SCORING = {
  ring: 100,
  ringTimeBonus: 25, // extra points per second under par on the timed course
  landingSoft: 500, // perfect gentle touchdown
  landingGood: 250,
  landingRough: 100,
  centrelineBonus: 150, // landing within 6 m of the centreline
};

export const COLORS = {
  sky: 0x87b5dd,
  fog: 0xa8c6e0,
  grassLight: 0x7fae56,
  grassDark: 0x5d8f43,
  fieldGold: 0xc9a86a,
  sand: 0xd8c49a,
  rock: 0x8a7f72,
  snow: 0xeef2f5,
  river: 0x3f7fbf,
  runway: 0x3c3f45,
  runwayLine: 0xf2f2e8,
  planeCream: 0xf2e8d5,
  planeTeal: 0x2e7f86,
  planeOrange: 0xe8722a,
  ringNext: 0x37e08a,
  ringLater: 0xffb02e,
  ringDone: 0x9fb4c4,
};

export const SHOT_PRESETS = {
  // Deterministic canned scenes for screenshots (?shot=cover|rings|landing).
  cover: { pos: [90, 135, -520], heading: 0.14, speed: 42, throttle: 0.75, mission: 'rings' },
  rings: { pos: [45, 108, -340], heading: -0.1, speed: 38, throttle: 0.7, mission: 'rings' },
  landing: { pos: [6, 55, -680], heading: 0, speed: 30, throttle: 0.35, mission: 'landing' },
};
