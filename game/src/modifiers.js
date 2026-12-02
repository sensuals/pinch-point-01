// Wave modifiers: from wave 4, every non-boss wave rolls one named
// condition that changes how the wave plays and pays. The banner names
// it, the HUD chip tracks it, and the wave label carries it all wave.

export const MODIFIERS = {
  swift: {
    id: 'swift',
    label: 'SWIFT TIDE',
    color: '#7fd8ff',
    blurb: 'Intruders +15% speed · score +25%',
    speedMult: 1.15,
    scoreMult: 1.25,
  },
  pearlrain: {
    id: 'pearlrain',
    label: 'PEARL RAIN',
    color: '#f7a8ff',
    blurb: 'Pearls drop twice as often',
    pearlRolls: 2,
  },
  gullstorm: {
    id: 'gullstorm',
    label: 'GULL STORM',
    color: '#ffd166',
    blurb: 'Gulls spawn twice as often',
    gullWeightMult: 2,
  },
  surgeseason: {
    id: 'surgeseason',
    label: 'SURGE SEASON',
    color: '#9be7c4',
    blurb: 'Two tide surges this wave',
    surges: 2,
  },
  calm: {
    id: 'calm',
    label: 'CALM COVE',
    color: '#ffe3b3',
    blurb: 'Quota -20% · score +10%',
    quotaMult: 0.8,
    scoreMult: 1.1,
  },
};

export const MODIFIER_IDS = Object.keys(MODIFIERS);

// One modifier per non-boss wave from wave 4; boss waves stay pure.
export function rollModifier(rng, wave, bossWave) {
  if (bossWave || wave < 4) return null;
  return MODIFIERS[rng.pick(MODIFIER_IDS)];
}

export function modifierScoreMult(modifier) {
  return modifier && modifier.scoreMult ? modifier.scoreMult : 1;
}

export function modifierSpeedMult(modifier) {
  return modifier && modifier.speedMult ? modifier.speedMult : 1;
}

export function modifierPearlRolls(modifier) {
  return modifier && modifier.pearlRolls ? modifier.pearlRolls : 1;
}

export function modifierSurges(modifier) {
  return modifier && modifier.surges ? modifier.surges : 1;
}

export function modifierQuota(quota, modifier) {
  if (!modifier || !modifier.quotaMult) return quota;
  return Math.max(4, Math.round(quota * modifier.quotaMult));
}
