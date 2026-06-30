import { vi } from "vitest";

vi.mock("phaser", () => ({
  Events: {
    EventEmitter: class EventEmitter {
      private listeners = new Map<string, Array<(...args: unknown[]) => void>>();
      on(event: string, handler: (...args: unknown[]) => void) {
        if (!this.listeners.has(event)) this.listeners.set(event, []);
        this.listeners.get(event)!.push(handler);
      }
      once(event: string, handler: (...args: unknown[]) => void) {
        const wrapped = (...args: unknown[]) => { handler(...args); this.off(event, wrapped); };
        this.on(event, wrapped);
      }
      emit(event: string, ...args: unknown[]) {
        for (const h of [...(this.listeners.get(event) || [])]) h(...args);
      }
      off(event: string, handler?: (...args: unknown[]) => void) {
        if (!handler) { this.listeners.delete(event); return; }
        this.listeners.set(event, (this.listeners.get(event) || []).filter((h) => h !== handler));
      }
      removeAllListeners() { this.listeners.clear(); }
    },
  },
  default: {},
}));

import { beforeEach, describe, expect, it } from "vitest";
import { GameEvent, eventBus } from "@/systems/EventBus";
import { Base } from "@/entities/Base";

function createMockGraphics() {
  return {
    fillStyle: vi.fn().mockReturnThis(),
    fillCircle: vi.fn().mockReturnThis(),
    lineStyle: vi.fn().mockReturnThis(),
    strokeCircle: vi.fn().mockReturnThis(),
    fillTriangle: vi.fn().mockReturnThis(),
    strokeRoundedRect: vi.fn().mockReturnThis(),
    setPosition: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    clear: vi.fn(),
    destroy: vi.fn(),
  };
}

function createMockPhysicsSprite() {
  return {
    setDisplaySize: vi.fn().mockReturnThis(),
    setImmovable: vi.fn().mockReturnThis(),
    setCollideWorldBounds: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    setVisible: vi.fn().mockReturnThis(),
    setActive: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
  };
}

function createMockScene() {
  const graphics = createMockGraphics();
  const sprite = createMockPhysicsSprite();

  return {
    add: {
      graphics: vi.fn(() => graphics),
    },
    physics: {
      add: {
        sprite: vi.fn(() => sprite),
      },
    },
    tweens: {
      add: vi.fn(),
    },
  } as unknown as Phaser.Scene;
}

beforeEach(() => {
  eventBus.removeAllListeners();
});

describe("Base", () => {
  let scene: Phaser.Scene;

  beforeEach(() => {
    scene = createMockScene();
  });

  describe("construction", () => {
    it("creates the base graphics and sprite", () => {
      const base = new Base(scene);

      expect(base.isDestroyed).toBe(false);
      expect((scene.add as any).graphics).toHaveBeenCalled();
      expect((scene.physics.add as any).sprite).toHaveBeenCalled();
    });
  });

  describe("takeDamage", () => {
    it("marks base as destroyed", () => {
      const base = new Base(scene);
      base.takeDamage();

      expect(base.isDestroyed).toBe(true);
    });

    it("does nothing when already destroyed", () => {
      const base = new Base(scene);
      base.takeDamage();
      base.takeDamage();

      expect(base.isDestroyed).toBe(true);
    });
  });

  describe("destroy", () => {
    it("destroys the graphics and sprite", () => {
      const base = new Base(scene);
      base.destroy();

      const g = base.graphics as unknown as ReturnType<typeof createMockGraphics>;
      expect(g.destroy).toHaveBeenCalled();
    });

    it("emits GAME_OVER event", () => {
      const base = new Base(scene);
      let gameOverEmitted = false;
      eventBus.on(GameEvent.GAME_OVER, () => { gameOverEmitted = true; });

      base.destroy();

      expect(gameOverEmitted).toBe(true);
    });
  });
});
