// Title, pause and game-over screens. The title panel is translucent so
// the live cove plays behind it; game over always shows the final score
// big, with kills, wave, pearls, best chain and the cause of the last hit.

import { PALETTE, VIEW } from './config.js';
import { drawCrab } from './player.js';
import { drawHermit, drawGull, drawJelly, drawUrchin, drawStarfish } from './enemies.js';

function panel(ctx, x, y, w, h, fill = 'rgba(255,251,238,0.9)') {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(18,48,63,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 20);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawTitleScreen(ctx, world, highScore, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,50,66,0.16)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 420, 118, 840, 540, 'rgba(255,251,238,0.87)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.crabDark;
  ctx.font = "900 88px system-ui, sans-serif";
  ctx.fillText('PINCH POINT', VIEW.w / 2, 192);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "800 25px system-ui, sans-serif";
  ctx.fillText('Snap intruders. Bank pearls. Hold the shrinking sand.', VIEW.w / 2, 246);
  ctx.font = "900 18px system-ui, sans-serif";
  ctx.fillStyle = '#0f7d99';
  ctx.fillText('5 INTRUDERS · OCTOPUS BOSS · TIDE SURGES · x8 CHAINS · 4 POWERUPS', VIEW.w / 2, 278);

  // hero crab, large and proud, facing the player with both claws up
  const hero = { ...world.crab, x: VIEW.w / 2 - 268, y: 404, facing: -Math.PI / 2, snapTimer: 0, snapSide: 1, invuln: 0, burrowTimer: 0, squash: Math.sin(time * 3) * 0.08, scuttle: time * 4 };
  ctx.save();
  ctx.translate(hero.x, hero.y);
  ctx.scale(1.45, 1.45);
  ctx.translate(-hero.x, -hero.y);
  drawCrab(ctx, hero, time);
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "800 20px system-ui, sans-serif";
  const lines = [
    'WASD / arrows — scuttle (sideways is faster!)',
    'Mouse — aim your claws',
    'Click / Space — SNAP',
    'Shift / right-click — burrow dash',
    'Pearls near the water edge pay x3',
    'Tide surges shrink the sand — grab beached pearls',
    'Every 5th wave: snap the octopus tentacles',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2 - 58, 328 + i * 31));

  // intruder legend: all five kinds
  const legend = [
    ['hermit', 'HERMIT', 'chases you'],
    ['gull', 'GULL', 'dodge the ring'],
    ['jelly', 'JELLYFISH', 'mind the pulse'],
    ['urchin', 'URCHIN', 'snap twice'],
    ['starfish', 'STARFISH', 'dodge the dash'],
  ];
  legend.forEach(([type, label, hint], i) => {
    const x = VIEW.w / 2 - 344 + i * 172;
    const y = 560;
    const fake = { id: 90 + i, type, x, y, r: 22, hp: 2, maxHp: 2, phase: 'enter', phaseT: 0, wobble: i, spin: time * 0.8 + i, flash: 0, squash: 0, targetX: x, targetY: y + 30, dashX: 1, dashY: 0, pulseR: 30, pulsing: false };
    if (type === 'hermit') drawHermit(ctx, fake, time);
    else if (type === 'gull') drawGull(ctx, fake, time);
    else if (type === 'jelly') drawJelly(ctx, fake, time);
    else if (type === 'starfish') drawStarfish(ctx, fake, time);
    else drawUrchin(ctx, fake, time);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.font = "900 15px system-ui, sans-serif";
    ctx.fillText(label, x, y + 44);
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.fillText(hint, x, y + 62);
  });

  if (time % 2.0 < 1.7) {
    ctx.fillStyle = PALETTE.crabDark;
    ctx.font = "900 29px system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText('PRESS ENTER OR CLICK TO START', VIEW.w / 2, 700);
  }
  if (highScore > 0) {
    ctx.fillStyle = PALETTE.ink;
    ctx.font = "800 18px system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText(`BEST ${String(highScore).padStart(6, '0')}`, VIEW.w / 2 + 300, 240);
  }
  ctx.restore();
}

export function drawGameOverScreen(ctx, world, highScore, isNewBest) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,32,44,0.5)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 350, 160, 700, 480, 'rgba(255,251,238,0.89)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.crabDark;
  ctx.font = "900 74px system-ui, sans-serif";
  ctx.fillText('GAME OVER', VIEW.w / 2, 232);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "800 20px system-ui, sans-serif";
  ctx.fillText(world.cause || 'THE TIDE TOOK THE COVE', VIEW.w / 2, 280);
  ctx.font = "800 17px system-ui, sans-serif";
  ctx.fillText('FINAL SCORE', VIEW.w / 2, 322);
  ctx.font = "900 86px system-ui, sans-serif";
  ctx.fillText(String(world.score).padStart(6, '0'), VIEW.w / 2, 384);
  if (isNewBest) {
    ctx.fillStyle = '#e8860c';
    ctx.font = "900 22px system-ui, sans-serif";
    ctx.fillText('NEW BEST!', VIEW.w / 2, 442);
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "900 24px system-ui, sans-serif";
  ctx.fillText(`KILLS ${world.totalKills}   ·   WAVE ${world.finalWave || world.wave}   ·   PEARLS ${world.pearls}`, VIEW.w / 2, 490);
  ctx.font = "800 21px system-ui, sans-serif";
  ctx.fillText(`BEST CHAIN x${world.bestMult} (${world.bestChain} in a row)`, VIEW.w / 2, 526);
  ctx.font = "700 18px system-ui, sans-serif";
  ctx.fillText(`BEST ${String(Math.max(highScore, world.score)).padStart(6, '0')}`, VIEW.w / 2, 558);
  ctx.fillStyle = PALETTE.crabDark;
  ctx.font = "900 26px system-ui, sans-serif";
  ctx.fillText('PRESS R OR CLICK TO PINCH AGAIN', VIEW.w / 2, 600);
  ctx.restore();
}

export function drawPauseScreen(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,32,44,0.5)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 260, 300, 520, 200);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "900 52px system-ui, sans-serif";
  ctx.fillText('PAUSED', VIEW.w / 2, 368);
  ctx.font = "800 19px system-ui, sans-serif";
  ctx.fillText('P / Esc to resume · R to restart · M to mute', VIEW.w / 2, 424);
  ctx.restore();
}
