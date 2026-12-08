// Pocket Derby entry point: boots the match, runs the fixed-step loop,
// turns the player's keyboard and mouse into a control object for Ember,
// lets the AI run Tide, feeds match events to the sound box, and — when the
// page is opened with ?shot=start|play|goal|end — stages one deterministic
// frame instead, which is how the screenshots in the repo were taken.

import { STEP, VIEW } from './config.js';
import { Input, IDLE_INTENT } from './input.js';
import { SoundBox } from './audio.js';
import { createMatch, startMatch, stepMatch, aiControlsFor, PHASE_FULLTIME, PHASE_TITLE } from './match.js';
import { drawGame } from './render.js';
import { makeRandom } from './random.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;

if (shotName) {
  const state = stageShot(shotName, seed);
  drawGame(ctx, state, 1.25);
  window.__shotReady = true;
} else {
  playLive();
}

function playLive() {
  const input = new Input(canvas);
  const sound = new SoundBox();
  const state = createMatch(makeRandom((Date.now() % 100000) + 7));
  state.paused = false;

  let previous = performance.now();
  let accumulator = 0;
  let prevPass = false;
  let prevTackle = false;

  function humanControl(intent) {
    const control = {
      dirX: intent.moveX,
      dirY: intent.moveY,
      sprint: intent.sprint,
      pass: intent.pass && !prevPass,
      shootHeld: intent.shootHeld,
      shootPower: null,
      tackle: intent.tackle && !prevTackle,
      aimX: intent.aimX,
      aimY: intent.aimY,
      mouseAiming: intent.mouseAiming,
    };
    prevPass = intent.pass;
    prevTackle = intent.tackle;
    return control;
  }

  function playSounds(events) {
    for (const event of events) {
      if (event === 'kick') sound.kick(0.6);
      else if (event === 'goal') sound.cheer();
      else if (event === 'whistle' || event === 'fulltime') sound.whistle(event === 'fulltime' ? 3 : 1);
      else if (event === 'post') sound.post();
      else if (event === 'bounce') sound.bounce();
      else if (event === 'tackle' || event === 'save') sound.tackle();
    }
    sound.setCrowd(state.excitement);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    let elapsed = (now - previous) / 1000;
    previous = now;
    if (elapsed > 0.25) elapsed = 0.25;

    const intent = state.paused ? IDLE_INTENT : input.poll();
    if (input.consumePause() && state.phase !== PHASE_TITLE) state.paused = !state.paused;
    if (intent.start) {
      sound.unlock();
      if (state.phase === PHASE_TITLE || state.phase === PHASE_FULLTIME) startMatch(state);
    }
    if (!state.paused) {
      accumulator += elapsed;
      const frameEvents = [];
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const controls = [humanControl(intent), aiControlsFor(state, 1)];
        stepMatch(state, controls, STEP);
        frameEvents.push(...state.events);
      }
      playSounds(frameEvents);
    }
    drawGame(ctx, state, now / 1000);
  }
  requestAnimationFrame(frame);
}
