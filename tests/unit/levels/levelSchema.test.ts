import { describe, expect, it } from "vitest";
import { EnemyCompositionSchema, LevelDataSchema, TileTypeSchema, GRID_ROWS, GRID_COLS, validateLevel } from "@/levels/schema";
import { loadLevel, loadLevelSync, getAllLevelIds, validateAllLevels } from "@/levels";

const validLevel = {
  id: 1,
  name: "Level 1",
  difficulty: 1,
  grid: [
    ["empty", "brick", "steel"],
    ["water", "grass", "ice"],
    ["empty", "base", "empty"],
  ],
  enemies: [
    { type: "basic", count: 18 },
    { type: "fast", count: 2 },
  ],
  music: "stage1.ogg",
};

describe("LevelDataSchema", () => {
  it("accepts a fully-populated valid level", () => {
    const result = LevelDataSchema.safeParse(validLevel);
    expect(result.success).toBe(true);
  });

  it("rejects negative id", () => {
    const result = LevelDataSchema.safeParse({ ...validLevel, id: -1 });
    expect(result.success).toBe(false);
  });

  it("rejects empty name", () => {
    const result = LevelDataSchema.safeParse({ ...validLevel, name: "" });
    expect(result.success).toBe(false);
  });

  it("rejects difficulty outside 1-10", () => {
    expect(LevelDataSchema.safeParse({ ...validLevel, difficulty: 0 }).success).toBe(false);
    expect(LevelDataSchema.safeParse({ ...validLevel, difficulty: 11 }).success).toBe(false);
  });

  it("rejects empty grid", () => {
    const result = LevelDataSchema.safeParse({ ...validLevel, grid: [] });
    expect(result.success).toBe(false);
  });

  it("rejects unknown tile types", () => {
    const result = LevelDataSchema.safeParse({
      ...validLevel,
      grid: [["lava"]],
    });
    expect(result.success).toBe(false);
  });

  it("rejects empty enemies array", () => {
    const result = LevelDataSchema.safeParse({ ...validLevel, enemies: [] });
    expect(result.success).toBe(false);
  });

  it("rejects enemy count of zero", () => {
    const result = LevelDataSchema.safeParse({
      ...validLevel,
      enemies: [{ type: "basic", count: 0 }],
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing music field", () => {
    const { music: _music, ...withoutMusic } = validLevel;
    const result = LevelDataSchema.safeParse(withoutMusic);
    expect(result.success).toBe(false);
  });
});

describe("TileTypeSchema", () => {
  it("accepts all defined tile types", () => {
    for (const tile of ["empty", "brick", "steel", "water", "grass", "ice", "base"]) {
      expect(TileTypeSchema.safeParse(tile).success).toBe(true);
    }
  });

  it("rejects unknown tile type", () => {
    expect(TileTypeSchema.safeParse("dirt").success).toBe(false);
  });
});

describe("EnemyCompositionSchema", () => {
  it("accepts valid composition", () => {
    expect(EnemyCompositionSchema.safeParse({ type: "armor", count: 4 }).success).toBe(true);
  });

  it("rejects non-integer count", () => {
    expect(EnemyCompositionSchema.safeParse({ type: "basic", count: 1.5 }).success).toBe(false);
  });

  it("rejects unknown enemy type", () => {
    expect(EnemyCompositionSchema.safeParse({ type: "boss", count: 1 }).success).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// validateLevel invariants (grid dimensions, enemy totals)
// ---------------------------------------------------------------------------

const makeFullGrid = (fill: string): string[][] =>
  Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(fill));

const makeValidLevel = (): Record<string, unknown> => ({
  id: 1,
  name: "Test Level",
  difficulty: 1,
  grid: makeFullGrid("empty"),
  enemies: [
    { type: "basic", count: 18 },
    { type: "fast", count: 2 },
  ],
  music: "default",
});

describe("validateLevel", () => {
  it("accepts a fully valid level with correct dimensions", () => {
    const result = validateLevel(makeValidLevel());
    expect(result).toBeDefined();
    expect(result.id).toBe(1);
  });

  it("rejects grid with wrong number of rows", () => {
    const level = makeValidLevel();
    level.grid = [["empty"]];
    expect(() => validateLevel(level)).toThrow(/rows/);
  });

  it("rejects grid with wrong number of columns", () => {
    const level = makeValidLevel();
    const badGrid = makeFullGrid("empty");
    badGrid[0] = Array(GRID_COLS + 1).fill("empty");
    level.grid = badGrid;
    expect(() => validateLevel(level)).toThrow(/columns/);
  });

  it("rejects enemy count != 20", () => {
    const level = makeValidLevel();
    level.enemies = [{ type: "basic", count: 10 }];
    expect(() => validateLevel(level)).toThrow(/sum to exactly 20/);
  });

  it("rejects enemy count > 20", () => {
    const level = makeValidLevel();
    level.enemies = [{ type: "basic", count: 21 }];
    expect(() => validateLevel(level)).toThrow(/sum to exactly 20/);
  });
});

// ---------------------------------------------------------------------------
// Level loading utilities
// ---------------------------------------------------------------------------

describe("loadLevel / loadLevelSync", () => {
  it("loads level 1", () => {
    const level = loadLevelSync(1);
    expect(level.id).toBe(1);
    expect(level.name).toBe("Classic Tutorial");
    expect(level.difficulty).toBe(1);
  });

  it("loads level 5", () => {
    const level = loadLevelSync(5);
    expect(level.id).toBe(5);
    expect(level.grid.length).toBe(GRID_ROWS);
    expect(level.grid[0].length).toBe(GRID_COLS);
  });

  it("throws for non-existent level", () => {
    expect(() => loadLevelSync(99)).toThrow(/not found/);
  });

  it("async loadLevel returns same data", async () => {
    const syncLevel = loadLevelSync(3);
    const asyncLevel = await loadLevel(3);
    expect(asyncLevel.id).toBe(syncLevel.id);
    expect(asyncLevel.name).toBe(syncLevel.name);
  });
});

describe("getAllLevelIds", () => {
  it("returns sorted IDs [1..35]", () => {
    const ids = getAllLevelIds();
    expect(ids).toEqual(Array.from({ length: 35 }, (_, i) => i + 1));
  });
});

describe("validateAllLevels", () => {
  it("passes for all 35 levels", () => {
    expect(() => validateAllLevels()).not.toThrow();
  });
});

describe("All level JSON files", () => {
  it.each(getAllLevelIds())("level %d has grid 12x13 and enemy count 20", (id) => {
    const level = loadLevelSync(id);
    expect(level.grid.length).toBe(12);
    expect(level.grid.every((row) => row.length === 13)).toBe(true);
    const totalEnemies = level.enemies.reduce((s, e) => s + e.count, 0);
    expect(totalEnemies).toBe(20);
  });
});
