/**
 * Enemy AI configuration: per-type AI profile, spawn points, and stats registry.
 * AI profiles map to PRD §5.3.3; spawn points to PRD §3.2.4.
 */

import { CELL_SIZE, FLASHING_INDICES, GRID_ROWS } from "@/core/Constants";
import { EnemyType } from "@/core/Types";
import { ENEMY_TYPE_STATS, type EnemyStats } from "@/entities/EnemyTank";

/** Where the AI prefers to head. */
export type TargetPriority = "nearest" | "base";

/** When the AI is allowed to pull the trigger. */
export type FireCondition = "always" | "lineOfSight";

/** Behaviour knobs for one enemy type. */
export interface AIProfile {
  targetPriority: TargetPriority;
  /** Probability of moving toward target vs. picking a random direction. */
  targetBias: number;
  fireCondition: FireCondition;
}

export const AI_PROFILES: Readonly<Record<EnemyType, AIProfile>> = {
  [EnemyType.BASIC]: {
    targetPriority: "nearest",
    targetBias: 0.8,
    fireCondition: "always",
  },
  [EnemyType.FAST]: {
    targetPriority: "base",
    targetBias: 0.5,
    fireCondition: "always",
  },
  [EnemyType.POWER]: {
    targetPriority: "base",
    targetBias: 0.5,
    fireCondition: "always",
  },
  [EnemyType.ARMOR]: {
    targetPriority: "nearest",
    targetBias: 0.5,
    fireCondition: "lineOfSight",
  },
} as const;

/** Minimum frames between forced random turns (3s at 60fps). */
export const RANDOM_TURN_MIN_FRAMES = 180;

/** Maximum frames between forced random turns (6s at 60fps). */
export const RANDOM_TURN_MAX_FRAMES = 360;

/** Grid coordinates of the three enemy spawn cells (top row). */
export const SPAWN_GRID_POINTS = [
  { col: 0, row: 0 },
  { col: 6, row: 0 },
  { col: 12, row: 0 },
] as const;

/** Pixel-center coordinates derived from SPAWN_GRID_POINTS. */
export const SPAWN_POINTS: ReadonlyArray<{ x: number; y: number }> = SPAWN_GRID_POINTS.map(
  ({ col, row }) => ({
    x: col * CELL_SIZE + CELL_SIZE / 2,
    y: row * CELL_SIZE + CELL_SIZE / 2,
  }),
);

/** Center pixel coordinates of the base eagle (row 12, between cols 6-7). */
export const BASE_TARGET_POSITION = {
  x: 6 * CELL_SIZE + CELL_SIZE,
  y: GRID_ROWS * CELL_SIZE + CELL_SIZE / 2,
} as const;

/** Spawn-order indices (1-based) that carry a bonus drop. */
export const FLASHING_SPAWN_INDICES = FLASHING_INDICES;

/** True if the given 1-based spawn order is a flashing bonus-carrier. */
export function isFlashingSpawn(spawnOrder: number): boolean {
  return (FLASHING_SPAWN_INDICES as readonly number[]).includes(spawnOrder);
}

/** Registry: stats and AI profile for one enemy type. */
export interface EnemyTypeDefinition {
  type: EnemyType;
  stats: EnemyStats;
  ai: AIProfile;
}

export const ENEMY_REGISTRY: Readonly<Record<EnemyType, EnemyTypeDefinition>> = {
  [EnemyType.BASIC]: {
    type: EnemyType.BASIC,
    stats: ENEMY_TYPE_STATS[EnemyType.BASIC],
    ai: AI_PROFILES[EnemyType.BASIC],
  },
  [EnemyType.FAST]: {
    type: EnemyType.FAST,
    stats: ENEMY_TYPE_STATS[EnemyType.FAST],
    ai: AI_PROFILES[EnemyType.FAST],
  },
  [EnemyType.POWER]: {
    type: EnemyType.POWER,
    stats: ENEMY_TYPE_STATS[EnemyType.POWER],
    ai: AI_PROFILES[EnemyType.POWER],
  },
  [EnemyType.ARMOR]: {
    type: EnemyType.ARMOR,
    stats: ENEMY_TYPE_STATS[EnemyType.ARMOR],
    ai: AI_PROFILES[EnemyType.ARMOR],
  },
} as const;
