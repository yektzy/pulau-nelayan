// Pulau Nelayan — all drawing, organised as layers the world is painted
// in, bottom to top: sea, terrain, cloud shadows, vegetation, sailing
// route, structures, shells, buoys, boat, fisherman, weather, prompt.
// The HUD, minimap, title and win screens live here too. Every picture
// is drawn in code; the game loads no image, font or sound file.
import { TILE, WORLD_COLS, WORLD_ROWS, T_SEA, T_SAND, T_GRASS, T_DOCK, COLORS, OBJECTIVES, FISH_TARGET, SHELL_TARGET } from './config.js';
import { rainPositions } from './weather.js';

// ---------------------------------------------------------------- helpers

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFishIcon(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, s, s * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - s * 0.8, y);
  ctx.lineTo(x - s * 1.5, y - s * 0.55);
  ctx.lineTo(x - s * 1.5, y + s * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#123';
  ctx.beginPath();
  ctx.arc(x + s * 0.55, y - s * 0.08, s * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

// A shell on the sand: a little spiral, pink or cream by its hue.
function drawShell(ctx, x, y, hue, t) {
  const glint = 0.5 + Math.sin(t * 2 + x * 0.11) * 0.5;
  ctx.fillStyle = hue < 0.5 ? '#ffb3c8' : '#fff3d6';
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hue < 0.5 ? '#d96a8b' : '#c9a86a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, 4, 0.3, Math.PI * 1.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 2, 0.6, Math.PI * 1.2);
  ctx.stroke();
  ctx.fillStyle = `rgba(255,255,255,${0.35 + glint * 0.4})`;
  ctx.beginPath();
  ctx.arc(x - 2, y - 2, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawPalm(ctx, x, y, lean, t, windX) {
  // Fronds bend with the wind as well as swaying with time.
  const sway = Math.sin(t * 0.9 + x * 0.05) * 0.05 + windX * 0.012;
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + lean * 30, y - 18, x + lean * 44, y - 34);
  ctx.stroke();
  const topX = x + lean * 44;
  const topY = y - 34;
  ctx.strokeStyle = '#3f8a37';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i += 1) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.55 + sway;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(topX + Math.cos(a) * 14, topY + Math.sin(a) * 14, topX + Math.cos(a) * 26, topY + Math.sin(a) * 26 + 6);
    ctx.stroke();
  }
  ctx.fillStyle = '#6b4a1f';
  ctx.beginPath();
  ctx.arc(topX - 3, topY + 2, 3, 0, Math.PI * 2);
  ctx.arc(topX + 3, topY + 2, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawHouse(ctx, h, roof) {
  ctx.fillStyle = COLORS.wallCream;
  ctx.fillRect(h.x - 22, h.y - 12, 44, 26);
  ctx.strokeStyle = '#a8875a';
  ctx.lineWidth = 2;
  ctx.strokeRect(h.x - 22, h.y - 12, 44, 26);
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(h.x - 26, h.y - 12);
  ctx.lineTo(h.x, h.y - 30);
  ctx.lineTo(h.x + 26, h.y - 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a3a1a';
  ctx.fillRect(h.x - 5, h.y - 2, 10, 16);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(h.x - 17, h.y - 6, 8, 8);
  ctx.fillRect(h.x + 9, h.y - 6, 8, 8);
}

function drawLighthouse(ctx, x, y, t) {
  ctx.fillStyle = '#8a8f96';
  ctx.fillRect(x - 16, y + 8, 32, 8);
  ctx.fillStyle = COLORS.white;
  ctx.fillRect(x - 10, y - 34, 20, 42);
  ctx.fillStyle = COLORS.roofRed;
  ctx.fillRect(x - 10, y - 22, 20, 8);
  ctx.fillRect(x - 10, y - 6, 20, 8);
  ctx.fillStyle = '#2c3e50';
  ctx.fillRect(x - 8, y - 42, 16, 9);
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(x - 6, y - 40, 12, 5);
  // Rotating beam, soft and wide.
  const a = t * 0.5;
  const beam = ctx.createLinearGradient(x, y - 38, x + Math.cos(a) * 150, y - 38 + Math.sin(a) * 150);
  beam.addColorStop(0, 'rgba(255, 225, 120, 0.35)');
  beam.addColorStop(1, 'rgba(255, 225, 120, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x, y - 38);
  ctx.lineTo(x + Math.cos(a - 0.12) * 150, y - 38 + Math.sin(a - 0.12) * 150);
  ctx.lineTo(x + Math.cos(a + 0.12) * 150, y - 38 + Math.sin(a + 0.12) * 150);
  ctx.closePath();
  ctx.fill();
}

// The lighthouse keeper: a small figure in a blue robe who waits for the
// shells. A bobbing shell icon marks him while the quest is open.
function drawKeeper(ctx, x, y, t, questOpen) {
  const bob = Math.sin(t * 2) * 1.5;
  ctx.save();
  ctx.translate(x, y + bob * 0.3);
  ctx.fillStyle = '#3d6fb0';
  ctx.beginPath();
  ctx.moveTo(-9, 12);
  ctx.lineTo(-6, -10);
  ctx.lineTo(6, -10);
  ctx.lineTo(9, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(0, -16, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(0, -19, 11, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.arc(0, -20, 4.5, Math.PI, 0);
  ctx.fill();
  ctx.restore();
  if (questOpen) {
    const sy = y - 34 + Math.sin(t * 3) * 2;
    drawShell(ctx, x, sy, 0.2, t);
  }
}

function drawMarket(ctx, x, y) {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x - 30, y - 6, 60, 20);
  // Striped awning.
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.roofRed : COLORS.white;
    ctx.fillRect(x - 30 + i * 10, y - 22, 10, 16);
  }
  ctx.fillStyle = '#5a3a1a';
  ctx.fillRect(x - 30, y - 22, 4, 36);
  ctx.fillRect(x + 26, y - 22, 4, 36);
  drawFishIcon(ctx, x - 12, y + 4, 8, '#7fc4e8');
  drawFishIcon(ctx, x + 12, y + 4, 8, '#f2a541');
  ctx.fillStyle = '#3d2c14';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PASAR IKAN', x, y + 30);
}

function drawBoat(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#7a4a22';
  ctx.beginPath();
  ctx.moveTo(-22, -8);
  ctx.lineTo(22, -8);
  ctx.lineTo(14, 10);
  ctx.lineTo(-14, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9c6a35';
  ctx.fillRect(-22, -10, 44, 4);
  ctx.strokeStyle = '#5a3a1a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(0, -38);
  ctx.stroke();
  ctx.fillStyle = '#f8f6ef';
  ctx.beginPath();
  ctx.moveTo(0, -38);
  ctx.lineTo(0, -10);
  ctx.lineTo(20, -10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.roofRed;
  ctx.beginPath();
  ctx.moveTo(0, -38);
  ctx.lineTo(12, -34);
  ctx.lineTo(0, -30);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, x, y, walking, phase, facing) {
  const bob = walking ? Math.sin(phase) * 2 : 0;
  ctx.save();
  ctx.translate(x, y + bob * 0.4);
  // Legs.
  ctx.strokeStyle = '#2e4a6b';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  const swing = walking ? Math.sin(phase) * 5 : 0;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(-3 + swing, 12);
  ctx.moveTo(0, 2);
  ctx.lineTo(3 - swing, 12);
  ctx.stroke();
  // Body: blue shirt.
  ctx.fillStyle = '#2e6fb0';
  roundRect(ctx, -9, -12, 18, 16, 5);
  ctx.fill();
  // Arms.
  ctx.strokeStyle = '#2e6fb0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.lineTo(-13, 0);
  ctx.moveTo(8, -8);
  ctx.lineTo(13, 0);
  ctx.stroke();
  // Head + straw hat.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(0, -18, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(0, -21, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.arc(0, -22, 5, Math.PI, 0);
  ctx.fill();
  // Facing eye.
  ctx.fillStyle = '#123';
  ctx.beginPath();
  ctx.arc(facing * 3, -18, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Small weather glyph for the HUD chip: sun, cloud, rain or storm.
function drawWeatherGlyph(ctx, x, y, type) {
  ctx.save();
  ctx.translate(x, y);
  if (type === 'clear') {
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9);
      ctx.lineTo(Math.cos(a) * 12, Math.sin(a) * 12);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#dfeef7';
    ctx.beginPath();
    ctx.arc(-4, 1, 5, 0, Math.PI * 2);
    ctx.arc(3, -1, 6, 0, Math.PI * 2);
    ctx.arc(7, 2, 4, 0, Math.PI * 2);
    ctx.fill();
    if (type === 'rain' || type === 'storm') {
      ctx.strokeStyle = '#7fc4e8';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (const dx of [-5, 0, 5]) {
        ctx.beginPath();
        ctx.moveTo(dx, 8);
        ctx.lineTo(dx - 1, 13);
        ctx.stroke();
      }
    }
    if (type === 'storm') {
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.moveTo(2, 7);
      ctx.lineTo(-1, 14);
      ctx.lineTo(2, 14);
      ctx.lineTo(-1, 20);
      ctx.lineTo(5, 12);
      ctx.lineTo(2, 12);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- layers

function visibleTiles(view) {
  return {
    startCol: Math.max(0, Math.floor(view.x / TILE) - 1),
    endCol: Math.min(WORLD_COLS - 1, Math.ceil((view.x + view.w) / TILE) + 1),
    startRow: Math.max(0, Math.floor(view.y / TILE) - 1),
    endRow: Math.min(WORLD_ROWS - 1, Math.ceil((view.y + view.h) / TILE) + 1),
  };
}

function drawSeaLayer(ctx, game, view) {
  const { time } = game;
  const seaGrad = ctx.createLinearGradient(0, 0, 0, view.h);
  seaGrad.addColorStop(0, COLORS.sea);
  seaGrad.addColorStop(1, COLORS.seaDeep);
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 0, view.w, view.h);
  // Gentle wave dashes, drifting with time.
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  const { startCol, endCol, startRow, endRow } = visibleTiles(view);
  for (let row = startRow; row <= endRow; row += 1) {
    for (let col = startCol; col <= endCol; col += 1) {
      if (game.world.tiles[row][col] !== T_SEA) continue;
      const x = col * TILE - view.x;
      const y = row * TILE - view.y;
      const ph = (col * 7 + row * 13) % 10;
      const off = ((time * 12 + ph * 9) % 40) - 20;
      ctx.beginPath();
      ctx.moveTo(x + 8 + off * 0.3, y + 20);
      ctx.lineTo(x + 24 + off * 0.3, y + 20);
      ctx.stroke();
    }
  }
}

function drawTerrainLayer(ctx, game, view) {
  const { startCol, endCol, startRow, endRow } = visibleTiles(view);
  for (let row = startRow; row <= endRow; row += 1) {
    for (let col = startCol; col <= endCol; col += 1) {
      const t = game.world.tiles[row][col];
      if (t === T_SEA) continue;
      const x = col * TILE - view.x;
      const y = row * TILE - view.y;
      if (t === T_SAND) {
        ctx.fillStyle = (col * 7 + row * 11) % 5 === 0 ? '#dfc78d' : COLORS.sand;
        ctx.fillRect(x, y, TILE, TILE);
      } else if (t === T_GRASS) {
        const v = (col * 7 + row * 11) % 5;
        ctx.fillStyle = v === 0 ? '#63aa50' : v === 1 ? '#55a047' : COLORS.grass;
        ctx.fillRect(x, y, TILE, TILE);
      } else if (t === T_DOCK) {
        ctx.fillStyle = COLORS.wood;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.strokeStyle = COLORS.woodDark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y + TILE / 2);
        ctx.lineTo(x + TILE, y + TILE / 2);
        ctx.stroke();
      }
    }
  }
}

// Soft moving shadows cast by the clouds overhead.
function drawCloudShadowLayer(ctx, game, view) {
  const weather = game.weather;
  if (!weather || !weather.enabled) return;
  const alpha = 0.07 + weather.sky * 0.35;
  if (alpha <= 0.07) return;
  ctx.fillStyle = `rgba(10, 30, 50, ${alpha.toFixed(3)})`;
  for (const cloud of weather.clouds) {
    const x = cloud.x - view.x;
    const y = cloud.y - view.y;
    if (x + cloud.rx < 0 || x - cloud.rx > view.w || y + cloud.ry < 0 || y - cloud.ry > view.h) continue;
    ctx.beginPath();
    ctx.ellipse(x, y, cloud.rx, cloud.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawVegetationLayer(ctx, game, view) {
  for (const tuft of game.world.tufts) {
    const x = tuft.x - view.x;
    const y = tuft.y - view.y;
    if (x < -10 || x > view.w + 10 || y < -10 || y > view.h + 10) continue;
    if (tuft.flower) {
      ctx.fillStyle = '#ff7eb6';
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#3d7a30';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 2, y - 5);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 2, y - 5);
      ctx.stroke();
    }
  }
}

function drawRouteLayer(ctx, game, view) {
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([2, 12]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  game.world.route.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x - view.x, p.y - view.y);
    else ctx.lineTo(p.x - view.x, p.y - view.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawStructuresLayer(ctx, game, view) {
  const { world, time } = game;
  const windX = game.weather ? game.weather.windVector().x : 0;
  for (const rock of world.rocks) {
    ctx.fillStyle = '#9a9a94';
    ctx.beginPath();
    ctx.ellipse(rock.x - view.x, rock.y - view.y, rock.s, rock.s * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const house of world.houses) {
    drawHouse(ctx, { x: house.x - view.x, y: house.y - view.y }, house === world.houses[1] ? COLORS.roofBlue : COLORS.roofRed);
  }
  drawMarket(ctx, world.market.x - view.x, world.market.y - view.y);
  drawLighthouse(ctx, world.lighthouse.x - view.x, world.lighthouse.y - view.y, time);
  drawKeeper(ctx, world.keeper.x - view.x, world.keeper.y - view.y, time, game.objective >= 6 && game.objective < 8);
  for (const palm of world.palms) drawPalm(ctx, palm.x - view.x, palm.y - view.y, palm.lean, time, windX);
  // Fishing buoys.
  for (const spot of world.spots) {
    const x = spot.x - view.x;
    const y = spot.y - view.y;
    ctx.fillStyle = '#e8e4da';
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.roofRed;
    ctx.fillRect(x - 9, y - 3, 18, 6);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 14 + Math.sin(time * 2 + x) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawShellsLayer(ctx, game, view) {
  if (game.objective < 6) return;
  for (const shell of game.world.shells) {
    if (shell.taken) continue;
    drawShell(ctx, shell.x - view.x, shell.y - view.y, shell.hue, game.time);
  }
}

function drawBoatLayer(ctx, game, view) {
  drawBoat(ctx, game.world.boat.x - view.x, game.world.boat.y - view.y, game.world.boat.angle);
  // Bobber while fishing.
  if (game.fishing === 'waiting' || game.fishing === 'bite') {
    const bx = game.bobber.x - view.x;
    const by = game.bobber.y - view.y;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(game.player.x - view.x, game.player.y - view.y - 8);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.fillStyle = game.fishing === 'bite' ? '#ffd94d' : '#ff5a4d';
    ctx.beginPath();
    ctx.arc(bx, by + Math.sin(game.time * 6) * 1.5, 5, 0, Math.PI * 2);
    ctx.fill();
    if (game.fishing === 'bite') {
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', bx, by - 18);
    }
  }
}

function drawPlayerLayer(ctx, game, view) {
  drawPlayer(ctx, game.player.x - view.x, game.player.y - view.y, game.walking, game.walkPhase, game.facing);
}

// Rain streaks, wind-blown spray at the boat's stern, and the grey tint
// a heavy sky lays over the whole island.
function drawWeatherLayer(ctx, game, view) {
  const weather = game.weather;
  if (!weather) return;
  // Wind-blown spray when sailing in a stiff breeze.
  if (game.mode === 'boat' && weather.enabled && weather.wind > 0.45) {
    const bx = game.world.boat.x - view.x;
    const by = game.world.boat.y - view.y;
    const back = game.world.boat.angle + Math.PI / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const tick = Math.floor(game.time * 8);
    for (let i = 0; i < 7; i += 1) {
      // Deterministic flicker: a hash of the droplet index and the tick.
      const h = Math.sin(i * 12.9898 + tick * 78.233) * 43758.5453;
      const f = h - Math.floor(h);
      const d = 24 + f * 26;
      const side = (f - 0.5) * 26;
      const sx = bx + Math.cos(back) * d - Math.sin(back) * side;
      const sy = by + Math.sin(back) * d + Math.cos(back) * side;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(back) * 7, sy + Math.sin(back) * 7);
      ctx.stroke();
    }
  }
  // Rain streaks, slanted by the wind.
  if (weather.enabled && weather.rain > 0.05) {
    const drops = rainPositions(weather, view.w, view.h);
    ctx.strokeStyle = `rgba(200, 220, 255, ${(0.32 * weather.rain).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const drop of drops) {
      const dx = Math.max(-9, Math.min(9, drop.slant * 0.3));
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x + dx, drop.y + drop.len);
    }
    ctx.stroke();
  }
  // Grey sky tint over everything.
  if (weather.enabled && weather.sky > 0.01) {
    ctx.fillStyle = `rgba(16, 32, 64, ${(weather.sky * 0.55).toFixed(3)})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }
}

function drawPromptLayer(ctx, game, view) {
  if (!game.prompt) return;
  ctx.font = 'bold 15px sans-serif';
  const tw = ctx.measureText(game.prompt).width;
  const px = game.player.x - view.x;
  const py = game.player.y - view.y - 44;
  ctx.fillStyle = 'rgba(10, 30, 45, 0.85)';
  roundRect(ctx, px - tw / 2 - 10, py - 19, tw + 20, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(game.prompt, px, py);
}

// ---------------------------------------------------------------- world

export function drawWorld(ctx, game, view) {
  drawSeaLayer(ctx, game, view);
  drawTerrainLayer(ctx, game, view);
  drawCloudShadowLayer(ctx, game, view);
  drawVegetationLayer(ctx, game, view);
  drawRouteLayer(ctx, game, view);
  drawStructuresLayer(ctx, game, view);
  drawShellsLayer(ctx, game, view);
  drawBoatLayer(ctx, game, view);
  drawPlayerLayer(ctx, game, view);
  drawWeatherLayer(ctx, game, view);
  drawPromptLayer(ctx, game, view);
}

// ---------------------------------------------------------------- HUD

function drawWeatherChip(ctx, game, x, y, w) {
  const weather = game.weather;
  ctx.fillStyle = 'rgba(8, 28, 44, 0.82)';
  roundRect(ctx, x, y, w, 30, 8);
  ctx.fill();
  drawWeatherGlyph(ctx, x + 18, y + 15, weather.enabled ? weather.type : 'clear');
  ctx.fillStyle = '#dfeef7';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  const label = weather.enabled ? weather.label() : 'Cerah (cuaca mati)';
  ctx.fillText(label, x + 34, y + 18);
  // Wind arrow: points where the wind blows, longer when it blows harder.
  const wv = weather.windVector();
  const mag = Math.hypot(wv.x, wv.y);
  if (mag > 1) {
    const ax = x + w - 16;
    const ay = y + 15;
    const a = Math.atan2(wv.y, wv.x);
    const len = 6 + Math.min(10, mag * 0.35);
    ctx.strokeStyle = '#bfe9ff';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ax - Math.cos(a) * len, ay - Math.sin(a) * len);
    ctx.lineTo(ax + Math.cos(a) * len, ay + Math.sin(a) * len);
    ctx.stroke();
    ctx.fillStyle = '#bfe9ff';
    ctx.beginPath();
    ctx.moveTo(ax + Math.cos(a) * (len + 4), ay + Math.sin(a) * (len + 4));
    ctx.lineTo(ax + Math.cos(a + 2.6) * 6, ay + Math.sin(a + 2.6) * 6);
    ctx.lineTo(ax + Math.cos(a - 2.6) * 6, ay + Math.sin(a - 2.6) * 6);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawHud(ctx, game, w, h) {
  // Top bar.
  ctx.fillStyle = 'rgba(8, 28, 44, 0.82)';
  roundRect(ctx, 12, 10, w - 220, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Tugas: ${OBJECTIVES[game.objective]}`, 26, 28);
  const fishText = game.objective >= 3 ? `  ·  Ikan: ${game.fish}/${FISH_TARGET}` : '';
  const shellText = game.objective >= 6 ? `  ·  Kerang: ${game.shells}/${SHELL_TARGET}` : '';
  ctx.fillStyle = '#bfe9ff';
  ctx.font = '14px sans-serif';
  ctx.fillText(`Hari 1 · ${game.clock()}  ·  Skor ${game.score}${fishText}${shellText}`, 26, 46);

  drawMinimap(ctx, game, w - 196, 10, 184, 118);
  drawWeatherChip(ctx, game, w - 196, 146, 184);

  // Weather-change announcement, fading out over its last second.
  const weather = game.weather;
  if (weather && weather.notice && weather.time < weather.noticeUntil) {
    const remain = weather.noticeUntil - weather.time;
    const alpha = Math.min(1, remain);
    ctx.font = 'bold 16px sans-serif';
    const tw = ctx.measureText(weather.notice).width;
    ctx.fillStyle = `rgba(10, 30, 45, ${(0.85 * alpha).toFixed(3)})`;
    roundRect(ctx, w / 2 - tw / 2 - 12, 64, tw + 24, 30, 9);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 233, 168, ${alpha.toFixed(3)})`;
    ctx.textAlign = 'center';
    ctx.fillText(weather.notice, w / 2, 84);
  }

  // Bottom hints.
  ctx.fillStyle = 'rgba(8, 28, 44, 0.7)';
  roundRect(ctx, 12, h - 36, 640, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#dfeef7';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD / panah: jalan & layar  ·  Klik: pergi ke sana  ·  E: naik/turun perahu & antar ikan  ·  SPACE: memancing  ·  V: cuaca  ·  M: suara', 24, h - 18);
}

function drawMinimap(ctx, game, x, y, mw, mh) {
  const { world } = game;
  ctx.fillStyle = 'rgba(8, 28, 44, 0.82)';
  roundRect(ctx, x - 6, y - 6, mw + 12, mh + 24, 10);
  ctx.fill();
  const sx = mw / (WORLD_COLS * TILE);
  const sy = mh / (WORLD_ROWS * TILE);
  for (let row = 0; row < WORLD_ROWS; row += 1) {
    for (let col = 0; col < WORLD_COLS; col += 1) {
      const t = world.tiles[row][col];
      if (t === T_SEA) continue;
      ctx.fillStyle = t === T_GRASS ? '#5da24a' : t === T_SAND ? '#e8d29a' : '#8a6134';
      ctx.fillRect(x + col * TILE * sx, y + row * TILE * sy, TILE * sx + 0.5, TILE * sy + 0.5);
    }
  }
  // Route.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  world.route.forEach((p, i) => {
    if (i === 0) ctx.moveTo(x + p.x * sx, y + p.y * sy);
    else ctx.lineTo(x + p.x * sx, y + p.y * sy);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  // Landmarks: lighthouse, market, keeper.
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(x + world.lighthouse.x * sx, y + world.lighthouse.y * sy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5a4d';
  ctx.fillRect(x + world.market.x * sx - 3, y + world.market.y * sy - 3, 6, 6);
  ctx.fillStyle = '#7fc4e8';
  ctx.beginPath();
  ctx.arc(x + world.keeper.x * sx, y + world.keeper.y * sy, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // Shells, once the quest has opened.
  if (game.objective >= 6) {
    ctx.fillStyle = '#ffb3c8';
    for (const shell of world.shells) {
      if (shell.taken) continue;
      ctx.beginPath();
      ctx.arc(x + shell.x * sx, y + shell.y * sy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Boat and player.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x + world.boat.x * sx, y + world.boat.y * sy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe94d';
  ctx.strokeStyle = '#123';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x + game.player.x * sx, y + game.player.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#dfeef7';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PETA PULAU', x, y + mh + 12);
}

// ---------------------------------------------------------------- screens

export function drawTitle(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(6, 24, 40, 0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('PULAU NELAYAN', w / 2, h / 2 - 84);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '20px sans-serif';
  ctx.fillText('Dunia terbuka di sebuah pulau nelayan — jalan kaki, berlayar, memancing, antar hasil tangkapan.', w / 2, h / 2 - 48);
  ctx.fillStyle = '#dfeef7';
  ctx.font = '16px sans-serif';
  ctx.fillText('WASD / panah untuk berjalan  ·  Klik untuk pergi ke suatu tempat  ·  E untuk naik perahu & antar ikan', w / 2, h / 2 - 8);
  ctx.fillText('SPACE untuk memancing di dekat pelampung  ·  V untuk cuaca  ·  M untuk suara', w / 2, h / 2 + 18);
  ctx.fillStyle = '#bfe9ff';
  ctx.font = '15px sans-serif';
  ctx.fillText('Cuaca berubah-ubah: angin mendorong perahu, hujan mempercepat gigitan ikan — lalu kumpulkan 5 kerang untuk penjaga mercusuar.', w / 2, h / 2 + 46);
  const pulse = 0.65 + Math.sin(game.time * 3) * 0.35;
  ctx.fillStyle = `rgba(255, 233, 168, ${pulse})`;
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText('Tekan ENTER atau klik untuk mulai', w / 2, h / 2 + 80);
  ctx.fillStyle = 'rgba(223, 238, 247, 0.8)';
  ctx.font = '13px sans-serif';
  ctx.fillText('Tugas: jalan ke dermaga, berlayar ke pulau kecil, tangkap 3 ikan, antar ke Pasar Ikan, lalu antar 5 kerang ke mercusuar.', w / 2, h / 2 + 110);
}

export function drawWin(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(6, 24, 40, 0.6)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  if (game.winKind === 'true') {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('NAKHODA SEJATI!', w / 2, h / 2 - 40);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText(`${FISH_TARGET} ikan sampai di Pasar Ikan dan ${SHELL_TARGET} kerang di tangan penjaga mercusuar.`, w / 2, h / 2 - 4);
    ctx.fillStyle = '#bfe9ff';
    ctx.font = '18px sans-serif';
    ctx.fillText(`Waktu: ${game.clock()}   ·   Skor: ${game.score}`, w / 2, h / 2 + 28);
  } else {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('TANGKAPAN TERKIRIM!', w / 2, h / 2 - 40);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText(`${FISH_TARGET} ikan sampai di Pasar Ikan. Pulau Nelayan berterima kasih, nakhoda!`, w / 2, h / 2 - 4);
    ctx.fillStyle = '#bfe9ff';
    ctx.font = '18px sans-serif';
    ctx.fillText(`Waktu: ${game.clock()}   ·   Skor: ${game.score}`, w / 2, h / 2 + 28);
  }
  ctx.fillStyle = '#dfeef7';
  ctx.font = '15px sans-serif';
  ctx.fillText('Tekan R untuk bermain lagi', w / 2, h / 2 + 62);
}
