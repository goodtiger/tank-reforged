/**
 * EnemyTank — AI-driven enemy subclass.
 * Per-type stats (HP, speed, bullet speed, fire cooldown) from PRD §3.2.3.
 * Visual states: armor HP tint, flashing bonus carrier, frozen.
 */

import { Direction } from "@/core/Direction";
import {
  ARMOR_HP,
  BULLET_SPEED_FAST,
  BULLET_SPEED_MEDIUM,
  BULLET_SPEED_SLOW,
  ENEMY_MOVE_SPEED_FAST,
  ENEMY_MOVE_SPEED_SLOW,
  FIRE_RATE_FAST,
  FIRE_RATE_MEDIUM,
  FIRE_RATE_SLOW,
  PLAYER_MOVE_SPEED_MEDIUM,
} from "@/core/Physics";
import { EnemyType } from "@/core/Types";
import { GameEvent, emit } from "@/systems/EventBus";
import type Phaser from "phaser";
import { Tank } from "./Tank";

/** Per-type enemy stats (PRD §3.2.3). */
export interface EnemyStats {
  moveSpeed: number;
  bulletSpeed: number;
  fireRate: number;
  hp: number;
  points: number;
}

export const ENEMY_TYPE_STATS: Readonly<Record<EnemyType, EnemyStats>> = {
  [EnemyType.BASIC]: {
    moveSpeed: ENEMY_MOVE_SPEED_SLOW,
    bulletSpeed: BULLET_SPEED_SLOW,
    fireRate: FIRE_RATE_SLOW,
    hp: 1,
    points: 100,
  },
  [EnemyType.FAST]: {
    moveSpeed: ENEMY_MOVE_SPEED_FAST,
    bulletSpeed: BULLET_SPEED_MEDIUM,
    fireRate: FIRE_RATE_MEDIUM,
    hp: 1,
    points: 200,
  },
  [EnemyType.POWER]: {
    moveSpeed: PLAYER_MOVE_SPEED_MEDIUM,
    bulletSpeed: BULLET_SPEED_FAST,
    fireRate: FIRE_RATE_FAST,
    hp: 1,
    points: 300,
  },
  [EnemyType.ARMOR]: {
    moveSpeed: PLAYER_MOVE_SPEED_MEDIUM,
    bulletSpeed: BULLET_SPEED_MEDIUM,
    fireRate: FIRE_RATE_MEDIUM,
    hp: ARMOR_HP,
    points: 400,
  },
} as const;

/** Armor HP tint progression: 4=dark green → 3=light green → 2=gray → 1=dark gray. */
const ARMOR_TINT_COLORS = [0x404040, 0x808080, 0x88dd88, 0x008800] as const;

/** Flashing red outline tint for bonus-carrying enemies. */
const FLASH_TINT = 0xff3333;
const NEUTRAL_TINT = 0xffffff;

/** Flash period in ms (toggle every 250ms → 4 Hz visible flash). */
const FLASH_PERIOD_MS = 250;

export class EnemyTank extends Tank {
  readonly type: EnemyType;
  private readonly stats: EnemyStats;
  private _fireCooldown: number;
  private _isFlashing: boolean;
  private _flashTimer: number;
  private _flashState: boolean;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    type: EnemyType = EnemyType.BASIC,
    texture = "enemy-tank",
    isFlashing = false,
  ) {
    const stats = ENEMY_TYPE_STATS[type];
    super(scene, x, y, texture, stats.hp, stats.hp, Direction.DOWN, 0);

    this.type = type;
    this.stats = stats;
    this._fireCooldown = 0;
    this._isFlashing = isFlashing;
    this._flashTimer = 0;
    this._flashState = false;

    if (this.type === EnemyType.ARMOR) {
      this.applyArmorTint();
    }
  }

  get isFlashing(): boolean {
    return this._isFlashing;
  }

  get fireCooldown(): number {
    return this._fireCooldown;
  }

  getStats(): EnemyStats {
    return this.stats;
  }

  /** Marks/unmarks this enemy as a bonus carrier; resets the flash visual. */
  setFlashing(flashing: boolean): void {
    this._isFlashing = flashing;
    this._flashTimer = 0;
    this._flashState = false;
    if (!flashing && this.type !== EnemyType.ARMOR) {
      this._sprite.setTint(NEUTRAL_TINT);
    }
  }

  /** Move at this enemy's configured speed. No-op while frozen or destroyed. */
  moveAtOwnSpeed(direction: Direction): void {
    if (this._isDestroyed || this._isFrozen) return;
    super.move(direction, this.stats.moveSpeed);
  }

  /**
   * Override fire to apply per-type bullet speed and a frame-based cooldown
   * (frozen tanks can still shoot, per PRD §3.2.5 clock bonus rule).
   */
  override fire(): {
    x: number;
    y: number;
    direction: Direction;
    speed: number;
    fireLevel: number;
  } | null {
    if (this._isDestroyed) return null;
    if (this._fireCooldown > 0) return null;

    const bulletData = this.createBullet();
    if (!bulletData) return null;

    this._fireCooldown = this.stats.fireRate;
    emit(GameEvent.ENEMY_FIRED, bulletData);
    return bulletData;
  }

  /** Build bullet spawn data at the muzzle, using the enemy's own bullet speed. */
  createBullet(): {
    x: number;
    y: number;
    direction: Direction;
    speed: number;
    fireLevel: number;
  } | null {
    const muzzleOffset = 16;
    const dir = this._direction;
    const vec =
      dir === Direction.UP
        ? { x: 0, y: -1 }
        : dir === Direction.DOWN
          ? { x: 0, y: 1 }
          : dir === Direction.LEFT
            ? { x: -1, y: 0 }
            : { x: 1, y: 0 };

    return {
      x: this._sprite.x + vec.x * muzzleOffset,
      y: this._sprite.y + vec.y * muzzleOffset,
      direction: dir,
      speed: this.stats.bulletSpeed,
      fireLevel: 0,
    };
  }

  override takeDamage(damage = 1): boolean {
    const died = super.takeDamage(damage);
    if (this.type === EnemyType.ARMOR && !died) {
      this.applyArmorTint();
    }
    return died;
  }

  /** Emit ENEMY_DESTROYED on death so wave/score systems can react. */
  protected override onDestroyed(): void {
    super.onDestroyed();
    emit(GameEvent.ENEMY_DESTROYED, {
      type: this.type,
      points: this.stats.points,
      isFlashing: this._isFlashing,
      x: this._sprite.x,
      y: this._sprite.y,
    });
  }

  override update(deltaTime: number): void {
    super.update(deltaTime);
    if (this._isDestroyed) return;

    if (this._fireCooldown > 0) {
      this._fireCooldown = Math.max(0, this._fireCooldown - 1);
    }

    if (this._isFlashing) {
      this._flashTimer += deltaTime;
      if (this._flashTimer >= FLASH_PERIOD_MS) {
        this._flashTimer = 0;
        this._flashState = !this._flashState;
        if (this.type === EnemyType.ARMOR) {
          if (this._flashState) {
            this._sprite.setTint(FLASH_TINT);
          } else {
            this.applyArmorTint();
          }
        } else {
          this._sprite.setTint(this._flashState ? FLASH_TINT : NEUTRAL_TINT);
        }
      }
    }
  }

  /** Map current HP (1..ARMOR_HP) to the matching tint color. */
  private applyArmorTint(): void {
    const index = Math.max(0, Math.min(ARMOR_TINT_COLORS.length - 1, this._hp - 1));
    this._sprite.setTint(ARMOR_TINT_COLORS[index]);
  }
}
