import type { LevelData } from "@/core/Types";
import { validateLevel } from "./schema";

// ---------------------------------------------------------------------------
// Static imports for all level JSON files.
// Vite resolves JSON modules automatically with resolveJsonModule: true.
// ---------------------------------------------------------------------------

import level01 from "./level-01.json";
import level02 from "./level-02.json";
import level03 from "./level-03.json";
import level04 from "./level-04.json";
import level05 from "./level-05.json";
import level06 from "./level-06.json";
import level07 from "./level-07.json";
import level08 from "./level-08.json";
import level09 from "./level-09.json";
import level10 from "./level-10.json";
import level11 from "./level-11.json";
import level12 from "./level-12.json";
import level13 from "./level-13.json";
import level14 from "./level-14.json";
import level15 from "./level-15.json";
import level16 from "./level-16.json";
import level17 from "./level-17.json";
import level18 from "./level-18.json";
import level19 from "./level-19.json";
import level20 from "./level-20.json";
import level21 from "./level-21.json";
import level22 from "./level-22.json";
import level23 from "./level-23.json";
import level24 from "./level-24.json";
import level25 from "./level-25.json";
import level26 from "./level-26.json";
import level27 from "./level-27.json";
import level28 from "./level-28.json";
import level29 from "./level-29.json";
import level30 from "./level-30.json";
import level31 from "./level-31.json";
import level32 from "./level-32.json";
import level33 from "./level-33.json";
import level34 from "./level-34.json";
import level35 from "./level-35.json";

const LEVELS: Record<number, LevelData> = {
  1: level01 as LevelData,
  2: level02 as LevelData,
  3: level03 as LevelData,
  4: level04 as LevelData,
  5: level05 as LevelData,
  6: level06 as LevelData,
  7: level07 as LevelData,
  8: level08 as LevelData,
  9: level09 as LevelData,
  10: level10 as LevelData,
  11: level11 as LevelData,
  12: level12 as LevelData,
  13: level13 as LevelData,
  14: level14 as LevelData,
  15: level15 as LevelData,
  16: level16 as LevelData,
  17: level17 as LevelData,
  18: level18 as LevelData,
  19: level19 as LevelData,
  20: level20 as LevelData,
  21: level21 as LevelData,
  22: level22 as LevelData,
  23: level23 as LevelData,
  24: level24 as LevelData,
  25: level25 as LevelData,
  26: level26 as LevelData,
  27: level27 as LevelData,
  28: level28 as LevelData,
  29: level29 as LevelData,
  30: level30 as LevelData,
  31: level31 as LevelData,
  32: level32 as LevelData,
  33: level33 as LevelData,
  34: level34 as LevelData,
  35: level35 as LevelData,
};

/**
 * Loads level data asynchronously by ID.
 *
 * @param id - Level number (1-based)
 * @returns Validated LevelData
 * @throws {Error} If level ID not found or validation fails
 */
export async function loadLevel(id: number): Promise<LevelData> {
  const data = LEVELS[id];
  if (!data) {
    throw new Error(`Level ${id} not found`);
  }
  return validateLevel(data);
}

/**
 * Loads level data synchronously by ID.
 *
 * @param id - Level number (1-based)
 * @returns Validated LevelData
 * @throws {Error} If level ID not found or validation fails
 */
export function loadLevelSync(id: number): LevelData {
  const data = LEVELS[id];
  if (!data) {
    throw new Error(`Level ${id} not found`);
  }
  return validateLevel(data);
}

/**
 * Returns all available level IDs.
 */
export function getAllLevelIds(): number[] {
  return Object.keys(LEVELS)
    .map(Number)
    .sort((a, b) => a - b);
}

/**
 * Validates all loaded levels against the schema.
 * Throws on first validation failure.
 */
export function validateAllLevels(): void {
  for (const id of getAllLevelIds()) {
    validateLevel(LEVELS[id]);
  }
}
