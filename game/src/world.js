// World: the whole simulation. Owns the player, enemies, bullets, shards,
// waves, zones, bosses, the shop, the combo and the score. The renderer only
// reads this state; nothing here draws.

import {
  ARENA, BOSSES, ENEMIES, PLAYER, RELICS, SCORE, STEP, UPGRADES, VIEW, ZONES,
} from './config.js';
import { angleTo, clamp, distanceSquared, makeRng, range } from './random.js';
import {
  makeBoss, makeEnemy, makeEnemyBullet, makeFloatText, makeParticle,
  makePlayerBullet, makeShard, pickEnemyKind,
} from './entities.js';
import { sfx } from './audio.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_SHOP = 'shop';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const COMBO_WINDOW = 2.2;
const GRAZE_RADIUS = 46;

export function createWorld(seed) {
  return {
    rng: makeRng(seed || 1337),
    screen: SCREEN_TITLE,
    time: 0,
    score: 0,
    best: 0,
    shards: 0,
    zone: 0,
    wave: 1,
    waveInZone: 1,
    lives: 3,
    credits: 3,
    kills: 0,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    grazeCount: 0,
    deaths: 0,
    deathCause: '',
    player: freshPlayer(),
    enemies: [],
    boss: null,
    bullets: [],
    enemyBullets: [],
    shardsList: [],
    particles: [],
    floats: [],
    spawnQueue: 0,
    spawnTimer: 0,
    waveState: 'intro',
    waveTimer: 2.2,
    shopOffers: [],
    shopBought: [],
    upgrades: {},
    relics: [],
    bombs: 1,
    bombFlash: 0,
    shake: 0,
    slowmo: 0,
    aegisTimer: 0,
    veilUsed: false,
    banner: '',
    bannerTimer: 0,
    stats: { shots: 0, hits: 0, grazes: 0, bossesDown: 0 },
  };
}

function freshPlayer() {
  return {
    x: VIEW.width / 2,
    y: ARENA.y + ARENA.height - 80,
    vx: 0,
    vy: 0,
    radius: PLAYER.radius,
    hull: PLAYER.maxHull,
    maxHull: PLAYER.maxHull,
    fireTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirY: -1,
    invuln: 0,
    aimAngle: -Math.PI / 2,
    alive: true,
    thrust: 0,
  };
}

// ---- derived player stats: base values plus every upgrade and relic ----

export function playerStats(world) {
  const u = world.upgrades;
  const has = (id) => world.relics.some((r) => r.id === id);
  return {
    fireInterval: PLAYER.fireInterval / (1 + 0.18 * (u.rapid || 0)),
    multishot: 1 + (u.twin || 0),
    pierce: u.pierce || 0,
    damage: PLAYER.bulletDamage + (u.heavy || 0),
    critChance: 0.05 + 0.1 * (u.crit || 0),
    speed: PLAYER.speed * (1 + 0.12 * (u.thrust || 0)),
    magnet: 70 * (1 + 0.6 * (u.magnet || 0)),
    dashCooldown: PLAYER.dashCooldown * (1 - 0.25 * (u.dash || 0)) * (has('pulse') ? 0.7 : 1),
    regen: 1.2 * (u.regen || 0),
    shardGain: 1 + 0.25 * (u.greed || 0),
    overdrive: (u.over || 0) > 0,
    phaseDash: (u.phase || 0) > 0,
    aegisMax: u.guard || 0,
    grazeBonus: (u.focus || 0) > 0,
    mirror: has('mirror'),
    ember: has('ember'),
    thorn: has('thorn'),
    voidheart: has('voidheart'),
    fang: has('fang'),
    hourglass: has('hourglass'),
    compass: has('compass'),
    veil: has('veil'),
    crown: has('crown'),
    lumen: has('lumen'),
    anchor: has('anchor'),
  };
}

export function upgradeCost(world, def) {
  const owned = world.upgrades[def.id] || 0;
  return Math.round(def.cost * (1 + 0.6 * owned));
}

export function canBuy(world, def) {
  const owned = world.upgrades[def.id] || 0;
  return owned < def.max && world.shards >= upgradeCost(world, def);
}

export function buyUpgrade(world, def) {
  if (!canBuy(world, def)) {
    sfx.denied();
    return false;
  }
  world.shards -= upgradeCost(world, def);
  world.upgrades[def.id] = (world.upgrades[def.id] || 0) + 1;
  if (def.apply === 'maxHull') {
    world.player.maxHull += 25;
    world.player.hull = Math.min(world.player.maxHull, world.player.hull + 25);
  }
  if (def.apply === 'bombs') world.bombs += 1;
  world.shopBought.push(def.id);
  sfx.buy();
  return true;
}

export function grantRelic(world, relic) {
  if (world.relics.some((r) => r.id === relic.id)) return false;
  world.relics.push(relic);
  world.floats.push(makeFloatText(world.player.x, world.player.y - 30, `RELIC: ${relic.name}`, '#ffd60a', 20));
  sfx.relic();
  return true;
}

// ---- waves, zones and bosses ----

export function startRun(world) {
  const keepBest = world.best;
  const fresh = createWorld(Math.floor(world.rng() * 1e9));
  Object.assign(world, fresh);
  world.best = keepBest;
  world.screen = SCREEN_PLAY;
  world.waveState = 'intro';
  world.waveTimer = 2;
  setBanner(world, `${ZONES[0].name} — WAVE 1`);
}

function setBanner(world, text) {
  world.banner = text;
  world.bannerTimer = 2.4;
}

export function startWave(world) {
  const zone = ZONES[world.zone];
  const count = zone.count + (world.waveInZone - 1) * 2;
  world.spawnQueue = count;
  world.spawnTimer = 0.4;
  world.waveState = 'spawning';
  world.veilUsed = false;
  setBanner(world, `${zone.name} — WAVE ${world.waveInZone}`);
}

function startBoss(world) {
  const zone = ZONES[world.zone];
  world.boss = makeBoss(zone.boss, world.zone);
  world.waveState = 'boss';
  setBanner(world, `WARNING — ${zone.boss}`);
  sfx.bossWarn();
}

function nextWave(world) {
  const zone = ZONES[world.zone];
  world.waveInZone += 1;
  if (world.waveInZone > zone.waves) {
    if (zone.boss) {
      startBoss(world);
      return;
    }
    advanceZone(world);
    return;
  }
  world.wave += 1;
  openShop(world);
}

function advanceZone(world) {
  world.score += SCORE.zoneClear * world.multiplier;
  world.zone += 1;
  if (world.zone >= ZONES.length) {
    world.screen = SCREEN_WIN;
    world.best = Math.max(world.best, world.score);
    return;
  }
  world.waveInZone = 1;
  world.wave += 1;
  openShop(world);
}

export function openShop(world) {
  const rng = world.rng;
  const pool = UPGRADES.filter((u) => (world.upgrades[u.id] || 0) < u.max);
  const offers = [];
  const copy = [...pool];
  while (offers.length < 4 && copy.length > 0) {
    const i = Math.floor(rng() * copy.length);
    offers.push(copy.splice(i, 1)[0]);
  }
  world.shopOffers = offers;
  world.screen = SCREEN_SHOP;
  world.waveState = 'shop';
  world.shards += 20 + (world.zone * 10) + (playerStats(world).lumen ? 15 : 0);
  sfx.waveClear();
}

export function closeShop(world) {
  world.screen = SCREEN_PLAY;
  if (world.waveState === 'shop') {
    if (world.boss) world.waveState = 'boss';
    else startWave(world);
  }
}

// ---- combat ----

function firePlayer(world, dt) {
  const p = world.player;
  const stats = playerStats(world);
  p.fireTimer -= dt;
  if (p.fireTimer > 0) return;
  p.fireTimer = stats.fireInterval;
  const n = stats.multishot;
  const spread = 0.12;
  for (let i = 0; i < n; i += 1) {
    const offset = (i - (n - 1) / 2) * spread;
    const angle = p.aimAngle + offset;
    const bx = p.x + Math.cos(angle) * 20;
    const by = p.y + Math.sin(angle) * 20;
    world.bullets.push(makePlayerBullet(bx, by, angle, stats.damage, stats.pierce));
    world.stats.shots += 1;
    if (stats.mirror && world.stats.shots % 5 === 0) {
      world.bullets.push(makePlayerBullet(bx, by, angle + Math.PI, stats.damage, stats.pierce));
    }
  }
  sfx.shoot();
}

function damagePlayer(world, amount, cause) {
  const p = world.player;
  if (p.invuln > 0 || !p.alive) return;
  if (playerStats(world).veil && !world.veilUsed) {
    world.veilUsed = true;
    world.floats.push(makeFloatText(p.x, p.y - 28, 'VEIL ABSORBED IT', '#7ef9ff', 16));
    p.invuln = 1;
    return;
  }
  if (world.aegisTimer <= 0 && playerStats(world).aegisMax > 0) {
    world.aegisTimer = 20;
    world.floats.push(makeFloatText(p.x, p.y - 28, 'AEGIS BLOCKED IT', '#7ef9ff', 16));
    p.invuln = 0.8;
    return;
  }
  p.hull -= amount;
  p.invuln = PLAYER.invulnTime;
  world.shake = 10;
  world.combo = 0;
  world.multiplier = 1;
  sfx.hurt();
  world.particles.push(...makeParticle(p.x, p.y, '#ff3860', 14, 260, world.rng));
  if (playerStats(world).hourglass) world.slowmo = 3;
  if (p.hull <= 0) {
    p.hull = 0;
    p.alive = false;
    world.deaths += 1;
    world.deathCause = cause;
    world.particles.push(...makeParticle(p.x, p.y, '#ffffff', 40, 420, world.rng));
    sfx.explode();
    if (world.lives > 0) {
      world.lives -= 1;
      world.waveState = 'respawn';
      world.waveTimer = 1.6;
    } else {
      world.screen = SCREEN_OVER;
      world.best = Math.max(world.best, world.score);
      sfx.gameOver();
    }
  }
}

function killEnemy(world, enemy, awardScore) {
  const idx = world.enemies.indexOf(enemy);
  if (idx !== -1) world.enemies.splice(idx, 1);
  const stats = playerStats(world);
  world.kills += 1;
  world.combo += 1;
  world.comboTimer = COMBO_WINDOW * (stats.compass ? 1.5 : 1);
  world.multiplier = Math.min(8, 1 + Math.floor(world.combo / 5));
  if (awardScore) {
    const gained = enemy.score * world.multiplier;
    world.score += gained;
    world.floats.push(makeFloatText(enemy.x, enemy.y, `+${gained}`, '#ffffff', 15));
  }
  const shardValue = Math.round((enemy.elite ? 12 : 4) * stats.shardGain * (enemy.elite && stats.crown ? 2 : 1));
  for (let i = 0; i < (enemy.elite ? 3 : 1); i += 1) {
    world.shardsList.push(makeShard(enemy.x, enemy.y, shardValue, world.rng));
  }
  world.particles.push(...makeParticle(enemy.x, enemy.y, enemy.colour, enemy.elite ? 26 : 14, 300, world.rng));
  if (stats.voidheart) world.player.hull = Math.min(world.player.maxHull, world.player.hull + 1);
  if (stats.fang && world.rng() < 0.25) {
    world.particles.push(...makeParticle(enemy.x, enemy.y, '#ffd60a', 10, 200, world.rng));
  }
  if (enemy.splits > 0) {
    for (let i = 0; i < enemy.splits; i += 1) {
      const child = makeEnemy('drifter', world.zone, world.rng, false);
      child.x = enemy.x + (i === 0 ? -24 : 24);
      child.y = enemy.y;
      child.radius = 11;
      child.hp = 1;
      child.maxHp = 1;
      child.score = SCORE.splitterChild;
      child.speed = 150;
      world.enemies.push(child);
    }
  }
  if (enemy.elite && world.rng() < 0.5) {
    const remaining = RELICS.filter((r) => !world.relics.some((x) => x.id === r.id));
    if (remaining.length > 0) grantRelic(world, remaining[Math.floor(world.rng() * remaining.length)]);
  }
  sfx.explode();
}

function killBoss(world) {
  const boss = world.boss;
  world.boss = null;
  world.score += boss.score * world.multiplier;
  world.stats.bossesDown += 1;
  world.particles.push(...makeParticle(boss.x, boss.y, boss.colour, 60, 480, world.rng));
  world.particles.push(...makeParticle(boss.x, boss.y, '#ffffff', 30, 320, world.rng));
  world.floats.push(makeFloatText(boss.x, boss.y, `BOSS DOWN +${boss.score * world.multiplier}`, '#ffd60a', 24));
  world.shake = 16;
  for (let i = 0; i < 8; i += 1) world.shardsList.push(makeShard(boss.x, boss.y, 10, world.rng));
  const remaining = RELICS.filter((r) => !world.relics.some((x) => x.id === r.id));
  if (remaining.length > 0) grantRelic(world, remaining[Math.floor(world.rng() * remaining.length)]);
  sfx.explode();
  world.score += SCORE.waveClear * world.multiplier;
  advanceZone(world);
}

export function useBomb(world) {
  if (world.bombs <= 0 || world.screen !== SCREEN_PLAY) return;
  world.bombs -= 1;
  world.bombFlash = 0.35;
  world.shake = 12;
  for (const enemy of [...world.enemies]) killEnemy(world, enemy, true);
  if (world.boss) {
    world.boss.hp -= 60;
    world.boss.flash = 0.3;
    if (world.boss.hp <= 0) killBoss(world);
  }
  world.enemyBullets.length = 0;
  sfx.explode();
}

// ---- per-frame update ----

export function updateWorld(world, input, dt) {
  world.time += dt;
  if (world.bannerTimer > 0) world.bannerTimer -= dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 30);
  if (world.bombFlash > 0) world.bombFlash -= dt;
  if (world.slowmo > 0) world.slowmo -= dt;
  if (world.aegisTimer > 0) world.aegisTimer -= dt;
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) {
      world.combo = 0;
      world.multiplier = 1;
    }
  }
  updateParticles(world, dt);
  updateFloats(world, dt);
  if (world.screen === SCREEN_PLAY) updatePlay(world, input, dt);
}

function updateParticles(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
}

function updateFloats(world, dt) {
  for (let i = world.floats.length - 1; i >= 0; i -= 1) {
    const f = world.floats[i];
    f.y -= 34 * dt;
    f.life -= dt;
    if (f.life <= 0) world.floats.splice(i, 1);
  }
}

function updatePlay(world, input, dt) {
  const p = world.player;
  const stats = playerStats(world);
  const slow = world.slowmo > 0 ? 0.45 : 1;
  const sdt = dt * slow;

  if (world.waveState === 'intro') {
    world.waveTimer -= dt;
    if (world.waveTimer <= 0) startWave(world);
  } else if (world.waveState === 'respawn') {
    world.waveTimer -= dt;
    if (world.waveTimer <= 0) {
      world.player = freshPlayer();
      world.player.invuln = 2;
      world.waveState = world.boss ? 'boss' : 'spawning';
      setBanner(world, 'SHIP RESTORED');
    }
  }

  // Spawning
  if (world.waveState === 'spawning' && world.spawnQueue > 0) {
    world.spawnTimer -= sdt;
    if (world.spawnTimer <= 0) {
      world.spawnTimer = 0.55;
      world.spawnQueue -= 1;
      const kind = pickEnemyKind(world.zone, world.rng);
      const elite = world.rng() < 0.08;
      world.enemies.push(makeEnemy(kind, world.zone, world.rng, elite));
    }
  }

  // Wave cleared?
  if ((world.waveState === 'spawning' || world.waveState === 'fighting') && world.spawnQueue === 0 && world.enemies.length === 0 && !world.boss) {
    world.score += SCORE.waveClear * world.multiplier;
    world.waveState = 'clear';
    nextWave(world);
    return;
  }
  if (world.waveState === 'spawning' && world.spawnQueue === 0) world.waveState = 'fighting';

  // Player movement and dash
  if (p.alive) {
    const move = input.moveVector();
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.x += p.dashDirX * PLAYER.dashSpeed * dt;
      p.y += p.dashDirY * PLAYER.dashSpeed * dt;
    } else {
      p.x += move.x * stats.speed * dt;
      p.y += move.y * stats.speed * dt;
      if ((move.x !== 0 || move.y !== 0) && world.rng() < 0.4) {
        p.thrust = 0.1;
      }
    }
    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (input.justPressed('ShiftLeft') || input.justPressed('ShiftRight') || input.justPressed('KeyQ')) {
      if (p.dashCooldown <= 0 && (move.x !== 0 || move.y !== 0)) {
        p.dashTimer = PLAYER.dashTime;
        p.dashCooldown = stats.dashCooldown;
        p.dashDirX = move.x;
        p.dashDirY = move.y;
        if (stats.phaseDash) p.invuln = Math.max(p.invuln, 0.5);
        sfx.dash();
      }
    }
    p.x = clamp(p.x, ARENA.x + p.radius, ARENA.x + ARENA.width - p.radius);
    p.y = clamp(p.y, ARENA.y + p.radius, ARENA.y + ARENA.height - p.radius);
    p.aimAngle = angleTo(p.x, p.y, input.mouseX, input.mouseY);
    if (input.firing()) firePlayer(world, dt);
    if (stats.regen > 0) p.hull = Math.min(p.maxHull, p.hull + stats.regen * dt);
    if (input.justPressed('KeyE')) useBomb(world);
  }

  updateEnemies(world, sdt);
  updateBoss(world, sdt);
  updateBullets(world, sdt);
  updateShards(world, sdt);
  checkCollisions(world);
}

function updateEnemies(world, dt) {
  const p = world.player;
  for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
    const e = world.enemies[i];
    e.t += dt;
    if (e.flash > 0) e.flash -= dt;
    const toPlayer = angleTo(e.x, e.y, p.x, p.y);
    if (e.kind === 'drifter') {
      e.x += Math.cos(toPlayer) * e.speed * dt;
      e.y += Math.sin(toPlayer) * e.speed * dt;
    } else if (e.kind === 'weaver') {
      e.y += e.speed * dt * 0.7;
      e.x += Math.cos(e.t * 3 + e.phase) * 140 * dt;
      if (e.y > ARENA.y + ARENA.height - 20) e.y = ARENA.y + 30;
    } else if (e.kind === 'spinner') {
      e.x += Math.cos(toPlayer) * e.speed * 0.4 * dt;
      e.y += Math.sin(toPlayer) * e.speed * 0.4 * dt + 20 * dt;
      e.shootTimer -= dt;
      if (e.shootTimer <= 0 && p.alive) {
        e.shootTimer = ENEMIES.spinner.shootInterval;
        world.enemyBullets.push(makeEnemyBullet(e.x, e.y, toPlayer, 210));
      }
    } else if (e.kind === 'splitter') {
      e.x += Math.cos(toPlayer) * e.speed * dt;
      e.y += Math.sin(toPlayer) * e.speed * dt;
    } else if (e.kind === 'mine') {
      e.y += e.speed * dt;
      e.x += Math.sin(e.t * 2 + e.phase) * 30 * dt;
      if (e.y > ARENA.y + ARENA.height - 20) e.y = ARENA.y + 30;
    }
    e.x = clamp(e.x, ARENA.x + e.radius, ARENA.x + ARENA.width - e.radius);
    e.y = clamp(e.y, ARENA.y + e.radius, ARENA.y + ARENA.height - e.radius);
  }
}

function updateBoss(world, dt) {
  const boss = world.boss;
  if (!boss) return;
  const p = world.player;
  boss.t += dt;
  if (boss.flash > 0) boss.flash -= dt;
  const def = BOSSES[boss.name];
  const phase = boss.phaseIndex;
  const speedMul = 1 + phase * 0.35;
  boss.x += Math.sin(boss.t * 0.7) * boss.speed * speedMul * dt;
  boss.y = ARENA.y + 110 + Math.sin(boss.t * 1.1) * 34;
  boss.x = clamp(boss.x, ARENA.x + boss.radius, ARENA.x + ARENA.width - boss.radius);
  boss.shootTimer -= dt;
  if (boss.shootTimer <= 0 && p.alive) {
    boss.shootTimer = Math.max(0.55, 1.5 - phase * 0.3);
    const toPlayer = angleTo(boss.x, boss.y, p.x, p.y);
    if (boss.pattern === 'ring') {
      const n = 10 + phase * 4;
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * Math.PI * 2 + boss.t;
        world.enemyBullets.push(makeEnemyBullet(boss.x, boss.y, a, boss.bulletSpeed));
      }
    } else if (boss.pattern === 'twin') {
      for (let i = -1; i <= 1; i += 1) {
        world.enemyBullets.push(makeEnemyBullet(boss.x - 40, boss.y + 20, toPlayer + i * 0.22, boss.bulletSpeed));
        world.enemyBullets.push(makeEnemyBullet(boss.x + 40, boss.y + 20, toPlayer + i * 0.22, boss.bulletSpeed));
      }
    } else {
      boss.spiralAngle += 0.55;
      for (let i = 0; i < 3; i += 1) {
        const a = boss.spiralAngle + (i * Math.PI * 2) / 3;
        world.enemyBullets.push(makeEnemyBullet(boss.x, boss.y, a, boss.bulletSpeed));
      }
    }
  }
  const frac = boss.hp / boss.maxHp;
  while (boss.phaseIndex < def.phases.length && frac <= def.phases[boss.phaseIndex]) {
    boss.phaseIndex += 1;
    setBanner(world, `${boss.name} — PHASE ${boss.phaseIndex + 1}`);
    world.shake = 8;
    sfx.bossWarn();
  }
}

function updateBullets(world, dt) {
  for (let i = world.bullets.length - 1; i >= 0; i -= 1) {
    const b = world.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < ARENA.x - 20 || b.x > ARENA.x + ARENA.width + 20 || b.y < ARENA.y - 20 || b.y > ARENA.y + ARENA.height + 20) {
      world.bullets.splice(i, 1);
    }
  }
  for (let i = world.enemyBullets.length - 1; i >= 0; i -= 1) {
    const b = world.enemyBullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < ARENA.x - 30 || b.x > ARENA.x + ARENA.width + 30 || b.y < ARENA.y - 30 || b.y > ARENA.y + ARENA.height + 30) {
      world.enemyBullets.splice(i, 1);
      continue;
    }
    // Graze: a bullet passing close but not hitting pays bonus score.
    const p = world.player;
    if (p.alive) {
      const d2 = distanceSquared(b.x, b.y, p.x, p.y);
      const grazeR = GRAZE_RADIUS * (playerStats(world).grazeBonus ? 1.4 : 1);
      if (d2 < grazeR * grazeR && d2 > (p.radius + b.radius) * (p.radius + b.radius)) {
        if (!b.grazed) {
          b.grazed = true;
          const gain = SCORE.graze * world.multiplier * (playerStats(world).grazeBonus ? 2 : 1);
          world.score += gain;
          world.grazeCount += 1;
          world.stats.grazes += 1;
          world.floats.push(makeFloatText(p.x, p.y - 24, `GRAZE +${gain}`, '#7ef9ff', 13));
        }
      }
    }
  }
}

function updateShards(world, dt) {
  const p = world.player;
  const stats = playerStats(world);
  for (let i = world.shardsList.length - 1; i >= 0; i -= 1) {
    const s = world.shardsList[i];
    s.t += dt;
    s.life -= dt;
    const d2 = distanceSquared(s.x, s.y, p.x, p.y);
    if (p.alive && d2 < stats.magnet * stats.magnet) {
      const a = angleTo(s.x, s.y, p.x, p.y);
      const pull = 520 * (1 - Math.sqrt(d2) / stats.magnet);
      s.vx += Math.cos(a) * pull * dt * 4;
      s.vy += Math.sin(a) * pull * dt * 4;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vx *= 0.94;
    s.vy *= 0.94;
    if (s.life <= 0) world.shardsList.splice(i, 1);
    else if (p.alive && d2 < (p.radius + s.radius + 6) * (p.radius + s.radius + 6)) {
      world.shards += s.value;
      world.shardsList.splice(i, 1);
      sfx.shard();
    }
  }
}

function checkCollisions(world) {
  const p = world.player;
  // Player bullets vs enemies and boss.
  for (let i = world.bullets.length - 1; i >= 0; i -= 1) {
    const b = world.bullets[i];
    let consumed = false;
    for (let j = world.enemies.length - 1; j >= 0; j -= 1) {
      const e = world.enemies[j];
      const rr = e.radius + b.radius;
      if (distanceSquared(b.x, b.y, e.x, e.y) < rr * rr) {
        hitEnemy(world, e, b);
        world.stats.hits += 1;
        if (b.pierce > 0) {
          b.pierce -= 1;
        } else {
          consumed = true;
        }
        break;
      }
    }
    if (consumed) {
      world.bullets.splice(i, 1);
      continue;
    }
    const boss = world.boss;
    if (boss) {
      const rr = boss.radius + b.radius;
      if (distanceSquared(b.x, b.y, boss.x, boss.y) < rr * rr) {
        hitBoss(world, boss, b);
        world.stats.hits += 1;
        if (b.pierce > 0) b.pierce -= 1;
        else world.bullets.splice(i, 1);
      }
    }
  }
  if (!p.alive) return;
  // Enemy bullets vs player.
  for (let i = world.enemyBullets.length - 1; i >= 0; i -= 1) {
    const b = world.enemyBullets[i];
    const rr = p.radius + b.radius - 2;
    if (distanceSquared(b.x, b.y, p.x, p.y) < rr * rr) {
      world.enemyBullets.splice(i, 1);
      damagePlayer(world, b.damage, 'SHOT DOWN BY ENEMY FIRE');
    }
  }
  // Enemies touching the player.
  for (let j = world.enemies.length - 1; j >= 0; j -= 1) {
    const e = world.enemies[j];
    const rr = p.radius + e.radius - 2;
    if (distanceSquared(e.x, e.y, p.x, p.y) < rr * rr) {
      if (playerStats(world).thorn) {
        e.hp -= 2;
        e.flash = 0.15;
        if (e.hp <= 0) killEnemy(world, e, true);
      }
      if (!playerStats(world).anchor) {
        const a = angleTo(e.x, e.y, p.x, p.y);
        p.x += Math.cos(a) * 26;
        p.y += Math.sin(a) * 26;
      }
      damagePlayer(world, e.touchDamage, `RAMMED BY A ${ENEMIES[e.kind].label}`);
      break;
    }
  }
  // Boss touching the player.
  const boss = world.boss;
  if (boss) {
    const rr = p.radius + boss.radius - 4;
    if (distanceSquared(boss.x, boss.y, p.x, p.y) < rr * rr) {
      damagePlayer(world, boss.touchDamage, `CRUSHED BY ${boss.name}`);
    }
  }
}

function hitEnemy(world, enemy, bullet) {
  const stats = playerStats(world);
  const crit = world.rng() < stats.critChance;
  let dmg = bullet.damage * (crit ? 2 : 1);
  if (stats.overdrive && world.multiplier >= 4) dmg *= 1.25;
  enemy.hp -= dmg;
  enemy.flash = 0.12;
  world.particles.push(...makeParticle(bullet.x, bullet.y, enemy.colour, 3, 140, world.rng));
  if (crit) world.floats.push(makeFloatText(enemy.x, enemy.y - 18, 'CRIT', '#ffd60a', 14));
  sfx.hit();
  if (enemy.hp <= 0) killEnemy(world, enemy, true);
}

function hitBoss(world, boss, bullet) {
  const stats = playerStats(world);
  const crit = world.rng() < stats.critChance;
  let dmg = bullet.damage * (crit ? 2 : 1);
  if (stats.overdrive && world.multiplier >= 4) dmg *= 1.25;
  boss.hp -= dmg;
  boss.flash = 0.1;
  world.particles.push(...makeParticle(bullet.x, bullet.y, boss.colour, 3, 140, world.rng));
  sfx.hit();
  if (boss.hp <= 0) killBoss(world);
}
