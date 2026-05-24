import { describe, it, expect } from "vitest";
import { TileType, EnemyType, type LevelData } from "@/core/Types";
import { encodeLevel, decodeLevel } from "@/systems/LevelCodec";

function makeLevel(overrides: Partial<LevelData> = {}): LevelData {
  return {
    id: 1,
    name: "Test Level",
    difficulty: 3,
    grid: Array.from({ length: 12 }, () =>
      Array.from({ length: 13 }, () => TileType.EMPTY),
    ),
    enemies: [
      { type: EnemyType.BASIC, count: 18 },
      { type: EnemyType.FAST, count: 2 },
    ],
    music: "default",
    ...overrides,
  };
}

describe("LevelCodec", () => {
  describe("encodeLevel", () => {
    it("produces a base64 string", () => {
      const level = makeLevel();
      const code = encodeLevel(level);
      expect(code).toMatch(/^[A-Za-z0-9+/=]+$/);
    });

    it("produces deterministic output for same input", () => {
      const level = makeLevel();
      const code1 = encodeLevel(level);
      const code2 = encodeLevel(level);
      expect(code1).toBe(code2);
    });

    it("produces different output for different grids", () => {
      const level1 = makeLevel();
      const level2 = makeLevel({
        grid: Array.from({ length: 12 }, (_, row) =>
          Array.from({ length: 13 }, (_, col) =>
            row === 0 && col === 0 ? TileType.BRICK : TileType.EMPTY,
          ),
        ),
      });
      expect(encodeLevel(level1)).not.toBe(encodeLevel(level2));
    });
  });

  describe("decodeLevel", () => {
    it("decodes a valid code back to level data", () => {
      const level = makeLevel();
      const code = encodeLevel(level);
      const decoded = decodeLevel(code);

      expect(decoded.difficulty).toBe(level.difficulty);
      expect(decoded.music).toBe(level.music);
      expect(decoded.grid.length).toBe(12);
      expect(decoded.grid[0].length).toBe(13);
      expect(decoded.enemies.length).toBe(2);
    });

    it("roundtrip preserves grid data", () => {
      const grid = Array.from({ length: 12 }, (_, row) =>
        Array.from({ length: 13 }, (_, col) => {
          const types: TileType[] = [
            TileType.EMPTY,
            TileType.BRICK,
            TileType.STEEL,
            TileType.WATER,
            TileType.GRASS,
            TileType.ICE,
            TileType.BASE,
          ];
          return types[(row * 13 + col) % types.length];
        }),
      );

      const level = makeLevel({ grid });
      const code = encodeLevel(level);
      const decoded = decodeLevel(code);

      for (let row = 0; row < 12; row++) {
        for (let col = 0; col < 13; col++) {
          expect(decoded.grid[row][col]).toBe(grid[row][col]);
        }
      }
    });

    it("roundtrip preserves enemy composition", () => {
      const enemies = [
        { type: EnemyType.BASIC, count: 5 },
        { type: EnemyType.FAST, count: 4 },
        { type: EnemyType.POWER, count: 6 },
        { type: EnemyType.ARMOR, count: 5 },
      ];
      const level = makeLevel({ enemies });
      const code = encodeLevel(level);
      const decoded = decodeLevel(code);

      // Enemies are sorted by type during encoding
      const sortedDecoded = [...decoded.enemies].sort((a, b) =>
        a.type.localeCompare(b.type),
      );
      const sortedOriginal = [...enemies].sort((a, b) =>
        a.type.localeCompare(b.type),
      );

      expect(sortedDecoded).toEqual(sortedOriginal);
    });
  });

  describe("validation", () => {
    it("rejects non-base64 input", () => {
      expect(() => decodeLevel("not-valid-base64!@#")).toThrow(
        "Invalid level code",
      );
    });

    it("rejects invalid format", () => {
      const invalid = btoa("bad-format");
      expect(() => decodeLevel(invalid)).toThrow("Invalid level code");
    });

    it("rejects wrong version", () => {
      const invalid = btoa(unescape(encodeURIComponent("v2|A|music|eee...|B")));
      expect(() => decodeLevel(invalid)).toThrow("Unsupported version");
    });

    it("rejects invalid difficulty", () => {
      const invalid = btoa(
        unescape(encodeURIComponent("v1|Z|music|eee|BB")),
      );
      expect(() => decodeLevel(invalid)).toThrow("Invalid difficulty");
    });

    it("rejects wrong grid size", () => {
      const tooShort = btoa(
        unescape(encodeURIComponent("v1|C|default|eeee|BB")),
      );
      expect(() => decodeLevel(tooShort)).toThrow("Invalid grid");
    });

    it("rejects invalid tile characters", () => {
      const validLen = 12 * 13;
      const badGrid = "z".repeat(validLen);
      const invalid = btoa(
        unescape(encodeURIComponent(`v1|C|default|${badGrid}|BB`)),
      );
      expect(() => decodeLevel(invalid)).toThrow("Invalid tile character");
    });
  });
});
