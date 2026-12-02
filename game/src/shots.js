// Screenshot staging: builds cove states ordinary play reaches (a wave-3 snap
// with a gull telegraph up, the title, an octopus tentacle stuck and ready to
// snap, a finished run) so captures show the real game at its best.

import { ISLAND } from './config.js';
import { addEnemyAt, addPearlAt, setCombo, startWave } from './world.js';
import { burstSand, burstSplash, burstSparkle, addPopup } from './particles.js';

function resetForShot(world, wave, score, lives, pearls) {
  world.enemies = [];
  world.warnings = [];
  world.pearlsArr = [];
  world.powerups = [];
  world.boss = null;
  world.gameOver = false;
  world.cause = '';
  world.score = score;
  world.lives = lives;
  world.pearls = pearls;
  world.nextShellAt = score + 15000;
  startWave(world, wave);
  world.waveState = 'active';
  world.bannerTimer = 0;
  world.events = [];
  world.trauma = 0;
  world.hitStop = 0;
}

function stageCover(world) {
  resetForShot(world, 3, 12450, 3, 17);
  world.killsThisWave = 6;
  setCombo(world, 12, 2.3);
  const crab = world.crab;
  crab.x = ISLAND.cx - 120;
  crab.y = ISLAND.cy + 30;
  crab.facing = -0.45;
  crab.snapTimer = 0.11;
  crab.snapSide = 1;
  crab.scuttle = 2.2;
  crab.invuln = 0;
  crab.burrowTimer = 0;
  crab.burrowCooldown = 0.9;
  world.active.shield = true;

  const hermit = addEnemyAt(world, 'hermit', crab.x + 74, crab.y - 34);
  hermit.flash = 0.08;
  addEnemyAt(world, 'hermit', crab.x - 210, crab.y + 110);
  const gull = addEnemyAt(world, 'gull', ISLAND.cx + 210, ISLAND.cy - 190);
  gull.phase = 'telegraph';
  gull.phaseT = 0.45;
  gull.targetX = ISLAND.cx + 150;
  gull.targetY = ISLAND.cy - 60;
  const jelly = addEnemyAt(world, 'jelly', ISLAND.cx - 300, ISLAND.cy - 110);
  jelly.phase = 'telegraph';
  jelly.phaseT = 0.35;
  addEnemyAt(world, 'urchin', ISLAND.cx + 90, ISLAND.cy + 170);
  addEnemyAt(world, 'hermit', ISLAND.cx + 320, ISLAND.cy + 60);

  addPearlAt(world, crab.x + 120, crab.y + 40);
  addPearlAt(world, ISLAND.cx + 380, ISLAND.cy - 40);
  addPearlAt(world, ISLAND.cx - 60, ISLAND.cy + 190);
  addPearlAt(world, ISLAND.cx + 240, ISLAND.cy + 150);
  world.powerups.push({ x: ISLAND.cx - 180, y: ISLAND.cy - 190, kind: 'double', age: 0 });

  burstSand(world.fx, world.rng, hermit.x, hermit.y, 10);
  burstSparkle(world.fx, world.rng, crab.x + 90, crab.y - 20, 8);
  addPopup(world.fx, ISLAND.cx + 380, ISLAND.cy - 84, 'EDGE PEARL x3 +750', '#ffd166', 24);
  addPopup(world.fx, hermit.x + 10, hermit.y - 44, '+500', '#ffffff', 23);
  return 'playing';
}

function stageTitle(world) {
  resetForShot(world, 1, 0, 3, 0);
  world.crab.x = ISLAND.cx;
  world.crab.y = ISLAND.cy + 90;
  addEnemyAt(world, 'hermit', ISLAND.cx - 300, ISLAND.cy + 60);
  addEnemyAt(world, 'jelly', ISLAND.cx + 300, ISLAND.cy - 60);
  addPearlAt(world, ISLAND.cx + 140, ISLAND.cy + 150);
  addPearlAt(world, ISLAND.cx - 170, ISLAND.cy - 120);
  return 'title';
}

function stageBoss(world) {
  resetForShot(world, 5, 28900, 2, 29);
  setCombo(world, 9, 2.6);
  const crab = world.crab;
  crab.x = ISLAND.cx - 60;
  crab.y = ISLAND.cy + 60;
  crab.facing = -0.9;
  crab.snapTimer = 0.12;
  crab.snapSide = -1;
  crab.invuln = 0;
  world.boss.hp = 4;
  world.boss.tentacles = [
    {
      x: crab.x + 62, y: crab.y - 52,
      fromX: ISLAND.cx + 560, fromY: ISLAND.cy - 190,
      phase: 'stuck', phaseT: 0.3, r: 55, snapped: false,
    },
    {
      x: ISLAND.cx - 240, y: ISLAND.cy + 150,
      fromX: ISLAND.cx - 560, fromY: ISLAND.cy + 210,
      phase: 'telegraph', phaseT: 0.4, r: 55, snapped: false,
    },
    {
      x: ISLAND.cx + 250, y: ISLAND.cy + 120,
      fromX: ISLAND.cx + 560, fromY: ISLAND.cy + 230,
      phase: 'retract', phaseT: 0.15, r: 55, snapped: true,
    },
  ];
  world.boss.ink = { x: ISLAND.cx + 210, y: ISLAND.cy - 150, r: 110, t: 2.4 };
  addEnemyAt(world, 'hermit', ISLAND.cx - 280, ISLAND.cy - 80);
  addPearlAt(world, ISLAND.cx + 330, ISLAND.cy + 40);
  addPearlAt(world, ISLAND.cx - 120, ISLAND.cy + 200);
  burstSplash(world.fx, world.rng, crab.x + 62, crab.y - 52, 14);
  addPopup(world.fx, ISLAND.cx, ISLAND.cy - 210, 'OCTOPUS 4/6', '#ffffff', 24);
  return 'playing';
}

function stageGameOver(world) {
  resetForShot(world, 7, 34250, 0, 41);
  setCombo(world, 0, 0);
  world.bestMult = 8;
  world.bestChain = 21;
  world.gameOver = true;
  world.cause = 'PINCHED OUT BY A GULL';
  world.finalWave = 7;
  world.killsThisWave = 14;
  const crab = world.crab;
  crab.x = ISLAND.cx;
  crab.y = ISLAND.cy + 40;
  crab.squash = -0.4;
  const gull = addEnemyAt(world, 'gull', ISLAND.cx + 120, ISLAND.cy - 70);
  gull.phase = 'recover';
  addEnemyAt(world, 'hermit', ISLAND.cx - 220, ISLAND.cy + 90);
  addEnemyAt(world, 'urchin', ISLAND.cx + 260, ISLAND.cy + 130);
  addPearlAt(world, ISLAND.cx - 90, ISLAND.cy + 170);
  burstShellStage(world);
  return 'gameover';
}

function burstShellStage(world) {
  burstSand(world.fx, world.rng, world.crab.x, world.crab.y, 12);
  burstSplash(world.fx, world.rng, world.crab.x + 60, world.crab.y - 30, 8);
}

export const SHOT_SCENES = {
  cover: stageCover,
  title: stageTitle,
  boss: stageBoss,
  gameover: stageGameOver,
};

export function installShotScenes(world, search) {
  const name = new URLSearchParams(search || '').get('shot');
  if (!name || !SHOT_SCENES[name]) return null;
  const mode = SHOT_SCENES[name](world);
  return { name, mode };
}
