/**
 * CollisionSystem — manages all physical interactions between
 * bullets, tanks, terrain, bonuses, and the base.
 *
 * Implements the collision matrix from ARCHITECTURE.md §7.2.
 */

import {
  BRICK_DAMAGE_PER_HIT,
  BRICK_TOTAL_HP,
  STEEL_DAMAGE_PER_HIT_MAX_FIRE,
} from "@/core/Physics";
import { TileType } from "@/core/Types";
import type { Base } from "@/entities/Base";
import type { Bonus } from "@/entities/Bonus";
import type { Bullet } from "@/entities/Bullet";
import { PlayerTank } from "@/entities/PlayerTank";
import type { Tank } from "@/entities/Tank";
import { GameEvent, emit } from "@/systems/EventBus";
import type { TerrainGroups, TerrainTileData } from "@/systems/TerrainRenderer";
import type Phaser from "phaser";

export class CollisionSystem {
  private scene: Phaser.Scene;
  private terrainGroups: TerrainGroups;
  private bulletGroup: Phaser.Physics.Arcade.Group;
  private tankGroup: Phaser.Physics.Arcade.Group;
  private bonusGroup: Phaser.Physics.Arcade.Group;
  private baseEntity: Base | null;

  constructor(scene: Phaser.Scene, terrainGroups: TerrainGroups) {
    this.scene = scene;
    this.terrainGroups = terrainGroups;
    this.bulletGroup = scene.physics.add.group();
    this.tankGroup = scene.physics.add.group();
    this.bonusGroup = scene.physics.add.group();
    this.baseEntity = null;
  }

  get bullets(): Phaser.Physics.Arcade.Group {
    return this.bulletGroup;
  }

  get tanks(): Phaser.Physics.Arcade.Group {
    return this.tankGroup;
  }

  get bonuses(): Phaser.Physics.Arcade.Group {
    return this.bonusGroup;
  }

  /** Register all colliders per the collision matrix. */
  setupCollisions(): void {
    const { brickGroup, steelGroup, waterGroup } = this.terrainGroups;

    // Bullet vs brick: collide + damage
    this.scene.physics.add.collider(
      this.bulletGroup,
      brickGroup,
      this.onBulletVsBrick as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this,
    );

    // Bullet vs steel: collide + reflect or destroy
    this.scene.physics.add.collider(
      this.bulletGroup,
      steelGroup,
      this.onBulletVsSteel as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this,
    );

    // Bullet vs water: NO collision (flies over) — skip

    // Bullet vs tank: collide + damage
    this.scene.physics.add.collider(
      this.bulletGroup,
      this.tankGroup,
      this.onBulletVsTank as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this,
    );

    // Bullet vs bullet: both destroyed
    this.scene.physics.add.collider(
      this.bulletGroup,
      this.bulletGroup,
      this.onBulletVsBullet as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      this.bulletBulletOverlapFilter,
      this,
    );

    // Tank vs brick: collide + block
    this.scene.physics.add.collider(this.tankGroup, brickGroup);

    // Tank vs steel: collide + block
    this.scene.physics.add.collider(this.tankGroup, steelGroup);

    // Tank vs water: collide + block
    this.scene.physics.add.collider(this.tankGroup, waterGroup);

    // Tank vs grass: NO collision — grass renders above, skip

    // Tank vs ice: NO collision — ice renders below, affects physics via Tank.isOnIce

    // Tank vs bonus: overlap triggers pickup
    this.scene.physics.add.overlap(
      this.tankGroup,
      this.bonusGroup,
      this.onTankVsBonus as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this,
    );

    // Tank vs base: collide + GAME_OVER
    if (this.baseEntity) {
      this.scene.physics.add.collider(
        this.tankGroup,
        this.baseEntity.sprite as Phaser.Physics.Arcade.Sprite,
        this.onTankVsBase as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
        undefined,
        this,
      );
    }
  }

  /** Set the base entity for collision detection. */
  setBase(base: Base): void {
    this.baseEntity = base;
  }

  /** Spawn a bullet and add to the bullet group. */
  addBullet(bullet: Bullet): void {
    this.bulletGroup.add(bullet.sprite);
  }

  /** Spawn a tank and add to the tank group. */
  addTank(tank: Tank): void {
    this.tankGroup.add(tank.sprite);
  }

  /** Spawn a bonus and add to the bonus group. */
  addBonus(bonus: Bonus): void {
    this.bonusGroup.add(bonus.sprite);
  }

  /** Remove a bullet from the group. */
  removeBullet(bullet: Bullet): void {
    this.bulletGroup.remove(bullet.sprite);
  }

  /** Remove a tank from the group. */
  removeTank(tank: Tank): void {
    this.tankGroup.remove(tank.sprite);
  }

  // ---------------------------------------------------------------------------
  // Collision Handlers
  // ---------------------------------------------------------------------------

  private onBulletVsBrick(
    bulletObj: Phaser.GameObjects.GameObject,
    terrainObj: Phaser.GameObjects.GameObject,
  ): void {
    const bullet = bulletObj as Phaser.Physics.Arcade.Sprite;
    const terrain = terrainObj as Phaser.Physics.Arcade.Sprite;
    const tileData = terrain.getData("tileData") as TerrainTileData | undefined;
    if (!tileData) return;

    const fireLevel = bullet.getData("fireLevel") as number | undefined;
    const damage = (fireLevel ?? 0) >= 3 ? STEEL_DAMAGE_PER_HIT_MAX_FIRE : BRICK_DAMAGE_PER_HIT;

    tileData.damage += damage;

    if (tileData.damage >= BRICK_TOTAL_HP) {
      this.destroyTerrain(terrain);
    }

    this.destroyBullet(bullet);
    emit(GameEvent.COLLISION_BULLET_WALL, {
      tileType: TileType.BRICK,
      col: tileData.col,
      row: tileData.row,
    });
  }

  private onBulletVsSteel(
    bulletObj: Phaser.GameObjects.GameObject,
    terrainObj: Phaser.GameObjects.GameObject,
  ): void {
    const bullet = bulletObj as Phaser.Physics.Arcade.Sprite;
    const terrain = terrainObj as Phaser.Physics.Arcade.Sprite;
    const tileData = terrain.getData("tileData") as TerrainTileData | undefined;
    if (!tileData) return;

    const fireLevel = bullet.getData("fireLevel") as number | undefined;
    const canDestroySteel = (fireLevel ?? 0) >= 3;

    if (canDestroySteel) {
      tileData.damage += STEEL_DAMAGE_PER_HIT_MAX_FIRE;
      if (tileData.damage >= BRICK_TOTAL_HP) {
        this.destroyTerrain(terrain);
      }
      this.destroyBullet(bullet);
    } else {
      this.reflectBullet(bullet);
    }

    emit(GameEvent.COLLISION_BULLET_WALL, {
      tileType: TileType.STEEL,
      col: tileData.col,
      row: tileData.row,
    });
  }

  private onBulletVsTank(
    bulletObj: Phaser.GameObjects.GameObject,
    tankObj: Phaser.GameObjects.GameObject,
  ): void {
    const bullet = bulletObj as Phaser.Physics.Arcade.Sprite;
    const tankSprite = tankObj as Phaser.Physics.Arcade.Sprite;
    const tank = tankSprite.getData("tankEntity") as Tank | undefined;
    if (!tank) return;

    const bulletOwner = bullet.getData("ownerType") as string | undefined;

    // Same-team skip: enemy bullet vs enemy tank, or player bullet vs same player
    if (bulletOwner === "enemy" && !tankSprite.getData("isPlayer")) return;

    // Friendly fire check: player bullet vs other player tank
    if (bulletOwner === "player" && tankSprite.getData("isPlayer")) {
      const bulletPlayerId = bullet.getData("ownerPlayerId") as number | undefined;
      const tankPlayerId = tankSprite.getData("playerId") as number | undefined;

      // Same player's own bullet — skip (no self-damage)
      if (bulletPlayerId === tankPlayerId) return;

      // Different players — friendly fire freeze effect
      if (
        bulletPlayerId !== undefined &&
        tankPlayerId !== undefined &&
        bulletPlayerId !== tankPlayerId
      ) {
        if (tank instanceof PlayerTank) {
          tank.freezeFromFriendlyFire();
        }
        this.destroyBullet(bullet);
        emit(GameEvent.COLLISION_BULLET_TANK, tank, false);
        return;
      }

      // Fallback: if we can't determine player IDs, skip
      return;
    }

    // Normal damage: player bullet vs enemy, or enemy bullet vs player
    const killed = tank.takeDamage(1);
    this.destroyBullet(bullet);

    emit(GameEvent.COLLISION_BULLET_TANK, tank, killed);
  }

  private onBulletVsBullet(
    bullet1Obj: Phaser.GameObjects.GameObject,
    bullet2Obj: Phaser.GameObjects.GameObject,
  ): void {
    const bullet1 = bullet1Obj as Phaser.Physics.Arcade.Sprite;
    const bullet2 = bullet2Obj as Phaser.Physics.Arcade.Sprite;

    this.destroyBullet(bullet1);
    this.destroyBullet(bullet2);

    emit(GameEvent.COLLISION_BULLET_BULLET);
  }

  private onTankVsBonus(
    tankObj: Phaser.GameObjects.GameObject,
    bonusObj: Phaser.GameObjects.GameObject,
  ): void {
    const tankSprite = tankObj as Phaser.Physics.Arcade.Sprite;
    const bonusSprite = bonusObj as Phaser.GameObjects.Sprite;

    const tank = tankSprite.getData("tankEntity") as Tank | undefined;
    const bonus = bonusSprite.getData("bonusEntity") as Bonus | undefined;
    if (!tank || !bonus) return;

    bonus.collect(tank);
    emit(GameEvent.COLLISION_TANK_BONUS, tank, bonus);
  }

  private onTankVsBase(
    _tankObj: Phaser.GameObjects.GameObject,
    _baseObj: Phaser.GameObjects.GameObject,
  ): void {
    this.baseEntity?.takeDamage();
    emit(GameEvent.COLLISION_TANK_BASE);
  }

  // ---------------------------------------------------------------------------
  // Internal Helpers
  // ---------------------------------------------------------------------------

  private bulletBulletOverlapFilter(obj1: unknown, obj2: unknown): boolean {
    const sprite1 = obj1 as Phaser.Physics.Arcade.Sprite;
    const sprite2 = obj2 as Phaser.Physics.Arcade.Sprite;
    return sprite1 !== sprite2;
  }

  /** Callback called when a bullet is destroyed by collision (for BulletSystem cleanup). */
  private _onBulletDestroyedCallback?: (bulletSprite: Phaser.Physics.Arcade.Sprite) => void;

  setOnBulletDestroyed(callback: (bulletSprite: Phaser.Physics.Arcade.Sprite) => void): void {
    this._onBulletDestroyedCallback = callback;
  }

  removeBulletBySprite(bulletSprite: Phaser.Physics.Arcade.Sprite): void {
    this.bulletGroup.remove(bulletSprite);
  }

  private destroyBullet(bullet: Phaser.Physics.Arcade.Sprite): void {
    bullet.setActive(false);
    bullet.setVisible(false);
    const body = bullet.body as Phaser.Physics.Arcade.Body | null;
    if (body) body.enable = false;

    // Notify BulletSystem to recycle the bullet
    this._onBulletDestroyedCallback?.(bullet);
  }

  private destroyTerrain(terrain: Phaser.Physics.Arcade.Sprite): void {
    const tileData = terrain.getData("tileData") as TerrainTileData | undefined;
    if (tileData) {
      tileData.damage = BRICK_TOTAL_HP;
    }
    terrain.setActive(false);
    terrain.setVisible(false);
    const body = terrain.body as Phaser.Physics.Arcade.Body | null;
    if (body) body.enable = false;
  }

  private reflectBullet(bullet: Phaser.Physics.Arcade.Sprite): void {
    const body = bullet.body as Phaser.Physics.Arcade.Body | null;
    if (!body) return;

    const vx = body.velocity.x;
    const vy = body.velocity.y;

    if (Math.abs(vx) > Math.abs(vy)) {
      body.setVelocity(-vx, vy);
    } else {
      body.setVelocity(vx, -vy);
    }
  }
}
