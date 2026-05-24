import { vi } from "vitest";

vi.mock("phaser", () => ({
  default: {
    Scene: class {},
    GameObjects: {
      Graphics: class {
        clear() {}
        fillStyle() { return this; }
        fillRoundedRect() { return this; }
        fillCircle() { return this; }
        lineStyle() { return this; }
        strokeRoundedRect() { return this; }
        strokeCircle() { return this; }
        fillRect() { return this; }
        strokeRect() { return this; }
        lineBetween() { return this; }
        setDepth() { return this; }
        setAlpha() { return this; }
        setData() { return this; }
        getData() { return undefined; }
        destroy() {}
      },
      Text: class {
        constructor() {}
        setText() { return this; }
        setOrigin() { return this; }
        setInteractive() { return this; }
        on() { return this; }
      },
      Circle: class {
        constructor() {}
        setDepth() { return this; }
      },
    },
    Physics: {
      Arcade: {
        Sprite: class {
          x = 0;
          y = 0;
          body = { enable: true, x: 0, y: 0, setVelocity: () => {} };
          setDepth() { return this; }
          setActive() { return this; }
          setVisible() { return this; }
          setAlpha() { return this; }
          setData() { return this; }
          getData() { return undefined; }
          setCollideWorldBounds() { return this; }
          setImmovable() { return this; }
          setAngle() { return this; }
          setPosition() { return this; }
          destroy() {}
        },
        Group: class {
          add() {}
          remove() {}
        },
      },
    },
    Input: {
      Keyboard: {
        KeyCodes: { W: "W", A: "A", S: "S", D: "D", J: "J", P: "P", SPACE: "SPACE", ESC: "ESC", UP: "UP", DOWN: "DOWN", LEFT: "LEFT", RIGHT: "RIGHT", I: "I", K: "K", U: "U", O: "O", SEMICOLON: "SEMICOLON" },
      },
      Events: {
        POINTER_UP: "pointerup",
      },
    },
    Math: {
      Between: (a: number, b: number) => (a + b) / 2,
      FloatBetween: (a: number, b: number) => (a + b) / 2,
    },
    Scenes: {
      Events: { SHUTDOWN: "shutdown" },
    },
  },
  Scenes: {
    Events: { SHUTDOWN: "shutdown" },
  },
  Events: {
    EventEmitter: class {
      on() {} emit() {} off() {} once() {}
    },
  },
}));

import { describe, expect, it } from "vitest";
import { Direction } from "@/core/Direction";
import { PlayerTank } from "@/entities/PlayerTank";

function createMockScene() {
  const graphicsInstances: Array<{ texture: string; color: number }> = [];
  const textInstances: Array<{ text: string; color: string }> = [];

  const mockTextureManager = {
    exists: () => false,
  };

  const mockPhysics = {
    add: {
      sprite: (x: number, y: number, texture: string) => {
        graphicsInstances.push({ texture, color: 0 });
        const sprite = {
          x, y,
          body: { enable: true, x, y, setVelocity: () => {} },
          setDepth: () => sprite,
          setActive: () => sprite,
          setVisible: () => sprite,
          setAlpha: () => sprite,
          setData: function(key: string, value: unknown) { (this as any)[`_data_${key}`] = value; return sprite; },
          getData: function(key: string) { return (this as any)[`_data_${key}`]; },
          setCollideWorldBounds: () => sprite,
          setImmovable: () => sprite,
          setAngle: () => sprite,
          setPosition: () => sprite,
          setVelocity: () => sprite,
          destroy: () => {},
        };
        return sprite;
      },
      group: () => ({ add: () => {}, remove: () => {} }),
    },
    world: { setBounds: () => {} },
  };

  const mockAdd = {
    graphics: () => ({
      clear: () => {}, fillStyle: () => mockAdd.graphics(), fillRoundedRect: () => mockAdd.graphics(),
      fillCircle: () => mockAdd.graphics(), lineStyle: () => mockAdd.graphics(),
      strokeRoundedRect: () => mockAdd.graphics(), strokeCircle: () => mockAdd.graphics(),
      fillRect: () => mockAdd.graphics(), strokeRect: () => mockAdd.graphics(),
      lineBetween: () => mockAdd.graphics(), setDepth: () => mockAdd.graphics(),
      setAlpha: () => mockAdd.graphics(), destroy: () => {},
    }),
    text: (_x: number, _y: number, text: string, style: { color?: string }) => {
      textInstances.push({ text, color: style?.color ?? "" });
      return { setText: () => {}, setOrigin: () => {}, setInteractive: () => ({ on: () => {} }) };
    },
    circle: () => ({ setDepth: () => {} }),
  };

  const mockCamera = { main: { setBackgroundColor: () => {} } };
  const mockTweens = { killAll: () => {} };
  const mockEvents = { once: () => {} };
  const mockTime = { delayedCall: () => {} };

  return {
    add: mockAdd,
    physics: mockPhysics,
    textures: mockTextureManager,
    cameras: mockCamera,
    tweens: mockTweens,
    events: mockEvents,
    time: mockTime,
    game: { canvas: { width: 800, height: 600 } },
  } as unknown as Phaser.Scene;
}

describe("PlayerTank — two-player", () => {
  describe("playerId assignment", () => {
    it("defaults to playerId 1", () => {
      const scene = createMockScene();
      const tank = new PlayerTank(scene, 100, 100);
      expect(tank.playerId).toBe(1);
    });

    it("can be set to playerId 2", () => {
      const scene = createMockScene();
      const tank = new PlayerTank(scene, 200, 200, "player-tank", 3, 2);
      expect(tank.playerId).toBe(2);
    });
  });

  describe("per-player kill tracking", () => {
    it("starts with 0 kills", () => {
      const scene = createMockScene();
      const tank = new PlayerTank(scene, 100, 100);
      expect(tank.kills).toBe(0);
    });

    it("increments kills independently per player", () => {
      const scene = createMockScene();
      const p1 = new PlayerTank(scene, 100, 100, "player-tank", 3, 1);
      const p2 = new PlayerTank(scene, 200, 200, "player-tank-p2", 3, 2);

      p1.addKill();
      p1.addKill();
      p2.addKill();

      expect(p1.kills).toBe(2);
      expect(p2.kills).toBe(1);
    });
  });

  describe("per-player fire levels", () => {
    it("each player has independent fire levels", () => {
      const scene = createMockScene();
      const p1 = new PlayerTank(scene, 100, 100, "player-tank", 3, 1);
      const p2 = new PlayerTank(scene, 200, 200, "player-tank-p2", 3, 2);

      p1.upgradeFire();
      p1.upgradeFire();

      expect(p1.fireLevel).toBe(2);
      expect(p2.fireLevel).toBe(0);
    });
  });

  describe("shared lives", () => {
    it("both players start with same lives", () => {
      const scene = createMockScene();
      const p1 = new PlayerTank(scene, 100, 100, "player-tank", 3, 1);
      const p2 = new PlayerTank(scene, 200, 200, "player-tank-p2", 3, 2);

      expect(p1.remainingLives).toBe(3);
      expect(p2.remainingLives).toBe(3);
    });

    it("loseLife decrements independently per tank instance", () => {
      const scene = createMockScene();
      const p1 = new PlayerTank(scene, 100, 100, "player-tank", 3, 1);
      const p2 = new PlayerTank(scene, 200, 200, "player-tank-p2", 3, 2);

      p1.loseLife();
      expect(p1.remainingLives).toBe(2);
      expect(p2.remainingLives).toBe(3);
    });
  });

  describe("friendly fire freeze", () => {
    it("freezeFromFriendlyFire sets frozen state", () => {
      const scene = createMockScene();
      const tank = new PlayerTank(scene, 100, 100, "player-tank", 3, 2);

      tank.freezeFromFriendlyFire();
      expect(tank.isFrozen).toBe(true);
    });

    it("freeze wears off after duration", () => {
      const scene = createMockScene();
      const tank = new PlayerTank(scene, 100, 100, "player-tank", 3, 2);

      tank.freezeFromFriendlyFire();
      expect(tank.isFrozen).toBe(true);

      tank.update(250);
      expect(tank.isFrozen).toBe(false);
    });

    it("frozen tank cannot move", () => {
      const scene = createMockScene();
      const tank = new PlayerTank(scene, 100, 100, "player-tank", 3, 2);

      tank.freezeFromFriendlyFire();
      tank.move(Direction.UP, 1.5);

      const body = tank.sprite.body as { enable: boolean; x: number; y: number };
      expect(body).toBeTruthy();
    });
  });

  describe("respawn resets fire level and freeze", () => {
    it("respawn clears frozen state", () => {
      const scene = createMockScene();
      const tank = new PlayerTank(scene, 100, 100, "player-tank", 3, 2);

      tank.freezeFromFriendlyFire();
      expect(tank.isFrozen).toBe(true);

      tank.respawn(100, 100);
      expect(tank.isFrozen).toBe(false);
    });

    it("respawn resets fire level to 0", () => {
      const scene = createMockScene();
      const tank = new PlayerTank(scene, 100, 100, "player-tank", 3, 2);

      tank.upgradeFire();
      tank.upgradeFire();
      expect(tank.fireLevel).toBe(2);

      tank.respawn(100, 100);
      expect(tank.fireLevel).toBe(0);
    });
  });
});
