// Pulau Nelayan — the game itself: state, rules, objectives and the loop.
// A fisherman walks his island, boards his boat at the dock, sails to the
// islet, catches three fish and delivers them to the fish market.
import { TILE, WORLD_W, WORLD_H, WALK_SPEED, BOAT_SPEED, BOAT_ACCEL, PLAYER_RADIUS, FISH_TARGET, SHELL_TARGET, SHELL_SCORE, SHELL_DELIVERY_BONUS, BITE_WINDOW, SEED, OBJECTIVES } from './config.js';
import { createWorld, isWalkable, isSailable, dist } from './world.js';
import { createWeather } from './weather.js';
import { mulberry32 } from './random.js';
import { drawWorld, drawHud, drawTitle, drawWin } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

function formatClock(elapsed) {
  const minutes = 360 + Math.floor(elapsed);
  const hh = String(Math.floor(minutes / 60) % 24).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function createGame() {
  const game = {
    world: null,
    rng: null,
    screen: 'title',
    mode: 'foot',
    player: { x: 0, y: 0, vx: 0, vy: 0 },
    clickTarget: null,
    walking: false,
    walkPhase: 0,
    facing: 1,
    fish: 0,
    shells: 0,
    winKind: 'fish',
    weather: null,
    objective: 0,
    elapsed: 0,
    time: 0,
    score: 0,
    fishing: null,
    castTimer: 0,
    biteTimer: 0,
    bobber: { x: 0, y: 0 },
    prompt: null,
  };

  game.reset = () => {
    game.world = createWorld(SEED);
    game.rng = mulberry32(SEED + 7);
    game.weather = createWeather(SEED + 11);
    game.screen = 'title';
    game.mode = 'foot';
    game.player.x = game.world.spawn.x;
    game.player.y = game.world.spawn.y;
    game.player.vx = 0;
    game.player.vy = 0;
    game.clickTarget = null;
    game.walking = false;
    game.walkPhase = 0;
    game.facing = 1;
    game.fish = 0;
    game.shells = 0;
    game.winKind = 'fish';
    game.objective = 0;
    game.elapsed = 0;
    game.time = 0;
    game.score = 0;
    game.fishing = null;
    game.castTimer = 0;
    game.biteTimer = 0;
    game.prompt = null;
    game.camFocus = null;
  };

  game.nearestSpot = () => {
    let best = null;
    let bestD = Infinity;
    for (const spot of game.world.spots) {
      const d = dist(game.player.x, game.player.y, spot.x, spot.y);
      if (d < bestD) {
        bestD = d;
        best = spot;
      }
    }
    return { spot: best, d: bestD };
  };

  game.tryMove = (nx, ny, radius, passable) => {
    const ok = (x, y) =>
      passable(game.world, x + radius, y) &&
      passable(game.world, x - radius, y) &&
      passable(game.world, x, y + radius) &&
      passable(game.world, x, y - radius);
    let movedX = game.player.x;
    let movedY = game.player.y;
    if (ok(nx, game.player.y)) movedX = nx;
    if (ok(movedX, ny)) movedY = ny;
    game.player.x = movedX;
    game.player.y = movedY;
  };

  game.step = (dt, input) => {
    game.time += dt;
    if (game.screen === 'title') {
      if (input.anyKey) {
        game.screen = 'play';
        game.audio?.unlock();
      }
      return;
    }
    if (game.screen === 'win') {
      if (input.restart) game.reset();
      return;
    }
    game.elapsed += dt;

    // Weather rolls on whether the player moves or not, and V turns the
    // whole system off (clear skies, no wind, no rain effects).
    game.weather.update(dt);
    if (input.weather) game.weather.toggle();

    // Steering: keys win over click-to-move.
    let dx = 0;
    let dy = 0;
    if (input.held.up) dy -= 1;
    if (input.held.down) dy += 1;
    if (input.held.left) dx -= 1;
    if (input.held.right) dx += 1;
    if (dx !== 0 || dy !== 0) {
      game.clickTarget = null;
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    } else if (game.clickTarget) {
      const tx = game.clickTarget.x - game.player.x;
      const ty = game.clickTarget.y - game.player.y;
      const d = Math.hypot(tx, ty);
      if (d < 8) {
        game.clickTarget = null;
      } else {
        dx = tx / d;
        dy = ty / d;
      }
    }
    if (input.click) {
      game.clickTarget = { x: input.click.x + game.camX, y: input.click.y + game.camY };
    }

    game.walking = dx !== 0 || dy !== 0;
    if (game.walking) {
      game.walkPhase += dt * 11;
      if (dx !== 0) game.facing = dx > 0 ? 1 : -1;
    }

    if (game.mode === 'foot') {
      // Rain makes the sand heavy underfoot.
      const speed = WALK_SPEED * game.weather.walkFactor();
      const nx = game.player.x + dx * speed * dt;
      const ny = game.player.y + dy * speed * dt;
      game.tryMove(nx, ny, PLAYER_RADIUS, isWalkable);
    } else {
      const targetVx = dx * BOAT_SPEED;
      const targetVy = dy * BOAT_SPEED;
      const k = Math.min(1, (BOAT_ACCEL / BOAT_SPEED) * dt);
      game.player.vx += (targetVx - game.player.vx) * k;
      game.player.vy += (targetVy - game.player.vy) * k;
      // Wind pushes the boat sideways; the sailor steers against it.
      const wv = game.weather.windVector();
      game.player.vx += wv.x * dt;
      game.player.vy += wv.y * dt;
      const nx = game.player.x + game.player.vx * dt;
      const ny = game.player.y + game.player.vy * dt;
      const beforeX = game.player.x;
      const beforeY = game.player.y;
      game.tryMove(nx, ny, 16, isSailable);
      if (game.player.x === beforeX) game.player.vx = 0;
      if (game.player.y === beforeY) game.player.vy = 0;
      game.world.boat.x = game.player.x;
      game.world.boat.y = game.player.y;
      const speed = Math.hypot(game.player.vx, game.player.vy);
      if (speed > 20) game.world.boat.angle = Math.atan2(game.player.vy, game.player.vx) - Math.PI / 2;
    }

    // Objectives and interactions.
    const dockD = dist(game.player.x, game.player.y, game.world.dock.x, game.world.dock.y);
    const marketD = dist(game.player.x, game.player.y, game.world.market.x, game.world.market.y);
    const boatD = dist(game.player.x, game.player.y, game.world.boat.x, game.world.boat.y);
    const { spot, d: spotD } = game.nearestSpot();
    game.prompt = null;

    if (game.objective === 0 && dockD < 110) game.objective = 1;
    if (game.mode === 'foot' && boatD < 58) {
      game.prompt = 'Tekan E untuk naik perahu';
      if (input.interact) {
        game.mode = 'boat';
        game.player.x = game.world.boat.x;
        game.player.y = game.world.boat.y;
        game.player.vx = 0;
        game.player.vy = 0;
        game.clickTarget = null;
        game.objective = 2;
        game.audio?.board();
      }
    } else if (game.mode === 'boat' && dockD < 80 && game.fish >= FISH_TARGET) {
      game.prompt = 'Tekan E untuk turun di dermaga';
      if (input.interact) {
        game.mode = 'foot';
        game.player.x = game.world.dock.x;
        game.player.y = game.world.dock.y - 50;
        game.player.vx = 0;
        game.player.vy = 0;
        game.clickTarget = null;
        game.objective = 5;
        game.audio?.splash();
      }
    } else if (game.mode === 'boat' && spotD < 75 && game.fish < FISH_TARGET) {
      if (game.fishing === null) {
        game.prompt = 'Tekan SPACE untuk memancing';
        if (input.fish) {
          game.fishing = 'waiting';
          // Rain stirs the water: fish bite sooner when it rains.
          game.castTimer = (2 + game.rng() * 2.5) * game.weather.castFactor();
          const a = Math.atan2(spot.y - game.player.y, spot.x - game.player.x);
          game.bobber.x = game.player.x + Math.cos(a) * 34;
          game.bobber.y = game.player.y + Math.sin(a) * 34;
          game.audio?.splash();
        }
      } else if (game.fishing === 'waiting') {
        game.prompt = 'Tunggu gigitannya…';
        game.castTimer -= dt;
        if (game.castTimer <= 0) {
          game.fishing = 'bite';
          game.biteTimer = BITE_WINDOW + game.weather.biteBonus();
          game.audio?.bite();
        }
      } else if (game.fishing === 'bite') {
        game.prompt = 'SPACE! Ikan menggigit!';
        game.biteTimer -= dt;
        if (input.fish) {
          game.fish += 1;
          game.score += 100;
          game.fishing = null;
          game.audio?.caught();
          if (game.fish >= FISH_TARGET) game.objective = 4;
        } else if (game.biteTimer <= 0) {
          game.fishing = null;
        }
      }
    }
    if (game.mode === 'boat' && game.objective === 2 && spotD < 190) game.objective = 3;
    if (game.mode === 'foot' && game.objective === 5 && game.fish >= FISH_TARGET && marketD < 75) {
      game.prompt = 'Tekan E untuk antar ikan ke pasar';
      if (input.interact) {
        game.score += 500 + Math.max(0, 300 - Math.floor(game.elapsed));
        // The catch is delivered — but the lighthouse keeper has a second
        // job: five shells from the beaches, for the true ending.
        game.objective = 6;
        game.weather.notice = 'Tugas baru: kumpulkan 5 kerang di pantai!';
        game.weather.noticeUntil = game.weather.time + 4;
        game.audio?.caught();
      }
    }
    // Second quest: pick shells up off the sand, then carry them to the
    // lighthouse keeper.
    if (game.mode === 'foot' && game.objective >= 6) {
      for (const shell of game.world.shells) {
        if (!shell.taken && dist(game.player.x, game.player.y, shell.x, shell.y) < 30) {
          shell.taken = true;
          game.shells += 1;
          game.score += SHELL_SCORE;
          game.audio?.caught();
          if (game.shells >= SHELL_TARGET) game.objective = 7;
          break;
        }
      }
    }
    const keeperD = dist(game.player.x, game.player.y, game.world.keeper.x, game.world.keeper.y);
    if (game.mode === 'foot' && game.objective === 7 && keeperD < 80) {
      game.prompt = 'Tekan E untuk serahkan kerang ke penjaga mercusuar';
      if (input.interact) {
        game.score += SHELL_DELIVERY_BONUS + Math.max(0, 300 - Math.floor(game.elapsed));
        game.winKind = 'true';
        game.screen = 'win';
        game.audio?.win();
      }
    }
  };

  game.clock = () => formatClock(game.elapsed);

  game.reset();
  return game;
}

function cameraFor(game, w, h) {
  // A staged shot may fix the camera on a vista instead of the player.
  const focus = game.camFocus || { x: game.player.x, y: game.player.y };
  const camX = w >= WORLD_W ? (WORLD_W - w) / 2 : Math.max(0, Math.min(WORLD_W - w, focus.x - w / 2));
  const camY = h >= WORLD_H ? (WORLD_H - h) / 2 : Math.max(0, Math.min(WORLD_H - h, focus.y - h / 2));
  return { x: camX, y: camY, w, h };
}

export function startGame() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const status = document.getElementById('status');
  const game = createGame();
  game.audio = createAudio();
  window.__game = game;
  const input = createInput(canvas);

  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  window.addEventListener('resize', resize);
  resize();

  // Staged screenshot scenes (?shot=start|walk|sail|fish) play the real
  // rules forward from a fresh world, so a screenshot is a frame of a
  // genuine game, not a mock-up.
  const shot = new URLSearchParams(window.location.search).get('shot');
  if (shot) {
    stageShot(shot, game);
    game.camX = cameraFor(game, canvas.width, canvas.height).x;
    game.camY = cameraFor(game, canvas.width, canvas.height).y;
    const view = cameraFor(game, canvas.width, canvas.height);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawWorld(ctx, game, view);
    if (game.screen === 'play') drawHud(ctx, game, canvas.width, canvas.height);
    if (game.screen === 'title') drawTitle(ctx, game, canvas.width, canvas.height);
    if (game.screen === 'win') drawWin(ctx, game, canvas.width, canvas.height);
    window.__shotReady = true;
    return game;
  }

  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const read = input.read();
    if (read.mute !== undefined && game.audio) game.audio.muted = read.mute;
    const view = cameraFor(game, canvas.width, canvas.height);
    game.camX = view.x;
    game.camY = view.y;
    game.step(dt, read);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawWorld(ctx, game, view);
    if (game.screen === 'play') drawHud(ctx, game, canvas.width, canvas.height);
    if (game.screen === 'title') drawTitle(ctx, game, canvas.width, canvas.height);
    if (game.screen === 'win') drawWin(ctx, game, canvas.width, canvas.height);
    if (status) {
      const line = game.screen === 'title'
        ? 'Pulau Nelayan. Tekan Enter untuk mulai.'
        : game.screen === 'win'
          ? (game.winKind === 'true' ? `Akhir sejati! Skor ${game.score}.` : `Tangkapan terkirim! Skor ${game.score}.`)
          : `Tugas: ${OBJECTIVES[game.objective]}. Ikan ${game.fish} dari ${FISH_TARGET}. Kerang ${game.shells} dari ${SHELL_TARGET}. Cuaca: ${game.weather.label()}.`;
      if (status.textContent !== line) status.textContent = line;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return game;
}

if (typeof document !== 'undefined') {
  startGame();
}
