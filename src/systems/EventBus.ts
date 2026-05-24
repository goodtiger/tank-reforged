/**
 * Type-safe event bus for Tank Reforged.
 * Uses Phaser's EventEmitter under the hood.
 * This is the ONLY core file with a Phaser import.
 */

import { Events } from "phaser";

/** All game events emitted across the system. */
export enum GameEvent {
  // Player
  PLAYER_MOVED = "player:moved",
  PLAYER_FIRED = "player:fired",
  PLAYER_DIED = "player:died",
  PLAYER_RESPAWNED = "player:respawned",
  PLAYER_POWERUP = "player:powerup",

  // Enemy
  ENEMY_SPAWNED = "enemy:spawned",
  ENEMY_FIRED = "enemy:fired",
  ENEMY_DESTROYED = "enemy:destroyed",
  ENEMY_FROZEN = "enemy:frozen",
  ENEMY_THAWED = "enemy:thawed",

  // Collision
  COLLISION_BULLET_WALL = "bullet:wall",
  COLLISION_BULLET_TANK = "bullet:tank",
  COLLISION_BULLET_BULLET = "bullet:bullet",
  COLLISION_TANK_BONUS = "tank:bonus",
  COLLISION_TANK_BASE = "tank:base",

  // Bonus
  BONUS_SPAWNED = "bonus:spawned",
  BONUS_EXPIRED = "bonus:expired",
  BONUS_COLLECTED = "bonus:collected",

  // Base
  BASE_HIT = "base:hit",
  BASE_FORTIFIED = "base:fortified",
  BASE_UNFORTIFIED = "base:unfortified",

  // Wave / Level flow
  WAVE_STARTED = "wave:started",
  WAVE_COMPLETE = "wave:complete",
  LEVEL_CLEAR = "level:clear",
  GAME_OVER = "game:over",
  GAME_PAUSED = "game:paused",
  GAME_RESUMED = "game:resumed",

  // Score
  SCORE_UPDATED = "score:updated",
  HIGH_SCORE = "score:high",

  // Settings
  SETTING_CHANGED = "setting:changed",
}

/** Shared event emitter instance. */
export const eventBus = new Events.EventEmitter();

/** Emit a game event with optional payload. */
export function emit(event: GameEvent, ...args: unknown[]): void {
  eventBus.emit(event, ...args);
}

/** Register a persistent listener for a game event. */
export function on(
  event: GameEvent,
  handler: (...args: unknown[]) => void,
): void {
  eventBus.on(event, handler);
}

/** Register a one-time listener for a game event. */
export function once(
  event: GameEvent,
  handler: (...args: unknown[]) => void,
): void {
  eventBus.once(event, handler);
}

/** Remove a listener (or all listeners) for a game event. */
export function off(
  event: GameEvent,
  handler?: (...args: unknown[]) => void,
): void {
  eventBus.off(event, handler);
}
