/**
 * Bullet entity for Tank Reforged.
 * Moves in a straight line at constant speed until it hits something or goes offscreen.
 */

import { GAME_HEIGHT, GAME_WIDTH, HUD_HEIGHT } from "@/core/Constants";
import { type Direction, toVector } from "@/core/Direction";
import { BRICK_DAMAGE_PER_HIT, STEEL_DAMAGE_PER_HIT_MAX_FIRE } from "@/core/Physics";
import { GameEvent, emit } from "@/systems/EventBus";
import type Phaser from "phaser";

export type BulletOwner = "player" | "enemy";

/** Number of trail segments behind each bullet. */
const TRAIL_SEGMENTS = 4;

export class Bullet {
  private _scene: Phaser.Scene;
  private _sprite: Phaser.Physics.Arcade.Sprite;
  private _direction: Direction;
  private _speed: number;
  private _ownerType: BulletOwner;
  private _fireLevel: number;
  private _active: boolean;
  private _damage: number;
  /** Glow circle around the bullet for visual emphasis. */
  private _glow!: Phaser.GameObjects.Arc;
  /** Trail segments that fade behind the bullet. */
  private _trail: Phaser.GameObjects.Arc[] = [];
  /** Last-known positions for trail interpolation. */
  private _trailPositions: { x: number; y: number }[] = [];

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    direction: Direction,
    speed: number,
    ownerType: BulletOwner = "player",
    fireLevel = 0,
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
    this._sprite.setDepth(4);
    this._sprite.setCollideWorldBounds(false);

    // Glow circle around bullet
    this._glow = scene.add.circle(x, y, 6, this._ownerType === "player" ? 0xffaa22 : 0xff3344, 0.3);
    this._glow.setDepth(3);

    // Trail circles
    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const trail = scene.add.circle(
        x,
        y,
        4 - i * 0.6,
        this._ownerType === "player" ? 0xffcc66 : 0xff6677,
        0.15,
      );
      trail.setDepth(3);
      trail.setAlpha(0);
      this._trail.push(trail);
      this._trailPositions.push({ x, y });
    }

    // Initialize trail history with current position
    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      this._trailPositions[i] = { x, y };
    }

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

    this._glow.setPosition(x, y);
    this._glow.setAlpha(0.3);
    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      this._trailPositions[i] = { x, y };
      this._trail[i].setPosition(x, y);
      this._trail[i].setAlpha(0);
    }

    const vec = toVector(direction);
    this._sprite.setVelocity(vec.x * speed * 60, vec.y * speed * 60);
  }

  /** Update bullet position. Returns true if offscreen and should be destroyed. */
  update(_deltaTime: number): boolean {
    if (!this._active) return true;

    // Shift trail positions: oldest goes off, newest fills the front
    for (let i = TRAIL_SEGMENTS - 1; i > 0; i--) {
      this._trailPositions[i] = {
        ...this._trailPositions[i - 1],
      };
    }
    this._trailPositions[0] = { x: this._sprite.x, y: this._sprite.y };

    // Update trail circle positions and fade
    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const trail = this._trail[i];
      const pos = this._trailPositions[i];
      trail.setPosition(pos.x, pos.y);
      trail.setAlpha(0.25 * (1 - i / TRAIL_SEGMENTS));
      trail.setRadius(3.5 - i * 0.7);
    }

    // Glow pulse follows the bullet
    this._glow.setPosition(this._sprite.x, this._sprite.y);
    this._glow.setAlpha(0.2 + Math.sin(this._scene.time.now * 0.012) * 0.1);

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
      x < -20 || x > GAME_WIDTH + 20 || y < HUD_HEIGHT - 20 || y > GAME_HEIGHT + HUD_HEIGHT + 20
    );
  }

  /** Destroy the bullet and clean up. */
  destroy(): void {
    this._active = false;
    this._sprite.setActive(false);
    this._sprite.setVisible(false);
    this._glow.setAlpha(0);
    this._trail.forEach((t) => t.setAlpha(0));
    const body = this._sprite.body as Phaser.Physics.Arcade.Body | null;
    if (body) body.enable = false;
  }

  /** Reset the bullet for return to ObjectPool. */
  reset(): void {
    this._active = false;
    this._sprite.setActive(false);
    this._sprite.setVisible(false);
    this._glow.setAlpha(0);
    this._trail.forEach((t) => t.setAlpha(0));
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
