/**
 * PlayerTank — player-controlled tank subclass.
 * Tracks lives, fire level upgrades, kill counts, and emits player-specific events.
 * Supports two-player co-op with per-player stats and friendly fire freeze effect.
 */

import { Direction } from "@/core/Direction";
import { GameEvent, emit } from "@/systems/EventBus";
import type Phaser from "phaser";
import { Tank } from "./Tank";

const PLAYER_HP = 1;
const PLAYER_MAX_HP = 1;
const MAX_FIRE_LEVEL = 3;
const FRIENDLY_FIRE_FREEZE_DURATION = 200; // ms

export class PlayerTank extends Tank {
  private lives: number;
  private _playerId: number;
  private _kills: number;
  private _friendlyFireFreezeTimer: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    texture = "player-tank",
    startLives = 3,
    playerId = 1,
  ) {
    super(scene, x, y, texture, PLAYER_HP, PLAYER_MAX_HP, Direction.UP, 0);
    this.lives = startLives;
    this._playerId = playerId;
    this._kills = 0;
    this._friendlyFireFreezeTimer = 0;
    this._sprite.setDepth(10);
    this._sprite.setData("playerId", playerId);
    this._sprite.setData("isPlayer", true);
  }

  get playerId(): number {
    return this._playerId;
  }

  get remainingLives(): number {
    return this.lives;
  }

  get kills(): number {
    return this._kills;
  }

  /** Record a kill for this player. */
  addKill(): void {
    this._kills++;
  }

  /** Respawn the player at the given position with invincibility. */
  respawn(x: number, y: number): void {
    this._hp = PLAYER_HP;
    this._isDestroyed = false;
    this._fireLevel = 0;
    this._direction = Direction.UP;
    this._friendlyFireFreezeTimer = 0;
    this._isFrozen = false;

    this._sprite.setPosition(x, y);
    this._sprite.setActive(true);
    this._sprite.setVisible(true);
    this._sprite.setAlpha(1);
    if (this._sprite.body) {
      this._sprite.body.enable = true;
    }
    this.setDirection(Direction.UP);
    this.stop();

    this.grantInvincibility();

    emit(GameEvent.PLAYER_RESPAWNED, { x, y, playerId: this._playerId });
  }

  /** Upgrade fire level by one, up to max. Returns true if upgraded. */
  upgradeFire(): boolean {
    if (this._fireLevel >= MAX_FIRE_LEVEL) return false;
    this._fireLevel++;
    emit(GameEvent.PLAYER_POWERUP, {
      type: "fire",
      level: this._fireLevel,
      playerId: this._playerId,
    });
    return true;
  }

  /** Decrement lives. Returns remaining lives (0 = game over). */
  loseLife(): number {
    this.lives = Math.max(0, this.lives - 1);
    return this.lives;
  }

  addLife(): void {
    this.lives += 1;
  }

  /**
   * Apply friendly fire freeze effect.
   * When hit by a teammate's bullet, freeze briefly (200ms).
   */
  freezeFromFriendlyFire(): void {
    this._friendlyFireFreezeTimer = FRIENDLY_FIRE_FREEZE_DURATION;
    this._isFrozen = true;
    this.stop();
    emit(GameEvent.PLAYER_POWERUP, { type: "friendly_fire_freeze", playerId: this._playerId });
  }

  /** Override: handle per-frame updates including friendly fire freeze timer. */
  override update(deltaTime: number): void {
    super.update(deltaTime);

    // Handle friendly fire freeze timer
    if (this._friendlyFireFreezeTimer > 0) {
      this._friendlyFireFreezeTimer -= deltaTime;
      if (this._friendlyFireFreezeTimer <= 0) {
        this._friendlyFireFreezeTimer = 0;
        this._isFrozen = false;
      }
    }
  }

  /** Override: emit player-died event on destruction. */
  protected override onDestroyed(): void {
    super.onDestroyed();
    emit(GameEvent.PLAYER_DIED, { x: this._sprite.x, y: this._sprite.y, playerId: this._playerId });
  }

  /** Override movement to emit player-moved event. */
  override move(direction: Direction, speed: number): void {
    super.move(direction, speed);
    emit(GameEvent.PLAYER_MOVED, { direction, speed, playerId: this._playerId });
  }

  /** Override fire to emit player-fired event. */
  override fire(): {
    x: number;
    y: number;
    direction: Direction;
    speed: number;
    fireLevel: number;
  } | null {
    const bulletData = super.fire();
    if (bulletData) {
      emit(GameEvent.PLAYER_FIRED, { ...bulletData, playerId: this._playerId });
    }
    return bulletData;
  }
}
