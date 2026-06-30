/**
 * GameStateSystem — manages overall game state transitions.
 *
 * States: MENU, PLAYING, PAUSED, GAME_OVER, LEVEL_CLEAR
 * Each state transition emits the corresponding GameEvent.
 *
 * Integrates with ScoreSystem for level clear / game over flows.
 * Coordinates with WaveSystem for level start/end.
 */

import { GameEvent, emit } from "@/systems/EventBus";
import type { ScoreSystem } from "@/systems/ScoreSystem";
import type { WaveSystem } from "@/systems/WaveSystem";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export enum GameState {
  MENU = "menu",
  PLAYING = "playing",
  PAUSED = "paused",
  GAME_OVER = "game_over",
  LEVEL_CLEAR = "level_clear",
}

// Mapping from GameState to its corresponding event.
const STATE_EVENT: Readonly<Record<GameState, GameEvent>> = {
  [GameState.MENU]: GameEvent.WAVE_STARTED,
  [GameState.PLAYING]: GameEvent.GAME_RESUMED,
  [GameState.PAUSED]: GameEvent.GAME_PAUSED,
  [GameState.GAME_OVER]: GameEvent.GAME_OVER,
  [GameState.LEVEL_CLEAR]: GameEvent.LEVEL_CLEAR,
} as const;

// ---------------------------------------------------------------------------
// GameStateSystem
// ---------------------------------------------------------------------------

export class GameStateSystem {
  private _state: GameState;
  private _scoreSystem: ScoreSystem | null;
  private _waveSystem: WaveSystem | null;

  constructor(initialState: GameState = GameState.MENU) {
    this._state = initialState;
    this._scoreSystem = null;
    this._waveSystem = null;
  }

  /** Returns the current game state. */
  getCurrentState(): GameState {
    return this._state;
  }

  /** Returns true if the game is currently paused. */
  isPaused(): boolean {
    return this._state === GameState.PAUSED;
  }

  /**
   * Set the ScoreSystem instance for integration.
   */
  setScoreSystem(scoreSystem: ScoreSystem): void {
    this._scoreSystem = scoreSystem;
  }

  /**
   * Set the WaveSystem instance for integration.
   */
  setWaveSystem(waveSystem: WaveSystem): void {
    this._waveSystem = waveSystem;
  }

  /**
   * Transition to a new state and emit the corresponding event.
   * Does nothing if the new state is the same as the current state.
   */
  setState(newState: GameState): void {
    if (this._state === newState) return;

    this._state = newState;
    emit(STATE_EVENT[newState]);
  }

  /**
   * Start a new level. Transitions to PLAYING state.
   */
  startLevel(): void {
    this.setState(GameState.PLAYING);
  }

  /**
   * Pause the game.
   */
  pause(): void {
    if (this._state === GameState.PLAYING) {
      this.setState(GameState.PAUSED);
    }
  }

  /**
   * Resume the game from paused state.
   */
  resume(): void {
    if (this._state === GameState.PAUSED) {
      this.setState(GameState.PLAYING);
    }
  }

  /**
   * Called when a level is cleared.
   * Emits LEVEL_CLEAR with stats (via ScoreSystem) and transitions state.
   */
  onLevelClear(): void {
    if (this._scoreSystem) {
      this._scoreSystem.completeLevel();
    }
    this._state = GameState.LEVEL_CLEAR;
  }

  /**
   * Called when game is over (lives depleted or base destroyed).
   * Transitions to GAME_OVER state.
   */
  onGameOver(): void {
    this.setState(GameState.GAME_OVER);
  }

  /**
   * Get the ScoreSystem instance (for external consumers).
   */
  getScoreSystem(): ScoreSystem | null {
    return this._scoreSystem;
  }

  /**
   * Get the WaveSystem instance (for external consumers).
   */
  getWaveSystem(): WaveSystem | null {
    return this._waveSystem;
  }
}
