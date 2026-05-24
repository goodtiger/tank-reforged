/**
 * Bullet entity for Tank Reforged.
 * Moves in a straight line at constant speed until it hits something or goes offscreen.
 */

import { Direction, toVector } from "@/core/Direction";
import { GAME_HEIGHT, GAME_WIDTH, HUD_HEIGHT } from "@/core/Constants";
import { emit, GameEvent } from "@/systems/EventBus";
import {
  BRICK_DAMAGE_PER_HIT,
  STEEL_DAMAGE_PER_HIT_MAX_FIRE,
} from "@/core/Physics";
import Phaser from "phaser";

export type BulletOwner = "player" | "enemy";

export class Bullet {
  private _scene: Phaser.Scene;
  private _sprite: Phaser.Physics.Arcade.Sprite;
  private _direction: Direction;
  private _speed: number;
  private _ownerType: BulletOwner;
  private _fireLevel: number;
  private _active: boolean;
  private _damage: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    direction: Direction,
    speed: number,
    ownerType: BulletOwner = "player",
    fireLevel: number = 0,
  ) {
    this._scene = scene;
    this._direction = direction;
    this._speed = speed;
    this._ownerType = ownerType;
    this._fireLevel = fireLevel;
    this._active = true;
    this._damage = this._computeDamage();

    // Create a small sprite for the bullet
    this._sprite = scene.physics.add.sprite(x, y, "bullet");
    this._sprite.setScale(0.5);
    this._sprite.setDepth(4);
    this._sprite.setCollideWorldBounds(false);

    // Set initial velocity
    const vec = toVector(direction);
    this._sprite.setVelocity(vec.x * speed * 60, vec.y * speed * 60);
  }

  get scene(): Phaser.Scene {
    return this._scene;
  }

  get sprite(): Phaser.Physics.Arcade.Sprite {
    return this._sprite;
  }

  get direction(): Direction {
    return this._direction;
  }

  get speed(): number {
    return this._speed;
  }

  get ownerType(): BulletOwner {
    return this._ownerType;
  }

  get fireLevel(): number {
    return this._fireLevel;
  }

  /** Whether the bullet is currently active (not recycled). */
  get active(): boolean {
    return this._active;
  }

  /** Damage this bullet deals to terrain. */
  get damage(): number {
    return this._damage;
  }

  /** Fire bullet from given position with given parameters. Used for re-firing a recycled bullet. */
  fire(
    x: number,
    y: number,
    direction: Direction,
    speed: number,
    ownerType: BulletOwner,
    fireLevel: number,
  ): void {
    this._active = true;
    this._direction = direction;
    this._speed = speed;
    this._ownerType = ownerType;
    this._fireLevel = fireLevel;
    this._damage = this._computeDamage();

    this._sprite.setPosition(x, y);
    this._sprite.setActive(true);
    this._sprite.setVisible(true);
    const body = this._sprite.body as Phaser.Physics.Arcade.Body | null;
    if (body) body.enable = true;

    const vec = toVector(direction);
    this._sprite.setVelocity(vec.x * speed * 60, vec.y * speed * 60);
  }

  /** Update bullet position. Returns true if offscreen and should be destroyed. */
  update(_deltaTime: number): boolean {
    if (!this._active) return true;

    if (this.isOffscreen()) {
      this.destroy();
      emit(GameEvent.COLLISION_BULLET_WALL, {
        x: this._sprite.x,
        y: this._sprite.y,
        direction: this._direction,
      });
      return true;
    }

    return false;
  }

  /** Check if the bullet has left the visible playfield. */
  isOffscreen(): boolean {
    const x = this._sprite.x;
    const y = this._sprite.y;
    return (
      x < -20 ||
      x > GAME_WIDTH + 20 ||
      y < HUD_HEIGHT - 20 ||
      y > GAME_HEIGHT + HUD_HEIGHT + 20
    );
  }

  /** Destroy the bullet and clean up. */
  destroy(): void {
    this._active = false;
    this._sprite.setActive(false);
    this._sprite.setVisible(false);
    const body = this._sprite.body as Phaser.Physics.Arcade.Body | null;
    if (body) body.enable = false;
  }

  /** Reset the bullet for return to ObjectPool. */
  reset(): void {
    this._active = false;
    this._sprite.setActive(false);
    this._sprite.setVisible(false);
    const body = this._sprite.body as Phaser.Physics.Arcade.Body | null;
    if (body) body.enable = false;
    this._sprite.setPosition(0, 0);
    this._sprite.setVelocity(0, 0);
  }

  /** Compute damage based on fire level. */
  private _computeDamage(): number {
    if (this._fireLevel >= 3) {
      return STEEL_DAMAGE_PER_HIT_MAX_FIRE;
    }
    return BRICK_DAMAGE_PER_HIT;
  }
}
