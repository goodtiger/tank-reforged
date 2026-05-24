import { vi, describe, expect, it, beforeEach } from "vitest";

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

import { Direction } from "@/core/Direction";
import { BulletSystem } from "@/systems/BulletSystem";
import { MockScene, MockArcadeSprite } from "../../test-utils/phaserMock";
import { eventBus } from "@/systems/EventBus";
import { GameEvent } from "@/systems/EventBus";

function createMockBulletScene() {
  const scene = new MockScene();

  const sprites: MockArcadeSprite[] = [];
  scene.physics.add.sprite = vi.fn(() => {
    const sprite = new MockArcadeSprite();
    sprites.push(sprite);
    return sprite;
  });

  return { scene, sprites };
}

interface MockTank {
  fireLevel: number;
  fire(): { x: number; y: number; direction: Direction; speed: number; fireLevel: number } | null;
}

function createMockTank(
  fireLevel: number,
  firePosition = { x: 100, y: 100 },
  fireDirection = Direction.UP,
): MockTank {
  const speeds = [3, 4, 4, 6];
  return {
    fireLevel,
    fire() {
      return {
        x: firePosition.x,
        y: firePosition.y,
        direction: fireDirection,
        speed: speeds[fireLevel] ?? 3,
        fireLevel,
      };
    },
  };
}

describe("BulletSystem", () => {
  let scene: MockScene;
  let system: BulletSystem;

  beforeEach(() => {
    const { scene: s } = createMockBulletScene();
    scene = s;
    system = new BulletSystem({ scene: scene as unknown as Phaser.Scene });
  });

  describe("fire — max bullets enforcement", () => {
    it("allows 1 bullet at fireLevel 0", () => {
      const tank = createMockTank(0);
      const b1 = system.fire(tank, "player");
      expect(b1).not.toBeNull();
      const b2 = system.fire(tank, "player");
      expect(b2).toBeNull();
    });

    it("allows 1 bullet at fireLevel 1", () => {
      const tank = createMockTank(1);
      const b1 = system.fire(tank, "player");
      expect(b1).not.toBeNull();
      const b2 = system.fire(tank, "player");
      expect(b2).toBeNull();
    });

    it("allows 2 bullets at fireLevel 2", () => {
      const tank = createMockTank(2);
      const b1 = system.fire(tank, "player");
      expect(b1).not.toBeNull();
      const b2 = system.fire(tank, "player");
      expect(b2).not.toBeNull();
      const b3 = system.fire(tank, "player");
      expect(b3).toBeNull();
    });

    it("allows 2 bullets at fireLevel 3", () => {
      const tank = createMockTank(3);
      const b1 = system.fire(tank, "player");
      expect(b1).not.toBeNull();
      const b2 = system.fire(tank, "player");
      expect(b2).not.toBeNull();
      const b3 = system.fire(tank, "player");
      expect(b3).toBeNull();
    });

    it("tracks player and enemy bullet counts independently", () => {
      const playerTank = createMockTank(0);
      const enemyTank = createMockTank(0);

      const pb1 = system.fire(playerTank, "player");
      expect(pb1).not.toBeNull();

      const pb2 = system.fire(playerTank, "player");
      expect(pb2).toBeNull();

      const eb1 = system.fire(enemyTank, "enemy");
      expect(eb1).not.toBeNull();

      expect(system.getActiveBulletCount("player")).toBe(1);
      expect(system.getActiveBulletCount("enemy")).toBe(1);
    });
  });

  describe("update — offscreen detection and recycling", () => {
    it("recycles bullets that go offscreen", () => {
      const tank = createMockTank(2, { x: 900, y: 400 }, Direction.RIGHT);
      system.fire(tank, "player");
      system.fire(tank, "player");

      expect(system.getActiveBullets().length).toBe(2);

      const destroyed = system.update(16);
      expect(destroyed.length).toBe(2);
      expect(system.getActiveBullets().length).toBe(0);
    });

    it("keeps onscreen bullets active", () => {
      const tank = createMockTank(0, { x: 400, y: 400 }, Direction.UP);
      system.fire(tank, "player");

      const destroyed = system.update(16);
      expect(destroyed.length).toBe(0);
      expect(system.getActiveBullets().length).toBe(1);
    });
  });

  describe("update — bullet-vs-bullet collision", () => {
    it("destroys both bullets when they overlap", () => {
      const t1 = createMockTank(0, { x: 400, y: 400 }, Direction.UP);
      const t2 = createMockTank(0, { x: 401, y: 401 }, Direction.DOWN);

      system.fire(t1, "player");
      system.fire(t2, "enemy");

      const activeBullets = system.getActiveBullets();
      expect(activeBullets.length).toBe(2);

      const destroyed = system.update(16);
      expect(destroyed.length).toBe(2);
      expect(system.getActiveBullets().length).toBe(0);
    });

    it("does not destroy bullets that are far apart", () => {
      const t1 = createMockTank(0, { x: 100, y: 100 }, Direction.UP);
      const t2 = createMockTank(0, { x: 700, y: 700 }, Direction.DOWN);

      system.fire(t1, "player");
      system.fire(t2, "enemy");

      const destroyed = system.update(16);
      expect(destroyed.length).toBe(0);
      expect(system.getActiveBullets().length).toBe(2);
    });
  });

  describe("pool recycling", () => {
    it("recycles bullets back to pool after destruction", () => {
      const tank = createMockTank(2, { x: 800, y: 400 }, Direction.RIGHT);
      system.fire(tank, "player");
      system.fire(tank, "player");

      system.update(16);

      const newBullet = system.fire(tank, "player");
      expect(newBullet).not.toBeNull();
    });

    it("reuses recycled objects from pool", () => {
      const tank = createMockTank(2, { x: 900, y: 400 }, Direction.RIGHT);
      const first = system.fire(tank, "player")!;
      expect(first).not.toBeNull();
      system.update(16);

      expect(system.getActiveBullets().length).toBe(0);

      const second = system.fire(tank, "player")!;
      expect(second).not.toBeNull();
      expect(system.getActiveBullets().length).toBe(1);
    });
  });

  describe("getActiveBullets", () => {
    it("returns empty array when no bullets fired", () => {
      expect(system.getActiveBullets()).toEqual([]);
    });

    it("returns a copy of active bullets array", () => {
      const tank = createMockTank(2, { x: 400, y: 400 }, Direction.UP);
      system.fire(tank, "player");
      system.fire(tank, "player");

      const copy = system.getActiveBullets();
      expect(copy.length).toBe(2);

      // Mutating the copy doesn't affect internal state
      copy.length = 0;
      expect(system.getActiveBullets().length).toBe(2);
    });
  });

  describe("destroyBullet", () => {
    it("manually destroys and recycles a bullet", () => {
      const tank = createMockTank(2, { x: 400, y: 400 }, Direction.UP);
      system.fire(tank, "player");
      system.fire(tank, "player");

      expect(system.getActiveBullets().length).toBe(2);

      const bullets = system.getActiveBullets();
      system.destroyBullet(bullets[0]);

      expect(system.getActiveBullets().length).toBe(1);
    });

    it("does nothing when bullet is already inactive", () => {
      const tank = createMockTank(0, { x: 400, y: 400 }, Direction.UP);
      const bullet = system.fire(tank, "player")!;

      system.destroyBullet(bullet);
      system.destroyBullet(bullet);

      expect(system.getActiveBullets().length).toBe(0);
    });
  });

  describe("events", () => {
    it("emits PLAYER_FIRED when player fires", () => {
      let emitted = false;
      eventBus.on(GameEvent.PLAYER_FIRED, () => {
        emitted = true;
      });

      const tank = createMockTank(0);
      system.fire(tank, "player");

      expect(emitted).toBe(true);
    });

    it("emits ENEMY_FIRED when enemy fires", () => {
      let emitted = false;
      eventBus.on(GameEvent.ENEMY_FIRED, () => {
        emitted = true;
      });

      const tank = createMockTank(0);
      system.fire(tank, "enemy");

      expect(emitted).toBe(true);
    });
  });
});
