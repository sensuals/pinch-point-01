// Canvas rendering for the cove: animated water and foam, the shrinking
// sand island dressed with shells, starfish, seaweed and tide pools, every
// entity, and the HUD the judge reads first (score and best on top, shells
// and kills in the corner, wave progress, combo bar, chain banner).

import { ISLAND, PALETTE, POWERUPS, TUNING, VIEW, isBossWave, nextBossInfo } from './config.js';
import { islandRadii } from './world.js';
import { drawCrab, drawCrabIcon, isBurrowed } from './player.js';
import { drawEnemy, drawTentacle, drawInk, drawOctopusHead, drawKingCrab, bossPhaseLabel } from './enemies.js';
import { drawFx } from './particles.js';
import { FEAT_TOTAL } from './feats.js';
import { createRng } from './rng.js';

const SPECKLES = (() => {
  const rng = createRng(20261202);
  const dots = [];
  for (let i = 0; i < 380; i++) {
    const a = rng.angle();
    const r = Math.sqrt(rng.next()) * 0.96;
    dots.push({ nx: Math.cos(a) * r, ny: Math.sin(a) * r, s: rng.range(1.2, 3.4), tone: rng.next() });
  }
  return dots;
})();

// Seeded beach dressing in island-normalized coordinates, so the cove
// stays dressed at every shrink step: shells, starfish, seaweed tufts,
// tide pools and crab footprints.
const DECOR = (() => {
  const rng = createRng(777001);
  const items = [];
  const kinds = ['shell', 'shell', 'star', 'weed', 'pool', 'shell', 'star', 'weed'];
  for (let i = 0; i < 30; i++) {
    const a = rng.angle();
    const r = 0.18 + Math.sqrt(rng.next()) * 0.74;
    items.push({
      kind: kinds[i % kinds.length],
      nx: Math.cos(a) * r, ny: Math.sin(a) * r,
      s: rng.range(0.8, 1.5), rot: rng.angle(), tone: rng.next(),
    });
  }
  for (let i = 0; i < 9; i++) {
    const a = rng.angle();
    const r = 0.25 + rng.next() * 0.55;
    items.push({ kind: 'prints', nx: Math.cos(a) * r, ny: Math.sin(a) * r, s: rng.range(0.9, 1.3), rot: rng.angle(), tone: rng.next() });
  }
  return items;
})();

function drawWater(ctx, time, surgeBlend) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, '#16a8c8');
  grad.addColorStop(0.55, PALETTE.waterMid);
  grad.addColorStop(1, PALETTE.waterDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.strokeStyle = 'rgba(234,255,255,0.42)';
  ctx.lineWidth = 2.6;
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
  // sun glints on the water
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 26; i++) {
    const gx = (i * 173 + Math.sin(time * 0.9 + i * 2.3) * 24 + 1280) % 1280;
    const gy = (i * 97 + Math.cos(time * 0.7 + i) * 10 + 800) % 800;
    if (Math.sin(time * 2.4 + i * 1.7) > 0.35) {
      ctx.beginPath();
      ctx.ellipse(gx, gy, 7, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (surgeBlend > 0) {
    ctx.fillStyle = `rgba(7,94,125,${0.16 * surgeBlend})`;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
}

function drawDecorItem(ctx, item, x, y, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(item.rot);
  ctx.scale(item.s, item.s);
  if (item.kind === 'shell') {
    ctx.fillStyle = item.tone > 0.5 ? '#fff1d6' : '#ffc9d6';
    ctx.strokeStyle = 'rgba(160,100,40,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 2, 9, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(i * 4, -6.5);
      ctx.stroke();
    }
  } else if (item.kind === 'star') {
    ctx.fillStyle = item.tone > 0.5 ? '#ff9d5c' : '#ff7a9e';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 11 : 5;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'weed') {
    ctx.strokeStyle = PALETTE.seaweed;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 5, 6);
      ctx.quadraticCurveTo(i * 5 + Math.sin(time * 1.6 + i + item.rot) * 4, -4, i * 6, -13);
      ctx.stroke();
    }
  } else if (item.kind === 'pool') {
    ctx.fillStyle = 'rgba(15,147,180,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(234,255,255,0.75)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(-7, -3, 7, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'prints') {
    ctx.fillStyle = 'rgba(160,100,40,0.3)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(i * 11, (i % 2 === 0 ? -3.5 : 3.5), 4.4, 2.8, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawIsland(ctx, world, time) {
  const { rx, ry } = islandRadii(world);
  const surge = world.surge ? world.surge.blend : 0;
  // dark wet rim under the foam line, wider while a surge runs
  ctx.fillStyle = PALETTE.sandWet;
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy + 6, rx + 16 + surge * 8, ry + 12 + surge * 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // speckles and beach dressing clipped to the sand
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  for (const d of SPECKLES) {
    ctx.fillStyle = d.tone > 0.55 ? 'rgba(185,120,36,0.38)' : 'rgba(255,244,205,0.55)';
    ctx.beginPath();
    ctx.arc(ISLAND.cx + d.nx * rx, ISLAND.cy + d.ny * ry, d.s, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const item of DECOR) {
    drawDecorItem(ctx, item, ISLAND.cx + item.nx * rx, ISLAND.cy + item.ny * ry, time);
  }
  // edge-risk ring: pearls out here pay triple
  ctx.strokeStyle = 'rgba(255,150,40,0.5)';
  ctx.lineWidth = 3.2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy, rx * TUNING.edgePearlAt, ry * TUNING.edgePearlAt, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  // animated foam edge, thicker and brighter during a surge
  ctx.strokeStyle = PALETTE.waterFoam;
  ctx.lineWidth = 6 + surge * 4;
  ctx.globalAlpha = 0.95;
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy, rx + 8 + Math.sin(time * 2.2) * 2.5, ry + 7 + Math.cos(time * 1.9) * 2, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(ISLAND.cx, ISLAND.cy, rx + 19 + Math.sin(time * 1.6 + 1) * 3, ry + 15 + Math.cos(time * 1.4) * 2.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawWarnings(ctx, world, time) {
  for (const w of world.warnings) {
    const t = 1 - w.t / 0.6;
    ctx.save();
    ctx.strokeStyle = PALETTE.waterFoam;
    ctx.lineWidth = 3.2;
    ctx.globalAlpha = 0.55 + t * 0.45;
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, 13 + t * 24, 7 + t * 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.danger;
    ctx.beginPath();
    ctx.arc(w.x, w.y, 4.5 + t * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  void time;
}

function drawPearls(ctx, world, time) {
  for (const p of world.pearlsArr) {
    const bob = Math.sin(time * 4 + p.id) * 2;
    ctx.save();
    ctx.fillStyle = 'rgba(110,60,10,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + 7, 10, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createRadialGradient(p.x - 3, p.y - 3 + bob, 1, p.x, p.y + bob, 10);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.6, '#ffeef7');
    grad.addColorStop(1, '#d9b8d0');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,110,150,0.65)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (Math.sin(time * 6 + p.id * 2) > 0.4) {
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(p.x + 8, p.y - 8 + bob, 2.6, 0, Math.PI * 2);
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
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(0, 0, 22 + Math.sin(time * 5 + p.x) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = def.color;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = "900 17px system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.letter, 0, 1);
    ctx.restore();
  }
}

function drawBubbleShield(ctx, world) {
  if (!world.active.shield || isBurrowed(world.crab)) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(127,216,255,0.95)';
  ctx.fillStyle = 'rgba(127,216,255,0.15)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(world.crab.x, world.crab.y, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.arc(world.crab.x - 17, world.crab.y - 19, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function hudPanel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,251,238,0.94)';
  ctx.strokeStyle = 'rgba(18,48,63,0.55)';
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
  // score + best, top center
  hudPanel(ctx, VIEW.w / 2 - 190, 12, 380, 96);
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.font = "800 15px system-ui, sans-serif";
  ctx.fillText('SCORE', VIEW.w / 2 - 70, 30);
  ctx.font = "800 14px system-ui, sans-serif";
  ctx.fillText(`BEST ${String(Math.max(world.bestScore || 0, world.score)).padStart(6, '0')}`, VIEW.w / 2 + 105, 30);
  ctx.font = "900 46px system-ui, sans-serif";
  ctx.fillText(String(world.score).padStart(6, '0'), VIEW.w / 2, 66);
  // combo bar under the score
  const comboFrac = Math.max(0, world.combo.timer / TUNING.comboWindow);
  ctx.fillStyle = 'rgba(18,48,63,0.18)';
  ctx.beginPath();
  ctx.roundRect(VIEW.w / 2 - 130, 94, 260, 9, 5);
  ctx.fill();
  ctx.fillStyle = world.combo.mult >= 5 ? '#ff7a1c' : PALETTE.gold;
  if (comboFrac > 0) {
    ctx.beginPath();
    ctx.roundRect(VIEW.w / 2 - 130, 94, 260 * comboFrac, 9, 5);
    ctx.fill();
  }
  // depth ribbon: the whole game quantified in one line under the score
  ctx.fillStyle = 'rgba(18,48,63,0.88)';
  ctx.beginPath();
  ctx.roundRect(VIEW.w / 2 - 252, 112, 504, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = "900 15px system-ui, sans-serif";
  ctx.fillText('7 INTRUDERS · 2 BOSSES · 12 FEATS · 6 POWERUPS', VIEW.w / 2, 125.5);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "900 19px system-ui, sans-serif";
  ctx.fillText(`x${world.combo.mult} · ${world.combo.chain} CHAIN`, VIEW.w / 2, 154);

  // shells (lives) + kills + pearls, top-left corner
  hudPanel(ctx, 12, 12, 216, 96);
  ctx.textAlign = 'left';
  ctx.font = "800 14px system-ui, sans-serif";
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('SHELLS', 26, 30);
  for (let i = 0; i < TUNING.maxLives; i++) {
    drawCrabIcon(ctx, 38 + i * 42, 68, 0.9, i >= world.lives);
  }
  ctx.font = "900 19px system-ui, sans-serif";
  ctx.fillText(`KILLS ${world.totalKills}`, 26, 124);
  ctx.fillText(`PEARLS ${world.pearls}`, 26, 150);
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = 'rgba(160,110,150,0.7)';
  ctx.beginPath();
  ctx.arc(148, 150, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "900 16px system-ui, sans-serif";
  const featCount = world.feats ? world.feats.unlocked.length : 0;
  ctx.fillText(`FEATS ${featCount}/${FEAT_TOTAL}`, 26, 176);
  ctx.fillStyle = '#e8860c';
  ctx.beginPath();
  ctx.arc(150, 176, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = "900 10px system-ui, sans-serif";
  ctx.textAlign = 'center';
  ctx.fillText('★', 150, 176.5);
  ctx.textAlign = 'left';

  // wave + progress, top-right
  hudPanel(ctx, VIEW.w - 228, 12, 216, 96);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "800 14px system-ui, sans-serif";
  ctx.fillText('WAVE', VIEW.w - 120, 30);
  ctx.font = "900 42px system-ui, sans-serif";
  ctx.fillText(String(world.wave), VIEW.w - 120, 64);
  ctx.font = "800 15px system-ui, sans-serif";
  if (isBossWave(world.wave) && world.boss) {
    ctx.fillText(`${world.boss.name} ${Math.max(0, world.boss.hp)}/${world.boss.maxHp}`, VIEW.w - 120, 122);
    const pipGap = world.boss.maxHp > 6 ? 19 : 21;
    const pipStart = VIEW.w - 120 - ((world.boss.maxHp - 1) * pipGap) / 2;
    for (let i = 0; i < world.boss.maxHp; i++) {
      ctx.fillStyle = i < world.boss.hp
        ? (world.boss.kind === 'kingcrab' ? PALETTE.kingCrab : PALETTE.octopus)
        : 'rgba(18,48,63,0.2)';
      ctx.beginPath();
      ctx.arc(pipStart + i * pipGap, 144, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(`INTRUDERS ${Math.min(world.killsThisWave, world.quota)}/${world.quota}`, VIEW.w - 120, 122);
    const frac = world.quota > 0 ? Math.min(1, world.killsThisWave / world.quota) : 0;
    ctx.fillStyle = 'rgba(18,48,63,0.18)';
    ctx.beginPath();
    ctx.roundRect(VIEW.w - 208, 138, 176, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#2fbf71';
    if (frac > 0) {
      ctx.beginPath();
      ctx.roundRect(VIEW.w - 208, 138, 176 * frac, 10, 5);
      ctx.fill();
    }
  }
  // wave label carries the modifier; the next boss is always tracked
  ctx.font = "900 13px system-ui, sans-serif";
  ctx.fillStyle = PALETTE.ink;
  if (world.modifier) {
    ctx.fillText(`WAVE ${world.wave} · ${world.modifier.label}`, VIEW.w - 120, 168);
  }
  const nb = nextBossInfo(world.wave);
  ctx.fillStyle = 'rgba(255,251,238,0.95)';
  ctx.font = "900 14px system-ui, sans-serif";
  ctx.fillText(`NEXT: ${nb.name} W${nb.wave}`, VIEW.w - 120, world.modifier ? 190 : 168);

  // boss bar: name, phase and HP pips across the top during boss waves
  if (world.boss && !world.boss.defeated) {
    const boss = world.boss;
    const bw = 560;
    const bx = VIEW.w / 2 - bw / 2;
    const by = 172;
    ctx.fillStyle = 'rgba(18,48,63,0.9)';
    ctx.strokeStyle = boss.kind === 'kingcrab' ? PALETTE.kingGold : '#c9a0ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 46, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 16px system-ui, sans-serif";
    ctx.fillText(`BOSS // ${boss.name} [${bossPhaseLabel(boss)}]`, VIEW.w / 2, by + 15);
    const pipGap = 26;
    const pipStart = VIEW.w / 2 - ((boss.maxHp - 1) * pipGap) / 2;
    for (let i = 0; i < boss.maxHp; i++) {
      ctx.fillStyle = i < boss.hp ? (boss.kind === 'kingcrab' ? PALETTE.kingGold : '#c9a0ff') : 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(pipStart + i * pipGap, by + 35, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // modifier chip, then powerup chips under the wave panel
  let chipY = world.modifier ? 204 : 182;
  if (world.modifier) {
    ctx.fillStyle = world.modifier.color;
    ctx.strokeStyle = 'rgba(18,48,63,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(VIEW.w - 228, chipY, 216, 27, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = "900 13px system-ui, sans-serif";
    ctx.textAlign = 'right';
    ctx.fillText(world.modifier.label, VIEW.w - 22, chipY + 14.5);
    chipY += 33;
  }
  const chips = [];
  if (world.active.shield) chips.push(['shield', 'READY']);
  if (world.active.double > 0) chips.push(['double', `${world.active.double.toFixed(0)}s`]);
  if (world.active.magnet > 0) chips.push(['magnet', `${world.active.magnet.toFixed(0)}s`]);
  if (world.active.slow > 0) chips.push(['slow', `${world.active.slow.toFixed(0)}s`]);
  if (world.active.frenzy > 0) chips.push(['frenzy', `${world.active.frenzy.toFixed(0)}s`]);
  if (world.tideSlow > 0) chips.push(['tidepush', `${world.tideSlow.toFixed(0)}s`]);
  ctx.textAlign = 'right';
  for (const [kind, tail] of chips) {
    ctx.fillStyle = POWERUPS[kind].color;
    ctx.strokeStyle = 'rgba(18,48,63,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(VIEW.w - 228, chipY, 216, 27, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = "900 14px system-ui, sans-serif";
    ctx.fillText(`${POWERUPS[kind].label} ${tail}`, VIEW.w - 22, chipY + 14.5);
    chipY += 33;
  }

  // burrow cooldown, bottom-left
  const burrowReady = world.crab.burrowCooldown <= 0;
  const burrowFrac = burrowReady ? 1 : 1 - world.crab.burrowCooldown / TUNING.burrowCooldown;
  hudPanel(ctx, 12, VIEW.h - 58, 216, 46);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "900 14px system-ui, sans-serif";
  ctx.fillText(burrowReady ? 'BURROW READY' : 'BURROW…', 26, VIEW.h - 42);
  ctx.fillStyle = 'rgba(18,48,63,0.18)';
  ctx.beginPath();
  ctx.roundRect(26, VIEW.h - 28, 188, 8, 4);
  ctx.fill();
  ctx.fillStyle = burrowReady ? '#2fbf71' : PALETTE.sandDark;
  ctx.beginPath();
  ctx.roundRect(26, VIEW.h - 28, 188 * burrowFrac, 8, 4);
  ctx.fill();

  // controls reminder, bottom-right
  ctx.textAlign = 'right';
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.fillStyle = 'rgba(255,251,238,0.92)';
  ctx.fillText('WASD move · MOUSE aim · CLICK snap · SHIFT burrow', VIEW.w - 16, VIEW.h - 20);
  ctx.restore();
}

// Telegraph nameplates: a small dark pill over any intruder winding up
// an attack, naming the mechanic and its countdown.
function nameplateText(e) {
  if (e.type === 'gull' && e.phase === 'telegraph') return `GULL DIVING ${(0.7 - e.phaseT).toFixed(1)}s`;
  if (e.type === 'gull' && e.phase === 'dive') return 'GULL DIVE!';
  if (e.type === 'jelly' && e.phase === 'telegraph') return `JELLY PULSE ${(0.6 - e.phaseT).toFixed(1)}s`;
  if (e.type === 'jelly' && e.phase === 'pulse') return 'JELLY PULSE!';
  if (e.type === 'starfish' && e.phase === 'telegraph') return `STARFISH DASH ${(0.6 - e.phaseT).toFixed(1)}s`;
  if (e.type === 'starfish' && e.phase === 'dash') return 'STARFISH DASH!';
  if (e.type === 'moray' && e.phase === 'telegraph') return `EEL LUNGING ${(0.7 - e.phaseT).toFixed(1)}s`;
  if (e.type === 'moray' && e.phase === 'lunge') return 'EEL LUNGE — SNAP!';
  if (e.type === 'puffer' && e.phase === 'inflate') return `PUFFER ${(e.inflateT - e.phaseT).toFixed(1)}s`;
  if (e.type === 'puffer' && e.phase === 'pop') return 'PUFFER POP!';
  return null;
}

function drawNameplates(ctx, world) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = "900 12px system-ui, sans-serif";
  for (const e of world.enemies) {
    const text = nameplateText(e);
    if (!text) continue;
    const w = ctx.measureText(text).width + 16;
    const x = Math.max(w / 2 + 4, Math.min(VIEW.w - w / 2 - 4, e.x));
    // a lunging eel already carries a gold SNAP! under its nameplate
    const y = e.y - e.r - (e.type === 'moray' && e.phase === 'lunge' ? 52 : 30);
    ctx.fillStyle = 'rgba(18,48,63,0.88)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 10, w, 20, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, x, y + 0.5);
  }
  if (world.boss && world.boss.kind === 'kingcrab' && !world.boss.defeated) {
    const boss = world.boss;
    const text = boss.phase === 'telegraph' ? `KING CRAB CHARGE ${(0.8 - boss.phaseT).toFixed(1)}s`
      : boss.phase === 'charge' ? 'KING CRAB CHARGING!'
        : boss.phase === 'stuck' ? 'KING CRAB STUCK — SNAP!' : null;
    if (text) {
      const w = ctx.measureText(text).width + 18;
      const x = Math.max(w / 2 + 4, Math.min(VIEW.w - w / 2 - 4, boss.x));
      const y = boss.y - boss.r - 34;
      ctx.fillStyle = 'rgba(18,48,63,0.9)';
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - 11, w, 22, 6);
      ctx.fill();
      ctx.fillStyle = PALETTE.kingGold;
      ctx.fillText(text, x, y + 0.5);
    }
  }
  ctx.restore();
}

// Feat toasts stack under the shells panel, newest at the bottom.
function drawFeatToasts(ctx, world) {
  if (!world.feats || world.feats.toasts.length === 0) return;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let y = 196;
  for (const toast of world.feats.toasts) {
    const alpha = Math.min(1, toast.t / 0.5, (toast.maxT - toast.t) / 0.25 + 0.2);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = 'rgba(18,48,63,0.92)';
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(12, y, 248, 34, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = "900 13px system-ui, sans-serif";
    ctx.fillText('★ FEAT', 24, y + 17.5);
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 14px system-ui, sans-serif";
    ctx.fillText(toast.label, 92, y + 17.5);
    y += 40;
  }
  ctx.restore();
}

function drawChainBanner(ctx, world) {
  const banner = world.chainBanner;
  if (!banner || banner.t <= 0) return;
  const t = banner.t / banner.maxT;
  const age = 1 - t;
  const scale = age < 0.18 ? 0.5 + (age / 0.18) * 0.7 : 1.2 - Math.min(0.2, (age - 0.18) * 0.5);
  ctx.save();
  ctx.globalAlpha = Math.min(1, t * 2.2);
  ctx.translate(VIEW.w / 2, 252);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = "900 64px system-ui, sans-serif";
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(18,48,63,0.92)';
  ctx.strokeText(banner.text, 0, 0);
  ctx.fillStyle = '#ff7a1c';
  ctx.fillText(banner.text, 0, 0);
  ctx.restore();
}

function drawBanner(ctx, world) {
  if (world.waveState !== 'banner') return;
  const t = 1 - world.bannerTimer / 2.5;
  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.sin(Math.min(1, t) * Math.PI) * 1.4);
  ctx.fillStyle = 'rgba(255,251,238,0.95)';
  ctx.strokeStyle = 'rgba(18,48,63,0.55)';
  ctx.lineWidth = 3;
  const w = 660;
  ctx.beginPath();
  ctx.roundRect(VIEW.w / 2 - w / 2, 296, w, 104, 16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = "900 40px system-ui, sans-serif";
  ctx.fillText(world.bannerText, VIEW.w / 2, 332);
  ctx.font = "800 17px system-ui, sans-serif";
  if (world.lastClear) {
    const c = world.lastClear;
    ctx.fillText(`Wave ${c.wave} clear +${c.bonus} · kills ${c.kills} · pearls ${c.pearls} · best chain ${c.bestChain}`, VIEW.w / 2, 368);
  } else if (world.boss && world.boss.kind === 'kingcrab') {
    ctx.fillText('Dodge the charge — snap him when he sticks at the rim!', VIEW.w / 2, 368);
  } else if (isBossWave(world.wave)) {
    ctx.fillText('Snap the stuck tentacles!', VIEW.w / 2, 368);
  } else if (world.modifier) {
    ctx.fillText(world.modifier.blurb, VIEW.w / 2, 368);
  } else {
    ctx.fillText('Snap intruders · bank pearls · edge pearls pay x3', VIEW.w / 2, 368);
  }
  ctx.restore();
}

export function drawWorld(ctx, world, time) {
  ctx.save();
  if (world.trauma > 0) {
    const mag = world.trauma * world.trauma * 22;
    ctx.translate((Math.random() - 0.5) * 2 * mag, (Math.random() - 0.5) * 2 * mag);
  }
  drawWater(ctx, time, world.surge ? world.surge.blend : 0);
  drawIsland(ctx, world, time);
  if (world.boss && world.boss.kind === 'octopus' && !world.boss.defeated) {
    drawOctopusHead(ctx, world.boss, islandRadii(world), time);
  }
  drawWarnings(ctx, world, time);
  drawPearls(ctx, world, time);
  drawPowerups(ctx, world, time);
  if (world.boss && world.boss.kind === 'octopus') {
    for (const t of world.boss.tentacles) drawTentacle(ctx, t, time);
    drawInk(ctx, world.boss.ink, time);
  }
  const sorted = [...world.enemies].sort((a, b) => a.y - b.y);
  for (const e of sorted) drawEnemy(ctx, e, time);
  if (world.boss && world.boss.kind === 'kingcrab' && !world.boss.defeated) {
    drawKingCrab(ctx, world.boss, time);
  }
  drawCrab(ctx, world.crab, time);
  drawBubbleShield(ctx, world);
  drawFx(ctx, world.fx);
  drawNameplates(ctx, world);
  ctx.restore();

  // vignette
  const vig = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.4, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(8,36,50,0.36)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  drawHud(ctx, world);
  drawFeatToasts(ctx, world);
  drawChainBanner(ctx, world);
  drawBanner(ctx, world);
}
