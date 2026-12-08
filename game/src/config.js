// Pocket Derby — shared tuning: canvas, pitch geometry, teams and match rules.
// Every other module reads its numbers from here so the game stays consistent.

export const VIEW = { width: 1280, height: 800 };

// The pitch sits inside a ring of stands; all play happens inside PITCH.
export const PITCH = {
  left: 96,
  top: 118,
  right: 1184,
  bottom: 682,
  goalDepth: 26, // how far each goal box sticks out beyond the goal line
  goalHalf: 62, // half the goal mouth, in pitch pixels
  boxDepth: 128, // penalty box depth from each goal line
  boxHalf: 168, // penalty box half height
  sixDepth: 48,
  sixHalf: 84,
  spotDist: 88, // penalty spot distance from the goal line
  centreRadius: 74,
  cornerRadius: 16,
};

export const MATCH = {
  lengthSeconds: 180, // one three-minute match, then full time
  kickoffFreeze: 1.6, // seconds of "get ready" after each kickoff
  goalCelebrate: 3.2, // seconds the crowd and scorer celebrate a goal
  restartFreeze: 1.1, // throw-ins, corners and goal kicks pause this long
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 148,
  sprintSpeed: 228,
  accel: 1500,
  staminaMax: 100,
  staminaDrain: 26, // per second while sprinting
  staminaRegen: 15, // per second while not sprinting
  tackleRange: 30,
  tackleCooldown: 0.9,
  controlSwitchCooldown: 0.35,
};

export const BALL = {
  radius: 8,
  friction: 0.42, // fraction of speed kept after one second of rolling
  dribbleOffset: 17, // how far ahead of the carrier the ball sits
  passSpeed: 520,
  shotMinSpeed: 430,
  shotMaxSpeed: 860,
  pickupRange: 20,
};

export const TEAMS = [
  {
    id: 'ember',
    name: 'EMBER',
    fullName: 'Ember FC',
    kit: '#e33f2f',
    kitDark: '#a8231a',
    shorts: '#ffffff',
    socks: '#e33f2f',
    skin: '#f2c79b',
    attacksRight: true,
  },
  {
    id: 'tide',
    name: 'TIDE',
    fullName: 'Tide FC',
    kit: '#2f6fe3',
    kitDark: '#1a46a8',
    shorts: '#10243f',
    socks: '#2f6fe3',
    skin: '#c98d5f',
    attacksRight: false,
  },
];

// Formation spots as fractions of the pitch (x from own goal line, y across),
// one goalkeeper and four outfield players per side.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.3 },
  { role: 'DF', x: 0.24, y: 0.7 },
  { role: 'MF', x: 0.46, y: 0.5 },
  { role: 'FW', x: 0.66, y: 0.5 },
];

export const STEP = 1 / 60; // fixed simulation step, seconds
