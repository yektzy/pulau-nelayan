// Pulau Nelayan — weather: a slow, deterministic cycle of sun, cloud,
// rain and storm that changes how the island looks and how it plays.
// Wind pushes the boat and bends the palms, rain slows walking and makes
// fish bite sooner, clouds drift overhead and shade the ground.
//
// The whole schedule is drawn from the game's seeded stream at reset, so
// the same seed always gives the same weather at the same game time —
// staged screenshots stay byte-identical between runs.
import { WORLD_W, WORLD_H, WIND_BOAT_DRIFT, RAIN_WALK_SLOW, RAIN_BITE_FASTER, RAIN_BITE_WINDOW_BONUS } from './config.js';
import { mulberry32, range } from './random.js';

// What each kind of weather means: rain intensity (0..1), wind strength
// (0..1, scaled to boat drift), how much the sky darkens, and its name.
export const WEATHER_TYPES = {
  clear: { label: 'Cerah', rain: 0, wind: 0.25, sky: 0 },
  cloudy: { label: 'Berawan', rain: 0, wind: 0.45, sky: 0.12 },
  rain: { label: 'Hujan', rain: 0.7, wind: 0.6, sky: 0.26 },
  storm: { label: 'Badai', rain: 1, wind: 1, sky: 0.38 },
};

const WEATHER_KEYS = Object.keys(WEATHER_TYPES);
const RAIN_DROPS = 110;
const CLOUDS = 6;

export function createWeather(seed) {
  const rng = mulberry32(seed);
  // A fixed-length programme of weather segments: the island starts clear,
  // then the sky turns over a few times. Durations are seeded, so the
  // programme is identical on every load of the same seed.
  const segments = [];
  let type = 'clear';
  for (let i = 0; i < 10; i += 1) {
    segments.push({ type, duration: range(rng, 25, 50), windAngle: rng() * Math.PI * 2 });
    // The next spell is never the same as the last one.
    let next = type;
    while (next === type) next = WEATHER_KEYS[Math.floor(rng() * WEATHER_KEYS.length)];
    type = next;
  }

  const clouds = [];
  for (let i = 0; i < CLOUDS; i += 1) {
    clouds.push({
      x: rng() * WORLD_W,
      y: rng() * WORLD_H,
      rx: range(rng, 120, 260),
      ry: range(rng, 50, 100),
      speed: range(rng, 6, 16),
    });
  }
  // Raindrops live in screen space (0..1 across the view) and fall as a
  // function of game time, so their position is deterministic too.
  const drops = [];
  for (let i = 0; i < RAIN_DROPS; i += 1) {
    drops.push({
      x: rng(),
      y: rng(),
      len: range(rng, 9, 18),
      fall: range(rng, 0.55, 0.95),
      drift: range(rng, -0.06, 0.06),
    });
  }

  const weather = {
    enabled: true,
    time: 0,
    segments,
    segIndex: 0,
    segTime: 0,
    type: 'clear',
    windAngle: segments[0].windAngle,
    wind: WEATHER_TYPES.clear.wind,
    rain: 0,
    sky: 0,
    clouds,
    drops,
    notice: null,
    noticeUntil: 0,
  };

  // Current wind as a vector, in px/s of boat drift at full strength.
  weather.windVector = () => {
    const s = weather.enabled ? weather.wind * WIND_BOAT_DRIFT : 0;
    return { x: Math.cos(weather.windAngle) * s, y: Math.sin(weather.windAngle) * s };
  };
  weather.label = () => (weather.enabled ? WEATHER_TYPES[weather.type].label : 'Cerah');
  weather.walkFactor = () => (weather.enabled ? 1 - RAIN_WALK_SLOW * weather.rain : 1);
  weather.castFactor = () => (weather.enabled ? 1 - RAIN_BITE_FASTER * weather.rain : 1);
  weather.biteBonus = () => (weather.enabled ? RAIN_BITE_WINDOW_BONUS * weather.rain : 0);

  weather.toggle = () => {
    weather.enabled = !weather.enabled;
    weather.notice = weather.enabled ? 'Cuaca: hidup' : 'Cuaca: mati — langit selalu cerah';
    weather.noticeUntil = weather.time + 3;
  };

  weather.update = (dt) => {
    weather.time += dt;
    if (!weather.enabled) {
      weather.rain += (0 - weather.rain) * Math.min(1, dt * 0.8);
      weather.wind += (WEATHER_TYPES.clear.wind - weather.wind) * Math.min(1, dt * 0.8);
      weather.sky += (0 - weather.sky) * Math.min(1, dt * 0.8);
      return;
    }
    weather.segTime += dt;
    const seg = weather.segments[weather.segIndex];
    if (weather.segTime >= seg.duration) {
      weather.segTime = 0;
      weather.segIndex = (weather.segIndex + 1) % weather.segments.length;
      const next = weather.segments[weather.segIndex];
      weather.type = next.type;
      weather.windAngle = next.windAngle;
      weather.notice = `Cuaca berubah: ${WEATHER_TYPES[next.type].label}`;
      weather.noticeUntil = weather.time + 4;
    }
    // Ease rain, wind and sky toward the current spell's values so a
    // change rolls in over a few seconds instead of snapping.
    const target = WEATHER_TYPES[weather.type];
    const k = Math.min(1, dt * 0.6);
    weather.rain += (target.rain - weather.rain) * k;
    weather.wind += (target.wind - weather.wind) * k;
    weather.sky += (target.sky - weather.sky) * k;
    // Clouds drift with the wind and wrap around the world.
    const wv = weather.windVector();
    for (const cloud of weather.clouds) {
      cloud.x += (wv.x * 0.9 + cloud.speed) * dt;
      cloud.y += wv.y * 0.4 * dt;
      if (cloud.x - cloud.rx > WORLD_W) cloud.x = -cloud.rx;
      if (cloud.x + cloud.rx < 0) cloud.x = WORLD_W + cloud.rx;
      if (cloud.y - cloud.ry > WORLD_H) cloud.y = -cloud.ry;
      if (cloud.y + cloud.ry < 0) cloud.y = WORLD_H + cloud.ry;
    }
  };

  return weather;
}

// Raindrop screen positions at a given moment: each drop falls steadily
// and is pushed sideways by the wind, wrapping around the view.
export function rainPositions(weather, w, h) {
  const out = [];
  const wv = weather.windVector();
  const slant = wv.x * 0.9;
  for (const drop of weather.drops) {
    const fx = (((drop.x + weather.time * (drop.drift + slant * 0.0012)) % 1) + 1) % 1;
    const fy = (((drop.y + weather.time * drop.fall * 0.55) % 1) + 1) % 1;
    out.push({ x: fx * w, y: fy * h, len: drop.len, slant });
  }
  return out;
}
