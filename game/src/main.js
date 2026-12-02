// PINCH POINT boot: canvas, fixed-step loop, screen state machine, and the
// wiring between input, audio, world simulation, rendering and shot staging.

import { TUNING, VIEW } from './config.js';
import { seedFromLocation } from './rng.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createWorld, stepWorld } from './world.js';
import { drawWorld } from './render.js';
import { drawTitleScreen, drawGameOverScreen, drawPauseScreen } from './screens.js';
import { SHOT_SCENES, installShotScenes } from './shots.js';
import { stepFx } from './particles.js';

const BEST_KEY = 'pinch-point-best';

function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // storage may be unavailable; the run still counts on screen
  }
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.style.width = `${Math.floor(VIEW.w * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.h * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const input = createInput(canvas, VIEW);
const audio = createAudio();
const seed = seedFromLocation(window.location.search);
let world = createWorld(seed);
let mode = 'title';
let highScore = loadBest();
world.bestScore = highScore;
let newBest = false;
let frozenShot = false;

const shot = installShotScenes(world, window.location.search);
if (shot) {
  mode = shot.mode;
  frozenShot = true;
  if (shot.name === 'gameover') {
    newBest = world.score > highScore;
  }
}

function startGame() {
  world = createWorld(seedFromLocation(window.location.search));
  world.bestScore = highScore;
  mode = 'playing';
  newBest = false;
  audio.unlock();
}

function drainEvents() {
  for (const ev of world.events) {
    if (ev === 'snap') audio.playSnap();
    else if (ev === 'snap-hit' || ev === 'snap-hit-any') audio.playSnapHit();
    else if (ev === 'kill') audio.playKill();
    else if (ev === 'pearl') audio.playPearl();
    else if (ev === 'edge-pearl') audio.playEdgePearl();
    else if (ev === 'graze') audio.playGraze();
    else if (ev === 'hurt') audio.playHurt();
    else if (ev === 'shield') audio.playShield();
    else if (ev === 'pickup' || ev === 'shell') audio.playPickup();
    else if (ev === 'wave' || ev === 'wave-clear') audio.playWave();
    else if (ev === 'boss') audio.playBoss();
    else if (ev === 'boss-hit' || ev === 'boss-down') audio.playSlam();
    else if (ev === 'tentacle-slam') audio.playSlam();
    else if (ev === 'gull-dive') audio.playDive();
    else if (ev === 'jelly-pulse') audio.playPulse();
    else if (ev === 'chain') audio.playChain(world.combo.mult);
    else if (ev === 'surge') audio.playSurge();
    else if (ev === 'star-dash') audio.playStarDash();
    else if (ev === 'feat') audio.playFeat();
    else if (ev === 'eel-lunge' || ev === 'eel-snap') audio.playEelLunge();
    else if (ev === 'puffer-pop') audio.playPufferPop();
    else if (ev === 'puffer-deflate') audio.playPufferDeflate();
    else if (ev === 'kc-charge' || ev === 'kc-telegraph') audio.playKingCharge();
    else if (ev === 'kc-stuck' || ev === 'boss-phase2') audio.playSlam();
    else if (ev === 'tide-push') audio.playTidePush();
    else if (ev === 'gameover') audio.playGameOver();
  }
}

function currentInput() {
  const move = input.moveVector();
  return {
    moveX: move.x,
    moveY: move.y,
    aimX: input.mouse.x,
    aimY: input.mouse.y,
    snapPressed: input.consume('snap'),
    burrowPressed: input.consume('burrow'),
  };
}

function handleMetaKeys() {
  if (input.consume('mute')) audio.setMuted(!audio.isMuted());
  if (mode === 'title') {
    if (input.consume('start')) startGame();
    return;
  }
  if (mode === 'gameover') {
    if (input.consume('restart') || input.consume('start')) startGame();
    return;
  }
  if (input.consume('pause')) {
    mode = mode === 'paused' ? 'playing' : 'paused';
  }
  if (input.consume('restart')) startGame();
}

let last = performance.now();
let acc = 0;
let elapsed = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const realDt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  elapsed += realDt;
  input.tickBuffers(realDt);
  if (input.anyGesture) audio.unlock();
  // Frozen shot scenes are captures, not play: start and restart keys must not
  // reset the staged world out from under the screenshot.
  if (!frozenShot) handleMetaKeys();

  if (frozenShot) {
    stepFx(world.fx, realDt * 0.35);
  } else if (mode === 'playing') {
    if (world.hitStop > 0) {
      world.hitStop -= realDt;
    } else {
      acc += realDt;
      let steps = 0;
      while (acc >= TUNING.step && steps < 5) {
        stepWorld(world, currentInput(), TUNING.step);
        drainEvents();
        acc -= TUNING.step;
        steps += 1;
        if (world.gameOver) break;
      }
      if (steps === 5) acc = 0;
    }
    if (world.gameOver && mode === 'playing') {
      mode = 'gameover';
      newBest = world.score > highScore;
      if (newBest) {
        highScore = world.score;
        saveBest(highScore);
      }
    }
  }

  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  drawWorld(ctx, world, elapsed);
  if (mode === 'title') drawTitleScreen(ctx, world, highScore, elapsed);
  else if (mode === 'paused') drawPauseScreen(ctx);
  else if (mode === 'gameover') drawGameOverScreen(ctx, world, highScore, newBest);
}

window.PinchPoint = {
  get state() { return world; },
  get mode() { return mode; },
  step(stepInput, dt = TUNING.step) {
    stepWorld(world, stepInput, dt);
    drainEvents();
    if (world.gameOver) mode = 'gameover';
    return world;
  },
  startGame,
  stage(name) {
    if (!SHOT_SCENES[name]) return null;
    mode = SHOT_SCENES[name](world);
    frozenShot = true;
    return mode;
  },
};

requestAnimationFrame(frame);
