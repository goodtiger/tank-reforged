import { beforeEach, describe, expect, it, vi } from "vitest";
import { Direction } from "@/core/Direction";
import { FIRE_LEVEL_STATS, Tank } from "@/entities/Tank";

// --- Phaser mocks for testing pure Tank logic ---

function createMockSprite() {
  return {
    setCollideWorldBounds: vi.fn(),
    setDepth: vi.fn(),
    setImmovable: vi.fn(),
    setVelocity: vi.fn(),
    setAngle: vi.fn(),
    setAlpha: vi.fn(),
    setTint: vi.fn(),
    setDisplaySize: vi.fn(),
    setActive: vi.fn(),
    setVisible: vi.fn(),
    setPosition: vi.fn(),
    destroy: vi.fn(),
    body: { enable: true, setSize: vi.fn() },
    x: 100,
    y: 100,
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
  return {
    physics: createMockPhysics(),
  } as unknown as Phaser.Scene;
}

/** Concrete subclass for testing the abstract Tank class. */
class TestTank extends Tank {
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, "test-tank", 1, 1, Direction.UP, 0);
  }
}

describe("Tank", () => {
  let scene: Phaser.Scene;

  beforeEach(() => {
    scene = createMockScene();
  });

  describe("construction", () => {
    it("creates a sprite with correct properties", () => {
      const tank = new TestTank(scene, 100, 200);

      expect(tank.direction).toBe(Direction.UP);
      expect(tank.fireLevel).toBe(0);
      expect(tank.hp).toBe(1);
      expect(tank.maxHp).toBe(1);
      expect(tank.isInvincible).toBe(false);
      expect(tank.isFrozen).toBe(false);
      expect(tank.isDestroyed).toBe(false);
    });

    it("respects initial fire level parameter", () => {
      const tank = new (class extends Tank {
        constructor(s: Phaser.Scene, x: number, y: number) {
          super(s, x, y, "test", 1, 1, Direction.UP, 2);
        }
      })(scene, 100, 100);

      expect(tank.fireLevel).toBe(2);
    });
  });

  describe("fire levels", () => {
    it("has correct stats for level 0", () => {
      expect(FIRE_LEVEL_STATS[0]).toEqual({
        bulletSpeed: 3,
        maxBullets: 1,
        canDestroySteel: false,
      });
    });

    it("has correct stats for level 1", () => {
      expect(FIRE_LEVEL_STATS[1]).toEqual({
        bulletSpeed: 4,
        maxBullets: 1,
        canDestroySteel: false,
      });
    });

    it("has correct stats for level 2", () => {
      expect(FIRE_LEVEL_STATS[2]).toEqual({
        bulletSpeed: 4,
        maxBullets: 2,
        canDestroySteel: false,
      });
    });

    it("has correct stats for level 3", () => {
      expect(FIRE_LEVEL_STATS[3]).toEqual({
        bulletSpeed: 6,
        maxBullets: 2,
        canDestroySteel: true,
      });
    });

    it("returns correct stats via getFireLevelStats", () => {
      const tank = new (class extends Tank {
        constructor(s: Phaser.Scene, x: number, y: number) {
          super(s, x, y, "test", 1, 1, Direction.UP, 2);
        }
      })(scene, 100, 100);

      expect(tank.getFireLevelStats()).toEqual(FIRE_LEVEL_STATS[2]);
    });
  });

  describe("takeDamage", () => {
    it("returns false when damage doesn't kill", () => {
      const tank = new (class extends Tank {
        constructor(s: Phaser.Scene, x: number, y: number) {
          super(s, x, y, "test", 3, 3);
        }
      })(scene, 100, 100);

      const died = tank.takeDamage(1);
      expect(died).toBe(false);
      expect(tank.hp).toBe(2);
      expect(tank.isDestroyed).toBe(false);
    });

    it("returns true when damage kills the tank", () => {
      const tank = new TestTank(scene, 100, 100);

      const died = tank.takeDamage(1);
      expect(died).toBe(true);
      expect(tank.hp).toBe(0);
      expect(tank.isDestroyed).toBe(true);
    });

    it("does nothing when tank is already destroyed", () => {
      const tank = new TestTank(scene, 100, 100);
      tank.takeDamage(1); // destroy it

      const died = tank.takeDamage(1);
      expect(died).toBe(false);
    });

    it("does nothing when tank is invincible", () => {
      const tank = new TestTank(scene, 100, 100);
      tank.grantInvincibility();

      const died = tank.takeDamage(1);
      expect(died).toBe(false);
      expect(tank.hp).toBe(1);
    });
  });

  describe("invincibility", () => {
    it("grants invincibility", () => {
      const tank = new TestTank(scene, 100, 100);
      tank.grantInvincibility();

      expect(tank.isInvincible).toBe(true);
    });

    it("revokes invincibility", () => {
      const tank = new TestTank(scene, 100, 100);
      tank.grantInvincibility();
      tank.revokeInvincibility();

      expect(tank.isInvincible).toBe(false);
    });

    it("update decrements timer and revokes when expired", () => {
      const tank = new TestTank(scene, 100, 100);
      tank.grantInvincibility();

      // Advance time past the shield duration (10000ms)
      tank.update(5000);
      expect(tank.isInvincible).toBe(true);

      tank.update(5001);
      expect(tank.isInvincible).toBe(false);
    });

    it("alpha oscillates while invincible", () => {
      const tank = new TestTank(scene, 100, 100);
      tank.grantInvincibility();

      const sprite = tank.sprite as unknown as ReturnType<typeof createMockSprite>;

      // At 50ms: flash phase 0 → alpha 1
      tank.update(50);
      expect(sprite.setAlpha).toHaveBeenCalledWith(1);

      // At 150ms total: flash phase 1 → alpha 0.3
      tank.update(100);
      expect(sprite.setAlpha).toHaveBeenCalledWith(0.3);
    });
  });

  describe("freeze/thaw", () => {
    it("freeze sets isFrozen to true", () => {
      const tank = new TestTank(scene, 100, 100);
      tank.freeze();
      expect(tank.isFrozen).toBe(true);
    });

    it("thaw sets isFrozen to false", () => {
      const tank = new TestTank(scene, 100, 100);
      tank.freeze();
      tank.thaw();
      expect(tank.isFrozen).toBe(false);
    });

    it("move does nothing when frozen", () => {
      const tank = new TestTank(scene, 100, 100);
      const sprite = tank.sprite as unknown as ReturnType<typeof createMockSprite>;
      sprite.setVelocity.mockClear(); // clear any calls from construction

      tank.freeze(); // calls stop() which sets velocity
      sprite.setVelocity.mockClear(); // clear from freeze->stop

      tank.move(Direction.RIGHT, 2);

      expect(sprite.setVelocity).not.toHaveBeenCalled();
    });
  });

  describe("destroy", () => {
    it("marks tank as destroyed and destroys sprite", () => {
      const tank = new TestTank(scene, 100, 100);
      tank.destroy();

      expect(tank.isDestroyed).toBe(true);
      const sprite = tank.sprite as unknown as ReturnType<typeof createMockSprite>;
      expect(sprite.destroy).toHaveBeenCalled();
    });
  });

  describe("fire", () => {
    it("returns bullet data when not destroyed", () => {
      const tank = new TestTank(scene, 100, 100);
      // Override countActiveBullets to return 0
      const result = tank.fire();

      expect(result).not.toBeNull();
      expect(result!.direction).toBe(Direction.UP);
      expect(result!.speed).toBe(3); // level 0 speed
      expect(result!.fireLevel).toBe(0);
    });

    it("returns null when tank is destroyed", () => {
      const tank = new TestTank(scene, 100, 100);
      tank.destroy();

      expect(tank.fire()).toBeNull();
    });
  });
});
