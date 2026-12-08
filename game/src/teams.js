// Team building: formations mirrored for the two sides, shirt numbers and
// the small per-player differences (pace, reactions) that make a match feel
// alive instead of robotic.

import { FORMATION, PITCH, PLAYER, TEAMS } from './config.js';

const NUMBERS = [1, 4, 5, 8, 9];

/** Pitch-space home spot for a formation entry of the team attacking `dir`. */
export function formationSpot(entry, dir) {
  const width = PITCH.right - PITCH.left;
  const height = PITCH.bottom - PITCH.top;
  const x = dir > 0 ? PITCH.left + entry.x * width : PITCH.right - entry.x * width;
  return { x, y: PITCH.top + entry.y * height };
}

function makePlayer(teamIndex, entry, slot, rng) {
  const team = TEAMS[teamIndex];
  const dir = team.attacksRight ? 1 : -1;
  const spot = formationSpot(entry, dir);
  return {
    team: teamIndex,
    slot,
    role: entry.role,
    number: NUMBERS[slot],
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    homeX: spot.x,
    homeY: spot.y,
    faceX: dir,
    faceY: 0,
    stamina: PLAYER.staminaMax,
    speedFactor: 0.92 + rng() * 0.16, // each player a touch quicker or slower
    reaction: 0.85 + rng() * 0.3, // goalkeepers and tacklers differ a little
    tackleTimer: 0,
    stunTimer: 0, // brief helplessness after being tackled
    celebrateTimer: 0,
    diveTimer: 0, // goalkeeper dive animation window
    diveDir: 0,
  };
}

/** Both squads, ten players, in formation order (home team first). */
export function buildSquads(rng) {
  const players = [];
  for (let teamIndex = 0; teamIndex < 2; teamIndex += 1) {
    FORMATION.forEach((entry, slot) => players.push(makePlayer(teamIndex, entry, slot, rng)));
  }
  return players;
}

/** Send every player back to their formation spot for a kickoff. */
export function resetToFormation(players) {
  for (const player of players) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.stamina = PLAYER.staminaMax;
    player.tackleTimer = 0;
    player.stunTimer = 0;
    player.diveTimer = 0;
    const dir = TEAMS[player.team].attacksRight ? 1 : -1;
    player.faceX = dir;
    player.faceY = 0;
  }
}

export function teamPlayers(players, teamIndex) {
  return players.filter((player) => player.team === teamIndex);
}

export function goalkeeperOf(players, teamIndex) {
  return players.find((player) => player.team === teamIndex && player.role === 'GK');
}
