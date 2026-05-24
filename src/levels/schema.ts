import { z } from "zod";

// ---------------------------------------------------------------------------
// Enum schemas
// ---------------------------------------------------------------------------

export const TileTypeSchema = z.enum([
  "empty",
  "brick",
  "steel",
  "water",
  "grass",
  "ice",
  "base",
]);

export const EnemyTypeSchema = z.enum(["basic", "fast", "power", "armor"]);

// ---------------------------------------------------------------------------
// Sub-schemas
// ---------------------------------------------------------------------------

export const EnemyCompositionSchema = z.object({
  type: EnemyTypeSchema,
  count: z.number().int().positive(),
});

export const LevelDataSchema = z.object({
  id: z.number().int().nonnegative(),
  name: z.string().min(1),
  difficulty: z.number().int().min(1).max(10),
  grid: z.array(z.array(TileTypeSchema)).min(1),
  enemies: z.array(EnemyCompositionSchema).min(1),
  music: z.string().min(1),
});

export type LevelDataInput = z.input<typeof LevelDataSchema>;
export type LevelDataParsed = z.output<typeof LevelDataSchema>;

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const GRID_ROWS = 12;
export const GRID_COLS = 13;
export const TOTAL_ENEMY_COUNT = 20;

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

import type { LevelData } from "@/core/Types";

/**
 * Validates raw level data against the schema and additional invariants:
 * - Grid must be exactly 12 rows x 13 cols
 * - Enemy counts must sum to exactly 20
 *
 * @throws {Error} with detailed message on validation failure.
 * @returns The parsed and type-narrowed LevelData on success.
 */
export function validateLevel(data: unknown): LevelData {
  // Step 1: Zod schema validation
  const result = LevelDataSchema.safeParse(data);
  if (!result.success) {
    const issues = result.error.errors
      .map((e) => `${e.path.join(".")}: ${e.message}`)
      .join("; ");
    throw new Error(`Level schema validation failed: ${issues}`);
  }

  const parsed = result.data;

  // Step 2: Grid dimension validation
  if (parsed.grid.length !== GRID_ROWS) {
    throw new Error(
      `Grid must have exactly ${GRID_ROWS} rows, got ${parsed.grid.length}`,
    );
  }

  for (let row = 0; row < parsed.grid.length; row++) {
    if (parsed.grid[row].length !== GRID_COLS) {
      throw new Error(
        `Grid row ${row} must have exactly ${GRID_COLS} columns, got ${parsed.grid[row].length}`,
      );
    }
  }

  // Step 3: Enemy count validation
  const totalEnemies = parsed.enemies.reduce(
    (sum, e) => sum + e.count,
    0,
  );
  if (totalEnemies !== TOTAL_ENEMY_COUNT) {
    throw new Error(
      `Enemy counts must sum to exactly ${TOTAL_ENEMY_COUNT}, got ${totalEnemies}`,
    );
  }

  return parsed as LevelData;
}
