// Title, pause and game-over screens. The title panel is translucent so
// the live cove plays behind it; game over always shows the final score
// big, with the rank title it earned, the feats collected this run,
// kills, wave, pearls, best chain and the cause of the last hit.

import { PALETTE, VIEW } from './config.js';
import { drawCrab } from './player.js';
import { drawHermit, drawGull, drawJelly, drawUrchin, drawStarfish, drawMoray, drawPuffer } from './enemies.js';
import { FEAT_TOTAL, earnedFeatLabels, rankTitle } from './feats.js';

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
  // a smaller panel than v2, set below the HUD so the live cove and the
  // score ribbon both stay visible around it
  panel(ctx, VIEW.w / 2 - 390, 162, 780, 538, 'rgba(255,251,238,0.88)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.crabDark;
  ctx.font = "900 80px system-ui, sans-serif";
  ctx.fillText('PINCH POINT', VIEW.w / 2, 228);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "800 23px system-ui, sans-serif";
  ctx.fillText('Snap intruders. Bank pearls. Hold the shrinking sand.', VIEW.w / 2, 276);
  ctx.font = "900 16px system-ui, sans-serif";
  ctx.fillStyle = '#0f7d99';
  ctx.fillText('7 INTRUDERS · 2 BOSSES · 12 FEATS · x12 CHAINS · 6 POWERUPS · WAVE MODIFIERS', VIEW.w / 2, 306);

  // hero crab inside the panel, fully clear of the panel edges
  const hero = { ...world.crab, x: VIEW.w / 2 - 262, y: 424, facing: -Math.PI / 2, snapTimer: 0, snapSide: 1, invuln: 0, burrowTimer: 0, squash: Math.sin(time * 3) * 0.08, scuttle: time * 4, frenzy: false };
  drawCrab(ctx, hero, time);

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "800 19px system-ui, sans-serif";
  const lines = [
    'WASD / arrows — scuttle (sideways is faster!)',
    'Mouse — aim your claws · Click / Space — SNAP',
    'Shift / right-click — burrow dash',
    'Pearls near the water edge pay x3',
    'Chain kills to x12 — PINCH FRENZY!',
    'Bosses: octopus W5 · King Crab W10',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2 - 118, 358 + i * 29));

  // intruder legend: all seven kinds in two rows
  const legend = [
    ['hermit', 'HERMIT', 'chases you'],
    ['gull', 'GULL', 'dodge the ring'],
    ['jelly', 'JELLYFISH', 'mind the pulse'],
    ['urchin', 'URCHIN', 'snap twice'],
    ['starfish', 'STARFISH', 'dodge the dash'],
    ['moray', 'MORAY EEL', 'snap the lunge'],
    ['puffer', 'PUFFER', 'deflate for pearls'],
  ];
  const drawLegendItem = ([type, label, hint], x, y, i) => {
    const fake = {
      id: 90 + i, type, x, y, r: 22, hp: 2, maxHp: 2,
      phase: type === 'moray' ? 'lurk' : type === 'puffer' ? 'drift' : 'enter',
      phaseT: 0, wobble: i, spin: time * 0.8 + i, flash: 0, squash: 0,
      vx: 40, vy: 0, targetX: x + 60, targetY: y, dashX: 1, dashY: 0,
      pulseR: 30, pulsing: false, inflateT: 2.2, popR: 0, homeX: x, homeY: y,
    };
    if (type === 'hermit') drawHermit(ctx, fake, time);
    else if (type === 'gull') drawGull(ctx, fake, time);
    else if (type === 'jelly') drawJelly(ctx, fake, time);
    else if (type === 'starfish') drawStarfish(ctx, fake, time);
    else if (type === 'moray') drawMoray(ctx, fake, time);
    else if (type === 'puffer') drawPuffer(ctx, fake, time);
    else drawUrchin(ctx, fake, time);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.font = "900 14px system-ui, sans-serif";
    ctx.fillText(label, x, y + 42);
    ctx.font = "700 11.5px system-ui, sans-serif";
    ctx.fillText(hint, x, y + 59);
  };
  legend.slice(0, 4).forEach((item, i) => drawLegendItem(item, VIEW.w / 2 - 270 + i * 180, 542, i));
  legend.slice(4).forEach((item, i) => drawLegendItem(item, VIEW.w / 2 - 180 + i * 180, 624, i + 4));

  if (time % 2.0 < 1.7) {
    ctx.fillStyle = 'rgba(255,251,238,0.94)';
    ctx.strokeStyle = 'rgba(18,48,63,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(VIEW.w / 2 - 280, 712, 560, 46, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.crabDark;
    ctx.font = "900 26px system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText('PRESS ENTER OR CLICK TO START', VIEW.w / 2, 735.5);
  }
  if (highScore > 0) {
    ctx.fillStyle = PALETTE.ink;
    ctx.font = "800 17px system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText(`BEST ${String(highScore).padStart(6, '0')}`, VIEW.w / 2 + 288, 276);
  }
  ctx.restore();
}

export function drawGameOverScreen(ctx, world, highScore, isNewBest) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,32,44,0.5)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 370, 146, 740, 560, 'rgba(255,251,238,0.9)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.crabDark;
  ctx.font = "900 68px system-ui, sans-serif";
  ctx.fillText('GAME OVER', VIEW.w / 2, 198);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "800 19px system-ui, sans-serif";
  ctx.fillText(world.cause || 'THE TIDE TOOK THE COVE', VIEW.w / 2, 240);
  ctx.font = "800 16px system-ui, sans-serif";
  ctx.fillText('FINAL SCORE', VIEW.w / 2, 272);
  ctx.font = "900 80px system-ui, sans-serif";
  ctx.fillText(String(world.score).padStart(6, '0'), VIEW.w / 2, 328);
  // rank title earned by the final score
  ctx.fillStyle = '#e8860c';
  ctx.font = "900 26px system-ui, sans-serif";
  ctx.fillText(`— ${rankTitle(world.score)} —`, VIEW.w / 2, 380);
  if (isNewBest) {
    ctx.font = "900 19px system-ui, sans-serif";
    ctx.fillText('NEW BEST!', VIEW.w / 2, 406);
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "900 23px system-ui, sans-serif";
  ctx.fillText(`KILLS ${world.totalKills}   ·   WAVE ${world.finalWave || world.wave}   ·   PEARLS ${world.pearls}`, VIEW.w / 2, 440);
  ctx.font = "800 20px system-ui, sans-serif";
  ctx.fillText(`BEST CHAIN x${world.bestMult} (${world.bestChain} in a row)`, VIEW.w / 2, 470);
  // feats earned this run, two columns
  const labels = earnedFeatLabels(world);
  ctx.font = "900 17px system-ui, sans-serif";
  ctx.fillStyle = '#0f7d99';
  ctx.fillText(`FEATS EARNED ${labels.length}/${FEAT_TOTAL}`, VIEW.w / 2, 504);
  ctx.font = "800 15px system-ui, sans-serif";
  ctx.fillStyle = PALETTE.ink;
  if (labels.length === 0) {
    ctx.fillText('No feats this run — snap something!', VIEW.w / 2, 532);
  } else {
    const half = Math.ceil(labels.length / 2);
    labels.forEach((label, i) => {
      const col = i < half ? 0 : 1;
      const row = col === 0 ? i : i - half;
      const x = VIEW.w / 2 + (col === 0 ? -168 : 168);
      ctx.fillText(`★ ${label}`, x, 530 + row * 22);
    });
  }
  ctx.font = "700 17px system-ui, sans-serif";
  ctx.fillText(`BEST ${String(Math.max(highScore, world.score)).padStart(6, '0')}`, VIEW.w / 2, 642);
  ctx.fillStyle = PALETTE.crabDark;
  ctx.font = "900 25px system-ui, sans-serif";
  ctx.fillText('PRESS R OR CLICK TO PINCH AGAIN', VIEW.w / 2, 676);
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
