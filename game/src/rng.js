// Seeded randomness for PINCH POINT. All gameplay rolls go through one mulberry32
// stream so a seed plus an input script replays the same run in tests and screenshots.

export function createRng(seed) {
  let state = (seed >>> 0) || 1;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range(min, max) {
      return min + next() * (max - min);
    },
    int(min, max) {
      return Math.floor(min + next() * (max - min + 1));
    },
    chance(p) {
      return next() < p;
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    angle() {
      return next() * Math.PI * 2;
    },
    get state() {
      return state;
    },
  };
}

export function seedFromLocation(search) {
  const params = new URLSearchParams(search || '');
  const raw = params.get('seed');
  if (raw !== null && raw !== '') {
    const n = Number(raw);
    if (Number.isFinite(n)) return Math.floor(n) >>> 0;
  }
  return (Math.random() * 0xffffffff) >>> 0;
}
