// Particle pool and floating score popups: the visible half of every hit.
// A fixed pool recycles slots so a busy wave never allocates mid-frame.

const POOL_SIZE = 320;
const POPUP_SIZE = 40;

export function createFx() {
  const pool = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    pool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#fff', grav: 0, kind: 'dot' });
  }
  return { pool, popups: [], cursor: 0 };
}

function spawn(fx, x, y, vx, vy, life, size, color, grav, kind) {
  const p = fx.pool[fx.cursor];
  fx.cursor = (fx.cursor + 1) % POOL_SIZE;
  p.active = true;
  p.x = x; p.y = y; p.vx = vx; p.vy = vy;
  p.life = life; p.maxLife = life;
  p.size = size; p.color = color; p.grav = grav; p.kind = kind;
}

export function burstSand(fx, rng, x, y, count = 10) {
  for (let i = 0; i < count; i++) {
    const a = rng.angle();
    const s = rng.range(40, 190);
    spawn(fx, x, y, Math.cos(a) * s, Math.sin(a) * s - 60, rng.range(0.3, 0.7), rng.range(2, 4.5), '#e8b96a', 520, 'dot');
  }
}

export function burstSplash(fx, rng, x, y, count = 12) {
  for (let i = 0; i < count; i++) {
    const a = rng.angle();
    const s = rng.range(50, 230);
    spawn(fx, x, y, Math.cos(a) * s, Math.sin(a) * s - 90, rng.range(0.3, 0.65), rng.range(2, 4), '#d9fbff', 620, 'dot');
  }
}

export function burstSparkle(fx, rng, x, y, count = 8) {
  for (let i = 0; i < count; i++) {
    const a = rng.angle();
    const s = rng.range(20, 110);
    spawn(fx, x, y, Math.cos(a) * s, Math.sin(a) * s, rng.range(0.35, 0.8), rng.range(2, 3.5), '#ffd166', -40, 'star');
  }
}

export function burstShell(fx, rng, x, y, count = 14) {
  for (let i = 0; i < count; i++) {
    const a = rng.angle();
    const s = rng.range(70, 280);
    spawn(fx, x, y, Math.cos(a) * s, Math.sin(a) * s - 70, rng.range(0.35, 0.75), rng.range(2.5, 5), i % 3 === 0 ? '#ffe3b3' : '#e84a2f', 560, 'dot');
  }
}

export function burstInk(fx, rng, x, y, count = 16) {
  for (let i = 0; i < count; i++) {
    const a = rng.angle();
    const s = rng.range(15, 90);
    spawn(fx, x + rng.range(-30, 30), y + rng.range(-20, 20), Math.cos(a) * s, Math.sin(a) * s, rng.range(0.8, 1.6), rng.range(8, 18), 'rgba(40,30,70,0.35)', -15, 'blob');
  }
}

export function addPopup(fx, x, y, text, color = '#ffffff', size = 22) {
  fx.popups.push({ x, y, text, color, size, life: 0.95, maxLife: 0.95 });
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
  for (let i = fx.popups.length - 1; i >= 0; i--) {
    const pop = fx.popups[i];
    pop.life -= dt;
    pop.y -= 44 * dt;
    if (pop.life <= 0) fx.popups.splice(i, 1);
  }
}

export function drawFx(ctx, fx) {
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
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const pop of fx.popups) {
    const t = Math.max(0, pop.life / pop.maxLife);
    ctx.globalAlpha = Math.min(1, t * 1.6);
    ctx.font = `900 ${pop.size}px system-ui, 'Segoe UI', sans-serif`;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(23,50,63,0.85)';
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;
}
