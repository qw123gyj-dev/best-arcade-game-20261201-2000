// Render: everything the player sees, drawn on one canvas with plain 2D
// shapes and glow. No images, no fonts from the network: the only typeface
// is the platform's monospace stack. The HUD is deliberately dense — score,
// lives, credits, zone, wave, combo, shards, boss bar, upgrades, relics,
// dash and bombs all stay on screen while playing.

import { ARENA, ENEMIES, HUD_BOTTOM, HUD_TOP, PLAYER, RELICS, SHOP_KEYS, UPGRADES, VIEW, ZONES } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_SHOP, SCREEN_TITLE, SCREEN_WIN, canBuy, playerStats, upgradeCost } from './world.js';
import { clamp } from './random.js';

const FONT = (px, weight) => `${weight || 700} ${px}px "Courier New", ui-monospace, monospace`;

function zoneHue(world) {
  return ZONES[world.zone] ? ZONES[world.zone].hue : 200;
}

export function render(ctx, world, input) {
  ctx.save();
  const shakeX = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
  const shakeY = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
  ctx.translate(shakeX, shakeY);
  drawBackground(ctx, world);
  drawArena(ctx, world);
  drawShards(ctx, world);
  drawEnemies(ctx, world);
  drawBoss(ctx, world);
  drawBullets(ctx, world);
  drawPlayer(ctx, world, input);
  drawParticles(ctx, world);
  drawFloats(ctx, world);
  ctx.restore();
  drawHud(ctx, world);
  if (world.bombFlash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${world.bombFlash * 1.6})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (world.screen === SCREEN_SHOP) drawShop(ctx, world);
  if (world.screen === SCREEN_OVER) drawGameOver(ctx, world);
  if (world.screen === SCREEN_WIN) drawWin(ctx, world);
  if (world.bannerTimer > 0) drawBanner(ctx, world);
}

function drawBackground(ctx, world) {
  const hue = zoneHue(world);
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#070510');
  grad.addColorStop(0.6, `hsl(${hue}, 45%, 9%)`);
  grad.addColorStop(1, '#050308');
  ctx.fillStyle = grad;
  ctx.fillRect(-20, -20, VIEW.width + 40, VIEW.height + 40);
  // Starfield: fixed pseudo-random stars, twinkling with time.
  ctx.save();
  for (let i = 0; i < 90; i += 1) {
    const x = ((i * 173.3) % VIEW.width);
    const y = ((i * 97.7) % VIEW.height);
    const tw = 0.25 + 0.55 * Math.abs(Math.sin(world.time * 1.4 + i));
    ctx.globalAlpha = tw * 0.7;
    ctx.fillStyle = i % 7 === 0 ? '#7ef9ff' : '#ffffff';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();
}

function drawArena(ctx, world) {
  const hue = zoneHue(world);
  ctx.save();
  ctx.strokeStyle = `hsla(${hue}, 90%, 65%, 0.9)`;
  ctx.lineWidth = 2;
  ctx.shadowColor = `hsl(${hue}, 90%, 60%)`;
  ctx.shadowBlur = 14;
  ctx.strokeRect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = `hsla(${hue}, 80%, 60%, 0.12)`;
  ctx.lineWidth = 1;
  for (let x = ARENA.x + 88; x < ARENA.x + ARENA.width; x += 88) {
    ctx.beginPath();
    ctx.moveTo(x, ARENA.y);
    ctx.lineTo(x, ARENA.y + ARENA.height);
    ctx.stroke();
  }
  for (let y = ARENA.y + 88; y < ARENA.y + ARENA.height; y += 88) {
    ctx.beginPath();
    ctx.moveTo(ARENA.x, y);
    ctx.lineTo(ARENA.x + ARENA.width, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawShip(ctx, x, y, angle, radius, colour, invuln) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2);
  if (invuln > 0 && Math.floor(invuln * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  ctx.shadowColor = colour;
  ctx.shadowBlur = 16;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, -radius - 6);
  ctx.lineTo(radius * 0.8, radius * 0.7);
  ctx.lineTo(0, radius * 0.3);
  ctx.lineTo(-radius * 0.8, radius * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -2, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, world, input) {
  const p = world.player;
  if (!p.alive || world.screen === SCREEN_TITLE) return;
  // Engine flame.
  if (p.thrust > 0) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.aimAngle + Math.PI / 2);
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.moveTo(-5, p.radius);
    ctx.lineTo(0, p.radius + 14 + Math.random() * 8);
    ctx.lineTo(5, p.radius);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    p.thrust -= 0.016;
  }
  drawShip(ctx, p.x, p.y, p.aimAngle, p.radius, '#00f5d4', p.invuln);
  // Hull ring.
  ctx.save();
  ctx.strokeStyle = p.hull > 30 ? '#00f5d4' : '#ff3860';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius + 8, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.hull) / p.maxHull);
  ctx.stroke();
  ctx.restore();
  // Aim reticle at the mouse.
  ctx.save();
  ctx.strokeStyle = 'rgba(0,245,212,0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(input.mouseX, input.mouseY, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(input.mouseX - 15, input.mouseY);
  ctx.lineTo(input.mouseX - 6, input.mouseY);
  ctx.moveTo(input.mouseX + 6, input.mouseY);
  ctx.lineTo(input.mouseX + 15, input.mouseY);
  ctx.moveTo(input.mouseX, input.mouseY - 15);
  ctx.lineTo(input.mouseX, input.mouseY - 6);
  ctx.moveTo(input.mouseX, input.mouseY + 6);
  ctx.lineTo(input.mouseX, input.mouseY + 15);
  ctx.stroke();
  ctx.restore();
}

function drawShape(ctx, shape, x, y, radius, colour, t, flash) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 0.8);
  ctx.shadowColor = colour;
  ctx.shadowBlur = 14;
  ctx.fillStyle = flash > 0 ? '#ffffff' : colour;
  ctx.beginPath();
  if (shape === 'tri') {
    ctx.moveTo(0, -radius);
    ctx.lineTo(radius * 0.9, radius * 0.8);
    ctx.lineTo(-radius * 0.9, radius * 0.8);
  } else if (shape === 'dia') {
    ctx.moveTo(0, -radius);
    ctx.lineTo(radius, 0);
    ctx.lineTo(0, radius);
    ctx.lineTo(-radius, 0);
  } else if (shape === 'hex') {
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * radius, Math.sin(a) * radius);
      else ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    }
  } else if (shape === 'sq') {
    ctx.rect(-radius * 0.85, -radius * 0.85, radius * 1.7, radius * 1.7);
  } else if (shape === 'mine') {
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? radius : radius * 0.55;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnemies(ctx, world) {
  for (const e of world.enemies) {
    drawShape(ctx, e.shape, e.x, e.y, e.radius, e.colour, e.t, e.flash);
    if (e.elite) {
      ctx.save();
      ctx.strokeStyle = '#ffd60a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd60a';
      ctx.font = FONT(11);
      ctx.textAlign = 'center';
      ctx.fillText('ELITE', e.x, e.y - e.radius - 10);
      ctx.restore();
    }
    if (e.hp < e.maxHp) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(e.x - 18, e.y - e.radius - 8, 36, 4);
      ctx.fillStyle = '#ff3860';
      ctx.fillRect(e.x - 18, e.y - e.radius - 8, 36 * (e.hp / e.maxHp), 4);
      ctx.restore();
    }
  }
}

function drawBoss(ctx, world) {
  const boss = world.boss;
  if (!boss) return;
  ctx.save();
  ctx.translate(boss.x, boss.y);
  ctx.rotate(Math.sin(boss.t * 0.9) * 0.25);
  ctx.shadowColor = boss.colour;
  ctx.shadowBlur = 30;
  ctx.fillStyle = boss.flash > 0 ? '#ffffff' : boss.colour;
  ctx.beginPath();
  const spikes = 10;
  for (let i = 0; i < spikes * 2; i += 1) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? boss.radius : boss.radius * 0.62;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#0a0512';
  ctx.beginPath();
  ctx.arc(0, 0, boss.radius * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  const eye = 8 + boss.phaseIndex * 3;
  ctx.beginPath();
  ctx.arc(-boss.radius * 0.18, -4, eye, 0, Math.PI * 2);
  ctx.arc(boss.radius * 0.18, -4, eye, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff3860';
  ctx.beginPath();
  ctx.arc(-boss.radius * 0.18, -4, eye * 0.45, 0, Math.PI * 2);
  ctx.arc(boss.radius * 0.18, -4, eye * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(15);
  ctx.textAlign = 'center';
  ctx.fillText(boss.name, boss.x, boss.y - boss.radius - 14);
  ctx.restore();
}

function drawBullets(ctx, world) {
  ctx.save();
  for (const b of world.bullets) {
    ctx.shadowColor = '#00f5d4';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#b8fff4';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  for (const b of world.enemyBullets) {
    ctx.shadowColor = '#ff3860';
    ctx.shadowBlur = 10;
    ctx.fillStyle = b.grazed ? '#7ef9ff' : '#ff5a7a';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawShards(ctx, world) {
  ctx.save();
  for (const s of world.shardsList) {
    const blink = s.life < 3 ? (Math.floor(s.life * 6) % 2 === 0 ? 0.25 : 1) : 1;
    ctx.globalAlpha = blink;
    ctx.shadowColor = '#ffd60a';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffd60a';
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.t * 2);
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }
  ctx.restore();
}

function drawParticles(ctx, world) {
  ctx.save();
  for (const p of world.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFloats(ctx, world) {
  ctx.save();
  ctx.textAlign = 'center';
  for (const f of world.floats) {
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    ctx.fillStyle = f.colour;
    ctx.font = FONT(f.size);
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();
}

// ---- HUD ----

function drawHud(ctx, world) {
  if (world.screen === SCREEN_TITLE) return;
  const zone = ZONES[world.zone] || ZONES[0];
  ctx.save();
  // Top bar background.
  ctx.fillStyle = 'rgba(5,3,12,0.82)';
  ctx.fillRect(0, 0, VIEW.width, HUD_TOP);
  ctx.strokeStyle = `hsla(${zoneHue(world)}, 90%, 60%, 0.7)`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, HUD_TOP);
  ctx.lineTo(VIEW.width, HUD_TOP);
  ctx.stroke();

  // Left: lives (ships) + credits.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(13);
  ctx.fillText('SHIPS', 24, 26);
  for (let i = 0; i < 3; i += 1) {
    ctx.save();
    ctx.translate(34 + i * 30, 52);
    ctx.fillStyle = i < world.lives ? '#00f5d4' : 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(8, 8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#ffd60a';
  ctx.font = FONT(15);
  ctx.fillText(`CREDITS ${world.credits}`, 24, 82);

  // Centre: score, big and on top.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = FONT(13);
  ctx.fillText('SCORE', VIEW.width / 2, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(34);
  ctx.shadowColor = '#00f5d4';
  ctx.shadowBlur = 12;
  ctx.fillText(String(world.score).padStart(7, '0'), VIEW.width / 2, 62);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = FONT(12);
  ctx.fillText(`BEST ${Math.max(world.best, world.score)}`, VIEW.width / 2, 84);

  // Right: zone, wave, kills.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(16);
  ctx.fillText(`${zone.name}`, VIEW.width - 24, 30);
  ctx.fillStyle = '#7ef9ff';
  ctx.font = FONT(20);
  ctx.fillText(`ZONE ${world.zone + 1}/5  ·  WAVE ${world.wave}`, VIEW.width - 24, 58);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = FONT(13);
  ctx.fillText(`KILLS ${world.kills}   GRAZE ${world.grazeCount}`, VIEW.width - 24, 82);

  // Boss bar, centre under the top bar.
  if (world.boss) {
    const boss = world.boss;
    const w = 560;
    const x = (VIEW.width - w) / 2;
    const y = HUD_TOP + 12;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT(14);
    ctx.fillText(`${boss.name}  —  PHASE ${boss.phaseIndex + 1}`, VIEW.width / 2, y + 12);
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(x, y + 18, w, 14);
    ctx.fillStyle = boss.colour;
    ctx.fillRect(x, y + 18, w * clamp(boss.hp / boss.maxHp, 0, 1), 14);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y + 18, w, 14);
  }

  // Combo meter, left under the top bar.
  if (world.multiplier > 1 || world.combo > 0) {
    const x = 24;
    const y = HUD_TOP + 14;
    ctx.textAlign = 'left';
    ctx.fillStyle = world.multiplier >= 4 ? '#ffd60a' : '#ffffff';
    ctx.font = FONT(22);
    ctx.fillText(`x${world.multiplier} COMBO ${world.combo}`, x, y + 16);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(x, y + 24, 180, 6);
    ctx.fillStyle = '#ffd60a';
    ctx.fillRect(x, y + 24, 180 * clamp(world.comboTimer / 2.2, 0, 1), 6);
  }

  // Bottom bar: hull, dash, bombs, shards, upgrades, relics.
  ctx.fillStyle = 'rgba(5,3,12,0.82)';
  ctx.fillRect(0, HUD_BOTTOM, VIEW.width, VIEW.height - HUD_BOTTOM);
  ctx.strokeStyle = `hsla(${zoneHue(world)}, 90%, 60%, 0.7)`;
  ctx.beginPath();
  ctx.moveTo(0, HUD_BOTTOM);
  ctx.lineTo(VIEW.width, HUD_BOTTOM);
  ctx.stroke();

  const p = world.player;
  const stats = playerStats(world);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(13);
  ctx.fillText('HULL', 24, HUD_BOTTOM + 22);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(80, HUD_BOTTOM + 10, 200, 14);
  ctx.fillStyle = p.hull > 30 ? '#00f5d4' : '#ff3860';
  ctx.fillRect(80, HUD_BOTTOM + 10, 200 * clamp(p.hull / p.maxHull, 0, 1), 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(13);
  ctx.fillText(`${Math.ceil(p.hull)}/${p.maxHull}`, 290, HUD_BOTTOM + 22);

  ctx.fillText('DASH', 380, HUD_BOTTOM + 22);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(440, HUD_BOTTOM + 10, 110, 14);
  const dashFrac = p.dashCooldown <= 0 ? 1 : 1 - p.dashCooldown / stats.dashCooldown;
  ctx.fillStyle = '#7ef9ff';
  ctx.fillRect(440, HUD_BOTTOM + 10, 110 * clamp(dashFrac, 0, 1), 14);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(p.dashCooldown <= 0 ? 'READY' : '...', 560, HUD_BOTTOM + 22);

  ctx.fillStyle = '#ffd60a';
  ctx.font = FONT(15);
  ctx.fillText(`BOMBS ${world.bombs} [E]`, 640, HUD_BOTTOM + 22);
  ctx.fillStyle = '#ffd60a';
  ctx.fillText(`◆ SHARDS ${world.shards}`, 800, HUD_BOTTOM + 22);

  // Owned upgrades as a strip.
  const owned = UPGRADES.filter((u) => (world.upgrades[u.id] || 0) > 0);
  ctx.textAlign = 'left';
  ctx.font = FONT(12);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText('UPGRADES', 24, HUD_BOTTOM + 52);
  ctx.fillStyle = '#00f5d4';
  owned.slice(0, 6).forEach((u, i) => {
    ctx.fillText(`${u.name} ${world.upgrades[u.id]}`, 110 + i * 158, HUD_BOTTOM + 52);
  });
  // Relics as a strip.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText('RELICS', 24, HUD_BOTTOM + 74);
  ctx.fillStyle = '#ffd60a';
  world.relics.slice(0, 8).forEach((r, i) => {
    ctx.fillText(r.name, 110 + i * 132, HUD_BOTTOM + 74);
  });
  if (world.relics.length === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillText('— none yet: elites and bosses drop them —', 110, HUD_BOTTOM + 74);
  }
  ctx.restore();
}

function drawBanner(ctx, world) {
  ctx.save();
  ctx.globalAlpha = clamp(world.bannerTimer, 0, 1);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(30);
  ctx.shadowColor = '#00f5d4';
  ctx.shadowBlur = 18;
  ctx.fillText(world.banner, VIEW.width / 2, 190);
  ctx.restore();
}

// ---- screens ----

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,3,14,0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#00f5d4';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#00f5d4';
  ctx.shadowBlur = 16;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,2,10,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#00f5d4';
  ctx.font = FONT(64);
  ctx.shadowColor = '#00f5d4';
  ctx.shadowBlur = 30;
  ctx.fillText('NEON', VIEW.width / 2, 210);
  ctx.fillStyle = '#ff3860';
  ctx.shadowColor = '#ff3860';
  ctx.fillText('VOIDRUNNER', VIEW.width / 2, 280);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(18);
  ctx.fillText('5 ZONES  ·  3 BOSSES  ·  16 UPGRADES  ·  12 RELICS', VIEW.width / 2, 330);
  ctx.fillStyle = '#7ef9ff';
  ctx.font = FONT(16);
  ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      CLICK / SPACE — fire', VIEW.width / 2, 400);
  ctx.fillText('SHIFT — dash      E — nova bomb      1-8 — buy in the shop', VIEW.width / 2, 428);
  ctx.fillStyle = '#ffd60a';
  ctx.font = FONT(16);
  ctx.fillText('Chain kills for combo x8. Graze bullets for bonus. Spend shards between waves.', VIEW.width / 2, 470);
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(22);
  const blink = Math.floor(world.time * 2) % 2 === 0;
  if (blink) ctx.fillText('— PRESS ENTER TO LAUNCH —', VIEW.width / 2, 540);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = FONT(13);
  ctx.fillText('An original arcade game. No network, no assets: every sprite is drawn in code.', VIEW.width / 2, 620);
  ctx.restore();
}

function drawShop(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,2,10,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 190, 110, 900, 540);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(28);
  ctx.fillText('WAVE CLEARED — VOID MARKET', VIEW.width / 2, 160);
  ctx.fillStyle = '#ffd60a';
  ctx.font = FONT(18);
  ctx.fillText(`SHARDS: ${world.shards}      NEXT: ${ZONES[world.zone] ? ZONES[world.zone].name : ''} WAVE ${world.waveInZone}`, VIEW.width / 2, 192);
  ctx.textAlign = 'left';
  world.shopOffers.forEach((offer, i) => {
    const y = 230 + i * 82;
    const owned = world.upgrades[offer.id] || 0;
    const cost = upgradeCost(world, offer);
    const afford = canBuy(world, offer);
    ctx.fillStyle = afford ? 'rgba(0,245,212,0.08)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(220, y, 840, 68);
    ctx.strokeStyle = afford ? '#00f5d4' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(220, y, 840, 68);
    ctx.fillStyle = '#7ef9ff';
    ctx.font = FONT(20);
    ctx.fillText(`[${SHOP_KEYS[i]}]`, 240, y + 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT(18);
    ctx.fillText(`${offer.name}  ${owned > 0 ? `Lv ${owned}/${offer.max}` : ''}`, 300, y + 30);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = FONT(14);
    ctx.fillText(offer.desc, 300, y + 54);
    ctx.textAlign = 'right';
    ctx.fillStyle = afford ? '#ffd60a' : '#ff3860';
    ctx.font = FONT(18);
    ctx.fillText(`${cost} ◆`, 1040, y + 42);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(16);
  const blink = Math.floor(world.time * 2) % 2 === 0;
  if (blink) ctx.fillText('PRESS 1-4 TO BUY — ENTER TO KEEP FLYING', VIEW.width / 2, 600);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = FONT(13);
  ctx.fillText('Relics drop from ELITE enemies and bosses — they never appear in this shop.', VIEW.width / 2, 626);
  ctx.restore();
}

function drawGameOver(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,2,6,0.8)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 340, 150, 600, 470);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff3860';
  ctx.font = FONT(52);
  ctx.shadowColor = '#ff3860';
  ctx.shadowBlur = 24;
  ctx.fillText('GAME OVER', VIEW.width / 2, 240);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(18);
  ctx.fillText(world.deathCause || 'THE VOID CLAIMS ANOTHER RUNNER', VIEW.width / 2, 286);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = FONT(14);
  ctx.fillText('FINAL SCORE', VIEW.width / 2, 340);
  ctx.fillStyle = '#ffd60a';
  ctx.font = FONT(48);
  ctx.fillText(String(world.score), VIEW.width / 2, 396);
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(16);
  ctx.fillText(`BEST ${Math.max(world.best, world.score)}    ZONE ${world.zone + 1}/5    WAVE ${world.wave}`, VIEW.width / 2, 436);
  ctx.fillText(`KILLS ${world.kills}    BOSSES DOWN ${world.stats.bossesDown}    GRAZES ${world.stats.grazes}`, VIEW.width / 2, 466);
  const acc = world.stats.shots > 0 ? Math.round((world.stats.hits / world.stats.shots) * 100) : 0;
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = FONT(14);
  ctx.fillText(`ACCURACY ${acc}%    RELICS ${world.relics.length}/12`, VIEW.width / 2, 500);
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(20);
  const blink = Math.floor(world.time * 2) % 2 === 0;
  if (blink) ctx.fillText('— PRESS ENTER TO FLY AGAIN —', VIEW.width / 2, 566);
  ctx.restore();
}

function drawWin(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(2,10,6,0.82)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 340, 150, 600, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#00f5d4';
  ctx.font = FONT(44);
  ctx.shadowColor = '#00f5d4';
  ctx.shadowBlur = 24;
  ctx.fillText('VOID CONQUERED', VIEW.width / 2, 240);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(18);
  ctx.fillText('All five zones cleared. The Neon Core is yours.', VIEW.width / 2, 286);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = FONT(14);
  ctx.fillText('FINAL SCORE', VIEW.width / 2, 340);
  ctx.fillStyle = '#ffd60a';
  ctx.font = FONT(48);
  ctx.fillText(String(world.score), VIEW.width / 2, 396);
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(16);
  ctx.fillText(`KILLS ${world.kills}    BOSSES DOWN ${world.stats.bossesDown}    GRAZES ${world.stats.grazes}`, VIEW.width / 2, 436);
  const blink = Math.floor(world.time * 2) % 2 === 0;
  if (blink) ctx.fillText('— PRESS ENTER TO RUN IT AGAIN —', VIEW.width / 2, 520);
  ctx.restore();
}
