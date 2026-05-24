import { vi } from "vitest";

vi.mock("phaser", () => ({
  default: {
    Math: {
      Vector2: class Vector2 {
        constructor(public x: number, public y: number) {}
      },
    },
  },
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
}));

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BonusType } from "@/core/Types";
import { Bonus } from "@/entities/Bonus";
import { Tank } from "@/entities/Tank";
import { GameEvent, eventBus } from "@/systems/EventBus";

function createMockSprite() {
  return {
    x: 100,
    y: 200,
    setScale: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    setAlpha: vi.fn().mockReturnThis(),
    setY: vi.fn(),
    destroy: vi.fn(),
  };
}

function createMockGraphics() {
  return {
    fillStyle: vi.fn().mockReturnThis(),
    fillCircle: vi.fn().mockReturnThis(),
    fillPoints: vi.fn().mockReturnThis(),
    fillRect: vi.fn().mockReturnThis(),
    fillRoundedRect: vi.fn().mockReturnThis(),
    lineStyle: vi.fn().mockReturnThis(),
    lineBetween: vi.fn().mockReturnThis(),
    moveTo: vi.fn().mockReturnThis(),
    lineTo: vi.fn().mockReturnThis(),
    closePath: vi.fn().mockReturnThis(),
    fillPath: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
    generateTexture: vi.fn(),
  };
}

function createMockScene() {
  const sprite = createMockSprite();
  const graphics = createMockGraphics();

  return {
    add: {
      sprite: vi.fn(() => sprite),
      graphics: vi.fn(() => graphics),
    },
    textures: {
      generate: vi.fn(),
    },
    time: {
      now: 0,
    },
  } as unknown as Phaser.Scene;
}

describe("Bonus", () => {
  let scene: Phaser.Scene;

  beforeEach(() => {
    scene = createMockScene();
  });

  afterEach(() => {
    eventBus.removeAllListeners();
  });

  describe("construction", () => {
    it("creates a bonus with STAR type", () => {
      const bonus = new Bonus(scene, 100, 200, BonusType.STAR);

      expect(bonus.type).toBe(BonusType.STAR);
      expect(bonus.active).toBe(true);
      expect(bonus.isExpired).toBe(false);
    });

    it("creates a bonus with GRENADE type", () => {
      const bonus = new Bonus(scene, 100, 200, BonusType.GRENADE);
      expect(bonus.type).toBe(BonusType.GRENADE);
    });

    it("creates a bonus with CLOCK type", () => {
      const bonus = new Bonus(scene, 100, 200, BonusType.CLOCK);
      expect(bonus.type).toBe(BonusType.CLOCK);
    });

    it("creates a bonus with HELMET type", () => {
      const bonus = new Bonus(scene, 100, 200, BonusType.HELMET);
      expect(bonus.type).toBe(BonusType.HELMET);
    });

    it("creates a bonus with SHOVEL type", () => {
      const bonus = new Bonus(scene, 100, 200, BonusType.SHOVEL);
      expect(bonus.type).toBe(BonusType.SHOVEL);
    });

    it("creates a bonus with TANK type", () => {
      const bonus = new Bonus(scene, 100, 200, BonusType.TANK);
      expect(bonus.type).toBe(BonusType.TANK);
    });

    it("sets correct position", () => {
      const bonus = new Bonus(scene, 150, 250, BonusType.STAR);
      expect(bonus.position).toEqual({ x: 150, y: 250 });
    });
  });

  describe("floating animation", () => {
    it("updates sprite y position with sine wave", () => {
      const bonus = new Bonus(scene, 100, 200, BonusType.STAR);
      const sprite = bonus.sprite as unknown as ReturnType<typeof createMockSprite>;

      bonus.update(250);
      expect(sprite.setY).toHaveBeenCalled();
    });

    it("maintains position after full cycle", () => {
      const bonus = new Bonus(scene, 100, 200, BonusType.STAR);
      const sprite = bonus.sprite as unknown as ReturnType<typeof createMockSprite>;

      bonus.update(1000);
      const lastCall = sprite.setY.mock.calls[sprite.setY.mock.calls.length - 1][0];
      expect(lastCall).toBeCloseTo(200, 0);
    });
  });

  describe("expiry timer", () => {
    it("expires after duration passes", () => {
      const bonus = new Bonus(scene, 100, 200, BonusType.STAR);

      bonus.update(5000);
      expect(bonus.isExpired).toBe(false);

      bonus.update(5001);
      expect(bonus.isExpired).toBe(true);
      expect(bonus.active).toBe(false);
    });

    it("emits BONUS_EXPIRED when expiring", () => {
      const handler = vi.fn();
      eventBus.on(GameEvent.BONUS_EXPIRED, handler);

      const bonus = new Bonus(scene, 100, 200, BonusType.CLOCK);
      bonus.update(10001);

      expect(handler).toHaveBeenCalledWith({ type: BonusType.CLOCK });
    });

    it("does not double-expire", () => {
      const handler = vi.fn();
      eventBus.on(GameEvent.BONUS_EXPIRED, handler);

      const bonus = new Bonus(scene, 100, 200, BonusType.STAR);
      bonus.update(10001);
      bonus.update(1000);

      expect(handler).toHaveBeenCalledTimes(1);
    });
  });

  describe("collect", () => {
    it("emits BONUS_COLLECTED with type and points", () => {
      const handler = vi.fn();
      eventBus.on(GameEvent.BONUS_COLLECTED, handler);

      const bonus = new Bonus(scene, 100, 200, BonusType.STAR);
      const mockTank = {
        sprite: { setVelocity: vi.fn(), setAlpha: vi.fn(), body: { enable: true } },
        upgradeFire: vi.fn(),
        grantInvincibility: vi.fn(),
        isDestroyed: false,
      } as unknown as Tank;

      bonus.collect(mockTank);

      expect(handler).toHaveBeenCalledWith({ type: BonusType.STAR, points: 500 });
    });

    it("deactivates bonus after collection", () => {
      const bonus = new Bonus(scene, 100, 200, BonusType.STAR);
      const mockTank = {
        sprite: { setVelocity: vi.fn(), setAlpha: vi.fn(), body: { enable: true } },
        upgradeFire: vi.fn(),
        grantInvincibility: vi.fn(),
        isDestroyed: false,
      } as unknown as Tank;

      bonus.collect(mockTank);

      expect(bonus.active).toBe(false);
    });

    it("does nothing if bonus is already expired", () => {
      const handler = vi.fn();
      eventBus.on(GameEvent.BONUS_COLLECTED, handler);

      const bonus = new Bonus(scene, 100, 200, BonusType.STAR);
      bonus.update(10001);

      const mockTank = {
        sprite: { setVelocity: vi.fn(), setAlpha: vi.fn(), body: { enable: true } },
        upgradeFire: vi.fn(),
        grantInvincibility: vi.fn(),
        isDestroyed: false,
      } as unknown as Tank;

      bonus.collect(mockTank);

      expect(handler).not.toHaveBeenCalled();
    });

    it("upgrades fire level for STAR on PlayerTank", () => {
      const bonus = new Bonus(scene, 100, 200, BonusType.STAR);
      const mockPlayerTank = {
        sprite: { setVelocity: vi.fn(), setAlpha: vi.fn(), body: { enable: true } },
        upgradeFire: vi.fn(() => true),
        grantInvincibility: vi.fn(),
        isDestroyed: false,
      } as unknown as Tank;

      bonus.collect(mockPlayerTank);

      expect((mockPlayerTank as any).upgradeFire).toHaveBeenCalled();
    });

    it("grants invincibility for HELMET", () => {
      const bonus = new Bonus(scene, 100, 200, BonusType.HELMET);
      const mockTank = {
        sprite: { setVelocity: vi.fn(), setAlpha: vi.fn(), body: { enable: true } },
        upgradeFire: vi.fn(),
        grantInvincibility: vi.fn(),
        isDestroyed: false,
      } as unknown as Tank;

      bonus.collect(mockTank);

      expect(mockTank.grantInvincibility).toHaveBeenCalled();
    });

    it("adds life for TANK on PlayerTank", () => {
      const bonus = new Bonus(scene, 100, 200, BonusType.TANK);
      const mockPlayerTank = {
        sprite: { setVelocity: vi.fn(), setAlpha: vi.fn(), body: { enable: true } },
        upgradeFire: vi.fn(),
        grantInvincibility: vi.fn(),
        addLife: vi.fn(),
        isDestroyed: false,
      } as unknown as Tank;

      bonus.collect(mockPlayerTank);

      expect((mockPlayerTank as any).addLife).toHaveBeenCalled();
    });
  });

  describe("destroy", () => {
    it("deactivates bonus and destroys sprite", () => {
      const bonus = new Bonus(scene, 100, 200, BonusType.STAR);
      bonus.destroy();

      expect(bonus.active).toBe(false);
    });
  });
});
