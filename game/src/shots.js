// Screenshot staging: builds cove states ordinary play reaches with the
// current tuning (a wave-9 GULL STORM at PINCH FRENZY x12 with a feat
// toast up, the title over a live cove, a wave-10 King Crab charge with
// hermit guards, a finished COVE LEGEND run) so captures show the real
// game at its best. Numbers sit inside the expert bot's measured range:
// wave-9 entry scores 759k-1.09M with 208-230 kills.

import { ISLAND } from './config.js';
import { addEnemyAt, addPearlAt, setCombo, startWave } from './world.js';
import { createFx, burstSand, burstSplash, burstSparkle, burstShell, addPopup, addRing, addDeathPop } from './particles.js';
import { createFeats, createStats } from './feats.js';
import { MODIFIERS } from './modifiers.js';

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
  world.nextShellAt = score + 90000;
  world.fx = createFx();
  world.lastClear = null;
  world.active = { shield: false, double: 0, magnet: 0, slow: 0, frenzy: 0 };
  world.tideSlow = 0;
  world.feats = createFeats();
  world.stats = createStats();
  startWave(world, wave);
  world.waveState = 'active';
  world.bannerTimer = 0;
  world.events = [];
  world.trauma = 0;
  world.hitStop = 0;
  world.chainBanner = { text: '', t: 0, maxT: 1.1 };
  world.surge = { countdown: 99, activeT: 0, blend: 0, fired: true, count: 1, total: 1 };
}

function stageFeats(world, ids, toastLabel) {
  world.feats.unlocked = [...ids];
  if (toastLabel) {
    world.feats.toasts = [{ id: ids[ids.length - 1], label: toastLabel, t: 2.7, maxT: 3.2 }];
  }
}

function stageCover(world) {
  resetForShot(world, 9, 864320, 4, 141, 246);
  world.modifier = MODIFIERS.gullstorm;
  world.bestScore = 920000;
  world.killsThisWave = 24;
  setCombo(world, 33, 2.6);
  world.chainBanner.t = 0.9;
  world.surge = { countdown: 0, activeT: 3.2, blend: 0.7, fired: true, count: 1, total: 1 };
  world.trauma = 0.3;
  stageFeats(world,
    ['first-snap', 'chain-x8', 'tide-rider', 'starfish-interrupt', 'edge-banker', 'pearl-banker', 'pinch-frenzy'],
    'PINCH FRENZY x12');
  const crab = world.crab;
  crab.x = 560;
  crab.y = 480;
  crab.facing = -0.5;
  crab.snapTimer = 0.12;
  crab.snapSide = 1;
  crab.scuttle = 2.2;
  crab.invuln = 0;
  crab.burrowTimer = 0;
  crab.burrowCooldown = 0.9;
  world.active.shield = true;
  world.active.frenzy = 5.2;
  world.active.magnet = 4.2;

  const hermit = addEnemyAt(world, 'hermit', crab.x + 92, crab.y - 32);
  hermit.flash = 0.1;
  addEnemyAt(world, 'hermit', 386, 552);
  addEnemyAt(world, 'hermit', 352, 506);
  addEnemyAt(world, 'hermit', 420, 592);
  addEnemyAt(world, 'hermit', 856, 536);
  const gull = addEnemyAt(world, 'gull', 876, 262);
  gull.phase = 'telegraph';
  gull.phaseT = 0.45;
  gull.targetX = 800;
  gull.targetY = 372;
  addEnemyAt(world, 'gull', 240, 332);
  const gull2 = addEnemyAt(world, 'gull', 1006, 430);
  gull2.phase = 'enter';
  gull2.phaseT = 0.5;
  const jelly = addEnemyAt(world, 'jelly', 330, 372);
  jelly.phase = 'telegraph';
  jelly.phaseT = 0.38;
  addEnemyAt(world, 'urchin', 716, 618);
  addEnemyAt(world, 'urchin', 266, 492);
  const star = addEnemyAt(world, 'starfish', 812, 356);
  star.phase = 'telegraph';
  star.phaseT = 0.35;
  star.dashX = -0.76;
  star.dashY = 0.65;
  star.targetX = star.x + star.dashX * 300;
  star.targetY = star.y + star.dashY * 300;
  const eel = addEnemyAt(world, 'moray', 1018, 612);
  eel.phase = 'telegraph';
  eel.phaseT = 0.3;
  eel.dashX = -0.82;
  eel.dashY = -0.57;
  eel.targetX = eel.x + eel.dashX * 430;
  eel.targetY = eel.y + eel.dashY * 430;
  eel.homeX = eel.x;
  eel.homeY = eel.y;
  const puff = addEnemyAt(world, 'puffer', 452, 356);
  puff.phase = 'inflate';
  puff.phaseT = 1.1;
  puff.inflateT = 2.2;

  world.warnings.push({ x: 968, y: 352, t: 0.3, type: 'hermit' });
  world.warnings.push({ x: 336, y: 600, t: 0.45, type: 'gull' });

  addPearlAt(world, crab.x + 130, crab.y + 46);
  addPearlAt(world, 986, 406);
  addPearlAt(world, 302, 574);
  addPearlAt(world, 648, 656);
  addPearlAt(world, 880, 612);
  addPearlAt(world, 474, 256);
  world.powerups.push({ x: 648, y: 306, kind: 'tidepush', age: 0 });

  burstSand(world.fx, world.rng, hermit.x, hermit.y, 30);
  burstSplash(world.fx, world.rng, hermit.x, hermit.y, 14);
  burstSparkle(world.fx, world.rng, crab.x + 96, crab.y - 24, 12);
  burstSplash(world.fx, world.rng, 986, 406, 10);
  addRing(world.fx, hermit.x, hermit.y, 74, '#ffffff', 6);
  addDeathPop(world.fx, 856, 470, 23, '#ff9f1c');
  addPopup(world.fx, hermit.x + 12, hermit.y - 52, '+3600', '#ffffff', 34);
  addPopup(world.fx, 872, 566, 'EDGE PEARL x3 +5400', '#ffd166', 28);
  addPopup(world.fx, 896, 442, '+6480', '#ffffff', 30);
  addPopup(world.fx, 238, 356, 'GRAZE +540', '#b8ffd0', 22);
  return 'playing';
}

function stageTitle(world) {
  resetForShot(world, 3, 21450, 3, 12, 34);
  world.bestScore = 132450;
  world.killsThisWave = 9;
  setCombo(world, 7, 2.2);
  world.chainBanner.t = 0;
  stageFeats(world, ['first-snap'], null);
  world.crab.x = 215;
  world.crab.y = 725;
  world.crab.facing = -0.2;
  addEnemyAt(world, 'hermit', 200, 430);
  const gull = addEnemyAt(world, 'gull', 1092, 262);
  gull.phase = 'telegraph';
  gull.phaseT = 0.4;
  gull.targetX = 1012;
  gull.targetY = 352;
  addEnemyAt(world, 'jelly', 205, 600);
  addEnemyAt(world, 'urchin', 1075, 590);
  const star = addEnemyAt(world, 'starfish', 1104, 430);
  star.phase = 'telegraph';
  star.phaseT = 0.3;
  star.dashX = -0.85;
  star.dashY = 0.5;
  star.targetX = star.x + star.dashX * 280;
  star.targetY = star.y + star.dashY * 280;
  const eel = addEnemyAt(world, 'moray', 1120, 688);
  eel.phase = 'lurk';
  eel.phaseT = 0.6;
  eel.homeX = eel.x;
  eel.homeY = eel.y;
  const puff = addEnemyAt(world, 'puffer', 168, 316);
  puff.phase = 'drift';
  puff.phaseT = 0.8;
  addEnemyAt(world, 'hermit', 960, 712);
  addPearlAt(world, 300, 702);
  addPearlAt(world, 982, 706);
  addPearlAt(world, 150, 522);
  addPearlAt(world, 1132, 502);
  addPearlAt(world, 158, 318);
  world.powerups.push({ x: 202, y: 182, kind: 'magnet', age: 0 });
  world.powerups.push({ x: 1082, y: 682, kind: 'frenzy', age: 0 });
  return 'title';
}

function stageBoss(world) {
  resetForShot(world, 10, 1042300, 3, 168, 288);
  world.bestScore = 1180000;
  world.killsThisWave = 5;
  setCombo(world, 24, 2.6);
  world.chainBanner.t = 0;
  stageFeats(world,
    ['first-snap', 'chain-x8', 'tide-rider', 'starfish-interrupt', 'edge-banker', 'pearl-banker', 'boss-slayer', 'cove-keeper'],
    'COVE KEEPER');
  const crab = world.crab;
  crab.x = 520;
  crab.y = 540;
  crab.facing = -0.65;
  crab.snapTimer = 0.12;
  crab.snapSide = -1;
  crab.invuln = 0;
  crab.burrowCooldown = 1.4;
  world.active.shield = true;
  world.active.frenzy = 3.4;
  // the King Crab mid-telegraph: charge line locked on the crab
  const boss = world.boss;
  boss.hp = 6;
  boss.x = 872;
  boss.y = 352;
  boss.phase = 'telegraph';
  boss.phaseT = 0.35;
  const cdx = crab.x - boss.x;
  const cdy = crab.y - boss.y;
  const cd = Math.hypot(cdx, cdy);
  boss.chargeX = cdx / cd;
  boss.chargeY = cdy / cd;
  boss.targetX = boss.x + boss.chargeX * 520;
  boss.targetY = boss.y + boss.chargeY * 520;
  boss.facing = Math.atan2(boss.chargeY, boss.chargeX);
  boss.scuttle = 3.1;
  // three hermit guards on duty
  addEnemyAt(world, 'hermit', 336, 432);
  addEnemyAt(world, 'hermit', 914, 556);
  addEnemyAt(world, 'hermit', 770, 620);
  const star = addEnemyAt(world, 'starfish', 372, 590);
  star.phase = 'telegraph';
  star.phaseT = 0.35;
  star.dashX = 0.9;
  star.dashY = -0.3;
  star.targetX = star.x + star.dashX * 300;
  star.targetY = star.y + star.dashY * 300;
  const gull = addEnemyAt(world, 'gull', 300, 300);
  gull.phase = 'telegraph';
  gull.phaseT = 0.45;
  gull.targetX = 380;
  gull.targetY = 390;
  addEnemyAt(world, 'jelly', 962, 438);
  const puff = addEnemyAt(world, 'puffer', 300, 330);
  puff.phase = 'inflate';
  puff.phaseT = 1.5;
  puff.inflateT = 2.2;
  addPearlAt(world, 936, 352);
  addPearlAt(world, 468, 640);
  addPearlAt(world, 706, 258);
  addPearlAt(world, 330, 536);
  burstSand(world.fx, world.rng, boss.x, boss.y + 30, 22);
  burstSplash(world.fx, world.rng, crab.x + 60, crab.y - 40, 16);
  addRing(world.fx, crab.x + 60, crab.y - 40, 80, '#ffd166', 7);
  addPopup(world.fx, 600, 386, 'KING SNAPPED!', '#ffd166', 34);
  addPopup(world.fx, 770, 560, '+5760', '#ffffff', 30);
  return 'playing';
}

function stageGameOver(world) {
  resetForShot(world, 11, 1186420, 0, 196, 342);
  world.modifier = MODIFIERS.swift;
  world.bestScore = 1186420;
  setCombo(world, 0, 0);
  world.bestMult = 12;
  world.bestChain = 41;
  world.gameOver = true;
  world.cause = 'BITTEN BY A MORAY EEL';
  world.finalWave = 11;
  world.killsThisWave = 38;
  stageFeats(world,
    ['first-snap', 'chain-x8', 'pinch-frenzy', 'edge-banker', 'pearl-banker', 'tide-rider', 'starfish-interrupt', 'eel-snapper', 'boss-slayer', 'cove-keeper'],
    null);
  const crab = world.crab;
  crab.x = 250;
  crab.y = 735;
  crab.squash = -0.4;
  const eel = addEnemyAt(world, 'moray', 1108, 560);
  eel.phase = 'lunge';
  eel.phaseT = 0.22;
  eel.dashX = -0.94;
  eel.dashY = 0.34;
  eel.targetX = eel.x + eel.dashX * 430;
  eel.targetY = eel.y + eel.dashY * 430;
  eel.homeX = 1150;
  eel.homeY = 500;
  const puff = addEnemyAt(world, 'puffer', 196, 540);
  puff.phase = 'pop';
  puff.phaseT = 0.18;
  puff.popR = 70;
  addEnemyAt(world, 'hermit', 265, 640);
  addEnemyAt(world, 'hermit', 1015, 638);
  const gull = addEnemyAt(world, 'gull', 185, 250);
  gull.phase = 'recover';
  const jelly = addEnemyAt(world, 'jelly', 215, 430);
  jelly.phase = 'pulse';
  jelly.phaseT = 0.1;
  jelly.pulsing = true;
  addEnemyAt(world, 'urchin', 1075, 385);
  const star = addEnemyAt(world, 'starfish', 1085, 720);
  star.phase = 'dash';
  star.phaseT = 0.3;
  star.dashX = 0.4;
  star.dashY = -0.9;
  star.targetX = star.x + star.dashX * 300;
  star.targetY = star.y + star.dashY * 300;
  star.spin = 3.4;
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
