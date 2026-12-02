// The cove simulation: waves, pack spawning, snap combat, pearls, combo
// scoring, powerups, tide surges, boss handling and game over. No DOM here:
// stepWorld takes a plain input object so Node tests can drive the same
// code the browser runs.

import {
  BOSS_CAUSE, BOSS_SCORE, ENEMY_TYPES, ISLAND, POWERUPS, TUNING,
  ellipseDist, islandEdgePoint, islandRadiiForWave, isBossWave,
  pickEnemyType, quotaForWave, spawnIntervalForWave,
} from './config.js';
import { createRng } from './rng.js';
import { createCrab, stepCrab, knockCrab, crabHurtbox, isBurrowed } from './player.js';
import { createEnemy, stepEnemy, knockEnemy, createBoss, stepBoss } from './enemies.js';
import { createFx, burstSand, burstSplash, burstSparkle, burstShell, burstInk, addPopup, addRing, addDeathPop, stepFx } from './particles.js';

export function createWorld(seed) {
  const world = {
    seed,
    rng: createRng(seed),
    time: 0,
    wave: 0,
    waveState: 'banner',
    bannerTimer: 0,
    bannerText: '',
    score: 0,
    bestScore: 0,
    pearls: 0,
    totalKills: 0,
    lives: TUNING.startLives,
    nextShellAt: TUNING.extraShellEvery,
    combo: { chain: 0, mult: 1, timer: 0 },
    bestMult: 1,
    bestChain: 0,
    chainBanner: { text: '', t: 0, maxT: 1.1 },
    crab: createCrab(ISLAND.cx, ISLAND.cy + 40),
    enemies: [],
    warnings: [],
    pearlsArr: [],
    powerups: [],
    active: { shield: false, double: 0, magnet: 0, slow: 0 },
    boss: null,
    killsThisWave: 0,
    quota: 0,
    spawnTimer: 0,
    surge: { countdown: 12, activeT: 0, blend: 0, fired: false },
    waveBestChain: 0,
    wavePearls: 0,
    lastClear: null,
    fx: createFx(),
    events: [],
    trauma: 0,
    hitStop: 0,
    gameOver: false,
    cause: '',
    finalWave: 0,
  };
  startWave(world, 1);
  return world;
}

export function islandRadii(world) {
  const base = islandRadiiForWave(Math.max(1, world.wave));
  const surgeScale = 1 - TUNING.surgeShrink * (world.surge ? world.surge.blend : 0);
  return { rx: base.rx * surgeScale, ry: base.ry * surgeScale };
}

export function startWave(world, wave) {
  world.wave = wave;
  world.killsThisWave = 0;
  world.waveBestChain = 0;
  world.wavePearls = 0;
  world.quota = isBossWave(wave) ? 0 : quotaForWave(wave);
  world.waveState = 'banner';
  world.bannerTimer = 2.5;
  world.bannerText = isBossWave(wave) ? `WAVE ${wave} — THE OCTOPUS RISES` : `WAVE ${wave} — TIDE RISES`;
  world.spawnTimer = 0.9;
  world.warnings = [];
  world.surge = { countdown: world.rng.range(9, 15), activeT: 0, blend: 0, fired: false };
  if (isBossWave(wave)) {
    world.boss = createBoss();
    world.events.push('boss');
  } else {
    world.boss = null;
  }
  world.events.push('wave');
}

function addScore(world, points, x, y, label, size = 30) {
  world.score += points;
  if (label) addPopup(world.fx, x, y - 28, label, '#ffffff', size);
  if (world.score >= world.nextShellAt) {
    world.nextShellAt += TUNING.extraShellEvery;
    if (world.lives < TUNING.maxLives) {
      world.lives += 1;
      addPopup(world.fx, world.crab.x, world.crab.y - 56, 'EXTRA SHELL!', '#7dff8a', 32);
      world.events.push('shell');
    }
  }
}

function refreshCombo(world, seconds = TUNING.comboWindow) {
  world.combo.timer = Math.max(world.combo.timer, seconds);
}

function recomputeMult(world) {
  const before = world.combo.mult;
  world.combo.mult = Math.min(8, 1 + Math.floor(world.combo.chain / 3));
  world.bestMult = Math.max(world.bestMult, world.combo.mult);
  world.bestChain = Math.max(world.bestChain, world.combo.chain);
  world.waveBestChain = Math.max(world.waveBestChain, world.combo.chain);
  if (world.combo.mult > before && world.combo.mult >= 5) {
    world.chainBanner = { text: `CHAIN x${world.combo.mult}!`, t: 1.1, maxT: 1.1 };
    world.events.push('chain');
  }
}

export function hurtCrab(world, cause, fromX, fromY) {
  const crab = world.crab;
  if (world.gameOver || crab.invuln > 0 || isBurrowed(crab)) return false;
  if (world.active.shield) {
    world.active.shield = false;
    crab.invuln = TUNING.invulnTime;
    burstSparkle(world.fx, world.rng, crab.x, crab.y, 20);
    addRing(world.fx, crab.x, crab.y, 80, '#7fd8ff', 6);
    addPopup(world.fx, crab.x, crab.y - 50, 'SHIELD POP!', '#7fd8ff', 30);
    world.events.push('shield');
    knockCrab(crab, fromX, fromY, 240);
    return true;
  }
  world.lives -= 1;
  crab.invuln = TUNING.invulnTime;
  crab.hurtFlash = 0.18;
  world.trauma = Math.min(1, world.trauma + 0.8);
  world.hitStop = Math.max(world.hitStop, 0.07);
  burstShell(world.fx, world.rng, crab.x, crab.y, 24);
  addRing(world.fx, crab.x, crab.y, 90, '#ff2e4d', 7);
  world.combo.chain = 0;
  world.combo.mult = 1;
  world.combo.timer = 0;
  knockCrab(crab, fromX, fromY, 330);
  world.events.push('hurt');
  if (world.lives <= 0) {
    world.gameOver = true;
    world.cause = cause;
    world.finalWave = world.wave;
    world.events.push('gameover');
  }
  return true;
}

function dropPearl(world, x, y) {
  const a = world.rng.angle();
  world.pearlsArr.push({
    x, y,
    vx: Math.cos(a) * 44, vy: Math.sin(a) * 44,
    age: 0, id: world.rng.int(1, 1e9),
  });
}

function maybeDropPowerup(world, x, y) {
  if (!world.rng.chance(0.13)) return;
  const kind = world.rng.pick(Object.keys(POWERUPS));
  world.powerups.push({ x, y, kind, age: 0 });
}

const DEATH_COLORS = {
  hermit: '#ff9f1c', gull: '#ffffff', jelly: '#ff5fb4', urchin: '#b388ff', starfish: '#ff8c42',
};

function killEnemy(world, e) {
  e.dead = true;
  world.killsThisWave += 1;
  world.totalKills += 1;
  world.combo.chain += 1;
  recomputeMult(world);
  refreshCombo(world);
  const points = e.score * world.combo.mult;
  addScore(world, points, e.x, e.y, `+${points}`, world.combo.mult >= 5 ? 34 : 29);
  addDeathPop(world.fx, e.x, e.y, e.r, DEATH_COLORS[e.type] || '#ffffff');
  addRing(world.fx, e.x, e.y, 78, '#ffffff', 6);
  burstSplash(world.fx, world.rng, e.x, e.y, 18);
  burstSand(world.fx, world.rng, e.x, e.y, 30);
  burstSparkle(world.fx, world.rng, e.x, e.y, 10);
  world.hitStop = Math.max(world.hitStop, e.type === 'hermit' ? 0.045 : 0.075);
  world.trauma = Math.min(1, world.trauma + 0.3);
  if (world.rng.chance(ENEMY_TYPES[e.type].pearlChance)) dropPearl(world, e.x, e.y);
  maybeDropPowerup(world, e.x, e.y);
  world.events.push('kill');
}

function damageEnemy(world, e, fromX, fromY) {
  e.hp -= 1;
  e.flash = 0.14;
  knockEnemy(e, fromX, fromY, 270);
  burstSand(world.fx, world.rng, e.x, e.y, 12);
  if (e.hp <= 0) killEnemy(world, e);
  else world.events.push('snap-hit');
}

function resolveSnap(world) {
  const crab = world.crab;
  const arc = world.active.double > 0 ? TUNING.snapArcWide : TUNING.snapArc;
  let hitAny = false;
  for (const e of world.enemies) {
    if (e.dead || e.lastSnapId === crab.snapId) continue;
    if (e.type === 'gull' && e.phase === 'telegraph') continue;
    const dx = e.x - crab.x;
    const dy = e.y - crab.y;
    const d = Math.hypot(dx, dy);
    if (d > TUNING.snapRange + e.r) continue;
    let diff = Math.abs(Math.atan2(dy, dx) - crab.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff <= arc) {
      e.lastSnapId = crab.snapId;
      damageEnemy(world, e, crab.x, crab.y);
      hitAny = true;
    }
  }
  if (world.boss) {
    for (const t of world.boss.tentacles) {
      if (t.phase !== 'stuck' || t.snapped) continue;
      const dx = t.x - crab.x;
      const dy = t.y - crab.y;
      const d = Math.hypot(dx, dy);
      let diff = Math.abs(Math.atan2(dy, dx) - crab.facing);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (d <= TUNING.snapRange + 28 && diff <= arc + 0.15) {
        t.snapped = true;
        t.phase = 'retract';
        t.phaseT = 0;
        world.boss.hp -= 1;
        hitAny = true;
        world.combo.chain += 1;
        recomputeMult(world);
        refreshCombo(world);
        world.hitStop = Math.max(world.hitStop, 0.1);
        world.trauma = Math.min(1, world.trauma + 0.55);
        burstSplash(world.fx, world.rng, t.x, t.y, 30);
        burstSand(world.fx, world.rng, t.x, t.y, 18);
        addRing(world.fx, t.x, t.y, 96, '#ffd166', 7);
        addPopup(world.fx, t.x, t.y - 46, 'TENTACLE SNAPPED!', '#ffd166', 32);
        world.events.push('boss-hit');
        if (world.boss.hp <= 0) {
          world.boss.defeated = true;
          addScore(world, BOSS_SCORE, t.x, t.y, `OCTOPUS DOWN +${BOSS_SCORE}`, 36);
          burstInk(world.fx, world.rng, t.x, t.y, 30);
          world.events.push('boss-down');
        }
      }
    }
  }
  if (hitAny) {
    addRing(world.fx, crab.x + Math.cos(crab.facing) * 62, crab.y + Math.sin(crab.facing) * 62, 62, '#ffffff', 5);
  }
  world.events.push(hitAny ? 'snap-hit-any' : 'snap');
}

function queueSpawn(world, type, radii, clusterAngle = null) {
  const edge = islandEdgePoint(world.rng, radii.rx, radii.ry);
  const a = clusterAngle === null ? edge.angle : clusterAngle + world.rng.range(-0.14, 0.14);
  world.warnings.push({
    x: ISLAND.cx + Math.cos(a) * radii.rx * 0.99,
    y: ISLAND.cy + Math.sin(a) * radii.ry * 0.99,
    t: 0.6, type,
  });
  return a;
}

function stepSpawning(world, dt) {
  if (world.waveState !== 'active') return;
  const radii = islandRadii(world);
  for (let i = world.warnings.length - 1; i >= 0; i--) {
    const w = world.warnings[i];
    w.t -= dt;
    if (w.t <= 0) {
      world.warnings.splice(i, 1);
      world.enemies.push(createEnemy(w.type, w.x, w.y, world.wave, world.rng));
      burstSplash(world.fx, world.rng, w.x, w.y, 10);
    }
  }
  if (isBossWave(world.wave)) {
    // the octopus calls in minions so the boss wave stays crowded
    if (world.boss && !world.boss.defeated) {
      world.boss.minionTimer -= dt;
      const alive = world.enemies.length + world.warnings.length;
      if (world.boss.minionTimer <= 0 && alive < 5) {
        world.boss.minionTimer = 4.2;
        const type = world.rng.pick(['hermit', 'hermit', 'starfish', 'gull', 'jelly']);
        queueSpawn(world, type, radii);
        world.events.push('minion');
      }
    }
    return;
  }
  world.spawnTimer -= dt;
  const alive = world.enemies.length + world.warnings.length;
  const remaining = world.quota - world.killsThisWave - alive;
  if (world.spawnTimer <= 0 && alive < TUNING.aliveCap && remaining > 0) {
    world.spawnTimer = spawnIntervalForWave(world.wave) * world.rng.range(0.7, 1.2);
    const type = pickEnemyType(world.rng, world.wave);
    // hermits arrive in packs of three from wave 2: the cove fills fast
    if (type === 'hermit' && world.wave >= 2 && remaining >= 3 && alive + 3 <= TUNING.aliveCap && world.rng.chance(0.5)) {
      const a = queueSpawn(world, 'hermit', radii);
      queueSpawn(world, 'hermit', radii, a);
      queueSpawn(world, 'hermit', radii, a);
      world.events.push('pack');
    } else {
      queueSpawn(world, type, radii);
    }
  }
}

function stepSurge(world, dt) {
  const surge = world.surge;
  if (world.waveState === 'active' && !surge.fired) {
    surge.countdown -= dt;
    if (surge.countdown <= 0) {
      surge.fired = true;
      surge.activeT = TUNING.surgeSeconds;
      const radii = islandRadii(world);
      for (let i = 0; i < 3; i++) {
        const edge = islandEdgePoint(world.rng, radii.rx, radii.ry);
        world.pearlsArr.push({
          x: ISLAND.cx + (edge.x - ISLAND.cx) * 0.93,
          y: ISLAND.cy + (edge.y - ISLAND.cy) * 0.93,
          vx: 0, vy: 0, age: 0, id: world.rng.int(1, 1e9),
        });
        burstSplash(world.fx, world.rng, edge.x, edge.y, 12);
      }
      addPopup(world.fx, ISLAND.cx, ISLAND.cy - 190, 'TIDE SURGE!', '#7fd8ff', 40);
      world.trauma = Math.min(1, world.trauma + 0.25);
      world.events.push('surge');
    }
  }
  if (surge.activeT > 0) {
    surge.activeT -= dt;
    surge.blend = Math.min(1, surge.blend + dt * 1.6);
  } else {
    surge.blend = Math.max(0, surge.blend - dt * 1.6);
  }
}

function stepPearls(world, dt) {
  const crab = world.crab;
  const radii = islandRadii(world);
  for (let i = world.pearlsArr.length - 1; i >= 0; i--) {
    const p = world.pearlsArr[i];
    p.age += dt;
    const dx = p.x - ISLAND.cx;
    const dy = p.y - ISLAND.cy;
    const d = Math.hypot(dx, dy) || 1;
    p.vx += (dx / d) * 26 * dt;
    p.vy += (dy / d) * 26 * dt;
    if (world.active.magnet > 0) {
      const cdx = crab.x - p.x;
      const cdy = crab.y - p.y;
      const cd = Math.hypot(cdx, cdy) || 1;
      if (cd < 210) {
        p.vx += (cdx / cd) * 950 * dt;
        p.vy += (cdy / cd) * 950 * dt;
      }
    }
    p.vx *= Math.pow(0.12, dt);
    p.vy *= Math.pow(0.12, dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (world.rng.chance(0.1)) burstSparkle(world.fx, world.rng, p.x, p.y, 1);
    const distCrab = Math.hypot(p.x - crab.x, p.y - crab.y);
    if (distCrab < 38 && !isBurrowed(crab)) {
      const edge = ellipseDist(p.x, p.y, radii.rx, radii.ry) > TUNING.edgePearlAt;
      const points = TUNING.pearlBase * world.combo.mult * (edge ? 3 : 1);
      world.pearls += 1;
      world.wavePearls += 1;
      refreshCombo(world, 2);
      addScore(world, points, p.x, p.y, edge ? `EDGE PEARL x3 +${points}` : `+${points}`, edge ? 32 : 26);
      burstSparkle(world.fx, world.rng, p.x, p.y, 12);
      world.events.push(edge ? 'edge-pearl' : 'pearl');
      world.pearlsArr.splice(i, 1);
      continue;
    }
    if (p.age > 14 || ellipseDist(p.x, p.y, radii.rx, radii.ry) > 1.12) {
      world.pearlsArr.splice(i, 1);
    }
  }
}

function stepPowerups(world, dt) {
  const crab = world.crab;
  for (const key of ['double', 'magnet', 'slow']) {
    world.active[key] = Math.max(0, world.active[key] - dt);
  }
  for (let i = world.powerups.length - 1; i >= 0; i--) {
    const p = world.powerups[i];
    p.age += dt;
    if (p.age > 12) { world.powerups.splice(i, 1); continue; }
    if (Math.hypot(p.x - crab.x, p.y - crab.y) < 40 && !isBurrowed(crab)) {
      if (p.kind === 'shield') world.active.shield = true;
      else world.active[p.kind] = POWERUPS[p.kind].time;
      addPopup(world.fx, p.x, p.y - 32, POWERUPS[p.kind].label + '!', POWERUPS[p.kind].color, 28);
      burstSparkle(world.fx, world.rng, p.x, p.y, 16);
      addRing(world.fx, p.x, p.y, 66, POWERUPS[p.kind].color, 5);
      world.events.push('pickup');
      world.powerups.splice(i, 1);
    }
  }
}

function clearWave(world) {
  const bonus = 750 * world.wave;
  world.lastClear = {
    wave: world.wave,
    kills: world.killsThisWave,
    pearls: world.wavePearls,
    bestChain: world.waveBestChain,
    bonus,
  };
  addScore(world, bonus, ISLAND.cx, ISLAND.cy - 130, `WAVE ${world.wave} CLEAR +${bonus}`, 36);
  world.events.push('wave-clear');
  startWave(world, world.wave + 1);
}

function checkWaveClear(world) {
  if (world.waveState !== 'active' || world.gameOver) return;
  if (isBossWave(world.wave)) {
    if (world.boss && world.boss.defeated) clearWave(world);
    return;
  }
  if (world.killsThisWave >= world.quota && world.enemies.length === 0 && world.warnings.length === 0) {
    clearWave(world);
  }
}

export function stepWorld(world, input, dt) {
  world.events = [];
  if (world.gameOver) {
    stepFx(world.fx, dt);
    return world;
  }
  world.time += dt;
  world.trauma = Math.max(0, world.trauma - dt * 1.45);
  if (world.chainBanner.t > 0) world.chainBanner.t -= dt;
  stepSurge(world, dt);
  const radii = islandRadii(world);

  if (world.waveState === 'banner') {
    world.bannerTimer -= dt;
    if (world.bannerTimer <= 0) world.waveState = 'active';
  }

  const slowScale = world.active.slow > 0 ? TUNING.slowFactor : 1;
  stepCrab(world.crab, input, dt, radii, world.active.double > 0);
  if (world.crab.snapFresh) resolveSnap(world);
  if (world.crab.burrowTimer > 0 && world.rng.chance(0.6)) {
    // sand kick while burrowing, rolled on the world stream so replays stay identical
    burstSand(world.fx, world.rng, world.crab.x, world.crab.y + 8, 2);
  }

  stepSpawning(world, dt);

  const hurt = crabHurtbox(world.crab);
  for (const e of world.enemies) {
    if (e.dead) continue;
    const ev = stepEnemy(e, world, dt * slowScale);
    if (ev) world.events.push(ev);
    const d = Math.hypot(e.x - hurt.x, e.y - hurt.y);
    const contact = d < e.r + hurt.r;
    if (e.type === 'jelly' && e.pulsing && d < e.pulseR) {
      hurtCrab(world, e.cause, e.x, e.y);
    } else if (e.type === 'gull') {
      if (e.phase === 'dive' && contact) hurtCrab(world, e.cause, e.x, e.y);
    } else if (contact) {
      hurtCrab(world, e.cause, e.x, e.y);
    }
    // graze: a close pass that does not connect pays a little combo time
    const grazeDist = e.r + hurt.r + TUNING.grazeBand;
    if (!e.grazed && d >= e.r + hurt.r && d < grazeDist && world.crab.invuln <= 0 && !isBurrowed(world.crab)) {
      const toward = (e.vx * (hurt.x - e.x) + e.vy * (hurt.y - e.y)) > 0;
      if (toward || e.type === 'gull' || (e.type === 'starfish' && e.phase === 'dash')) {
        e.grazed = true;
        refreshCombo(world, Math.min(TUNING.comboWindow, world.combo.timer + 0.7));
        addScore(world, 45 * world.combo.mult, e.x, e.y - 12, 'GRAZE', 22);
        world.events.push('graze');
      }
    }
    if (d > grazeDist + 46) e.grazed = false;
  }
  world.enemies = world.enemies.filter((e) => !e.dead);

  if (world.boss && !world.boss.defeated && world.waveState === 'active') {
    const bossEvents = stepBoss(world.boss, world, dt * slowScale);
    for (const ev of bossEvents) {
      world.events.push(ev);
      if (ev === 'tentacle-slam') {
        const t = world.boss.tentacles.find((x) => x.phase === 'slam');
        if (t) {
          burstSplash(world.fx, world.rng, t.x, t.y, 26);
          burstSand(world.fx, world.rng, t.x, t.y, 16);
          addRing(world.fx, t.x, t.y, 84, '#ffffff', 6);
          world.trauma = Math.min(1, world.trauma + 0.4);
          if (Math.hypot(hurt.x - t.x, hurt.y - t.y) < t.r) {
            hurtCrab(world, BOSS_CAUSE, t.x, t.y);
          }
        }
      }
      if (ev === 'ink' && world.boss.ink) burstInk(world.fx, world.rng, world.boss.ink.x, world.boss.ink.y, 26);
    }
  }

  stepPearls(world, dt);
  stepPowerups(world, dt);

  if (world.combo.timer > 0) {
    world.combo.timer -= dt;
    if (world.combo.timer <= 0) {
      world.combo.chain = 0;
      world.combo.mult = 1;
    }
  }

  checkWaveClear(world);
  stepFx(world.fx, dt);
  return world;
}

// Staging helpers for screenshots and tests: place real entities without faking draws.
export function addEnemyAt(world, type, x, y) {
  const e = createEnemy(type, x, y, world.wave, world.rng);
  world.enemies.push(e);
  return e;
}

export function addPearlAt(world, x, y) {
  world.pearlsArr.push({ x, y, vx: 0, vy: 0, age: 0, id: world.rng.int(1, 1e9) });
}

export function setCombo(world, chain, timer = 2.4) {
  world.combo.chain = chain;
  recomputeMult(world);
  world.combo.timer = timer;
}

export function stateHash(world) {
  const parts = [
    world.score, world.lives, world.wave, world.pearls, world.totalKills, world.combo.chain,
    Math.round(world.crab.x * 10), Math.round(world.crab.y * 10),
    world.enemies.length, world.boss ? world.boss.hp : -1,
  ];
  for (const e of world.enemies) parts.push(e.type, Math.round(e.x), Math.round(e.y), e.hp);
  let h = 2166136261;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
