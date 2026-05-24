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
        const wrapped = (...args: unknown[]) => {
          handler(...args);
          this.off(event, wrapped);
        };
        this.on(event, wrapped);
      }

      emit(event: string, ...args: unknown[]) {
        const handlers = this.listeners.get(event) || [];
        for (const h of [...handlers]) h(...args);
      }

      off(event: string, handler?: (...args: unknown[]) => void) {
        if (!handler) {
          this.listeners.delete(event);
          return;
        }
        const handlers = this.listeners.get(event) || [];
        this.listeners.set(event, handlers.filter((h) => h !== handler));
      }

      removeAllListeners() {
        this.listeners.clear();
      }
    },
  },
  Input: {
    Keyboard: {
      KeyCodes: {
        W: "W", A: "A", S: "S", D: "D", J: "J", P: "P",
        SPACE: "SPACE", ESC: "ESC",
        UP: "UP", DOWN: "DOWN", LEFT: "LEFT", RIGHT: "RIGHT",
        I: "I", K: "K", U: "U", O: "O", SEMICOLON: "SEMICOLON",
      },
      JustDown: vi.fn(() => false),
      JustUp: vi.fn(),
    },
  },
  default: {
    Input: {
      Keyboard: {
        KeyCodes: {
          W: "W", A: "A", S: "S", D: "D", J: "J", P: "P",
          SPACE: "SPACE", ESC: "ESC",
          UP: "UP", DOWN: "DOWN", LEFT: "LEFT", RIGHT: "RIGHT",
          I: "I", K: "K", U: "U", O: "O", SEMICOLON: "SEMICOLON",
        },
        JustDown: vi.fn(() => false),
        JustUp: vi.fn(),
      },
    },
  },
}));

import { describe, expect, it } from "vitest";
import { Direction } from "@/core/Direction";
import { InputSystem } from "@/systems/InputSystem";
import { DEFAULT_KEYBINDINGS, P2_KEYBINDINGS } from "@/config/keybindings.default";

// --- Phaser keyboard mocks ---

function createMockKey(isDown = false) {
  return { isDown };
}

function createMockKeyboard(keys: Record<string, boolean> = {}) {
  const keyCache: Record<string, ReturnType<typeof createMockKey>> = {};

  return {
    addKey: vi.fn((keyCode: string) => {
      if (!keyCache[keyCode]) {
        keyCache[keyCode] = createMockKey(!!keys[keyCode]);
      }
      return keyCache[keyCode];
    }),
    createCursorKeys: vi.fn(() => ({
      up: createMockKey(!!keys["UP"]),
      down: createMockKey(!!keys["DOWN"]),
      left: createMockKey(!!keys["LEFT"]),
      right: createMockKey(!!keys["RIGHT"]),
    })),
  };
}

function createMockScene(keyStates: Record<string, boolean> = {}) {
  const keyboard = createMockKeyboard(keyStates);

  return {
    input: { keyboard },
  } as unknown as Phaser.Scene;
}

describe("InputSystem", () => {
  describe("single-player mode", () => {
    it("has playerCount = 1", () => {
      const scene = createMockScene();
      const input = new InputSystem(scene);
      expect(input.playerCount).toBe(1);
    });

    it("returns P1 input via updateAll()", () => {
      const scene = createMockScene({ W: true });
      const input = new InputSystem(scene);

      const states = input.updateAll();
      const p1State = states.get(1);
      expect(p1State?.direction).toBe(Direction.UP);
    });

    it("matches DEFAULT_KEYBINDINGS for P1", () => {
      const scene = createMockScene();
      const input = new InputSystem(scene);

      const bindings = input.getBindings(1);
      expect(bindings?.up).toEqual(DEFAULT_KEYBINDINGS.up);
      expect(bindings?.fire).toEqual(DEFAULT_KEYBINDINGS.fire);
    });
  });

  describe("two-player mode", () => {
    it("has playerCount = 2", () => {
      const scene = createMockScene();
      const input = new InputSystem(scene, true);
      expect(input.playerCount).toBe(2);
    });

    it("returns independent input for both players", () => {
      const scene = createMockScene({ W: true, I: true });
      const input = new InputSystem(scene, true);

      const states = input.updateAll();
      const p1State = states.get(1);
      const p2State = states.get(2);

      expect(p1State?.direction).toBe(Direction.UP);
      expect(p2State?.direction).toBe(Direction.UP);
    });

    it("P2 has correct default bindings", () => {
      const scene = createMockScene();
      const input = new InputSystem(scene, true);

      const bindings = input.getBindings(2);
      expect(bindings?.up).toEqual(P2_KEYBINDINGS.up);
      expect(bindings?.down).toEqual(P2_KEYBINDINGS.down);
      expect(bindings?.left).toEqual(P2_KEYBINDINGS.left);
      expect(bindings?.right).toEqual(P2_KEYBINDINGS.right);
      expect(bindings?.fire).toEqual(P2_KEYBINDINGS.fire);
    });

    it("P2 up key (I) triggers UP direction", () => {
      const scene = createMockScene({ I: true });
      const input = new InputSystem(scene, true);

      const states = input.updateAll();
      const p2State = states.get(2);
      expect(p2State?.direction).toBe(Direction.UP);
    });

    it("P2 down key (K) triggers DOWN direction", () => {
      const scene = createMockScene({ K: true });
      const input = new InputSystem(scene, true);

      const states = input.updateAll();
      const p2State = states.get(2);
      expect(p2State?.direction).toBe(Direction.DOWN);
    });

    it("P2 left key (U) triggers LEFT direction", () => {
      const scene = createMockScene({ U: true });
      const input = new InputSystem(scene, true);

      const states = input.updateAll();
      const p2State = states.get(2);
      expect(p2State?.direction).toBe(Direction.LEFT);
    });

    it("P2 right key (O) triggers RIGHT direction", () => {
      const scene = createMockScene({ O: true });
      const input = new InputSystem(scene, true);

      const states = input.updateAll();
      const p2State = states.get(2);
      expect(p2State?.direction).toBe(Direction.RIGHT);
    });

    it("P2 fire key (SEMICOLON) triggers fire", () => {
      const scene = createMockScene({ SEMICOLON: true });
      const input = new InputSystem(scene, true);

      const states = input.updateAll();
      const p2State = states.get(2);
      expect(p2State?.fire).toBe(true);
    });

    it("P1 and P2 fire independently", () => {
      const scene = createMockScene({ J: true });
      const input = new InputSystem(scene, true);

      const states = input.updateAll();
      const p1State = states.get(1);
      const p2State = states.get(2);

      expect(p1State?.fire).toBe(true);
      expect(p2State?.fire).toBe(false);
    });
  });

  describe("pause in two-player mode", () => {
    it("P1 pause toggles game pause", () => {
      const scene = createMockScene({ P: true });
      const input = new InputSystem(scene, true);

      expect(input.paused).toBe(false);
      input.updateAll();
      expect(input.paused).toBe(true);
    });

    it("P2 pause also toggles game pause", () => {
      const scene = createMockScene({ P: true });
      const input = new InputSystem(scene, true);

      expect(input.paused).toBe(false);
      input.updateAll();
      expect(input.paused).toBe(true);
    });
  });

  describe("direction detection (P1)", () => {
    it("returns UP when W key is pressed", () => {
      const scene = createMockScene({ W: true });
      const input = new InputSystem(scene);

      const states = input.updateAll();
      expect(states.get(1)?.direction).toBe(Direction.UP);
    });

    it("returns DOWN when S key is pressed", () => {
      const scene = createMockScene({ S: true });
      const input = new InputSystem(scene);

      const states = input.updateAll();
      expect(states.get(1)?.direction).toBe(Direction.DOWN);
    });

    it("returns LEFT when A key is pressed", () => {
      const scene = createMockScene({ A: true });
      const input = new InputSystem(scene);

      const states = input.updateAll();
      expect(states.get(1)?.direction).toBe(Direction.LEFT);
    });

    it("returns RIGHT when D key is pressed", () => {
      const scene = createMockScene({ D: true });
      const input = new InputSystem(scene);

      const states = input.updateAll();
      expect(states.get(1)?.direction).toBe(Direction.RIGHT);
    });

    it("returns null when no direction key is pressed", () => {
      const scene = createMockScene();
      const input = new InputSystem(scene);

      const states = input.updateAll();
      expect(states.get(1)?.direction).toBeNull();
    });

    it("prioritizes UP over DOWN when both pressed", () => {
      const scene = createMockScene({ W: true, S: true });
      const input = new InputSystem(scene);

      const states = input.updateAll();
      expect(states.get(1)?.direction).toBe(Direction.UP);
    });
  });

  describe("fire detection (P1)", () => {
    it("returns fire=true when J key is pressed", () => {
      const scene = createMockScene({ J: true });
      const input = new InputSystem(scene);

      const states = input.updateAll();
      expect(states.get(1)?.fire).toBe(true);
    });

    it("returns fire=false when no fire key is pressed", () => {
      const scene = createMockScene();
      const input = new InputSystem(scene);

      const states = input.updateAll();
      expect(states.get(1)?.fire).toBe(false);
    });
  });

  describe("custom bindings", () => {
    it("accepts partial binding overrides for P1", () => {
      const scene = createMockScene();
      const input = new InputSystem(scene, false, { up: ["X"] });

      const bindings = input.getBindings(1);
      expect(bindings?.up).toEqual(["X"]);
    });

    it("accepts partial binding overrides for P2", () => {
      const scene = createMockScene();
      const input = new InputSystem(scene, true, undefined, { fire: ["ENTER"] });

      const bindings = input.getBindings(2);
      expect(bindings?.fire).toEqual(["ENTER"]);
    });
  });
});
