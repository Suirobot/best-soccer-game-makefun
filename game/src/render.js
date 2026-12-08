// Pocket Derby rendering: striped pitch with full markings, two goals with
// nets, a living crowd in the stands, kit-clad players with numbers, a ball
// that casts a shadow as it rises, and the scoreboard, clock and banners the
// match engine calls for. Everything is drawn with canvas paths — no images.

import { PITCH, TEAMS, VIEW } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, PHASE_RESTART, PHASE_TITLE, clockText } from './match.js';
import { makeRandom } from './random.js';

const CROWD_COLOURS = ['#d94f3d', '#3d6ad9', '#e8c33a', '#e8e4da', '#3fae6a', '#8a5fd0', '#d97bb0', '#4a4f57'];
let crowd = null;
let confetti = [];

/** Pre-build the crowd: hundreds of fans in the ring of stands around the pitch. */
function buildCrowd() {
  const rng = makeRandom(20261207);
  crowd = [];
  const regions = [
    { x: 18, y: 14, w: VIEW.width - 36, h: PITCH.top - 40 }, // north stand
    { x: 18, y: PITCH.bottom + 26, w: VIEW.width - 36, h: VIEW.height - PITCH.bottom - 40 }, // south stand
    { x: 14, y: PITCH.top - 20, w: PITCH.left - 34, h: PITCH.bottom - PITCH.top + 40 }, // west
    { x: PITCH.right + 20, y: PITCH.top - 20, w: VIEW.width - PITCH.right - 34, h: PITCH.bottom - PITCH.top + 40 }, // east
  ];
  for (const region of regions) {
    const count = Math.floor((region.w * region.h) / 620);
    for (let i = 0; i < count; i += 1) {
      crowd.push({
        x: region.x + rng() * region.w,
        y: region.y + rng() * region.h,
        colour: CROWD_COLOURS[Math.floor(rng() * CROWD_COLOURS.length)],
        phase: rng() * Math.PI * 2,
        speed: 0.7 + rng() * 0.9,
      });
    }
  }
}

function drawCrowd(ctx, state, time) {
  if (!crowd) buildCrowd();
  const bounce = 1 + state.excitement * 5;
  ctx.fillStyle = '#23262d';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const fan of crowd) {
    const hop = Math.abs(Math.sin(time * 2.2 * fan.speed + fan.phase)) * bounce;
    ctx.fillStyle = fan.colour;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - hop, 3.1, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stand fascia boards with the game's own name.
  ctx.fillStyle = '#15171c';
  ctx.fillRect(0, PITCH.top - 34, VIEW.width, 22);
  ctx.fillRect(0, PITCH.bottom + 12, VIEW.width, 22);
  ctx.fillStyle = '#f5d90a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('P O C K E T   D E R B Y', VIEW.width / 2, PITCH.top - 19);
  ctx.fillText('P O C K E T   D E R B Y', VIEW.width / 2, PITCH.bottom + 27);
}

function drawPitch(ctx) {
  const { left, top, right, bottom } = PITCH;
  const width = right - left;
  // Mowing stripes along the length of the pitch.
  const stripes = 12;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#359544';
    ctx.fillRect(left + (width / stripes) * i, top, width / stripes + 1, bottom - top);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, width, bottom - top);
  const midX = (left + right) / 2;
  const midY = (top + bottom) / 2;
  ctx.beginPath();
  ctx.moveTo(midX, top);
  ctx.lineTo(midX, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(midX, midY, PITCH.centreRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(midX, midY, 4, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [-1, 1]) {
    const lineX = side < 0 ? left : right;
    const inward = -side; // direction into the pitch from this goal line
    // Penalty box and six-yard box.
    ctx.strokeRect(
      Math.min(lineX, lineX + inward * PITCH.boxDepth),
      midY - PITCH.boxHalf,
      PITCH.boxDepth,
      PITCH.boxHalf * 2,
    );
    ctx.strokeRect(
      Math.min(lineX, lineX + inward * PITCH.sixDepth),
      midY - PITCH.sixHalf,
      PITCH.sixDepth,
      PITCH.sixHalf * 2,
    );
    // Penalty spot and arc.
    ctx.beginPath();
    ctx.arc(lineX + inward * PITCH.spotDist, midY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    const arcCentre = lineX + inward * PITCH.spotDist;
    ctx.arc(arcCentre, midY, 62, side < 0 ? -0.93 : Math.PI - 0.93, side < 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [left, top, 0],
    [right, top, Math.PI / 2],
    [right, bottom, Math.PI],
    [left, bottom, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, PITCH.cornerRadius, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
  drawGoal(ctx, left, midY, -1);
  drawGoal(ctx, right, midY, 1);
}

function drawGoal(ctx, lineX, midY, outward) {
  const depth = PITCH.goalDepth;
  const x0 = Math.min(lineX, lineX + outward * depth);
  // Net: a pale box with a cross-hatch.
  ctx.fillStyle = 'rgba(240,244,248,0.85)';
  ctx.fillRect(x0, midY - PITCH.goalHalf, depth, PITCH.goalHalf * 2);
  ctx.strokeStyle = 'rgba(120,130,140,0.55)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x0 + (depth / 4) * i, midY - PITCH.goalHalf);
    ctx.lineTo(x0 + (depth / 4) * i, midY + PITCH.goalHalf);
    ctx.stroke();
  }
  for (let i = 1; i < 6; i += 1) {
    const y = midY - PITCH.goalHalf + (PITCH.goalHalf * 2 * i) / 6;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + depth, y);
    ctx.stroke();
  }
  // Posts and bar line.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(lineX - 3, midY - PITCH.goalHalf - 4, 6, 8);
  ctx.fillRect(lineX - 3, midY + PITCH.goalHalf - 4, 6, 8);
}

function drawPlayer(ctx, player, state, time) {
  const team = TEAMS[player.team];
  const bounce = player.celebrateTimer > 0 ? Math.abs(Math.sin(time * 9 + player.slot)) * 7 : 0;
  const dive = player.diveTimer > 0 ? player.diveDir * 9 : 0;
  const x = player.x;
  const y = player.y - bounce;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // The player you steer gets a bright ring and a stamina arc.
  if (state.controlled[player.team] === player && player.team === 0 && state.phase !== PHASE_TITLE) {
    ctx.strokeStyle = '#ffd83d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - 16, y + 22, 32, 5);
    ctx.fillStyle = player.stamina > 30 ? '#57e389' : '#e35757';
    ctx.fillRect(x - 16, y + 22, 32 * (player.stamina / 100), 5);
  }
  // Legs in socks, then shorts, then the shirted body.
  ctx.fillStyle = team.socks;
  const run = Math.min(6, Math.hypot(player.vx, player.vy) / 40);
  ctx.fillRect(x - 8, y + 6 + dive * 0.2, 6, 9 + run * 0.4);
  ctx.fillRect(x + 2, y + 6 - dive * 0.2, 6, 9 - run * 0.2);
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(x, y + 5, 10, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = player.role === 'GK' ? '#f5d90a' : team.kit;
  ctx.beginPath();
  ctx.arc(x, y, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = player.role === 'GK' ? '#c9a404' : team.kitDark;
  ctx.fillRect(x - 12.5, y - 3, 25, 5);
  // Head.
  ctx.fillStyle = team.skin;
  ctx.beginPath();
  ctx.arc(x + player.faceX * 3, y - 4 + dive * 0.3, 5.4, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(player.number), x, y + 7);
}

function drawBall(ctx, ball) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 7, 8 + ball.z * 0.05, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  const radius = 8 + ball.z * 0.06;
  const y = ball.y - ball.z * 0.55;
  ctx.fillStyle = '#f7f7f2';
  ctx.beginPath();
  ctx.arc(ball.x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#22252a';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#22252a';
  ctx.beginPath();
  ctx.arc(ball.x, y, radius * 0.34, 0, Math.PI * 2);
  ctx.fill();
  for (const angle of [0.4, 2.0, 3.6, 5.2]) {
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(angle) * radius * 0.72, y + Math.sin(angle) * radius * 0.72, radius * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function panel(ctx, x, y, w, h, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

function drawScoreboard(ctx, state) {
  const w = 430;
  const x = (VIEW.width - w) / 2;
  panel(ctx, x, 16, w, 62, 'rgba(14,16,20,0.88)');
  ctx.textAlign = 'center';
  // Team chips and names.
  for (const [i, team] of TEAMS.entries()) {
    const chipX = i === 0 ? x + 26 : x + w - 66;
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.roundRect(chipX, 30, 40, 34, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(team.name, chipX + 20, 52);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, VIEW.width / 2, 56);
  // Clock pill under the board.
  panel(ctx, VIEW.width / 2 - 44, 82, 88, 26, 'rgba(14,16,20,0.88)');
  ctx.fillStyle = '#ffd83d';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(clockText(state), VIEW.width / 2, 100);
}

function drawChargeBar(ctx, state) {
  const charge = state.charge[0];
  if (charge <= 0 || state.phase !== 'play') return;
  const shooter = state.ball.owner;
  if (!shooter || shooter.team !== 0) return;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(shooter.x - 22, shooter.y - 38, 44, 7);
  ctx.fillStyle = charge < 0.7 ? '#57e389' : '#e35757';
  ctx.fillRect(shooter.x - 22, shooter.y - 38, 44 * charge, 7);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POWER', shooter.x, shooter.y - 42);
}

function banner(ctx, title, subtitle, colour = '#ffffff') {
  panel(ctx, VIEW.width / 2 - 330, 300, 660, 150, 'rgba(10,12,16,0.72)');
  ctx.textAlign = 'center';
  ctx.fillStyle = colour;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, 372);
  if (subtitle) {
    ctx.fillStyle = '#e8e4da';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(subtitle, VIEW.width / 2, 414);
  }
}

function drawOverlays(ctx, state) {
  if (state.phase === PHASE_TITLE) {
    panel(ctx, VIEW.width / 2 - 360, 218, 720, 300, 'rgba(10,12,16,0.78)');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd83d';
    ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.fillText('POCKET DERBY', VIEW.width / 2, 306);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Five-a-side arcade football — Ember FC vs Tide FC', VIEW.width / 2, 348);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#cfd4dc';
    ctx.fillText('Move: WASD / arrows · Sprint: SHIFT (watch stamina)', VIEW.width / 2, 392);
    ctx.fillText('Pass: J · Shoot: hold K or mouse, release to fire · Tackle: L', VIEW.width / 2, 420);
    ctx.fillText('Three minutes. Most goals wins. The crowd is watching.', VIEW.width / 2, 448);
    ctx.fillStyle = '#57e389';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', VIEW.width / 2, 492);
  } else if (state.phase === PHASE_KICKOFF) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('KICK OFF', VIEW.width / 2, 250);
  } else if (state.phase === PHASE_GOAL) {
    const scorer = TEAMS[state.lastScorer];
    banner(ctx, 'GOAL!', `${scorer.fullName} score — ${state.score[0]} – ${state.score[1]}`, scorer.kit === '#e33f2f' ? '#ff7a6b' : '#7aa8ff');
    updateConfetti(ctx, state);
  } else if (state.phase === PHASE_RESTART && state.restart) {
    const label = { throw: 'THROW-IN', corner: 'CORNER', goalkick: 'GOAL KICK' }[state.restart.kind];
    const team = TEAMS[state.restart.team];
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${label} — ${team.name}`, VIEW.width / 2, 250);
  } else if (state.phase === PHASE_FULLTIME) {
    const [a, b] = state.score;
    const headline = a === b ? 'IT ENDS LEVEL' : `${TEAMS[a > b ? 0 : 1].fullName.toUpperCase()} WIN!`;
    panel(ctx, VIEW.width / 2 - 330, 262, 660, 226, 'rgba(10,12,16,0.82)');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd83d';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('FULL TIME', VIEW.width / 2, 322);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(headline, VIEW.width / 2, 366);
    const totalPossession = state.stats.possession[0] + state.stats.possession[1] || 1;
    const possA = Math.round((state.stats.possession[0] / totalPossession) * 100);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#cfd4dc';
    ctx.fillText(
      `Shots  ${state.stats.shots[0]} – ${state.stats.shots[1]}   ·   Possession  ${possA}% – ${100 - possA}%`,
      VIEW.width / 2,
      404,
    );
    ctx.fillStyle = '#57e389';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER FOR A REMATCH', VIEW.width / 2, 452);
  }
}

function updateConfetti(ctx, state) {
  if (confetti.length === 0 && state.phaseTimer > 2.4) {
    const rng = state.rng;
    for (let i = 0; i < 130; i += 1) {
      confetti.push({
        x: 140 + rng() * (VIEW.width - 280),
        y: 90 + rng() * 120,
        vx: (rng() - 0.5) * 60,
        vy: 40 + rng() * 110,
        colour: CROWD_COLOURS[Math.floor(rng() * CROWD_COLOURS.length)],
        size: 3 + rng() * 4,
      });
    }
  }
  confetti = confetti.filter((bit) => bit.y < VIEW.height - 60);
  for (const bit of confetti) {
    bit.x += bit.vx * 0.016;
    bit.y += bit.vy * 0.016;
    ctx.fillStyle = bit.colour;
    ctx.fillRect(bit.x, bit.y, bit.size, bit.size * 0.6);
  }
  if (state.phase !== PHASE_GOAL) confetti = [];
}

/** Draw the whole scene for the current state. `time` is seconds, for motion. */
export function drawGame(ctx, state, time) {
  drawCrowd(ctx, state, time);
  drawPitch(ctx);
  // Players sorted by y so lower ones overlap higher ones naturally.
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, player, state, time);
  drawBall(ctx, state.ball);
  drawChargeBar(ctx, state);
  drawScoreboard(ctx, state);
  drawOverlays(ctx, state);
  if (state.paused) {
    ctx.fillStyle = 'rgba(8,10,14,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
  }
}
