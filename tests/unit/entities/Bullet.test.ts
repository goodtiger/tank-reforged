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
import { Direction } from "@/core/Direction";
import { GAME_HEIGHT, GAME_WIDTH, HUD_HEIGHT } from "@/core/Constants";
import { Bullet } from "@/entities/Bullet";
import { BRICK_DAMAGE_PER_HIT, STEEL_DAMAGE_PER_HIT_MAX_FIRE } from "@/core/Physics";

function createMockSprite() {
  return {
    setScale: vi.fn(),
    setDepth: vi.fn(),
    setCollideWorldBounds: vi.fn(),
    setVelocity: vi.fn(),
    destroy: vi.fn(),
    setActive: vi.fn(),
    setVisible: vi.fn(),
    setPosition: vi.fn(),
    x: 100,
    y: 100,
    body: { enable: true },
  };
}

function createMockPhysics() {
  return {
    add: {
      sprite: vi.fn((_x: number, _y: number, _texture: string) => createMockSprite()),
    },
  };
}

function createMockScene() {
  return { physics: createMockPhysics() } as unknown as Phaser.Scene;
}

describe("Bullet", () => {
  let scene: Phaser.Scene;

  beforeEach(() => {
    scene = createMockScene();
  });

  describe("construction", () => {
    it("creates a bullet with correct properties", () => {
      const bullet = new Bullet(scene, 100, 100, Direction.UP, 3, "player", 0);

      expect(bullet.direction).toBe(Direction.UP);
      expect(bullet.speed).toBe(3);
      expect(bullet.ownerType).toBe("player");
      expect(bullet.fireLevel).toBe(0);
      expect(bullet.active).toBe(true);
    });

    it("sets velocity in the correct direction", () => {
      const bullet = new Bullet(scene, 100, 100, Direction.RIGHT, 4, "enemy", 1);

      const sprite = bullet.sprite as unknown as ReturnType<typeof createMockSprite>;
      expect(sprite.setVelocity).toHaveBeenCalledWith(4 * 60, 0);
    });

    it("sets damage based on fire level", () => {
      const bulletLow = new Bullet(scene, 100, 100, Direction.UP, 3, "player", 0);
      expect(bulletLow.damage).toBe(BRICK_DAMAGE_PER_HIT);

      const bulletHigh = new Bullet(scene, 100, 100, Direction.UP, 6, "player", 3);
      expect(bulletHigh.damage).toBe(STEEL_DAMAGE_PER_HIT_MAX_FIRE);
    });
  });

  describe("offscreen detection", () => {
    it("returns false for bullet within playfield", () => {
      const bullet = new Bullet(scene, 400, 400, Direction.UP, 3);
      expect(bullet.isOffscreen()).toBe(false);
    });

    it("returns true for bullet above the HUD", () => {
      const sprite = createMockSprite();
      sprite.y = 0;
      const physics = createMockPhysics();
      physics.add.sprite.mockReturnValue(sprite);
      const s = { physics } as unknown as Phaser.Scene;

      const bullet = new Bullet(s, 400, 0, Direction.UP, 3);
      expect(bullet.isOffscreen()).toBe(true);
    });

    it("returns true for bullet below the playfield", () => {
      const sprite = createMockSprite();
      sprite.y = GAME_HEIGHT + HUD_HEIGHT + 50;
      const physics = createMockPhysics();
      physics.add.sprite.mockReturnValue(sprite);
      const s = { physics } as unknown as Phaser.Scene;

      const bullet = new Bullet(s, 400, GAME_HEIGHT + HUD_HEIGHT + 50, Direction.DOWN, 3);
      expect(bullet.isOffscreen()).toBe(true);
    });

    it("returns true for bullet left of playfield", () => {
      const sprite = createMockSprite();
      sprite.x = -30;
      const physics = createMockPhysics();
      physics.add.sprite.mockReturnValue(sprite);
      const s = { physics } as unknown as Phaser.Scene;

      const bullet = new Bullet(s, -30, 400, Direction.LEFT, 3);
      expect(bullet.isOffscreen()).toBe(true);
    });

    it("returns true for bullet right of playfield", () => {
      const sprite = createMockSprite();
      sprite.x = GAME_WIDTH + 30;
      const physics = createMockPhysics();
      physics.add.sprite.mockReturnValue(sprite);
      const s = { physics } as unknown as Phaser.Scene;

      const bullet = new Bullet(s, GAME_WIDTH + 30, 400, Direction.RIGHT, 3);
      expect(bullet.isOffscreen()).toBe(true);
    });
  });

  describe("update", () => {
    it("returns false when bullet is onscreen", () => {
      const bullet = new Bullet(scene, 400, 400, Direction.UP, 3);
      expect(bullet.update(16)).toBe(false);
      expect(bullet.active).toBe(true);
    });

    it("returns true and destroys when offscreen", () => {
      const sprite = createMockSprite();
      sprite.x = GAME_WIDTH + 50;
      const physics = createMockPhysics();
      physics.add.sprite.mockReturnValue(sprite);
      const s = { physics } as unknown as Phaser.Scene;

      const bullet = new Bullet(s, GAME_WIDTH + 50, 400, Direction.RIGHT, 3);
      expect(bullet.update(16)).toBe(true);
      expect(bullet.active).toBe(false);
      expect(sprite.setActive).toHaveBeenCalledWith(false);
      expect(sprite.setVisible).toHaveBeenCalledWith(false);
    });

    it("returns true when already destroyed", () => {
      const bullet = new Bullet(scene, 400, 400, Direction.UP, 3);
      bullet.destroy();
      expect(bullet.update(16)).toBe(true);
    });
  });

  describe("destroy", () => {
    it("marks bullet as inactive and disables sprite", () => {
      const bullet = new Bullet(scene, 100, 100, Direction.UP, 3);
      bullet.destroy();

      expect(bullet.active).toBe(false);
      const sprite = bullet.sprite as unknown as ReturnType<typeof createMockSprite>;
      expect(sprite.setActive).toHaveBeenCalledWith(false);
      expect(sprite.setVisible).toHaveBeenCalledWith(false);
    });
  });

  describe("fire (re-fire recycled bullet)", () => {
    it("repositions and reactivates a recycled bullet", () => {
      const bullet = new Bullet(scene, 100, 100, Direction.UP, 3, "player", 0);
      bullet.destroy();

      bullet.fire(200, 200, Direction.RIGHT, 4, "enemy", 2);

      expect(bullet.active).toBe(true);
      expect(bullet.direction).toBe(Direction.RIGHT);
      expect(bullet.speed).toBe(4);
      expect(bullet.ownerType).toBe("enemy");
      expect(bullet.fireLevel).toBe(2);

      const sprite = bullet.sprite as unknown as ReturnType<typeof createMockSprite>;
      expect(sprite.setPosition).toHaveBeenCalledWith(200, 200);
      expect(sprite.setActive).toHaveBeenCalledWith(true);
      expect(sprite.setVisible).toHaveBeenCalledWith(true);
    });
  });

  describe("reset (for ObjectPool)", () => {
    it("deactivates bullet and resets position", () => {
      const bullet = new Bullet(scene, 100, 100, Direction.UP, 3, "player", 0);
      bullet.reset();

      expect(bullet.active).toBe(false);
      const sprite = bullet.sprite as unknown as ReturnType<typeof createMockSprite>;
      expect(sprite.setPosition).toHaveBeenCalledWith(0, 0);
      expect(sprite.setVelocity).toHaveBeenCalledWith(0, 0);
    });
  });
});
