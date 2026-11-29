// EMBER CLASH — entry point. Wires the canvas, the keyboard, the sound bank and
// the world together, and runs the fixed-step loop. With ?shot=start|play|
// special|end (and an optional &seed=) it stages one screenshot scene instead
// of starting the live game.
import { FIELD, STEP } from './config.js';
import { makeWorld, startMatch, stepWorld, PHASE_TITLE, PHASE_FIGHT, PHASE_MATCH_END } from './world.js';
import { render } from './render.js';
import { Keyboard, P1_KEYS, P2_KEYS, blankActions } from './input.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '20261129', 10) || 20261129;

const sounds = new SoundBank();
const keyboard = new Keyboard();
keyboard.attach();

let world;
let shotMode = false;
if (shotName) {
  shotMode = true;
  world = stageShot(shotName, seed);
} else {
  world = makeWorld(seed);
}
// A read-only handle for the browser playtest: phase, timer, hp, pause.
window.__emberClashWorld = world;

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

/** Drain the world's event queue into sounds and announcements. */
function drainEvents() {
  for (const e of world.events) {
    if (e.type === 'sound') {
      if (e.name === 'punch') sounds.punch();
      else if (e.name === 'kick') sounds.kick();
      else if (e.name === 'block') sounds.block();
      else if (e.name === 'whiff') sounds.whiff();
      else if (e.name === 'jump') sounds.jump();
      else if (e.name === 'special') sounds.special();
      else if (e.name === 'fireballHit') sounds.fireballHit();
      else if (e.name === 'ko') sounds.ko();
      else if (e.name === 'round') sounds.round();
      else if (e.name === 'fight') sounds.fight();
      else if (e.name === 'win') sounds.win();
    } else if (e.type === 'roundEnd') {
      const winner = world.fighters[e.winner];
      announce(`${winner.def.name} takes the round.`);
    }
  }
}

function readInputs() {
  if (world.phase === PHASE_TITLE) return [blankActions(), blankActions()];
  return [keyboard.actionsFor(P1_KEYS), keyboard.actionsFor(P2_KEYS)];
}

function onKeyDown(e) {
  sounds.unlock();
  if (e.code === 'Enter') {
    if (world.phase === PHASE_TITLE) {
      sounds.select();
      startMatch(world);
      sounds.startMusic();
      announce('Round 1. Fight!');
    } else if (world.phase === PHASE_MATCH_END) {
      sounds.select();
      startMatch(world);
      announce('Rematch. Round 1.');
    }
  } else if (e.code === 'KeyP') {
    if (world.phase === PHASE_FIGHT) {
      world.paused = !world.paused;
      announce(world.paused ? 'Paused.' : 'Resumed.');
    }
  }
}
window.addEventListener('keydown', onKeyDown);

// Resize the canvas to the window while keeping the 1280x720 playfield.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

let last = performance.now();
let accumulator = 0;

function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (!world.paused) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      stepWorld(world, readInputs());
      drainEvents();
      keyboard.endFrame();
    }
  } else {
    keyboard.endFrame();
  }
  render(ctx, world);
  requestAnimationFrame(frame);
}

if (shotMode) {
  // One staged frame, then signal the screenshot driver.
  render(ctx, world);
  window.__emberClashShot = { shot: shotName, phase: world.phase, ready: true };
  document.title = `EMBER CLASH — shot ${shotName}`;
} else {
  announce('EMBER CLASH. Press Enter to start.');
  requestAnimationFrame(frame);
}
