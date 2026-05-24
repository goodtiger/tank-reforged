/**
 * ScoreSystem — manages scoring, lives, and level completion stats.
 *
 * Tracks:
 * - Current score and lives
 * - Stage number and player fire level
 * - Kills by enemy type
 * - Highest score (preserved across levels)
 * - Extra life threshold (every 20000 points)
 *
 * Emits events via EventBus:
 * - SCORE_UPDATED after each score change
 * - HIGH_SCORE when score exceeds highestScore
 * - LEVEL_CLEAR with full stats when level completes
 */

import { BONUS_PICKUP_POINTS, EXTRA_LIFE_SCORE } from "@/core/Constants";
import { EnemyType } from "@/core/Types";
import { emit, GameEvent } from "@/systems/EventBus";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Points awarded for killing each enemy type. */
const ENEMY_POINTS: Readonly<Record<EnemyType, number>> = {
  [EnemyType.BASIC]: 100,
  [EnemyType.FAST]: 200,
  [EnemyType.POWER]: 300,
  [EnemyType.ARMOR]: 400,
} as const;

/** Stats emitted when a level is completed. */
export interface LevelClearStats {
  score: number;
  lives: number;
  stage: number;
  playerFireLevel: number;
  killsByType: Record<EnemyType, number>;
  highestScore: number;
}

// ---------------------------------------------------------------------------
// ScoreSystem
// ---------------------------------------------------------------------------

export class ScoreSystem {
  private _score: number;
  private _lives: number;
  private _stage: number;
  private _playerFireLevel: number;
  private _killsByType: Record<EnemyType, number>;
  private _highestScore: number;
  private _extraLifeThreshold: number;
  private _lastExtraLifeCheckpoint: number;

  constructor(initialLives = 3, initialStage = 1) {
    this._score = 0;
    this._lives = initialLives;
    this._stage = initialStage;
    this._playerFireLevel = 0;
    this._killsByType = {
      [EnemyType.BASIC]: 0,
      [EnemyType.FAST]: 0,
      [EnemyType.POWER]: 0,
      [EnemyType.ARMOR]: 0,
    };
    this._highestScore = 0;
    this._extraLifeThreshold = EXTRA_LIFE_SCORE;
    this._lastExtraLifeCheckpoint = 0;
  }

  // -----------------------------------------------------------------------
  // Public API
  // -----------------------------------------------------------------------

  /** Current score. */
  get score(): number {
    return this._score;
  }

  /** Current stage number. */
  get stage(): number {
    return this._stage;
  }

  /** Player's fire level (0-3). */
  get playerFireLevel(): number {
    return this._playerFireLevel;
  }

  /** Highest score achieved across all levels. */
  get highestScore(): number {
    return this._highestScore;
  }

  /** Kills broken down by enemy type. */
  get killsByType(): Readonly<Record<EnemyType, number>> {
    return this._killsByType;
  }

  /**
   * Add points to the current score.
   * Checks for extra life every EXTRA_LIFE_SCORE points.
   * Emits SCORE_UPDATED after each call.
   * Emits HIGH_SCORE if score exceeds highestScore.
   */
  addPoints(points: number): void {
    this._score += points;

    // Check for extra life
    const checkpoint = Math.floor(this._score / this._extraLifeThreshold);
    if (checkpoint > this._lastExtraLifeCheckpoint) {
      this._lives += checkpoint - this._lastExtraLifeCheckpoint;
      this._lastExtraLifeCheckpoint = checkpoint;
    }

    // Check for high score
    if (this._score > this._highestScore) {
      this._highestScore = this._score;
      emit(GameEvent.HIGH_SCORE, this._highestScore);
    }

    emit(GameEvent.SCORE_UPDATED, this._score);
  }

  /**
   * Called when an enemy is killed.
   * Adds points based on enemy type and increments killsByType.
   */
  onEnemyKilled(type: EnemyType): void {
    this._killsByType[type] = (this._killsByType[type] ?? 0) + 1;
    this.addPoints(ENEMY_POINTS[type]);
  }

  /**
   * Called when a bonus is collected.
   * Adds BONUS_PICKUP_POINTS (500) to score.
   */
  onBonusCollected(): void {
    this.addPoints(BONUS_PICKUP_POINTS);
  }

  /**
   * Decrement lives. Returns true if game over (lives reached 0).
   */
  loseLife(): boolean {
    this._lives = Math.max(0, this._lives - 1);
    emit(GameEvent.SCORE_UPDATED, this._score);
    return this._lives <= 0;
  }

  /** Current number of lives remaining. */
  getLives(): number {
    return this._lives;
  }

  /**
   * Reset score and kills for a new level.
   * Preserves highestScore.
   */
  reset(): void {
    this._score = 0;
    this._killsByType = {
      [EnemyType.BASIC]: 0,
      [EnemyType.FAST]: 0,
      [EnemyType.POWER]: 0,
      [EnemyType.ARMOR]: 0,
    };
    this._lastExtraLifeCheckpoint = 0;
  }

  /**
   * Advance to the next stage.
   */
  nextStage(): void {
    this._stage += 1;
  }

  /**
   * Called when a level is completed.
   * Emits LEVEL_CLEAR with full stats.
   */
  completeLevel(): void {
    const stats: LevelClearStats = {
      score: this._score,
      lives: this._lives,
      stage: this._stage,
      playerFireLevel: this._playerFireLevel,
      killsByType: { ...this._killsByType },
      highestScore: this._highestScore,
    };
    emit(GameEvent.LEVEL_CLEAR, stats);
  }

  /**
   * Set the player's fire level.
   */
  setPlayerFireLevel(level: number): void {
    this._playerFireLevel = Math.max(0, Math.min(3, level));
  }
}
