// The match engine: phases (title, kickoff, play, goal celebration, restarts,
// full time), player movement, dribbling, passing, charged shooting, tackling,
// goalkeeping, restarts and the clock. Rendering and input live elsewhere;
// this module only moves the world forward one fixed step at a time.

import { BALL, MATCH, PITCH, PLAYER } from './config.js';
import { isGoal, makeBall, placeBallAtCentre, stepBall, strikeBall } from './ball.js';
import { buildSquads, goalkeeperOf, resetToFormation, teamPlayers } from './teams.js';
import { aiControl, bestPassTarget, goalkeeperSave, nearestOutfield, tacticalTarget, targetGoal } from './ai.js';

export const PHASE_TITLE = 'title';
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_RESTART = 'restart';
export const PHASE_FULLTIME = 'fulltime';

export function createMatch(rng, demo = false) {
  const players = buildSquads(rng);
  const state = {
    rng,
    demo,
    players,
    ball: makeBall(),
    score: [0, 0],
    clock: 0,
    phase: PHASE_TITLE,
    phaseTimer: 0,
    kickoffTeam: 0,
    lastScorer: -1,
    restart: null, // { kind: 'throw'|'corner'|'goalkick', team, x, y }
    controlled: [null, null],
    switchTimer: [0, 0],
    charge: [0, 0],
    wasShootHeld: [false, false],
    keeperHold: [0, 0],
    brains: [
      { passTimer: 0, shootTimer: 0 },
      { passTimer: 0, shootTimer: 0 },
    ],
    stats: { shots: [0, 0], possession: [0, 0] },
    events: [], // sound/visual cues for the frame: 'kick', 'goal', 'whistle', ...
    excitement: 0.15,
    dt: 0,
  };
  state.controlled = [nearestOutfield(players, 0, state.ball), nearestOutfield(players, 1, state.ball)];
  return state;
}

/** Begin (or restart) a match: score and clock cleared, home side kicks off. */
export function startMatch(state) {
  state.score = [0, 0];
  state.clock = 0;
  state.stats = { shots: [0, 0], possession: [0, 0] };
  state.kickoffTeam = 0;
  setupKickoff(state, 0);
}

function setupKickoff(state, team) {
  resetToFormation(state.players);
  placeBallAtCentre(state.ball);
  const taker = nearestOutfield(state.players, team, state.ball);
  state.ball.owner = taker;
  state.ball.lastTouch = team;
  state.controlled[team] = taker;
  state.phase = PHASE_KICKOFF;
  state.phaseTimer = MATCH.kickoffFreeze;
}

function movePlayer(player, dirX, dirY, speed, dt) {
  const length = Math.hypot(dirX, dirY);
  let wantX = 0;
  let wantY = 0;
  if (length > 0.01) {
    wantX = (dirX / length) * speed;
    wantY = (dirY / length) * speed;
    player.faceX = dirX / length;
    player.faceY = dirY / length;
  }
  const step = PLAYER.accel * dt;
  player.vx += Math.max(-step, Math.min(step, wantX - player.vx));
  player.vy += Math.max(-step, Math.min(step, wantY - player.vy));
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = Math.min(PITCH.right - 10, Math.max(PITCH.left + 10, player.x));
  player.y = Math.min(PITCH.bottom - 10, Math.max(PITCH.top + 10, player.y));
}

/** Keep players from standing inside each other. */
function separatePlayers(players) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER.radius * 1.7;
      if (dist > 0 && dist < min) {
        const push = ((min - dist) / 2) * 0.6;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

function updateControlled(state, team) {
  const ball = state.ball;
  if (ball.owner && ball.owner.team === team) {
    state.controlled[team] = ball.owner;
    return;
  }
  state.switchTimer[team] -= state.dt;
  const nearest = nearestOutfield(state.players, team, ball);
  if (nearest && nearest !== state.controlled[team] && state.switchTimer[team] <= 0) {
    state.controlled[team] = nearest;
    state.switchTimer[team] = PLAYER.controlSwitchCooldown;
  }
}

function doPass(state, team) {
  const passer = state.ball.owner;
  if (!passer || passer.team !== team) return;
  const target = bestPassTarget(state, passer);
  if (!target) return;
  const lead = 0.32;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  strikeBall(state.ball, tx - passer.x, ty - passer.y, BALL.passSpeed, 0);
  state.ball.lastTouch = team;
  state.controlled[team] = target; // the human follows the receiver
  state.switchTimer[team] = 0.5;
  state.events.push('kick');
}

function doShoot(state, team, control, power) {
  const shooter = state.ball.owner;
  if (!shooter || shooter.team !== team) return;
  const goal = targetGoal(team);
  let aimX = goal.x;
  let aimY = goal.y;
  if (control.mouseAiming) {
    aimX = control.aimX;
    aimY = control.aimY;
  } else if (control.aimX || control.aimY) {
    aimX = control.aimX;
    aimY = control.aimY;
  }
  const speed = BALL.shotMinSpeed + (BALL.shotMaxSpeed - BALL.shotMinSpeed) * power;
  strikeBall(state.ball, aimX - shooter.x, aimY - shooter.y, speed, 90 + power * 300);
  state.ball.lastTouch = team;
  state.stats.shots[team] += 1;
  state.events.push('kick');
}

function doTackle(state, team) {
  const tackler = state.controlled[team];
  const carrier = state.ball.owner;
  if (!tackler || !carrier || carrier.team === team) return;
  if (tackler.tackleTimer > 0 || tackler.stunTimer > 0) return;
  tackler.tackleTimer = PLAYER.tackleCooldown;
  const reach = Math.hypot(carrier.x - tackler.x, carrier.y - tackler.y);
  state.events.push('tackle');
  // Reach is measured to the carrier; the ball rides up to ~28px ahead of
  // a sprinting carrier (see ball.js knock-ahead), so allow for that.
  if (reach > PLAYER.tackleRange + BALL.dribbleOffset + 12) {
    tackler.stunTimer = 0.3; // lunged at air
    return;
  }
  if (state.rng() < 0.66 * tackler.reaction) {
    // Won it: the ball squirts loose toward the tackler's side.
    state.ball.owner = null;
    state.ball.vx = tackler.faceX * 120;
    state.ball.vy = tackler.faceY * 120;
    state.ball.looseTimer = 0.12;
    state.ball.lastTouch = team;
    carrier.stunTimer = 0.45;
  } else {
    tackler.stunTimer = 0.4; // rode the challenge, tackler is on the floor
  }
}

function updateKeeperDistribution(state, team, dt) {
  const keeper = goalkeeperOf(state.players, team);
  if (!keeper || state.ball.owner !== keeper) {
    state.keeperHold[team] = 0;
    return;
  }
  state.keeperHold[team] += dt;
  if (state.keeperHold[team] > 0.9) {
    // Punt it long toward the far midfielder rather than dithering.
    const mates = teamPlayers(state.players, team).filter((p) => p.role === 'MF' || p.role === 'FW');
    const target = mates[Math.floor(state.rng() * mates.length)];
    strikeBall(state.ball, target.x - keeper.x, target.y - keeper.y, 640, 260);
    state.ball.lastTouch = team;
    state.keeperHold[team] = 0;
    state.events.push('kick');
  }
}

function beginRestart(state, kind, team, x, y) {
  state.phase = PHASE_RESTART;
  state.phaseTimer = MATCH.restartFreeze;
  state.restart = { kind, team, x, y };
  state.ball.owner = null;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.x = x;
  state.ball.y = y;
  state.ball.z = 0;
  state.ball.vz = 0;
}

function applyRestart(state) {
  const { kind, team, x, y } = state.restart;
  if (kind === 'goalkick') {
    const keeper = goalkeeperOf(state.players, team);
    keeper.x = x;
    keeper.y = y;
    state.ball.owner = keeper;
  } else {
    const taker = nearestOutfield(state.players, team, { x, y });
    taker.x = Math.min(PITCH.right - 12, Math.max(PITCH.left + 12, x));
    taker.y = Math.min(PITCH.bottom - 12, Math.max(PITCH.top + 12, y));
    state.ball.owner = taker;
    state.controlled[team] = taker;
  }
  state.ball.lastTouch = team;
  state.restart = null;
  state.phase = PHASE_PLAY;
}

function checkBoundaries(state) {
  const ball = state.ball;
  if (ball.owner || state.phase !== PHASE_PLAY) return;
  const midY = (PITCH.top + PITCH.bottom) / 2;
  if (ball.y < PITCH.top - 4 || ball.y > PITCH.bottom + 4) {
    const team = 1 - ball.lastTouch;
    beginRestart(state, 'throw', team, Math.min(PITCH.right - 16, Math.max(PITCH.left + 16, ball.x)), ball.y < PITCH.top ? PITCH.top + 6 : PITCH.bottom - 6);
    state.events.push('whistle');
    return;
  }
  if (ball.x < PITCH.left - 4 || ball.x > PITCH.right + 4) {
    const overLeft = ball.x < PITCH.left;
    const defendingTeam = overLeft ? 0 : 1; // team whose goal line it crossed (home defends left first half logic)
    const attackingTeam = 1 - defendingTeam;
    void midY;
    if (ball.lastTouch === attackingTeam) {
      // Attacker put it out: goal kick for the defenders.
      const gx = overLeft ? PITCH.left + PITCH.sixDepth : PITCH.right - PITCH.sixDepth;
      beginRestart(state, 'goalkick', defendingTeam, gx, midY);
    } else {
      // Defender put it out: corner for the attackers.
      const cx = overLeft ? PITCH.left + 10 : PITCH.right - 10;
      const cy = ball.y < midY ? PITCH.top + 10 : PITCH.bottom - 10;
      beginRestart(state, 'corner', attackingTeam, cx, cy);
    }
    state.events.push('whistle');
  }
}

function onGoal(state, side) {
  // Ball in the left goal means the team attacking right (team 0) scored.
  const scorer = side === 'left' ? 0 : 1;
  state.score[scorer] += 1;
  state.lastScorer = scorer;
  state.phase = PHASE_GOAL;
  state.phaseTimer = MATCH.goalCelebrate;
  state.ball.owner = null;
  for (const player of state.players) {
    if (player.team === scorer) player.celebrateTimer = MATCH.goalCelebrate;
  }
  state.events.push('goal', 'whistle');
}

/**
 * Advance the match one fixed step. `controls` holds one control object per
 * team (see ai.js / main.js for the shape); in demo mode both come from AI.
 */
export function stepMatch(state, controls, dt) {
  state.dt = dt;
  state.events.length = 0;
  const { players, ball } = state;

  for (const player of players) {
    player.tackleTimer = Math.max(0, player.tackleTimer - dt);
    player.stunTimer = Math.max(0, player.stunTimer - dt);
    player.celebrateTimer = Math.max(0, player.celebrateTimer - dt);
    player.diveTimer = Math.max(0, player.diveTimer - dt);
  }

  if (state.phase === PHASE_TITLE || state.phase === PHASE_FULLTIME) {
    // Idle motion only: players hold their spots, winners bounce.
    for (const player of players) movePlayer(player, 0, 0, 0, dt);
    stepBall(ball, dt);
    state.excitement = Math.max(0.12, state.excitement - dt * 0.2);
    return;
  }

  if (state.phase === PHASE_KICKOFF || state.phase === PHASE_GOAL || state.phase === PHASE_RESTART) {
    state.phaseTimer -= dt;
    // Everyone drifts back toward their shape while play is stopped.
    for (const player of players) {
      const target = state.phase === PHASE_GOAL && player.team === state.lastScorer
        ? { x: player.x, y: player.y }
        : tacticalTarget(player, state);
      const dx = target.x - player.x;
      const dy = target.y - player.y;
      if (Math.hypot(dx, dy) > 6) movePlayer(player, dx, dy, PLAYER.walkSpeed * 0.7, dt);
      else movePlayer(player, 0, 0, 0, dt);
    }
    stepBall(ball, dt);
    if (state.phaseTimer <= 0) {
      if (state.phase === PHASE_KICKOFF) state.phase = PHASE_PLAY;
      else if (state.phase === PHASE_GOAL) setupKickoff(state, 1 - state.lastScorer);
      else applyRestart(state);
    }
    state.excitement = state.phase === PHASE_GOAL ? 1 : Math.max(0.15, state.excitement - dt * 0.3);
    return;
  }

  // ---- live play ----
  state.clock += dt;
  if (ball.owner) state.stats.possession[ball.owner.team] += dt;
  if (state.clock >= MATCH.lengthSeconds) {
    state.phase = PHASE_FULLTIME;
    state.events.push('fulltime');
    const winner = state.score[0] === state.score[1] ? -1 : state.score[0] > state.score[1] ? 0 : 1;
    for (const player of players) if (player.team === winner) player.celebrateTimer = 999;
    return;
  }

  updateControlled(state, 0);
  updateControlled(state, 1);

  // Shooting charge: hold to fill the power bar, release to fire.
  for (let team = 0; team < 2; team += 1) {
    const control = controls[team];
    if (control.shootPower == null && control.shootHeld) {
      state.charge[team] = Math.min(1, state.charge[team] + dt / 0.65);
    } else if (control.shootPower == null && state.wasShootHeld[team] && state.charge[team] > 0.05) {
      control.shootPower = 0.3 + 0.7 * state.charge[team];
      state.charge[team] = 0;
    } else if (!control.shootHeld) {
      state.charge[team] = 0;
    }
    state.wasShootHeld[team] = Boolean(control.shootHeld);
  }

  for (let team = 0; team < 2; team += 1) {
    const control = controls[team];
    if (control.pass) doPass(state, team);
    if (control.shootPower != null) doShoot(state, team, control, control.shootPower);
    if (control.tackle) doTackle(state, team);
  }

  for (const player of players) {
    const isControlled = state.controlled[player.team] === player;
    if (player.stunTimer > 0) {
      movePlayer(player, 0, 0, 0, dt);
      continue;
    }
    if (isControlled) {
      const control = controls[player.team];
      const sprinting = control.sprint && player.stamina > 1;
      if (sprinting && (control.dirX || control.dirY)) player.stamina = Math.max(0, player.stamina - 26 * dt);
      else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
      const speed = (sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed + 34) * player.speedFactor;
      movePlayer(player, control.dirX, control.dirY, speed, dt);
    } else if (player.diveTimer > 0) {
      movePlayer(player, 0, player.diveDir, 330, dt); // the keeper's dive
    } else {
      player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
      const target = tacticalTarget(player, state);
      const dx = target.x - player.x;
      const dy = target.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 8) movePlayer(player, dx, dy, PLAYER.walkSpeed * player.speedFactor * (dist > 120 ? 1.25 : 0.9), dt);
      else movePlayer(player, 0, 0, 0, dt);
    }
  }
  separatePlayers(players);

  // Goalkeeper saves against a free ball flying at his goal.
  for (let team = 0; team < 2; team += 1) {
    if (!ball.owner && goalkeeperSave(state, team)) {
      ball.vx = -ball.vx * 0.35 + (state.rng() * 120 - 60);
      ball.vy = (state.rng() * 260 - 130) + (ball.y < (PITCH.top + PITCH.bottom) / 2 ? -60 : 60);
      ball.looseTimer = 0.1;
      ball.lastTouch = team;
      state.events.push('save');
    }
  }

  const ballEvent = stepBall(ball, dt);
  if (ballEvent) state.events.push(ballEvent);

  // Pickups: a free ball reaching a player's feet becomes theirs.
  if (!ball.owner && ball.looseTimer <= 0) {
    ball.looseTimer = Math.max(0, ball.looseTimer - dt);
    let taker = null;
    let best = Infinity;
    for (const player of players) {
      const d = Math.hypot(player.x - ball.x, player.y - ball.y);
      if (d < BALL.pickupRange + 4 && d < best && ball.z < 40) {
        best = d;
        taker = player;
      }
    }
    if (taker) {
      ball.owner = taker;
      ball.lastTouch = taker.team;
    }
  } else {
    ball.looseTimer = Math.max(0, ball.looseTimer - dt);
  }

  updateKeeperDistribution(state, 0, dt);
  updateKeeperDistribution(state, 1, dt);

  const goalSide = isGoal(ball);
  if (goalSide) onGoal(state, goalSide);
  else checkBoundaries(state);

  // Crowd excitement follows danger: ball near a goal, or a goal itself.
  const midY = (PITCH.top + PITCH.bottom) / 2;
  const danger = Math.max(
    1 - Math.abs(ball.x - PITCH.left) / 320,
    1 - Math.abs(ball.x - PITCH.right) / 320,
  ) * (1 - Math.abs(ball.y - midY) / 300);
  state.excitement += ((0.18 + Math.max(0, danger) * 0.6) - state.excitement) * dt * 2;
}

/** Build the computer's controls for a team (used for Tide, and for Ember in demo/shots). */
export function aiControlsFor(state, team) {
  return aiControl(state, team, state.brains[team], state.rng);
}

/** Format the match clock as M:SS. */
export function clockText(state) {
  const total = Math.min(MATCH.lengthSeconds, Math.floor(state.clock));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
