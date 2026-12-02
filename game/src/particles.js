// Particle pool, shockwave rings, death pops and floating score popups:
// the visible half of every hit. A fixed pool recycles slots so a busy
// wave never allocates mid-frame.

const POOL_SIZE = 520;
const POPUP_SIZE = 48;

export function createFx() {
  const pool = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    pool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#fff', grav: 0, kind: 'dot' });
  }
  return { pool, popups: [], rings: [], pops: [], cursor: 0 };
}

function spawn(fx, x, y, vx, vy, life, size, color, grav, kind) {
  const p = fx.pool[fx.cursor];
  fx.cursor = (fx.cursor + 1) % POOL_SIZE;
  p.active = true;
  p.x = x; p.y = y; p.vx = vx; p.vy = vy;
  p.life = life; p.maxLife = life;
  p.size = size; p.color = color; p.grav = grav; p.kind = kind;
}

export function burstSand(fx, rng, x, y, count = 16) {
  for (let i = 0; i < count; i++) {
    const a = rng.angle();
    const s = rng.range(50, 260);
    spawn(fx, x, y, Math.cos(a) * s, Math.sin(a) * s - 80, rng.range(0.35, 0.85), rng.range(2.4, 5.6), i % 4 === 0 ? '#fff3c4' : '#e8a83e', 560, 'dot');
  }
}

export function burstSplash(fx, rng, x, y, count = 18) {
  for (let i = 0; i < count; i++) {
    const a = rng.angle();
    const s = rng.range(60, 300);
    spawn(fx, x, y, Math.cos(a) * s, Math.sin(a) * s - 110, rng.range(0.35, 0.8), rng.range(2.4, 5), '#eaffff', 640, 'dot');
  }
}

export function burstSparkle(fx, rng, x, y, count = 12) {
  for (let i = 0; i < count; i++) {
    const a = rng.angle();
    const s = rng.range(24, 150);
    spawn(fx, x, y, Math.cos(a) * s, Math.sin(a) * s, rng.range(0.4, 0.95), rng.range(2.6, 4.6), i % 3 === 0 ? '#ffffff' : '#ffd166', -40, 'star');
  }
}

export function burstShell(fx, rng, x, y, count = 22) {
  for (let i = 0; i < count; i++) {
    const a = rng.angle();
    const s = rng.range(80, 340);
    spawn(fx, x, y, Math.cos(a) * s, Math.sin(a) * s - 90, rng.range(0.4, 0.9), rng.range(3, 6.2), i % 3 === 0 ? '#ffe3b3' : '#f04a24', 580, 'dot');
  }
}

export function burstInk(fx, rng, x, y, count = 22) {
  for (let i = 0; i < count; i++) {
    const a = rng.angle();
    const s = rng.range(18, 110);
    spawn(fx, x + rng.range(-34, 34), y + rng.range(-24, 24), Math.cos(a) * s, Math.sin(a) * s, rng.range(0.9, 1.8), rng.range(9, 21), 'rgba(40,30,70,0.35)', -15, 'blob');
  }
}

// Expanding shockwave ring: the snap landing reads even at thumbnail size.
export function addRing(fx, x, y, maxR = 70, color = '#ffffff', width = 6) {
  fx.rings.push({ x, y, r: 8, maxR, life: 0.45, maxLife: 0.45, color, width });
  if (fx.rings.length > 24) fx.rings.shift();
}

// Death pop: the intruder balloons white for a beat, then bursts into spikes.
export function addDeathPop(fx, x, y, r = 24, color = '#ffffff') {
  fx.pops.push({ x, y, r, life: 0.4, maxLife: 0.4, color });
  if (fx.pops.length > 24) fx.pops.shift();
}

export function addPopup(fx, x, y, text, color = '#ffffff', size = 28) {
  fx.popups.push({ x, y, text, color, size, life: 1.15, maxLife: 1.15 });
  if (fx.popups.length > POPUP_SIZE) fx.popups.shift();
}

export function stepFx(fx, dt) {
  for (const p of fx.pool) {
    if (!p.active) continue;
    p.life -= dt;
    if (p.life <= 0) { p.active = false; continue; }
    p.vy += p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  for (let i = fx.rings.length - 1; i >= 0; i--) {
    const ring = fx.rings[i];
    ring.life -= dt;
    const t = 1 - Math.max(0, ring.life) / ring.maxLife;
    ring.r = 8 + (ring.maxR - 8) * (1 - (1 - t) * (1 - t));
    if (ring.life <= 0) fx.rings.splice(i, 1);
  }
  for (let i = fx.pops.length - 1; i >= 0; i--) {
    fx.pops[i].life -= dt;
    if (fx.pops[i].life <= 0) fx.pops.splice(i, 1);
  }
  for (let i = fx.popups.length - 1; i >= 0; i--) {
    const pop = fx.popups[i];
    pop.life -= dt;
    pop.y -= 52 * dt;
    if (pop.life <= 0) fx.popups.splice(i, 1);
  }
}

export function drawFx(ctx, fx) {
  // death pops under the particles: a white balloon, then eight spikes
  for (const pop of fx.pops) {
    const t = Math.max(0, pop.life / pop.maxLife);
    const grow = 1 - t;
    ctx.save();
    ctx.globalAlpha = t * 0.95;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(pop.x, pop.y, pop.r * (1 + grow * 0.9), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pop.color;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + grow * 0.4;
      const inner = pop.r * (1 + grow * 0.9);
      const outer = inner + 10 + grow * 22;
      ctx.beginPath();
      ctx.moveTo(pop.x + Math.cos(a) * inner, pop.y + Math.sin(a) * inner);
      ctx.lineTo(pop.x + Math.cos(a) * outer, pop.y + Math.sin(a) * outer);
      ctx.stroke();
    }
    ctx.restore();
  }
  for (const p of fx.pool) {
    if (!p.active) continue;
    const t = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = p.kind === 'blob' ? t * 0.8 : t;
    ctx.fillStyle = p.color;
    if (p.kind === 'star') {
      const s = p.size * (0.6 + t);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - s * 1.8);
      ctx.lineTo(p.x + s * 0.5, p.y - s * 0.5);
      ctx.lineTo(p.x + s * 1.8, p.y);
      ctx.lineTo(p.x + s * 0.5, p.y + s * 0.5);
      ctx.lineTo(p.x, p.y + s * 1.8);
      ctx.lineTo(p.x - s * 0.5, p.y + s * 0.5);
      ctx.lineTo(p.x - s * 1.8, p.y);
      ctx.lineTo(p.x - s * 0.5, p.y - s * 0.5);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.kind === 'blob' ? 1.6 - t * 0.6 : 1), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  for (const ring of fx.rings) {
    const t = Math.max(0, ring.life / ring.maxLife);
    ctx.save();
    ctx.globalAlpha = t * 0.9;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.width * t + 1.5;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const pop of fx.popups) {
    const t = Math.max(0, pop.life / pop.maxLife);
    const age = 1 - t;
    const scale = age < 0.16 ? 0.6 + (age / 0.16) * 0.55 : 1.15 - Math.min(0.15, (age - 0.16) * 0.4);
    ctx.globalAlpha = Math.min(1, t * 1.8);
    ctx.font = `900 ${Math.round(pop.size * scale)}px system-ui, 'Segoe UI', sans-serif`;
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(18,48,63,0.92)';
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;
}
