export const TILE_SIZE = 32;
export const DT = 1 / 60;
export const SPEED = 96;
export const GRAVITY = 560;
export const MAX_FALL = 360;
export const PLAYER_WIDTH = 20;
export const PLAYER_HEIGHT = 26;
// Give the player time to recognize the warning and move clear before a rock drops.
// At 60 fixed steps per second this is a 1.5 second reaction window.
export const ROCK_WARNING_TICKS = 90;
