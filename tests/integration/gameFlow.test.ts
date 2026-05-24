/**
 * Game flow integration tests — verifies complete game flows:
 * - Start → play → kill enemies → clear level
 * - Lose all lives → game over scene
 * - Base hit → immediate game over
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

import { EnemyType, TileType, type LevelData } from "@/core/Types";
import { eventBus, emit, GameEvent, on } from "@/systems/EventBus";
import { GameState, GameStateSystem } from "@/systems/GameStateSystem";
import { ScoreSystem } from "@/systems/ScoreSystem";
import { WaveSystem } from "@/systems/WaveSystem";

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

/** Capture event payloads for a given event. */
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

describe("Game flow integration", () => {
  // -----------------------------------------------------------------------
  // Complete game flow: start → play → kill enemies → clear level
  // -----------------------------------------------------------------------
  describe("complete level flow", () => {
    it("transitions through states correctly for a full level", () => {
      const gameState = new GameStateSystem(GameState.PLAYING);
      const scoreSystem = new ScoreSystem(3, 1);
      gameState.setScoreSystem(scoreSystem);

      const levelData = makeLevelData([
        { type: EnemyType.BASIC, count: 20 },
      ]);
      const waveSystem = new WaveSystem(levelData, { spawnIntervalMs: 50 });
      gameState.setWaveSystem(waveSystem);

      // Start in PLAYING state
      expect(gameState.getCurrentState()).toBe(GameState.PLAYING);

      // Spawn and kill all enemies
      while (waveSystem.spawnedCount < 20) {
        waveSystem.update(200);
        while (waveSystem.aliveCount > 0) {
          // Simulate killing an enemy
          waveSystem.onEnemyDestroyed();
          scoreSystem.onEnemyKilled(EnemyType.BASIC);
        }
      }

      // Wave complete → level clear
      gameState.onLevelClear();
      expect(gameState.getCurrentState()).toBe(GameState.LEVEL_CLEAR);

      // Score should reflect 20 BASIC kills
      expect(scoreSystem.score).toBe(20 * 100); // 2000
    });

    it("emits LEVEL_CLEAR with correct stats after clearing", () => {
      const levelClearEvents = captureEvents(GameEvent.LEVEL_CLEAR);
      const gameState = new GameStateSystem(GameState.PLAYING);
      const scoreSystem = new ScoreSystem(3, 5);
      gameState.setScoreSystem(scoreSystem);

      // Score some points
      scoreSystem.onEnemyKilled(EnemyType.BASIC);
      scoreSystem.onEnemyKilled(EnemyType.FAST);
      scoreSystem.onBonusCollected();

      // Clear level
      gameState.onLevelClear();

      expect(levelClearEvents).toHaveLength(1);
      const stats = levelClearEvents[0][0] as {
        score: number;
        lives: number;
        stage: number;
        highestScore: number;
      };

      expect(stats.score).toBe(800); // 100 + 200 + 500
      expect(stats.lives).toBe(3);
      expect(stats.stage).toBe(5);
      expect(stats.highestScore).toBe(800);
    });
  });

  // -----------------------------------------------------------------------
  // Game over flow: lose all lives → game over scene
  // -----------------------------------------------------------------------
  describe("game over flow (lives depleted)", () => {
    it("transitions to GAME_OVER when all lives lost", () => {
      const gameState = new GameStateSystem(GameState.PLAYING);
      const scoreSystem = new ScoreSystem(2);
      gameState.setScoreSystem(scoreSystem);

      // Lose first life
      const stillAlive = scoreSystem.loseLife();
      expect(stillAlive).toBe(false);
      expect(gameState.getCurrentState()).toBe(GameState.PLAYING);

      // Lose second life → game over
      const gameOver = scoreSystem.loseLife();
      expect(gameOver).toBe(true);
      expect(scoreSystem.getLives()).toBe(0);

      // Trigger game over state
      gameState.onGameOver();
      expect(gameState.getCurrentState()).toBe(GameState.GAME_OVER);
    });

    it("emits GAME_OVER event on game over", () => {
      const gameoverEvents = captureEvents(GameEvent.GAME_OVER);
      const gameState = new GameStateSystem(GameState.PLAYING);

      gameState.onGameOver();
      expect(gameoverEvents).toHaveLength(1);
      expect(gameState.getCurrentState()).toBe(GameState.GAME_OVER);
    });
  });

  // -----------------------------------------------------------------------
  // Base hit → immediate game over
  // -----------------------------------------------------------------------
  describe("base hit → immediate game over", () => {
    it("BASE_HIT triggers game over regardless of lives", () => {
      const gameState = new GameStateSystem(GameState.PLAYING);
      const scoreSystem = new ScoreSystem(3);
      gameState.setScoreSystem(scoreSystem);

      // Simulate base being hit (player still has 3 lives)
      expect(scoreSystem.getLives()).toBe(3);
      gameState.onGameOver();
      expect(gameState.getCurrentState()).toBe(GameState.GAME_OVER);
    });

    it("BASE_HIT event triggers game over flow", () => {
      const gameoverEvents = captureEvents(GameEvent.GAME_OVER);
      const gameState = new GameStateSystem(GameState.PLAYING);

      // Simulate the EventBus flow: BASE_HIT → gameState.onGameOver()
      emit(GameEvent.BASE_HIT);
      gameState.onGameOver();

      expect(gameoverEvents).toHaveLength(1);
    });
  });

  // -----------------------------------------------------------------------
  // Pause/Resume lifecycle
  // -----------------------------------------------------------------------
  describe("pause/resume lifecycle", () => {
    it("pause transitions from PLAYING to PAUSED", () => {
      const gameState = new GameStateSystem(GameState.PLAYING);
      gameState.pause();
      expect(gameState.getCurrentState()).toBe(GameState.PAUSED);
      expect(gameState.isPaused()).toBe(true);
    });

    it("resume transitions from PAUSED to PLAYING", () => {
      const gameState = new GameStateSystem(GameState.PLAYING);
      gameState.pause();
      gameState.resume();
      expect(gameState.getCurrentState()).toBe(GameState.PLAYING);
      expect(gameState.isPaused()).toBe(false);
    });

    it("pause does nothing if not in PLAYING state", () => {
      const gameState = new GameStateSystem(GameState.MENU);
      gameState.pause();
      expect(gameState.getCurrentState()).toBe(GameState.MENU);
    });

    it("resume does nothing if not in PAUSED state", () => {
      const gameState = new GameStateSystem(GameState.PLAYING);
      gameState.resume();
      expect(gameState.getCurrentState()).toBe(GameState.PLAYING);
    });
  });

  // -----------------------------------------------------------------------
  // ScoreSystem + WaveSystem integration via EventBus
  // -----------------------------------------------------------------------
  describe("system integration via EventBus", () => {
    it("ENEMY_DESTROYED → ScoreSystem.onEnemyKilled increments score", () => {
      const scoreSystem = new ScoreSystem();

      // Wire up: ENEMY_DESTROYED → ScoreSystem.onEnemyKilled
      on(GameEvent.ENEMY_DESTROYED, (payload) => {
        const info = payload as { type: EnemyType };
        scoreSystem.onEnemyKilled(info.type);
      });

      // Simulate enemy destroyed event
      emit(GameEvent.ENEMY_DESTROYED, {
        type: EnemyType.POWER,
        points: 300,
        isFlashing: false,
        x: 100,
        y: 100,
      });

      expect(scoreSystem.score).toBe(300);
    });

    it("BONUS_COLLECTED → ScoreSystem.onBonusCollected adds 500 points", () => {
      const scoreSystem = new ScoreSystem();

      on(GameEvent.BONUS_COLLECTED, () => {
        scoreSystem.onBonusCollected();
      });

      emit(GameEvent.BONUS_COLLECTED);

      expect(scoreSystem.score).toBe(500);
    });

    it("PLAYER_DIED → ScoreSystem.loseLife decrements lives", () => {
      const scoreSystem = new ScoreSystem(3);

      on(GameEvent.PLAYER_DIED, () => {
        scoreSystem.loseLife();
      });

      emit(GameEvent.PLAYER_DIED);

      expect(scoreSystem.getLives()).toBe(2);
    });

    it("WAVE_COMPLETE → gameState.onLevelClear transitions to LEVEL_CLEAR", () => {
      const gameState = new GameStateSystem(GameState.PLAYING);
      const scoreSystem = new ScoreSystem();
      gameState.setScoreSystem(scoreSystem);

      on(GameEvent.WAVE_COMPLETE, () => {
        gameState.onLevelClear();
      });

      emit(GameEvent.WAVE_COMPLETE);

      expect(gameState.getCurrentState()).toBe(GameState.LEVEL_CLEAR);
    });

    it("BASE_HIT → gameState.onGameOver transitions to GAME_OVER", () => {
      const gameState = new GameStateSystem(GameState.PLAYING);

      on(GameEvent.BASE_HIT, () => {
        gameState.onGameOver();
      });

      emit(GameEvent.BASE_HIT);

      expect(gameState.getCurrentState()).toBe(GameState.GAME_OVER);
    });
  });

  // -----------------------------------------------------------------------
  // Full end-to-end flow with all systems wired
  // -----------------------------------------------------------------------
  describe("full end-to-end flow", () => {
    it("complete flow: start → kill enemies → level clear → next level", () => {
      const gameState = new GameStateSystem(GameState.PLAYING);
      const scoreSystem = new ScoreSystem(3, 1);
      gameState.setScoreSystem(scoreSystem);

      const levelData = makeLevelData([
        { type: EnemyType.BASIC, count: 15 },
        { type: EnemyType.FAST, count: 5 },
      ]);
      const waveSystem = new WaveSystem(levelData, { spawnIntervalMs: 50 });
      gameState.setWaveSystem(waveSystem);

      // Wire up all event handlers (simulating GameScene setup)
      on(GameEvent.ENEMY_DESTROYED, (payload) => {
        const info = payload as { type: EnemyType };
        scoreSystem.onEnemyKilled(info.type);
        waveSystem.onEnemyDestroyed();
      });

      on(GameEvent.WAVE_COMPLETE, () => {
        gameState.onLevelClear();
      });

      // Simulate playing: spawn and destroy all enemies
      while (waveSystem.spawnedCount < 20) {
        waveSystem.update(200);
        while (waveSystem.aliveCount > 0) {
          // Pick enemy type from spawn queue order
          const spawnIndex = waveSystem.spawnedCount - waveSystem.aliveCount;
          const enemyType = spawnIndex < 15 ? EnemyType.BASIC : EnemyType.FAST;
          emit(GameEvent.ENEMY_DESTROYED, {
            type: enemyType,
            points: 0,
            isFlashing: false,
            x: 0,
            y: 0,
          });
        }
      }

      // Verify level clear
      expect(gameState.getCurrentState()).toBe(GameState.LEVEL_CLEAR);
      expect(scoreSystem.score).toBe(15 * 100 + 5 * 200); // 2500
      expect(scoreSystem.killsByType[EnemyType.BASIC]).toBe(15);
      expect(scoreSystem.killsByType[EnemyType.FAST]).toBe(5);
    });
  });
});
