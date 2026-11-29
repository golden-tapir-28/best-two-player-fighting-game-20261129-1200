// The match: rounds, timer, hitstop, projectiles, particles and the phases a
// fight moves through — title, intro, fight, KO freeze, round end, match end.
// Pure logic: no DOM, no canvas, so Node can import it for headless simulation.
import {
  FIELD, STEP, ROUND_SECONDS, ROUNDS_TO_WIN, MAX_HP,
  INTRO_ROUND_FRAMES, INTRO_FIGHT_FRAMES, KO_FREEZE_FRAMES, ROUND_END_FRAMES,
  MOVES, PROJECTILE, FIGHTER_HALF_WIDTH,
} from './config.js';
import {
  makeFighter, resetFighter, stepFighter, integrateFighter,
  activeAttackBox, applyHit, applyProjectileHit, IDLE, KO, WIN,
} from './fighter.js';
import { FIGHTERS } from './config.js';
import { makeRng, randRange } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_KO = 'ko';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

export function makeWorld(seed = 12345) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    phase: PHASE_TITLE,
    phaseFrame: 0,
    round: 1,
    timerFrames: ROUND_SECONDS * 60,
    fighters: [makeFighter(FIGHTERS.ember, 0), makeFighter(FIGHTERS.gale, 1)],
    projectiles: [],
    particles: [],
    sparks: [],
    damageNumbers: [],
    hitstop: 0,
    shake: 0,
    time: 0,
    events: [],
    roundWinner: null,
    matchWinner: null,
    paused: false,
    attract: true,
    hitsLanded: 0,
    clouds: [
      { x: 120, y: 90, speed: 6, scale: 1 },
      { x: 560, y: 140, speed: 9, scale: 0.7 },
      { x: 980, y: 70, speed: 4, scale: 1.3 },
      { x: 300, y: 190, speed: 7, scale: 0.55 },
    ],
    embers: [],
    torchFlicker: [0, 0],
  };
  for (let i = 0; i < 42; i++) {
    world.embers.push({
      x: randRange(rng, 0, FIELD.width), y: randRange(rng, 300, FIELD.groundY),
      vy: randRange(rng, -28, -10), sway: randRange(rng, 0, Math.PI * 2),
      size: randRange(rng, 1.5, 3.5), hue: rng() < 0.7 ? 'orange' : 'gold',
    });
  }
  return world;
}

/** Start a fresh match (from the title screen or a rematch). */
export function startMatch(world) {
  world.fighters[0].roundsWon = 0;
  world.fighters[1].roundsWon = 0;
  world.matchWinner = null;
  world.round = 1;
  beginRound(world);
}

function beginRound(world) {
  resetFighter(world.fighters[0]);
  resetFighter(world.fighters[1]);
  world.projectiles = [];
  world.particles = [];
  world.sparks = [];
  world.damageNumbers = [];
  world.hitstop = 0;
  world.shake = 0;
  world.timerFrames = ROUND_SECONDS * 60;
  world.roundWinner = null;
  world.phase = PHASE_INTRO;
  world.phaseFrame = 0;
  world.attract = false;
  world.events.push({ type: 'sound', name: 'round' });
}

function endRound(world, winnerIndex, reason) {
  const winner = world.fighters[winnerIndex];
  const loser = world.fighters[1 - winnerIndex];
  winner.roundsWon++;
  world.roundWinner = winnerIndex;
  loser.state = KO;
  loser.pose = 'ko';
  loser.stateFrame = 0;
  winner.state = WIN;
  winner.pose = 'win';
  winner.stateFrame = 0;
  world.phase = PHASE_KO;
  world.phaseFrame = 0;
  world.events.push({ type: 'sound', name: 'ko' });
  world.events.push({ type: 'roundEnd', winner: winnerIndex, reason });
  if (winner.roundsWon >= ROUNDS_TO_WIN) world.matchWinner = winnerIndex;
}

function endRoundByTimeout(world) {
  const [a, b] = world.fighters;
  if (a.hp === b.hp) {
    // A drawn round is replayed: nobody takes it.
    beginRound(world);
    return;
  }
  endRound(world, a.hp > b.hp ? 0 : 1, 'timeout');
}

/** Spawn a burst of hit sparks and floating damage text. */
function spawnHitEffects(world, report, attacker) {
  world.sparks.push({ x: report.x, y: report.y, life: 16, max: 16, kind: report.kind, blocked: report.blocked });
  if (!report.blocked) {
    world.damageNumbers.push({ x: report.x, y: report.y - 18, life: 46, text: `-${report.damage}`, color: attacker.def.id === 'ember' ? '#ffb347' : '#7ef0e2' });
    world.hitsLanded++;
  }
  for (let i = 0; i < (report.blocked ? 4 : 9); i++) {
    const ang = world.rng() * Math.PI * 2;
    const speed = 60 + world.rng() * 220;
    world.particles.push({
      x: report.x, y: report.y,
      vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed - 60,
      life: 14 + Math.floor(world.rng() * 14), max: 28,
      size: 2 + world.rng() * 3,
      color: report.blocked ? '#9fd8ff' : (report.kind === 'special' ? '#ff9a3d' : '#ffe066'),
    });
  }
}

function spawnProjectile(world, from) {
  const dir = from.facing;
  world.projectiles.push({
    x: from.x + dir * 52,
    y: from.y - 104,
    vx: dir * PROJECTILE.speed,
    from: from.side,
    life: 200,
    trail: 0,
  });
}

function stepProjectiles(world) {
  for (const p of world.projectiles) {
    p.x += p.vx * STEP;
    p.life--;
    p.trail++;
    if (p.trail % 2 === 0) {
      world.particles.push({
        x: p.x - Math.sign(p.vx) * 12, y: p.y + (world.rng() - 0.5) * 18,
        vx: -Math.sign(p.vx) * 40, vy: (world.rng() - 0.5) * 30,
        life: 16, max: 16, size: 3 + world.rng() * 3,
        color: world.fighters[p.from].def.id === 'ember' ? '#ff7a2a' : '#35e0d0',
      });
    }
  }
  world.projectiles = world.projectiles.filter((p) => p.life > 0 && p.x > -40 && p.x < FIELD.width + 40);
}

function resolveMelee(world) {
  const [a, b] = world.fighters;
  // Two-phase: decide every hit from the pre-hit state first, then apply them,
  // so a simultaneous exchange trades instead of the first attacker in the
  // list always cancelling the other's attack with hitstun.
  const pending = [];
  for (const [attacker, defender] of [[a, b], [b, a]]) {
    const box = activeAttackBox(attacker);
    if (!box || attacker.attack.hitDone) continue;
    const gap = Math.abs(defender.x - attacker.x);
    const verticalOverlap = Math.abs(defender.y - attacker.y) < 170;
    if (gap <= box.range + FIGHTER_HALF_WIDTH && verticalOverlap) {
      attacker.attack.hitDone = true;
      pending.push({ attacker, defender, kind: box.kind, spec: box.spec });
    }
  }
  let koBy = null;
  for (const hit of pending) {
    const report = applyHit(hit.attacker, hit.defender, hit.kind, world.events);
    world.hitstop = Math.max(world.hitstop, hit.spec.hitstop);
    world.shake = Math.max(world.shake, report.blocked ? 3 : 6);
    spawnHitEffects(world, report, hit.attacker);
    if (hit.defender.hp <= 0) koBy = hit.attacker.side;
  }
  if (pending.length > 0 && world.fighters[0].hp <= 0 && world.fighters[1].hp <= 0) {
    // A double KO replays the round, like a drawn round.
    beginRound(world);
  } else if (koBy !== null) {
    endRound(world, koBy, 'ko');
  }
}

function resolveProjectiles(world) {
  const [a, b] = world.fighters;
  const pending = [];
  for (const p of [...world.projectiles]) {
    const defender = world.fighters[1 - p.from];
    const attacker = world.fighters[p.from];
    const gap = Math.abs(defender.x - p.x);
    if (gap < FIGHTER_HALF_WIDTH + PROJECTILE.radius && Math.abs(defender.y - 104 - p.y) < 120) {
      pending.push({ p, attacker, defender });
    }
  }
  let koBy = null;
  for (const hit of pending) {
    world.projectiles = world.projectiles.filter((q) => q !== hit.p);
    const report = applyProjectileHit(hit.attacker, hit.defender, world.events);
    world.hitstop = Math.max(world.hitstop, 6);
    world.shake = Math.max(world.shake, 7);
    spawnHitEffects(world, report, hit.attacker);
    if (hit.defender.hp <= 0) koBy = hit.attacker.side;
  }
  if (pending.length > 0 && world.fighters[0].hp <= 0 && world.fighters[1].hp <= 0) {
    beginRound(world);
  } else if (koBy !== null) {
    endRound(world, koBy, 'ko');
  }
}

/** Keep the fighters from walking through each other. */
function separateFighters(world) {
  const [a, b] = world.fighters;
  const minGap = FIGHTER_HALF_WIDTH * 2 - 6;
  const gap = b.x - a.x;
  if (Math.abs(gap) < minGap) {
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    a.x -= dir * push;
    b.x += dir * push;
  }
  const minX = FIGHTER_HALF_WIDTH + 20;
  const maxX = FIELD.width - FIGHTER_HALF_WIDTH - 20;
  a.x = Math.max(minX, Math.min(maxX, a.x));
  b.x = Math.max(minX, Math.min(maxX, b.x));
}

function stepAmbient(world) {
  for (const c of world.clouds) {
    c.x += c.speed * STEP;
    if (c.x - 140 * c.scale > FIELD.width) c.x = -160 * c.scale;
  }
  for (const e of world.embers) {
    e.y += e.vy * STEP;
    e.sway += STEP * 2;
    e.x += Math.sin(e.sway) * 14 * STEP;
    if (e.y < 240) { e.y = FIELD.groundY - 4; e.x = world.rng() * FIELD.width; }
  }
  world.torchFlicker[0] = 0.75 + world.rng() * 0.5;
  world.torchFlicker[1] = 0.75 + world.rng() * 0.5;
  for (const p of world.particles) {
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    p.vy += 500 * STEP;
    p.life--;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const s of world.sparks) s.life--;
  world.sparks = world.sparks.filter((s) => s.life > 0);
  for (const d of world.damageNumbers) { d.y -= 42 * STEP; d.life--; }
  world.damageNumbers = world.damageNumbers.filter((d) => d.life > 0);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - 0.6);
}

/** One fixed step of the match. `inputs` is [p1Actions, p2Actions]. */
export function stepWorld(world, inputs) {
  world.time += STEP;
  world.events.length = 0;
  stepAmbient(world);

  if (world.phase === PHASE_TITLE) {
    // Attract mode: the two autopilots spar behind the title.
    if (world.hitstop > 0) { world.hitstop--; return; }
    stepFighters(world, [autopilotInputs(world, 0, true), autopilotInputs(world, 1, true)]);
    resolveMelee(world);
    stepProjectiles(world);
    resolveProjectiles(world);
    // Nobody wins behind the title: a KO just resets the spar.
    for (const f of world.fighters) {
      if (f.hp <= 0) {
        f.hp = MAX_HP;
        f.state = IDLE;
        f.pose = 'idle';
        f.stateFrame = 0;
        f.attack = null;
        f.x = f.side === 0 ? FIELD.width * 0.32 : FIELD.width * 0.68;
        f.y = FIELD.groundY;
        f.onGround = true;
      }
    }
    if (world.phase !== PHASE_TITLE) world.phase = PHASE_TITLE;
    return;
  }

  if (world.phase === PHASE_INTRO) {
    world.phaseFrame++;
    const total = INTRO_ROUND_FRAMES + INTRO_FIGHT_FRAMES;
    if (world.phaseFrame === INTRO_ROUND_FRAMES) world.events.push({ type: 'sound', name: 'fight' });
    if (world.phaseFrame >= total) {
      world.phase = PHASE_FIGHT;
      world.phaseFrame = 0;
    }
    // Fighters idle through the intro; a little bounce keeps them alive.
    for (const f of world.fighters) { f.stateFrame++; }
    return;
  }

  if (world.phase === PHASE_KO) {
    world.phaseFrame++;
    for (const f of world.fighters) f.stateFrame++;
    if (world.phaseFrame >= KO_FREEZE_FRAMES) {
      if (world.matchWinner !== null) {
        world.phase = PHASE_MATCH_END;
        world.phaseFrame = 0;
        world.events.push({ type: 'sound', name: 'win' });
      } else {
        world.phase = PHASE_ROUND_END;
        world.phaseFrame = 0;
      }
    }
    return;
  }

  if (world.phase === PHASE_ROUND_END) {
    world.phaseFrame++;
    for (const f of world.fighters) f.stateFrame++;
    if (world.phaseFrame >= ROUND_END_FRAMES) {
      world.round++;
      beginRound(world);
    }
    return;
  }

  if (world.phase === PHASE_MATCH_END) {
    world.phaseFrame++;
    for (const f of world.fighters) f.stateFrame++;
    return;
  }

  // PHASE_FIGHT
  if (world.hitstop > 0) {
    world.hitstop--;
    return;
  }
  world.phaseFrame++;
  world.timerFrames--;
  if (world.timerFrames <= 0) {
    world.timerFrames = 0;
    endRoundByTimeout(world);
    return;
  }
  stepFighters(world, inputs);
  resolveMelee(world);
  if (world.phase !== PHASE_FIGHT) return; // a KO may have ended the round
  stepProjectiles(world);
  resolveProjectiles(world);
}

function stepFighters(world, inputs) {
  const [a, b] = world.fighters;
  stepFighter(a, inputs[0], b, world.events);
  stepFighter(b, inputs[1], a, world.events);
  for (const e of world.events) {
    if (e.type === 'projectile') spawnProjectile(world, e.from);
  }
  integrateFighter(a);
  integrateFighter(b);
  separateFighters(world);
}

// ---------------------------------------------------------------- autopilot

/** A simple brain for attract mode and the shot scenes: approach, strike in range, block sometimes, special when charged. Returns one player's action set. */
export function autopilotInputs(world, side, aggressive = false) {
  const me = world.fighters[side];
  const foe = world.fighters[1 - side];
  const rng = world.rng;
  const a = { left: false, right: false, up: false, block: false, punch: false, kick: false, special: false };
  if (me.state === KO || me.state === WIN) return a;
  const gap = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x ? 'right' : 'left';
  const r = rng();
  // Occasionally hold block when the foe is winding up.
  if (foe.state === 'attack' && foe.attack && foe.attack.frame < MOVES[foe.attack.kind].startup && r < 0.45) {
    a.block = true;
    return a;
  }
  if (me.meter >= 50 && gap > 200 && r < 0.35) { a.special = true; return a; }
  // Strike at the same ranges for both fighters, so the first hit of an
  // exchange is a coin flip and the damage each one deals decides the round —
  // GALE's longer reach still shows in the hit itself (her attacks land from
  // further), but the pilot does not snowball off a few pixels of reach.
  if (gap <= 78 && r < 0.62) { a.punch = true; return a; }
  if (gap <= 118 && gap > 78 && r < 0.55) { a.kick = true; return a; }
  if (gap > 118) { a[toward] = true; if (r < 0.06) a.up = true; return a; }
  if (r < 0.1) a[toward] = true;
  if (r > 0.94) a.block = true;
  return a;
}

/** Convenience: run the world forward with both autopilots for `frames` frames. */
export function spar(world, frames) {
  for (let i = 0; i < frames; i++) {
    stepWorld(world, [autopilotInputs(world, 0), autopilotInputs(world, 1)]);
  }
}
