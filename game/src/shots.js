// Screenshot staging: builds cove states ordinary play reaches with the
// current tuning (a wave-7 chain-x8 snap in a packed cove, the title over
// a live cove, a wave-10 octopus with minions, a finished run) so captures
// show the real game at its best.

import { ISLAND } from './config.js';
import { addEnemyAt, addPearlAt, setCombo, startWave } from './world.js';
import { createFx, burstSand, burstSplash, burstSparkle, burstShell, addPopup, addRing, addDeathPop } from './particles.js';

function resetForShot(world, wave, score, lives, pearls, kills) {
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
  world.totalKills = kills;
  world.nextShellAt = score + 60000;
  world.fx = createFx();
  world.lastClear = null;
  world.active = { shield: false, double: 0, magnet: 0, slow: 0 };
  startWave(world, wave);
  world.waveState = 'active';
  world.bannerTimer = 0;
  world.events = [];
  world.trauma = 0;
  world.hitStop = 0;
  world.chainBanner = { text: '', t: 0, maxT: 1.1 };
  world.surge = { countdown: 99, activeT: 0, blend: 0, fired: true };
}

function stageCover(world) {
  resetForShot(world, 7, 148320, 4, 63, 154);
  world.bestScore = 165000;
  world.killsThisWave = 26;
  setCombo(world, 24, 2.6);
  world.chainBanner.t = 0.82;
  world.surge = { countdown: 0, activeT: 3.2, blend: 0.75, fired: true };
  world.trauma = 0.3;
  const crab = world.crab;
  crab.x = 560;
  crab.y = 470;
  crab.facing = -0.5;
  crab.snapTimer = 0.12;
  crab.snapSide = 1;
  crab.scuttle = 2.2;
  crab.invuln = 0;
  crab.burrowTimer = 0;
  crab.burrowCooldown = 0.9;
  world.active.shield = true;
  world.active.double = 6.4;
  world.active.magnet = 4.2;

  const hermit = addEnemyAt(world, 'hermit', crab.x + 90, crab.y - 30);
  hermit.flash = 0.1;
  addEnemyAt(world, 'hermit', 380, 540);
  addEnemyAt(world, 'hermit', 348, 498);
  addEnemyAt(world, 'hermit', 414, 578);
  addEnemyAt(world, 'hermit', 838, 522);
  const gull = addEnemyAt(world, 'gull', 862, 248);
  gull.phase = 'telegraph';
  gull.phaseT = 0.45;
  gull.targetX = 792;
  gull.targetY = 362;
  addEnemyAt(world, 'gull', 302, 252);
  const jelly = addEnemyAt(world, 'jelly', 332, 362);
  jelly.phase = 'telegraph';
  jelly.phaseT = 0.38;
  addEnemyAt(world, 'jelly', 902, 472);
  addEnemyAt(world, 'urchin', 706, 602);
  addEnemyAt(world, 'urchin', 272, 478);
  const star = addEnemyAt(world, 'starfish', 762, 298);
  star.phase = 'telegraph';
  star.phaseT = 0.35;
  star.dashX = -0.76;
  star.dashY = 0.65;
  star.targetX = star.x + star.dashX * 300;
  star.targetY = star.y + star.dashY * 300;
  const starDash = addEnemyAt(world, 'starfish', 448, 298);
  starDash.phase = 'dash';
  starDash.phaseT = 0.2;
  starDash.dashX = 0.8;
  starDash.dashY = 0.6;
  starDash.targetX = starDash.x + starDash.dashX * 300;
  starDash.targetY = starDash.y + starDash.dashY * 300;
  starDash.spin = 2.1;

  world.warnings.push({ x: 950, y: 345, t: 0.3, type: 'hermit' });
  world.warnings.push({ x: 340, y: 585, t: 0.45, type: 'gull' });

  addPearlAt(world, crab.x + 128, crab.y + 44);
  addPearlAt(world, 972, 398);
  addPearlAt(world, 300, 560);
  addPearlAt(world, 640, 640);
  addPearlAt(world, 866, 596);
  addPearlAt(world, 470, 252);
  world.powerups.push({ x: 640, y: 300, kind: 'slow', age: 0 });

  burstSand(world.fx, world.rng, hermit.x, hermit.y, 30);
  burstSplash(world.fx, world.rng, hermit.x, hermit.y, 14);
  burstSparkle(world.fx, world.rng, crab.x + 96, crab.y - 24, 12);
  burstSplash(world.fx, world.rng, 972, 398, 10);
  addRing(world.fx, hermit.x, hermit.y, 74, '#ffffff', 6);
  addDeathPop(world.fx, 845, 455, 23, '#ff9f1c');
  addPopup(world.fx, hermit.x + 12, hermit.y - 52, '+2400', '#ffffff', 34);
  addPopup(world.fx, 972, 322, 'EDGE PEARL x3 +3600', '#ffd166', 32);
  addPopup(world.fx, 882, 418, '+2400', '#ffffff', 30);
  addPopup(world.fx, 332, 300, 'GRAZE +360', '#b8ffd0', 24);
  return 'playing';
}

function stageTitle(world) {
  resetForShot(world, 3, 21450, 3, 12, 34);
  world.bestScore = 132450;
  world.killsThisWave = 9;
  setCombo(world, 7, 2.2);
  world.chainBanner.t = 0;
  world.crab.x = 325;
  world.crab.y = 712;
  world.crab.facing = -0.2;
  addEnemyAt(world, 'hermit', 200, 430);
  addEnemyAt(world, 'hermit', 480, 300);
  const gull = addEnemyAt(world, 'gull', 1092, 262);
  gull.phase = 'telegraph';
  gull.phaseT = 0.4;
  gull.targetX = 1012;
  gull.targetY = 352;
  addEnemyAt(world, 'jelly', 205, 600);
  addEnemyAt(world, 'jelly', 820, 480);
  addEnemyAt(world, 'urchin', 1075, 590);
  const star = addEnemyAt(world, 'starfish', 1072, 430);
  star.phase = 'telegraph';
  star.phaseT = 0.3;
  star.dashX = -0.85;
  star.dashY = 0.5;
  star.targetX = star.x + star.dashX * 280;
  star.targetY = star.y + star.dashY * 280;
  addEnemyAt(world, 'hermit', 960, 675);
  addPearlAt(world, 300, 702);
  addPearlAt(world, 982, 706);
  addPearlAt(world, 150, 522);
  addPearlAt(world, 1132, 502);
  addPearlAt(world, 158, 318);
  world.powerups.push({ x: 202, y: 182, kind: 'magnet', age: 0 });
  world.powerups.push({ x: 1082, y: 682, kind: 'double', age: 0 });
  return 'title';
}

function stageBoss(world) {
  resetForShot(world, 10, 214680, 3, 91, 228);
  world.bestScore = 230400;
  world.killsThisWave = 7;
  setCombo(world, 15, 2.6);
  world.chainBanner.t = 0;
  const crab = world.crab;
  crab.x = 580;
  crab.y = 500;
  crab.facing = -0.9;
  crab.snapTimer = 0.12;
  crab.snapSide = -1;
  crab.invuln = 0;
  crab.burrowCooldown = 1.4;
  world.active.shield = true;
  world.boss.hp = 3;
  world.boss.tentacles = [
    {
      x: crab.x + 66, y: crab.y - 54,
      fromX: ISLAND.cx + 560, fromY: ISLAND.cy - 190,
      phase: 'stuck', phaseT: 0.3, r: 55, snapped: false,
    },
    {
      x: 382, y: 562,
      fromX: ISLAND.cx - 560, fromY: ISLAND.cy + 210,
      phase: 'stuck', phaseT: 0.5, r: 55, snapped: false,
    },
    {
      x: 822, y: 342,
      fromX: ISLAND.cx + 560, fromY: ISLAND.cy - 60,
      phase: 'telegraph', phaseT: 0.4, r: 55, snapped: false,
    },
  ];
  world.boss.ink = { x: 360, y: 332, r: 110, t: 2.4 };
  addEnemyAt(world, 'hermit', 332, 424);
  addEnemyAt(world, 'hermit', 902, 542);
  const star = addEnemyAt(world, 'starfish', 762, 562);
  star.phase = 'telegraph';
  star.phaseT = 0.35;
  star.dashX = -0.94;
  star.dashY = -0.32;
  star.targetX = star.x + star.dashX * 300;
  star.targetY = star.y + star.dashY * 300;
  const gull = addEnemyAt(world, 'gull', 422, 232);
  gull.phase = 'telegraph';
  gull.phaseT = 0.45;
  gull.targetX = 502;
  gull.targetY = 322;
  addEnemyAt(world, 'jelly', 952, 424);
  addPearlAt(world, 930, 345);
  addPearlAt(world, 475, 625);
  addPearlAt(world, 712, 250);
  addPearlAt(world, 335, 530);
  burstSplash(world.fx, world.rng, crab.x + 66, crab.y - 54, 26);
  burstSand(world.fx, world.rng, crab.x + 66, crab.y - 54, 16);
  addRing(world.fx, crab.x + 66, crab.y - 54, 88, '#ffd166', 7);
  addPopup(world.fx, 600, 330, 'TENTACLE SNAPPED!', '#ffd166', 34);
  addPopup(world.fx, 762, 512, '+3600', '#ffffff', 30);
  return 'playing';
}

function stageGameOver(world) {
  resetForShot(world, 9, 186450, 0, 87, 203);
  world.bestScore = 186450;
  setCombo(world, 0, 0);
  world.bestMult = 8;
  world.bestChain = 27;
  world.gameOver = true;
  world.cause = 'DASHED BY A STARFISH';
  world.finalWave = 9;
  world.killsThisWave = 31;
  const crab = world.crab;
  crab.x = ISLAND.cx;
  crab.y = 482;
  crab.squash = -0.4;
  const star = addEnemyAt(world, 'starfish', 1060, 530);
  star.phase = 'dash';
  star.phaseT = 0.3;
  star.dashX = -1;
  star.dashY = -0.1;
  star.targetX = star.x + star.dashX * 300;
  star.targetY = star.y + star.dashY * 300;
  star.spin = 3.4;
  addEnemyAt(world, 'hermit', 265, 585);
  addEnemyAt(world, 'hermit', 1015, 615);
  const gull = addEnemyAt(world, 'gull', 185, 250);
  gull.phase = 'recover';
  const jelly = addEnemyAt(world, 'jelly', 215, 430);
  jelly.phase = 'pulse';
  jelly.phaseT = 0.1;
  jelly.pulsing = true;
  addEnemyAt(world, 'urchin', 1075, 385);
  addEnemyAt(world, 'starfish', 640, 690);
  addPearlAt(world, 640, 128);
  addPearlAt(world, 255, 350);
  addPearlAt(world, 1025, 300);
  burstShell(world.fx, world.rng, crab.x, crab.y, 22);
  burstSand(world.fx, world.rng, crab.x, crab.y, 18);
  addRing(world.fx, crab.x, crab.y, 86, '#ff2e4d', 7);
  return 'gameover';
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
