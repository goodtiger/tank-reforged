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
import { EnemyTank } from "@/entities/EnemyTank";
import { GameEvent, eventBus } from "@/systems/EventBus";
import { Tank } from "@/entities/Tank";
import { PowerUpSystem, PowerUpSystemCallbacks } from "@/systems/PowerUpSystem";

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
      delayedCall: vi.fn((_delay: number, cb: () => void) => {
        cb();
        return { remove: vi.fn() };
      }),
    },
  } as unknown as Phaser.Scene;
}

function createMockEnemy(isDestroyed = false, isFrozen = false) {
  const enemy: { hp: number; destroyed: boolean } = { hp: 1, destroyed: isDestroyed };
  return {
    sprite: {
      x: 100,
      y: 100,
      setVelocity: vi.fn(),
      setAlpha: vi.fn(),
      setTint: vi.fn(),
      body: { enable: true },
    },
    get isDestroyed() { return enemy.destroyed; },
    isFrozen,
    type: "basic" as const,
    get hp() { return enemy.hp; },
    freeze: vi.fn(),
    thaw: vi.fn(),
    takeDamage: vi.fn((dmg: number) => {
      enemy.hp -= dmg;
      if (enemy.hp <= 0) {
        enemy.destroyed = true;
      }
      return enemy.hp <= 0;
    }),
  } as unknown as EnemyTank;
}

function createMockTank() {
  return {
    sprite: { setVelocity: vi.fn(), setAlpha: vi.fn(), body: { enable: true } },
    upgradeFire: vi.fn(() => true),
    grantInvincibility: vi.fn(),
    addLife: vi.fn(),
    isDestroyed: false,
  } as unknown as Tank;
}

function createCallbacks(overrides: Partial<PowerUpSystemCallbacks> = {}): PowerUpSystemCallbacks {
  return {
    getAllEnemies: vi.fn(() => []),
    fortifyBase: vi.fn(),
    ...overrides,
  };
}

describe("PowerUpSystem", () => {
  let scene: Phaser.Scene;
  let callbacks: PowerUpSystemCallbacks;
  let system: PowerUpSystem;

  beforeEach(() => {
    scene = createMockScene();
    callbacks = createCallbacks();
    system = new PowerUpSystem(scene, callbacks);
  });

  afterEach(() => {
    eventBus.removeAllListeners();
  });

  describe("spawnBonus", () => {
    it("creates a bonus at the given position and type", () => {
      const bonus = system.spawnBonus({ x: 200, y: 300 }, BonusType.STAR);

      expect(bonus.type).toBe(BonusType.STAR);
      expect(bonus.position).toEqual({ x: 200, y: 300 });
    });

    it("emits BONUS_SPAWNED event", () => {
      const handler = vi.fn();
      eventBus.on(GameEvent.BONUS_SPAWNED, handler);

      system.spawnBonus({ x: 100, y: 200 }, BonusType.CLOCK);

      expect(handler).toHaveBeenCalledWith({ type: BonusType.CLOCK, x: 100, y: 200 });
    });

    it("adds bonus to internal list", () => {
      system.spawnBonus({ x: 100, y: 200 }, BonusType.STAR);
      system.spawnBonus({ x: 300, y: 400 }, BonusType.HELMET);

      expect(system.bonuses.length).toBe(2);
    });
  });

  describe("spawnRandomBonus", () => {
    it("spawns a bonus at one of the predefined positions", () => {
      const bonus = system.spawnRandomBonus();

      expect(bonus).toBeDefined();
      expect(bonus.active).toBe(true);
    });

    it("emits BONUS_SPAWNED event", () => {
      const handler = vi.fn();
      eventBus.on(GameEvent.BONUS_SPAWNED, handler);

      system.spawnRandomBonus();

      expect(handler).toHaveBeenCalled();
    });
  });

  describe("collectBonus", () => {
    it("emits BONUS_COLLECTED with 500 points", () => {
      const handler = vi.fn();
      eventBus.on(GameEvent.BONUS_COLLECTED, handler);

      const bonus = system.spawnBonus({ x: 100, y: 200 }, BonusType.STAR);
      const tank = createMockTank();
      system.collectBonus(bonus, tank);

      expect(handler).toHaveBeenCalledWith({ type: BonusType.STAR, points: 500 });
    });

    it("STAR upgrades fire level on PlayerTank", () => {
      const bonus = system.spawnBonus({ x: 100, y: 200 }, BonusType.STAR);
      const tank = createMockTank();
      system.collectBonus(bonus, tank);

      expect((tank as any).upgradeFire).toHaveBeenCalled();
    });

    it("GRENADE destroys all enemies on screen", () => {
      const enemies = [createMockEnemy(), createMockEnemy(), createMockEnemy()];
      callbacks = createCallbacks({ getAllEnemies: vi.fn(() => enemies) });
      system = new PowerUpSystem(scene, callbacks);

      const bonus = system.spawnBonus({ x: 100, y: 200 }, BonusType.GRENADE);
      const tank = createMockTank();
      system.collectBonus(bonus, tank);

      for (const enemy of enemies) {
        expect(enemy.takeDamage).toHaveBeenCalledWith(1);
      }
    });

    it("GRENADE emits ENEMY_DESTROYED for each enemy", () => {
      const handler = vi.fn();
      eventBus.on(GameEvent.ENEMY_DESTROYED, handler);

      const enemies = [createMockEnemy(), createMockEnemy()];
      callbacks = createCallbacks({ getAllEnemies: vi.fn(() => enemies) });
      system = new PowerUpSystem(scene, callbacks);

      const bonus = system.spawnBonus({ x: 100, y: 200 }, BonusType.GRENADE);
      system.collectBonus(bonus, createMockTank());

      expect(handler).toHaveBeenCalledTimes(2);
    });

    it("CLOCK freezes all enemies", () => {
      const enemies = [createMockEnemy(), createMockEnemy()];
      callbacks = createCallbacks({ getAllEnemies: vi.fn(() => enemies) });
      system = new PowerUpSystem(scene, callbacks);

      const bonus = system.spawnBonus({ x: 100, y: 200 }, BonusType.CLOCK);
      system.collectBonus(bonus, createMockTank());

      for (const enemy of enemies) {
        expect(enemy.freeze).toHaveBeenCalled();
      }
    });

    it("CLOCK emits ENEMY_FROZEN for each enemy", () => {
      const handler = vi.fn();
      eventBus.on(GameEvent.ENEMY_FROZEN, handler);

      const enemies = [createMockEnemy(), createMockEnemy()];
      callbacks = createCallbacks({ getAllEnemies: vi.fn(() => enemies) });
      system = new PowerUpSystem(scene, callbacks);

      const bonus = system.spawnBonus({ x: 100, y: 200 }, BonusType.CLOCK);
      system.collectBonus(bonus, createMockTank());

      expect(handler).toHaveBeenCalledTimes(2);
    });

    it("HELMET grants invincibility", () => {
      const bonus = system.spawnBonus({ x: 100, y: 200 }, BonusType.HELMET);
      const tank = createMockTank();
      system.collectBonus(bonus, tank);

      expect(tank.grantInvincibility).toHaveBeenCalled();
    });

    it("SHOVEL fortifies base", () => {
      const bonus = system.spawnBonus({ x: 100, y: 200 }, BonusType.SHOVEL);
      system.collectBonus(bonus, createMockTank());

      expect(callbacks.fortifyBase).toHaveBeenCalledWith(15000);
    });

    it("SHOVEL emits BASE_FORTIFIED event", () => {
      const handler = vi.fn();
      eventBus.on(GameEvent.BASE_FORTIFIED, handler);

      const bonus = system.spawnBonus({ x: 100, y: 200 }, BonusType.SHOVEL);
      system.collectBonus(bonus, createMockTank());

      expect(handler).toHaveBeenCalledWith({ duration: 15000 });
    });

    it("TANK adds life to player", () => {
      const bonus = system.spawnBonus({ x: 100, y: 200 }, BonusType.TANK);
      const tank = createMockTank();
      system.collectBonus(bonus, tank);

      expect((tank as any).addLife).toHaveBeenCalled();
    });
  });

  describe("update", () => {
    it("updates all active bonuses", () => {
      system.spawnBonus({ x: 100, y: 200 }, BonusType.STAR);
      system.spawnBonus({ x: 300, y: 400 }, BonusType.CLOCK);

      system.update(100);

      expect(system.bonuses.length).toBe(2);
    });

    it("removes expired bonuses", () => {
      system.spawnBonus({ x: 100, y: 200 }, BonusType.STAR);
      system.spawnBonus({ x: 300, y: 400 }, BonusType.CLOCK);

      system.update(10001);

      expect(system.bonuses.length).toBe(0);
    });

    it("emits BONUS_EXPIRED when bonuses expire", () => {
      const handler = vi.fn();
      eventBus.on(GameEvent.BONUS_EXPIRED, handler);

      system.spawnBonus({ x: 100, y: 200 }, BonusType.STAR);
      system.update(10001);

      expect(handler).toHaveBeenCalled();
    });
  });

  describe("clearAllBonuses", () => {
    it("removes all active bonuses", () => {
      system.spawnBonus({ x: 100, y: 200 }, BonusType.STAR);
      system.spawnBonus({ x: 300, y: 400 }, BonusType.CLOCK);
      system.spawnBonus({ x: 500, y: 600 }, BonusType.HELMET);

      system.clearAllBonuses();

      expect(system.bonuses.length).toBe(0);
    });
  });
});
