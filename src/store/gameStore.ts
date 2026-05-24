/**
 * gameStore — Zustand store for global game state.
 *
 * Manages:
 * - Current screen (menu | levelSelect | playing | stageClear | gameOver | settings)
 * - Score, lives, stage, highestScore
 * - Game settings
 *
 * Persists highestScore to localStorage.
 */

import { create } from "zustand";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type GameScreen =
  | "menu"
  | "levelSelect"
  | "playing"
  | "stageClear"
  | "gameOver"
  | "settings";

export interface GameSettings {
  musicVolume: number;
  sfxVolume: number;
  difficulty: "easy" | "normal" | "hard";
}

export interface GameState {
  screen: GameScreen;
  score: number;
  lives: number;
  stage: number;
  highestScore: number;
  settings: GameSettings;
}

export interface GameActions {
  setScreen: (screen: GameScreen) => void;
  updateScore: (score: number) => void;
  updateLives: (lives: number) => void;
  setStage: (stage: number) => void;
  setHighestScore: (score: number) => void;
  updateSettings: (settings: Partial<GameSettings>) => void;
  resetGame: () => void;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const STORAGE_KEY = "tank_reforged_highscore";

function loadHighestScore(): number {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored !== null) {
      const parsed = Number.parseInt(stored, 10);
      if (Number.isFinite(parsed) && parsed >= 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore localStorage errors
  }
  return 0;
}

function saveHighestScore(score: number): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(score));
  } catch {
    // Ignore localStorage errors
  }
}

const DEFAULT_SETTINGS: GameSettings = {
  musicVolume: 1,
  sfxVolume: 1,
  difficulty: "normal",
};

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useGameStore = create<GameState & GameActions>((set) => ({
  // Initial state
  screen: "menu",
  score: 0,
  lives: 3,
  stage: 1,
  highestScore: loadHighestScore(),
  settings: { ...DEFAULT_SETTINGS },

  // Actions
  setScreen: (screen) => set({ screen }),

  updateScore: (score) => set({ score }),

  updateLives: (lives) => set({ lives }),

  setStage: (stage) => set({ stage }),

  setHighestScore: (score) => {
    saveHighestScore(score);
    set({ highestScore: score });
  },

  updateSettings: (partial) =>
    set((state) => ({
      settings: { ...state.settings, ...partial },
    })),

  resetGame: () =>
    set({
      score: 0,
      lives: 3,
      stage: 1,
    }),
}));
