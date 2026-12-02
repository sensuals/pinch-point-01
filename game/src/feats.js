// Feats: twelve named run achievements. Each unlocks once per run,
// fires a stacked toast, counts in the HUD, and is listed on the
// game-over screen next to the rank title the final score earned.

export const FEATS = [
  { id: 'first-snap', label: 'FIRST SNAP', desc: 'Snap your first intruder' },
  { id: 'chain-x8', label: 'CHAIN x8', desc: 'Reach a x8 combo' },
  { id: 'pinch-frenzy', label: 'PINCH FRENZY x12', desc: 'Max the chain at x12' },
  { id: 'edge-banker', label: 'EDGE BANKER', desc: 'Bank 10 edge pearls' },
  { id: 'pearl-banker', label: 'PEARL BANKER', desc: 'Bank 100 pearls' },
  { id: 'graze-master', label: 'GRAZE MASTER', desc: 'Graze 25 near misses' },
  { id: 'tide-rider', label: 'TIDE RIDER', desc: 'Survive a tide surge' },
  { id: 'starfish-interrupt', label: 'STARFISH INTERRUPT', desc: 'Snap a starfish mid-telegraph' },
  { id: 'eel-snapper', label: 'EEL SNAPPER', desc: 'Snap a moray mid-lunge' },
  { id: 'puffer-pop', label: 'PUFFER POP', desc: 'Deflate 5 puffers' },
  { id: 'boss-slayer', label: 'BOSS SLAYER', desc: 'Win a boss wave' },
  { id: 'cove-keeper', label: 'COVE KEEPER', desc: 'Reach wave 10' },
];

export const FEAT_TOTAL = FEATS.length;

export function createFeats() {
  return { unlocked: [], toasts: [] };
}

export function createStats() {
  return {
    kills: 0,
    edgePearls: 0,
    grazes: 0,
    surgesSurvived: 0,
    starInterrupts: 0,
    eelSnaps: 0,
    pufferDeflates: 0,
    bossWins: 0,
  };
}

export function hasFeat(feats, id) {
  return feats.unlocked.includes(id);
}

export function unlockFeat(world, id) {
  const feats = world.feats;
  if (!feats || hasFeat(feats, id)) return false;
  const def = FEATS.find((f) => f.id === id);
  if (!def) return false;
  feats.unlocked.push(id);
  feats.toasts.push({ id, label: def.label, t: 3.2, maxT: 3.2 });
  if (feats.toasts.length > 3) feats.toasts.shift();
  world.events.push('feat');
  return true;
}

// Checked once per step against the run stats world.js maintains.
export function checkFeats(world) {
  const s = world.stats;
  if (!s || !world.feats) return;
  if (s.kills >= 1) unlockFeat(world, 'first-snap');
  if (world.bestMult >= 8) unlockFeat(world, 'chain-x8');
  if (world.bestMult >= 12) unlockFeat(world, 'pinch-frenzy');
  if (s.edgePearls >= 10) unlockFeat(world, 'edge-banker');
  if (world.pearls >= 100) unlockFeat(world, 'pearl-banker');
  if (s.grazes >= 25) unlockFeat(world, 'graze-master');
  if (s.surgesSurvived >= 1) unlockFeat(world, 'tide-rider');
  if (s.starInterrupts >= 1) unlockFeat(world, 'starfish-interrupt');
  if (s.eelSnaps >= 1) unlockFeat(world, 'eel-snapper');
  if (s.pufferDeflates >= 5) unlockFeat(world, 'puffer-pop');
  if (s.bossWins >= 1) unlockFeat(world, 'boss-slayer');
  if (world.wave >= 10) unlockFeat(world, 'cove-keeper');
}

export function stepFeats(world, dt) {
  if (!world.feats) return;
  for (let i = world.feats.toasts.length - 1; i >= 0; i--) {
    world.feats.toasts[i].t -= dt;
    if (world.feats.toasts[i].t <= 0) world.feats.toasts.splice(i, 1);
  }
}

export function earnedFeatLabels(world) {
  if (!world.feats) return [];
  return world.feats.unlocked.map((id) => {
    const def = FEATS.find((f) => f.id === id);
    return def ? def.label : id;
  });
}

export function rankTitle(score) {
  if (score >= 500000) return 'COVE LEGEND';
  if (score >= 200000) return 'PEARL BARON';
  if (score >= 50000) return 'COVE GUARD';
  return 'SAND SCRUB';
}
