// The cove simulation: waves with named modifiers, pack spawning, snap
// combat, pearls, x12 combo scoring, feats, powerups, tide surges, two
// bosses and game over. No DOM here: stepWorld takes a plain input
// object so Node tests can drive the same code the browser runs.

import {
  BOSS_CAUSE, BOSS_SCORE, ENEMY_TYPES, ISLAND, KING_CRAB_SCORE, POWERUPS, TUNING,
  bossKindForWave, ellipseDist, islandEdgePoint, islandRadiiForWave, isBossWave,
  pickEnemyType, quotaForWave, spawnIntervalForWave,
} from './config.js';
import { createRng } from './rng.js';
import { createCrab, stepCrab, knockCrab, crabHurtbox, isBurrowed } from './player.js';
import { createEnemy, stepEnemy, knockEnemy, createBoss, stepBoss } from './enemies.js';
import { createFx, burstSand, burstSplash, burstSparkle, burstShell, burstInk, addPopup, addRing, addDeathPop, stepFx } from './particles.js';
import { createFeats, createStats, checkFeats, stepFeats } from './feats.js';
import {
  rollModifier, modifierScoreMult, modifierSpeedMult, modifierPearlRolls,
  modifierSurges, modifierQuota,
} from './modifiers.js';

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
    active: { shield: false, double: 0, magnet: 0, slow: 0, frenzy: 0 },
    tideSlow: 0,
    boss: null,
    modifier: null,
    feats: createFeats(),
    stats: createStats(),
    radiiCache: { rx: ISLAND.rx, ry: ISLAND.ry },
    killsThisWave: 0,
    quota: 0,
    spawnTimer: 0,
    surge: { countdown: 12, activeT: 0, blend: 0, fired: false, count: 0, total: 1 },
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
  const bossWave = isBossWave(wave);
  world.modifier = rollModifier(world.rng, wave, bossWave);
  world.quota = bossWave ? 0 : modifierQuota(quotaForWave(wave), world.modifier);
  world.waveState = 'banner';
  world.bannerTimer = 2.5;
  if (bossWave) {
    world.bannerText = bossKindForWave(wave) === 'kingcrab'
      ? `WAVE ${wave} — THE KING CRAB RISES`
      : `WAVE ${wave} — THE OCTOPUS RISES`;
  } else if (world.modifier) {
    world.bannerText = `WAVE ${wave} · ${world.modifier.label}`;
  } else {
    world.bannerText = `WAVE ${wave} — TIDE RISES`;
  }
  world.spawnTimer = 0.9;
  world.warnings = [];
  world.surge = {
    countdown: world.rng.range(9, 15), activeT: 0, blend: 0,
    fired: false, count: 0, total: modifierSurges(world.modifier),
  };
  if (bossWave) {
    world.boss = createBoss(bossKindForWave(wave));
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
  world.combo.mult = Math.min(TUNING.chainCap, 1 + Math.floor(world.combo.chain / 3));
  world.bestMult = Math.max(world.bestMult, world.combo.mult);
  world.bestChain = Math.max(world.bestChain, world.combo.chain);
  world.waveBestChain = Math.max(world.waveBestChain, world.combo.chain);
  if (world.combo.mult > before && (world.combo.mult === 5 || world.combo.mult === 8)) {
    world.chainBanner = { text: `CHAIN x${world.combo.mult}!`, t: 1.1, maxT: 1.1 };
    world.events.push('chain');
  }
  if (world.combo.mult > before && world.combo.mult >= TUNING.chainCap) {
    world.chainBanner = { text: 'PINCH FRENZY x12!', t: 1.3, maxT: 1.3 };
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
  hermit: '#ff9f1c', gull: '#ffffff', jelly: '#ff5fb4', urchin: '#b388ff',
  starfish: '#ff8c42', moray: '#2f9e5f', puffer: '#f2c14e',
};

function killEnemy(world, e, bonus = 0) {
  e.dead = true;
  world.killsThisWave += 1;
  world.totalKills += 1;
  world.stats.kills += 1;
  world.combo.chain += 1;
  recomputeMult(world);
  refreshCombo(world);
  const points = Math.round((e.score + bonus) * world.combo.mult * modifierScoreMult(world.modifier));
  addScore(world, points, e.x, e.y, `+${points}`, world.combo.mult >= 5 ? 34 : 29);
  addDeathPop(world.fx, e.x, e.y, e.r, DEATH_COLORS[e.type] || '#ffffff');
  addRing(world.fx, e.x, e.y, 78, '#ffffff', 6);
  burstSplash(world.fx, world.rng, e.x, e.y, 18);
  burstSand(world.fx, world.rng, e.x, e.y, 30);
  burstSparkle(world.fx, world.rng, e.x, e.y, 10);
  world.hitStop = Math.max(world.hitStop, e.type === 'hermit' ? 0.045 : 0.075);
  world.trauma = Math.min(1, world.trauma + 0.3);
  if (e.deflated) {
    // a puffer snapped mid-inflate bursts into three pearls
    dropPearl(world, e.x, e.y);
    dropPearl(world, e.x, e.y);
    dropPearl(world, e.x, e.y);
    addPopup(world.fx, e.x, e.y - 52, 'PEARL BURST!', '#f7a8ff', 30);
  } else {
    const rolls = modifierPearlRolls(world.modifier);
    for (let i = 0; i < rolls; i++) {
      if (world.rng.chance(ENEMY_TYPES[e.type].pearlChance)) dropPearl(world, e.x, e.y);
    }
  }
  maybeDropPowerup(world, e.x, e.y);
  world.events.push('kill');
}

function damageEnemy(world, e, fromX, fromY) {
  // starfish interrupt: a snap during the dash telegraph breaks the lock
  if (e.type === 'starfish' && e.phase === 'telegraph' && !e.interrupted) {
    e.interrupted = true;
    world.stats.starInterrupts += 1;
    addPopup(world.fx, e.x, e.y - 44, 'INTERRUPTED!', '#ffd166', 26);
    world.events.push('star-interrupt');
  }
  // puffer deflate: a snap while it inflates pops it into pearls
  if (e.type === 'puffer' && e.phase === 'inflate') {
    e.deflated = true;
    world.stats.pufferDeflates += 1;
    world.events.push('puffer-deflate');
    e.hp = 0;
    e.flash = 0.14;
    killEnemy(world, e, 120);
    return;
  }
  // moray interrupt: snap the head mid-lunge for double damage + bonus
  if (e.type === 'moray' && e.phase === 'lunge') {
    world.stats.eelSnaps += 1;
    e.hp -= 2;
    e.flash = 0.14;
    addPopup(world.fx, e.x, e.y - 48, 'EEL SNAPPED!', '#7dff8a', 28);
    world.events.push('eel-snap');
    burstSplash(world.fx, world.rng, e.x, e.y, 16);
    if (e.hp <= 0) killEnemy(world, e, 300);
    else {
      e.phase = 'retreat';
      e.phaseT = 0;
    }
    return;
  }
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
  if (world.boss && world.boss.kind === 'kingcrab' && world.boss.phase === 'stuck' && !world.boss.defeated) {
    const boss = world.boss;
    const dx = boss.x - crab.x;
    const dy = boss.y - crab.y;
    const d = Math.hypot(dx, dy);
    let diff = Math.abs(Math.atan2(dy, dx) - crab.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (d <= TUNING.snapRange + boss.r && diff <= arc + 0.15) {
      boss.hp -= 1;
      boss.flash = 0.16;
      boss.phase = 'recover';
      boss.phaseT = 0;
      hitAny = true;
      world.combo.chain += 1;
      recomputeMult(world);
      refreshCombo(world);
      world.hitStop = Math.max(world.hitStop, 0.1);
      world.trauma = Math.min(1, world.trauma + 0.55);
      burstSand(world.fx, world.rng, boss.x, boss.y, 26);
      burstSparkle(world.fx, world.rng, boss.x, boss.y, 14);
      addRing(world.fx, boss.x, boss.y, 110, '#ffd166', 7);
      addPopup(world.fx, boss.x, boss.y - 90, 'KING SNAPPED!', '#ffd166', 32);
      world.events.push('boss-hit');
      if (boss.hp <= 0) {
        boss.defeated = true;
        world.stats.bossWins += 1;
        addScore(world, KING_CRAB_SCORE, boss.x, boss.y, `KING CRAB DOWN +${KING_CRAB_SCORE}`, 36);
        burstSand(world.fx, world.rng, boss.x, boss.y, 40);
        world.events.push('boss-down');
      }
    }
  }
  if (world.boss && world.boss.kind === 'octopus') {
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
          world.stats.bossWins += 1;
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
      world.enemies.push(createEnemy(w.type, w.x, w.y, world.wave, world.rng, modifierSpeedMult(world.modifier)));
      burstSplash(world.fx, world.rng, w.x, w.y, 10);
    }
  }
  if (isBossWave(world.wave)) {
    // bosses call in help so the wave stays crowded: the octopus summons
    // mixed minions, the King Crab posts hermit guards (cap 3)
    if (world.boss && !world.boss.defeated) {
      world.boss.minionTimer -= dt;
      const alive = world.enemies.length + world.warnings.length;
      const cap = world.boss.kind === 'kingcrab' ? 3 : 5;
      if (world.boss.minionTimer <= 0 && alive < cap) {
        world.boss.minionTimer = world.boss.kind === 'kingcrab' ? 5.0 : 4.2;
        const type = world.boss.kind === 'kingcrab'
          ? 'hermit'
          : world.rng.pick(['hermit', 'hermit', 'starfish', 'gull', 'jelly']);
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
    const type = pickEnemyType(world.rng, world.wave, world.modifier);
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
  if (world.waveState === 'active' && surge.count < surge.total && surge.activeT <= 0) {
    surge.countdown -= dt;
    if (surge.countdown <= 0) {
      surge.fired = true;
      surge.count += 1;
      surge.countdown = world.rng.range(8, 12);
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
    if (surge.activeT <= 0 && !world.gameOver) {
      // rode out the whole surge: the Tide Rider feat counts it
      world.stats.surgesSurvived += 1;
    }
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
      const points = Math.round(TUNING.pearlBase * world.combo.mult * (edge ? 3 : 1) * modifierScoreMult(world.modifier));
      world.pearls += 1;
      world.wavePearls += 1;
      if (edge) world.stats.edgePearls += 1;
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

// TIDE PUSH: the whole cove shoves outward — every intruder is knocked
// to the rim and the tide drags on them for two seconds.
export function applyTidePush(world) {
  const radii = islandRadii(world);
  for (const e of world.enemies) {
    const dx = e.x - ISLAND.cx;
    const dy = e.y - ISLAND.cy;
    const d = Math.hypot(dx, dy) || 1;
    e.x = ISLAND.cx + (dx / d) * radii.rx * 0.93;
    e.y = ISLAND.cy + (dy / d) * radii.ry * 0.93;
    knockEnemy(e, ISLAND.cx, ISLAND.cy, 320);
    if (e.type === 'moray') { e.homeX = e.x; e.homeY = e.y; }
  }
  world.tideSlow = 2;
  addRing(world.fx, ISLAND.cx, ISLAND.cy, Math.min(radii.rx, radii.ry), '#4ecdc4', 10);
  burstSplash(world.fx, world.rng, world.crab.x, world.crab.y, 24);
  world.trauma = Math.min(1, world.trauma + 0.35);
  world.events.push('tide-push');
}

function stepPowerups(world, dt) {
  const crab = world.crab;
  for (const key of ['double', 'magnet', 'slow', 'frenzy']) {
    world.active[key] = Math.max(0, world.active[key] - dt);
  }
  world.tideSlow = Math.max(0, world.tideSlow - dt);
  for (let i = world.powerups.length - 1; i >= 0; i--) {
    const p = world.powerups[i];
    p.age += dt;
    if (p.age > 12) { world.powerups.splice(i, 1); continue; }
    if (Math.hypot(p.x - crab.x, p.y - crab.y) < 40 && !isBurrowed(crab)) {
      if (p.kind === 'shield') world.active.shield = true;
      else if (p.kind === 'tidepush') applyTidePush(world);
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
  world.radiiCache = radii;

  if (world.waveState === 'banner') {
    world.bannerTimer -= dt;
    if (world.bannerTimer <= 0) world.waveState = 'active';
  }

  const slowScale = (world.active.slow > 0 ? TUNING.slowFactor : 1) * (world.tideSlow > 0 ? 0.5 : 1);
  world.crab.frenzy = world.active.frenzy > 0;
  stepCrab(world.crab, input, dt, radii, world.active.double > 0 || world.active.frenzy > 0);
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
    } else if (e.type === 'moray') {
      // the eel only bites mid-lunge; at the edge it is still in the water
      if (e.phase === 'lunge' && contact) hurtCrab(world, e.cause, e.x, e.y);
    } else if (e.type === 'puffer') {
      if (e.phase === 'pop' && d < e.popR) hurtCrab(world, e.cause, e.x, e.y);
      else if (e.phase !== 'pop' && contact) hurtCrab(world, e.cause, e.x, e.y);
    } else if (contact) {
      hurtCrab(world, e.cause, e.x, e.y);
    }
    // graze: a close pass that does not connect pays a little combo time
    const grazeDist = e.r + hurt.r + TUNING.grazeBand;
    if (!e.grazed && d >= e.r + hurt.r && d < grazeDist && world.crab.invuln <= 0 && !isBurrowed(world.crab)) {
      const toward = (e.vx * (hurt.x - e.x) + e.vy * (hurt.y - e.y)) > 0;
      if (toward || e.type === 'gull' || (e.type === 'starfish' && e.phase === 'dash') || (e.type === 'moray' && e.phase === 'lunge')) {
        e.grazed = true;
        world.stats.grazes += 1;
        refreshCombo(world, Math.min(TUNING.comboWindow, world.combo.timer + 0.7));
        addScore(world, Math.round(45 * world.combo.mult * modifierScoreMult(world.modifier)), e.x, e.y - 12, 'GRAZE', 22);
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
      if (ev === 'kc-stuck') {
        burstSand(world.fx, world.rng, world.boss.x, world.boss.y, 30);
        addRing(world.fx, world.boss.x, world.boss.y, 100, '#ffd166', 7);
        addPopup(world.fx, world.boss.x, world.boss.y - 100, 'STUCK — SNAP HIM!', '#ffd166', 30);
        world.trauma = Math.min(1, world.trauma + 0.4);
      }
      if (ev === 'kc-charge') {
        burstSand(world.fx, world.rng, world.boss.x, world.boss.y, 18);
        world.trauma = Math.min(1, world.trauma + 0.25);
      }
      if (ev === 'boss-phase2') {
        addPopup(world.fx, ISLAND.cx, ISLAND.cy - 210, 'OCTOPUS PHASE II!', '#c9a0ff', 36);
        world.trauma = Math.min(1, world.trauma + 0.3);
      }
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
    // the King Crab's body hurts while he circles or charges, never while stuck
    if (world.boss.kind === 'kingcrab' && world.boss.phase !== 'stuck') {
      const bd = Math.hypot(world.boss.x - hurt.x, world.boss.y - hurt.y);
      if (bd < world.boss.r + hurt.r) {
        hurtCrab(world, world.boss.cause, world.boss.x, world.boss.y);
      }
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
  checkFeats(world);
  stepFeats(world, dt);
  stepFx(world.fx, dt);
  return world;
}

// Staging helpers for screenshots and tests: place real entities without faking draws.
export function addEnemyAt(world, type, x, y) {
  const e = createEnemy(type, x, y, world.wave, world.rng, modifierSpeedMult(world.modifier));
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
    world.boss ? world.boss.kind : 'none',
    world.modifier ? world.modifier.id : 'none',
    world.feats ? world.feats.unlocked.length : 0,
    world.stats ? world.stats.grazes + world.stats.edgePearls : 0,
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
