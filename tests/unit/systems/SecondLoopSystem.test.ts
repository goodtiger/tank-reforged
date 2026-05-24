import { describe, it, expect } from "vitest";
import {
  isSecondLoop,
  isSecondLoopUnlocked,
  getBaseLevelId,
  getSpawnIntervalMultiplier,
  loadLevelForStage,
} from "@/systems/SecondLoopSystem";

describe("SecondLoopSystem", () => {
  describe("isSecondLoop", () => {
    it("returns false for levels 1-35", () => {
      expect(isSecondLoop(1)).toBe(false);
      expect(isSecondLoop(35)).toBe(false);
    });

    it("returns true for levels 36-70", () => {
      expect(isSecondLoop(36)).toBe(true);
      expect(isSecondLoop(70)).toBe(true);
    });

    it("returns false for out-of-range levels", () => {
      expect(isSecondLoop(0)).toBe(false);
      expect(isSecondLoop(71)).toBe(false);
    });
  });

  describe("isSecondLoopUnlocked", () => {
    it("returns false before level 35 completed", () => {
      expect(isSecondLoopUnlocked(34)).toBe(false);
    });

    it("returns true at and after level 35", () => {
      expect(isSecondLoopUnlocked(35)).toBe(true);
      expect(isSecondLoopUnlocked(36)).toBe(true);
    });
  });

  describe("getBaseLevelId", () => {
    it("returns same ID for first loop levels", () => {
      expect(getBaseLevelId(1)).toBe(1);
      expect(getBaseLevelId(35)).toBe(35);
    });

    it("maps level 36 to level 1", () => {
      expect(getBaseLevelId(36)).toBe(1);
    });

    it("maps level 70 to level 35", () => {
      expect(getBaseLevelId(70)).toBe(35);
    });
  });

  describe("getSpawnIntervalMultiplier", () => {
    it("returns 1.0 for first loop", () => {
      expect(getSpawnIntervalMultiplier(1)).toBe(1.0);
      expect(getSpawnIntervalMultiplier(35)).toBe(1.0);
    });

    it("returns 0.5 for second loop", () => {
      expect(getSpawnIntervalMultiplier(36)).toBe(0.5);
      expect(getSpawnIntervalMultiplier(70)).toBe(0.5);
    });
  });

  describe("loadLevelForStage", () => {
    it("loads first loop levels normally", () => {
      const level = loadLevelForStage(1);
      expect(level.id).toBe(1);
    });

    it("loads second loop levels with harder enemies", () => {
      const level = loadLevelForStage(36);
      expect(level.id).toBe(36);
      expect(level.difficulty).toBeGreaterThanOrEqual(1);
      expect(level.enemies.length).toBe(4);
    });

    it("throws for out-of-range level ID", () => {
      expect(() => loadLevelForStage(0)).toThrow();
      expect(() => loadLevelForStage(71)).toThrow();
    });
  });
});
