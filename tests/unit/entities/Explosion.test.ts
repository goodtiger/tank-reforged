import { vi, describe, expect, it, beforeEach } from "vitest";

vi.mock("phaser", () => {
  const Phaser = {
    Scenes: { Events: { UPDATE: "update" } },
    Events: {
      EventEmitter: class EventEmitter {
        on() {}
        once() {}
        emit() {}
        off() {}
        removeAllListeners() {}
      },
    },
  };
  return { default: Phaser };
});

import { Explosion, ExplosionConfig } from "@/entities/Explosion";
import { MockScene } from "../../test-utils/phaserMock";

describe("Explosion", () => {
  let scene: MockScene;

  beforeEach(() => {
    scene = new MockScene();
  });

  describe("creation", () => {
    it("creates explosion graphics at given position", () => {
      const config: ExplosionConfig = {
        scene: scene as unknown as Phaser.Scene,
        x: 200,
        y: 300,
      };

      const explosion = new Explosion(config);

      expect(explosion.isDestroyed).toBe(false);
      expect(scene.add.graphics).toHaveBeenCalledTimes(4);
      expect(scene.add.circle).toHaveBeenCalled();
    });

    it("triggers camera shake when play() is called", () => {
      const config: ExplosionConfig = {
        scene: scene as unknown as Phaser.Scene,
        x: 200,
        y: 300,
      };

      const explosion = new Explosion(config);
      explosion.play();

      expect(scene.cameras.main.shake).toHaveBeenCalled();
    });
  });

  describe("onComplete callback", () => {
    it("calls onComplete callback after animation", () => {
      let callbackInvoked = false;
      let receivedExplosion: Explosion | null = null;

      const config: ExplosionConfig = {
        scene: scene as unknown as Phaser.Scene,
        x: 200,
        y: 300,
        onComplete: (explosion) => {
          callbackInvoked = true;
          receivedExplosion = explosion;
        },
      };

      const explosion = new Explosion(config);
      explosion.play();

      expect(callbackInvoked).toBe(true);
      expect(receivedExplosion).toBe(explosion);
    });

    it("does not throw when no onComplete is provided", () => {
      const config: ExplosionConfig = {
        scene: scene as unknown as Phaser.Scene,
        x: 200,
        y: 300,
      };

      const explosion = new Explosion(config);
      expect(() => explosion.play()).not.toThrow();
    });
  });

  describe("destroy", () => {
    it("marks explosion as destroyed", () => {
      const config: ExplosionConfig = {
        scene: scene as unknown as Phaser.Scene,
        x: 200,
        y: 300,
      };

      const explosion = new Explosion(config);
      explosion.destroy();

      expect(explosion.isDestroyed).toBe(true);
    });

    it("is safe to call multiple times", () => {
      const config: ExplosionConfig = {
        scene: scene as unknown as Phaser.Scene,
        x: 200,
        y: 300,
      };

      const explosion = new Explosion(config);
      explosion.destroy();
      expect(() => explosion.destroy()).not.toThrow();
    });

    it("update returns true after destruction", () => {
      const config: ExplosionConfig = {
        scene: scene as unknown as Phaser.Scene,
        x: 200,
        y: 300,
      };

      const explosion = new Explosion(config);
      explosion.destroy();

      expect(explosion.update(16)).toBe(true);
    });
  });
});
