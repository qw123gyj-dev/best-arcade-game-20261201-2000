// NEON VOIDRUNNER — entry point. Boots the canvas, runs the fixed-step
// loop, routes keys to screens, and supports ?shot=title|play|boss|over,
// which stages a deterministic scene for screenshots instead of the menu.

import { STEP, VIEW } from './config.js';
import { Input } from './input.js';
import { render } from './render.js';
import {
  SCREEN_OVER, SCREEN_PLAY, SCREEN_SHOP, SCREEN_TITLE, SCREEN_WIN,
  buyUpgrade, closeShop, createWorld, startRun, updateWorld,
} from './world.js';
import { stageShot } from './shots.js';
import { startMusic, stopMusic, unlockAudio } from './audio.js';
import { SHOP_KEYS } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const input = new Input(canvas);
const world = createWorld(Date.now() % 2147483647);
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
let shotMode = false;
if (shotName) {
  shotMode = true;
  stageShot(shotName, world);
  render(ctx, world, input);
  document.title = `NEON VOIDRUNNER — ${shotName}`;
}

let last = performance.now();
let accumulator = 0;

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function handleScreenKeys() {
  if (input.justPressed('Enter')) {
    if (world.screen === SCREEN_TITLE || world.screen === SCREEN_OVER || world.screen === SCREEN_WIN) {
      unlockAudio();
      startMusic();
      startRun(world);
      announce('Run started. Good hunting.');
    } else if (world.screen === SCREEN_SHOP) {
      closeShop(world);
    }
  }
  if (world.screen === SCREEN_SHOP) {
    SHOP_KEYS.forEach((key, index) => {
      if (input.justPressed(`Digit${index + 1}`) || input.justPressed(`Numpad${index + 1}`)) {
        const offer = world.shopOffers[index];
        if (offer) buyUpgrade(world, offer);
      }
    });
    if (input.justPressed('KeyC')) closeShop(world);
  }
  if (input.justPressed('KeyM')) {
    if (world.screen === SCREEN_PLAY) stopMusic();
    else startMusic();
  }
  if (input.justPressed('KeyP') && world.screen === SCREEN_PLAY) {
    world.paused = !world.paused;
    announce(world.paused ? 'Paused.' : 'Resumed.');
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (shotMode) return;
  handleScreenKeys();
  if (world.screen === SCREEN_TITLE) {
    world.time += elapsed;
    render(ctx, world, input);
    input.endFrame();
    return;
  }
  if (world.paused) {
    render(ctx, world, input);
    ctx.save();
    ctx.fillStyle = 'rgba(4,2,10,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 40px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — P TO RESUME', VIEW.width / 2, VIEW.height / 2);
    ctx.restore();
    input.endFrame();
    return;
  }
  accumulator += elapsed;
  while (accumulator >= STEP) {
    updateWorld(world, input, STEP);
    accumulator -= STEP;
  }
  render(ctx, world, input);
  input.endFrame();
}

if (!shotMode) {
  announce('NEON VOIDRUNNER loaded. Press Enter to launch.');
  requestAnimationFrame(frame);
}
