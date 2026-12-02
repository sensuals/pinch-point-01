// Intruders of the cove: hermit chasers, telegraphed gull dives, pulsing
// jellyfish, spiky urchins, dashing starfish, lunging moray eels and
// inflating puffers, plus two bosses — the octopus whose slammed
// tentacles can be snapped, and the King Crab who charges, sticks at
// the rim, and can be snapped while stuck. Step functions mutate one
// enemy and return event strings; world.js owns damage.

import {
  BOSS_CAUSE, ENEMY_TYPES, ISLAND, KING_CRAB_CAUSE, KING_CRAB_SNAPS_TO_WIN,
  PALETTE, ellipseDist, enemySpeedScale,
} from './config.js';

let nextEnemyId = 1;

export function createEnemy(type, x, y, wave, rng, speedMult = 1) {
  const def = ENEMY_TYPES[type];
  return {
    id: nextEnemyId++,
    type,
    x, y, vx: 0, vy: 0,
    hp: def.hp, maxHp: def.hp, r: def.r,
    speed: def.speed * enemySpeedScale(wave) * rng.range(0.9, 1.12) * speedMult,
    score: def.score,
    cause: def.cause,
    phase: type === 'moray' ? 'lurk' : type === 'puffer' ? 'drift' : 'enter',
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
    homeX: x, homeY: y,
    inflateT: 2.2,
    popR: 0,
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

// Moray eel: lurks half-submerged at the water edge, slides along the
// rim toward the crab's side of the cove, draws a lunge line across the
// sand, then strikes fast along it. Snap the head mid-lunge to
// interrupt it for bonus points; a missed lunge retreats to the edge.
export function stepMoray(e, world, dt) {
  const crab = world.crab;
  e.phaseT += dt;
  e.wobble += dt * 3.2;
  if (e.phase === 'lurk') {
    // slide along the rim band toward the crab's angle, staying in the shallows
    const radii = world.radiiCache || { rx: 540, ry: 336 };
    const crabAngle = Math.atan2((crab.y - ISLAND.cy) / radii.ry, (crab.x - ISLAND.cx) / radii.rx);
    const myAngle = Math.atan2((e.y - ISLAND.cy) / radii.ry, (e.x - ISLAND.cx) / radii.rx);
    let diff = crabAngle - myAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const slide = Math.sign(diff) * Math.min(Math.abs(diff), dt * 0.55);
    const a = myAngle + slide;
    const tx = ISLAND.cx + Math.cos(a) * radii.rx * 0.97;
    const ty = ISLAND.cy + Math.sin(a) * radii.ry * 0.97;
    e.vx = (tx - e.x) * 3 + e.knockX;
    e.vy = (ty - e.y) * 3 + e.knockY;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.homeX = e.x;
    e.homeY = e.y;
    if (e.phaseT >= 1.5) {
      e.phase = 'telegraph';
      e.phaseT = 0;
      const dx = crab.x - e.x;
      const dy = crab.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.dashX = dx / d;
      e.dashY = dy / d;
      e.targetX = e.x + e.dashX * 430;
      e.targetY = e.y + e.dashY * 430;
    }
  } else if (e.phase === 'telegraph') {
    e.vx = e.knockX;
    e.vy = e.knockY;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.phaseT >= 0.7) {
      e.phase = 'lunge';
      e.phaseT = 0;
      return 'eel-lunge';
    }
  } else if (e.phase === 'lunge') {
    e.vx = e.dashX * 640;
    e.vy = e.dashY * 640;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.phaseT >= 0.5) {
      e.phase = 'retreat';
      e.phaseT = 0;
      e.squash = -0.3;
    }
  } else if (e.phase === 'retreat') {
    const dx = e.homeX - e.x;
    const dy = e.homeY - e.y;
    const d = Math.hypot(dx, dy) || 1;
    e.vx = (dx / d) * 300 + e.knockX;
    e.vy = (dy / d) * 300 + e.knockY;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (d < 26 || e.phaseT >= 1.4) {
      e.phase = 'lurk';
      e.phaseT = 0;
    }
  }
  return null;
}

// Puffer: drifts in round and slow, then inflates on a visible ring
// timer. Snap it before the timer ends and it bursts into pearls; let
// it pop and a spine ring expands that hurts on contact.
export function stepPuffer(e, world, dt) {
  const crab = world.crab;
  e.phaseT += dt;
  e.wobble += dt * 4;
  if (e.phase === 'drift') {
    const dx = crab.x - e.x;
    const dy = crab.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    e.vx = (dx / d) * e.speed + e.knockX;
    e.vy = (dy / d) * e.speed + e.knockY;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.phaseT >= 2.0 || d < 250) {
      e.phase = 'inflate';
      e.phaseT = 0;
      e.inflateT = 2.2;
    }
  } else if (e.phase === 'inflate') {
    e.vx = e.knockX;
    e.vy = e.knockY;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.phaseT >= e.inflateT) {
      e.phase = 'pop';
      e.phaseT = 0;
      e.popR = 30;
      return 'puffer-pop';
    }
  } else if (e.phase === 'pop') {
    e.popR = 30 + Math.min(1, e.phaseT / 0.4) * 88;
    if (e.phaseT >= 0.45) {
      e.phase = 'recover';
      e.phaseT = 0;
      e.popR = 0;
      e.squash = -0.4;
    }
  } else if (e.phase === 'recover') {
    const dx = crab.x - e.x;
    const dy = crab.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    e.vx = (dx / d) * e.speed * 0.5 + e.knockX;
    e.vy = (dy / d) * e.speed * 0.5 + e.knockY;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.phaseT >= 1.6) {
      e.phase = 'drift';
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
  if (e.type === 'moray') return stepMoray(e, world, dt);
  if (e.type === 'puffer') return stepPuffer(e, world, dt);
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

// ---- Bosses ----

export function createBoss(kind = 'octopus') {
  if (kind === 'kingcrab') return createKingCrab();
  return {
    kind: 'octopus',
    name: 'OCTOPUS',
    hp: 6, maxHp: 6,
    phase2: false,
    tentacles: [],
    spawnTimer: 0.8,
    minionTimer: 2.2,
    inkTimer: 5,
    ink: null,
    defeated: false,
    cause: BOSS_CAUSE,
  };
}

export function bossPhaseLabel(boss) {
  if (!boss) return '';
  if (boss.kind === 'kingcrab') {
    if (boss.phase === 'stuck') return 'STUCK — SNAP HIM!';
    if (boss.phase === 'telegraph') return 'CHARGE INCOMING';
    if (boss.phase === 'charge') return 'CHARGING';
    return boss.hp <= 4 ? 'PHASE II — ENRAGED' : 'CIRCLING';
  }
  return boss.phase2 ? 'PHASE II — AWAKENED' : 'PHASE I';
}

function spawnTentacle(boss, world) {
  const crab = world.crab;
  const spread = world.rng.range(-150, 150);
  const side = world.rng.chance(0.5) ? -1 : 1;
  boss.tentacles.push({
    x: crab.x + spread,
    y: crab.y + world.rng.range(-90, 90),
    fromX: crab.x + side * 560,
    fromY: crab.y + world.rng.range(-160, 160),
    phase: 'telegraph', phaseT: 0, r: 55, snapped: false,
  });
}

export function stepBoss(boss, world, dt) {
  if (boss.kind === 'kingcrab') return stepKingCrab(boss, world, dt);
  const events = [];
  const crab = world.crab;
  // PHASE II at 3 or fewer tentacles left: faster slams, shorter
  // warnings, and an occasional double slam.
  if (!boss.phase2 && boss.hp <= 3) {
    boss.phase2 = true;
    events.push('boss-phase2');
  }
  boss.spawnTimer -= dt;
  if (boss.spawnTimer <= 0 && boss.tentacles.length < 3) {
    boss.spawnTimer = boss.phase2 ? 1.05 : 1.6;
    spawnTentacle(boss, world);
    events.push('tentacle-telegraph');
    if (boss.phase2 && boss.tentacles.length < 3 && world.rng.chance(0.35)) {
      spawnTentacle(boss, world);
      events.push('tentacle-double');
    }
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
  const telegraphTime = boss.phase2 ? 0.55 : 0.7;
  const stuckTime = boss.phase2 ? 0.7 : 0.8;
  for (let i = boss.tentacles.length - 1; i >= 0; i--) {
    const t = boss.tentacles[i];
    t.phaseT += dt;
    if (t.phase === 'telegraph' && t.phaseT >= telegraphTime) {
      t.phase = 'slam'; t.phaseT = 0;
      events.push('tentacle-slam');
    } else if (t.phase === 'slam' && t.phaseT >= 0.16) {
      t.phase = 'stuck'; t.phaseT = 0;
    } else if (t.phase === 'stuck' && t.phaseT >= stuckTime) {
      t.phase = 'retract'; t.phaseT = 0;
    } else if (t.phase === 'retract' && t.phaseT >= 0.5) {
      boss.tentacles.splice(i, 1);
    }
  }
  return events;
}

// ---- King Crab boss ----
// Circles the crab, telegraphs a charge line, then charges. A charge
// that ends at the island rim wedges him in the wet sand: that stuck
// window is when the crab can snap him. Eight snaps win the wave.
export function createKingCrab() {
  return {
    kind: 'kingcrab',
    name: 'KING CRAB',
    hp: KING_CRAB_SNAPS_TO_WIN, maxHp: KING_CRAB_SNAPS_TO_WIN,
    x: ISLAND.cx, y: ISLAND.cy - 220,
    vx: 0, vy: 0, r: 46,
    phase: 'circle', phaseT: 0,
    angle: -Math.PI / 2,
    facing: Math.PI / 2,
    chargeX: 0, chargeY: 0,
    targetX: ISLAND.cx, targetY: ISLAND.cy,
    scuttle: 0, flash: 0, squash: 0,
    minionTimer: 3.2,
    tentacles: [],
    ink: null,
    defeated: false,
    cause: KING_CRAB_CAUSE,
  };
}

export function stepKingCrab(boss, world, dt) {
  const events = [];
  const crab = world.crab;
  boss.phaseT += dt;
  boss.flash = Math.max(0, boss.flash - dt);
  boss.squash += (0 - boss.squash) * Math.min(1, dt * 10);
  const enraged = boss.hp <= 4;
  if (boss.phase === 'circle') {
    boss.angle += dt * (enraged ? 1.25 : 0.9);
    const orbitR = 205;
    const tx = crab.x + Math.cos(boss.angle) * orbitR;
    const ty = crab.y + Math.sin(boss.angle) * orbitR * 0.78;
    boss.vx = (tx - boss.x) * 3.2;
    boss.vy = (ty - boss.y) * 3.2;
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    boss.facing = Math.atan2(crab.y - boss.y, crab.x - boss.x);
    boss.scuttle += dt * 7;
    if (boss.phaseT >= (enraged ? 1.7 : 2.3)) {
      boss.phase = 'telegraph';
      boss.phaseT = 0;
      const dx = crab.x - boss.x;
      const dy = crab.y - boss.y;
      const d = Math.hypot(dx, dy) || 1;
      boss.chargeX = dx / d;
      boss.chargeY = dy / d;
      boss.targetX = boss.x + boss.chargeX * 520;
      boss.targetY = boss.y + boss.chargeY * 520;
      boss.facing = Math.atan2(boss.chargeY, boss.chargeX);
      events.push('kc-telegraph');
    }
  } else if (boss.phase === 'telegraph') {
    boss.squash = -0.18 - Math.sin(boss.phaseT * 14) * 0.05;
    if (boss.phaseT >= 0.8) {
      boss.phase = 'charge';
      boss.phaseT = 0;
      events.push('kc-charge');
    }
  } else if (boss.phase === 'charge') {
    const speed = enraged ? 620 : 555;
    boss.vx = boss.chargeX * speed;
    boss.vy = boss.chargeY * speed;
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    boss.scuttle += dt * 16;
    const radii = world.radiiCache || { rx: 540, ry: 336 };
    const dist = ellipseDist(boss.x, boss.y, radii.rx, radii.ry);
    if (dist >= 0.94) {
      // wedged at the rim: the SNAP window opens
      boss.x = ISLAND.cx + (boss.x - ISLAND.cx) * (0.94 / dist);
      boss.y = ISLAND.cy + (boss.y - ISLAND.cy) * (0.94 / dist);
      boss.phase = 'stuck';
      boss.phaseT = 0;
      boss.squash = -0.4;
      events.push('kc-stuck');
    } else if (boss.phaseT >= 0.62) {
      boss.phase = 'recover';
      boss.phaseT = 0;
    }
  } else if (boss.phase === 'stuck') {
    if (boss.phaseT >= 1.7) {
      boss.phase = 'recover';
      boss.phaseT = 0;
      events.push('kc-free');
    }
  } else if (boss.phase === 'recover') {
    boss.vx *= Math.pow(0.001, dt);
    boss.vy *= Math.pow(0.001, dt);
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    if (boss.phaseT >= 0.9) {
      boss.phase = 'circle';
      boss.phaseT = 0;
      boss.angle = Math.atan2((boss.y - crab.y) / 0.78, boss.x - crab.x);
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

export function drawMoray(ctx, e, time) {
  if (e.phase === 'telegraph' || e.phase === 'lunge') {
    ctx.save();
    ctx.strokeStyle = PALETTE.danger;
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 7]);
    ctx.globalAlpha = e.phase === 'lunge' ? 0.35 : 0.9;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.targetX, e.targetY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(e.targetX, e.targetY, 20 + Math.sin(time * 12) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const heading = e.phase === 'lunge' || e.phase === 'telegraph'
    ? Math.atan2(e.dashY, e.dashX)
    : Math.atan2(e.vy, e.vx);
  // segmented body trailing behind the head, longer while lunging
  const segments = e.phase === 'lunge' ? 7 : 5;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = segments; i >= 1; i--) {
    const back = i * 15;
    const sway = Math.sin(time * 6 + i * 0.9 + e.id) * (e.phase === 'lunge' ? 3 : 7);
    const sx = e.x - Math.cos(heading) * back - Math.sin(heading) * sway;
    const sy = e.y - Math.sin(heading) * back + Math.cos(heading) * sway;
    ctx.strokeStyle = i % 2 ? PALETTE.moray : PALETTE.morayDark;
    ctx.lineWidth = 17 - i * 1.1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(heading) * 10, sy + Math.sin(heading) * 10);
    ctx.stroke();
  }
  ctx.restore();
  shadow(ctx, e.x, e.y, 24, 9, 0.22);
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(heading);
  ctx.scale(1.16, 1.16);
  const jawOpen = e.phase === 'telegraph' ? 0.5 + Math.sin(time * 10) * 0.18 : e.phase === 'lunge' ? 0.85 : 0.2;
  ctx.fillStyle = e.flash > 0 ? '#fff' : PALETTE.moray;
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 13.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.morayDark;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.fillStyle = PALETTE.morayBelly;
  ctx.beginPath();
  ctx.ellipse(4, 5, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // jaws with teeth
  ctx.fillStyle = PALETTE.morayDark;
  ctx.beginPath();
  ctx.moveTo(12, -3);
  ctx.lineTo(30, -3 - jawOpen * 9);
  ctx.lineTo(28, 1);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, 4);
  ctx.lineTo(30, 4 + jawOpen * 9);
  ctx.lineTo(28, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(18 + i * 4.5, -2 - jawOpen * 5);
    ctx.lineTo(20 + i * 4.5, 1);
    ctx.lineTo(22 + i * 4.5, -2 - jawOpen * 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.danger;
  ctx.beginPath();
  ctx.arc(8, -7, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(9, -7, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (e.phase === 'lunge') {
    ctx.save();
    ctx.font = "900 17px system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(18,48,63,0.9)';
    ctx.strokeText('SNAP!', e.x, e.y - 42);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('SNAP!', e.x, e.y - 42);
    ctx.restore();
  }
  flashOverlay(ctx, e, 24);
}

export function drawPuffer(ctx, e, time) {
  glow(ctx, e.x, e.y, 28, PALETTE.puffer, 0.22);
  if (e.phase === 'pop') {
    ctx.save();
    ctx.strokeStyle = PALETTE.pufferDark;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.globalAlpha = Math.max(0, 1 - e.phaseT / 0.45);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(e.x + Math.cos(a) * (e.popR - 16), e.y + Math.sin(a) * (e.popR - 16));
      ctx.lineTo(e.x + Math.cos(a) * e.popR, e.y + Math.sin(a) * e.popR);
      ctx.stroke();
    }
    ctx.strokeStyle = PALETTE.danger;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.popR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  shadow(ctx, e.x, e.y, 23, 9);
  const inflateFrac = e.phase === 'inflate' ? Math.min(1, e.phaseT / e.inflateT) : e.phase === 'pop' ? 1 : 0.25;
  const bodyR = 17 + inflateFrac * 13;
  ctx.save();
  ctx.translate(e.x, e.y + Math.sin(time * 3.4 + e.id) * 2.5);
  ctx.scale(1.16, 1.16);
  const sq = 1 + e.squash * 0.3;
  ctx.scale(sq, 2 - sq > 0 ? 1 - e.squash * 0.25 : 1);
  // spines grow with the inflate
  ctx.strokeStyle = PALETTE.pufferDark;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + e.wobble * 0.15;
    const len = bodyR + 3 + inflateFrac * 9;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * bodyR * 0.8, Math.sin(a) * bodyR * 0.8);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.fillStyle = e.flash > 0 ? '#fff' : PALETTE.puffer;
  ctx.beginPath();
  ctx.arc(0, 0, bodyR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.pufferDark;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.ellipse(0, bodyR * 0.34, bodyR * 0.62, bodyR * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // side fins
  ctx.fillStyle = PALETTE.pufferDark;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * (bodyR + 3), 2, 6, 3.6, side * 0.6 + Math.sin(time * 9 + e.id) * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(-6.5, -4, 2.8, 0, Math.PI * 2);
  ctx.arc(6.5, -4, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 3, 3.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // ring timer: fills as the pop approaches
  if (e.phase === 'inflate') {
    ctx.save();
    ctx.strokeStyle = 'rgba(18,48,63,0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(e.x, e.y, bodyR + 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = inflateFrac > 0.7 ? PALETTE.danger : PALETTE.gold;
    ctx.beginPath();
    ctx.arc(e.x, e.y, bodyR + 16, -Math.PI / 2, -Math.PI / 2 + inflateFrac * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  flashOverlay(ctx, e, 26);
}

export function drawEnemy(ctx, e, time) {
  if (e.type === 'hermit') drawHermit(ctx, e, time);
  else if (e.type === 'gull') drawGull(ctx, e, time);
  else if (e.type === 'jelly') drawJelly(ctx, e, time);
  else if (e.type === 'starfish') drawStarfish(ctx, e, time);
  else if (e.type === 'moray') drawMoray(ctx, e, time);
  else if (e.type === 'puffer') drawPuffer(ctx, e, time);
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

// The octopus head surfaces at the top water edge during its waves, so
// the boss reads as a creature and not just tentacles from off-screen.
export function drawOctopusHead(ctx, boss, radii, time) {
  const x = ISLAND.cx + Math.sin(time * 0.7) * 26;
  const y = ISLAND.cy - radii.ry - 24 + Math.sin(time * 1.6) * 5;
  ctx.save();
  ctx.strokeStyle = 'rgba(234,255,255,0.8)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(x, y + 30, 86 + Math.sin(time * 2.4) * 6, 16, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = boss.phase2 ? '#8a3ffc' : PALETTE.octopus;
  ctx.beginPath();
  ctx.ellipse(x, y, 66, 54, 0, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(x + 40, y + 34, x, y + 30);
  ctx.quadraticCurveTo(x - 40, y + 34, x - 66, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5b21b6';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.fillStyle = '#e7d4ff';
  for (const [ox, oy, r] of [[-30, -26, 7], [22, -34, 5.5], [40, -12, 4.5], [-8, -14, 4]]) {
    ctx.beginPath();
    ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // eyes track the cove; brows drop in phase II
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x + side * 24, y + 2, 13, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.arc(x + side * 24, y + 5, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + side * 22, y + 2, 2, 0, Math.PI * 2);
    ctx.fill();
    if (boss.phase2) {
      ctx.strokeStyle = '#3b1470';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + side * 36, y - 16);
      ctx.lineTo(x + side * 12, y - 8);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = '#3b1470';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(x, y + 22, 10, boss.phase2 ? Math.PI * 1.15 : Math.PI * 0.15, boss.phase2 ? Math.PI * 1.85 : Math.PI * 0.85);
  ctx.stroke();
  ctx.restore();
}

function drawKingClaw(ctx, x, y, angle, size, open) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = PALETTE.kingGold;
  ctx.beginPath();
  ctx.arc(0, 0, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.moveTo(size * 0.25, -size * open);
  ctx.lineTo(size * 1.5, -size * 0.1);
  ctx.lineTo(size * 0.3, size * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(size * 0.25, size * open);
  ctx.lineTo(size * 1.5, size * 0.1);
  ctx.lineTo(size * 0.3, -size * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawKingCrab(ctx, boss, time) {
  if (boss.phase === 'telegraph' || boss.phase === 'charge') {
    ctx.save();
    ctx.strokeStyle = PALETTE.danger;
    ctx.lineWidth = 6;
    ctx.setLineDash([14, 9]);
    ctx.globalAlpha = boss.phase === 'charge' ? 0.3 : 0.9;
    ctx.beginPath();
    ctx.moveTo(boss.x, boss.y);
    ctx.lineTo(boss.targetX, boss.targetY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(boss.targetX, boss.targetY, 26 + Math.sin(time * 12) * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = PALETTE.kingCrab;
  ctx.beginPath();
  ctx.ellipse(boss.x, boss.y + 16, 96, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  shadow(ctx, boss.x, boss.y, 78, 24, 0.34);
  ctx.save();
  ctx.translate(boss.x, boss.y);
  ctx.scale(2.15, 2.15);
  ctx.rotate(boss.facing + Math.PI / 2);
  const sx = 1 + boss.squash * 0.3;
  const sy = 1 - boss.squash * 0.26;
  ctx.scale(sx, sy);
  ctx.strokeStyle = PALETTE.kingCrabDark;
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const swing = Math.sin(boss.scuttle + i * 1.1 + (side > 0 ? 0 : Math.PI)) * 7;
      const hipY = -8 + i * 11;
      ctx.beginPath();
      ctx.moveTo(side * 22, hipY);
      ctx.lineTo(side * 40, hipY + 4 + swing * 0.4);
      ctx.lineTo(side * 50, hipY + 14 + swing);
      ctx.stroke();
    }
  }
  ctx.fillStyle = boss.flash > 0 ? '#ffffff' : PALETTE.kingCrab;
  ctx.beginPath();
  ctx.ellipse(0, 0, 32, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.kingCrabDark;
  ctx.lineWidth = 3.4;
  ctx.stroke();
  // crown spikes: the king reads at thumbnail size
  ctx.fillStyle = PALETTE.kingGold;
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-17, -16);
  ctx.lineTo(-17, -30);
  ctx.lineTo(-9, -21);
  ctx.lineTo(-3, -33);
  ctx.lineTo(3, -21);
  ctx.lineTo(9, -31);
  ctx.lineTo(15, -20);
  ctx.lineTo(15, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,227,179,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 4, 19, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.strokeStyle = PALETTE.kingCrabDark;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(side * 8, -16);
    ctx.lineTo(side * 11, -26);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(side * 11, -28, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.danger;
    ctx.beginPath();
    ctx.arc(side * 11, -29, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  const charging = boss.phase === 'charge' || boss.phase === 'telegraph';
  for (const side of [-1, 1]) {
    drawKingClaw(ctx, side * 29, charging ? -32 : -25, side * 0.5 - Math.PI / 2, 16.5, charging ? 0.2 : 0.6);
  }
  ctx.restore();
  if (boss.phase === 'stuck') {
    ctx.save();
    const pulse = 1 + Math.sin(time * 12) * 0.12;
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(boss.x, boss.y, 62 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = "900 24px system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(18,48,63,0.92)';
    ctx.strokeText('SNAP!', boss.x, boss.y - 82);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('SNAP!', boss.x, boss.y - 82);
    ctx.fillStyle = PALETTE.gold;
    for (let i = 0; i < 3; i++) {
      const a = time * 3 + i * 2.1;
      ctx.beginPath();
      ctx.arc(boss.x + Math.cos(a) * 30, boss.y - 52 + Math.sin(a) * 7, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
