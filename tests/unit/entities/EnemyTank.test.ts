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

import { Direction } from "@/core/Direction";
import {
  ARMOR_HP,
  BULLET_SPEED_FAST,
  BULLET_SPEED_MEDIUM,
  BULLET_SPEED_SLOW,
  ENEMY_MOVE_SPEED_FAST,
  ENEMY_MOVE_SPEED_SLOW,
  FIRE_RATE_FAST,
  FIRE_RATE_MEDIUM,
  FIRE_RATE_SLOW,
  PLAYER_MOVE_SPEED_MEDIUM,
} from "@/core/Physics";
import { EnemyType } from "@/core/Types";
import { ENEMY_TYPE_STATS, EnemyTank } from "@/entities/EnemyTank";
import { eventBus, GameEvent } from "@/systems/EventBus";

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
    x: 100,
    y: 100,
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

function spriteOf(tank: EnemyTank): ReturnType<typeof createMockSprite> {
  return tank.sprite as unknown as ReturnType<typeof createMockSprite>;
}

describe("EnemyTank", () => {
  let scene: Phaser.Scene;

  beforeEach(() => {
    scene = createMockScene();
    eventBus.removeAllListeners();
  });

  describe("type stats (PRD §3.2.3)", () => {
    it("BASIC: moveSpeed=1.0, bulletSpeed=3, fireRate=60, hp=1, points=100", () => {
      const stats = ENEMY_TYPE_STATS[EnemyType.BASIC];
      expect(stats).toEqual({
        moveSpeed: ENEMY_MOVE_SPEED_SLOW,
        bulletSpeed: BULLET_SPEED_SLOW,
        fireRate: FIRE_RATE_SLOW,
        hp: 1,
        points: 100,
      });
      expect(stats.moveSpeed).toBe(1.0);
      expect(stats.bulletSpeed).toBe(3);
      expect(stats.fireRate).toBe(60);
    });

    it("FAST: moveSpeed=3.0, bulletSpeed=4, fireRate=45, hp=1, points=200", () => {
      const stats = ENEMY_TYPE_STATS[EnemyType.FAST];
      expect(stats).toEqual({
        moveSpeed: ENEMY_MOVE_SPEED_FAST,
        bulletSpeed: BULLET_SPEED_MEDIUM,
        fireRate: FIRE_RATE_MEDIUM,
        hp: 1,
        points: 200,
      });
      expect(stats.moveSpeed).toBe(3.0);
      expect(stats.bulletSpeed).toBe(4);
      expect(stats.fireRate).toBe(45);
    });

    it("POWER: moveSpeed=1.5/2.0 medium, bulletSpeed=6, fireRate=30, hp=1, points=300", () => {
      const stats = ENEMY_TYPE_STATS[EnemyType.POWER];
      expect(stats).toEqual({
        moveSpeed: PLAYER_MOVE_SPEED_MEDIUM,
        bulletSpeed: BULLET_SPEED_FAST,
        fireRate: FIRE_RATE_FAST,
        hp: 1,
        points: 300,
      });
      expect(stats.bulletSpeed).toBe(6);
      expect(stats.fireRate).toBe(30);
    });

    it("ARMOR: bulletSpeed=4, fireRate=45, hp=4, points=400", () => {
      const stats = ENEMY_TYPE_STATS[EnemyType.ARMOR];
      expect(stats).toEqual({
        moveSpeed: PLAYER_MOVE_SPEED_MEDIUM,
        bulletSpeed: BULLET_SPEED_MEDIUM,
        fireRate: FIRE_RATE_MEDIUM,
        hp: ARMOR_HP,
        points: 400,
      });
      expect(stats.hp).toBe(4);
      expect(stats.fireRate).toBe(45);
    });

    it("constructor initializes HP from per-type stats", () => {
      const basic = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
      const armor = new EnemyTank(scene, 0, 0, EnemyType.ARMOR);
      expect(basic.hp).toBe(1);
      expect(basic.maxHp).toBe(1);
      expect(armor.hp).toBe(ARMOR_HP);
      expect(armor.maxHp).toBe(ARMOR_HP);
    });
  });

  describe("armor tank tint progression", () => {
    it("applies a tint at full HP (4)", () => {
      const armor = new EnemyTank(scene, 0, 0, EnemyType.ARMOR);
      const sprite = spriteOf(armor);
      expect(sprite.setTint).toHaveBeenCalled();
      const firstTint = sprite.setTint.mock.calls.at(-1)?.[0];
      expect(typeof firstTint).toBe("number");
    });

    it("changes tint after each non-lethal hit (4→3→2→1)", () => {
      const armor = new EnemyTank(scene, 0, 0, EnemyType.ARMOR);
      const sprite = spriteOf(armor);
      const tints: number[] = [];

      sprite.setTint.mockImplementation((c: number) => {
        tints.push(c);
        return sprite;
      });

      armor.takeDamage(1);
      armor.takeDamage(1);
      armor.takeDamage(1);

      expect(armor.hp).toBe(1);
      expect(tints.length).toBe(3);
      const unique = new Set(tints);
      expect(unique.size).toBe(3);
    });

    it("non-armor tanks do not get tinted on construction", () => {
      const basic = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
      const sprite = spriteOf(basic);
      expect(sprite.setTint).not.toHaveBeenCalled();
    });

    it("dying from a fatal blow stops further tint updates", () => {
      const armor = new EnemyTank(scene, 0, 0, EnemyType.ARMOR);
      const sprite = spriteOf(armor);
      sprite.setTint.mockClear();

      armor.takeDamage(ARMOR_HP);

      expect(armor.isDestroyed).toBe(true);
      expect(sprite.setTint).not.toHaveBeenCalled();
    });
  });

  describe("flashing bonus carrier indicator", () => {
    it("is off by default", () => {
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
      expect(enemy.isFlashing).toBe(false);
    });

    it("opt-in via constructor", () => {
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC, "enemy-tank", true);
      expect(enemy.isFlashing).toBe(true);
    });

    it("toggles tint over time when flashing (non-armor)", () => {
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC, "enemy-tank", true);
      const sprite = spriteOf(enemy);
      sprite.setTint.mockClear();

      enemy.update(300);
      enemy.update(300);
      enemy.update(300);

      const colors = sprite.setTint.mock.calls.map((c) => c[0]);
      expect(new Set(colors).size).toBeGreaterThan(1);
    });

    it("setFlashing(false) restores neutral tint on non-armor", () => {
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC, "enemy-tank", true);
      const sprite = spriteOf(enemy);
      sprite.setTint.mockClear();

      enemy.setFlashing(false);

      expect(enemy.isFlashing).toBe(false);
      expect(sprite.setTint).toHaveBeenCalled();
    });
  });

  describe("frozen state", () => {
    it("freeze blocks movement but allows fire()", () => {
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
      const sprite = spriteOf(enemy);

      enemy.freeze();
      sprite.setVelocity.mockClear();

      enemy.moveAtOwnSpeed(Direction.LEFT);
      expect(sprite.setVelocity).not.toHaveBeenCalled();

      const bullet = enemy.fire();
      expect(bullet).not.toBeNull();
    });

    it("thaw restores movement", () => {
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
      const sprite = spriteOf(enemy);

      enemy.freeze();
      enemy.thaw();
      sprite.setVelocity.mockClear();

      enemy.moveAtOwnSpeed(Direction.RIGHT);
      expect(sprite.setVelocity).toHaveBeenCalled();
    });
  });

  describe("fire cooldown", () => {
    it("first fire emits a bullet at the type's bullet speed", () => {
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.FAST);
      const data = enemy.fire();
      expect(data).not.toBeNull();
      expect(data!.speed).toBe(BULLET_SPEED_MEDIUM);
      expect(enemy.fireCooldown).toBe(FIRE_RATE_MEDIUM);
    });

    it("second fire is blocked until cooldown elapses", () => {
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
      expect(enemy.fire()).not.toBeNull();
      expect(enemy.fire()).toBeNull();

      for (let i = 0; i < FIRE_RATE_SLOW; i++) enemy.update(16);
      expect(enemy.fireCooldown).toBe(0);
      expect(enemy.fire()).not.toBeNull();
    });

    it("emits ENEMY_FIRED on successful fire only", () => {
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.POWER);
      const handler = vi.fn();
      eventBus.on(GameEvent.ENEMY_FIRED, handler);

      enemy.fire();
      enemy.fire();

      expect(handler).toHaveBeenCalledTimes(1);
    });

    it("emits ENEMY_DESTROYED with type and points payload", () => {
      const enemy = new EnemyTank(scene, 100, 200, EnemyType.ARMOR);
      const handler = vi.fn();
      eventBus.on(GameEvent.ENEMY_DESTROYED, handler);

      enemy.takeDamage(ARMOR_HP);

      expect(handler).toHaveBeenCalledTimes(1);
      const payload = handler.mock.calls[0][0];
      expect(payload.type).toBe(EnemyType.ARMOR);
      expect(payload.points).toBe(400);
    });

    it("destroyed enemies cannot fire", () => {
      const enemy = new EnemyTank(scene, 0, 0, EnemyType.BASIC);
      enemy.takeDamage(1);
      expect(enemy.fire()).toBeNull();
    });
  });
});
