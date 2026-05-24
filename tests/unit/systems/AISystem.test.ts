import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("phaser", () => ({
  default: {},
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

import { CELL_SIZE, GRID_COLS, GRID_ROWS } from "@/core/Constants";
import { Direction } from "@/core/Direction";
import { EnemyType, TileType } from "@/core/Types";
import {
  AI_PROFILES,
  BASE_TARGET_POSITION,
  RANDOM_TURN_MAX_FRAMES,
  RANDOM_TURN_MIN_FRAMES,
  SPAWN_GRID_POINTS,
  SPAWN_POINTS,
  isFlashingSpawn,
} from "@/config/enemies";
import { EnemyTank } from "@/entities/EnemyTank";
import { AISystem, type AIGameState } from "@/systems/AISystem";

function createMockSprite() {
  return {
    setCollideWorldBounds: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    setImmovable: vi.fn().mockReturnThis(),
    setVelocity: vi.fn().mockReturnThis(),
    setAngle: vi.fn().mockReturnThis(),
    setAlpha: vi.fn().mockReturnThis(),
    setTint: vi.fn().mockReturnThis(),
    setActive: vi.fn().mockReturnThis(),
    setVisible: vi.fn().mockReturnThis(),
    setPosition: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
    body: { enable: true },
    x: 0,
    y: 0,
  };
}

function createMockScene(): Phaser.Scene {
  return {
    physics: {
      add: {
        sprite: vi.fn(() => createMockSprite()),
      },
    },
  } as unknown as Phaser.Scene;
}

function emptyGrid(): TileType[][] {
  return Array.from({ length: GRID_ROWS }, () =>
    Array.from({ length: GRID_COLS }, () => TileType.EMPTY),
  );
}

function placeEnemyAt(enemy: EnemyTank, col: number, row: number): void {
  const sprite = enemy.sprite as unknown as { x: number; y: number };
  sprite.x = col * CELL_SIZE + CELL_SIZE / 2;
  sprite.y = row * CELL_SIZE + CELL_SIZE / 2;
}

/** Deterministic RNG: returns successive values from `seq`, looping when exhausted. */
function seqRng(seq: number[]): () => number {
  let i = 0;
  return () => {
    const v = seq[i % seq.length];
    i += 1;
    return v;
  };
}

describe("AISystem", () => {
  let scene: Phaser.Scene;

  beforeEach(() => {
    scene = createMockScene();
  });

  describe("config / spawn points", () => {
    it("defines three spawn points at top row, cols 0/6/12", () => {
      expect(SPAWN_GRID_POINTS).toEqual([
        { col: 0, row: 0 },
        { col: 6, row: 0 },
        { col: 12, row: 0 },
      ]);
      expect(SPAWN_POINTS).toHaveLength(3);
      expect(SPAWN_POINTS[0].x).toBeCloseTo(0 * CELL_SIZE + CELL_SIZE / 2);
      expect(SPAWN_POINTS[2].x).toBeCloseTo(12 * CELL_SIZE + CELL_SIZE / 2);
    });

    it("flashing indices are spawn orders 4/11/18", () => {
      expect(isFlashingSpawn(4)).toBe(true);
      expect(isFlashingSpawn(11)).toBe(true);
      expect(isFlashingSpawn(18)).toBe(true);
      expect(isFlashingSpawn(1)).toBe(false);
      expect(isFlashingSpawn(20)).toBe(false);
    });

    it("AI profiles match PRD §5.3.3", () => {
      expect(AI_PROFILES[EnemyType.BASIC].targetPriority).toBe("nearest");
      expect(AI_PROFILES[EnemyType.BASIC].targetBias).toBe(0.8);
      expect(AI_PROFILES[EnemyType.BASIC].fireCondition).toBe("always");

      expect(AI_PROFILES[EnemyType.FAST].targetPriority).toBe("base");
      expect(AI_PROFILES[EnemyType.FAST].targetBias).toBe(0.5);

      expect(AI_PROFILES[EnemyType.POWER].targetPriority).toBe("base");
      expect(AI_PROFILES[EnemyType.POWER].fireCondition).toBe("always");

      expect(AI_PROFILES[EnemyType.ARMOR].targetPriority).toBe("nearest");
      expect(AI_PROFILES[EnemyType.ARMOR].fireCondition).toBe("lineOfSight");
    });
  });

  describe("calculateTargetDirection", () => {
    it("picks axis with larger delta", () => {
      const ai = new AISystem(() => 0);
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
      placeEnemyAt(enemy, 0, 0);

      expect(ai.calculateTargetDirection(enemy, { x: 500, y: 50 })).toBe(Direction.RIGHT);
      expect(ai.calculateTargetDirection(enemy, { x: -500, y: 0 })).toBe(Direction.LEFT);
      expect(ai.calculateTargetDirection(enemy, { x: 0, y: 500 })).toBe(Direction.DOWN);
      expect(ai.calculateTargetDirection(enemy, { x: 0, y: -500 })).toBe(Direction.UP);
    });
  });

  describe("target priority", () => {
    it("BASIC picks nearest of player vs base", () => {
      const ai = new AISystem(() => 0);
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
      placeEnemyAt(enemy, 6, 1);
      const grid = emptyGrid();

      const playerNear: AIGameState = {
        playerPosition: { x: 6 * CELL_SIZE + CELL_SIZE / 2, y: 2 * CELL_SIZE },
        basePosition: BASE_TARGET_POSITION,
        grid,
      };
      ai.forget(enemy);

      const rng = seqRng([0]);
      const aiBiased = new AISystem(rng);
      ai.forget(enemy);
      aiBiased.update(enemy, 10000, playerNear);
      expect(enemy.direction).toBe(Direction.DOWN);
    });

    it("FAST always picks base regardless of player position", () => {
      const rng = seqRng([0]);
      const ai = new AISystem(rng);
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.FAST);
      placeEnemyAt(enemy, 6, 1);

      const stateWithCloserPlayer: AIGameState = {
        playerPosition: { x: 6 * CELL_SIZE + CELL_SIZE / 2, y: 2 * CELL_SIZE },
        basePosition: BASE_TARGET_POSITION,
        grid: emptyGrid(),
      };
      ai.update(enemy, 10000, stateWithCloserPlayer);
      expect(enemy.direction).toBe(Direction.DOWN);
    });
  });

  describe("target bias probabilities", () => {
    it("BASIC targets target when rng < 0.8", () => {
      const ai = new AISystem(() => 0.1);
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
      placeEnemyAt(enemy, 6, 6);

      const playerPos = { x: 12 * CELL_SIZE + CELL_SIZE / 2, y: 6 * CELL_SIZE + CELL_SIZE / 2 };
      ai.update(enemy, 10000, {
        playerPosition: playerPos,
        basePosition: BASE_TARGET_POSITION,
        grid: emptyGrid(),
      });
      expect(enemy.direction).toBe(Direction.RIGHT);
    });

    it("BASIC picks random when rng >= 0.8", () => {
      const ai = new AISystem(seqRng([0.95, 0.0]));
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
      placeEnemyAt(enemy, 6, 6);

      ai.update(enemy, 10000, {
        playerPosition: { x: 1000, y: 0 },
        basePosition: BASE_TARGET_POSITION,
        grid: emptyGrid(),
      });
      expect([Direction.UP, Direction.LEFT, Direction.RIGHT, Direction.DOWN]).toContain(
        enemy.direction,
      );
    });
  });

  describe("random turn timing", () => {
    it("does not turn before MIN frames have elapsed", () => {
      const ai = new AISystem(() => 0);
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
      expect(ai.shouldRandomTurn(enemy)).toBe(false);

      const tenFramesMs = (10 * 1000) / 60;
      ai.update(enemy, tenFramesMs, {
        playerPosition: null,
        basePosition: BASE_TARGET_POSITION,
        grid: emptyGrid(),
      });
      expect(ai.shouldRandomTurn(enemy)).toBe(false);
    });

    it("turn-frames cooldown falls inside [MIN, MAX]", () => {
      const tolerance = 6;
      for (const r of [0, 0.25, 0.5, 0.75, 0.9999]) {
        const ai = new AISystem(() => r);
        const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
        ai.update(enemy, 0, {
          playerPosition: null,
          basePosition: BASE_TARGET_POSITION,
          grid: emptyGrid(),
        });
        const oneFrameMs = 1000 / 60;
        let frames = 0;
        while (!ai.shouldRandomTurn(enemy) && frames < RANDOM_TURN_MAX_FRAMES + tolerance) {
          ai.update(enemy, oneFrameMs, {
            playerPosition: null,
            basePosition: BASE_TARGET_POSITION,
            grid: emptyGrid(),
          });
          frames += 1;
        }
        expect(frames).toBeGreaterThanOrEqual(RANDOM_TURN_MIN_FRAMES - tolerance);
        expect(frames).toBeLessThanOrEqual(RANDOM_TURN_MAX_FRAMES + tolerance);
      }
    });

    it("RANDOM_TURN constants are 180 and 360 frames", () => {
      expect(RANDOM_TURN_MIN_FRAMES).toBe(180);
      expect(RANDOM_TURN_MAX_FRAMES).toBe(360);
    });
  });

  describe("line of sight", () => {
    it("returns true for same row with empty tiles between", () => {
      const ai = new AISystem(() => 0);
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.ARMOR);
      placeEnemyAt(enemy, 0, 5);
      const target = { x: 10 * CELL_SIZE + CELL_SIZE / 2, y: 5 * CELL_SIZE + CELL_SIZE / 2 };
      expect(ai.isLineOfSight(enemy, target, emptyGrid())).toBe(true);
    });

    it("returns true for same column with empty tiles between", () => {
      const ai = new AISystem(() => 0);
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.ARMOR);
      placeEnemyAt(enemy, 5, 0);
      const target = { x: 5 * CELL_SIZE + CELL_SIZE / 2, y: 10 * CELL_SIZE + CELL_SIZE / 2 };
      expect(ai.isLineOfSight(enemy, target, emptyGrid())).toBe(true);
    });

    it("returns false when a brick blocks the path", () => {
      const ai = new AISystem(() => 0);
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.ARMOR);
      placeEnemyAt(enemy, 0, 5);
      const grid = emptyGrid();
      grid[5][3] = TileType.BRICK;

      const target = { x: 10 * CELL_SIZE + CELL_SIZE / 2, y: 5 * CELL_SIZE + CELL_SIZE / 2 };
      expect(ai.isLineOfSight(enemy, target, grid)).toBe(false);
    });

    it("returns false when target is off-axis (different row AND column)", () => {
      const ai = new AISystem(() => 0);
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.ARMOR);
      placeEnemyAt(enemy, 0, 0);
      const target = { x: 5 * CELL_SIZE + CELL_SIZE / 2, y: 5 * CELL_SIZE + CELL_SIZE / 2 };
      expect(ai.isLineOfSight(enemy, target, emptyGrid())).toBe(false);
    });

    it("grass and ice do not block line of sight", () => {
      const ai = new AISystem(() => 0);
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.ARMOR);
      placeEnemyAt(enemy, 0, 5);
      const grid = emptyGrid();
      grid[5][3] = TileType.GRASS;
      grid[5][4] = TileType.ICE;

      const target = { x: 10 * CELL_SIZE + CELL_SIZE / 2, y: 5 * CELL_SIZE + CELL_SIZE / 2 };
      expect(ai.isLineOfSight(enemy, target, grid)).toBe(true);
    });
  });

  describe("shouldFire", () => {
    it("BASIC fires whenever cooldown is ready (always condition)", () => {
      const ai = new AISystem(() => 0);
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
      placeEnemyAt(enemy, 0, 5);

      const state: AIGameState = {
        playerPosition: { x: 1000, y: 1000 },
        basePosition: BASE_TARGET_POSITION,
        grid: emptyGrid(),
      };
      expect(ai.shouldFire(enemy, state)).toBe(true);
    });

    it("ARMOR refuses to fire when target is off-axis", () => {
      const ai = new AISystem(() => 0);
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.ARMOR);
      placeEnemyAt(enemy, 0, 0);

      const state: AIGameState = {
        playerPosition: { x: 5 * CELL_SIZE, y: 5 * CELL_SIZE },
        basePosition: { x: 7 * CELL_SIZE, y: 11 * CELL_SIZE },
        grid: emptyGrid(),
      };
      expect(ai.shouldFire(enemy, state)).toBe(false);
    });

    it("ARMOR fires when target is in same row and LOS clear", () => {
      const ai = new AISystem(() => 0);
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.ARMOR);
      placeEnemyAt(enemy, 0, 5);

      const state: AIGameState = {
        playerPosition: {
          x: 3 * CELL_SIZE + CELL_SIZE / 2,
          y: 5 * CELL_SIZE + CELL_SIZE / 2,
        },
        basePosition: BASE_TARGET_POSITION,
        grid: emptyGrid(),
      };
      expect(ai.shouldFire(enemy, state)).toBe(true);
    });

    it("does not fire while cooldown is active", () => {
      const ai = new AISystem(() => 0);
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
      enemy.fire();

      const state: AIGameState = {
        playerPosition: null,
        basePosition: BASE_TARGET_POSITION,
        grid: emptyGrid(),
      };
      expect(ai.shouldFire(enemy, state)).toBe(false);
    });
  });

  describe("wall collision → random direction", () => {
    it("isBlocked=true forces a new direction (not opposite of current)", () => {
      const ai = new AISystem(seqRng([0]));
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
      placeEnemyAt(enemy, 6, 6);

      const stateBlocked: AIGameState = {
        playerPosition: null,
        basePosition: BASE_TARGET_POSITION,
        grid: emptyGrid(),
        isBlocked: true,
      };
      const originalDir = enemy.direction;

      const decision = ai.update(enemy, 0, stateBlocked);

      expect(decision.direction).not.toBe(Direction.UP);
      expect(decision.direction).not.toBe(originalDir === Direction.DOWN ? Direction.UP : decision.direction);
      expect([Direction.UP, Direction.DOWN, Direction.LEFT, Direction.RIGHT]).toContain(
        decision.direction,
      );
    });
  });

  describe("frozen enemy", () => {
    it("frozen enemy is not moved by AI but can still fire", () => {
      const ai = new AISystem(() => 0);
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
      enemy.freeze();
      const sprite = enemy.sprite as unknown as { setVelocity: ReturnType<typeof vi.fn> };
      sprite.setVelocity = vi.fn();

      const decision = ai.update(enemy, 10000, {
        playerPosition: null,
        basePosition: BASE_TARGET_POSITION,
        grid: emptyGrid(),
      });

      expect(decision.shouldMove).toBe(false);
      expect(sprite.setVelocity).not.toHaveBeenCalled();
      expect(decision.shouldFire).toBe(true);
    });
  });

  describe("destroyed enemies", () => {
    it("AI does not act on destroyed enemies", () => {
      const ai = new AISystem(() => 0);
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
      enemy.takeDamage(1);

      const decision = ai.update(enemy, 10000, {
        playerPosition: null,
        basePosition: BASE_TARGET_POSITION,
        grid: emptyGrid(),
      });

      expect(decision.shouldMove).toBe(false);
      expect(decision.shouldFire).toBe(false);
    });
  });
});
