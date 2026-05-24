/**
 * AchievementSystem — tracks and awards achievements based on game events.
 *
 * Achievements:
 * - "firstBlood": Kill first enemy
 * - "noDamage": Clear a level without losing lives
 * - "fullArsenal": Collect all 6 power-up types in one level
 * - "speedRunner": Clear a level in under 60 seconds
 * - "completionist": Complete all 35 levels
 * - "survivor": Complete all 70 levels (second loop)
 *
 * Persists unlocked achievements to localStorage.
 * Shows notification when achievement unlocked.
 */

import { storage } from "@/infra/storage/LocalStorageAdapter";
import { BonusType } from "@/core/Types";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ACHIEVEMENTS_STORAGE_KEY = "tank_reforged_achievements";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type AchievementId =
  | "firstBlood"
  | "noDamage"
  | "fullArsenal"
  | "speedRunner"
  | "completionist"
  | "survivor";

export interface AchievementDef {
  id: AchievementId;
  name: string;
  description: string;
}

export interface GameStateForAchievement {
  /** Total enemies killed across all time. */
  totalKills: number;
  /** Whether any lives were lost in the current level. */
  livesLostInLevel: boolean;
  /** Power-up types collected in the current level. */
  powerUpsCollectedInLevel: Set<BonusType>;
  /** Time elapsed in the current level (ms). */
  levelTimeMs: number;
  /** Highest stage ever reached. */
  highestStage: number;
  /** Whether second loop is unlocked/completed. */
  secondLoopCompleted: boolean;
}

// ---------------------------------------------------------------------------
// Achievement Definitions
// ---------------------------------------------------------------------------

export const ACHIEVEMENTS: Record<AchievementId, AchievementDef> = {
  firstBlood: {
    id: "firstBlood",
    name: "achievement.firstBlood",
    description: "Kill first enemy",
  },
  noDamage: {
    id: "noDamage",
    name: "achievement.noDamage",
    description: "Clear a level without losing lives",
  },
  fullArsenal: {
    id: "fullArsenal",
    name: "achievement.fullArsenal",
    description: "Collect all 6 power-ups in one level",
  },
  speedRunner: {
    id: "speedRunner",
    name: "achievement.speedRunner",
    description: "Clear a level in under 60 seconds",
  },
  completionist: {
    id: "completionist",
    name: "achievement.completionist",
    description: "Complete all 35 levels",
  },
  survivor: {
    id: "survivor",
    name: "achievement.survivor",
    description: "Complete all 70 levels",
  },
} as const;

// ---------------------------------------------------------------------------
// AchievementSystem
// ---------------------------------------------------------------------------

export class AchievementSystem {
  private unlocked: Set<AchievementId>;
  private onUnlocked: ((achievement: AchievementDef) => void) | null = null;

  constructor() {
    this.unlocked = this.loadUnlocked();
  }

  /**
   * Set callback for when an achievement is unlocked.
   * Used to show notifications.
   */
  setOnUnlocked(callback: (achievement: AchievementDef) => void): void {
    this.onUnlocked = callback;
  }

  /**
   * Check achievements based on current game state.
   * Returns array of newly unlocked achievements, or null if none.
   */
  check(
    gameState: GameStateForAchievement,
  ): AchievementDef[] | null {
    const newlyUnlocked: AchievementDef[] = [];

    // firstBlood: kill first enemy
    if (
      !this.unlocked.has("firstBlood") &&
      gameState.totalKills >= 1
    ) {
      this.unlock("firstBlood", newlyUnlocked);
    }

    // noDamage: clear level without losing lives
    if (
      !this.unlocked.has("noDamage") &&
      !gameState.livesLostInLevel &&
      gameState.totalKills > 0
    ) {
      this.unlock("noDamage", newlyUnlocked);
    }

    // fullArsenal: collect all 6 power-up types in one level
    if (
      !this.unlocked.has("fullArsenal") &&
      gameState.powerUpsCollectedInLevel.size >= 6
    ) {
      this.unlock("fullArsenal", newlyUnlocked);
    }

    // speedRunner: clear a level in under 60 seconds
    if (
      !this.unlocked.has("speedRunner") &&
      gameState.levelTimeMs > 0 &&
      gameState.levelTimeMs < 60_000
    ) {
      this.unlock("speedRunner", newlyUnlocked);
    }

    // completionist: complete all 35 levels
    if (
      !this.unlocked.has("completionist") &&
      gameState.highestStage >= 35
    ) {
      this.unlock("completionist", newlyUnlocked);
    }

    // survivor: complete all 70 levels (second loop)
    if (
      !this.unlocked.has("survivor") &&
      gameState.secondLoopCompleted
    ) {
      this.unlock("survivor", newlyUnlocked);
    }

    return newlyUnlocked.length > 0 ? newlyUnlocked : null;
  }

  /** Check if an achievement is already unlocked. */
  isUnlocked(id: AchievementId): boolean {
    return this.unlocked.has(id);
  }

  /** Get all unlocked achievement IDs. */
  getUnlockedIds(): AchievementId[] {
    return Array.from(this.unlocked);
  }

  /** Get count of unlocked achievements. */
  getUnlockedCount(): number {
    return this.unlocked.size;
  }

  /** Get total number of achievements. */
  getTotalCount(): number {
    return Object.keys(ACHIEVEMENTS).length;
  }

  /** Load unlocked achievements from localStorage. */
  private loadUnlocked(): Set<AchievementId> {
    try {
      const stored = storage.get<string | null>(ACHIEVEMENTS_STORAGE_KEY, null);
      if (stored) {
        const ids = JSON.parse(stored) as string[];
        return new Set(ids.filter((id): id is AchievementId => id in ACHIEVEMENTS));
      }
    } catch {
      // Ignore errors
    }
    return new Set();
  }

  /** Save unlocked achievements to localStorage. */
  private saveUnlocked(): void {
    storage.set(ACHIEVEMENTS_STORAGE_KEY, Array.from(this.unlocked));
  }

  /** Unlock an achievement and trigger callback. */
  private unlock(id: AchievementId, newlyUnlocked: AchievementDef[]): void {
    this.unlocked.add(id);
    this.saveUnlocked();

    const def = ACHIEVEMENTS[id];
    newlyUnlocked.push(def);

    if (this.onUnlocked) {
      this.onUnlocked(def);
    }
  }
}

// Singleton instance
export const achievementSystem = new AchievementSystem();
