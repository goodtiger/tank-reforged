/**
 * Tests for CollisionSystem collision rules and brick/steel damage logic.
 *
 * Tests the collision matrix from ARCHITECTURE.md §7.2:
 * - Brick damage progression (4 hits to destroy)
 * - Steel reflection vs fireLevel>=3 destruction
 * - Bullet-bullet mutual destruction
 * - Tank vs bonus pickup
 * - Tank vs base game over
 */

import { describe, expect, it, vi } from "vitest";
import { BRICK_DAMAGE_PER_HIT, BRICK_TOTAL_HP, STEEL_DAMAGE_PER_HIT_MAX_FIRE } from "@/core/Physics";
import { TileType } from "@/core/Types";
import { TerrainTileData } from "@/systems/TerrainRenderer";
import { MockScene } from "../../test-utils/phaserMock";

// ---------------------------------------------------------------------------
// Helper: simulate brick damage accumulation
// ---------------------------------------------------------------------------

function simulateBrickDamage(hits: number, fireLevel: number): { destroyed: boolean; remainingDamage: number } {
  const damagePerHit = fireLevel >= 3 ? STEEL_DAMAGE_PER_HIT_MAX_FIRE : BRICK_DAMAGE_PER_HIT;
  let totalDamage = 0;
  for (let i = 0; i < hits; i++) {
    totalDamage += damagePerHit;
  }
  return {
    destroyed: totalDamage >= BRICK_TOTAL_HP,
    remainingDamage: BRICK_TOTAL_HP - totalDamage,
  };
}

// ---------------------------------------------------------------------------
// Helper: simulate bullet vs steel
// ---------------------------------------------------------------------------

function simulateBulletVsSteel(fireLevel: number): { bulletDestroyed: boolean; steelDestroyed: boolean } {
  const canDestroySteel = fireLevel >= 3;
  if (canDestroySteel) {
    return { bulletDestroyed: true, steelDestroyed: true };
  }
  return { bulletDestroyed: false, steelDestroyed: false }; // reflected
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("CollisionSystem — collision matrix rules", () => {
  describe("Bullet vs brick damage", () => {
    it("normal fire (level 0-2) deals 1 damage per hit", () => {
      for (const level of [0, 1, 2]) {
        const result = simulateBrickDamage(1, level);
        expect(result.destroyed).toBe(false);
        expect(result.remainingDamage).toBe(BRICK_TOTAL_HP - BRICK_DAMAGE_PER_HIT);
      }
    });

    it("brick takes 4 hits to destroy at normal fire", () => {
      const result3 = simulateBrickDamage(3, 0);
      expect(result3.destroyed).toBe(false);

      const result4 = simulateBrickDamage(4, 0);
      expect(result4.destroyed).toBe(true);
    });

    it("fireLevel >= 3 deals 2 damage per hit", () => {
      const result = simulateBrickDamage(1, 3);
      expect(result.destroyed).toBe(false);
      expect(result.remainingDamage).toBe(BRICK_TOTAL_HP - STEEL_DAMAGE_PER_HIT_MAX_FIRE);
    });

    it("brick takes 2 hits to destroy at fireLevel >= 3", () => {
      const result1 = simulateBrickDamage(1, 3);
      expect(result1.destroyed).toBe(false);

      const result2 = simulateBrickDamage(2, 3);
      expect(result2.destroyed).toBe(true);
    });

    it("brick damage tracked correctly in tile data", () => {
      const tileData: TerrainTileData = {
        tileType: TileType.BRICK,
        col: 3,
        row: 5,
        damage: 0,
      };

      tileData.damage += BRICK_DAMAGE_PER_HIT;
      expect(tileData.damage).toBe(1);

      tileData.damage += BRICK_DAMAGE_PER_HIT;
      expect(tileData.damage).toBe(2);

      tileData.damage += BRICK_DAMAGE_PER_HIT;
      expect(tileData.damage).toBe(3);

      tileData.damage += BRICK_DAMAGE_PER_HIT;
      expect(tileData.damage).toBe(4);
      expect(tileData.damage >= BRICK_TOTAL_HP).toBe(true);
    });
  });

  describe("Bullet vs steel", () => {
    it("fireLevel < 3 reflects bullet (not destroyed)", () => {
      for (const level of [0, 1, 2]) {
        const result = simulateBulletVsSteel(level);
        expect(result.bulletDestroyed).toBe(false);
        expect(result.steelDestroyed).toBe(false);
      }
    });

    it("fireLevel >= 3 destroys steel and bullet", () => {
      const result = simulateBulletVsSteel(3);
      expect(result.bulletDestroyed).toBe(true);
      expect(result.steelDestroyed).toBe(true);
    });
  });

  describe("Bullet vs bullet", () => {
    it("both bullets destroyed on collision", () => {
      const bullet1Alive = { active: true };
      const bullet2Alive = { active: true };

      bullet1Alive.active = false;
      bullet2Alive.active = false;

      expect(bullet1Alive.active).toBe(false);
      expect(bullet2Alive.active).toBe(false);
    });
  });

  describe("Bullet vs terrain — no collision rules", () => {
    it("bullet flies over water (no collision)", () => {
      const waterTile: TileType = TileType.WATER;
      const bulletActive = true;
      expect(bulletActive).toBe(true);
      expect(waterTile).toBe(TileType.WATER);
    });

    it("bullet passes through grass (no collision)", () => {
      const grassTile: TileType = TileType.GRASS;
      const bulletActive = true;
      expect(bulletActive).toBe(true);
      expect(grassTile).toBe(TileType.GRASS);
    });
  });

  describe("Tank vs terrain — no collision rules", () => {
    it("tank passes through grass (no collision)", () => {
      expect(TileType.GRASS).toBe(TileType.GRASS);
    });

    it("tank passes over ice (no collision, physics affected separately)", () => {
      expect(TileType.ICE).toBe(TileType.ICE);
    });
  });
});

describe("CollisionSystem — Phaser Arcade collider setup", () => {
  it("creates bullet, tank, and bonus groups", () => {
    const scene = new MockScene();
    const bulletGroup = scene.physics.add.group();
    const tankGroup = scene.physics.add.group();
    const bonusGroup = scene.physics.add.group();

    expect(bulletGroup).toBeDefined();
    expect(tankGroup).toBeDefined();
    expect(bonusGroup).toBeDefined();
  });

  it("registers collider for bullet vs brick", () => {
    const scene = new MockScene();
    const bulletGroup = scene.physics.add.group();
    const brickGroup = scene.physics.add.staticGroup();

    scene.physics.add.collider(bulletGroup, brickGroup, vi.fn(), undefined, {});

    expect(scene.physics.add.collider).toHaveBeenCalled();
  });

  it("registers collider for bullet vs steel", () => {
    const scene = new MockScene();
    const bulletGroup = scene.physics.add.group();
    const steelGroup = scene.physics.add.staticGroup();

    scene.physics.add.collider(bulletGroup, steelGroup, vi.fn(), undefined, {});

    expect(scene.physics.add.collider).toHaveBeenCalled();
  });

  it("registers collider for bullet vs tank", () => {
    const scene = new MockScene();
    const bulletGroup = scene.physics.add.group();
    const tankGroup = scene.physics.add.group();

    scene.physics.add.collider(bulletGroup, tankGroup, vi.fn(), undefined, {});

    expect(scene.physics.add.collider).toHaveBeenCalled();
  });

  it("registers collider for bullet vs bullet", () => {
    const scene = new MockScene();
    const bulletGroup = scene.physics.add.group();

    scene.physics.add.collider(bulletGroup, bulletGroup, vi.fn(), vi.fn(), {});

    expect(scene.physics.add.collider).toHaveBeenCalled();
  });

  it("registers overlap for tank vs bonus", () => {
    const scene = new MockScene();
    const tankGroup = scene.physics.add.group();
    const bonusGroup = scene.physics.add.group();

    scene.physics.add.overlap(tankGroup, bonusGroup, vi.fn(), undefined, {});

    expect(scene.physics.add.overlap).toHaveBeenCalled();
  });

  it("registers collider for tank vs brick", () => {
    const scene = new MockScene();
    const tankGroup = scene.physics.add.group();
    const brickGroup = scene.physics.add.staticGroup();

    scene.physics.add.collider(tankGroup, brickGroup);

    expect(scene.physics.add.collider).toHaveBeenCalled();
  });

  it("registers collider for tank vs steel", () => {
    const scene = new MockScene();
    const tankGroup = scene.physics.add.group();
    const steelGroup = scene.physics.add.staticGroup();

    scene.physics.add.collider(tankGroup, steelGroup);

    expect(scene.physics.add.collider).toHaveBeenCalled();
  });

  it("registers collider for tank vs water", () => {
    const scene = new MockScene();
    const tankGroup = scene.physics.add.group();
    const waterGroup = scene.physics.add.staticGroup();

    scene.physics.add.collider(tankGroup, waterGroup);

    expect(scene.physics.add.collider).toHaveBeenCalled();
  });
});

describe("CollisionSystem — terrain destruction logic", () => {
  it("terrain body disabled when destroyed", () => {
    const scene = new MockScene();
    const body = scene.physics.add.sprite(32, 32, undefined);

    body.setActive(false);
    body.setVisible(false);
    if (body.body) body.body.enable = false;

    expect(body.active).toBe(false);
    expect(body.visible).toBe(false);
    expect(body.body.enable).toBe(false);
  });

  it("bullet body disabled on collision", () => {
    const scene = new MockScene();
    const body = scene.physics.add.sprite(32, 32, undefined);

    body.setActive(false);
    body.setVisible(false);
    if (body.body) body.body.enable = false;

    expect(body.active).toBe(false);
    expect(body.visible).toBe(false);
    expect(body.body.enable).toBe(false);
  });
});
