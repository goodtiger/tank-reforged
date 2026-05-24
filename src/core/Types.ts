/**
 * Shared type definitions for Tank Reforged.
 * No Phaser dependency — pure data contracts.
 */

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

/** Tile types that can appear on the game grid. */
export enum TileType {
  EMPTY = "empty",
  BRICK = "brick",
  STEEL = "steel",
  WATER = "water",
  GRASS = "grass",
  ICE = "ice",
  BASE = "base",
}

/** Bonus items that can spawn on the field. */
export enum BonusType {
  STAR = "star",
  GRENADE = "grenade",
  CLOCK = "clock",
  HELMET = "helmet",
  SHOVEL = "shovel",
  TANK = "tank",
}

/** Enemy tank classifications. */
export enum EnemyType {
  BASIC = "basic",
  FAST = "fast",
  POWER = "power",
  ARMOR = "armor",
}

// ---------------------------------------------------------------------------
// Interfaces
// ---------------------------------------------------------------------------

/** Enemy composition entry for a level. */
export interface EnemyComposition {
  type: EnemyType;
  count: number;
}

/** Complete level data as defined by the product spec (§3.3.1). */
export interface LevelData {
  id: number;
  name: string;
  difficulty: number;
  grid: TileType[][];
  enemies: EnemyComposition[];
  music: string;
}

/** Persistent game state tracked across levels. */
export interface GameState {
  score: number;
  lives: number;
  stage: number;
  playerFireLevel: number;
  killsByType: Record<EnemyType, number>;
  highestScore: number;
}

/** Information emitted when an enemy tank spawns. */
export interface EnemySpawnInfo {
  type: EnemyType;
  x: number;
  y: number;
  isFlashing: boolean;
  spawnOrder: number;
}
