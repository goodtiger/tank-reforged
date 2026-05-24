/** Barrel export for all core modules. */

export {
  GRID_COLS,
  GRID_ROWS,
  CELL_SIZE,
  SUBCELL_SIZE,
  GAME_WIDTH,
  GAME_HEIGHT,
  HUD_HEIGHT,
  TOTAL_ENEMIES,
  MAX_ENEMIES_ON_SCREEN,
  FLASHING_INDICES,
  EXTRA_LIFE_SCORE,
  BONUS_PICKUP_POINTS,
} from "./Constants";

export {
  TileType,
  BonusType,
  EnemyType,
  type EnemyComposition,
  type LevelData,
  type GameState,
  type EnemySpawnInfo,
} from "./Types";

export { Direction, toVector, fromAngle, opposite } from "./Direction";

export { Grid } from "./Grid";

export * from "./Physics";

export { ObjectPool } from "./ObjectPool";
