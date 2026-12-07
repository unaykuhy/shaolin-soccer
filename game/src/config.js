// Tunables for the whole match: pitch size in metres, team identities, clock speed.
// Everything is in metres and seconds so the players (1.8 m) sit at true scale.

export const PITCH = {
  length: 105,
  width: 68,
  halfLength: 52.5,
  halfWidth: 34,
  goalWidth: 7.32,
  goalHeight: 2.44,
  goalDepth: 2.0,
  postRadius: 0.06,
  penaltyAreaDepth: 16.5,
  penaltyAreaWidth: 40.32,
  goalAreaDepth: 5.5,
  goalAreaWidth: 18.32,
  penaltySpot: 11,
  centreCircle: 9.15,
  cornerArc: 1,
  lineWidth: 0.12,
};

export const TEAMS = {
  home: {
    id: 'ironpalm',
    name: 'IRON PALM FC',
    short: 'IPF',
    city: 'Shaolin Hill',
    kit: { shirt: 0xe8a020, trim: 0x8a1e12, shorts: 0x8a1e12, socks: 0xe8a020, number: 0xfff4dc },
    keeper: { shirt: 0x2f7d4f, trim: 0xd9f2c4, shorts: 0x1d4a32, socks: 0x2f7d4f, number: 0xffffff },
    crest: { bg: '#e8a020', fg: '#8a1e12', rim: '#fff4dc' },
    attackDir: 1,
  },
  away: {
    id: 'blacklotus',
    name: 'BLACK LOTUS FC',
    short: 'BLF',
    city: 'Lotus Harbour',
    kit: { shirt: 0x141a30, trim: 0xc9a227, shorts: 0x0c1122, socks: 0x141a30, number: 0xf0d060 },
    keeper: { shirt: 0xb8412f, trim: 0xffd9c2, shorts: 0x5c1b12, socks: 0xb8412f, number: 0xffffff },
    crest: { bg: '#141a30', fg: '#c9a227', rim: '#e8e6df' },
    attackDir: -1,
  },
};

export const MATCH = {
  // Two halves, each squeezed from 45 match minutes into this many real seconds.
  halfRealSeconds: 150,
  halfGameMinutes: 45,
  minutesAtStart: 0,
  halftimeBreakSeconds: 6,
  goalCelebrationSeconds: 5.5,
  kickoffDelaySeconds: 1.6,
  outOfPlaySeconds: 1.4,
};

export const PHYSICS = {
  gravity: 9.81,
  ballRadius: 0.11,
  ballMass: 0.43,
  groundRestitution: 0.58,
  wallRestitution: 0.55,
  rollingFriction: 0.55,
  airDrag: 0.055,
  magnus: 0.0016,
  playerRadius: 0.42,
  maxSpeed: 7.4,
  sprintSpeed: 9.6,
};

export const CAMERA = {
  // Broadcast wide: both goals in frame, stands behind.
  base: { x: 0, y: 33, z: 84 },
  target: { x: 0, y: 0, z: -1 },
  fov: 44,
  followX: 0.24, // fraction of ball x the camera pans toward
  followZ: 0.1,
  minHeight: 12,
  maxHeight: 90,
};

export const COLORS = {
  sky: 0x8ec5e8,
  grass: 0x3f7d33,
  line: 0xf4f6ef,
  standHome: 0xe8a020,
  standAway: 0x141a30,
  neutral: 0x8b8f98,
};

export const FORMATION = {
  // Normalised x (0 = own goal line, 1 = opponent goal line) and z (-1..1 across).
  gk: { x: 0.04, z: 0 },
  outfield: [
    { role: 'DF', x: 0.2, z: -0.62 },
    { role: 'DF', x: 0.16, z: -0.22 },
    { role: 'DF', x: 0.16, z: 0.22 },
    { role: 'DF', x: 0.2, z: 0.62 },
    { role: 'MF', x: 0.42, z: -0.5 },
    { role: 'MF', x: 0.38, z: 0 },
    { role: 'MF', x: 0.42, z: 0.5 },
    { role: 'FW', x: 0.65, z: -0.42 },
    { role: 'FW', x: 0.7, z: 0 },
    { role: 'FW', x: 0.65, z: 0.42 },
  ],
};

export const SQUADS = {
  home: [
    'Lian Wei', 'Bao Shan', 'Tie Hu', 'Mei Qiao', 'Han Po', 'Jin Tao',
    'Shu Lan', 'Kang Min', 'Yan Bo', 'Luo Feng', 'He Ping',
  ],
  away: [
    'Dara Voss', 'Emil Kart', 'Noor Halim', 'Pavel Orin', 'Ivo Marek', 'Sami Rukh',
    'Tomas Eder', 'Jun Park', 'Ari Sand', 'Kel Nara', 'Bram Osei',
  ],
};
