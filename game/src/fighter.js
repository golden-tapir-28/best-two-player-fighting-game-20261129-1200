// One fighter: position, health, meter, and the little state machine that turns
// button presses into attacks, staggers and knockouts. The world owns the match;
// a fighter only knows how to move, attack, get hit and recover.
import {
  FIELD, GRAVITY, MAX_HP, MAX_METER, MOVES, PROJECTILE,
  FIGHTER_HALF_WIDTH, FIGHTER_HEIGHT,
} from './config.js';

export const IDLE = 'idle';
export const WALK = 'walk';
export const JUMP = 'jump';
export const CROUCH = 'crouch';
export const BLOCK = 'block';
export const ATTACK = 'attack';
export const HIT = 'hit';
export const BLOCKSTUN = 'blockstun';
export const KO = 'ko';
export const WIN = 'win';

export function makeFighter(def, side) {
  const startX = side === 0 ? FIELD.width * 0.32 : FIELD.width * 0.68;
  return {
    def,
    side,
    x: startX,
    y: FIELD.groundY, // feet
    vx: 0,
    vy: 0,
    facing: side === 0 ? 1 : -1,
    onGround: true,
    hp: MAX_HP,
    meter: 0,
    roundsWon: 0,
    pose: IDLE,
    state: IDLE,
    stateFrame: 0,
    attack: null, // { kind, frame, hitDone }
    walkCycle: 0,
    airborneAttack: false,
  };
}

export function resetFighter(f) {
  f.x = f.side === 0 ? FIELD.width * 0.32 : FIELD.width * 0.68;
  f.y = FIELD.groundY;
  f.vx = 0;
  f.vy = 0;
  f.facing = f.side === 0 ? 1 : -1;
  f.onGround = true;
  f.hp = MAX_HP;
  f.meter = 0;
  f.pose = IDLE;
  f.state = IDLE;
  f.stateFrame = 0;
  f.attack = null;
  f.airborneAttack = false;
}

export function gainMeter(f, amount) {
  f.meter = Math.min(MAX_METER, f.meter + amount);
}

/** Is the fighter in a state where a new action can start? */
export function canAct(f) {
  return f.state === IDLE || f.state === WALK || f.state === CROUCH || f.state === BLOCK || f.state === JUMP;
}

/** Is this fighter currently holding block (standing or crouching)? */
export function isBlocking(f, actions, foe) {
  if (f.state !== IDLE && f.state !== WALK && f.state !== CROUCH && f.state !== BLOCK) return false;
  if (actions.block) return true;
  // Holding away from the opponent also blocks, fighting-game style.
  const away = foe.x > f.x ? -1 : 1;
  if (actions.left && away === -1) return true;
  if (actions.right && away === 1) return true;
  return false;
}

function startAttack(f, kind) {
  f.attack = { kind, frame: 0, hitDone: false };
  f.state = ATTACK;
  f.stateFrame = 0;
  f.pose = kind === 'punch' ? 'punch' : kind === 'kick' ? 'kick' : 'special';
}

/** Apply one frame of the fighter's own controls. Returns 'special' when a fireball is born. */
export function stepFighter(f, actions, foe, events) {
  f.stateFrame++;
  const move = MOVES;
  if (f.state === ATTACK && f.attack) {
    const spec = move[f.attack.kind];
    f.attack.frame++;
    const total = spec.startup + spec.active + spec.recover;
    if (f.attack.kind === 'special' && f.attack.frame === spec.startup && !f.attack.hitDone) {
      f.attack.hitDone = true;
      events.push({ type: 'projectile', from: f });
    }
    if (f.attack.frame >= total) {
      f.attack = null;
      f.state = IDLE;
      f.stateFrame = 0;
      f.pose = IDLE;
    }
    return;
  }
  if (f.state === HIT || f.state === BLOCKSTUN) {
    if (f.stateFrame >= f.stunFrames) {
      f.state = IDLE;
      f.stateFrame = 0;
      f.pose = IDLE;
    }
    return;
  }
  if (f.state === KO || f.state === WIN) return;

  // Face the opponent whenever free.
  f.facing = foe.x >= f.x ? 1 : -1;

  if (!f.onGround) {
    f.pose = JUMP;
    f.state = JUMP;
    if (actions.punch && !f.airborneAttack) {
      f.airborneAttack = true;
      startAttack(f, 'punch');
      return;
    }
    if (actions.kick && !f.airborneAttack) {
      f.airborneAttack = true;
      startAttack(f, 'kick');
      return;
    }
  } else {
    f.airborneAttack = false;
  }

  if (f.onGround) {
    if (actions.special && f.meter >= 50 && canAct(f)) {
      f.meter -= 50;
      startAttack(f, 'special');
      events.push({ type: 'sound', name: 'special' });
      return;
    }
    if (actions.punch && canAct(f)) { startAttack(f, 'punch'); events.push({ type: 'sound', name: 'whiff' }); return; }
    if (actions.kick && canAct(f)) { startAttack(f, 'kick'); events.push({ type: 'sound', name: 'whiff' }); return; }
    if (actions.up && f.onGround && canAct(f)) {
      f.vy = f.def.jump;
      f.onGround = false;
      f.state = JUMP;
      f.pose = JUMP;
      events.push({ type: 'sound', name: 'jump' });
      return;
    }
  }

  // Movement and blocking.
  let dir = 0;
  if (actions.left) dir -= 1;
  if (actions.right) dir += 1;
  const blocking = isBlocking(f, actions, foe);
  if (blocking && f.onGround) {
    f.state = BLOCK;
    f.pose = 'block';
    f.vx = 0;
    return;
  }
  if (dir !== 0 && f.onGround) {
    f.vx = dir * f.def.walk;
    f.state = WALK;
    f.pose = WALK;
    f.walkCycle += 1;
  } else {
    f.vx = 0;
    if (f.onGround) {
      f.state = IDLE;
      f.pose = IDLE;
    }
  }
}

/** Integrate velocity and keep the fighter on the stage. */
export function integrateFighter(f) {
  f.x += f.vx * (1 / 60);
  if (!f.onGround) {
    f.vy += GRAVITY * (1 / 60);
    f.y += f.vy * (1 / 60);
    if (f.y >= FIELD.groundY) {
      f.y = FIELD.groundY;
      f.vy = 0;
      f.onGround = true;
      if (f.state === JUMP) { f.state = IDLE; f.pose = IDLE; f.stateFrame = 0; }
    }
  }
  const minX = FIGHTER_HALF_WIDTH + 20;
  const maxX = FIELD.width - FIGHTER_HALF_WIDTH - 20;
  f.x = Math.max(minX, Math.min(maxX, f.x));
}

/** The attack's reach this frame: null when it is not in its active window. */
export function activeAttackBox(f) {
  if (f.state !== ATTACK || !f.attack) return null;
  const spec = MOVES[f.attack.kind];
  const inWindow = f.attack.frame >= spec.startup && f.attack.frame < spec.startup + spec.active;
  if (!inWindow) return null;
  if (f.attack.kind === 'special') return null;
  const range = spec.range + f.def.rangeBonus;
  return { range, kind: f.attack.kind, spec };
}

/** Resolve a landed hit on `defender`. Returns a hit report for effects. */
export function applyHit(attacker, defender, kind, events) {
  const spec = MOVES[kind];
  const dmg = kind === 'punch' ? attacker.def.punchDamage : attacker.def.kickDamage;
  const blocking = defender.state === BLOCK;
  if (blocking) {
    defender.state = BLOCKSTUN;
    defender.pose = 'blockstun';
    defender.stateFrame = 0;
    defender.stunFrames = spec.blockstun;
    defender.x += attacker.facing * spec.push * 0.6;
    gainMeter(defender, 3);
    gainMeter(attacker, 2);
    events.push({ type: 'sound', name: 'block' });
    return { blocked: true, damage: 0, kind, x: defender.x - attacker.facing * 20, y: defender.y - 110 };
  }
  defender.hp = Math.max(0, defender.hp - dmg);
  defender.state = HIT;
  defender.pose = 'hit';
  defender.stateFrame = 0;
  defender.stunFrames = spec.hitstun;
  defender.x += attacker.facing * spec.push;
  gainMeter(attacker, spec.meter);
  gainMeter(defender, 5);
  events.push({ type: 'sound', name: kind === 'punch' ? 'punch' : 'kick' });
  return { blocked: false, damage: dmg, kind, x: defender.x - attacker.facing * 20, y: defender.y - 110 };
}

/** Resolve a fireball hit on `defender`. */
export function applyProjectileHit(attacker, defender, events) {
  const blocking = defender.state === BLOCK;
  if (blocking) {
    defender.state = BLOCKSTUN;
    defender.pose = 'blockstun';
    defender.stateFrame = 0;
    defender.stunFrames = 12;
    defender.x += attacker.facing * 9;
    gainMeter(defender, 3);
    events.push({ type: 'sound', name: 'block' });
    return { blocked: true, damage: 0, kind: 'special', x: defender.x, y: defender.y - 110 };
  }
  defender.hp = Math.max(0, defender.hp - PROJECTILE.damage);
  defender.state = HIT;
  defender.pose = 'hit';
  defender.stateFrame = 0;
  defender.stunFrames = PROJECTILE.hitstun;
  defender.x += attacker.facing * 16;
  gainMeter(attacker, 10);
  gainMeter(defender, 5);
  events.push({ type: 'sound', name: 'fireballHit' });
  return { blocked: false, damage: PROJECTILE.damage, kind: 'special', x: defender.x, y: defender.y - 110 };
}

export { FIGHTER_HEIGHT, FIGHTER_HALF_WIDTH };
