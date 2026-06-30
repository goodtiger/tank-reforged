/**
 * GamepadInput — wraps the browser Gamepad API.
 *
 * Maps gamepad axes and buttons to game actions:
 * - D-pad or left stick for movement
 * - Button 0 (A/Cross) for fire
 * - Button 9 (Start) for pause
 *
 * Works alongside keyboard/touch input — gamepad state is merged
 * into the existing InputState interface.
 */

import { Direction } from "@/core/Direction";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Standard gamepad button indices (Gamepad API mapping). */
const BTN_A = 0; // A / Cross / B (Nintendo)
const BTN_START = 9; // Start / Plus

/** Deadzone threshold for analog sticks (values below this are treated as zero). */
const DEADZONE = 0.25;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface GamepadInputState {
  direction: Direction | null;
  fire: boolean;
  fireJustPressed: boolean;
  pauseJustPressed: boolean;
}

// ---------------------------------------------------------------------------
// GamepadInput
// ---------------------------------------------------------------------------

export class GamepadInput {
  private prevFire = false;
  private prevPause = false;

  /**
   * Read current gamepad state and map to game actions.
   * Uses the first connected gamepad.
   */
  update(): GamepadInputState {
    const gamepad = this.getActiveGamepad();
    if (!gamepad) {
      return {
        direction: null,
        fire: false,
        fireJustPressed: false,
        pauseJustPressed: false,
      };
    }

    const state: GamepadInputState = {
      direction: null,
      fire: false,
      fireJustPressed: false,
      pauseJustPressed: false,
    };

    // Movement: D-pad (buttons 12-15) or left stick (axes 0, 1)
    state.direction = this.getDirection(gamepad);

    // Fire: Button 0 (A)
    const fire = gamepad.buttons[BTN_A]?.pressed ?? false;
    state.fire = fire;
    state.fireJustPressed = fire && !this.prevFire;
    this.prevFire = fire;

    // Pause: Button 9 (Start)
    const pause = gamepad.buttons[BTN_START]?.pressed ?? false;
    state.pauseJustPressed = pause && !this.prevPause;
    this.prevPause = pause;

    return state;
  }

  /** Check if any gamepad is connected. */
  isConnected(): boolean {
    const gamepads = navigator.getGamepads?.() ?? [];
    for (let i = 0; i < gamepads.length; i++) {
      if (gamepads[i]) return true;
    }
    return false;
  }

  /** Get the first active (connected) gamepad. */
  private getActiveGamepad(): Gamepad | null {
    const gamepads = navigator.getGamepads?.() ?? [];
    for (let i = 0; i < gamepads.length; i++) {
      if (gamepads[i]) return gamepads[i];
    }
    return null;
  }

  /** Determine movement direction from D-pad or left stick. */
  private getDirection(gamepad: Gamepad): Direction | null {
    // D-pad takes priority over analog stick
    const dpadDir = this.getDpadDirection(gamepad);
    if (dpadDir !== null) return dpadDir;

    // Left stick (axes 0 = horizontal, 1 = vertical)
    const axisX = gamepad.axes[0] ?? 0;
    const axisY = gamepad.axes[1] ?? 0;

    // Apply deadzone
    const x = Math.abs(axisX) < DEADZONE ? 0 : axisX;
    const y = Math.abs(axisY) < DEADZONE ? 0 : axisY;

    if (x === 0 && y === 0) return null;

    // Determine primary direction (prefer the axis with larger magnitude)
    if (Math.abs(x) > Math.abs(y)) {
      return x < 0 ? Direction.LEFT : Direction.RIGHT;
    }
    return y < 0 ? Direction.UP : Direction.DOWN;
  }

  /** Read D-pad direction from buttons 12-15. */
  private getDpadDirection(gamepad: Gamepad): Direction | null {
    // Standard mapping: 12=up, 13=down, 14=left, 15=right
    if (gamepad.buttons[12]?.pressed) return Direction.UP;
    if (gamepad.buttons[13]?.pressed) return Direction.DOWN;
    if (gamepad.buttons[14]?.pressed) return Direction.LEFT;
    if (gamepad.buttons[15]?.pressed) return Direction.RIGHT;
    return null;
  }
}

// Singleton instance
export const gamepadInput = new GamepadInput();
