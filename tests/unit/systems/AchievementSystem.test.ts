import { describe, it, expect, beforeEach, vi } from "vitest";
import { AchievementSystem, ACHIEVEMENTS, type GameStateForAchievement } from "@/systems/AchievementSystem";
import { BonusType } from "@/core/Types";

function makeGameState(overrides: Partial<GameStateForAchievement> = {}): GameStateForAchievement {
  return {
    totalKills: 0,
    livesLostInLevel: false,
    powerUpsCollectedInLevel: new Set(),
    levelTimeMs: 0,
    highestStage: 0,
    secondLoopCompleted: false,
    ...overrides,
  };
}

describe("AchievementSystem", () => {
  let system: AchievementSystem;

  beforeEach(() => {
    localStorage.clear();
    system = new AchievementSystem();
  });

  describe("firstBlood", () => {
    it("unlocks when first enemy is killed", () => {
      const state = makeGameState({ totalKills: 1 });
      const result = system.check(state);
      expect(result).not.toBeNull();
      expect(result!.find((a) => a.id === "firstBlood")).toBeDefined();
    });

    it("does not unlock without kills", () => {
      const state = makeGameState({ totalKills: 0 });
      const result = system.check(state);
      expect(result?.find((a) => a.id === "firstBlood")).toBeUndefined();
    });

    it("does not re-unlock after already unlocked", () => {
      system.check(makeGameState({ totalKills: 1 }));
      const result = system.check(makeGameState({ totalKills: 1 }));
      expect(result?.find((a) => a.id === "firstBlood")).toBeUndefined();
    });
  });

  describe("noDamage", () => {
    it("unlocks when level cleared without losing lives", () => {
      const state = makeGameState({
        totalKills: 20,
        livesLostInLevel: false,
      });
      const result = system.check(state);
      expect(result?.find((a) => a.id === "noDamage")).toBeDefined();
    });

    it("does not unlock if lives were lost", () => {
      const state = makeGameState({
        totalKills: 20,
        livesLostInLevel: true,
      });
      const result = system.check(state);
      expect(result?.find((a) => a.id === "noDamage")).toBeUndefined();
    });
  });

  describe("fullArsenal", () => {
    it("unlocks when all 6 power-up types collected", () => {
      const state = makeGameState({
        powerUpsCollectedInLevel: new Set([
          BonusType.STAR,
          BonusType.GRENADE,
          BonusType.CLOCK,
          BonusType.HELMET,
          BonusType.SHOVEL,
          BonusType.TANK,
        ]),
      });
      const result = system.check(state);
      expect(result?.find((a) => a.id === "fullArsenal")).toBeDefined();
    });

    it("does not unlock with fewer than 6 types", () => {
      const state = makeGameState({
        powerUpsCollectedInLevel: new Set([BonusType.STAR, BonusType.GRENADE]),
      });
      const result = system.check(state);
      expect(result?.find((a) => a.id === "fullArsenal")).toBeUndefined();
    });
  });

  describe("speedRunner", () => {
    it("unlocks when level cleared in under 60 seconds", () => {
      const state = makeGameState({ levelTimeMs: 55_000 });
      const result = system.check(state);
      expect(result?.find((a) => a.id === "speedRunner")).toBeDefined();
    });

    it("does not unlock for levels taking 60+ seconds", () => {
      const state = makeGameState({ levelTimeMs: 65_000 });
      const result = system.check(state);
      expect(result?.find((a) => a.id === "speedRunner")).toBeUndefined();
    });

    it("does not unlock with zero time", () => {
      const state = makeGameState({ levelTimeMs: 0 });
      const result = system.check(state);
      expect(result?.find((a) => a.id === "speedRunner")).toBeUndefined();
    });
  });

  describe("completionist", () => {
    it("unlocks when all 35 levels completed", () => {
      const state = makeGameState({ highestStage: 35 });
      const result = system.check(state);
      expect(result?.find((a) => a.id === "completionist")).toBeDefined();
    });

    it("does not unlock before level 35", () => {
      const state = makeGameState({ highestStage: 34 });
      const result = system.check(state);
      expect(result?.find((a) => a.id === "completionist")).toBeUndefined();
    });
  });

  describe("survivor", () => {
    it("unlocks when second loop completed", () => {
      const state = makeGameState({ secondLoopCompleted: true });
      const result = system.check(state);
      expect(result?.find((a) => a.id === "survivor")).toBeDefined();
    });

    it("does not unlock without second loop", () => {
      const state = makeGameState({ secondLoopCompleted: false });
      const result = system.check(state);
      expect(result?.find((a) => a.id === "survivor")).toBeUndefined();
    });
  });

  describe("isUnlocked", () => {
    it("returns true for unlocked achievements", () => {
      system.check(makeGameState({ totalKills: 1 }));
      expect(system.isUnlocked("firstBlood")).toBe(true);
    });

    it("returns false for not-yet-unlocked achievements", () => {
      expect(system.isUnlocked("firstBlood")).toBe(false);
    });
  });

  describe("getUnlockedCount", () => {
    it("returns 0 initially", () => {
      expect(system.getUnlockedCount()).toBe(0);
    });

    it("increments as achievements are unlocked", () => {
      system.check(makeGameState({ totalKills: 1, livesLostInLevel: true }));
      expect(system.getUnlockedCount()).toBe(1);
    });
  });

  describe("getTotalCount", () => {
    it("returns total number of defined achievements", () => {
      expect(system.getTotalCount()).toBe(Object.keys(ACHIEVEMENTS).length);
    });
  });

  describe("onUnlocked callback", () => {
    it("fires callback when achievement is unlocked", () => {
      const callback = vi.fn();
      system.setOnUnlocked(callback);
      system.check(makeGameState({ totalKills: 1, livesLostInLevel: true }));
      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith(ACHIEVEMENTS.firstBlood);
    });
  });
});
