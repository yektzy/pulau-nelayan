// render.js — every picture in Pulau Nelayan, drawn with the 2D canvas API.
// No images, no web fonts, no sound files: tiles, houses, the lighthouse,
// the boat and the fisherman are all shapes and strokes.
//
// The game hands us a `game` object each frame and a camera rectangle
// `view` ({x, y, w, h} in world pixels). drawWorld paints only what the
// camera can see; drawHud, drawTitle and drawWin paint screen-space UI.

import {
  TILE,
  WORLD_COLS,
  WORLD_ROWS,
  T_SEA,
  T_SAND,
  T_GRASS,
  T_DOCK,
  COLORS,
  OBJECTIVES,
  FISH_TARGET,
  SHELL_TARGET,
} from './config.js';
import { tileAt } from './world.js';
import { rainPositions } from './weather.js';

const TAU = Math.PI * 2;
const WORLD_W = WORLD_COLS * TILE;
const WORLD_H = WORLD_ROWS * TILE;

/** Clamp a number into a range. */
function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** A stable 0..1 hash of two integers, for per-tile speckles that never flicker. */
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Begin a rounded-rectangle path. */
function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/** Begin a circle path. */
function circ(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

/** Fill a line of text with the given font, colour and alignment. */
function text(ctx, str, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

/** Whether a world point (with a margin) is inside the camera rectangle. */
function onScreen(view, x, y, margin) {
  return (
    x > view.x - margin &&
    x < view.x + view.w + margin &&
    y > view.y - margin &&
    y < view.y + view.h + margin
  );
}

/** Whether the tile next to (col, row) is land, making this sea tile a shore. */
function isShore(world, col, row) {
  const steps = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (const [dc, dr] of steps) {
    const c = col + dc;
    const r = row + dr;
    if (c < 0 || r < 0 || c >= WORLD_COLS || r >= WORLD_ROWS) continue;
    if (world.tiles[r][c] !== T_SEA) return true;
  }
  return false;
}

// ---------------------------------------------------------------- tiles

/** Paint the ground tiles the camera can see: sea, sand, grass and dock. */
function drawTiles(ctx, game, view) {
  const world = game.world;
  const t = game.elapsed || 0;
  const c0 = Math.max(0, Math.floor(view.x / TILE));
  const c1 = Math.min(WORLD_COLS - 1, Math.floor((view.x + view.w) / TILE));
  const r0 = Math.max(0, Math.floor(view.y / TILE));
  const r1 = Math.min(WORLD_ROWS - 1, Math.floor((view.y + view.h) / TILE));

  for (let row = r0; row <= r1; row++) {
    for (let col = c0; col <= c1; col++) {
      const kind = world.tiles[row][col];
      const x = col * TILE;
      const y = row * TILE;
      const h = hash2(col, row);

      if (kind === T_SEA) {
        ctx.fillStyle = isShore(world, col, row)
          ? COLORS.seaLight
          : h > 0.82
            ? COLORS.seaDeep
            : COLORS.sea;
        ctx.fillRect(x, y, TILE, TILE);
        // A glinting wave crest that drifts with time, fixed per tile.
        if (h < 0.07) {
          const a = 0.08 + 0.09 * (0.5 + 0.5 * Math.sin(t * 1.7 + h * 60));
          ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`;
          ctx.lineWidth = 1.5;
          const sx = x + 6 + h * 200;
          const sy = y + 8 + hash2(col + 9, row) * 24;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + 11, sy);
          ctx.stroke();
        }
      } else if (kind === T_SAND) {
        ctx.fillStyle = COLORS.sand;
        ctx.fillRect(x, y, TILE, TILE);
        // Speckles and the odd tiny shell fleck on the beach.
        ctx.fillStyle = COLORS.sandDark;
        for (let i = 0; i < 3; i++) {
          const px = x + 5 + hash2(col * 3 + i, row * 7) * 30;
          const py = y + 5 + hash2(col * 5, row * 3 + i) * 30;
          ctx.fillRect(px, py, 2, 2);
        }
      } else if (kind === T_GRASS) {
        ctx.fillStyle = (col + row) % 2 === 0 ? COLORS.grass : COLORS.grassDark;
        ctx.fillRect(x, y, TILE, TILE);
        // A few lighter blades of grass.
        if (h > 0.6) {
          ctx.strokeStyle = COLORS.grassLight;
          ctx.lineWidth = 1.5;
          const bx = x + 8 + h * 24;
          const by = y + 10 + hash2(col, row + 4) * 18;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx - 2, by - 6);
          ctx.moveTo(bx + 3, by);
          ctx.lineTo(bx + 5, by - 5);
          ctx.stroke();
        }
      } else if (kind === T_DOCK) {
        // Wooden planks: a warm board with a dark seam between boards.
        ctx.fillStyle = h > 0.5 ? COLORS.wood : COLORS.woodDark;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(x, y + TILE / 2 - 1, TILE, 2);
        ctx.fillRect(x, y + TILE - 1, TILE, 1);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(x, y, TILE, 2);
      }
    }
  }
}

// ---------------------------------------------------------------- world features

/** The dotted sailing line from the dock out to the islet. */
function drawRoute(ctx, game, view) {
  const route = game.world.route;
  if (!route || route.length < 2) return;
  if (!route.some((p) => onScreen(view, p.x, p.y, 80))) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.setLineDash([1, 13]);
  ctx.beginPath();
  ctx.moveTo(route[0].x, route[0].y);
  for (let i = 1; i < route.length; i++) ctx.lineTo(route[i].x, route[i].y);
  ctx.stroke();
  ctx.setLineDash([]);
  // A small arrowhead at the far end, pointing along the last leg.
  const a = route[route.length - 2];
  const b = route[route.length - 1];
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  ctx.translate(b.x, b.y);
  ctx.rotate(ang);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-6, -7);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Round fishing buoys bobbing on the water. */
function drawBuoys(ctx, game, view) {
  const spots = game.world.spots;
  if (!spots) return;
  const t = game.elapsed || 0;
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    if (!onScreen(view, s.x, s.y, 40)) continue;
    const bob = Math.sin(t * 2 + i * 1.7) * 2;
    // Ripple ring around the buoy.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 4, 12 + Math.sin(t + i) * 2, 5, 0, 0, TAU);
    ctx.stroke();
    // The buoy itself: orange ball with a white band and a tip.
    ctx.fillStyle = '#e85d2a';
    circ(ctx, s.x, s.y + bob, 8);
    ctx.fill();
    ctx.fillStyle = COLORS.white;
    ctx.fillRect(s.x - 8, s.y + bob - 2, 16, 4);
    ctx.fillStyle = '#e85d2a';
    circ(ctx, s.x, s.y + bob - 8, 3);
    ctx.fill();
  }
}

/** Shells glinting on the sand; taken ones are gone. */
function drawShells(ctx, game, view) {
  const shells = game.world.shells;
  if (!shells) return;
  const t = game.elapsed || 0;
  for (const s of shells) {
    if (s.taken) continue;
    if (!onScreen(view, s.x, s.y, 30)) continue;
    // Pink at hue 0, cream at hue 1.
    const pink = [247, 168, 184];
    const cream = [255, 243, 214];
    const mix = (a, b) => Math.round(a + (b - a) * clamp(s.hue || 0, 0, 1));
    ctx.fillStyle = `rgb(${mix(pink[0], cream[0])},${mix(pink[1], cream[1])},${mix(pink[2], cream[2])})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 6, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,60,70,0.5)';
    ctx.lineWidth = 1;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(s.x + k * 3, s.y);
      ctx.lineTo(s.x + k * 4.5, s.y - 5);
      ctx.stroke();
    }
    // A glint that breathes with time.
    const g = 0.35 + 0.35 * Math.sin(t * 3 + s.x);
    ctx.fillStyle = `rgba(255,255,255,${g.toFixed(3)})`;
    circ(ctx, s.x - 2, s.y - 3, 1.6);
    ctx.fill();
  }
}

/** The fish market stall with its striped awning. */
function drawMarket(ctx, game, view) {
  const m = game.world.market;
  if (!m || !onScreen(view, m.x, m.y, 60)) return;
  // Stall shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(m.x, m.y + 18, 30, 8, 0, 0, TAU);
  ctx.fill();
  // Counter.
  ctx.fillStyle = COLORS.wood;
  rr(ctx, m.x - 26, m.y + 2, 52, 14, 3);
  ctx.fill();
  ctx.fillStyle = COLORS.woodDark;
  ctx.fillRect(m.x - 26, m.y + 2, 52, 3);
  // Fish on the counter.
  ctx.fillStyle = '#7fc4e8';
  ctx.beginPath();
  ctx.ellipse(m.x - 12, m.y - 2, 7, 3.5, -0.2, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(m.x + 6, m.y - 2, 7, 3.5, 0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e8e8e8';
  circ(ctx, m.x + 18, m.y - 2, 3);
  ctx.fill();
  // Awning poles.
  ctx.strokeStyle = COLORS.woodDark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(m.x - 26, m.y + 2);
  ctx.lineTo(m.x - 26, m.y - 24);
  ctx.moveTo(m.x + 26, m.y + 2);
  ctx.lineTo(m.x + 26, m.y - 24);
  ctx.stroke();
  // Striped awning: red and cream bands.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.roofRed : COLORS.white;
    ctx.fillRect(m.x - 30 + i * 10, m.y - 30, 10, 8);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.fillRect(m.x - 30, m.y - 24, 60, 2);
}

/** Four houses with pitched coloured roofs. */
function drawHouses(ctx, game, view) {
  const houses = game.world.houses;
  if (!houses) return;
  for (let i = 0; i < houses.length; i++) {
    const h = houses[i];
    if (!onScreen(view, h.x, h.y, 60)) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(h.x, h.y + 18, 28, 7, 0, 0, TAU);
    ctx.fill();
    // Walls.
    ctx.fillStyle = COLORS.wallCream;
    ctx.fillRect(h.x - 22, h.y - 8, 44, 26);
    // Pitched roof, red and blue alternating.
    ctx.fillStyle = i % 2 === 0 ? COLORS.roofRed : COLORS.roofBlue;
    ctx.beginPath();
    ctx.moveTo(h.x - 26, h.y - 8);
    ctx.lineTo(h.x, h.y - 26);
    ctx.lineTo(h.x + 26, h.y - 8);
    ctx.closePath();
    ctx.fill();
    // Door and window.
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(h.x - 4, h.y + 4, 8, 14);
    ctx.fillStyle = '#9fd8ef';
    ctx.fillRect(h.x + 10, h.y - 2, 8, 8);
    ctx.strokeStyle = COLORS.white;
    ctx.lineWidth = 1;
    ctx.strokeRect(h.x + 10, h.y - 2, 8, 8);
    // Chimney on every other house.
    if (i % 2 === 0) {
      ctx.fillStyle = '#a89a8c';
      ctx.fillRect(h.x + 14, h.y - 24, 6, 10);
    }
  }
}

/** The tall striped lighthouse and its rotating beam of light. */
function drawLighthouse(ctx, game, view) {
  const l = game.world.lighthouse;
  if (!l || !onScreen(view, l.x, l.y, 160)) return;
  const t = game.elapsed || 0;
  const baseY = l.y + 16;
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(l.x, baseY, 24, 7, 0, 0, TAU);
  ctx.fill();
  // Tower: red and white bands, wider at the bottom.
  const bands = [COLORS.roofRed, COLORS.white, COLORS.roofRed, COLORS.white];
  const topY = l.y - 52;
  for (let i = 0; i < bands.length; i++) {
    const y0 = baseY - ((i + 1) * (baseY - topY)) / bands.length;
    const y1 = baseY - (i * (baseY - topY)) / bands.length;
    const w0 = 10 + (i * 12) / bands.length;
    const w1 = 10 + ((i + 1) * 12) / bands.length;
    ctx.fillStyle = bands[i];
    ctx.beginPath();
    ctx.moveTo(l.x - w1, y1);
    ctx.lineTo(l.x + w1, y1);
    ctx.lineTo(l.x + w0, y0);
    ctx.lineTo(l.x - w0, y0);
    ctx.closePath();
    ctx.fill();
  }
  // Lamp room and cap.
  ctx.fillStyle = '#2c3e50';
  ctx.fillRect(l.x - 9, topY - 12, 18, 12);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(l.x - 6, topY - 9, 12, 6);
  ctx.fillStyle = COLORS.roofRed;
  ctx.beginPath();
  ctx.moveTo(l.x - 11, topY - 12);
  ctx.lineTo(l.x, topY - 20);
  ctx.lineTo(l.x + 11, topY - 12);
  ctx.closePath();
  ctx.fill();
  // Rotating beam: a soft wedge sweeping around the lamp.
  const lampX = l.x;
  const lampY = topY - 6;
  const beamAng = t * 0.9;
  ctx.save();
  ctx.translate(lampX, lampY);
  ctx.rotate(beamAng);
  const grad = ctx.createLinearGradient(0, 0, 280, 0);
  grad.addColorStop(0, 'rgba(255,240,170,0.5)');
  grad.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(280, -26);
  ctx.lineTo(280, 26);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Glow around the lamp.
  ctx.fillStyle = 'rgba(255,240,170,0.25)';
  circ(ctx, lampX, lampY, 16);
  ctx.fill();
}

/** The lighthouse keeper standing beside the lighthouse. */
function drawKeeper(ctx, game, view) {
  const k = game.world.keeper;
  if (!k || !onScreen(view, k.x, k.y, 40)) return;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(k.x, k.y + 10, 9, 3.5, 0, 0, TAU);
  ctx.fill();
  // Legs and coat.
  ctx.fillStyle = '#3a2e22';
  ctx.fillRect(k.x - 5, k.y + 2, 4, 8);
  ctx.fillRect(k.x + 1, k.y + 2, 4, 8);
  ctx.fillStyle = '#2f6f5e';
  rr(ctx, k.x - 7, k.y - 8, 14, 11, 4);
  ctx.fill();
  // Head, white beard and cap.
  ctx.fillStyle = '#f0c08f';
  circ(ctx, k.x, k.y - 12, 5.5);
  ctx.fill();
  ctx.fillStyle = COLORS.white;
  ctx.beginPath();
  ctx.moveTo(k.x - 4, k.y - 10);
  ctx.lineTo(k.x + 4, k.y - 10);
  ctx.lineTo(k.x, k.y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2f6f5e';
  ctx.beginPath();
  ctx.arc(k.x, k.y - 14, 5, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(k.x - 6, k.y - 15, 12, 2);
}

/** Palm trees whose fronds bend with the wind. */
function drawPalms(ctx, game, view) {
  const palms = game.world.palms;
  if (!palms) return;
  const wind = game.weather && typeof game.weather.windVector === 'function'
    ? game.weather.windVector()
    : { x: 0, y: 0 };
  const bend = clamp(wind.x * 0.12, -6, 6);
  for (const p of palms) {
    if (!onScreen(view, p.x, p.y, 60)) continue;
    const topX = p.x + (p.lean || 0) * 26 + bend;
    const topY = p.y - 30;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(p.x + 4, p.y + 2, 12, 4, 0, 0, TAU);
    ctx.fill();
    // Trunk, leaning.
    ctx.strokeStyle = '#8a6b46';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(p.x + (p.lean || 0) * 12, p.y - 15, topX, topY);
    ctx.stroke();
    // Fronds: five drooping arcs, tips pushed by the wind.
    ctx.strokeStyle = '#2f9e5f';
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const a = (-Math.PI / 2) + (i - 2) * 0.55;
      const tipX = topX + Math.cos(a) * 20 + bend * 1.6;
      const tipY = topY + Math.sin(a) * 12 + 10;
      const midX = topX + Math.cos(a) * 12 + bend;
      const midY = topY + Math.sin(a) * 6 - 4;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(midX, midY, tipX, tipY);
      ctx.stroke();
    }
    // Coconuts.
    ctx.fillStyle = '#6b4a2f';
    circ(ctx, topX - 3, topY + 2, 2.5);
    ctx.fill();
    circ(ctx, topX + 3, topY + 2, 2.5);
    ctx.fill();
  }
}

/** Grey rocks of many sizes. */
function drawRocks(ctx, game, view) {
  const rocks = game.world.rocks;
  if (!rocks) return;
  for (const r of rocks) {
    if (!onScreen(view, r.x, r.y, 30)) continue;
    const s = r.s || 8;
    ctx.fillStyle = '#8d99a5';
    circ(ctx, r.x, r.y, s);
    ctx.fill();
    ctx.fillStyle = '#aeb8c2';
    circ(ctx, r.x - s * 0.25, r.y - s * 0.3, s * 0.55);
    ctx.fill();
  }
}

/** Grass tufts, some with a little flower. */
function drawTufts(ctx, game, view) {
  const tufts = game.world.tufts;
  if (!tufts) return;
  for (const tf of tufts) {
    if (!onScreen(view, tf.x, tf.y, 20)) continue;
    ctx.strokeStyle = COLORS.grassDark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tf.x - 3, tf.y);
    ctx.lineTo(tf.x - 4, tf.y - 6);
    ctx.moveTo(tf.x, tf.y);
    ctx.lineTo(tf.x, tf.y - 7);
    ctx.moveTo(tf.x + 3, tf.y);
    ctx.lineTo(tf.x + 4, tf.y - 6);
    ctx.stroke();
    if (tf.flower) {
      ctx.fillStyle = '#f78fb3';
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU;
        circ(ctx, tf.x + Math.cos(a) * 2.5, tf.y - 9 + Math.sin(a) * 2.5, 1.8);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd32a';
      circ(ctx, tf.x, tf.y - 9, 1.6);
      ctx.fill();
    }
  }
}

/** The little wooden boat, with a wake when it sails. */
function drawBoat(ctx, game, view) {
  const b = game.world.boat;
  if (!b || !onScreen(view, b.x, b.y, 60)) return;
  const ang = b.angle || 0;
  const sailing = game.mode === 'boat';
  // Wake: two fading arcs trailing behind the hull.
  if (sailing) {
    const bx = Math.cos(ang);
    const by = Math.sin(ang);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const d = 24 + i * 10;
      ctx.beginPath();
      ctx.arc(b.x - bx * d, b.y - by * d, 7 + i * 4, 0, TAU);
      ctx.stroke();
    }
  }
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(ang);
  // Hull.
  ctx.fillStyle = COLORS.wood;
  ctx.beginPath();
  ctx.ellipse(0, 0, 21, 9, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COLORS.woodDark;
  ctx.beginPath();
  ctx.ellipse(0, 0, 16, 5.5, 0, 0, TAU);
  ctx.fill();
  // Mast and a small triangular sail.
  ctx.strokeStyle = COLORS.woodDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -20);
  ctx.stroke();
  ctx.fillStyle = COLORS.white;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(0, -4);
  ctx.lineTo(12, -4);
  ctx.closePath();
  ctx.fill();
  // The fisherman sits in the boat while sailing.
  if (sailing) {
    ctx.fillStyle = '#2e7fa8';
    circ(ctx, -4, 0, 5);
    ctx.fill();
    ctx.fillStyle = '#f0c08f';
    circ(ctx, -4, -6, 4);
    ctx.fill();
    ctx.fillStyle = '#e8c96a';
    ctx.beginPath();
    ctx.ellipse(-4, -8, 6, 2.5, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The little fisherman on foot, mid-stride when walking. */
function drawPlayer(ctx, game, view) {
  const p = game.player;
  if (!p || game.mode === 'boat') return;
  if (!onScreen(view, p.x, p.y, 40)) return;
  const swing = game.walking ? Math.sin(game.walkPhase || 0) * 3 : 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 10, 4, 0, 0, TAU);
  ctx.fill();
  // Legs, swinging with the walk.
  ctx.fillStyle = '#3a2e22';
  ctx.fillRect(-6 + swing, 2, 4, 8);
  ctx.fillRect(2 - swing, 2, 4, 8);
  // Shirt.
  ctx.fillStyle = '#2e7fa8';
  rr(ctx, -7, -8, 14, 11, 4);
  ctx.fill();
  // Arms.
  ctx.fillStyle = '#e8b98a';
  ctx.fillRect(-9, -6, 3, 7);
  ctx.fillRect(6, -6, 3, 7);
  // Head and straw hat.
  ctx.fillStyle = '#f0c08f';
  circ(ctx, 0, -13, 5.5);
  ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(0, -15, 8, 3.5, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -16, 4, Math.PI, 0);
  ctx.fill();
  ctx.restore();
}

/** The fishing line and bobber, with ripples while the line is in the water. */
function drawBobber(ctx, game, view) {
  const bobber = game.bobber || (game.fishing && game.fishing.bobber);
  if (!bobber || !game.player) return;
  if (!onScreen(view, bobber.x, bobber.y, 60)) return;
  const t = game.elapsed || 0;
  // Ripples only when the bobber floats on water.
  if (tileAt(game.world, bobber.x, bobber.y) === T_SEA) {
    for (let i = 0; i < 2; i++) {
      const ph = (t * 0.7 + i * 0.5) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${(0.5 * (1 - ph)).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(bobber.x, bobber.y, 5 + ph * 14, 3 + ph * 6, 0, 0, TAU);
      ctx.stroke();
    }
  }
  // Line from the fisherman's hands to the bobber.
  ctx.strokeStyle = 'rgba(240,240,220,0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(game.player.x, game.player.y - 6);
  ctx.lineTo(bobber.x, bobber.y);
  ctx.stroke();
  // The bobber: red top, white bottom.
  ctx.fillStyle = '#e23b3b';
  ctx.beginPath();
  ctx.arc(bobber.x, bobber.y, 5, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = COLORS.white;
  ctx.beginPath();
  ctx.arc(bobber.x, bobber.y, 5, 0, Math.PI);
  ctx.fill();
}

/** Soft dark cloud shadows drifting over the ground. */
function drawCloudShadows(ctx, game, view) {
  const w = game.weather;
  if (!w || w.enabled === false || !w.clouds) return;
  for (const c of w.clouds) {
    if (!onScreen(view, c.x, c.y, c.rx + 40)) continue;
    ctx.fillStyle = 'rgba(20,40,80,0.10)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,40,80,0.06)';
    ctx.beginPath();
    ctx.ellipse(c.x - c.rx * 0.4, c.y + c.ry * 0.3, c.rx * 0.6, c.ry * 0.6, 0, 0, TAU);
    ctx.fill();
  }
}

/** Rain streaks in screen space, slanted by the wind. */
function drawRain(ctx, game, width, height) {
  const w = game.weather;
  if (!w || w.enabled === false || !w.rain || w.rain <= 0) return;
  const streaks = rainPositions(w, width, height);
  if (!streaks || streaks.length === 0) return;
  const wind = typeof w.windVector === 'function' ? w.windVector() : { x: 0, y: 0 };
  const slant = clamp(wind.x * 0.06, -0.6, 0.6);
  ctx.strokeStyle = `rgba(180,200,235,${(0.25 + 0.35 * w.rain).toFixed(3)})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const s of streaks) {
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - slant * s.len, s.y + s.len);
  }
  ctx.stroke();
}

/** A dark tint over everything when the sky turns grey. */
function drawSkyTint(ctx, game, width, height) {
  const w = game.weather;
  if (!w || w.enabled === false || !w.sky || w.sky <= 0) return;
  ctx.fillStyle = `rgba(8,16,48,${(w.sky * 0.38).toFixed(3)})`;
  ctx.fillRect(0, 0, width, height);
}

// ---------------------------------------------------------------- the four screens

export function drawWorld(ctx, game, view) {
  if (!game || !game.world) return;
  const v = view || {
    x: game.camX || 0,
    y: game.camY || 0,
    w: 1280,
    h: 480,
  };
  ctx.save();
  ctx.translate(-v.x, -v.y);
  drawTiles(ctx, game, v);
  drawRoute(ctx, game, v);
  drawShells(ctx, game, v);
  drawBuoys(ctx, game, v);
  drawMarket(ctx, game, v);
  drawHouses(ctx, game, v);
  drawLighthouse(ctx, game, v);
  drawKeeper(ctx, game, v);
  drawPalms(ctx, game, v);
  drawRocks(ctx, game, v);
  drawTufts(ctx, game, v);
  drawBoat(ctx, game, v);
  drawPlayer(ctx, game, v);
  drawBobber(ctx, game, v);
  drawCloudShadows(ctx, game, v);
  ctx.restore();
  drawRain(ctx, game, v.w, v.h);
  drawSkyTint(ctx, game, v.w, v.h);
}

/** A small panel chip with a label and a wind-direction arrow. */
function drawWeatherChip(ctx, game, x, y, w) {
  const weather = game.weather;
  if (!weather || weather.enabled === false) return;
  const label = typeof weather.label === 'function' ? weather.label() : weather.type || '';
  const wind = typeof weather.windVector === 'function' ? weather.windVector() : { x: 0, y: 0 };
  ctx.fillStyle = 'rgba(8,20,40,0.6)';
  rr(ctx, x, y, w, 30, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, label, x + 10, y + 20, 'bold 14px sans-serif', COLORS.white);
  // Wind arrow: points where the wind blows.
  const ax = x + w - 34;
  const ay = y + 15;
  const ang = Math.atan2(wind.y, wind.x);
  const speed = Math.round(Math.hypot(wind.x, wind.y));
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(ang);
  ctx.strokeStyle = COLORS.white;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(8, 0);
  ctx.lineTo(3, -4);
  ctx.moveTo(8, 0);
  ctx.lineTo(3, 4);
  ctx.stroke();
  ctx.restore();
  text(ctx, `${speed}`, x + w - 20, y + 20, '12px sans-serif', 'rgba(255,255,255,0.85)');
  if (weather.rain > 0) {
    ctx.strokeStyle = 'rgba(160,190,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + w - 52, y + 10);
    ctx.lineTo(x + w - 54, y + 16);
    ctx.moveTo(x + w - 47, y + 10);
    ctx.lineTo(x + w - 49, y + 16);
    ctx.stroke();
  }
}

/** The minimap: the whole island, the sailing route, and the key places. */
function drawMinimap(ctx, game, x, y, w, h, viewW, viewH) {
  const world = game.world;
  const sx = w / WORLD_W;
  const sy = h / WORLD_H;
  ctx.fillStyle = COLORS.seaDeep;
  ctx.fillRect(x, y, w, h);
  for (let row = 0; row < WORLD_ROWS; row++) {
    for (let col = 0; col < WORLD_COLS; col++) {
      const kind = world.tiles[row][col];
      if (kind === T_SEA) continue;
      ctx.fillStyle =
        kind === T_SAND ? COLORS.sand : kind === T_GRASS ? COLORS.grass : COLORS.wood;
      ctx.fillRect(x + col * TILE * sx, y + row * TILE * sy, TILE * sx + 0.5, TILE * sy + 0.5);
    }
  }
  // Sailing route.
  const route = world.route;
  if (route && route.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(x + route[0].x * sx, y + route[0].y * sy);
    for (let i = 1; i < route.length; i++) {
      ctx.lineTo(x + route[i].x * sx, y + route[i].y * sy);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Lighthouse and market markers.
  if (world.lighthouse) {
    ctx.fillStyle = '#ffd32a';
    circ(ctx, x + world.lighthouse.x * sx, y + world.lighthouse.y * sy, 4);
    ctx.fill();
    ctx.strokeStyle = COLORS.white;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (world.market) {
    ctx.fillStyle = COLORS.roofRed;
    circ(ctx, x + world.market.x * sx, y + world.market.y * sy, 4);
    ctx.fill();
    ctx.strokeStyle = COLORS.white;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // The player, and the camera rectangle.
  if (game.player) {
    ctx.fillStyle = COLORS.white;
    circ(ctx, x + game.player.x * sx, y + game.player.y * sy, 3.5);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (game.camX !== undefined && game.camY !== undefined) {
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + game.camX * sx, y + game.camY * sy, viewW * sx, viewH * sy);
  }
  // Frame.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
}

export function drawHud(ctx, game, width, height) {
  const objective = OBJECTIVES[clamp(game.objective || 0, 0, OBJECTIVES.length - 1)] || '';
  const clockText = typeof game.clock === 'function' ? game.clock() : '';
  const prompt = typeof game.prompt === 'string' ? game.prompt : '';

  // Top-left task panel.
  ctx.fillStyle = 'rgba(8,20,40,0.6)';
  rr(ctx, 12, 12, 430, 64, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, `Tugas ${game.objective + 1}/8`, 24, 32, 'bold 11px sans-serif', '#ffd32a');
  text(ctx, objective, 24, 52, 'bold 15px sans-serif', COLORS.white);
  text(
    ctx,
    `Ikan ${game.fish}/${FISH_TARGET}    Kerang ${game.shells}/${SHELL_TARGET}    Skor ${game.score}`,
    24,
    68,
    '13px sans-serif',
    'rgba(255,255,255,0.9)',
  );

  // Day clock, next to the task panel.
  ctx.fillStyle = 'rgba(8,20,40,0.6)';
  rr(ctx, 454, 12, 92, 30, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.stroke();
  text(ctx, clockText, 500, 32, 'bold 14px sans-serif', COLORS.white, 'center');

  // Minimap top-right, weather chip under it.
  const mw = 200;
  const mh = 125;
  const mx = width - mw - 12;
  drawMinimap(ctx, game, mx, 12, mw, mh, width, height);
  drawWeatherChip(ctx, game, mx, 12 + mh + 8, mw);

  // Weather-change banner, centred at the top.
  const notice = game.weather && typeof game.weather.notice === 'string' ? game.weather.notice : '';
  if (notice) {
    ctx.font = 'bold 15px sans-serif';
    const tw = ctx.measureText(notice).width;
    const bx = (width - tw) / 2 - 16;
    ctx.fillStyle = 'rgba(8,20,40,0.75)';
    rr(ctx, bx, height - 52, tw + 32, 34, 9);
    ctx.fill();
    ctx.strokeStyle = '#ffd32a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, notice, width / 2, height - 29, 'bold 15px sans-serif', '#ffd32a', 'center');
  }

  // Contextual prompt at the bottom centre, when the game offers one.
  if (prompt) {
    ctx.font = '14px sans-serif';
    const pw = ctx.measureText(prompt).width;
    ctx.fillStyle = 'rgba(8,20,40,0.6)';
    rr(ctx, (width - pw) / 2 - 12, height - 40, pw + 24, 28, 8);
    ctx.fill();
    text(ctx, prompt, width / 2, height - 21, '14px sans-serif', COLORS.white, 'center');
  }
}

let titleTick = 0;

export function drawTitle(ctx, game, width, height) {
  titleTick++;
  // Sky and sea.
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#7ec8f2');
  sky.addColorStop(0.55, '#bfe8f7');
  sky.addColorStop(0.56, '#2f8fc4');
  sky.addColorStop(1, '#1b6da0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  // Sun.
  ctx.fillStyle = '#fff3b0';
  circ(ctx, width - 140, 70, 34);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,243,176,0.35)';
  circ(ctx, width - 140, 70, 52);
  ctx.fill();
  // Gentle waves.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const wy = height * 0.62 + i * 26;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 16) {
      const yy = wy + Math.sin(x * 0.02 + titleTick * 0.05 + i) * 4;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // The island: sand ring, grass heart, a lighthouse and a palm.
  const ix = width / 2;
  const iy = height * 0.66;
  ctx.fillStyle = COLORS.sand;
  ctx.beginPath();
  ctx.ellipse(ix, iy, 300, 62, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COLORS.grass;
  ctx.beginPath();
  ctx.ellipse(ix, iy, 258, 46, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COLORS.roofRed;
  ctx.fillRect(ix - 150, iy - 58, 16, 52);
  ctx.fillStyle = COLORS.white;
  ctx.fillRect(ix - 150, iy - 44, 16, 12);
  ctx.fillStyle = COLORS.roofRed;
  ctx.beginPath();
  ctx.moveTo(ix - 154, iy - 58);
  ctx.lineTo(ix - 142, iy - 70);
  ctx.lineTo(ix - 130, iy - 58);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a6b46';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(ix + 170, iy - 6);
  ctx.quadraticCurveTo(ix + 178, iy - 30, ix + 190, iy - 38);
  ctx.stroke();
  ctx.strokeStyle = '#2f9e5f';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI / 2 + (i - 1.5) * 0.6;
    ctx.beginPath();
    ctx.moveTo(ix + 190, iy - 38);
    ctx.quadraticCurveTo(ix + 190 + Math.cos(a) * 12, iy - 38 + Math.sin(a) * 6 - 4, ix + 190 + Math.cos(a) * 22, iy - 38 + Math.sin(a) * 12 + 8);
    ctx.stroke();
  }
  // Title and subtitle.
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  text(ctx, 'PULAU NELAYAN', width / 2, 96, 'bold 64px sans-serif', COLORS.white, 'center');
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  text(ctx, 'Perahu, pancing, dan pasar ikan — sebuah pulau terbuka untuk dijelajahi', width / 2, 128, '18px sans-serif', '#eaf6ff', 'center');
  // How to play.
  const lines = [
    'WASD / klik — berjalan dan berlayar',
    'E — memancing di dekat pelampung',
    'Antar 3 ikan ke pasar, kumpulkan 5 kerang untuk akhir sejati',
  ];
  ctx.fillStyle = 'rgba(8,20,40,0.55)';
  rr(ctx, width / 2 - 260, 158, 520, 92, 12);
  ctx.fill();
  lines.forEach((line, i) => {
    text(ctx, line, width / 2, 186 + i * 26, '15px sans-serif', COLORS.white, 'center');
  });
  // Blinking start prompt.
  if (Math.floor(titleTick / 30) % 2 === 0) {
    text(ctx, 'TEKAN ENTER UNTUK MULAI', width / 2, height - 36, 'bold 20px sans-serif', '#ffd32a', 'center');
  }
}

let winTick = 0;

export function drawWin(ctx, game, width, height) {
  winTick++;
  const trueEnd = game.winKind === 'true';
  // Warm dusk backdrop.
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#0f2a4a');
  bg.addColorStop(0.6, '#1b6da0');
  bg.addColorStop(1, '#f2a65a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Confetti dots drifting down.
  const t = game.elapsed || 0;
  const cols = ['#ffd32a', '#f78fb3', '#7fc4e8', '#9dffb0', COLORS.white];
  for (let i = 0; i < 60; i++) {
    const h1 = hash2(i, 3);
    const h2 = hash2(i, 7);
    const cx = h1 * width;
    const cy = ((h2 * height + t * 24 * (0.5 + h1)) % height);
    ctx.fillStyle = cols[i % cols.length];
    ctx.globalAlpha = 0.7;
    ctx.fillRect(cx, cy, 5, 5);
  }
  ctx.globalAlpha = 1;
  // Headline.
  const head = trueEnd ? 'AKHIR SEJATI!' : 'TANGKAPAN SELESAI!';
  const sub = trueEnd
    ? 'Semua kerang sudah diantar — Pulau Nelayan benar-benar menjadi rumahmu.'
    : 'Tiga ikan sudah sampai di pasar — tapi lima kerang masih menunggu di pantai.';
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  text(ctx, head, width / 2, 130, 'bold 56px sans-serif', COLORS.white, 'center');
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  text(ctx, sub, width / 2, 168, '17px sans-serif', '#eaf6ff', 'center');
  // Score card.
  ctx.fillStyle = 'rgba(8,20,40,0.6)';
  rr(ctx, width / 2 - 190, 200, 380, 110, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const mins = Math.floor((game.elapsed || 0) / 60);
  const secs = Math.floor((game.elapsed || 0) % 60);
  const clock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  text(ctx, `Skor akhir: ${game.score}`, width / 2, 238, 'bold 22px sans-serif', '#ffd32a', 'center');
  text(
    ctx,
    `Ikan ${game.fish}/${FISH_TARGET}    Kerang ${game.shells}/${SHELL_TARGET}    Waktu ${clock}`,
    width / 2,
    272,
    '16px sans-serif',
    COLORS.white,
    'center',
  );
  if (Math.floor(winTick / 30) % 2 === 0) {
    text(ctx, 'TEKAN R UNTUK MAIN LAGI', width / 2, height - 44, 'bold 20px sans-serif', COLORS.white, 'center');
  }
}
