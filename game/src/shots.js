// Pulau Nelayan — staged screenshot scenes (?shot=start|walk|sail|fish).
// Each scene plays the real rules forward from a fresh world for a fixed
// number of steps, steered by a simple autopilot (drive toward a waypoint,
// board when close, cast when a bite comes), so the frame is what a short
// game really looks like — and the same seed always gives the same frame.
import { TILE } from './config.js';
import { dist } from './world.js';

const STEP = 1 / 30;

function blankInput() {
  return { held: { up: false, down: false, left: false, right: false }, interact: false, fish: false, anyKey: false, restart: false, weather: false, click: null };
}

function idle(game, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) game.step(STEP, blankInput());
}

function startPlaying(game) {
  const input = blankInput();
  input.anyKey = true;
  game.step(STEP, input);
}

// Steer (on foot or by boat) toward a world point until close or out of time.
function driveTo(game, tx, ty, maxSeconds) {
  const limit = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < limit; i += 1) {
    game.clickTarget = { x: tx, y: ty };
    game.step(STEP, blankInput());
    if (dist(game.player.x, game.player.y, tx, ty) < 30) return true;
  }
  return false;
}

function boardBoat(game) {
  for (let i = 0; i < 5 / STEP; i += 1) {
    const input = blankInput();
    input.interact = true;
    game.step(STEP, input);
    if (game.mode === 'boat') return true;
  }
  return false;
}

function sailRoute(game) {
  const route = game.world.route;
  for (let i = 1; i < route.length; i += 1) driveTo(game, route[i].x, route[i].y, 30);
}

export function stageShot(name, game) {
  game.reset();
  if (name !== 'walk' && name !== 'sail' && name !== 'fish' && name !== 'win') {
    // Cover: frame the dock, the boat and the sailing route over open sea.
    game.camFocus = { x: 1600, y: 1250 };
    idle(game, 5);
    return { screen: 'title' };
  }
  startPlaying(game);
  const dock = game.world.dock;
  const boat = game.world.boat;
  // Stand on the dock planks right beside the moored boat.
  const besideBoat = { x: boat.x - 25, y: boat.y };
  if (name === 'win') {
    // Full playthrough (test-only scene, not one of the shipped shots):
    // walk, board, sail, catch 3 fish, sail back, deliver at the market,
    // then the second quest: collect 5 shells and deliver them to the
    // lighthouse keeper for the true ending.
    driveTo(game, besideBoat.x, besideBoat.y, 20);
    boardBoat(game);
    sailRoute(game);
    const spot = game.world.spots[0];
    driveTo(game, spot.x, spot.y, 20);
    catchFish(game, 3);
    driveTo(game, dock.x, dock.y - 40, 40);
    for (let i = 0; i < 5 / STEP && game.mode === 'boat'; i += 1) {
      const input = blankInput();
      input.interact = true;
      game.step(STEP, input);
    }
    driveTo(game, game.world.market.x, game.world.market.y, 20);
    for (let i = 0; i < 5 / STEP && game.objective < 6; i += 1) {
      const input = blankInput();
      input.interact = true;
      game.step(STEP, input);
    }
    for (const shell of game.world.shells) driveTo(game, shell.x, shell.y, 25);
    driveTo(game, game.world.keeper.x, game.world.keeper.y, 25);
    for (let i = 0; i < 5 / STEP && game.screen !== 'win'; i += 1) {
      const input = blankInput();
      input.interact = true;
      game.step(STEP, input);
    }
    idle(game, 1);
    return { screen: game.screen };
  }
  if (name === 'walk') {
    driveTo(game, game.world.market.x, game.world.market.y, 20);
    idle(game, 1);
    driveTo(game, besideBoat.x, besideBoat.y, 20);
    idle(game, 1);
    return { screen: 'play' };
  }
  // Sail and fish share the way out: walk to the dock, board, sail the route.
  driveTo(game, besideBoat.x, besideBoat.y, 20);
  boardBoat(game);
  if (name === 'sail') {
    driveTo(game, 42 * TILE, 24 * TILE, 30);
    idle(game, 1);
    return { screen: 'play' };
  }
  // Fish: sail on to the islet buoy, cast, and catch one fish.
  sailRoute(game);
  const spot = game.world.spots[0];
  driveTo(game, spot.x, spot.y, 20);
  catchFish(game, 1);
  idle(game, 1);
  return { screen: 'play' };
}

// Catch `n` fish at the nearest buoy (used by the fish shot and the
// full-playthrough win scene). Returns true when the catch is done.
function catchFish(game, n) {
  const target = game.fish + n;
  for (let i = 0; i < 120 / STEP && game.fish < target; i += 1) {
    const input = blankInput();
    if (game.fishing === null) input.fish = true;
    else if (game.fishing === 'bite') input.fish = true;
    game.step(STEP, input);
  }
  return game.fish >= target;
}
