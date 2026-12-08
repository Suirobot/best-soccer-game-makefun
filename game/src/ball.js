// The ball: position, velocity and height. A struck ball rises (z) and falls
// back under gravity; while rolling it loses speed to friction, and a carrier
// dribbles it just ahead of their boots.

import { BALL, PITCH } from './config.js';

export function makeBall() {
  return {
    x: (PITCH.left + PITCH.right) / 2,
    y: (PITCH.top + PITCH.bottom) / 2,
    vx: 0,
    vy: 0,
    z: 0, // height above the turf, for rising shots and bouncing balls
    vz: 0,
    owner: null, // the player dribbling it, or null while it travels free
    lastTouch: 0, // team index that last played it (throw-ins, corners)
    looseTimer: 0, // brief window after a kick when nobody may pick it up
  };
}

export function placeBallAtCentre(ball) {
  ball.x = (PITCH.left + PITCH.right) / 2;
  ball.y = (PITCH.top + PITCH.bottom) / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.looseTimer = 0;
}

/** Kick the ball from its owner (or its resting place) with a direction and speed. */
export function strikeBall(ball, dirX, dirY, speed, lift) {
  const length = Math.hypot(dirX, dirY) || 1;
  ball.vx = (dirX / length) * speed;
  ball.vy = (dirY / length) * speed;
  ball.vz = lift;
  ball.owner = null;
  ball.looseTimer = 0.18;
}

/** Advance the free ball one step; returns 'post' when it rattles the woodwork. */
export function stepBall(ball, dt) {
  if (ball.owner) {
    // Dribbling: the ball rides ahead of the carrier's boots, and the
    // faster they run the further it knocks ahead of them — sprinting is
    // quicker but looser, so a defender's tackle reaches it more easily.
    const owner = ball.owner;
    const pace = Math.hypot(owner.vx, owner.vy);
    const offset = BALL.dribbleOffset + pace * 0.05;
    ball.x = owner.x + owner.faceX * offset;
    ball.y = owner.y + owner.faceY * offset;
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    ball.z = 0;
    ball.vz = 0;
    return null;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const keep = Math.pow(BALL.friction, dt);
  ball.vx *= keep;
  ball.vy *= keep;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= 1500 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 130 ? -ball.vz * 0.42 : 0; // a small bounce
      if (ball.vz !== 0) return 'bounce';
    }
  }
  // Goal posts: two hard points at each mouth. A ball clipping one deflects.
  const midY = (PITCH.top + PITCH.bottom) / 2;
  for (const gx of [PITCH.left, PITCH.right]) {
    for (const gy of [midY - PITCH.goalHalf, midY + PITCH.goalHalf]) {
      const dx = ball.x - gx;
      const dy = ball.y - gy;
      const dist = Math.hypot(dx, dy);
      if (dist > 0 && dist < BALL.radius + 4 && ball.z < 46) {
        const nx = dx / dist;
        const ny = dy / dist;
        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.72;
        ball.vy *= 0.72;
        ball.x = gx + nx * (BALL.radius + 5);
        ball.y = gy + ny * (BALL.radius + 5);
        return 'post';
      }
    }
  }
  return null;
}

/** True when the ball has crossed a goal line inside the mouth and under the bar. */
export function isGoal(ball) {
  const midY = (PITCH.top + PITCH.bottom) / 2;
  if (Math.abs(ball.y - midY) > PITCH.goalHalf || ball.z > 52) return false;
  if (ball.x < PITCH.left - 6) return 'left';
  if (ball.x > PITCH.right + 6) return 'right';
  return false;
}
