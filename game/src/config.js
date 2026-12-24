// Pulau Nelayan — shared constants: world size, speeds, colours, objectives.
export const TILE = 40;
export const WORLD_COLS = 64;
export const WORLD_ROWS = 40;
export const WORLD_W = WORLD_COLS * TILE;
export const WORLD_H = WORLD_ROWS * TILE;
export const SEED = 20261224;

export const WALK_SPEED = 175;
export const BOAT_SPEED = 235;
export const BOAT_ACCEL = 420;
export const PLAYER_RADIUS = 14;

export const FISH_TARGET = 3;
export const BITE_WINDOW = 1.2;

// Second quest: shells on the beaches for the lighthouse keeper.
export const SHELL_TARGET = 5;
export const SHELL_SCORE = 50;
export const SHELL_DELIVERY_BONUS = 400;

// Weather gameplay: rain slows walking and makes fish bite sooner.
export const RAIN_WALK_SLOW = 0.12;
export const RAIN_BITE_FASTER = 0.45;
export const RAIN_BITE_WINDOW_BONUS = 0.4;
export const WIND_BOAT_DRIFT = 30;

// Tile kinds.
export const T_SEA = 0;
export const T_SAND = 1;
export const T_GRASS = 2;
export const T_DOCK = 3;

export const OBJECTIVES = [
  'Walk to the dock',
  'Board the boat — press E',
  'Sail to the islet — follow the dotted route',
  'Fish! Press SPACE at a buoy',
  'Sail back to the dock',
  'Deliver the catch at the market — press E',
  'Collect 5 shells on the beaches',
  'Deliver the shells to the lighthouse keeper — press E',
];

export const COLORS = {
  seaDeep: '#14608f',
  sea: '#1b7fb8',
  seaLight: '#2b9fd8',
  sand: '#e8d29a',
  sandDark: '#d9bf7f',
  grass: '#5da24a',
  grassDark: '#4c8a3d',
  grassLight: '#6fb457',
  wood: '#8a6134',
  woodDark: '#6e4c26',
  roofRed: '#c0392b',
  roofBlue: '#2e6fb0',
  wallCream: '#f2e3c2',
  white: '#f8f6ef',
};
