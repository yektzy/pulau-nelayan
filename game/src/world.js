// Pulau Nelayan — the world: one big island, a small islet, and the sea
// between them. Everything is generated from the fixed seed, so the same
// seed always builds the same island, dock, lighthouse, market and route.
import { TILE, WORLD_COLS, WORLD_ROWS, T_SEA, T_SAND, T_GRASS, T_DOCK, SEED } from './config.js';
import { mulberry32, range } from './random.js';

const tile = (col, row) => ({ col, row, x: col * TILE + TILE / 2, y: row * TILE + TILE / 2 });

function paintEllipse(tiles, cx, cy, rx, ry, wobble, rng) {
  for (let row = 0; row < WORLD_ROWS; row += 1) {
    for (let col = 0; col < WORLD_COLS; col += 1) {
      const dx = (col - cx) / rx;
      const dy = (row - cy) / ry;
      const d = Math.sqrt(dx * dx + dy * dy);
      const edge = 1 + (rng() - 0.5) * wobble;
      if (d < edge * 0.86) tiles[row][col] = T_GRASS;
      else if (d < edge) tiles[row][col] = T_SAND;
    }
  }
}

export function createWorld(seed = SEED) {
  const rng = mulberry32(seed);
  const tiles = [];
  for (let row = 0; row < WORLD_ROWS; row += 1) tiles.push(new Array(WORLD_COLS).fill(T_SEA));

  // Main island (west) and the small islet (east).
  paintEllipse(tiles, 23, 19, 15, 11, 0.16, rng);
  paintEllipse(tiles, 52, 14, 5.5, 3.6, 0.14, rng);

  // The dock: wooden planks from the island's south shore out into the sea.
  const dockCol = 26;
  let dockEndRow = 0;
  for (let row = 0; row < WORLD_ROWS; row += 1) {
    if (tiles[row][dockCol] !== T_SEA) dockEndRow = row;
  }
  for (let row = dockEndRow; row <= dockEndRow + 4; row += 1) {
    tiles[row][dockCol] = T_DOCK;
    tiles[row][dockCol + 1] = T_DOCK;
  }
  const dock = { x: (dockCol + 1) * TILE, y: (dockEndRow + 4) * TILE + TILE / 2, endRow: dockEndRow + 4 };

  // Landmarks, all on land.
  const lighthouse = tile(23, 9);
  const market = tile(30, 27);
  const houses = [tile(18, 15), tile(20, 24), tile(31, 17), tile(15, 21)];
  const spawn = tile(28, 25);
  // The lighthouse keeper waits beside the lighthouse for the shells.
  const keeper = { x: lighthouse.x + 46, y: lighthouse.y + 36 };

  // Palm trees and rocks, scattered on grass and sand, clear of buildings.
  const blocked = (c, r) => {
    if (Math.abs(c - lighthouse.col) < 2 && Math.abs(r - lighthouse.row) < 2) return true;
    if (Math.abs(c - market.col) < 3 && Math.abs(r - market.row) < 2) return true;
    for (const h of houses) if (Math.abs(c - h.col) < 2 && Math.abs(r - h.row) < 2) return true;
    if (Math.abs(c - spawn.col) < 2 && Math.abs(r - spawn.row) < 2) return true;
    return false;
  };
  const palms = [];
  const rocks = [];
  const tufts = [];
  for (let tries = 0; tries < 900 && palms.length < 30; tries += 1) {
    const c = Math.floor(rng() * WORLD_COLS);
    const r = Math.floor(rng() * WORLD_ROWS);
    if (tiles[r][c] === T_GRASS && !blocked(c, r)) palms.push({ x: c * TILE + range(rng, 8, 32), y: r * TILE + range(rng, 8, 32), lean: range(rng, -0.2, 0.2) });
  }
  for (let tries = 0; tries < 400 && rocks.length < 12; tries += 1) {
    const c = Math.floor(rng() * WORLD_COLS);
    const r = Math.floor(rng() * WORLD_ROWS);
    if (tiles[r][c] === T_SAND && !blocked(c, r)) rocks.push({ x: c * TILE + range(rng, 8, 32), y: r * TILE + range(rng, 8, 32), s: range(rng, 6, 13) });
  }
  for (let tries = 0; tries < 1200 && tufts.length < 160; tries += 1) {
    const c = Math.floor(rng() * WORLD_COLS);
    const r = Math.floor(rng() * WORLD_ROWS);
    if (tiles[r][c] === T_GRASS && !blocked(c, r)) tufts.push({ x: c * TILE + range(rng, 4, 36), y: r * TILE + range(rng, 4, 36), flower: rng() < 0.18 });
  }

  // Five shells for the second quest, scattered on the main island's
  // beaches (west of the sea, so they are all reachable on foot) and kept
  // clear of the spawn, the market and each other.
  const shells = [];
  for (let tries = 0; tries < 600 && shells.length < 5; tries += 1) {
    const c = 6 + Math.floor(rng() * 32);
    const r = Math.floor(rng() * WORLD_ROWS);
    if (tiles[r][c] !== T_SAND) continue;
    const x = c * TILE + range(rng, 8, 32);
    const y = r * TILE + range(rng, 8, 32);
    if (dist(x, y, spawn.x, spawn.y) < 120) continue;
    if (dist(x, y, market.x, market.y) < 120) continue;
    if (dist(x, y, dock.x, dock.y) < 100) continue;
    if (shells.some((s) => dist(x, y, s.x, s.y) < 140)) continue;
    if (rocks.some((rk) => dist(x, y, rk.x, rk.y) < 40)) continue;
    shells.push({ x, y, taken: false, hue: rng() });
  }

  // Fishing buoys: two by the islet, one off the main island's south shore.
  const spots = [tile(47, 18), tile(57, 18), tile(31, 34)].map((t) => ({ x: t.x, y: t.y }));

  // The boat route: dotted line from the dock end to the islet's west shore.
  const route = [
    { x: dock.x, y: dock.y },
    { x: 34 * TILE, y: 30 * TILE },
    { x: 42 * TILE, y: 24 * TILE },
    { x: 47 * TILE, y: 18 * TILE },
  ];

  const boat = { x: dock.x + TILE, y: dock.y - 6, angle: 0 };
  return { tiles, dock, lighthouse, keeper, market, houses, palms, rocks, tufts, shells, spots, route, boat, spawn };
}

export function tileAt(world, px, py) {
  const col = Math.floor(px / TILE);
  const row = Math.floor(py / TILE);
  if (col < 0 || col >= WORLD_COLS || row < 0 || row >= WORLD_ROWS) return T_SEA;
  return world.tiles[row][col];
}

export function isWalkable(world, px, py) {
  const t = tileAt(world, px, py);
  return t === T_GRASS || t === T_SAND || t === T_DOCK;
}

export function isSailable(world, px, py) {
  const t = tileAt(world, px, py);
  return t === T_SEA || t === T_DOCK;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
