// PINCH POINT tuning: view size, cove geometry, palette, enemy and powerup tables.
// Every number that shapes how the game feels lives here so balance passes touch one file.

export const VIEW = { w: 1280, h: 800 };

export const ISLAND = { cx: 640, cy: 438, rx: 528, ry: 302 };

export const PALETTE = {
  waterDeep: '#0e7d99',
  waterMid: '#17a2b8',
  waterFoam: '#d9fbff',
  sand: '#f6d68a',
  sandWet: '#e8b96a',
  sandDark: '#c98f3d',
  ink: '#17323f',
  crabRed: '#e84a2f',
  crabDark: '#b92f1c',
  crabCream: '#ffe3b3',
  pearl: '#ffffff',
  gold: '#ffd166',
  danger: '#ff3355',
  jellyPink: '#ff7ac3',
  urchin: '#4b2a63',
  octopus: '#7b4fa6',
  hermitShell: '#c98a4b',
  gullWhite: '#ffffff',
  gullBeak: '#ff9f1c',
};

export const TUNING = {
  step: 1 / 60,
  crabSpeed: 268,
  lateralBoost: 1.35,
  crabHurtR: 22,
  crabBodyR: 30,
  snapRange: 100,
  snapArc: 0.95,
  snapArcWide: 1.3,
  snapCooldown: 0.32,
  snapCooldownFast: 0.2,
  snapActive: 0.16,
  burrowTime: 0.45,
  burrowCooldown: 2.2,
  burrowSpeed: 440,
  invulnTime: 1.2,
  aliveCap: 9,
  comboWindow: 3,
  grazeBand: 26,
  pearlBase: 50,
  edgePearlAt: 0.82,
  extraShellEvery: 15000,
  maxLives: 5,
  startLives: 3,
  slowFactor: 0.6,
};

export const ENEMY_TYPES = {
  hermit: { hp: 1, r: 20, speed: 80, score: 100, pearlChance: 0.45, label: 'HERMIT', cause: 'SNAPPED BY A HERMIT' },
  gull: { hp: 1, r: 19, speed: 126, score: 180, pearlChance: 0.6, label: 'GULL', cause: 'PINCHED OUT BY A GULL' },
  jelly: { hp: 2, r: 23, speed: 48, score: 220, pearlChance: 0.5, label: 'JELLYFISH', cause: 'STUNG BY A JELLYFISH' },
  urchin: { hp: 2, r: 21, speed: 60, score: 260, pearlChance: 1, label: 'URCHIN', cause: 'PRICKED BY AN URCHIN' },
};

export const BOSS_CAUSE = 'SLAMMED BY THE OCTOPUS';
export const BOSS_SNAPS_TO_WIN = 6;
export const BOSS_SCORE = 2000;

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
  return 8 + 3 * (wave - 1);
}

export function isBossWave(wave) {
  return wave % 5 === 0;
}

export function spawnIntervalForWave(wave) {
  return Math.max(0.55, 1.5 - 0.09 * wave);
}

export function enemySpeedScale(wave) {
  return Math.min(1.6, 1 + 0.04 * (wave - 1));
}

export function pickEnemyType(rng, wave) {
  const weights = [
    ['hermit', 10],
    ['gull', wave >= 2 ? 3 + wave * 0.4 : 0],
    ['jelly', wave >= 3 ? 2 + wave * 0.3 : 0],
    ['urchin', wave >= 4 ? 1.5 + wave * 0.25 : 0],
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
