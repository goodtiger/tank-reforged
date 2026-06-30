/**
 * Base Tank class for Tank Reforged.
 * Shared logic for player and enemy tanks.
 * Uses Phaser.Physics.Arcade.Sprite for movement and collision.
 */

import { CELL_SIZE } from "@/core/Constants";
import { Direction, toVector } from "@/core/Direction";
import {
  BULLET_SPEED_FAST,
  BULLET_SPEED_MEDIUM,
  BULLET_SPEED_SLOW,
  ICE_DECELERATION,
  ICE_MAX_SLIDE,
  ICE_MIN_SLIDE,
  SHIELD_DURATION,
} from "@/core/Physics";
import type Phaser from "phaser";

const TANK_SIZE = CELL_SIZE * 2;

/** Fire level statistics for bullet behavior. */
export interface FireLevelStats {
  bulletSpeed: number;
  maxBullets: number;
  canDestroySteel: boolean;
}

/** Fire level configuration indexed by level (0-3). */
export const FIRE_LEVEL_STATS: ReadonlyArray<FireLevelStats> = [
  { bulletSpeed: BULLET_SPEED_SLOW, maxBullets: 1, canDestroySteel: false },
  { bulletSpeed: BULLET_SPEED_MEDIUM, maxBullets: 1, canDestroySteel: false },
  { bulletSpeed: BULLET_SPEED_MEDIUM, maxBullets: 2, canDestroySteel: false },
  { bulletSpeed: BULLET_SPEED_FAST, maxBullets: 2, canDestroySteel: true },
] as const;

export abstract class Tank {
  protected scene: Phaser.Scene;
  protected _sprite: Phaser.Physics.Arcade.Sprite;
  protected _direction: Direction;
  protected _fireLevel: number;
  protected _hp: number;
  protected _maxHp: number;
  protected _isInvincible: boolean;
  protected _invincibleTimer: number;
  protected _isFrozen: boolean;
  protected _isDestroyed: boolean;
  protected _isOnIce: boolean;
  protected _lastDirection: Direction;
  protected _slideVelocity: number;
  private _flashAccumulator: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    texture: string,
    hp: number,
    maxHp: number,
    startDirection: Direction = Direction.UP,
    startFireLevel = 0,
  ) {
    this.scene = scene;
    this._direction = startDirection;
    this._fireLevel = Math.max(0, Math.min(3, startFireLevel));
    this._hp = hp;
    this._maxHp = maxHp;
    this._isInvincible = false;
    this._invincibleTimer = 0;
    this._isFrozen = false;
    this._isDestroyed = false;
    this._isOnIce = false;
    this._lastDirection = startDirection;
    this._slideVelocity = 0;
    this._flashAccumulator = 0;

    this._sprite = scene.physics.add.sprite(x, y, texture);
    this._sprite.setDisplaySize?.(TANK_SIZE, TANK_SIZE);
    const bodyWidth = TANK_SIZE / Math.abs(this._sprite.scaleX || 1);
    const bodyHeight = TANK_SIZE / Math.abs(this._sprite.scaleY || 1);
    this._sprite.body?.setSize?.(bodyWidth, bodyHeight, true);
    this._sprite.setCollideWorldBounds(true);
    this._sprite.setDepth(5);
    this._sprite.setImmovable(false);
    this.setDirection(startDirection);
  }

  get sprite(): Phaser.Physics.Arcade.Sprite {
    return this._sprite;
  }

  get direction(): Direction {
    return this._direction;
  }

  get fireLevel(): number {
    return this._fireLevel;
  }

  get hp(): number {
    return this._hp;
  }

  get maxHp(): number {
    return this._maxHp;
  }

  get isInvincible(): boolean {
    return this._isInvincible;
  }

  get isFrozen(): boolean {
    return this._isFrozen;
  }

  get isDestroyed(): boolean {
    return this._isDestroyed;
  }

  /** Whether the tank is currently on an ice tile. */
  get isOnIce(): boolean {
    return this._isOnIce;
  }

  set isOnIce(value: boolean) {
    this._isOnIce = value;
  }

  /** The last direction the tank was moving (used for ice slide). */
  get lastDirection(): Direction {
    return this._lastDirection;
  }

  /** Current ice slide velocity in pixels per frame. */
  get slideVelocity(): number {
    return this._slideVelocity;
  }

  set slideVelocity(value: number) {
    this._slideVelocity = value;
  }

  /** Move the tank in the given direction at the specified speed. */
  move(direction: Direction, speed: number): void {
    if (this._isDestroyed || this._isFrozen) return;

    this._direction = direction;
    this._lastDirection = direction;
    this.setDirection(direction);

    const vec = toVector(direction);
    this._sprite.setVelocity(vec.x * speed * 60, vec.y * speed * 60);
  }

  /** Stop the tank's movement. */
  stop(): void {
    this._sprite.setVelocity(0, 0);
  }

  /** Apply ice physics: decelerate slide and apply momentum along last direction. */
  applyIcePhysics(): void {
    if (!this._isOnIce || this._slideVelocity === 0) return;

    this._slideVelocity *= 1 - ICE_DECELERATION;

    if (this._slideVelocity < ICE_MIN_SLIDE) {
      this._slideVelocity = 0;
      return;
    }

    const clampedSlide = Math.min(this._slideVelocity, ICE_MAX_SLIDE);
    const vec = toVector(this._lastDirection);
    const currentBody = this._sprite.body as Phaser.Physics.Arcade.Body;
    if (currentBody) {
      currentBody.x += vec.x * clampedSlide;
      currentBody.y += vec.y * clampedSlide;
    }
  }

  /** Fire a bullet. Returns bullet data or null if at max bullets or destroyed. */
  fire(): { x: number; y: number; direction: Direction; speed: number; fireLevel: number } | null {
    if (this._isDestroyed) return null;

    const stats = FIRE_LEVEL_STATS[this._fireLevel];
    const activeBullets = this.countActiveBullets();
    if (activeBullets >= stats.maxBullets) return null;

    const vec = toVector(this._direction);
    const offset = 16;
    const x = this._sprite.x + vec.x * offset;
    const y = this._sprite.y + vec.y * offset;

    return {
      x,
      y,
      direction: this._direction,
      speed: stats.bulletSpeed,
      fireLevel: this._fireLevel,
    };
  }

  /** Count currently active bullets owned by this tank (from scene physics bodies). */
  protected countActiveBullets(): number {
    // Subclasses or scene will track this; default is 0 (checked externally in T6).
    return 0;
  }

  /** Take damage. Returns true if the tank died. */
  takeDamage(damage = 1): boolean {
    if (this._isDestroyed) return false;
    if (this._isInvincible) return false;

    this._hp -= damage;

    if (this._hp <= 0) {
      this._hp = 0;
      this._isDestroyed = true;
      this.onDestroyed();
      return true;
    }

    return false;
  }

  /** Grant invincibility for the standard shield duration. */
  grantInvincibility(): void {
    this._isInvincible = true;
    this._invincibleTimer = SHIELD_DURATION;
    this._sprite.setAlpha(1);
  }

  /** Revoke invincibility immediately. */
  revokeInvincibility(): void {
    this._isInvincible = false;
    this._invincibleTimer = 0;
    this._sprite.setAlpha(1);
  }

  /** Freeze the tank (e.g., from clock power-up). */
  freeze(): void {
    this._isFrozen = true;
    this.stop();
  }

  /** Unfreeze the tank. */
  thaw(): void {
    this._isFrozen = false;
  }

  /** Set the visual direction (rotation) of the sprite. */
  protected setDirection(dir: Direction): void {
    switch (dir) {
      case Direction.UP:
        this._sprite.setAngle(0);
        break;
      case Direction.RIGHT:
        this._sprite.setAngle(90);
        break;
      case Direction.DOWN:
        this._sprite.setAngle(180);
        break;
      case Direction.LEFT:
        this._sprite.setAngle(270);
        break;
    }
  }

  /** Called when the tank is destroyed. Subclasses emit their own events here. */
  protected onDestroyed(): void {
    this._sprite.setActive(false);
    this._sprite.setVisible(false);
    const body = this._sprite.body;
    if (body) body.enable = false;
  }

  /** Destroy the tank and clean up resources. */
  destroy(): void {
    this._isDestroyed = true;
    this._sprite.destroy();
  }

  /** Update called each frame. Handles invincibility flash effect and timer. */
  update(deltaTime: number): void {
    if (this._isDestroyed) return;

    if (this._isInvincible) {
      this._invincibleTimer -= deltaTime;
      if (this._invincibleTimer <= 0) {
        this.revokeInvincibility();
      } else {
        this._flashAccumulator += deltaTime;
        // Alpha oscillation: flash on/off every ~100ms
        const flashPhase = Math.floor(this._flashAccumulator / 100) % 2;
        this._sprite.setAlpha(flashPhase === 0 ? 1 : 0.3);
      }
    }
  }

  /** Get fire level stats for the current level. */
  getFireLevelStats(): FireLevelStats {
    return FIRE_LEVEL_STATS[this._fireLevel];
  }
}
