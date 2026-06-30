/**
 * WaveSystem — manages enemy spawning per level.
 *
 * Spawns exactly 20 enemies per level (enforced by level schema validation),
 * keeping at most 4 alive simultaneously. Three spawn points cycle in order
 * (top-left → top-center → top-right). Enemies at spawn orders 4, 11, and 18
 * are flashing bonus carriers.
 */

import { SPAWN_POINTS } from "@/config/enemies";
import { FLASHING_INDICES, MAX_ENEMIES_ON_SCREEN } from "@/core/Constants";
import type { EnemyType, LevelData } from "@/core/Types";
import { GameEvent, emit } from "@/systems/EventBus";

// ---------------------------------------------------------------------------
// Re-exported constants for external consumers
// ---------------------------------------------------------------------------

export const FLASHING_SET: ReadonlySet<number> = new Set(FLASHING_INDICES);
export const NUM_SPAWN_POINTS = SPAWN_POINTS.length; // 3

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SpawnCountInfo {
  spawned: number;
  alive: number;
  remaining: number;
}

export interface WaveSystemConfig {
  /** Override the spawn interval calculation (ms). Useful for tests. */
  spawnIntervalMs?: number;
}

// ---------------------------------------------------------------------------
// WaveSystem
// ---------------------------------------------------------------------------

export class WaveSystem {
  readonly totalEnemies: number;
  readonly maxOnScreen: number;
  readonly spawnInterval: number;

  private _spawnedCount: number;
  private _aliveCount: number;
  private _spawnPointIndex: number;
  private _spawnTimer: number;
  private _completed: boolean;

  /** Flat queue of enemy types to spawn, in order. */
  private readonly _spawnQueue: EnemyType[];

  constructor(levelData: LevelData, config?: WaveSystemConfig) {
    this.totalEnemies = levelData.enemies.reduce((sum, e) => sum + e.count, 0);
    this.maxOnScreen = MAX_ENEMIES_ON_SCREEN;
    this.spawnInterval =
      config?.spawnIntervalMs ?? this._calculateSpawnInterval(levelData.difficulty);

    this._spawnedCount = 0;
    this._aliveCount = 0;
    this._spawnPointIndex = 0;
    this._spawnTimer = 0;
    this._completed = false;

    // Build spawn queue: expand enemy compositions into a flat array.
    this._spawnQueue = [];
    for (const comp of levelData.enemies) {
      for (let i = 0; i < comp.count; i++) {
        this._spawnQueue.push(comp.type);
      }
    }
  }

  // -----------------------------------------------------------------------
  // Public API
  // -----------------------------------------------------------------------

  /** Current number of enemies spawned so far. */
  get spawnedCount(): number {
    return this._spawnedCount;
  }

  /** Current number of enemies alive on screen. */
  get aliveCount(): number {
    return this._aliveCount;
  }

  /** Whether all enemies have been spawned and subsequently destroyed. */
  get isComplete(): boolean {
    return this._completed;
  }

  /**
   * Per-frame update. Checks if a new enemy should be spawned based on:
   * - spawnedCount < totalEnemies
   * - aliveCount < maxOnScreen
   * - spawnTimer >= spawnInterval
   */
  update(deltaTime: number): void {
    if (this._completed) return;

    this._spawnTimer += deltaTime;

    while (
      this._spawnedCount < this.totalEnemies &&
      this._aliveCount < this.maxOnScreen &&
      this._spawnTimer >= this.spawnInterval
    ) {
      this._spawnTimer -= this.spawnInterval;
      this._spawnNext();
    }
  }

  /**
   * Call this when an enemy is destroyed (e.g., from ENEMY_DESTROYED listener).
   * Decrements aliveCount and emits WAVE_COMPLETE when all enemies are gone.
   */
  onEnemyDestroyed(): void {
    if (this._aliveCount > 0) {
      this._aliveCount -= 1;
    }

    if (this._spawnedCount >= this.totalEnemies && this._aliveCount === 0 && !this._completed) {
      this._completed = true;
      emit(GameEvent.WAVE_COMPLETE);
    }
  }

  /** Returns current spawn counts: {spawned, alive, remaining}. */
  getSpawnCount(): SpawnCountInfo {
    return {
      spawned: this._spawnedCount,
      alive: this._aliveCount,
      remaining: this.totalEnemies - this._spawnedCount,
    };
  }

  // -----------------------------------------------------------------------
  // Internal
  // -----------------------------------------------------------------------

  /** Spawn the next enemy from the queue. */
  private _spawnNext(): void {
    if (this._spawnedCount >= this.totalEnemies) return;

    const spawnOrder = this._spawnedCount + 1; // 1-based
    const enemyType = this._spawnQueue[this._spawnedCount];
    const spawnPoint = SPAWN_POINTS[this._spawnPointIndex];
    const isFlashing = FLASHING_SET.has(spawnOrder);

    emit(GameEvent.ENEMY_SPAWNED, {
      type: enemyType,
      x: spawnPoint.x,
      y: spawnPoint.y,
      isFlashing,
      spawnOrder,
    });

    this._spawnedCount += 1;
    this._aliveCount += 1;

    // Cycle through 3 spawn points.
    this._spawnPointIndex = (this._spawnPointIndex + 1) % NUM_SPAWN_POINTS;
  }

  /** Calculate spawn interval from level difficulty. */
  private _calculateSpawnInterval(difficulty: number): number {
    return Math.max(500, 3000 - (difficulty - 1) * 80);
  }
}
