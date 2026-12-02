// PINCH POINT tuning: view size, cove geometry, palette, enemy and powerup tables.
// Every number that shapes how the game feels lives here so balance passes touch one file.

export const VIEW = { w: 1280, h: 800 };

export const ISLAND = { cx: 640, cy: 452, rx: 528, ry: 318 };

export const PALETTE = {
  waterDeep: '#075e7d',
  waterMid: '#0f93b4',
  waterFoam: '#eaffff',
  sand: '#f8cf6e',
  sandWet: '#d99a3f',
  sandDark: '#b97824',
  ink: '#12303f',
  crabRed: '#f04a24',
  crabDark: '#b92f1c',
  crabCream: '#ffe3b3',
  pearl: '#ffffff',
  gold: '#ffd166',
  danger: '#ff2e4d',
  jellyPink: '#ff5fb4',
  urchin: '#43235e',
  octopus: '#7b4fa6',
  hermitShell: '#d18a3d',
  gullWhite: '#ffffff',
  gullBeak: '#ff9f1c',
  starfish: '#ff8c42',
  starfishDark: '#d96a1e',
  seaweed: '#2e9e6b',
};

export const TUNING = {
  step: 1 / 60,
  crabSpeed: 282,
  lateralBoost: 1.35,
  crabHurtR: 23,
  crabBodyR: 38,
  snapRange: 108,
  snapArc: 0.98,
  snapArcWide: 1.34,
  snapCooldown: 0.3,
  snapCooldownFast: 0.19,
  snapActive: 0.16,
  burrowTime: 0.45,
  burrowCooldown: 2.1,
  burrowSpeed: 452,
  invulnTime: 1.3,
  aliveCap: 14,
  comboWindow: 3.2,
  grazeBand: 28,
  pearlBase: 150,
  edgePearlAt: 0.82,
  extraShellEvery: 60000,
  maxLives: 5,
  startLives: 3,
  slowFactor: 0.6,
  surgeShrink: 0.08,
  surgeSeconds: 6,
};

export const ENEMY_TYPES = {
  hermit: { hp: 1, r: 23, speed: 86, score: 300, pearlChance: 0.45, label: 'HERMIT', cause: 'SNAPPED BY A HERMIT' },
  gull: { hp: 1, r: 22, speed: 132, score: 540, pearlChance: 0.6, label: 'GULL', cause: 'PINCHED OUT BY A GULL' },
  jelly: { hp: 2, r: 26, speed: 52, score: 660, pearlChance: 0.5, label: 'JELLYFISH', cause: 'STUNG BY A JELLYFISH' },
  urchin: { hp: 2, r: 24, speed: 64, score: 780, pearlChance: 1, label: 'URCHIN', cause: 'PRICKED BY AN URCHIN' },
  starfish: { hp: 1, r: 23, speed: 78, score: 600, pearlChance: 0.7, label: 'STARFISH', cause: 'DASHED BY A STARFISH' },
};

export const BOSS_CAUSE = 'SLAMMED BY THE OCTOPUS';
export const BOSS_SNAPS_TO_WIN = 6;
export const BOSS_SCORE = 6000;

export const POWERUPS = {
  shield: { label: 'BUBBLE SHIELD', color: '#7fd8ff', letter: 'S', time: 0 },
  double: { label: 'DOUBLE SNAP', color: '#ffd166', letter: 'D', time: 10 },
  magnet: { label: 'PEARL MAGNET', color: '#f7a8ff', letter: 'M', time: 10 },
  slow: { label: 'SLOW TIDE', color: '#9be7c4', letter: 'T', time: 6 },
};

export function islandFactorForWave(wave) {
  return Math.max(0.55, 1 - 0.04 * (wave - 1));
}

export function islandRadiiForWave(wave) {
  const f = islandFactorForWave(wave);
  return { rx: ISLAND.rx * f, ry: ISLAND.ry * f };
}

export function quotaForWave(wave) {
  return 12 + 6 * (wave - 1);
}

export function isBossWave(wave) {
  return wave % 5 === 0;
}

export function spawnIntervalForWave(wave) {
  return Math.max(0.34, 1.08 - 0.09 * wave);
}

export function enemySpeedScale(wave) {
  return Math.min(1.65, 1 + 0.045 * (wave - 1));
}

export function pickEnemyType(rng, wave) {
  const weights = [
    ['hermit', 9],
    ['gull', wave >= 2 ? 3 + wave * 0.4 : 0],
    ['jelly', wave >= 3 ? 2 + wave * 0.3 : 0],
    ['urchin', wave >= 4 ? 1.5 + wave * 0.25 : 0],
    ['starfish', wave >= 3 ? 2 + wave * 0.3 : 0],
  ];
  let total = 0;
  for (const [, w] of weights) total += w;
  let roll = rng.next() * total;
  for (const [type, w] of weights) {
    roll -= w;
    if (roll <= 0) return type;
  }
  return 'hermit';
}

export function ellipseDist(x, y, rx, ry) {
  const dx = (x - ISLAND.cx) / rx;
  const dy = (y - ISLAND.cy) / ry;
  return Math.sqrt(dx * dx + dy * dy);
}

export function clampToIsland(x, y, rx, ry, margin) {
  const d = ellipseDist(x, y, rx, ry);
  const maxD = 1 - margin / Math.min(rx, ry);
  if (d <= maxD || d === 0) return { x, y };
  const s = maxD / d;
  return { x: ISLAND.cx + (x - ISLAND.cx) * s, y: ISLAND.cy + (y - ISLAND.cy) * s };
}

export function islandEdgePoint(rng, rx, ry) {
  const a = rng.angle();
  return {
    x: ISLAND.cx + Math.cos(a) * rx * 0.99,
    y: ISLAND.cy + Math.sin(a) * ry * 0.99,
    angle: a,
  };
}
