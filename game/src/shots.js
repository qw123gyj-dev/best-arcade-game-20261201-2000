// Screenshot scenes: each one stages the real world into a fixed, readable
// frame by playing the actual rules forward with a seeded autopilot, then
// returns which screen to draw over it. The title scene shows the menu, the
// play scene a busy mid-wave fight, the boss scene a boss with its health
// bar, and the over scene the game-over panel with a final score.

import { STEP } from './config.js';
import {
  SCREEN_OVER, SCREEN_PLAY, SCREEN_SHOP, SCREEN_TITLE, closeShop, createWorld,
  startRun, updateWorld,
} from './world.js';
import { makeBoss, makeEnemy } from './entities.js';
import { angleTo } from './random.js';

const PLAY_SECONDS = 26;
const BOSS_SECONDS = 14;

function autopilot(world) {
  const p = world.player;
  if (!p.alive) return { x: 0, y: 0, fire: false };
  // Flee the nearest threat, drift toward the nearest shard, keep firing.
  let threat = null;
  let threatD = Infinity;
  for (const e of world.enemies) {
    const d = (e.x - p.x) * (e.x - p.x) + (e.y - p.y) * (e.y - p.y);
    if (d < threatD) {
      threatD = d;
      threat = e;
    }
  }
  if (world.boss) threat = world.boss;
  let mx = 0;
  let my = 0;
  if (threat && threatD < 220 * 220) {
    const a = angleTo(threat.x, threat.y, p.x, p.y);
    mx = Math.cos(a);
    my = Math.sin(a);
  } else if (world.shardsList.length > 0) {
    const s = world.shardsList[0];
    const a = angleTo(p.x, p.y, s.x, s.y);
    mx = Math.cos(a) * 0.6;
    my = Math.sin(a) * 0.6;
  } else {
    mx = Math.sin(world.time * 0.7) * 0.5;
    my = Math.cos(world.time * 0.5) * 0.3;
  }
  return { x: mx, y: my, fire: true };
}

// A minimal input stand-in for the autopilot: the world only reads
// moveVector, firing, justPressed and the mouse position.
function pilotInput(world) {
  const move = autopilot(world);
  const target = world.boss || world.enemies[0];
  return {
    moveVector: () => ({ x: move.x, y: move.y }),
    firing: () => move.fire,
    justPressed: () => false,
    mouseX: target ? target.x : world.player.x,
    mouseY: target ? target.y : world.player.y - 100,
  };
}

// Play the real update forward. If the pilot clears a wave and the shop
// opens, buy nothing and keep flying, so the frame stays a combat frame.
function stepFor(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen === SCREEN_SHOP) closeShop(world);
    updateWorld(world, pilotInput(world), STEP);
    if (world.screen === SCREEN_OVER) break;
  }
}

export function stageShot(name, world) {
  if (name === 'title') {
    const fresh = createWorld(42);
    Object.assign(world, fresh);
    world.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE };
  }
  if (name === 'boss') {
    const fresh = createWorld(77);
    Object.assign(world, fresh);
    startRun(world);
    world.zone = 1;
    world.wave = 5;
    world.waveInZone = 4;
    world.score = 18450;
    world.shards = 320;
    world.kills = 96;
    world.combo = 12;
    world.multiplier = 3;
    world.upgrades = { rapid: 2, twin: 1, heavy: 2, hull: 1, magnet: 1 };
    world.relics = [{ id: 'voidheart', name: 'VOID HEART', desc: '' }, { id: 'compass', name: 'STAR COMPASS', desc: '' }];
    world.boss = makeBoss('VOID MAW', 1);
    world.boss.hp = Math.floor(world.boss.maxHp * 0.62);
    world.waveState = 'boss';
    world.screen = SCREEN_PLAY;
    for (let i = 0; i < 4; i += 1) world.enemies.push(makeEnemy('drifter', 1, world.rng, false));
    stepFor(world, BOSS_SECONDS);
    if (!world.boss) {
      // The pilot finished the boss: put it back at 62% hull for the frame.
      world.zone = 1;
      world.wave = 5;
      world.waveInZone = 4;
      world.boss = makeBoss('VOID MAW', 1);
      world.boss.hp = Math.floor(world.boss.maxHp * 0.62);
      world.waveState = 'boss';
      world.screen = SCREEN_PLAY;
      stepFor(world, 2);
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'over') {
    const fresh = createWorld(99);
    Object.assign(world, fresh);
    startRun(world);
    world.score = 24870;
    world.kills = 141;
    world.zone = 2;
    world.wave = 8;
    world.stats.bossesDown = 1;
    world.stats.grazes = 23;
    world.stats.shots = 620;
    world.stats.hits = 301;
    world.upgrades = { rapid: 3, twin: 1, heavy: 2, pierce: 1, hull: 2, magnet: 2 };
    world.relics = [{ id: 'voidheart', name: 'VOID HEART', desc: '' }];
    world.lives = 0;
    world.player.hull = 0;
    world.player.alive = false;
    world.deathCause = 'RAMMED BY A SPLITTER';
    world.screen = SCREEN_OVER;
    world.best = 24870;
    world.grazeCount = 23;
    world.bannerTimer = 0;
    updateWorld(world, pilotInput(world), STEP);
    return { screen: SCREEN_OVER };
  }
  // Default: play — a busy mid-wave fight in zone 1, wave 2.
  const fresh = createWorld(7);
  Object.assign(world, fresh);
  startRun(world);
  world.score = 8230;
  world.shards = 148;
  world.kills = 47;
  world.combo = 9;
  world.multiplier = 2;
  world.upgrades = { rapid: 1, heavy: 1, magnet: 1 };
  world.waveInZone = 2;
  world.wave = 2;
  stepFor(world, PLAY_SECONDS);
  if (world.screen === SCREEN_OVER) {
    // The pilot died: restage and play a shorter, safer stretch.
    const retry = createWorld(7);
    Object.assign(world, retry);
    startRun(world);
    world.score = 8230;
    world.shards = 148;
    world.kills = 47;
    world.combo = 9;
    world.multiplier = 2;
    world.upgrades = { rapid: 1, heavy: 1, magnet: 1 };
    stepFor(world, 12);
  }
  // Top the arena up so the frame reads as a busy mid-wave fight.
  const kinds = ['drifter', 'weaver', 'spinner', 'splitter', 'mine'];
  while (world.enemies.length < 6) {
    const kind = kinds[world.enemies.length % kinds.length];
    world.enemies.push(makeEnemy(kind, world.zone, world.rng, world.enemies.length === 0));
  }
  return { screen: world.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY };
}
