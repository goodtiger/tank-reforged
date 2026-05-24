/**
 * WaveSystem tests — verifies spawning logic, flash indices,
 * spawn-point cycling, interval calculation, and wave completion.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

// ---------------------------------------------------------------------------
// Phaser mock (EventBus depends on Phaser.Events.EventEmitter)
// ---------------------------------------------------------------------------
vi.mock("phaser", () => ({
  Events: {
    EventEmitter: class EventEmitter {
      private listeners = new Map<string, Array<(...args: unknown[]) => void>>();
      on(event: string, handler: (...args: unknown[]) => void) {
        if (!this.listeners.has(event)) this.listeners.set(event, []);
        this.listeners.get(event)!.push(handler);
      }
      once(event: string, handler: (...args: unknown[]) => void) {
        const wrapped = (...args: unknown[]) => {
          handler(...args);
          this.off(event, wrapped);
        };
        this.on(event, wrapped);
      }
      emit(event: string, ...args: unknown[]) {
        for (const h of [...(this.listeners.get(event) || [])]) h(...args);
      }
      off(event: string, handler?: (...args: unknown[]) => void) {
        if (!handler) {
          this.listeners.delete(event);
          return;
        }
        this.listeners.set(
          event,
          (this.listeners.get(event) || []).filter((h) => h !== handler),
        );
      }
      removeAllListeners() {
        this.listeners.clear();
      }
    },
  },
}));

import { CELL_SIZE } from "@/core/Constants";
import { EnemyType, TileType, type LevelData } from "@/core/Types";
import { eventBus, GameEvent, on } from "@/systems/EventBus";
import { FLASHING_SET, NUM_SPAWN_POINTS, WaveSystem } from "@/systems/WaveSystem";
import { SPAWN_POINTS } from "@/config/enemies";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeLevelData(
  enemies: Array<{ type: EnemyType; count: number }>,
  difficulty = 1,
): LevelData {
  return {
    id: 1,
    name: "Test Level",
    difficulty,
    grid: Array.from({ length: 12 }, () =>
      Array.from({ length: 13 }, () => TileType.EMPTY),
    ),
    enemies,
    music: "default",
  };
}

/** Drain the event bus and return emitted events with their payloads. */
function captureEvents(event: GameEvent): Array<unknown[]> {
  const payloads: unknown[][] = [];
  const handler = (...args: unknown[]) => payloads.push(args);
  on(event, handler);
  return payloads;
}

beforeEach(() => {
  eventBus.removeAllListeners();
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("WaveSystem", () => {
  // -----------------------------------------------------------------------
  // Construction & totalEnemies
  // -----------------------------------------------------------------------
  describe("construction & totalEnemies", () => {
    it("totalEnemies equals sum of enemy counts from level data", () => {
      const level = makeLevelData([
        { type: EnemyType.BASIC, count: 15 },
        { type: EnemyType.FAST, count: 3 },
        { type: EnemyType.ARMOR, count: 2 },
      ]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 100 });
      expect(wave.totalEnemies).toBe(20);
    });

    it("totalEnemies is always 20 for valid level data", () => {
      const level = makeLevelData([
        { type: EnemyType.BASIC, count: 18 },
        { type: EnemyType.FAST, count: 2 },
      ]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 100 });
      expect(wave.totalEnemies).toBe(20);
    });

    it("maxOnScreen is 4", () => {
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 100 });
      expect(wave.maxOnScreen).toBe(4);
    });

    it("initial state: spawnedCount=0, aliveCount=0, isComplete=false", () => {
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 100 });
      expect(wave.spawnedCount).toBe(0);
      expect(wave.aliveCount).toBe(0);
      expect(wave.isComplete).toBe(false);
    });
  });

  // -----------------------------------------------------------------------
  // getSpawnCount
  // -----------------------------------------------------------------------
  describe("getSpawnCount", () => {
    it("returns correct counts before any spawns", () => {
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 100 });
      expect(wave.getSpawnCount()).toEqual({ spawned: 0, alive: 0, remaining: 20 });
    });

    it("returns correct counts after partial spawns", () => {
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 50 });

      wave.update(200); // 4 spawns
      expect(wave.getSpawnCount()).toEqual({ spawned: 4, alive: 4, remaining: 16 });
    });
  });

  // -----------------------------------------------------------------------
  // Spawning: exactly 20 enemies
  // -----------------------------------------------------------------------
  describe("spawning exactly 20 enemies", () => {
    it("emits ENEMY_SPAWNED exactly 20 times when given enough time", () => {
      const spawns = captureEvents(GameEvent.ENEMY_SPAWNED);
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 50 });

      // Drain all spawns: 20 enemies / 4 max on screen = 5 batches
      for (let i = 0; i < 5; i++) {
        wave.update(200); // 4 spawns per call (200/50=4)
        // Destroy all spawned enemies to make room for next batch
        while (wave.aliveCount > 0) {
          wave.onEnemyDestroyed();
        }
      }

      expect(spawns).toHaveLength(20);
      expect(wave.spawnedCount).toBe(20);
    });

    it("never spawns more than totalEnemies", () => {
      const spawns = captureEvents(GameEvent.ENEMY_SPAWNED);
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 50 });

      // Try to over-update
      for (let i = 0; i < 100; i++) {
        wave.update(100);
        while (wave.aliveCount > 0) {
          wave.onEnemyDestroyed();
        }
      }

      expect(spawns).toHaveLength(20);
      expect(wave.spawnedCount).toBe(20);
    });
  });

  // -----------------------------------------------------------------------
  // Max 4 enemies alive at once
  // -----------------------------------------------------------------------
  describe("max 4 enemies alive", () => {
    it("never exceeds maxOnScreen alive enemies", () => {
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 50 });

      for (let i = 0; i < 50; i++) {
        wave.update(500);
        expect(wave.aliveCount).toBeLessThanOrEqual(4);
      }
    });

    it("spawns a new enemy only when aliveCount drops below maxOnScreen", () => {
      const spawns = captureEvents(GameEvent.ENEMY_SPAWNED);
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 50 });

      // Spawn 4 (max on screen)
      wave.update(200);
      expect(wave.aliveCount).toBe(4);
      expect(spawns).toHaveLength(4);

      // More time passes but no new spawns because aliveCount == maxOnScreen
      wave.update(200);
      expect(spawns).toHaveLength(4);

      // Destroy one enemy — should spawn another
      wave.onEnemyDestroyed();
      wave.update(200);
      expect(spawns).toHaveLength(5);
      expect(wave.aliveCount).toBe(4);
    });
  });

  // -----------------------------------------------------------------------
  // Spawn point cycling (0 → 6 → 12 → 0...)
  // -----------------------------------------------------------------------
  describe("spawn point cycling", () => {
    it("cycles through 3 spawn points in order", () => {
      const spawns = captureEvents(GameEvent.ENEMY_SPAWNED);
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 50 });

      // Spawn 12 enemies (3 full cycles × 4 per update call)
      for (let i = 0; i < 3; i++) {
        wave.update(200); // 4 spawns per call
        while (wave.aliveCount > 0) {
          wave.onEnemyDestroyed();
        }
      }

      expect(spawns).toHaveLength(12);

      const expectedPositions = [
        { x: 0 * CELL_SIZE + CELL_SIZE / 2, y: 0 * CELL_SIZE + CELL_SIZE / 2 },
        { x: 6 * CELL_SIZE + CELL_SIZE / 2, y: 0 * CELL_SIZE + CELL_SIZE / 2 },
        { x: 12 * CELL_SIZE + CELL_SIZE / 2, y: 0 * CELL_SIZE + CELL_SIZE / 2 },
      ];

      for (let i = 0; i < 12; i++) {
        const payload = spawns[i][0] as { x: number; y: number };
        const expected = expectedPositions[i % 3];
        expect(payload.x).toBeCloseTo(expected.x);
        expect(payload.y).toBeCloseTo(expected.y);
      }
    });

    it("uses SPAWN_POINTS from config", () => {
      expect(NUM_SPAWN_POINTS).toBe(3);
      expect(SPAWN_POINTS).toHaveLength(3);
    });
  });

  // -----------------------------------------------------------------------
  // Flashing indices (4, 11, 18)
  // -----------------------------------------------------------------------
  describe("flashing indices", () => {
    it("FLASHING_SET contains exactly 4, 11, 18", () => {
      expect(FLASHING_SET.has(4)).toBe(true);
      expect(FLASHING_SET.has(11)).toBe(true);
      expect(FLASHING_SET.has(18)).toBe(true);
      expect(FLASHING_SET.has(1)).toBe(false);
      expect(FLASHING_SET.has(20)).toBe(false);
    });

    it("emits isFlashing=true for spawn orders 4, 11, 18", () => {
      const spawns = captureEvents(GameEvent.ENEMY_SPAWNED);
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 50 });

      // Spawn 18 enemies (destroy as we go to keep aliveCount low)
      while (wave.spawnedCount < 18) {
        wave.update(200);
        while (wave.aliveCount > 0) {
          wave.onEnemyDestroyed();
        }
      }

      for (let i = 0; i < 18; i++) {
        const payload = spawns[i][0] as { isFlashing: boolean; spawnOrder: number };
        const expectedFlash = [4, 11, 18].includes(payload.spawnOrder);
        expect(payload.isFlashing).toBe(expectedFlash);
      }
    });

    it("spawn orders 1, 2, 3 are NOT flashing", () => {
      const spawns = captureEvents(GameEvent.ENEMY_SPAWNED);
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 50 });

      wave.update(200); // 4 spawns
      expect(spawns).toHaveLength(4);

      for (let i = 0; i < 3; i++) {
        const payload = spawns[i][0] as { isFlashing: boolean };
        expect(payload.isFlashing).toBe(false);
      }
      expect((spawns[3][0] as { isFlashing: boolean }).isFlashing).toBe(true);
    });
  });

  // -----------------------------------------------------------------------
  // Spawn interval based on difficulty
  // -----------------------------------------------------------------------
  describe("spawn interval calculation", () => {
    it("difficulty 1 → 3000ms", () => {
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }], 1);
      const wave = new WaveSystem(level);
      expect(wave.spawnInterval).toBe(3000);
    });

    it("difficulty 2 → 2920ms", () => {
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }], 2);
      const wave = new WaveSystem(level);
      expect(wave.spawnInterval).toBe(2920);
    });

    it("difficulty 5 → 2680ms", () => {
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }], 5);
      const wave = new WaveSystem(level);
      expect(wave.spawnInterval).toBe(2680);
    });

    it("difficulty 10 → 2280ms", () => {
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }], 10);
      const wave = new WaveSystem(level);
      expect(wave.spawnInterval).toBe(2280);
    });

    it("interval is clamped to minimum 500ms for very high difficulty", () => {
      // Formula: 3000 - (difficulty-1)*80
      // For difficulty=33: 3000 - 32*80 = 3000 - 2560 = 440 → clamped to 500
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }], 33);
      const wave = new WaveSystem(level);
      expect(wave.spawnInterval).toBe(500);
    });

    it("custom spawnIntervalMs override works", () => {
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 123 });
      expect(wave.spawnInterval).toBe(123);
    });
  });

  // -----------------------------------------------------------------------
  // Wave complete emission
  // -----------------------------------------------------------------------
  describe("wave complete emission", () => {
    it("emits WAVE_COMPLETE after all enemies are spawned and destroyed", () => {
      let waveCompleteEmitted = false;
      on(GameEvent.WAVE_COMPLETE, () => {
        waveCompleteEmitted = true;
      });

      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 50 });

      // Spawn and destroy all enemies
      while (wave.spawnedCount < 20) {
        wave.update(200);
        while (wave.aliveCount > 0) {
          wave.onEnemyDestroyed();
        }
      }

      expect(waveCompleteEmitted).toBe(true);
      expect(wave.isComplete).toBe(true);
    });

    it("does NOT emit WAVE_COMPLETE if enemies remain alive", () => {
      let waveCompleteEmitted = false;
      on(GameEvent.WAVE_COMPLETE, () => {
        waveCompleteEmitted = true;
      });

      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 50 });

      // Spawn only 4 enemies
      wave.update(200);
      expect(wave.spawnedCount).toBe(4);

      // Destroy only 2 — still 2 alive, not all destroyed
      wave.onEnemyDestroyed();
      wave.onEnemyDestroyed();
      expect(wave.aliveCount).toBe(2);

      expect(waveCompleteEmitted).toBe(false);
      expect(wave.isComplete).toBe(false);
    });

    it("does NOT emit WAVE_COMPLETE if not all enemies spawned yet", () => {
      let waveCompleteEmitted = false;
      on(GameEvent.WAVE_COMPLETE, () => {
        waveCompleteEmitted = true;
      });

      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 50 });

      // Spawn 4 and destroy all of them
      wave.update(200);
      while (wave.aliveCount > 0) {
        wave.onEnemyDestroyed();
      }

      expect(wave.spawnedCount).toBe(4);
      expect(wave.aliveCount).toBe(0);
      expect(waveCompleteEmitted).toBe(false); // Not all spawned yet
    });

    it("WAVE_COMPLETE emitted exactly once", () => {
      let emitCount = 0;
      on(GameEvent.WAVE_COMPLETE, () => {
        emitCount += 1;
      });

      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 50 });

      while (wave.spawnedCount < 20) {
        wave.update(200);
        while (wave.aliveCount > 0) {
          wave.onEnemyDestroyed();
        }
      }

      // Extra calls after completion should not re-emit
      wave.onEnemyDestroyed();
      wave.onEnemyDestroyed();
      wave.update(1000);

      expect(emitCount).toBe(1);
    });
  });

  // -----------------------------------------------------------------------
  // onEnemyDestroyed tracking
  // -----------------------------------------------------------------------
  describe("onEnemyDestroyed tracking", () => {
    it("decrements aliveCount", () => {
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 50 });

      wave.update(200);
      expect(wave.aliveCount).toBe(4);

      wave.onEnemyDestroyed();
      expect(wave.aliveCount).toBe(3);

      wave.onEnemyDestroyed();
      expect(wave.aliveCount).toBe(2);
    });

    it("does not go below 0", () => {
      const level = makeLevelData([{ type: EnemyType.BASIC, count: 20 }]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 50 });

      wave.onEnemyDestroyed();
      wave.onEnemyDestroyed();
      wave.onEnemyDestroyed();
      expect(wave.aliveCount).toBe(0);
    });
  });

  // -----------------------------------------------------------------------
  // Enemy type selection from level config
  // -----------------------------------------------------------------------
  describe("enemy type selection", () => {
    it("spawns enemy types in order defined by level.enemies", () => {
      const spawns = captureEvents(GameEvent.ENEMY_SPAWNED);
      const level = makeLevelData([
        { type: EnemyType.BASIC, count: 3 },
        { type: EnemyType.FAST, count: 2 },
        { type: EnemyType.ARMOR, count: 1 },
        { type: EnemyType.POWER, count: 14 },
      ]);
      const wave = new WaveSystem(level, { spawnIntervalMs: 50 });

      // Spawn all 20
      while (wave.spawnedCount < 20) {
        wave.update(200);
        while (wave.aliveCount > 0) {
          wave.onEnemyDestroyed();
        }
      }

      const types = spawns.map((s) => (s[0] as { type: EnemyType }).type);
      expect(types.slice(0, 3)).toEqual([EnemyType.BASIC, EnemyType.BASIC, EnemyType.BASIC]);
      expect(types.slice(3, 5)).toEqual([EnemyType.FAST, EnemyType.FAST]);
      expect(types[5]).toBe(EnemyType.ARMOR);
      expect(types.slice(6)).toEqual(Array(14).fill(EnemyType.POWER));
    });
  });
});
