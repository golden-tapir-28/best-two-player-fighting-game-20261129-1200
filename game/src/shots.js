// The screenshot scenes behind ?shot=start|play|special|end. Each one plays the
// real rules forward from a fresh world with the autopilot steering both
// fighters, so the frame is what a short game really looks like — and the same
// seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { makeWorld, startMatch, spar, autopilotInputs, stepWorld, PHASE_TITLE, PHASE_FIGHT, PHASE_MATCH_END, PHASE_KO, PHASE_ROUND_END } from './world.js';
import { blankActions } from './input.js';

const START_SECONDS = 5;
const PLAY_MAX_SECONDS = 40;
const SPECIAL_MAX_SECONDS = 60;
const END_MAX_SECONDS = 600;

/** Run `frames` frames of autopilot sparring, stopping early when `done(world)` is true. */
function sparUntil(world, frames, done) {
  for (let i = 0; i < frames; i++) {
    stepWorld(world, [autopilotInputs(world, 0), autopilotInputs(world, 1)]);
    if (done && done(world)) return true;
  }
  return false;
}

const noInput = () => [blankActions(), blankActions()];

/**
 * Set the world to the named scene and return the phase it should be drawn in.
 * start: 5 seconds of sparring behind the title. play: spar until 3 hits land.
 * special: spar until a fireball is flying, then 20 more frames (fallback: reset,
 * charge both meters, fire, 34 frames). end: win a round first, then spar to the
 * KO and on to the match-end screen.
 */
export function stageShot(name, seed) {
  const world = makeWorld(seed);
  if (name === 'start' || !name) {
    spar(world, START_SECONDS / STEP);
    world.phase = PHASE_TITLE;
    return world;
  }
  if (name === 'play') {
    startMatch(world);
    sparUntil(world, PLAY_MAX_SECONDS / STEP, (w) => w.hitsLanded >= 5 && w.sparks.length > 0);
    return world;
  }
  if (name === 'special') {
    startMatch(world);
    const found = sparUntil(world, SPECIAL_MAX_SECONDS / STEP, (w) => w.projectiles.length > 0);
    if (found) {
      spar(world, 20);
      return world;
    }
    // Fallback: put the fighters apart, charge them, and fire on purpose.
    startMatch(world);
    world.fighters[0].x = FIELD.width * 0.3;
    world.fighters[1].x = FIELD.width * 0.7;
    world.fighters[0].meter = 100;
    world.fighters[1].meter = 100;
    // Step through the intro, then fire EMBER's special.
    for (let i = 0; i < 83; i++) stepWorld(world, noInput());
    const special = { left: false, right: false, up: false, block: false, punch: false, kick: false, special: true };
    stepWorld(world, [special, blankActions()]);
    spar(world, 34);
    return world;
  }
  if (name === 'end') {
    // EMBER already holds one round; spar a real second round until somebody
    // takes the match. Re-roll the spar (a fresh, real match each time) until
    // EMBER is the one who takes it, so the end screen reads EMBER WINS.
    for (let attempt = 0; attempt < 6; attempt++) {
      const round = makeWorld(seed + attempt * 7919);
      startMatch(round);
      round.fighters[0].roundsWon = 1;
      sparUntil(round, END_MAX_SECONDS / STEP, (w) => w.phase === PHASE_MATCH_END);
      if (round.phase === PHASE_MATCH_END && round.matchWinner === 0) return round;
      if (round.phase === PHASE_MATCH_END && round.matchWinner === 1) continue;
      // The spar ran long without a finish: end this round directly.
      const loser = round.fighters[1];
      loser.hp = 1;
      round.fighters[0].x = loser.x - 70;
      round.fighters[0].facing = 1;
      const punch = { left: false, right: false, up: false, block: false, punch: true, kick: false, special: false };
      for (let i = 0; i < 600 && round.phase !== PHASE_MATCH_END; i++) {
        stepWorld(round, [punch, blankActions()]);
      }
      if (round.phase === PHASE_MATCH_END && round.matchWinner === 0) return round;
    }
    // Last resort: the original seed's world, whatever it says.
    const world = makeWorld(seed);
    startMatch(world);
    world.fighters[0].roundsWon = 1;
    sparUntil(world, END_MAX_SECONDS / STEP, (w) => w.phase === PHASE_MATCH_END);
    return world;
  }
  return world;
}
