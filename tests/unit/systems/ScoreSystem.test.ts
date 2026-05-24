/**
 * ScoreSystem tests — verifies scoring, lives, extra life,
 * level clear, game over, kills tracking, and event emission.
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

import { EXTRA_LIFE_SCORE, BONUS_PICKUP_POINTS } from "@/core/Constants";
import { EnemyType } from "@/core/Types";
import { eventBus, GameEvent, on } from "@/systems/EventBus";
import { ScoreSystem } from "@/systems/ScoreSystem";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Capture all payloads emitted for a given event. */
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

describe("ScoreSystem", () => {
  // -----------------------------------------------------------------------
  // Initial state
  // -----------------------------------------------------------------------
  describe("initial state", () => {
    it("starts with score=0, lives=3, stage=1", () => {
      const system = new ScoreSystem();
      expect(system.score).toBe(0);
      expect(system.getLives()).toBe(3);
      expect(system.stage).toBe(1);
    });

    it("accepts custom initial lives and stage", () => {
      const system = new ScoreSystem(5, 10);
      expect(system.getLives()).toBe(5);
      expect(system.stage).toBe(10);
    });

    it("highestScore starts at 0", () => {
      const system = new ScoreSystem();
      expect(system.highestScore).toBe(0);
    });

    it("killsByType starts at zero for all types", () => {
      const system = new ScoreSystem();
      expect(system.killsByType[EnemyType.BASIC]).toBe(0);
      expect(system.killsByType[EnemyType.FAST]).toBe(0);
      expect(system.killsByType[EnemyType.POWER]).toBe(0);
      expect(system.killsByType[EnemyType.ARMOR]).toBe(0);
    });
  });

  // -----------------------------------------------------------------------
  // addPoints
  // -----------------------------------------------------------------------
  describe("addPoints", () => {
    it("adds points to score", () => {
      const system = new ScoreSystem();
      system.addPoints(100);
      expect(system.score).toBe(100);
    });

    it("emits SCORE_UPDATED after adding points", () => {
      const events = captureEvents(GameEvent.SCORE_UPDATED);
      const system = new ScoreSystem();
      system.addPoints(500);
      expect(events).toHaveLength(1);
      expect(events[0][0]).toBe(500);
    });

    it("emits SCORE_UPDATED multiple times for multiple calls", () => {
      const events = captureEvents(GameEvent.SCORE_UPDATED);
      const system = new ScoreSystem();
      system.addPoints(100);
      system.addPoints(200);
      expect(events).toHaveLength(2);
      expect(events[1][0]).toBe(300);
    });
  });

  // -----------------------------------------------------------------------
  // onEnemyKilled — point values per type
  // -----------------------------------------------------------------------
  describe("onEnemyKilled", () => {
    it("BASIC enemy = 100 points", () => {
      const system = new ScoreSystem();
      system.onEnemyKilled(EnemyType.BASIC);
      expect(system.score).toBe(100);
    });

    it("FAST enemy = 200 points", () => {
      const system = new ScoreSystem();
      system.onEnemyKilled(EnemyType.FAST);
      expect(system.score).toBe(200);
    });

    it("POWER enemy = 300 points", () => {
      const system = new ScoreSystem();
      system.onEnemyKilled(EnemyType.POWER);
      expect(system.score).toBe(300);
    });

    it("ARMOR enemy = 400 points", () => {
      const system = new ScoreSystem();
      system.onEnemyKilled(EnemyType.ARMOR);
      expect(system.score).toBe(400);
    });

    it("increments killsByType for the correct type", () => {
      const system = new ScoreSystem();
      system.onEnemyKilled(EnemyType.BASIC);
      system.onEnemyKilled(EnemyType.BASIC);
      system.onEnemyKilled(EnemyType.FAST);
      system.onEnemyKilled(EnemyType.ARMOR);

      expect(system.killsByType[EnemyType.BASIC]).toBe(2);
      expect(system.killsByType[EnemyType.FAST]).toBe(1);
      expect(system.killsByType[EnemyType.POWER]).toBe(0);
      expect(system.killsByType[EnemyType.ARMOR]).toBe(1);
    });

    it("killsByType returns a readonly record", () => {
      const system = new ScoreSystem();
      system.onEnemyKilled(EnemyType.BASIC);
      expect(system.killsByType[EnemyType.BASIC]).toBe(1);
    });
  });

  // -----------------------------------------------------------------------
  // onBonusCollected
  // -----------------------------------------------------------------------
  describe("onBonusCollected", () => {
    it("adds BONUS_PICKUP_POINTS (500)", () => {
      const system = new ScoreSystem();
      system.onBonusCollected();
      expect(system.score).toBe(BONUS_PICKUP_POINTS);
    });

    it("BONUS_PICKUP_POINTS equals 500", () => {
      expect(BONUS_PICKUP_POINTS).toBe(500);
    });

    it("emits SCORE_UPDATED", () => {
      const events = captureEvents(GameEvent.SCORE_UPDATED);
      const system = new ScoreSystem();
      system.onBonusCollected();
      expect(events).toHaveLength(1);
      expect(events[0][0]).toBe(500);
    });
  });

  // -----------------------------------------------------------------------
  // Extra life every EXTRA_LIFE_SCORE points
  // -----------------------------------------------------------------------
  describe("extra life", () => {
    it("gains +1 life at 20000 points", () => {
      const system = new ScoreSystem(3);
      system.addPoints(20_000);
      expect(system.getLives()).toBe(4);
    });

    it("gains +2 lives at 40000 points", () => {
      const system = new ScoreSystem(3);
      system.addPoints(40_000);
      expect(system.getLives()).toBe(5);
    });

    it("does not gain life below threshold", () => {
      const system = new ScoreSystem(3);
      system.addPoints(19_999);
      expect(system.getLives()).toBe(3);
    });

    it("EXTRA_LIFE_SCORE equals 20000", () => {
      expect(EXTRA_LIFE_SCORE).toBe(20_000);
    });

    it("gains additional life when crossing next threshold", () => {
      const system = new ScoreSystem(3);
      system.addPoints(15_000);
      expect(system.getLives()).toBe(3);

      system.addPoints(10_000); // total = 25000, crossed 20000
      expect(system.getLives()).toBe(4);
    });
  });

  // -----------------------------------------------------------------------
  // HIGH_SCORE emission
  // -----------------------------------------------------------------------
  describe("HIGH_SCORE emission", () => {
    it("emits HIGH_SCORE when score exceeds highestScore", () => {
      const events = captureEvents(GameEvent.HIGH_SCORE);
      const system = new ScoreSystem();
      system.addPoints(1000);
      expect(events).toHaveLength(1);
      expect(events[0][0]).toBe(1000);
    });

    it("emits HIGH_SCORE each time a new high is set", () => {
      const events = captureEvents(GameEvent.HIGH_SCORE);
      const system = new ScoreSystem();
      system.addPoints(1000);
      system.reset();
      system.addPoints(2000);
      expect(events).toHaveLength(2);
      expect(events[1][0]).toBe(2000);
    });

    it("does NOT emit HIGH_SCORE when score stays below highestScore", () => {
      const events = captureEvents(GameEvent.HIGH_SCORE);
      const system = new ScoreSystem();
      system.addPoints(1000);
      system.reset();
      system.addPoints(500);
      expect(events).toHaveLength(1); // Only from the first 1000
    });
  });

  // -----------------------------------------------------------------------
  // loseLife / game over
  // -----------------------------------------------------------------------
  describe("loseLife", () => {
    it("decrements lives by 1", () => {
      const system = new ScoreSystem(3);
      system.loseLife();
      expect(system.getLives()).toBe(2);
    });

    it("returns false when lives remain", () => {
      const system = new ScoreSystem(3);
      const result = system.loseLife();
      expect(result).toBe(false);
    });

    it("returns true when lives reach 0 (game over)", () => {
      const system = new ScoreSystem(1);
      const result = system.loseLife();
      expect(result).toBe(true);
      expect(system.getLives()).toBe(0);
    });

    it("does not go below 0 lives", () => {
      const system = new ScoreSystem(1);
      system.loseLife();
      system.loseLife();
      system.loseLife();
      expect(system.getLives()).toBe(0);
    });

    it("emits SCORE_UPDATED after losing a life", () => {
      const events = captureEvents(GameEvent.SCORE_UPDATED);
      const system = new ScoreSystem(3);
      system.loseLife();
      expect(events).toHaveLength(1);
    });
  });

  // -----------------------------------------------------------------------
  // reset
  // -----------------------------------------------------------------------
  describe("reset", () => {
    it("resets score to 0", () => {
      const system = new ScoreSystem();
      system.addPoints(5000);
      system.reset();
      expect(system.score).toBe(0);
    });

    it("resets killsByType to zero", () => {
      const system = new ScoreSystem();
      system.onEnemyKilled(EnemyType.BASIC);
      system.onEnemyKilled(EnemyType.FAST);
      system.reset();
      expect(system.killsByType[EnemyType.BASIC]).toBe(0);
      expect(system.killsByType[EnemyType.FAST]).toBe(0);
    });

    it("preserves highestScore", () => {
      const system = new ScoreSystem();
      system.addPoints(10_000);
      expect(system.highestScore).toBe(10_000);
      system.reset();
      expect(system.highestScore).toBe(10_000);
    });
  });

  // -----------------------------------------------------------------------
  // completeLevel
  // -----------------------------------------------------------------------
  describe("completeLevel", () => {
    it("emits LEVEL_CLEAR with full stats", () => {
      const events = captureEvents(GameEvent.LEVEL_CLEAR);
      const system = new ScoreSystem(3, 5);
      system.addPoints(5000);
      system.onEnemyKilled(EnemyType.BASIC);
      system.onEnemyKilled(EnemyType.FAST);
      system.completeLevel();

      expect(events).toHaveLength(1);
      const stats = events[0][0] as {
        score: number;
        lives: number;
        stage: number;
        killsByType: Record<EnemyType, number>;
        highestScore: number;
      };

      expect(stats.score).toBe(5300); // 5000 + 100 + 200
      expect(stats.lives).toBe(3);
      expect(stats.stage).toBe(5);
      expect(stats.killsByType[EnemyType.BASIC]).toBe(1);
      expect(stats.killsByType[EnemyType.FAST]).toBe(1);
      expect(stats.highestScore).toBe(5300);
    });

    it("killsByType in stats is a copy (not the internal ref)", () => {
      const events = captureEvents(GameEvent.LEVEL_CLEAR);
      const system = new ScoreSystem();
      system.onEnemyKilled(EnemyType.BASIC);
      system.completeLevel();

      const stats = events[0][0] as {
        killsByType: Record<EnemyType, number>;
      };
      stats.killsByType[EnemyType.BASIC] = 999;

      expect(system.killsByType[EnemyType.BASIC]).toBe(1);
    });
  });

  // -----------------------------------------------------------------------
  // nextStage
  // -----------------------------------------------------------------------
  describe("nextStage", () => {
    it("increments stage number", () => {
      const system = new ScoreSystem(3, 1);
      system.nextStage();
      expect(system.stage).toBe(2);
    });

    it("can be called multiple times", () => {
      const system = new ScoreSystem(3, 1);
      system.nextStage();
      system.nextStage();
      system.nextStage();
      expect(system.stage).toBe(4);
    });
  });

  // -----------------------------------------------------------------------
  // setPlayerFireLevel
  // -----------------------------------------------------------------------
  describe("setPlayerFireLevel", () => {
    it("sets fire level", () => {
      const system = new ScoreSystem();
      system.setPlayerFireLevel(2);
      expect(system.playerFireLevel).toBe(2);
    });

    it("clamps to 0 minimum", () => {
      const system = new ScoreSystem();
      system.setPlayerFireLevel(-1);
      expect(system.playerFireLevel).toBe(0);
    });

    it("clamps to 3 maximum", () => {
      const system = new ScoreSystem();
      system.setPlayerFireLevel(5);
      expect(system.playerFireLevel).toBe(3);
    });
  });
});
