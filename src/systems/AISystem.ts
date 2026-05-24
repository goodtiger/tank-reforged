/**
 * AISystem — per-tick decision making for EnemyTank instances.
 * Pure logic: takes a snapshot of game state, returns no state of its own
 * beyond per-enemy timers. Uses an injectable RNG for reproducible tests.
 */

import { Direction, opposite, toVector } from "@/core/Direction";
import { CELL_SIZE, GRID_COLS, GRID_ROWS } from "@/core/Constants";
import { Grid } from "@/core/Grid";
import { TileType } from "@/core/Types";
import {
  AI_PROFILES,
  BASE_TARGET_POSITION,
  RANDOM_TURN_MAX_FRAMES,
  RANDOM_TURN_MIN_FRAMES,
  type AIProfile,
} from "@/config/enemies";
import type { EnemyTank } from "@/entities/EnemyTank";

/** Position used for distance / line-of-sight checks. */
export interface AITargetPosition {
  x: number;
  y: number;
}

/** Snapshot of everything the AI is allowed to read each tick. */
export interface AIGameState {
  playerPosition: AITargetPosition | null;
  basePosition: AITargetPosition;
  /** 2D tile grid indexed as grid[row][col]; pass null for "blocked unknown". */
  grid: ReadonlyArray<ReadonlyArray<TileType>>;
  /** True if the enemy is blocked from continuing in its current direction. */
  isBlocked?: boolean;
}

/** The AI's decision for one frame. */
export interface AIDecision {
  direction: Direction;
  shouldMove: boolean;
  shouldFire: boolean;
}

interface AIMemory {
  turnTimer: number;
  nextTurnFrames: number;
  lastTickFrame: number;
}

const ALL_DIRECTIONS: ReadonlyArray<Direction> = [
  Direction.UP,
  Direction.DOWN,
  Direction.LEFT,
  Direction.RIGHT,
];

/** Tile types that block bullets / line-of-sight (grass/ice/empty don't). */
const LOS_BLOCKERS: ReadonlySet<TileType> = new Set([
  TileType.BRICK,
  TileType.STEEL,
  TileType.WATER,
  TileType.BASE,
]);

export class AISystem {
  private readonly rng: () => number;
  private readonly memory: WeakMap<EnemyTank, AIMemory>;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
    this.memory = new WeakMap();
  }

  /** Per-frame entry point. Mutates the enemy via moveAtOwnSpeed/fire. */
  update(enemy: EnemyTank, deltaTime: number, gameState: AIGameState): AIDecision {
    const noopDecision: AIDecision = {
      direction: enemy.direction,
      shouldMove: false,
      shouldFire: false,
    };

    if (enemy.isDestroyed) return noopDecision;

    const mem = this.getMemory(enemy);
    mem.turnTimer += deltaTime;
    mem.lastTickFrame += 1;

    const profile = AI_PROFILES[enemy.type];
    const target = this.resolveTarget(enemy, profile, gameState);

    let direction = enemy.direction;
    const blocked = gameState.isBlocked === true;

    if (blocked) {
      direction = this.pickRandomDirection(enemy.direction);
      this.resetTurnTimer(mem);
    } else if (this.shouldRandomTurn(enemy)) {
      if (this.rng() < profile.targetBias && target) {
        direction = this.calculateTargetDirection(enemy, target);
      } else {
        direction = this.pickRandomDirection(enemy.direction);
      }
      this.resetTurnTimer(mem);
    }

    const shouldMove = !enemy.isFrozen;
    if (shouldMove) {
      enemy.moveAtOwnSpeed(direction);
    }

    const shouldFire = this.shouldFire(enemy, gameState);
    if (shouldFire) {
      enemy.fire();
    }

    return { direction, shouldMove, shouldFire };
  }

  /** Pick a direction pointing roughly toward `target` (axis-dominant choice). */
  calculateTargetDirection(enemy: EnemyTank, target: AITargetPosition): Direction {
    const dx = target.x - enemy.sprite.x;
    const dy = target.y - enemy.sprite.y;

    if (Math.abs(dx) > Math.abs(dy)) {
      return dx >= 0 ? Direction.RIGHT : Direction.LEFT;
    }
    return dy >= 0 ? Direction.DOWN : Direction.UP;
  }

  /** True when the per-enemy turn cooldown has elapsed (3–6 s at 60fps). */
  shouldRandomTurn(enemy: EnemyTank): boolean {
    const mem = this.getMemory(enemy);
    const elapsedFrames = mem.turnTimer / (1000 / 60);
    return elapsedFrames >= mem.nextTurnFrames;
  }

  /** True if this enemy is allowed (and willing) to fire this frame. */
  shouldFire(enemy: EnemyTank, gameState: AIGameState): boolean {
    if (enemy.isDestroyed) return false;
    if (enemy.fireCooldown > 0) return false;

    const profile = AI_PROFILES[enemy.type];
    if (profile.fireCondition === "always") return true;

    const target = this.resolveTarget(enemy, profile, gameState);
    if (!target) return false;
    return this.isLineOfSight(enemy, target, gameState.grid);
  }

  /**
   * True if `target` lies in the same row or column as `enemy` AND no
   * LOS-blocking tile sits between them along that straight line.
   */
  isLineOfSight(
    enemy: EnemyTank,
    target: AITargetPosition,
    grid: ReadonlyArray<ReadonlyArray<TileType>>,
  ): boolean {
    const from = Grid.pixelToGrid(enemy.sprite.x, enemy.sprite.y);
    const to = Grid.pixelToGrid(target.x, target.y);

    if (from.col !== to.col && from.row !== to.row) {
      return false;
    }

    if (from.col === to.col && from.row === to.row) {
      return true;
    }

    if (from.row === to.row) {
      const [lo, hi] =
        from.col < to.col ? [from.col + 1, to.col] : [to.col, from.col - 1];
      for (let c = lo; c <= hi; c++) {
        if (this.isLOSBlocker(grid, from.row, c)) return false;
      }
      return true;
    }

    const [lo, hi] =
      from.row < to.row ? [from.row + 1, to.row] : [to.row, from.row - 1];
    for (let r = lo; r <= hi; r++) {
      if (this.isLOSBlocker(grid, r, from.col)) return false;
    }
    return true;
  }

  /** Allow callers (tests, wave system) to clear AI memory for an enemy. */
  forget(enemy: EnemyTank): void {
    this.memory.delete(enemy);
  }

  /**
   * Pick a random valid direction, excluding straight-back-on-itself when
   * possible (avoids visually-glitchy 180° flips when blocked).
   */
  private pickRandomDirection(current: Direction): Direction {
    const back = opposite(current);
    const candidates = ALL_DIRECTIONS.filter((d) => d !== back);
    const pool = candidates.length > 0 ? candidates : ALL_DIRECTIONS;
    const idx = Math.floor(this.rng() * pool.length);
    return pool[Math.min(idx, pool.length - 1)];
  }

  private resolveTarget(
    enemy: EnemyTank,
    profile: AIProfile,
    state: AIGameState,
  ): AITargetPosition | null {
    if (profile.targetPriority === "base") {
      return state.basePosition;
    }

    if (!state.playerPosition) {
      return state.basePosition;
    }

    const dPlayer = this.sqDistance(enemy, state.playerPosition);
    const dBase = this.sqDistance(enemy, state.basePosition);
    return dPlayer <= dBase ? state.playerPosition : state.basePosition;
  }

  private sqDistance(enemy: EnemyTank, p: AITargetPosition): number {
    const dx = enemy.sprite.x - p.x;
    const dy = enemy.sprite.y - p.y;
    return dx * dx + dy * dy;
  }

  private isLOSBlocker(
    grid: ReadonlyArray<ReadonlyArray<TileType>>,
    row: number,
    col: number,
  ): boolean {
    if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) return true;
    const rowData = grid[row];
    if (!rowData) return false;
    const tile = rowData[col];
    return tile !== undefined && LOS_BLOCKERS.has(tile);
  }

  private getMemory(enemy: EnemyTank): AIMemory {
    let mem = this.memory.get(enemy);
    if (!mem) {
      mem = {
        turnTimer: 0,
        nextTurnFrames: this.rollTurnFrames(),
        lastTickFrame: 0,
      };
      this.memory.set(enemy, mem);
    }
    return mem;
  }

  private resetTurnTimer(mem: AIMemory): void {
    mem.turnTimer = 0;
    mem.nextTurnFrames = this.rollTurnFrames();
  }

  private rollTurnFrames(): number {
    const span = RANDOM_TURN_MAX_FRAMES - RANDOM_TURN_MIN_FRAMES;
    return RANDOM_TURN_MIN_FRAMES + Math.floor(this.rng() * (span + 1));
  }
}

/** Tile/pixel helper — used by external callers building grid snapshots. */
export function tileCenterPixel(col: number, row: number): AITargetPosition {
  return {
    x: col * CELL_SIZE + CELL_SIZE / 2,
    y: row * CELL_SIZE + CELL_SIZE / 2,
  };
}

/** Re-export so tests/wave system can use BASE position without importing config. */
export { BASE_TARGET_POSITION };

/** Re-export for consumers that need to know the AI's preferred axis-vector. */
export { toVector };
