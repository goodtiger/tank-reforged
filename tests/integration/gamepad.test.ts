import { Direction } from "@/core/Direction";
import { GamepadInput } from "@/infra/input/GamepadInput";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Mock navigator.getGamepads for jsdom
const mockGetGamepads = vi.fn();
Object.defineProperty(globalThis.navigator, "getGamepads", {
  value: mockGetGamepads,
  writable: true,
  configurable: true,
});

function createMockGamepad(overrides: Partial<Gamepad> = {}): Gamepad {
  return {
    id: "test-gamepad",
    index: 0,
    connected: true,
    timestamp: 0,
    mapping: "standard",
    axes: [0, 0, 0, 0] as unknown as ReadonlyArray<number>,
    buttons: Array.from({ length: 16 }, () => ({
      pressed: false,
      touched: false,
      value: 0,
    })),
    ...overrides,
  } as unknown as Gamepad;
}

describe("GamepadInput", () => {
  let input: GamepadInput;

  beforeEach(() => {
    input = new GamepadInput();
    mockGetGamepads.mockReturnValue([null, null, null, null]);
  });

  describe("update with no gamepad", () => {
    it("returns empty state when no gamepad connected", () => {
      const state = input.update();
      expect(state).toEqual({
        direction: null,
        fire: false,
        fireJustPressed: false,
        pauseJustPressed: false,
      });
    });
  });

  describe("D-pad movement", () => {
    it("returns null direction with no input", () => {
      mockGetGamepads.mockReturnValue([null]);
      const state = input.update();
      expect(state.direction).toBeNull();
    });

    it("detects D-pad up", () => {
      const buttons = Array.from({ length: 16 }, (_, index) => ({
        pressed: index === 12,
        touched: false,
        value: index === 12 ? 1 : 0,
      })) as unknown as ReadonlyArray<GamepadButton>;
      mockGetGamepads.mockReturnValue([createMockGamepad({ buttons })]);

      const state = input.update();
      expect(state.direction).toBe(Direction.UP);
    });
  });

  describe("Analog stick movement", () => {
    it("detects left stick up", () => {
      const axes = [0, -0.8, 0, 0] as unknown as ReadonlyArray<number>;
      mockGetGamepads.mockReturnValue([createMockGamepad({ axes })]);

      const state = input.update();
      expect(state.direction).toBe(Direction.UP);
    });

    it("detects left stick down", () => {
      const axes = [0, 0.8, 0, 0] as unknown as ReadonlyArray<number>;
      mockGetGamepads.mockReturnValue([createMockGamepad({ axes })]);

      const state = input.update();
      expect(state.direction).toBe(Direction.DOWN);
    });

    it("detects left stick left", () => {
      const axes = [-0.8, 0, 0, 0] as unknown as ReadonlyArray<number>;
      mockGetGamepads.mockReturnValue([createMockGamepad({ axes })]);

      const state = input.update();
      expect(state.direction).toBe(Direction.LEFT);
    });

    it("detects left stick right", () => {
      const axes = [0.8, 0, 0, 0] as unknown as ReadonlyArray<number>;
      mockGetGamepads.mockReturnValue([createMockGamepad({ axes })]);

      const state = input.update();
      expect(state.direction).toBe(Direction.RIGHT);
    });

    it("ignores stick input within deadzone", () => {
      const axes = [0.1, 0.1, 0, 0] as unknown as ReadonlyArray<number>;
      mockGetGamepads.mockReturnValue([createMockGamepad({ axes })]);

      const state = input.update();
      expect(state.direction).toBeNull();
    });
  });

  describe("Fire button", () => {
    function makeGamepadWithFire(pressed: boolean): Gamepad {
      return {
        id: "test-gamepad",
        index: 0,
        connected: true,
        timestamp: 0,
        mapping: "standard",
        axes: [0, 0, 0, 0] as unknown as ReadonlyArray<number>,
        buttons: Array.from({ length: 16 }, (_, i) => ({
          pressed: i === 0 ? pressed : false,
          touched: i === 0 ? pressed : false,
          value: i === 0 ? (pressed ? 1 : 0) : 0,
        })),
      } as unknown as Gamepad;
    }

    it("detects button 0 (A) as fire", () => {
      mockGetGamepads.mockReturnValue([makeGamepadWithFire(true)]);
      const state = input.update();
      expect(state.fire).toBe(true);
    });

    it("detects fireJustPressed on first press", () => {
      mockGetGamepads.mockReturnValue([makeGamepadWithFire(true)]);
      const state = input.update();
      expect(state.fireJustPressed).toBe(true);
    });

    it("does not fireJustPressed when button is held", () => {
      mockGetGamepads.mockReturnValue([makeGamepadWithFire(true)]);
      input.update(); // First press
      const state = input.update(); // Held
      expect(state.fireJustPressed).toBe(false);
      expect(state.fire).toBe(true);
    });
  });

  describe("Pause button", () => {
    it("detects button 9 (Start) as pause", () => {
      const gp = {
        id: "test-gamepad",
        index: 0,
        connected: true,
        timestamp: 0,
        mapping: "standard",
        axes: [0, 0, 0, 0] as unknown as ReadonlyArray<number>,
        buttons: Array.from({ length: 16 }, (_, i) => ({
          pressed: i === 9,
          touched: i === 9,
          value: i === 9 ? 1 : 0,
        })),
      } as unknown as Gamepad;
      mockGetGamepads.mockReturnValue([gp]);
      const state = input.update();
      expect(state.pauseJustPressed).toBe(true);
    });
  });

  describe("isConnected", () => {
    it("returns false when no gamepad connected", () => {
      mockGetGamepads.mockReturnValue([null, null, null, null]);
      expect(input.isConnected()).toBe(false);
    });

    it("returns true when gamepad is connected", () => {
      mockGetGamepads.mockReturnValue([createMockGamepad(), null, null, null]);
      expect(input.isConnected()).toBe(true);
    });
  });
});
