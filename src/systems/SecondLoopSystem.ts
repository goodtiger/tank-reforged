/**
 * SecondLoopSystem — unlocks stages 36-70 after level 35 is completed.
 *
 * Levels 36-70 reuse maps 1-35 but with harder enemy compositions:
 * - All use level-35 enemy config (max difficulty enemies)
 * - Faster spawn rate (spawnInterval * 0.5)
 * - Same grid layouts as the original levels
 */

import type { LevelData, EnemyComposition } from "@/core/Types";
import { loadLevelSync } from "@/levels";
import { EnemyType as EnemyTypeEnum } from "@/core/Types";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const FIRST_LOOP_MAX = 35;
const SECOND_LOOP_MAX = 70;

// Level-35 enemy config: all enemy types at max ratios
const SECOND_LOOP_ENEMIES: EnemyComposition[] = [
  { type: EnemyTypeEnum.BASIC, count: 4 },
  { type: EnemyTypeEnum.FAST, count: 6 },
  { type: EnemyTypeEnum.POWER, count: 5 },
  { type: EnemyTypeEnum.ARMOR, count: 5 },
];

// ---------------------------------------------------------------------------
// SecondLoopSystem
// ---------------------------------------------------------------------------

/**
 * Check if a level ID belongs to the second loop (36-70).
 */
export function isSecondLoop(levelId: number): boolean {
  return levelId > FIRST_LOOP_MAX && levelId <= SECOND_LOOP_MAX;
}

/**
 * Check if the second loop is unlocked (level 35 completed).
 */
export function isSecondLoopUnlocked(highestCompletedLevel: number): boolean {
  return highestCompletedLevel >= FIRST_LOOP_MAX;
}

/**
 * Get the base level ID (1-35) that a second-loop level (36-70) reuses.
 */
export function getBaseLevelId(levelId: number): number {
  if (!isSecondLoop(levelId)) return levelId;
  return ((levelId - 1) % FIRST_LOOP_MAX) + 1;
}

/**
 * Load level data for any level (1-70).
 * For levels 36-70, reuses the base level's grid with harder enemies.
 *
 * @throws {Error} if level ID is out of range
 */
export function loadLevelForStage(levelId: number): LevelData {
  if (levelId < 1 || levelId > SECOND_LOOP_MAX) {
    throw new Error(`Level ${levelId} out of range (1-${SECOND_LOOP_MAX})`);
  }

  if (!isSecondLoop(levelId)) {
    // First loop: load normal level
    return loadLevelSync(levelId);
  }

  // Second loop: reuse base level grid with harder enemies
  const baseLevelId = getBaseLevelId(levelId);
  const baseLevel = loadLevelSync(baseLevelId);

  return {
    ...baseLevel,
    id: levelId,
    name: `STAGE ${levelId.toString().padStart(2, "0")}`,
    difficulty: Math.min(10, baseLevel.difficulty + 3),
    enemies: [...SECOND_LOOP_ENEMIES],
    music: baseLevel.music,
  };
}

/**
 * Get the spawn interval multiplier for a level.
 * Second loop levels have 0.5x spawn interval (faster spawns).
 */
export function getSpawnIntervalMultiplier(levelId: number): number {
  return isSecondLoop(levelId) ? 0.5 : 1.0;
}

/**
 * Get the total number of available levels based on progress.
 */
export function getTotalAvailableLevels(highestCompletedLevel: number): number {
  if (highestCompletedLevel >= FIRST_LOOP_MAX) {
    return SECOND_LOOP_MAX;
  }
  return Math.min(highestCompletedLevel + 2, FIRST_LOOP_MAX);
}
