/**
 * BulletSystem — manages all bullets in the game using ObjectPool.
 * Handles creation, updating, collision detection, and recycling.
 */

import { Direction } from "@/core/Direction";
import { ObjectPool } from "@/core/ObjectPool";
import { Bullet, type BulletOwner } from "@/entities/Bullet";
import { FIRE_LEVEL_STATS } from "@/entities/Tank";
import { GameEvent, emit } from "@/systems/EventBus";
import type Phaser from "phaser";

/** Minimum distance between two bullets to consider them overlapping. */
const BULLET_OVERLAP_RADIUS = 8;

export interface BulletSystemConfig {
  scene: Phaser.Scene;
}

export class BulletSystem {
  private _scene: Phaser.Scene;
  private _pool: ObjectPool<Bullet>;
  private _activeBullets: Bullet[];
  private _bulletCounts: Map<string, number>;

  constructor(config: BulletSystemConfig) {
    this._scene = config.scene;
    this._activeBullets = [];
    this._bulletCounts = new Map();

    this._pool = new ObjectPool<Bullet>(
      () => new Bullet(this._scene, 0, 0, Direction.UP, 3, "player", 0),
      (bullet) => bullet.reset(),
    );
  }

  /**
   * Fire a bullet from the given tank.
   * Returns the bullet if fired successfully, null if at max bullets.
   */
  fire(
    tank: {
      fireLevel: number;
      fire(): {
        x: number;
        y: number;
        direction: Direction;
        speed: number;
        fireLevel: number;
      } | null;
    },
    ownerType: BulletOwner,
  ): Bullet | null {
    const stats = FIRE_LEVEL_STATS[tank.fireLevel];
    const tankKey = ownerType;
    const currentCount = this._bulletCounts.get(tankKey) ?? 0;

    if (currentCount >= stats.maxBullets) {
      return null;
    }

    const fireResult = tank.fire();
    if (!fireResult) {
      return null;
    }

    const bullet = this._pool.get();
    bullet.fire(
      fireResult.x,
      fireResult.y,
      fireResult.direction,
      fireResult.speed,
      ownerType,
      fireResult.fireLevel,
    );

    this._activeBullets.push(bullet);
    this._bulletCounts.set(tankKey, currentCount + 1);

    emit(ownerType === "player" ? GameEvent.PLAYER_FIRED : GameEvent.ENEMY_FIRED, bullet);

    return bullet;
  }

  /**
   * Update all active bullets.
   * Checks for offscreen bullets and bullet-vs-bullet collisions.
   * Returns bullets that were destroyed this frame.
   */
  update(deltaTime: number): Bullet[] {
    const destroyed: Bullet[] = [];

    // Update all active bullets
    for (const bullet of [...this._activeBullets]) {
      if (bullet.update(deltaTime)) {
        destroyed.push(bullet);
      }
    }

    // Bullet-vs-bullet collision
    const collisionDestroyed = this._checkBulletVsBullet();
    for (const bullet of collisionDestroyed) {
      if (!destroyed.includes(bullet)) {
        destroyed.push(bullet);
      }
    }

    // Recycle destroyed bullets
    for (const bullet of destroyed) {
      this._recycleBullet(bullet);
    }

    return destroyed;
  }

  /** Get all currently active bullets. */
  getActiveBullets(): Bullet[] {
    return [...this._activeBullets];
  }

  /** Get the number of active bullets for a given owner type. */
  getActiveBulletCount(ownerType: BulletOwner): number {
    return this._bulletCounts.get(ownerType) ?? 0;
  }

  /** Manually destroy a bullet (e.g., from collision with terrain). */
  destroyBullet(bullet: Bullet): void {
    if (!bullet.active) return;
    bullet.destroy();
    this._recycleBullet(bullet);
  }

  /** Register an already-created bullet with this system for lifecycle management. */
  addManagedBullet(bullet: Bullet, ownerType: BulletOwner): void {
    this._activeBullets.push(bullet);
    this._bulletCounts.set(ownerType, (this._bulletCounts.get(ownerType) ?? 0) + 1);
    bullet.sprite.setData("bulletEntity", bullet);
  }

  /** Check for overlapping bullets and mark both for destruction. */
  private _checkBulletVsBullet(): Bullet[] {
    const toDestroy: Bullet[] = [];

    for (let i = 0; i < this._activeBullets.length; i++) {
      const a = this._activeBullets[i];
      if (!a.active) continue;

      for (let j = i + 1; j < this._activeBullets.length; j++) {
        const b = this._activeBullets[j];
        if (!b.active) continue;

        const dx = a.sprite.x - b.sprite.x;
        const dy = a.sprite.y - b.sprite.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < BULLET_OVERLAP_RADIUS) {
          a.destroy();
          b.destroy();
          toDestroy.push(a, b);
          emit(GameEvent.COLLISION_BULLET_BULLET, a, b);
        }
      }
    }

    return toDestroy;
  }

  /** Recycle a bullet back to the pool. */
  private _recycleBullet(bullet: Bullet): void {
    const index = this._activeBullets.indexOf(bullet);
    if (index !== -1) {
      this._activeBullets.splice(index, 1);

      const ownerType = bullet.ownerType;
      const currentCount = this._bulletCounts.get(ownerType) ?? 0;
      if (currentCount > 0) {
        this._bulletCounts.set(ownerType, currentCount - 1);
      }
    }

    this._pool.release(bullet);
  }
}
