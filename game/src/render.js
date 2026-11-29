// Everything drawn on the canvas: the dusk arena, the two fighters in their
// poses, projectiles and sparks, and the HUD. All art is drawn from code —
// no images, no fonts from the network.
import { FIELD, MAX_HP, MAX_METER, ROUNDS_TO_WIN } from './config.js';
import { PHASE_TITLE, PHASE_INTRO, PHASE_FIGHT, PHASE_KO, PHASE_ROUND_END, PHASE_MATCH_END } from './world.js';
import { INTRO_ROUND_FRAMES, INTRO_FIGHT_FRAMES } from './config.js';

const TAU = Math.PI * 2;

/** Draw a soft radial glow (a circle fading to transparent). */
function glow(ctx, x, y, radius, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = 1;
}

function drawSky(ctx, world) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  sky.addColorStop(0, '#2b1b4d');
  sky.addColorStop(0.45, '#6d2b63');
  sky.addColorStop(0.75, '#c65a3c');
  sky.addColorStop(1, '#f08a3c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Sun with a warm halo, low over the mountains.
  glow(ctx, 1020, 190, 150, 'rgba(255, 190, 90, 0.75)', 0.9);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(1020, 190, 56, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(1020, 190, 40, 0, TAU);
  ctx.fill();
  // Stars fading in at the top of the dusk sky.
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 40; i++) {
    const sx = (i * 173) % FIELD.width;
    const sy = (i * 47) % 150;
    ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(i * 1.7 + world.time));
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawCloud(ctx, x, y, scale, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, 70 * scale, 20 * scale, 0, 0, TAU);
  ctx.ellipse(x - 42 * scale, y + 8 * scale, 44 * scale, 15 * scale, 0, 0, TAU);
  ctx.ellipse(x + 46 * scale, y + 6 * scale, 48 * scale, 16 * scale, 0, 0, TAU);
  ctx.fill();
}

function drawMountains(ctx) {
  // Far ridge, hazy purple.
  ctx.fillStyle = '#4a2a63';
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.lineTo(180, 330); ctx.lineTo(330, 440); ctx.lineTo(520, 300);
  ctx.lineTo(700, 450); ctx.lineTo(880, 320); ctx.lineTo(1060, 450);
  ctx.lineTo(1220, 360); ctx.lineTo(1280, 420); ctx.lineTo(1280, 470);
  ctx.closePath();
  ctx.fill();
  // Near ridge, darker, with snow caps.
  ctx.fillStyle = '#33204a';
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.lineTo(140, 400); ctx.lineTo(300, 500); ctx.lineTo(470, 380);
  ctx.lineTo(640, 510); ctx.lineTo(830, 400); ctx.lineTo(1000, 510);
  ctx.lineTo(1160, 420); ctx.lineTo(1280, 500); ctx.lineTo(1280, 560);
  ctx.lineTo(0, 560);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 235, 220, 0.85)';
  for (const [px, py] of [[140, 400], [470, 380], [830, 400]]) {
    ctx.beginPath();
    ctx.moveTo(px - 26, py + 26); ctx.lineTo(px, py); ctx.lineTo(px + 26, py + 26);
    ctx.lineTo(px + 10, py + 18); ctx.lineTo(px, py + 26); ctx.lineTo(px - 10, py + 18);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPlatform(ctx, world) {
  // Stone platform the fighters stand on.
  ctx.fillStyle = '#3a2c22';
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = '#54402e';
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let x = 0; x < FIELD.width; x += 90) {
    ctx.fillRect(x + 20, FIELD.groundY + 34, 46, 4);
    ctx.fillRect(x + 60, FIELD.groundY + 74, 30, 4);
  }
  // The glowing rune ring at the centre of the arena.
  const pulse = 0.55 + 0.25 * Math.sin(world.time * 2.4);
  ctx.save();
  ctx.translate(FIELD.width / 2, FIELD.groundY + 2);
  ctx.scale(1, 0.24);
  ctx.strokeStyle = `rgba(255, 170, 60, ${pulse})`;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 150, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255, 220, 120, ${pulse * 0.8})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, TAU);
  ctx.stroke();
  ctx.restore();
  // Rune ticks around the ring.
  ctx.save();
  ctx.translate(FIELD.width / 2, FIELD.groundY + 2);
  ctx.fillStyle = `rgba(255, 200, 100, ${pulse})`;
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * TAU + world.time * 0.12;
    ctx.fillRect(Math.cos(ang) * 134 - 3, Math.sin(ang) * 134 * 0.24 - 8, 6, 16);
  }
  ctx.restore();
}

function drawTorch(ctx, x, flicker, time) {
  ctx.fillStyle = '#2c1e14';
  ctx.fillRect(x - 5, FIELD.groundY - 78, 10, 78);
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(x - 9, FIELD.groundY - 86, 18, 10);
  const flame = 26 * flicker;
  glow(ctx, x, FIELD.groundY - 104, 60 * flicker, 'rgba(255, 140, 40, 0.5)', 0.8);
  ctx.fillStyle = '#ff8c1a';
  ctx.beginPath();
  ctx.moveTo(x - 9, FIELD.groundY - 86);
  ctx.quadraticCurveTo(x - 12 - Math.sin(time * 6) * 3, FIELD.groundY - 86 - flame, x, FIELD.groundY - 92 - flame * 1.25);
  ctx.quadraticCurveTo(x + 12 + Math.cos(time * 5) * 3, FIELD.groundY - 86 - flame, x + 9, FIELD.groundY - 86);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(x - 5, FIELD.groundY - 86);
  ctx.quadraticCurveTo(x, FIELD.groundY - 86 - flame * 0.7, x + 5, FIELD.groundY - 86);
  ctx.closePath();
  ctx.fill();
}

function drawEmbers(ctx, world) {
  for (const e of world.embers) {
    ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(e.sway * 2));
    ctx.fillStyle = e.hue === 'orange' ? '#ff8c2a' : '#ffd76a';
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- fighters

/** Draw one fighter at (x, feetY), facing `dir` (1 right, -1 left). */
function drawFighter(ctx, f, world) {
  const c = f.def.colors;
  const dir = f.facing;
  const x = f.x;
  const feetY = f.y;
  const t = world.time;

  // Soft shadow on the platform.
  const airH = Math.max(0, FIELD.groundY - feetY);
  const shadowScale = Math.max(0.4, 1 - airH / 500);
  ctx.fillStyle = `rgba(0,0,0,${0.35 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(x, FIELD.groundY + 8, 46 * shadowScale, 8 * shadowScale, 0, 0, TAU);
  ctx.fill();

  ctx.save();
  ctx.translate(x, feetY);
  ctx.scale(dir, 1);

  const bob = f.pose === 'idle' ? Math.sin(t * 3 + f.side * 2) * 2 : 0;
  const crouchDip = (f.pose === 'crouch' || f.pose === 'block') ? 16 : 0;
  const koFall = f.pose === 'ko' ? 1 : 0;
  if (koFall) {
    // Lying flat on the ground, head to the left.
    ctx.translate(0, -14);
    ctx.rotate(-Math.PI / 2 * 0.92);
    ctx.translate(-20, 0);
  } else {
    ctx.translate(0, -bob - crouchDip);
  }

  const legSwing = f.pose === 'walk' ? Math.sin(f.walkCycle * 0.55) * 14 : 0;
  const jumpTuck = f.pose === 'jump' ? 18 : 0;
  const hipY = -72 + jumpTuck * 0.3;
  const headY = -128 + jumpTuck * 0.3;

  // Legs.
  ctx.strokeStyle = c.dark;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  const kickExt = f.pose === 'kick' ? 58 : 0;
  const kickLift = f.pose === 'kick' ? -26 : 0;
  ctx.beginPath();
  ctx.moveTo(0, hipY);
  ctx.lineTo(-10 - legSwing * 0.5, -6);
  ctx.moveTo(0, hipY);
  ctx.lineTo(12 + legSwing * 0.5 + kickExt, -6 + kickLift);
  ctx.stroke();
  ctx.fillStyle = c.dark;
  ctx.beginPath();
  ctx.ellipse(-10 - legSwing * 0.5, -4, 12, 6, 0, 0, TAU);
  ctx.ellipse(12 + legSwing * 0.5 + kickExt, -4 + kickLift, 13, 6, 0, 0, TAU);
  ctx.fill();

  // Torso: EMBER is broad-shouldered, GALE is slim.
  const torsoW = f.def.id === 'ember' ? 46 : 36;
  ctx.fillStyle = c.main;
  ctx.beginPath();
  ctx.moveTo(-torsoW / 2, hipY + 4);
  ctx.quadraticCurveTo(-torsoW / 2 - 4, headY + 26, -torsoW / 2 + 4, headY + 10);
  ctx.lineTo(torsoW / 2 - 4, headY + 10);
  ctx.quadraticCurveTo(torsoW / 2 + 4, headY + 26, torsoW / 2, hipY + 4);
  ctx.closePath();
  ctx.fill();
  // Belt and trim.
  ctx.fillStyle = c.trim;
  ctx.fillRect(-torsoW / 2, hipY - 6, torsoW, 7);
  ctx.fillStyle = c.light;
  ctx.fillRect(-4, headY + 12, 8, hipY - headY - 18);

  // Head.
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(4, headY, 17, 0, TAU);
  ctx.fill();
  // Headband.
  ctx.fillStyle = c.trim;
  ctx.fillRect(-13, headY - 12, 36, 6);
  // Eyes, always looking toward the foe.
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(12, headY - 2, 2.6, 0, TAU);
  ctx.fill();

  if (f.def.id === 'ember') {
    // Flame hair: three spikes.
    ctx.fillStyle = '#ff5a1f';
    ctx.beginPath();
    ctx.moveTo(-12, headY - 8);
    ctx.lineTo(-20, headY - 34); ctx.lineTo(-6, headY - 20);
    ctx.lineTo(0, headY - 40); ctx.lineTo(8, headY - 20);
    ctx.lineTo(18, headY - 30); ctx.lineTo(16, headY - 8);
    ctx.closePath();
    ctx.fill();
    // Shoulder pads.
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.arc(-torsoW / 2 + 2, headY + 16, 11, 0, TAU);
    ctx.arc(torsoW / 2 - 2, headY + 16, 11, 0, TAU);
    ctx.fill();
  } else {
    // GALE's long hair and flowing scarf.
    ctx.fillStyle = '#0b5f66';
    ctx.beginPath();
    ctx.moveTo(-12, headY - 10);
    ctx.quadraticCurveTo(-26, headY + 30, -18, headY + 52);
    ctx.quadraticCurveTo(-8, headY + 30, -4, headY - 6);
    ctx.closePath();
    ctx.fill();
    const wave = Math.sin(t * 5 + f.side) * 8;
    ctx.strokeStyle = c.light;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-6, headY + 8);
    ctx.quadraticCurveTo(-34, headY + 14 + wave, -52 - Math.abs(wave), headY + 4 + wave);
    ctx.stroke();
  }

  // Arms, posed per action.
  ctx.strokeStyle = c.skin;
  ctx.lineWidth = 9;
  const armSwing = f.pose === 'walk' ? Math.sin(f.walkCycle * 0.55) * 10 : 0;
  if (f.pose === 'punch') {
    // Front arm extended straight out, rear arm guarding.
    ctx.beginPath();
    ctx.moveTo(6, headY + 22); ctx.lineTo(62, headY + 18);
    ctx.stroke();
    ctx.fillStyle = c.main;
    ctx.beginPath();
    ctx.arc(64, headY + 18, 9, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = c.skin;
    ctx.beginPath();
    ctx.moveTo(-4, headY + 22); ctx.lineTo(-16, headY + 40);
    ctx.stroke();
  } else if (f.pose === 'kick') {
    ctx.beginPath();
    ctx.moveTo(6, headY + 22); ctx.lineTo(26, headY + 34);
    ctx.moveTo(-4, headY + 22); ctx.lineTo(-20, headY + 38);
    ctx.stroke();
  } else if (f.pose === 'special') {
    // Both palms forward, charging the fireball.
    ctx.beginPath();
    ctx.moveTo(6, headY + 22); ctx.lineTo(44, headY + 8);
    ctx.moveTo(-2, headY + 26); ctx.lineTo(40, headY + 30);
    ctx.stroke();
    glow(ctx, 52, headY + 18, 26, f.def.id === 'ember' ? 'rgba(255,120,40,0.8)' : 'rgba(60,220,200,0.8)', 0.9);
    ctx.fillStyle = '#fff2c4';
    ctx.beginPath();
    ctx.arc(52, headY + 18, 8, 0, TAU);
    ctx.fill();
  } else if (f.pose === 'block' || f.pose === 'blockstun') {
    // Forearms crossed in front of the face.
    ctx.beginPath();
    ctx.moveTo(6, headY + 22); ctx.lineTo(26, headY - 2);
    ctx.moveTo(-2, headY + 26); ctx.lineTo(20, headY + 2);
    ctx.stroke();
  } else if (f.pose === 'hit') {
    // Recoiling: arms flung back.
    ctx.beginPath();
    ctx.moveTo(6, headY + 22); ctx.lineTo(-18, headY + 6);
    ctx.moveTo(-2, headY + 26); ctx.lineTo(-22, headY + 26);
    ctx.stroke();
  } else if (f.pose === 'win') {
    // Fist raised in victory.
    ctx.beginPath();
    ctx.moveTo(6, headY + 22); ctx.lineTo(22, headY - 22);
    ctx.moveTo(-2, headY + 26); ctx.lineTo(-18, headY + 38);
    ctx.stroke();
    ctx.fillStyle = c.main;
    ctx.beginPath();
    ctx.arc(23, headY - 24, 8, 0, TAU);
    ctx.fill();
  } else {
    // Idle / walk / jump guard.
    ctx.beginPath();
    ctx.moveTo(6, headY + 22); ctx.lineTo(22, headY + 34 + armSwing);
    ctx.moveTo(-2, headY + 26); ctx.lineTo(-14, headY + 38 - armSwing);
    ctx.stroke();
  }
  ctx.restore();

  // Hit flash: a white silhouette blink on the first frames of being hit.
  if (f.pose === 'hit' && f.stateFrame < 4) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x, feetY - 74, 34, 74, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

// ---------------------------------------------------------------- projectiles & effects

function drawProjectiles(ctx, world) {
  for (const p of world.projectiles) {
    const color = world.fighters[p.from].def.id === 'ember' ? '#ff7a2a' : '#2fe8d8';
    glow(ctx, p.x, p.y, 46, color === '#ff7a2a' ? 'rgba(255,122,42,0.55)' : 'rgba(47,232,216,0.55)', 0.9);
    ctx.fillStyle = '#fff2c4';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 11, 0, TAU);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 15, 0, TAU);
    ctx.globalAlpha = 0.75;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const s of world.sparks) {
    const a = s.life / s.max;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.life * 0.5);
    ctx.globalAlpha = a;
    ctx.fillStyle = s.blocked ? '#bfe6ff' : '#ffe066';
    ctx.fillRect(-19, -3.5, 38, 7);
    ctx.fillRect(-3.5, -19, 7, 38);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-9, -2, 18, 4);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawDamageNumbers(ctx, world) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px Arial, sans-serif';
  for (const d of world.damageNumbers) {
    ctx.globalAlpha = Math.min(1, d.life / 20);
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 4;
    ctx.strokeText(d.text, d.x, d.y);
    ctx.fillStyle = d.color;
    ctx.fillText(d.text, d.x, d.y);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- HUD

function healthBar(ctx, x, y, w, hp, flip, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 3, y - 3, w + 6, 26);
  ctx.fillStyle = '#3d0a0a';
  ctx.fillRect(x, y, w, 20);
  // Red lag: the bar drains in two steps, so a hit reads at a glance.
  const frac = Math.max(0, hp / MAX_HP);
  const lag = Math.max(frac, (healthBar.lag?.get(x) ?? frac));
  ctx.fillStyle = '#ff2e2e';
  ctx.fillRect(flip ? x + w * (1 - lag) : x, y, w * lag, 20);
  ctx.fillStyle = color;
  const bw = w * frac;
  if (flip) ctx.fillRect(x + w - bw, y, bw, 20);
  else ctx.fillRect(x, y, bw, 20);
  if (!healthBar.lag) healthBar.lag = new Map();
  healthBar.lag.set(x, Math.max(frac, lag - 0.004));
  ctx.strokeStyle = '#e8d9b0';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 3, y - 3, w + 6, 26);
}

function drawHud(ctx, world) {
  const [a, b] = world.fighters;
  ctx.textAlign = 'left';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 4;
  ctx.fillText('EMBER', 30, 34);
  ctx.textAlign = 'right';
  ctx.fillText('GALE', FIELD.width - 30, 34);
  ctx.shadowBlur = 0;
  ctx.font = '15px Arial, sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.textAlign = 'left';
  ctx.fillText('Crimson Brawler', 30, 56);
  ctx.textAlign = 'right';
  ctx.fillText('Storm Dancer', FIELD.width - 30, 56);

  healthBar(ctx, 30, 64, 480, a.hp, false, '#ff5a2a');
  healthBar(ctx, FIELD.width - 510, 64, 480, b.hp, true, '#1fd8c4');

  // Round pips under each health bar.
  for (let i = 0; i < ROUNDS_TO_WIN; i++) {
    ctx.fillStyle = i < a.roundsWon ? '#ffd76a' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(48 + i * 26, 106, 8, 0, TAU);
    ctx.fill();
    ctx.fillStyle = i < b.roundsWon ? '#ffd76a' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(FIELD.width - 48 - i * 26, 106, 8, 0, TAU);
    ctx.fill();
  }

  // Circular timer in the middle.
  const cx = FIELD.width / 2;
  const cy = 78;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#e8d9b0';
  ctx.lineWidth = 3;
  ctx.stroke();
  const secs = Math.max(0, Math.ceil(world.timerFrames / 60));
  ctx.fillStyle = secs <= 10 ? '#ff5a4a' : '#ffffff';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(secs), cx, cy + 11);

  // Meters above the fighters' names' row, at the bottom corners.
  drawMeter(ctx, 30, FIELD.height - 58, a, false, world.time);
  drawMeter(ctx, FIELD.width - 330, FIELD.height - 58, b, true, world.time);
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText('P1  A/D move · W jump · S block · F punch · G kick · H special', 30, FIELD.height - 16);
  ctx.textAlign = 'right';
  ctx.fillText('P2  ←/→ move · ↑ jump · ↓ block · K punch · L kick · M special', FIELD.width - 30, FIELD.height - 16);
}

function drawMeter(ctx, x, y, f, flip, time) {
  const w = 300;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 3, y - 3, w + 6, 18);
  ctx.fillStyle = '#20242e';
  ctx.fillRect(x, y, w, 12);
  const frac = f.meter / MAX_METER;
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#ff9a3d');
  grad.addColorStop(1, '#ffd76a');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w * frac, 12);
  ctx.strokeStyle = '#e8d9b0';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x - 3, y - 3, w + 6, 18);
  // The SPECIAL READY label floats above the meter, clear of the controls row.
  if (f.meter >= 50) {
    const pulse = 0.75 + 0.25 * Math.sin(time * 5.2);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText('SPECIAL READY', flip ? x + w : x, y - 10);
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- banners & screens

function banner(ctx, text, sub, y, color, size) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `bold ${size}px Arial, sans-serif`;
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  ctx.fillText(text, FIELD.width / 2, y);
  if (sub) {
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(sub, FIELD.width / 2, y + 44);
  }
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(20, 8, 40, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(255, 90, 30, 0.9)';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 96px Arial, sans-serif';
  ctx.fillText('EMBER', FIELD.width / 2, 210);
  ctx.shadowColor = 'rgba(40, 200, 190, 0.9)';
  ctx.fillStyle = '#7ef0e2';
  ctx.fillText('CLASH', FIELD.width / 2, 300);
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('A two-player fighting game — first to two rounds takes the crown', FIELD.width / 2, 352);
  const alpha = 0.78 + 0.22 * Math.abs(Math.sin(world.time * 2.4));
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText('PRESS ENTER', FIELD.width / 2, 420);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px Arial, sans-serif';
  ctx.fillText('P1: A/D move · W jump · S block · F punch · G kick · H special', FIELD.width / 2, 480);
  ctx.fillText('P2: Arrows move/jump/block · K punch · L kick · M special', FIELD.width / 2, 510);
  ctx.fillStyle = '#c8b8e8';
  ctx.font = '16px Arial, sans-serif';
  ctx.fillText('EMBER hits harder · GALE is faster with longer kicks · 50 meter fires a fireball', FIELD.width / 2, 552);
}

function drawPhaseBanner(ctx, world) {
  if (world.phase === PHASE_INTRO) {
    if (world.phaseFrame < INTRO_ROUND_FRAMES) {
      banner(ctx, `ROUND ${world.round}`, '', 300, '#ffd76a', 84);
    } else {
      banner(ctx, 'FIGHT!', '', 300, '#ffffff', 96);
    }
  } else if (world.phase === PHASE_KO) {
    banner(ctx, 'K.O.!', '', 300, '#ff3b2a', 110);
  } else if (world.phase === PHASE_ROUND_END) {
    const winner = world.fighters[world.roundWinner];
    banner(ctx, `${winner.def.name} TAKES ROUND ${world.round}`, '', 300, '#ffd76a', 56);
  } else if (world.phase === PHASE_MATCH_END) {
    const winner = world.fighters[world.matchWinner];
    ctx.fillStyle = 'rgba(10, 4, 24, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    banner(ctx, `${winner.def.name} WINS!`, `Rounds  ${world.fighters[0].roundsWon} – ${world.fighters[1].roundsWon}`, 300, '#ffd76a', 88);
    const alpha = 0.78 + 0.22 * Math.abs(Math.sin(world.time * 2.4));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PRESS ENTER FOR A REMATCH', FIELD.width / 2, 420);
    ctx.globalAlpha = 1;
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10, 4, 24, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  banner(ctx, 'PAUSED', 'Press P to resume', 340, '#ffffff', 72);
}

// ---------------------------------------------------------------- entry point

/** Draw the whole scene for this frame. */
export function render(ctx, world) {
  ctx.save();
  if (world.shake > 0) {
    const s = world.shake;
    ctx.translate((Math.random() - 0.5) * s * 2, (Math.random() - 0.5) * s * 2);
  }
  drawSky(ctx, world);
  for (const c of world.clouds) drawCloud(ctx, c.x, c.y, c.scale, 'rgba(255, 220, 200, 0.55)');
  drawMountains(ctx);
  drawPlatform(ctx, world);
  drawTorch(ctx, 92, world.torchFlicker[0], world.time);
  drawTorch(ctx, FIELD.width - 92, world.torchFlicker[1], world.time + 3);
  drawEmbers(ctx, world);
  // The loser is drawn first so the winner stands in front on the KO frame.
  const order = world.phase === PHASE_KO || world.phase === PHASE_ROUND_END || world.phase === PHASE_MATCH_END
    ? [...world.fighters].sort((a, b) => (a.pose === 'ko' ? -1 : 1))
    : world.fighters;
  for (const f of order) drawFighter(ctx, f, world);
  drawProjectiles(ctx, world);
  drawParticles(ctx, world);
  drawDamageNumbers(ctx, world);
  ctx.restore();

  drawHud(ctx, world);
  drawPhaseBanner(ctx, world);
  if (world.phase === PHASE_TITLE) drawTitle(ctx, world);
  if (world.paused) drawPaused(ctx);
}
