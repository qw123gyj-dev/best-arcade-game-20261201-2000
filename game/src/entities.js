// Entities: factories for enemies, bosses, bullets, shards and particles.
// Factories only build plain objects; the world owns movement, collisions
// and lifetimes, so spawning and simulating stay in separate files.

import { ARENA, BOSSES, ENEMIES, ZONES } from './config.js';
import { clamp, pickWeighted, range } from './random.js';

let nextId = 1;

export function makeEnemy(kind, zoneIndex, rng, elite) {
  const def = ENEMIES[kind];
  const zone = ZONES[zoneIndex];
  const hpScale = zone.hp * (elite ? 4 : 1);
  const x = range(rng, ARENA.x + 40, ARENA.x + ARENA.width - 40);
  const y = range(rng, ARENA.y + 30, ARENA.y + 160);
  return {
    id: nextId,
    kind,
    elite: Boolean(elite),
    x,
    y,
    vx: 0,
    vy: 0,
    radius: def.radius * (elite ? 1.5 : 1),
    hp: Math.round(def.hp * hpScale),
    maxHp: Math.round(def.hp * hpScale),
    speed: def.speed * zone.speed * range(rng, 0.9, 1.15),
    score: def.score + (elite ? 250 : 0),
    colour: def.colour,
    shape: def.shape,
    shoots: Boolean(def.shoots),
    splits: def.splits || 0,
    shootTimer: range(rng, 1.2, 2.4),
    phase: range(rng, 0, Math.PI * 2),
    t: 0,
    flash: 0,
    touchDamage: elite ? 22 : 14,
  };
}

export function pickEnemyKind(zoneIndex, rng) {
  const zone = ZONES[zoneIndex];
  const entries = Object.entries(zone.mix);
  return pickWeighted(rng, entries);
}

export function makeBoss(name, zoneIndex) {
  const def = BOSSES[name];
  return {
    id: nextId,
    kind: 'boss',
    name,
    x: ARENA.x + ARENA.width / 2,
    y: ARENA.y + 110,
    vx: 0,
    vy: 0,
    radius: def.radius,
    hp: def.hp,
    maxHp: def.hp,
    speed: def.speed,
    score: def.score,
    colour: def.colour,
    pattern: def.pattern,
    bulletSpeed: def.bulletSpeed,
    phases: def.phases,
    phaseIndex: 0,
    t: 0,
    shootTimer: 1.2,
    spiralAngle: 0,
    flash: 0,
    touchDamage: 30,
    zoneIndex,
  };
}

export function makePlayerBullet(x, y, angle, damage, pierce) {
  return {
    id: nextId,
    x,
    y,
    vx: Math.cos(angle) * 640,
    vy: Math.sin(angle) * 640,
    radius: 4,
    damage,
    pierce,
    life: 1.1,
    friendly: true,
  };
}

export function makeEnemyBullet(x, y, angle, speed) {
  return {
    id: nextId,
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: 6,
    damage: 12,
    life: 6,
    friendly: false,
  };
}

export function makeShard(x, y, value, rng) {
  return {
    id: nextId,
    x: clamp(x, ARENA.x + 10, ARENA.x + ARENA.width - 10),
    y: clamp(y, ARENA.y + 10, ARENA.y + ARENA.height - 10),
    vx: range(rng, -60, 60),
    vy: range(rng, -60, 60),
    radius: 7,
    value,
    t: 0,
    life: 14,
  };
}

export function makeParticle(x, y, colour, count, speed, rng) {
  const parts = [];
  for (let i = 0; i < count; i += 1) {
    const angle = range(rng, 0, Math.PI * 2);
    const v = range(rng, speed * 0.3, speed);
    parts.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      radius: range(rng, 2, 5),
      colour,
      life: range(rng, 0.3, 0.8),
      maxLife: 0.8,
    });
  }
  return parts;
}

export function makeFloatText(x, y, text, colour, size) {
  return { x, y, text, colour, size: size || 16, life: 0.9, maxLife: 0.9 };
}
