/**
 * Game-wide constants for Tank Reforged.
 * No Phaser dependency — pure data contracts.
 */

/** Number of columns in the game grid. */
export const GRID_COLS = 13;

/** Number of data rows in the game grid (row 12 is the fixed base row, not stored in level data). */
export const GRID_ROWS = 12;

/** Base cell size in pixels (16×16). Each cell contains 4 subcells of 8×8. */
export const CELL_SIZE = 16;

/** Subcell size in pixels (8×8). A full brick block is 4 subcells. */
export const SUBCELL_SIZE = 8;

/** Game playfield width in pixels (GRID_COLS × CELL_SIZE × 4 scale = 832). */
export const GAME_WIDTH = 832;

/** Game playfield height in pixels (13 rows × CELL_SIZE × 4 scale = 832). */
export const GAME_HEIGHT = 832;

/** Height of the HUD bar above the playfield. */
export const HUD_HEIGHT = 48;

/** Total enemies per level. */
export const TOTAL_ENEMIES = 20;

/** Maximum enemies simultaneously on screen. */
export const MAX_ENEMIES_ON_SCREEN = 4;

/** Spawn orders that produce a flashing (bonus-dropping) enemy tank. */
export const FLASHING_INDICES = [4, 11, 18] as const;

/** Score threshold at which the player earns an extra life. */
export const EXTRA_LIFE_SCORE = 20_000;

/** Points awarded for collecting any bonus item. */
export const BONUS_PICKUP_POINTS = 500;

// ---------------------------------------------------------------------------
// Power-up durations (milliseconds)
// ---------------------------------------------------------------------------

/** Helmet bonus invincibility duration. */
export const SHIELD_DURATION = 10_000;

/** Clock bonus freeze duration. */
export const FREEZE_DURATION = 8_000;

/** Shovel bonus base fortification duration. */
export const SHOVEL_DURATION = 15_000;

/** How long a bonus item stays on screen before expiring (ms). */
export const BONUS_EXPIRY_DURATION = 10_000;

/** Number of predefined bonus spawn positions on the map. */
export const BONUS_SPAWN_POSITIONS = 16;
