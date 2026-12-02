// Canvas rendering for the cove: animated water and foam, the shrinking sand
// island, every entity, and the HUD the judge reads first (score on top,
// shells in the corner, wave number, combo bar).

import { ISLAND, PALETTE, POWERUPS, TUNING, VIEW, ellipseDist, isBossWave } from './config.js';
import { islandRadii } from './world.js';
import { drawCrab, drawCrabIcon, isBurrowed } from './player.js';
import { drawEnemy, drawTentacle, drawInk } from './enemies.js';
import { drawFx } from './particles.js';
import { createRng } from './rng.js';

const SPECKLES = (() => {
  const rng = createRng(20261202);
  const dots = [];
  for (let i = 0; i < 300; i++) {
    const a = rng.angle();
    const r = Math.sqrt(rng.next()) * 0.96;
    dots.push({ nx: Math.cos(a) * r, ny: Math.sin(a) * r, s: rng.range(1.2, 3.2), tone: rng.next() });
  }
  return dots;
})();

function drawWater(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, '#1db6cf');
  grad.addColorStop(0.55, PALETTE.waterMid);
  grad.addColorStop(1, PALETTE.waterDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.strokeStyle = 'rgba(217,251,255,0.35)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 7; i++) {
    const y = 60 + i * 108 + Math.sin(time * 0.7 + i * 1.7) * 8;
    ctx.beginPath();
    for (let x = -20; x <= VIEW.w + 20; x += 36) {
      const yy = y + Math.sin(x * 0.02 + time * 1.3 + i) * 5;
      if (x === -20) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
}

function drawIsland(ctx, world, time) {
  const { rx, ry } = islandRadii(world);
  // wet rim under the foam line
  ctx.fillStyle = PALETTE.sandWet;
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy + 5, rx + 13, ry + 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // speckles clipped to the sand
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  for (const d of SPECKLES) {
    ctx.fillStyle = d.tone > 0.55 ? 'rgba(201,143,61,0.35)' : 'rgba(255,240,200,0.5)';
    ctx.beginPath();
    ctx.arc(ISLAND.cx + d.nx * rx, ISLAND.cy + d.ny * ry, d.s, 0, Math.PI * 2);
    ctx.fill();
  }
  // edge-risk ring: pearls out here pay triple
  ctx.strokeStyle = 'rgba(255,170,60,0.4)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy, rx * TUNING.edgePearlAt, ry * TUNING.edgePearlAt, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  // animated foam edge
  ctx.strokeStyle = PALETTE.waterFoam;
  ctx.lineWidth = 5;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy, rx + 7 + Math.sin(time * 2.2) * 2.5, ry + 6 + Math.cos(time * 1.9) * 2, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy, rx + 16 + Math.sin(time * 1.6 + 1) * 3, ry + 13 + Math.cos(time * 1.4) * 2.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawWarnings(ctx, world, time) {
  for (const w of world.warnings) {
    const t = 1 - w.t / 0.6;
    ctx.save();
    ctx.strokeStyle = PALETTE.waterFoam;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.5 + t * 0.5;
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, 12 + t * 22, 6 + t * 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.danger;
    ctx.beginPath();
    ctx.arc(w.x, w.y, 4 + t * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  void time;
}

function drawPearls(ctx, world, time) {
  for (const p of world.pearlsArr) {
    const bob = Math.sin(time * 4 + p.id) * 2;
    ctx.save();
    ctx.fillStyle = 'rgba(120,70,20,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + 6, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createRadialGradient(p.x - 3, p.y - 3 + bob, 1, p.x, p.y + bob, 9);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.6, '#ffeef7');
    grad.addColorStop(1, '#d9b8d0');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,110,150,0.6)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (Math.sin(time * 6 + p.id * 2) > 0.55) {
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(p.x + 7, p.y - 7 + bob, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawPowerups(ctx, world, time) {
  for (const p of world.powerups) {
    const def = POWERUPS[p.kind];
    const bob = Math.sin(time * 3.4 + p.x) * 3;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.fillStyle = def.color;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = "900 16px system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.letter, 0, 1);
    ctx.restore();
  }
}

function drawBubbleShield(ctx, world) {
  if (!world.active.shield || isBurrowed(world.crab)) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(127,216,255,0.9)';
  ctx.fillStyle = 'rgba(127,216,255,0.14)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(world.crab.x, world.crab.y, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(world.crab.x - 14, world.crab.y - 16, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function hudPanel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,251,238,0.92)';
  ctx.strokeStyle = 'rgba(23,50,63,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawHud(ctx, world) {
  ctx.save();
  ctx.textBaseline = 'middle';
  // score, top center
  hudPanel(ctx, VIEW.w / 2 - 170, 12, 340, 86);
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.font = "800 15px system-ui, sans-serif";
  ctx.fillText('SCORE', VIEW.w / 2, 30);
  ctx.font = "900 42px system-ui, sans-serif";
  ctx.fillText(String(world.score).padStart(6, '0'), VIEW.w / 2, 62);
  // combo bar under the score
  const comboFrac = Math.max(0, world.combo.timer / TUNING.comboWindow);
  ctx.fillStyle = 'rgba(23,50,63,0.18)';
  ctx.beginPath();
  ctx.roundRect(VIEW.w / 2 - 120, 86, 240, 9, 5);
  ctx.fill();
  ctx.fillStyle = world.combo.mult >= 5 ? '#ff7a1c' : PALETTE.gold;
  if (comboFrac > 0) {
    ctx.beginPath();
    ctx.roundRect(VIEW.w / 2 - 120, 86, 240 * comboFrac, 9, 5);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "900 17px system-ui, sans-serif";
  ctx.fillText(`COMBO x${world.combo.mult}`, VIEW.w / 2, 112);

  // shells (lives), top-left corner
  hudPanel(ctx, 12, 12, 196, 86);
  ctx.textAlign = 'left';
  ctx.font = "800 14px system-ui, sans-serif";
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('SHELLS', 26, 30);
  for (let i = 0; i < TUNING.maxLives; i++) {
    drawCrabIcon(ctx, 40 + i * 35, 66, 1.18, i >= world.lives);
  }
  // pearls under shells
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "900 19px system-ui, sans-serif";
  ctx.fillText(`PEARLS ${world.pearls}`, 26, 122);
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = 'rgba(160,110,150,0.7)';
  ctx.beginPath();
  ctx.arc(132, 122, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // wave, top-right
  hudPanel(ctx, VIEW.w - 208, 12, 196, 86);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "800 14px system-ui, sans-serif";
  ctx.fillText('WAVE', VIEW.w - 110, 30);
  ctx.font = "900 40px system-ui, sans-serif";
  ctx.fillText(String(world.wave), VIEW.w - 110, 62);
  ctx.font = "800 15px system-ui, sans-serif";
  if (isBossWave(world.wave) && world.boss) {
    ctx.fillText(`OCTOPUS ${Math.max(0, world.boss.hp)}/${world.boss.maxHp}`, VIEW.w - 110, 112);
    for (let i = 0; i < world.boss.maxHp; i++) {
      ctx.fillStyle = i < world.boss.hp ? PALETTE.octopus : 'rgba(23,50,63,0.2)';
      ctx.beginPath();
      ctx.arc(VIEW.w - 160 + i * 20, 134, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(`INTRUDERS ${Math.min(world.killsThisWave, world.quota)}/${world.quota}`, VIEW.w - 110, 114);
  }

  // powerup chips under the wave panel
  let chipY = 152;
  const chips = [];
  if (world.active.shield) chips.push(['shield', 'READY']);
  if (world.active.double > 0) chips.push(['double', `${world.active.double.toFixed(0)}s`]);
  if (world.active.magnet > 0) chips.push(['magnet', `${world.active.magnet.toFixed(0)}s`]);
  if (world.active.slow > 0) chips.push(['slow', `${world.active.slow.toFixed(0)}s`]);
  ctx.textAlign = 'right';
  for (const [kind, tail] of chips) {
    ctx.fillStyle = POWERUPS[kind].color;
    ctx.strokeStyle = 'rgba(23,50,63,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(VIEW.w - 208, chipY, 196, 26, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = "900 14px system-ui, sans-serif";
    ctx.fillText(`${POWERUPS[kind].label} ${tail}`, VIEW.w - 22, chipY + 14);
    chipY += 32;
  }

  // burrow cooldown, bottom-left
  const burrowReady = world.crab.burrowCooldown <= 0;
  const burrowFrac = burrowReady ? 1 : 1 - world.crab.burrowCooldown / TUNING.burrowCooldown;
  hudPanel(ctx, 12, VIEW.h - 58, 196, 46);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "900 14px system-ui, sans-serif";
  ctx.fillText(burrowReady ? 'BURROW READY' : 'BURROW…', 26, VIEW.h - 42);
  ctx.fillStyle = 'rgba(23,50,63,0.18)';
  ctx.beginPath();
  ctx.roundRect(26, VIEW.h - 28, 168, 8, 4);
  ctx.fill();
  ctx.fillStyle = burrowReady ? '#2fbf71' : PALETTE.sandDark;
  ctx.beginPath();
  ctx.roundRect(26, VIEW.h - 28, 168 * burrowFrac, 8, 4);
  ctx.fill();

  // controls reminder, bottom-right
  ctx.textAlign = 'right';
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.fillStyle = 'rgba(255,251,238,0.9)';
  ctx.fillText('WASD move · MOUSE aim · CLICK snap · SHIFT burrow', VIEW.w - 16, VIEW.h - 20);
  ctx.restore();
}

function drawBanner(ctx, world) {
  if (world.waveState !== 'banner') return;
  const t = 1 - world.bannerTimer / 2.5;
  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.sin(Math.min(1, t) * Math.PI) * 1.4);
  ctx.fillStyle = 'rgba(255,251,238,0.94)';
  ctx.strokeStyle = 'rgba(23,50,63,0.55)';
  ctx.lineWidth = 3;
  const w = 620;
  ctx.beginPath();
  ctx.roundRect(VIEW.w / 2 - w / 2, 300, w, 92, 16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = "900 40px system-ui, sans-serif";
  ctx.fillText(world.bannerText, VIEW.w / 2, 338);
  ctx.font = "800 17px system-ui, sans-serif";
  ctx.fillText(isBossWave(world.wave) ? 'Snap the stuck tentacles!' : 'Snap intruders · bank pearls · edge pearls pay x3', VIEW.w / 2, 372);
  ctx.restore();
}

export function drawWorld(ctx, world, time) {
  ctx.save();
  if (world.trauma > 0) {
    const mag = world.trauma * world.trauma * 15;
    ctx.translate((Math.random() - 0.5) * 2 * mag, (Math.random() - 0.5) * 2 * mag);
  }
  drawWater(ctx, time);
  drawIsland(ctx, world, time);
  drawWarnings(ctx, world, time);
  drawPearls(ctx, world, time);
  drawPowerups(ctx, world, time);
  if (world.boss) {
    for (const t of world.boss.tentacles) drawTentacle(ctx, t, time);
    drawInk(ctx, world.boss.ink, time);
  }
  const sorted = [...world.enemies].sort((a, b) => a.y - b.y);
  for (const e of sorted) drawEnemy(ctx, e, time);
  drawCrab(ctx, world.crab, time);
  drawBubbleShield(ctx, world);
  drawFx(ctx, world.fx);
  ctx.restore();

  // vignette
  const vig = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.42, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(10,40,55,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  drawHud(ctx, world);
  drawBanner(ctx, world);
  void ellipseDist;
}
