// Intruders of the cove: hermit chasers, telegraphed gull dives, pulsing
// jellyfish, spiky urchins, dashing starfish, and the octopus boss whose
// slammed tentacles can be snapped. Step functions mutate one enemy and
// return event strings; world.js owns damage.

import { BOSS_CAUSE, ENEMY_TYPES, PALETTE, enemySpeedScale } from './config.js';

let nextEnemyId = 1;

export function createEnemy(type, x, y, wave, rng) {
  const def = ENEMY_TYPES[type];
  return {
    id: nextEnemyId++,
    type,
    x, y, vx: 0, vy: 0,
    hp: def.hp, maxHp: def.hp, r: def.r,
    speed: def.speed * enemySpeedScale(wave) * rng.range(0.9, 1.12),
    score: def.score,
    cause: def.cause,
    phase: 'enter',
    phaseT: 0,
    wobble: rng.angle(),
    spin: rng.angle(),
    flash: 0, squash: 0,
    knockX: 0, knockY: 0,
    grazed: false,
    lastSnapId: -1,
    targetX: x, targetY: y,
    dashX: 0, dashY: 0,
    pulseR: 96,
    pulsing: false,
    dead: false,
  };
}

export function stepHermit(e, world, dt) {
  const crab = world.crab;
  const dx = crab.x - e.x;
  const dy = crab.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  e.wobble += dt * 7;
  const sway = Math.sin(e.wobble) * 22;
  e.vx = (dx / d) * e.speed + (-dy / d) * sway + e.knockX;
  e.vy = (dy / d) * e.speed + (dx / d) * sway + e.knockY;
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  return null;
}

export function stepGull(e, world, dt) {
  const crab = world.crab;
  e.phaseT += dt;
  if (e.phase === 'enter') {
    // circle in from the water toward a point above the crab
    const dx = crab.x - e.x;
    const dy = crab.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    e.vx = (dx / d) * e.speed * 1.7 + e.knockX;
    e.vy = (dy / d) * e.speed * 1.7 + e.knockY;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (d < 215 || e.phaseT > 1.6) {
      e.phase = 'telegraph';
      e.phaseT = 0;
      e.targetX = crab.x;
      e.targetY = crab.y;
    }
  } else if (e.phase === 'telegraph') {
    // hover and shadow-lock: the target ring is the readable warning
    e.x += (e.targetX - e.x) * Math.min(1, dt * 2.2);
    e.y += (e.targetY - 124 - e.y) * Math.min(1, dt * 2.2);
    if (e.phaseT >= 0.7) {
      e.phase = 'dive';
      e.phaseT = 0;
      e.diveFromX = e.x;
      e.diveFromY = e.y;
      return 'gull-dive';
    }
  } else if (e.phase === 'dive') {
    const t = Math.min(1, e.phaseT / 0.38);
    e.x = e.diveFromX + (e.targetX - e.diveFromX) * t;
    e.y = e.diveFromY + (e.targetY - e.diveFromY) * t;
    if (t >= 1) {
      e.phase = 'recover';
      e.phaseT = 0;
      e.squash = -0.4;
    }
  } else if (e.phase === 'recover') {
    e.y -= 46 * dt;
    if (e.phaseT >= 0.65) {
      e.phase = 'enter';
      e.phaseT = 0;
    }
  }
  return null;
}

export function stepJelly(e, world, dt) {
  const crab = world.crab;
  e.phaseT += dt;
  e.pulsing = false;
  const dx = crab.x - e.x;
  const dy = crab.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const drift = e.phase === 'pulse' ? 0.25 : 1;
  e.vx = (dx / d) * e.speed * drift + e.knockX;
  e.vy = (dy / d) * e.speed * drift + e.knockY;
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  if (e.phase === 'enter' && e.phaseT >= 1.4) { e.phase = 'telegraph'; e.phaseT = 0; }
  else if (e.phase === 'telegraph' && e.phaseT >= 0.6) { e.phase = 'pulse'; e.phaseT = 0; e.pulsing = true; return 'jelly-pulse'; }
  else if (e.phase === 'pulse') {
    e.pulsing = e.phaseT < 0.25;
    if (e.phaseT >= 0.9) { e.phase = 'enter'; e.phaseT = 0; }
  }
  return null;
}

export function stepUrchin(e, world, dt) {
  const crab = world.crab;
  const dx = crab.x - e.x;
  const dy = crab.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  e.vx = (dx / d) * e.speed + e.knockX;
  e.vy = (dy / d) * e.speed + e.knockY;
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  e.wobble += dt * 2.4;
  return null;
}

// Starfish: drifts in spinning slowly, stops to lock a dash line at the
// crab (the dashed line is the warning), then spins straight through it.
export function stepStarfish(e, world, dt) {
  const crab = world.crab;
  e.phaseT += dt;
  if (e.phase === 'enter') {
    e.spin += dt * 2.2;
    const dx = crab.x - e.x;
    const dy = crab.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    e.vx = (dx / d) * e.speed + e.knockX;
    e.vy = (dy / d) * e.speed + e.knockY;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.phaseT >= 1.15 && d < 330) {
      e.phase = 'telegraph';
      e.phaseT = 0;
      e.dashX = dx / d;
      e.dashY = dy / d;
      e.targetX = e.x + e.dashX * 300;
      e.targetY = e.y + e.dashY * 300;
    }
  } else if (e.phase === 'telegraph') {
    e.spin += dt * 5;
    e.vx = e.knockX;
    e.vy = e.knockY;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.phaseT >= 0.6) {
      e.phase = 'dash';
      e.phaseT = 0;
      return 'star-dash';
    }
  } else if (e.phase === 'dash') {
    e.spin += dt * 15;
    e.vx = e.dashX * 545;
    e.vy = e.dashY * 545;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.phaseT >= 0.5) {
      e.phase = 'recover';
      e.phaseT = 0;
      e.squash = -0.35;
    }
  } else if (e.phase === 'recover') {
    e.spin += dt * 1.4;
    e.vx = e.knockX;
    e.vy = e.knockY;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.phaseT >= 0.65) {
      e.phase = 'enter';
      e.phaseT = 0;
    }
  }
  return null;
}

export function stepEnemy(e, world, dt) {
  e.flash = Math.max(0, e.flash - dt);
  e.squash += (0 - e.squash) * Math.min(1, dt * 12);
  e.knockX *= Math.pow(0.0005, dt);
  e.knockY *= Math.pow(0.0005, dt);
  if (e.type === 'hermit') return stepHermit(e, world, dt);
  if (e.type === 'gull') return stepGull(e, world, dt);
  if (e.type === 'jelly') return stepJelly(e, world, dt);
  if (e.type === 'starfish') return stepStarfish(e, world, dt);
  return stepUrchin(e, world, dt);
}

export function knockEnemy(e, fromX, fromY, power) {
  const dx = e.x - fromX;
  const dy = e.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  e.knockX = (dx / d) * power;
  e.knockY = (dy / d) * power;
  e.squash = -0.4;
  e.flash = 0.14;
}

// ---- Octopus boss ----

export function createBoss() {
  return {
    hp: 6, maxHp: 6,
    tentacles: [],
    spawnTimer: 0.8,
    minionTimer: 2.2,
    inkTimer: 5,
    ink: null,
    defeated: false,
    cause: BOSS_CAUSE,
  };
}

export function stepBoss(boss, world, dt) {
  const events = [];
  const crab = world.crab;
  boss.spawnTimer -= dt;
  if (boss.spawnTimer <= 0 && boss.tentacles.length < 3) {
    boss.spawnTimer = 1.6;
    const spread = world.rng.range(-150, 150);
    const side = world.rng.chance(0.5) ? -1 : 1;
    boss.tentacles.push({
      x: crab.x + spread,
      y: crab.y + world.rng.range(-90, 90),
      fromX: crab.x + side * 560,
      fromY: crab.y + world.rng.range(-160, 160),
      phase: 'telegraph', phaseT: 0, r: 55, snapped: false,
    });
    events.push('tentacle-telegraph');
  }
  boss.inkTimer -= dt;
  if (boss.inkTimer <= 0 && !boss.ink) {
    boss.inkTimer = 7;
    boss.ink = { x: crab.x, y: crab.y, r: 125, t: 3 };
    events.push('ink');
  }
  if (boss.ink) {
    boss.ink.t -= dt;
    if (boss.ink.t <= 0) boss.ink = null;
  }
  for (let i = boss.tentacles.length - 1; i >= 0; i--) {
    const t = boss.tentacles[i];
    t.phaseT += dt;
    if (t.phase === 'telegraph' && t.phaseT >= 0.7) {
      t.phase = 'slam'; t.phaseT = 0;
      events.push('tentacle-slam');
    } else if (t.phase === 'slam' && t.phaseT >= 0.16) {
      t.phase = 'stuck'; t.phaseT = 0;
    } else if (t.phase === 'stuck' && t.phaseT >= 0.8) {
      t.phase = 'retract'; t.phaseT = 0;
    } else if (t.phase === 'retract' && t.phaseT >= 0.5) {
      boss.tentacles.splice(i, 1);
    }
  }
  return events;
}

// ---- Drawing ----

function shadow(ctx, x, y, rx, ry, alpha = 0.3) {
  ctx.fillStyle = `rgba(110,60,10,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x + 3, y + ry * 0.7, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function glow(ctx, x, y, r, color, alpha = 0.2) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.35, r * 1.25, r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function flashOverlay(ctx, e, r) {
  if (e.flash <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(0.85, e.flash * 6);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawHermit(ctx, e, time) {
  glow(ctx, e.x, e.y, 24, '#ff9f1c', 0.14);
  shadow(ctx, e.x, e.y, 24, 9);
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.scale(1.16, 1.16);
  const sq = 1 + e.squash * 0.3;
  ctx.scale(sq, 2 - sq > 0 ? 1 - e.squash * 0.25 : 1);
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const swing = Math.sin(time * 10 + i * 1.4 + (side > 0 ? 0 : 2)) * 4;
      ctx.beginPath();
      ctx.moveTo(side * 12, 2 + i * 6);
      ctx.lineTo(side * 22, 8 + i * 5 + swing);
      ctx.stroke();
    }
  }
  ctx.fillStyle = e.flash > 0 ? '#fff' : PALETTE.hermitShell;
  ctx.beginPath();
  ctx.arc(0, 0, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0.4, Math.PI * 1.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(1, 1, 6.5, 0.4, Math.PI * 1.8);
  ctx.stroke();
  ctx.fillStyle = PALETTE.crabRed;
  ctx.beginPath();
  ctx.arc(-14, -10, 7.2, 0, Math.PI * 2);
  ctx.arc(14, -10, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(-4.5, -16, 2.9, 0, Math.PI * 2);
  ctx.arc(4.5, -16, 2.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  flashOverlay(ctx, e, 24);
}

export function drawGull(ctx, e, time) {
  // telegraph ring + shadow at the locked target: the warning a player dodges
  if (e.phase === 'telegraph' || e.phase === 'dive') {
    const t = e.phase === 'telegraph' ? Math.min(1, e.phaseT / 0.7) : 1;
    ctx.save();
    ctx.strokeStyle = PALETTE.danger;
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(e.targetX, e.targetY, 32 + Math.sin(time * 10) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.18 + t * 0.16;
    ctx.fillStyle = PALETTE.danger;
    ctx.beginPath();
    ctx.arc(e.targetX, e.targetY, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    shadow(ctx, e.targetX, e.targetY, 18 + t * 9, 7 + t * 3, 0.34);
  }
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.scale(1.16, 1.16);
  const diving = e.phase === 'dive';
  const flap = diving ? 0.15 : Math.sin(time * 16 + e.id) * 0.55;
  ctx.rotate(diving ? Math.atan2(e.targetY - e.diveFromY, e.targetX - e.diveFromX) : 0);
  ctx.fillStyle = e.flash > 0 ? '#ffe3e3' : PALETTE.gullWhite;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * (0.5 + flap * 0.5));
    ctx.beginPath();
    ctx.ellipse(side * 18, 0, 18, 7, side * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9fb4bf';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.gullBeak;
  ctx.beginPath();
  ctx.moveTo(16, -2.8);
  ctx.lineTo(28, 0);
  ctx.lineTo(16, 2.8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(9.5, -3.8, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  flashOverlay(ctx, e, 22);
}

export function drawJelly(ctx, e, time) {
  glow(ctx, e.x, e.y, 30, PALETTE.jellyPink, 0.22);
  if (e.phase === 'telegraph' || e.phase === 'pulse') {
    const t = e.phase === 'telegraph' ? Math.min(1, e.phaseT / 0.6) : 1;
    ctx.save();
    ctx.strokeStyle = PALETTE.jellyPink;
    ctx.lineWidth = 3.5;
    ctx.globalAlpha = 0.4 + t * 0.45;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.pulseR * t, 0, Math.PI * 2);
    ctx.stroke();
    if (e.phase === 'pulse') {
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = PALETTE.jellyPink;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.pulseR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  shadow(ctx, e.x, e.y, 23, 9, 0.2);
  ctx.save();
  ctx.translate(e.x, e.y + Math.sin(time * 3 + e.id * 2) * 3);
  ctx.scale(1.16, 1.16);
  const pulse = 1 + Math.sin(time * 5 + e.id) * 0.07 + e.squash * 0.2;
  ctx.scale(pulse, 2 - pulse > 0 ? 1 - (pulse - 1) * 0.7 : 1);
  ctx.strokeStyle = PALETTE.jellyPink;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 7.5, 8);
    ctx.quadraticCurveTo(i * 7.5 + Math.sin(time * 6 + i) * 5, 19, i * 8.5, 29 + Math.cos(time * 5 + i) * 3);
    ctx.stroke();
  }
  ctx.fillStyle = e.flash > 0 ? '#fff' : 'rgba(255,95,180,0.9)';
  ctx.beginPath();
  ctx.arc(0, 2, 22, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(15, 13, 0, 11);
  ctx.quadraticCurveTo(-15, 13, -22, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.arc(-7.5, -7.5, 5.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(-6.5, -1, 2.6, 0, Math.PI * 2);
  ctx.arc(6.5, -1, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  flashOverlay(ctx, e, 26);
}

export function drawUrchin(ctx, e, time) {
  glow(ctx, e.x, e.y, 26, PALETTE.urchin, 0.16);
  shadow(ctx, e.x, e.y, 23, 9);
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.scale(1.16, 1.16);
  ctx.rotate(e.wobble * 0.15);
  ctx.strokeStyle = PALETTE.urchin;
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const len = 26 + Math.sin(time * 4 + i) * 2.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 9.5, Math.sin(a) * 9.5);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.fillStyle = e.flash > 0 ? '#fff' : PALETTE.urchin;
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.danger;
  ctx.beginPath();
  ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
  ctx.fill();
  if (e.hp < e.maxHp) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(1, -1);
    ctx.lineTo(-3, 6);
    ctx.stroke();
  }
  ctx.restore();
  flashOverlay(ctx, e, 24);
}

function starPath(ctx, outer, inner) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function drawStarfish(ctx, e, time) {
  glow(ctx, e.x, e.y, 28, PALETTE.starfish, 0.24);
  if (e.phase === 'telegraph' || e.phase === 'dash') {
    // the locked dash line: step off it or burrow through it
    ctx.save();
    ctx.strokeStyle = PALETTE.danger;
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 7]);
    ctx.globalAlpha = e.phase === 'dash' ? 0.35 : 0.9;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.targetX, e.targetY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(e.targetX, e.targetY, 20 + Math.sin(time * 12) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  shadow(ctx, e.x, e.y, 24, 9);
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.scale(1.16, 1.16);
  ctx.rotate(e.spin || 0);
  const sq = 1 + e.squash * 0.3;
  ctx.scale(sq, 2 - sq > 0 ? 1 - e.squash * 0.25 : 1);
  ctx.fillStyle = e.flash > 0 ? '#fff' : PALETTE.starfish;
  starPath(ctx, 24, 11.5);
  ctx.fill();
  ctx.strokeStyle = PALETTE.starfishDark;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.fillStyle = '#ffd9a8';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 14, Math.sin(a) * 14, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  flashOverlay(ctx, e, 24);
}

export function drawEnemy(ctx, e, time) {
  if (e.type === 'hermit') drawHermit(ctx, e, time);
  else if (e.type === 'gull') drawGull(ctx, e, time);
  else if (e.type === 'jelly') drawJelly(ctx, e, time);
  else if (e.type === 'starfish') drawStarfish(ctx, e, time);
  else drawUrchin(ctx, e, time);
  if (e.maxHp > 1 && e.hp < e.maxHp) {
    ctx.save();
    ctx.fillStyle = 'rgba(18,48,63,0.6)';
    ctx.fillRect(e.x - 17, e.y - e.r - 18, 34, 5.5);
    ctx.fillStyle = '#7dff8a';
    ctx.fillRect(e.x - 17, e.y - e.r - 18, 34 * (e.hp / e.maxHp), 5.5);
    ctx.restore();
  }
}

export function drawTentacle(ctx, t, time) {
  if (t.phase === 'telegraph') {
    ctx.save();
    ctx.strokeStyle = PALETTE.danger;
    ctx.lineWidth = 4;
    ctx.setLineDash([9, 6]);
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.17;
    ctx.fillStyle = PALETTE.danger;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.danger;
    ctx.font = "900 32px system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', t.x, t.y - t.r - 15);
    ctx.restore();
    return;
  }
  const lift = t.phase === 'slam' ? 0 : t.phase === 'stuck' ? 6 : 26 * Math.min(1, t.phaseT / 0.5);
  ctx.save();
  ctx.strokeStyle = PALETTE.octopus;
  ctx.lineCap = 'round';
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.moveTo(t.fromX, t.fromY);
  const midX = (t.fromX + t.x) / 2;
  const midY = (t.fromY + t.y) / 2 - 70 - lift;
  ctx.quadraticCurveTo(midX, midY, t.x, t.y - lift * 0.4);
  ctx.stroke();
  ctx.strokeStyle = '#9a72c4';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(t.fromX, t.fromY);
  ctx.quadraticCurveTo(midX, midY, t.x, t.y - lift * 0.4);
  ctx.stroke();
  // suckers along the arm
  ctx.fillStyle = '#e7d4ff';
  for (let i = 1; i <= 4; i++) {
    const s = i / 5;
    const px = (1 - s) * (1 - s) * t.fromX + 2 * (1 - s) * s * midX + s * s * t.x;
    const py = (1 - s) * (1 - s) * t.fromY + 2 * (1 - s) * s * midY + s * s * (t.y - lift * 0.4);
    ctx.beginPath();
    ctx.arc(px, py, 4.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.octopus;
  ctx.beginPath();
  ctx.arc(t.x, t.y - lift * 0.4, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e7d4ff';
  ctx.beginPath();
  ctx.arc(t.x, t.y - lift * 0.4, 8.5, 0, Math.PI * 2);
  ctx.fill();
  if (t.phase === 'stuck') {
    const pulse = 1 + Math.sin(time * 12) * 0.12;
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 32 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = "900 19px system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(18,48,63,0.9)';
    ctx.strokeText('SNAP!', t.x, t.y - 47);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('SNAP!', t.x, t.y - 47);
  }
  ctx.restore();
}

export function drawInk(ctx, ink, time) {
  if (!ink) return;
  ctx.save();
  ctx.globalAlpha = Math.min(0.42, ink.t * 0.24);
  ctx.fillStyle = '#241a3d';
  for (let i = 0; i < 5; i++) {
    const a = i * 1.7 + Math.sin(time + i) * 0.2;
    ctx.beginPath();
    ctx.arc(ink.x + Math.cos(a) * ink.r * 0.4, ink.y + Math.sin(a) * ink.r * 0.3, ink.r * (0.42 + (i % 3) * 0.1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
