import { vi, describe, expect, it, beforeEach } from "vitest";

vi.mock("phaser", () => ({
  default: {},
  Events: {
    EventEmitter: class EventEmitter {
      on() {}
      once() {}
      emit() {}
      off() {}
      removeAllListeners() {}
    },
  },
}));

import { Explosion, ExplosionConfig } from "@/entities/Explosion";
import { MockScene } from "../../test-utils/phaserMock";

describe("Explosion", () => {
  let scene: MockScene;

  beforeEach(() => {
    scene = new MockScene();
  });

  describe("creation", () => {
    it("creates explosion graphic at given position", () => {
      const config: ExplosionConfig = {
        scene: scene as unknown as Phaser.Scene,
        x: 200,
        y: 300,
      };

      const explosion = new Explosion(config);

      expect(explosion.isDestroyed).toBe(false);
      expect(scene.add.graphics).toHaveBeenCalled();
    });

    it("starts animation when play() is called", () => {
      const config: ExplosionConfig = {
        scene: scene as unknown as Phaser.Scene,
        x: 200,
        y: 300,
      };

      const explosion = new Explosion(config);
      explosion.play();

      expect(scene.tweens.add).toHaveBeenCalled();
    });
  });

  describe("auto-destroy", () => {
    it("calls destroy when tween completes", () => {
      const config: ExplosionConfig = {
        scene: scene as unknown as Phaser.Scene,
        x: 200,
        y: 300,
      };

      const explosion = new Explosion(config);
      explosion.play();

      const tweenCall = (scene.tweens.add as ReturnType<typeof vi.fn>).mock.calls[0]?.[0];
      expect(tweenCall.onComplete).toBeDefined();

      // Simulate tween completion
      tweenCall.onComplete();

      expect(explosion.isDestroyed).toBe(true);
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

      const tweenCall = (scene.tweens.add as ReturnType<typeof vi.fn>).mock.calls[0]?.[0];
      tweenCall.onComplete();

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
      explosion.play();

      const tweenCall = (scene.tweens.add as ReturnType<typeof vi.fn>).mock.calls[0]?.[0];
      expect(() => tweenCall.onComplete()).not.toThrow();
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
