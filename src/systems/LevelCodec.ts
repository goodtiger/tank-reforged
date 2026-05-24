/**
 * LevelCodec — encodes/decodes levels to/from shareable base64 string codes.
 *
 * Uses base64 encoding of compressed level JSON.
 * Deterministic: same level data always produces the same code.
 */

import type { LevelData, EnemyComposition, TileType } from "@/core/Types";
import { EnemyType } from "@/core/Types";
import { GRID_COLS, GRID_ROWS } from "@/levels/schema";

// ---------------------------------------------------------------------------
// Tile type mapping (compact encoding)
// ---------------------------------------------------------------------------

const TILE_TO_CHAR: Record<string, string> = {
  empty: "e",
  brick: "b",
  steel: "s",
  water: "w",
  grass: "g",
  ice: "i",
  base: "x",
};

const CHAR_TO_TILE: Record<string, string> = {
  e: "empty",
  b: "brick",
  s: "steel",
  w: "water",
  g: "grass",
  i: "ice",
  x: "base",
};

// Enemy type compact encoding
const ENEMY_CHARS: Record<EnemyType, string> = {
  [EnemyType.BASIC]: "B",
  [EnemyType.FAST]: "F",
  [EnemyType.POWER]: "P",
  [EnemyType.ARMOR]: "A",
};

const CHAR_TO_ENEMY: Record<string, EnemyType> = {
  B: EnemyType.BASIC,
  F: EnemyType.FAST,
  P: EnemyType.POWER,
  A: EnemyType.ARMOR,
};

// ---------------------------------------------------------------------------
// Encoding
// ---------------------------------------------------------------------------

/**
 * Encode level data to a shareable string code.
 * Format: header + grid + enemies
 * - Header: version byte + difficulty byte + music length byte + music string
 * - Grid: row-by-row compact character encoding
 * - Enemies: type char + count byte per enemy type
 */
export function encodeLevel(level: LevelData): string {
  // Build compact representation
  const parts: string[] = [];

  // Version marker
  parts.push("v1");

  // Difficulty (1-10)
  parts.push(String.fromCharCode(level.difficulty + 64)); // A=1, B=2, etc.

  // Music name (truncated to 20 chars, padded)
  const music = level.music.slice(0, 20).padEnd(20, " ");
  parts.push(music);

  // Grid: flatten row by row
  let gridStr = "";
  for (const row of level.grid) {
    for (const tile of row) {
      gridStr += TILE_TO_CHAR[tile] ?? "e";
    }
  }
  parts.push(gridStr);

  // Enemies: sorted by type for determinism
  const sortedEnemies = [...level.enemies].sort((a, b) =>
    a.type.localeCompare(b.type),
  );
  let enemyStr = "";
  for (const enemy of sortedEnemies) {
    const char = ENEMY_CHARS[enemy.type];
    if (char) {
      enemyStr += char + String.fromCharCode(enemy.count + 64);
    }
  }
  parts.push(enemyStr);

  // Join and base64 encode
  const raw = parts.join("|");
  return btoa(unescape(encodeURIComponent(raw)));
}

/**
 * Decode a shareable string code back to LevelData.
 * Validates the code format and returns parsed level data.
 *
 * @throws {Error} if the code is invalid or malicious
 */
export function decodeLevel(code: string): LevelData {
  // Validate base64 format
  if (!/^[A-Za-z0-9+/=]+$/.test(code)) {
    throw new Error("Invalid level code: not valid base64");
  }

  let raw: string;
  try {
    raw = decodeURIComponent(escape(atob(code)));
  } catch {
    throw new Error("Invalid level code: cannot decode");
  }

  const parts = raw.split("|");
  if (parts.length < 5) {
    throw new Error("Invalid level code: wrong format");
  }

  const [version, diffChar, music, gridStr, enemyStr] = parts;

  if (version !== "v1") {
    throw new Error(`Unsupported version: ${version}`);
  }

  // Parse difficulty
  const difficulty = diffChar.charCodeAt(0) - 64;
  if (difficulty < 1 || difficulty > 10) {
    throw new Error(`Invalid difficulty: ${difficulty}`);
  }

  // Parse music (trim padding)
  const musicName = music.trim();
  if (musicName.length === 0) {
    throw new Error("Invalid music name");
  }

  // Parse grid
  const expectedTiles = GRID_ROWS * GRID_COLS;
  if (gridStr.length !== expectedTiles) {
    throw new Error(
      `Invalid grid: expected ${expectedTiles} tiles, got ${gridStr.length}`,
    );
  }

  const grid: TileType[][] = [];
  for (let row = 0; row < GRID_ROWS; row++) {
    const gridRow: TileType[] = [];
    for (let col = 0; col < GRID_COLS; col++) {
      const char = gridStr[row * GRID_COLS + col];
      const tile = CHAR_TO_TILE[char] as TileType;
      if (!tile) {
        throw new Error(`Invalid tile character: ${char}`);
      }
      gridRow.push(tile);
    }
    grid.push(gridRow);
  }

  // Parse enemies
  const enemies: EnemyComposition[] = [];
  let totalEnemies = 0;
  for (let i = 0; i < enemyStr.length; i += 2) {
    const typeChar = enemyStr[i];
    const countChar = enemyStr[i + 1];
    if (!typeChar || !countChar) break;

    const type = CHAR_TO_ENEMY[typeChar];
    if (!type) {
      throw new Error(`Invalid enemy type: ${typeChar}`);
    }

    const count = countChar.charCodeAt(0) - 64;
    if (count < 1 || count > 20) {
      throw new Error(`Invalid enemy count: ${count}`);
    }

    enemies.push({ type, count });
    totalEnemies += count;
  }

  if (totalEnemies !== 20) {
    throw new Error(`Enemy count must sum to 20, got ${totalEnemies}`);
  }

  return {
    id: 0, // Will be set by caller
    name: "Custom Level",
    difficulty,
    grid,
    enemies,
    music: musicName,
  };
}
