// EMBER CLASH — tuning constants. One frame is 1/60 of a second; every number
// here is a design decision of this game, tuned so the two fighters feel different
// but neither one runs away with the match.
export const FIELD = { width: 1280, height: 720, groundY: 600 };
export const STEP = 1 / 60;
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;
export const GRAVITY = 2900;
export const FIGHTER_HALF_WIDTH = 34;
export const FIGHTER_HEIGHT = 148;

// How long each beat of a round lasts, in frames.
export const INTRO_ROUND_FRAMES = 55;
export const INTRO_FIGHT_FRAMES = 28;
export const KO_FREEZE_FRAMES = 55;
export const ROUND_END_FRAMES = 95;

// The two fighters. EMBER hits harder and walks slower; GALE is quicker on her
// feet and her kicks reach further. GALE's kick was raised from 10 to 11 in this
// build so the match-up sits closer to even (EMBER used to take about 4 of 5).
export const FIGHTERS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    title: 'Crimson Brawler',
    walk: 265,
    jump: -980,
    punchDamage: 7,
    kickDamage: 11,
    rangeBonus: 0,
    colors: { main: '#e8442a', dark: '#8f1d12', light: '#ffb347', trim: '#ffd76a', skin: '#f2c19b' },
  },
  gale: {
    id: 'gale',
    name: 'GALE',
    title: 'Storm Dancer',
    walk: 315,
    jump: -1040,
    punchDamage: 6,
    kickDamage: 11,
    rangeBonus: 16,
    colors: { main: '#1fb6a6', dark: '#0b5f66', light: '#7ef0e2', trim: '#c8fff4', skin: '#f6d3ae' },
  },
};

// Frame data: every attack is startup frames, then active frames, then recovery.
// Ranges are measured from the attacker's centre to the defender's centre.
export const MOVES = {
  punch: { startup: 4, active: 3, recover: 8, range: 84, hitstun: 14, blockstun: 8, push: 7, meter: 8, hitstop: 3 },
  kick: { startup: 8, active: 4, recover: 13, range: 112, hitstun: 18, blockstun: 10, push: 13, meter: 10, hitstop: 5 },
  special: { startup: 12, active: 1, recover: 20, range: 0, hitstun: 20, blockstun: 12, push: 16, meter: 0, hitstop: 6 },
};
export const PROJECTILE = { speed: 540, damage: 14, radius: 15, hitstun: 20 };

// Meter: what you earn for landing a hit, for taking one, and for blocking one.
export const METER_ON_HIT = { punch: 8, kick: 10 };
export const METER_ON_TAKEN_HIT = 5;
export const METER_ON_BLOCK = 3;

// Fighter poses the renderer draws.
export const POSES = [
  'idle', 'walk', 'jump', 'crouch', 'block', 'punch', 'kick',
  'special', 'hit', 'blockstun', 'ko', 'win',
];
