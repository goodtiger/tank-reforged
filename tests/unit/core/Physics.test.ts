import { describe, expect, it } from "vitest";
import * as Physics from "@/core/Physics";

describe("Physics constants", () => {
  describe("Movement speeds", () => {
    it("PLAYER_MOVE_SPEED_SLOW = 1.5", () => {
      expect(Physics.PLAYER_MOVE_SPEED_SLOW).toBe(1.5);
    });

    it("PLAYER_MOVE_SPEED_MEDIUM = 2.0", () => {
      expect(Physics.PLAYER_MOVE_SPEED_MEDIUM).toBe(2.0);
    });

    it("ENEMY_MOVE_SPEED_SLOW = 1.0", () => {
      expect(Physics.ENEMY_MOVE_SPEED_SLOW).toBe(1.0);
    });

    it("ENEMY_MOVE_SPEED_FAST = 3.0", () => {
      expect(Physics.ENEMY_MOVE_SPEED_FAST).toBe(3.0);
    });
  });

  describe("Bullet speeds", () => {
    it("BULLET_SPEED_SLOW = 3", () => {
      expect(Physics.BULLET_SPEED_SLOW).toBe(3);
    });

    it("BULLET_SPEED_MEDIUM = 4", () => {
      expect(Physics.BULLET_SPEED_MEDIUM).toBe(4);
    });

    it("BULLET_SPEED_FAST = 6", () => {
      expect(Physics.BULLET_SPEED_FAST).toBe(6);
    });
  });

  describe("Ice physics", () => {
    it("ICE_DECELERATION = 0.10", () => {
      expect(Physics.ICE_DECELERATION).toBe(0.1);
    });

    it("ICE_MIN_SLIDE = 8", () => {
      expect(Physics.ICE_MIN_SLIDE).toBe(8);
    });

    it("ICE_MAX_SLIDE = 24", () => {
      expect(Physics.ICE_MAX_SLIDE).toBe(24);
    });
  });

  describe("Wall damage", () => {
    it("BRICK_DAMAGE_PER_HIT = 1", () => {
      expect(Physics.BRICK_DAMAGE_PER_HIT).toBe(1);
    });

    it("BRICK_TOTAL_HP = 4", () => {
      expect(Physics.BRICK_TOTAL_HP).toBe(4);
    });

    it("STEEL_DAMAGE_PER_HIT_MAX_FIRE = 2", () => {
      expect(Physics.STEEL_DAMAGE_PER_HIT_MAX_FIRE).toBe(2);
    });
  });

  describe("Tank HP", () => {
    it("ARMOR_HP = 4", () => {
      expect(Physics.ARMOR_HP).toBe(4);
    });
  });

  describe("Power-up durations (ms)", () => {
    it("SHIELD_DURATION = 10000 (10s)", () => {
      expect(Physics.SHIELD_DURATION).toBe(10_000);
    });

    it("FREEZE_DURATION = 8000 (8s)", () => {
      expect(Physics.FREEZE_DURATION).toBe(8_000);
    });

    it("SHOVEL_DURATION = 15000 (15s)", () => {
      expect(Physics.SHOVEL_DURATION).toBe(15_000);
    });
  });

  describe("Fire rates (frames)", () => {
    it("FIRE_RATE_SLOW = 60", () => {
      expect(Physics.FIRE_RATE_SLOW).toBe(60);
    });

    it("FIRE_RATE_FAST = 30", () => {
      expect(Physics.FIRE_RATE_FAST).toBe(30);
    });
  });
});
