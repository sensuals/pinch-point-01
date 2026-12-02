// The crab: scuttle movement with a sideways speed edge, the claw snap, and the
// burrow dash. Movement decomposes into forward and lateral parts relative to the
// aim facing, so strafing around a telegraph is faster than backing away from it.

import { PALETTE, TUNING, clampToIsland } from './config.js';

export function createCrab(x, y) {
  return {
    x, y, vx: 0, vy: 0,
    facing: -Math.PI / 2,
    snapTimer: 0, snapCooldown: 0, snapId: 0, snapFresh: false, snapSide: 1,
    burrowTimer: 0, burrowCooldown: 0,
    invuln: 0, squash: 0, scuttle: 0, hurtFlash: 0,
    knockX: 0, knockY: 0,
  };
}

export function crabHurtbox(crab) {
  return { x: crab.x, y: crab.y, r: TUNING.crabHurtR };
}

export function isBurrowed(crab) {
  return crab.burrowTimer > 0;
}

export function stepCrab(crab, input, dt, radii, doubleSnap) {
  crab.snapFresh = false;
  crab.facing = Math.atan2(input.aimY - crab.y, input.aimX - crab.x);
  crab.snapCooldown = Math.max(0, crab.snapCooldown - dt);
  crab.snapTimer = Math.max(0, crab.snapTimer - dt);
  crab.burrowCooldown = Math.max(0, crab.burrowCooldown - dt);
  crab.invuln = Math.max(0, crab.invuln - dt);
  crab.hurtFlash = Math.max(0, crab.hurtFlash - dt);
  crab.squash += (0 - crab.squash) * Math.min(1, dt * 14);

  const burrowed = isBurrowed(crab);
  if (input.burrowPressed && crab.burrowCooldown <= 0 && !burrowed) {
    crab.burrowTimer = TUNING.burrowTime;
    crab.burrowCooldown = TUNING.burrowCooldown;
    crab.squash = -0.35;
  }
  if (crab.burrowTimer > 0) {
    crab.burrowTimer = Math.max(0, crab.burrowTimer - dt);
    if (crab.burrowTimer === 0) crab.squash = 0.4;
  }

  if (input.snapPressed && crab.snapCooldown <= 0 && !isBurrowed(crab)) {
    crab.snapTimer = TUNING.snapActive;
    crab.snapCooldown = doubleSnap ? TUNING.snapCooldownFast : TUNING.snapCooldown;
    crab.snapId += 1;
    crab.snapFresh = true;
    crab.snapSide = -crab.snapSide;
    crab.squash = 0.3;
  }

  let mx = input.moveX;
  let my = input.moveY;
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }

  const fx = Math.cos(crab.facing);
  const fy = Math.sin(crab.facing);
  const forward = mx * fx + my * fy;
  const lateral = -mx * fy + my * fx;
  const speed = isBurrowed(crab) ? TUNING.burrowSpeed : TUNING.crabSpeed;
  let vx = (fx * forward + -fy * lateral * TUNING.lateralBoost) * speed;
  let vy = (fy * forward + fx * lateral * TUNING.lateralBoost) * speed;
  if (isBurrowed(crab) && len < 0.1) {
    vx = fx * speed;
    vy = fy * speed;
  }

  crab.knockX *= Math.pow(0.0001, dt);
  crab.knockY *= Math.pow(0.0001, dt);
  crab.vx = vx + crab.knockX;
  crab.vy = vy + crab.knockY;
  crab.x += crab.vx * dt;
  crab.y += crab.vy * dt;
  const clamped = clampToIsland(crab.x, crab.y, radii.rx, radii.ry, 20);
  crab.x = clamped.x;
  crab.y = clamped.y;

  const moving = Math.hypot(crab.vx, crab.vy);
  if (moving > 12) crab.scuttle += dt * (6 + moving * 0.045);
  return crab;
}

export function knockCrab(crab, fromX, fromY, power) {
  const dx = crab.x - fromX;
  const dy = crab.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  crab.knockX = (dx / d) * power;
  crab.knockY = (dy / d) * power;
  crab.squash = -0.45;
}

function drawClaw(ctx, x, y, angle, size, open) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = PALETTE.crabRed;
  ctx.beginPath();
  ctx.arc(0, 0, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.crabCream;
  ctx.beginPath();
  ctx.moveTo(size * 0.25, -size * open);
  ctx.lineTo(size * 1.35, -size * 0.12);
  ctx.lineTo(size * 0.3, size * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(size * 0.25, size * open);
  ctx.lineTo(size * 1.35, size * 0.12);
  ctx.lineTo(size * 0.3, -size * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawCrab(ctx, crab, time) {
  const burrowed = isBurrowed(crab);
  ctx.save();
  ctx.translate(crab.x, crab.y);
  ctx.scale(1.5, 1.5);
  if (crab.invuln > 0 && !burrowed && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.45;

  // warm glow + soft shadow so the hero reads against the sand at any size
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = '#ff7a3c';
  ctx.beginPath();
  ctx.ellipse(0, 6, 44, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(110,60,10,0.32)';
  ctx.beginPath();
  ctx.ellipse(3, 12, 36, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  if (burrowed) {
    // sand mound with eyes peeking out
    ctx.fillStyle = PALETTE.sandDark;
    ctx.beginPath();
    ctx.ellipse(0, 4, 34, 17, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath();
    ctx.ellipse(0, 2, 26, 12, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.crabDark;
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 8, -4);
      ctx.lineTo(side * 11, -14);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(side * 11, -16, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.beginPath();
      ctx.arc(side * 11 + Math.cos(crab.facing) * 2, -16 + Math.sin(crab.facing) * 2, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  ctx.rotate(crab.facing + Math.PI / 2);
  const sx = 1 + crab.squash * 0.35;
  const sy = 1 - crab.squash * 0.3;
  ctx.scale(sx, sy);

  // legs, three per side, scuttling
  ctx.strokeStyle = PALETTE.crabDark;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const swing = Math.sin(crab.scuttle + i * 1.1 + (side > 0 ? 0 : Math.PI)) * 7;
      const hipY = -8 + i * 11;
      ctx.beginPath();
      ctx.moveTo(side * 22, hipY);
      ctx.lineTo(side * 38, hipY + 4 + swing * 0.4);
      ctx.lineTo(side * 47, hipY + 13 + swing);
      ctx.stroke();
    }
  }

  // body shell
  const flash = crab.hurtFlash > 0;
  ctx.fillStyle = flash ? '#ffffff' : PALETTE.crabRed;
  ctx.beginPath();
  ctx.ellipse(0, 0, 30, 23, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.crabDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,227,179,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 1, 19, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 3, 11, Math.PI * 1.2, Math.PI * 1.8);
  ctx.stroke();

  // eye stalks
  for (const side of [-1, 1]) {
    ctx.strokeStyle = PALETTE.crabDark;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(side * 8, -18);
    ctx.lineTo(side * 11, -29);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(side * 11, -31, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.arc(side * 11, -32, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // claws: the snapping claw lunges forward while snapTimer runs;
  // Claw Frenzy sets them glowing orange and a touch larger
  const snapping = crab.snapTimer > 0;
  for (const side of [-1, 1]) {
    const isSnapSide = snapping && side === crab.snapSide;
    const lunge = isSnapSide ? 20 : 0;
    const open = isSnapSide ? 0.25 : 0.65;
    if (crab.frenzy) {
      ctx.save();
      ctx.globalAlpha = 0.35 + Math.sin(time * 10 + side) * 0.12;
      ctx.fillStyle = '#ff7a3c';
      ctx.beginPath();
      ctx.arc(side * 27, -24 - lunge, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawClaw(ctx, side * 27, -24 - lunge, side * 0.5 - Math.PI / 2 + (isSnapSide ? -side * 0.25 : 0), (isSnapSide ? 15 : 12.5) * (crab.frenzy ? 1.18 : 1), open);
  }

  ctx.restore();

  // snap arc flash in world space so the hit zone reads in screenshots
  if (crab.snapTimer > 0) {
    const t = crab.snapTimer / TUNING.snapActive;
    ctx.save();
    ctx.globalAlpha = 0.42 * t + 0.16;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(crab.x, crab.y);
    ctx.arc(crab.x, crab.y, TUNING.snapRange, crab.facing - TUNING.snapArc, crab.facing + TUNING.snapArc);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.55 * t + 0.2;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(crab.x, crab.y, TUNING.snapRange, crab.facing - TUNING.snapArc, crab.facing + TUNING.snapArc);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawCrabIcon(ctx, x, y, scale = 1, dim = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = dim ? 0.25 : 1;
  ctx.fillStyle = PALETTE.crabRed;
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * 14, -8, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.crabDark;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(side * 5, -8);
    ctx.lineTo(side * 6, -14);
    ctx.stroke();
  }
  ctx.restore();
}
