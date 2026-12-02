// Title, pause and game-over screens. The game-over screen always shows the
// final score big, with the wave, pearls, best combo and the cause of the last hit.

import { PALETTE, VIEW } from './config.js';
import { drawCrab } from './player.js';
import { drawHermit, drawGull, drawJelly, drawUrchin } from './enemies.js';

function panel(ctx, x, y, w, h, fill = 'rgba(255,251,238,0.96)') {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(23,50,63,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 20);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawTitleScreen(ctx, world, highScore, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,50,66,0.35)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 430, 96, 860, 600);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.crabDark;
  ctx.font = "900 92px system-ui, sans-serif";
  ctx.fillText('PINCH POINT', VIEW.w / 2, 196);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "800 26px system-ui, sans-serif";
  ctx.fillText('Snap intruders. Bank pearls. Hold the shrinking sand.', VIEW.w / 2, 252);

  // hero crab, large and proud, facing the player with both claws up
  const hero = { ...world.crab, x: VIEW.w / 2 - 250, y: 392, facing: -Math.PI / 2, snapTimer: 0, snapSide: 1, invuln: 0, burrowTimer: 0, squash: Math.sin(time * 3) * 0.08, scuttle: time * 4 };
  ctx.save();
  ctx.translate(hero.x, hero.y);
  ctx.scale(1.7, 1.7);
  ctx.translate(-hero.x, -hero.y);
  drawCrab(ctx, hero, time);
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "800 21px system-ui, sans-serif";
  const lines = [
    'WASD / arrows — scuttle (sideways is faster!)',
    'Mouse — aim your claws',
    'Click / Space — SNAP',
    'Shift / right-click — burrow dash',
    'Pearls near the water edge pay x3',
    'Every 5th wave: snap the octopus tentacles',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2 - 40, 318 + i * 34));

  // intruder legend
  const legend = [
    ['hermit', 'HERMIT', 'chases you'],
    ['gull', 'GULL', 'dodge the ring'],
    ['jelly', 'JELLYFISH', 'mind the pulse'],
    ['urchin', 'URCHIN', 'snap twice'],
  ];
  legend.forEach(([type, label, hint], i) => {
    const x = VIEW.w / 2 - 330 + i * 172;
    const y = 556;
    const fake = { id: 90 + i, type, x, y, r: 20, hp: 2, maxHp: 2, phase: 'enter', phaseT: 0, wobble: i, flash: 0, squash: 0, targetX: x, targetY: y + 30, pulseR: 30, pulsing: false };
    if (type === 'hermit') drawHermit(ctx, fake, time);
    else if (type === 'gull') drawGull(ctx, fake, time);
    else if (type === 'jelly') drawJelly(ctx, fake, time);
    else drawUrchin(ctx, fake, time);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.font = "900 15px system-ui, sans-serif";
    ctx.fillText(label, x, y + 42);
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.fillText(hint, x, y + 60);
  });

  if (time % 2.0 < 1.7) {
    ctx.fillStyle = PALETTE.crabDark;
    ctx.font = "900 30px system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText('PRESS ENTER OR CLICK TO START', VIEW.w / 2, 646);
  }
  if (highScore > 0) {
    ctx.fillStyle = PALETTE.ink;
    ctx.font = "800 18px system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText(`BEST ${String(highScore).padStart(6, '0')}`, VIEW.w / 2, 282);
  }
  ctx.restore();
}

export function drawGameOverScreen(ctx, world, highScore, isNewBest) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,32,44,0.62)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 380, 150, 760, 500);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.crabDark;
  ctx.font = "900 76px system-ui, sans-serif";
  ctx.fillText('GAME OVER', VIEW.w / 2, 238);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "800 20px system-ui, sans-serif";
  ctx.fillText(world.cause || 'THE TIDE TOOK THE COVE', VIEW.w / 2, 288);
  ctx.font = "800 17px system-ui, sans-serif";
  ctx.fillText('FINAL SCORE', VIEW.w / 2, 332);
  ctx.font = "900 84px system-ui, sans-serif";
  ctx.fillText(String(world.score).padStart(6, '0'), VIEW.w / 2, 392);
  if (isNewBest) {
    ctx.fillStyle = '#e8860c';
    ctx.font = "900 22px system-ui, sans-serif";
    ctx.fillText('NEW BEST!', VIEW.w / 2, 446);
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "800 23px system-ui, sans-serif";
  ctx.fillText(`WAVE ${world.finalWave || world.wave}   ·   PEARLS ${world.pearls}   ·   BEST COMBO x${world.bestMult}`, VIEW.w / 2, 492);
  ctx.font = "700 18px system-ui, sans-serif";
  ctx.fillText(`BEST ${String(Math.max(highScore, world.score)).padStart(6, '0')}`, VIEW.w / 2, 530);
  ctx.fillStyle = PALETTE.crabDark;
  ctx.font = "900 26px system-ui, sans-serif";
  ctx.fillText('PRESS R OR CLICK TO PINCH AGAIN', VIEW.w / 2, 592);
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
