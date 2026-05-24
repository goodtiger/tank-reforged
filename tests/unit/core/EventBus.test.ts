import { vi } from "vitest";

vi.mock("phaser", () => {
  class EventEmitter {
    private listeners = new Map<string, Array<(...args: unknown[]) => void>>();

    on(event: string, handler: (...args: unknown[]) => void) {
      if (!this.listeners.has(event)) {
        this.listeners.set(event, []);
      }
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
      const handlers = this.listeners.get(event) || [];
      for (const h of [...handlers]) {
        h(...args);
      }
    }

    off(event: string, handler?: (...args: unknown[]) => void) {
      if (!handler) {
        this.listeners.delete(event);
        return;
      }
      const handlers = this.listeners.get(event) || [];
      this.listeners.set(
        event,
        handlers.filter((h) => h !== handler),
      );
    }

    removeAllListeners() {
      this.listeners.clear();
    }
  }

  return {
    Events: { EventEmitter },
  };
});

import { describe, expect, it, beforeEach } from "vitest";
import { GameEvent, eventBus, emit, on, once, off } from "@/systems/EventBus";

beforeEach(() => {
  // Reset the shared eventBus before each test to avoid cross-test interference
  eventBus.removeAllListeners();
});

describe("GameEvent enum", () => {
  it("contains all required player events", () => {
    expect(GameEvent.PLAYER_MOVED).toBe("player:moved");
    expect(GameEvent.PLAYER_FIRED).toBe("player:fired");
    expect(GameEvent.PLAYER_DIED).toBe("player:died");
    expect(GameEvent.PLAYER_RESPAWNED).toBe("player:respawned");
    expect(GameEvent.PLAYER_POWERUP).toBe("player:powerup");
  });

  it("contains all required enemy events", () => {
    expect(GameEvent.ENEMY_SPAWNED).toBe("enemy:spawned");
    expect(GameEvent.ENEMY_FIRED).toBe("enemy:fired");
    expect(GameEvent.ENEMY_DESTROYED).toBe("enemy:destroyed");
    expect(GameEvent.ENEMY_FROZEN).toBe("enemy:frozen");
    expect(GameEvent.ENEMY_THAWED).toBe("enemy:thawed");
  });

  it("contains all required collision events", () => {
    expect(GameEvent.COLLISION_BULLET_WALL).toBe("bullet:wall");
    expect(GameEvent.COLLISION_BULLET_TANK).toBe("bullet:tank");
    expect(GameEvent.COLLISION_BULLET_BULLET).toBe("bullet:bullet");
    expect(GameEvent.COLLISION_TANK_BONUS).toBe("tank:bonus");
    expect(GameEvent.COLLISION_TANK_BASE).toBe("tank:base");
  });

  it("contains all required bonus events", () => {
    expect(GameEvent.BONUS_SPAWNED).toBe("bonus:spawned");
    expect(GameEvent.BONUS_EXPIRED).toBe("bonus:expired");
    expect(GameEvent.BONUS_COLLECTED).toBe("bonus:collected");
  });

  it("contains all required base events", () => {
    expect(GameEvent.BASE_HIT).toBe("base:hit");
    expect(GameEvent.BASE_FORTIFIED).toBe("base:fortified");
    expect(GameEvent.BASE_UNFORTIFIED).toBe("base:unfortified");
  });

  it("contains all required wave/flow events", () => {
    expect(GameEvent.WAVE_STARTED).toBe("wave:started");
    expect(GameEvent.WAVE_COMPLETE).toBe("wave:complete");
    expect(GameEvent.LEVEL_CLEAR).toBe("level:clear");
    expect(GameEvent.GAME_OVER).toBe("game:over");
    expect(GameEvent.GAME_PAUSED).toBe("game:paused");
    expect(GameEvent.GAME_RESUMED).toBe("game:resumed");
  });

  it("contains all required score events", () => {
    expect(GameEvent.SCORE_UPDATED).toBe("score:updated");
    expect(GameEvent.HIGH_SCORE).toBe("score:high");
  });

  it("contains SETTING_CHANGED event", () => {
    expect(GameEvent.SETTING_CHANGED).toBe("setting:changed");
  });
});

describe("emit and on", () => {
  it("calls handler when event is emitted", () => {
    const handler = vi.fn();
    on(GameEvent.SCORE_UPDATED, handler);
    emit(GameEvent.SCORE_UPDATED, 1000);
    expect(handler).toHaveBeenCalledWith(1000);
  });

  it("passes multiple arguments to handler", () => {
    const handler = vi.fn();
    on(GameEvent.ENEMY_SPAWNED, handler);
    emit(GameEvent.ENEMY_SPAWNED, "basic", 0, 0, true, 1);
    expect(handler).toHaveBeenCalledWith("basic", 0, 0, true, 1);
  });

  it("calls all registered handlers for the same event", () => {
    const handler1 = vi.fn();
    const handler2 = vi.fn();
    on(GameEvent.GAME_PAUSED, handler1);
    on(GameEvent.GAME_PAUSED, handler2);
    emit(GameEvent.GAME_PAUSED);
    expect(handler1).toHaveBeenCalled();
    expect(handler2).toHaveBeenCalled();
  });
});

describe("once", () => {
  it("calls handler exactly once", () => {
    const handler = vi.fn();
    once(GameEvent.LEVEL_CLEAR, handler);
    emit(GameEvent.LEVEL_CLEAR);
    emit(GameEvent.LEVEL_CLEAR);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("receives arguments on first emit", () => {
    const handler = vi.fn();
    once(GameEvent.GAME_OVER, handler);
    emit(GameEvent.GAME_OVER, "base destroyed");
    expect(handler).toHaveBeenCalledWith("base destroyed");
  });
});

describe("off", () => {
  it("removes a specific handler", () => {
    const handler1 = vi.fn();
    const handler2 = vi.fn();
    on(GameEvent.SCORE_UPDATED, handler1);
    on(GameEvent.SCORE_UPDATED, handler2);
    off(GameEvent.SCORE_UPDATED, handler1);
    emit(GameEvent.SCORE_UPDATED);
    expect(handler1).not.toHaveBeenCalled();
    expect(handler2).toHaveBeenCalled();
  });

  it("removes all handlers when no handler provided", () => {
    const handler1 = vi.fn();
    const handler2 = vi.fn();
    on(GameEvent.GAME_PAUSED, handler1);
    on(GameEvent.GAME_PAUSED, handler2);
    off(GameEvent.GAME_PAUSED);
    emit(GameEvent.GAME_PAUSED);
    expect(handler1).not.toHaveBeenCalled();
    expect(handler2).not.toHaveBeenCalled();
  });
});

describe("eventBus", () => {
  it("is an instance of Phaser Events.EventEmitter", () => {
    // Verify it has the EventEmitter interface
    expect(typeof eventBus.emit).toBe("function");
    expect(typeof eventBus.on).toBe("function");
    expect(typeof eventBus.once).toBe("function");
    expect(typeof eventBus.off).toBe("function");
    expect(typeof eventBus.removeAllListeners).toBe("function");
  });
});
