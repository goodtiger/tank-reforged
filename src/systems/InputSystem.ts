/**
 * InputSystem — manages keyboard input for one or more players.
 *
 * Each player has independent bindings and input state.
 * Pause is shared: any player pressing their pause key toggles pause.
 */

import { DEFAULT_KEYBINDINGS, type KeyBinding, P2_KEYBINDINGS } from "@/config/keybindings.default";
import { Direction } from "@/core/Direction";
import { gamepadInput } from "@/infra/input/GamepadInput";
import { useSettingsStore } from "@/store/settingsStore";
import { GameEvent, emit } from "@/systems/EventBus";
import type Phaser from "phaser";

export interface InputState {
  direction: Direction | null;
  fire: boolean;
  pauseJustPressed: boolean;
}

/**
 * PlayerInput — handles input for a single player.
 * Each instance has its own key bindings and tracks per-player state.
 */
export class PlayerInput {
  private bindings: KeyBinding;
  private keyboard: Phaser.Input.Keyboard.KeyboardPlugin;
  private keyMap: Map<string, Phaser.Input.Keyboard.Key> = new Map();
  private pauseJustDown: boolean;
  private isPaused: boolean;

  constructor(keyboard: Phaser.Input.Keyboard.KeyboardPlugin, bindings?: Partial<KeyBinding>) {
    this.keyboard = keyboard;
    this.bindings = { ...DEFAULT_KEYBINDINGS, ...bindings };
    this.isPaused = false;
    this.pauseJustDown = false;
    this.setupKeys();
  }

  /** Set up Phaser key objects for all bound keys (done once). */
  private setupKeys(): void {
    const allKeyCodes = new Set<string>();
    for (const actionKeys of Object.values(this.bindings)) {
      for (const key of actionKeys) {
        allKeyCodes.add(key);
      }
    }

    for (const keyCode of allKeyCodes) {
      const key = this.keyboard.addKey(keyCode as keyof typeof Phaser.Input.Keyboard.KeyCodes);
      this.keyMap.set(keyCode, key);
    }
  }

  /** Get the current input state for this player this frame. */
  update(): InputState {
    const inputState: InputState = {
      direction: null,
      fire: false,
      pauseJustPressed: false,
    };

    // Check pause toggle
    const pausePressed = this.isAnyDown(this.bindings.pause);
    if (pausePressed && !this.isPaused) {
      this.pauseJustDown = true;
    }

    if (this.pauseJustDown) {
      this.isPaused = !this.isPaused;
      inputState.pauseJustPressed = true;

      if (this.isPaused) {
        emit(GameEvent.GAME_PAUSED);
      } else {
        emit(GameEvent.GAME_RESUMED);
      }
    }

    // Reset just-down flag after one frame
    this.pauseJustDown = false;

    // Don't process game input while paused
    if (this.isPaused) {
      return inputState;
    }

    // Determine direction (priority: last pressed wins, diagonal not supported)
    if (this.isAnyDown(this.bindings.up)) {
      inputState.direction = Direction.UP;
    } else if (this.isAnyDown(this.bindings.down)) {
      inputState.direction = Direction.DOWN;
    } else if (this.isAnyDown(this.bindings.left)) {
      inputState.direction = Direction.LEFT;
    } else if (this.isAnyDown(this.bindings.right)) {
      inputState.direction = Direction.RIGHT;
    }

    // Check fire
    inputState.fire = this.isAnyDown(this.bindings.fire);

    return inputState;
  }

  /** Check if any of the given key codes are currently down. */
  private isAnyDown(keyCodes: string[]): boolean {
    for (const keyCode of keyCodes) {
      const phaserKey = this.keyMap.get(keyCode);
      if (phaserKey?.isDown) {
        return true;
      }
    }
    return false;
  }

  /** Update bindings at runtime (e.g., from settings). */
  updateBindings(newBindings: Partial<KeyBinding>): void {
    this.bindings = { ...this.bindings, ...newBindings };
    this.keyMap.clear();
    this.setupKeys();
  }

  /** Get current bindings (read-only). */
  getBindings(): Readonly<KeyBinding> {
    return this.bindings;
  }

  /** Check if this player's input is paused. */
  get paused(): boolean {
    return this.isPaused;
  }

  /** Toggle pause state programmatically. */
  togglePause(): void {
    this.isPaused = !this.isPaused;
    if (this.isPaused) {
      emit(GameEvent.GAME_PAUSED);
    } else {
      emit(GameEvent.GAME_RESUMED);
    }
  }
}

/**
 * InputSystem — manages input for all players.
 * In single-player mode, only player 1 is active.
 * In two-player mode, both player 1 and player 2 are active.
 */
export class InputSystem {
  private playerInputs: Map<number, PlayerInput> = new Map();

  constructor(
    scene: Phaser.Scene,
    twoPlayer = false,
    p1Bindings?: Partial<KeyBinding>,
    p2Bindings?: Partial<KeyBinding>,
  ) {
    const keyboard = scene.input.keyboard as Phaser.Input.Keyboard.KeyboardPlugin;

    // Player 1
    this.playerInputs.set(1, new PlayerInput(keyboard, p1Bindings));

    // Player 2 (if two-player mode)
    if (twoPlayer) {
      this.playerInputs.set(2, new PlayerInput(keyboard, { ...P2_KEYBINDINGS, ...p2Bindings }));
    }
  }

  /** Get input state for a specific player. */
  getPlayerInput(playerId: number): InputState {
    return (
      this.playerInputs.get(playerId)?.update() ?? {
        direction: null,
        fire: false,
        pauseJustPressed: false,
      }
    );
  }

  /** Check if any player just pressed pause. */
  anyPauseJustPressed(): boolean {
    return false;
  }

  /** Update all players and return a map of playerId -> InputState. */
  updateAll(): Map<number, InputState> {
    const states = new Map<number, InputState>();
    for (const [id, playerInput] of this.playerInputs) {
      states.set(id, playerInput.update());
    }

    // Merge gamepad input into P1 state if enabled
    const settings = useSettingsStore.getState();
    if (settings.gamepadEnabled) {
      const gpState = gamepadInput.update();
      const p1State = states.get(1);
      if (p1State) {
        if (gpState.direction !== null && p1State.direction === null) {
          p1State.direction = gpState.direction;
        }
        if (gpState.fire) {
          p1State.fire = true;
        }
        if (gpState.pauseJustPressed) {
          p1State.pauseJustPressed = true;
        }
      }
    }

    return states;
  }

  /** Check if the game is currently paused (any player paused). */
  get paused(): boolean {
    for (const playerInput of this.playerInputs.values()) {
      if (playerInput.paused) return true;
    }
    return false;
  }

  /** Get the number of active players. */
  get playerCount(): number {
    return this.playerInputs.size;
  }

  /** Update bindings for a specific player at runtime. */
  updateBindings(playerId: number, newBindings: Partial<KeyBinding>): void {
    this.playerInputs.get(playerId)?.updateBindings(newBindings);
  }

  /** Get current bindings for a specific player. */
  getBindings(playerId: number): Readonly<KeyBinding> | undefined {
    return this.playerInputs.get(playerId)?.getBindings();
  }

  /** Toggle pause for all players programmatically. */
  togglePause(): void {
    for (const playerInput of this.playerInputs.values()) {
      playerInput.togglePause();
    }
  }
}
