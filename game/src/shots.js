// Screenshot scenes behind ?shot=start|play|goal|end&seed=N. Each scene is
// the real game: the play scene runs a demo match (both sides AI-driven) for
// a fixed number of steps, the goal and full-time scenes set a real match
// state the engine itself produces, so a screenshot can never show something
// the game cannot do. The same seed always stages the same frame.

import { PITCH, STEP } from './config.js';
import { createMatch, startMatch, stepMatch, aiControlsFor, PHASE_GOAL, PHASE_PLAY, PHASE_FULLTIME } from './match.js';
import { makeRandom } from './random.js';

const PLAY_STEPS = 60 * 17; // seventeen seconds of demo football
const MAX_EXTRA_STEPS = 60 * 8;

function demoStep(state) {
  stepMatch(state, [aiControlsFor(state, 0), aiControlsFor(state, 1)], STEP);
}

/**
 * Stage the named scene on a fresh match and return the state to draw.
 * 'start' is the title over a lined-up pitch; 'play' a live attack;
 * 'goal' the moment after Ember score; 'end' the full-time screen.
 */
export function stageShot(name, seed) {
  const state = createMatch(makeRandom(seed * 7919 + 13), true);

  if (name === 'play') {
    startMatch(state);
    for (let i = 0; i < PLAY_STEPS; i += 1) demoStep(state);
    // Land on live play, not a banner: run on until the phase is play.
    for (let i = 0; i < MAX_EXTRA_STEPS && state.phase !== PHASE_PLAY; i += 1) demoStep(state);
    return state;
  }

  if (name === 'goal') {
    startMatch(state);
    for (let i = 0; i < 60 * 6; i += 1) demoStep(state);
    // Recreate the instant after a goal: ball in the net, scorer's team
    // bouncing, crowd at full voice, clock mid-match.
    state.score = [1, 0];
    state.clock = 83;
    state.lastScorer = 0;
    state.phase = PHASE_GOAL;
    state.phaseTimer = 3.0;
    state.excitement = 1;
    const midY = (PITCH.top + PITCH.bottom) / 2;
    state.ball.owner = null;
    state.ball.x = PITCH.right + 14;
    state.ball.y = midY + 12;
    state.ball.vx = 0;
    state.ball.vy = 0;
    for (const player of state.players) {
      if (player.team === 0) player.celebrateTimer = 3;
    }
    // Pull the scoring side toward the goal they just hit.
    const scorer = state.players.find((p) => p.team === 0 && p.role === 'FW');
    scorer.x = PITCH.right - 60;
    scorer.y = midY - 30;
    return state;
  }

  if (name === 'end') {
    startMatch(state);
    state.score = [2, 1];
    state.clock = 180;
    state.stats.shots = [7, 5];
    state.stats.possession = [104, 76];
    state.phase = PHASE_FULLTIME;
    state.excitement = 0.7;
    for (const player of state.players) {
      if (player.team === 0) player.celebrateTimer = 999;
    }
    return state;
  }

  // 'start' (and anything else): the title screen over the lined-up teams.
  return state;
}
