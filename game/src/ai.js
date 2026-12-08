// Team brains: where each player wants to be (shape, pressing, runs) and
// what the computer-controlled side does with the ball — dribble at space,
// pass when pressed, shoot when the goal opens up, dive when it must.

import { PITCH, PLAYER, TEAMS } from './config.js';
import { goalkeeperOf, teamPlayers } from './teams.js';

export function attackDir(teamIndex) {
  return TEAMS[teamIndex].attacksRight ? 1 : -1;
}

/** The goal a team attacks: a point just inside the far goal line. */
export function targetGoal(teamIndex) {
  const midY = (PITCH.top + PITCH.bottom) / 2;
  return attackDir(teamIndex) > 0
    ? { x: PITCH.right + 8, y: midY }
    : { x: PITCH.left - 8, y: midY };
}

/** The goal a team defends. */
export function ownGoal(teamIndex) {
  const midY = (PITCH.top + PITCH.bottom) / 2;
  return attackDir(teamIndex) > 0
    ? { x: PITCH.left, y: midY }
    : { x: PITCH.right, y: midY };
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The outfield player of a team nearest to a point (goalkeepers stay home). */
export function nearestOutfield(players, teamIndex, point) {
  let best = null;
  let bestDist = Infinity;
  for (const player of teamPlayers(players, teamIndex)) {
    if (player.role === 'GK') continue;
    const d = dist(player, point);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}

/**
 * Where a non-controlled player should head this frame: formation shape that
 * leans toward the ball, pushes up in possession, drops and squeezes without
 * it, and a goalkeeper who guards his line and narrows the angle.
 */
export function tacticalTarget(player, state) {
  const { ball, players } = state;
  const dir = attackDir(player.team);
  const width = PITCH.right - PITCH.left;

  if (player.role === 'GK') {
    const goal = ownGoal(player.team);
    // Track the ball's lane, but never wander outside the six-yard span.
    const clampedY = Math.min(
      goal.y + PITCH.sixHalf - 14,
      Math.max(goal.y - PITCH.sixHalf + 14, ball.y),
    );
    // Step out a little when the ball is far away, rush a loose ball close in.
    const ballDist = Math.abs(ball.x - goal.x);
    const out = ballDist > width * 0.55 ? 30 : 15;
    return { x: goal.x + dir * out, y: clampedY };
  }

  // Formation spot shifted by how far the ball has travelled toward the
  // opponent, plus a lean toward the ball's lane.
  const ballProgress = (ball.x - PITCH.left) / width; // 0 at left line, 1 at right
  const push = (dir > 0 ? ballProgress - 0.5 : 0.5 - ballProgress) * width * 0.34;
  let tx = player.homeX + push;
  let ty = player.homeY + (ball.y - player.homeY) * 0.22;

  const weHaveBall = ball.owner && ball.owner.team === player.team;
  const theyHaveBall = ball.owner && ball.owner.team !== player.team;

  if (weHaveBall && ball.owner !== player) {
    if (player.role === 'FW') {
      // Make a run beyond the ball, into the channel the carrier can find.
      tx = ball.x + dir * 150;
      ty = ball.y + (player.homeY > ball.y ? 92 : -92);
    } else if (player.role === 'MF') {
      tx = ball.x - dir * 84; // offer the safe pass backwards
      ty = ball.y + (player.slot % 2 === 0 ? 66 : -66);
    } else {
      tx = Math.min(tx, ball.x - dir * 30); // defenders hold a line behind play
    }
  }
  if (theyHaveBall) {
    // Squeeze toward our own goal and toward the carrier's lane.
    const goal = ownGoal(player.team);
    tx = player.homeX + (goal.x - player.homeX) * 0.24 + (ball.x - player.homeX) * 0.12;
    ty = player.homeY + (ball.owner.y - player.homeY) * 0.34;
  }
  if (!ball.owner && state.phase === 'play') {
    // Loose ball: the second-nearest man steps toward it as cover.
    const nearest = nearestOutfield(players, player.team, ball);
    if (nearest && nearest !== player && dist(player, ball) < 190) {
      tx = (player.x + ball.x) / 2;
      ty = (player.y + ball.y) / 2;
    }
  }
  return {
    x: Math.min(PITCH.right - 14, Math.max(PITCH.left + 14, tx)),
    y: Math.min(PITCH.bottom - 14, Math.max(PITCH.top + 14, ty)),
  };
}

/** Pick the pass: the teammate most open in the direction of attack. */
export function bestPassTarget(state, passer) {
  const dir = attackDir(passer.team);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teamPlayers(state.players, passer.team)) {
    if (mate === passer || mate.role === 'GK') continue;
    const forward = (mate.x - passer.x) * dir;
    const lane = Math.abs(mate.y - passer.y);
    // Nearest opponent to the receiver: a crowded receiver is a bad pass.
    let cover = Infinity;
    for (const foe of teamPlayers(state.players, 1 - passer.team)) {
      cover = Math.min(cover, dist(foe, mate));
    }
    const score = forward * 1.4 - lane * 0.35 + cover * 0.9 - dist(passer, mate) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * The computer's control for one team this step: a direction to run, whether
 * to sprint, and at most one action (pass, shoot with a power, or tackle).
 * `brain` carries the team's decision timers between steps.
 */
export function aiControl(state, teamIndex, brain, rng) {
  const control = { dirX: 0, dirY: 0, sprint: false, pass: false, shootPower: null, tackle: false, aimX: 0, aimY: 0 };
  const me = state.controlled[teamIndex];
  if (!me || state.phase !== 'play') return control;
  const ball = state.ball;
  const goal = targetGoal(teamIndex);
  brain.passTimer -= state.dt;
  brain.shootTimer -= state.dt;

  const runAt = (point, sprint) => {
    const dx = point.x - me.x;
    const dy = point.y - me.y;
    const length = Math.hypot(dx, dy) || 1;
    control.dirX = dx / length;
    control.dirY = dy / length;
    control.sprint = sprint && length > 26;
  };

  if (ball.owner === me) {
    // With the ball: drive at the goal, veering away from the nearest foe.
    let tx = goal.x;
    let ty = goal.y + (me.slot % 2 === 0 ? -18 : 18);
    let nearestFoe = null;
    let foeDist = Infinity;
    for (const foe of teamPlayers(state.players, 1 - teamIndex)) {
      const d = dist(foe, me);
      if (d < foeDist) {
        foeDist = d;
        nearestFoe = foe;
      }
    }
    if (nearestFoe && foeDist < 74) ty += me.y < nearestFoe.y ? -64 : 64;
    runAt({ x: tx, y: ty }, foeDist > 90);

    const goalDist = dist(me, goal);
    const underPressure = foeDist < 58;
    // Placement beats power: aim for the corner away from the keeper.
    const keeper = goalkeeperOf(state.players, 1 - teamIndex);
    const farSide = keeper && keeper.y > goal.y ? -1 : 1;
    if (goalDist < 235 && brain.shootTimer <= 0) {
      control.shootPower = 0.55 + rng() * 0.4;
      control.aimX = goal.x;
      control.aimY = goal.y + farSide * (30 + rng() * 22);
      brain.shootTimer = 1.4;
    } else if (underPressure && brain.passTimer <= 0 && rng() < 0.75) {
      control.pass = true;
      brain.passTimer = 1.1;
    } else if (goalDist < 330 && brain.shootTimer <= 0 && rng() < 0.012) {
      control.shootPower = 0.8; // the odd long-range effort keeps keepers honest
      control.aimX = goal.x;
      control.aimY = goal.y + farSide * (24 + rng() * 30);
      brain.shootTimer = 2.2;
    }
    return control;
  }

  if (ball.owner && ball.owner.team === teamIndex) {
    // A teammate has it: take up the tactical support spot.
    const target = tacticalTarget(me, state);
    runAt(target, dist(me, target) > 130);
    return control;
  }

  if (ball.owner) {
    // Their ball: hunt it down and tackle when close enough to reach.
    const carrier = ball.owner;
    runAt({ x: carrier.x + carrier.vx * 0.12, y: carrier.y + carrier.vy * 0.12 }, true);
    if (dist(me, carrier) < PLAYER.tackleRange + 6 && me.tackleTimer <= 0) control.tackle = true;
    return control;
  }

  // Loose ball: get there first, or hold shape if a teammate is closer.
  const mine = nearestOutfield(state.players, teamIndex, ball) === me;
  if (mine) runAt(ball, true);
  else runAt(tacticalTarget(me, state), false);
  return control;
}

/**
 * Goalkeeper reactions, run inside the match step: when a shot is flying at
 * his goal and close, the keeper dives across his line toward its path.
 * Returns true when he gets a hand to it (the caller deflects the ball).
 */
export function goalkeeperSave(state, teamIndex) {
  const keeper = goalkeeperOf(state.players, teamIndex);
  const ball = state.ball;
  if (!keeper || ball.owner) return false;
  const goal = ownGoal(teamIndex);
  const flyingAtGoal = Math.sign(ball.vx) === -attackDir(teamIndex) || ball.vx === 0;
  const close = Math.abs(ball.x - goal.x) < 120 && Math.abs(ball.y - goal.y) < PITCH.goalHalf + 42;
  if (!flyingAtGoal || !close || ball.z > 58) return false;
  keeper.diveTimer = 0.42;
  keeper.diveDir = ball.y >= keeper.y ? 1 : -1;
  const reach = 30 * keeper.reaction + ball.z * 0.12;
  return Math.abs(ball.y - keeper.y) < reach && Math.abs(ball.x - keeper.x) < 26;
}
