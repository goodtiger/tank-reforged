/**
 * Default keyboard bindings for Tank Reforged.
 * Each action maps to an array of key codes (WASD + arrows supported).
 * Users can customize these in settings.
 */

export interface KeyBinding {
  up: string[];
  down: string[];
  left: string[];
  right: string[];
  fire: string[];
  pause: string[];
}

/** Default key bindings for Player 1: WASD + arrows for movement, J/Space for fire, P/Escape for pause. */
export const DEFAULT_KEYBINDINGS: KeyBinding = {
  up: ["W", "UP"],
  down: ["S", "DOWN"],
  left: ["A", "LEFT"],
  right: ["D", "RIGHT"],
  fire: ["J", "SPACE"],
  pause: ["P", "ESC"],
} as const;

/** Default key bindings for Player 2: IJKL-style with SEMICOLON for fire. */
export const P2_KEYBINDINGS: KeyBinding = {
  up: ["I"],
  down: ["K"],
  left: ["U"],
  right: ["O"],
  fire: ["SEMICOLON"],
  pause: ["P", "ESC"],
} as const;
