import { z } from "zod";

// ---------------------------------------------------------------------------
// Keybindings
// ---------------------------------------------------------------------------

export const KeybindingsSchema = z.object({
  up: z.array(z.string()).nonempty(),
  down: z.array(z.string()).nonempty(),
  left: z.array(z.string()).nonempty(),
  right: z.array(z.string()).nonempty(),
  fire: z.array(z.string()).nonempty(),
  pause: z.array(z.string()).nonempty(),
});

export type Keybindings = z.output<typeof KeybindingsSchema>;

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export const SettingsSchema = z.object({
  volume: z.number().min(0).max(1),
  theme: z.enum(["neon", "classic"]),
  crt: z.boolean(),
  reduceMotion: z.boolean(),
  colorblind: z.boolean(),
  language: z.enum(["zh", "en"]),
  keybindings: KeybindingsSchema,
  gamepadEnabled: z.boolean(),
  showAchievements: z.boolean(),
});

export type Settings = z.output<typeof SettingsSchema>;

// ---------------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------------

export const ProgressSchema = z.object({
  highestStage: z.number().int().nonnegative(),
  totalScore: z.number().int().nonnegative(),
  completedLevels: z.array(z.number().int().nonnegative()),
  unlockedLevels: z.array(z.number().int().nonnegative()),
});

export type Progress = z.output<typeof ProgressSchema>;

// ---------------------------------------------------------------------------
// Default values
// ---------------------------------------------------------------------------

export const DEFAULT_KEYBINDINGS: Keybindings = {
  up: ["ArrowUp", "w", "W"],
  down: ["ArrowDown", "s", "S"],
  left: ["ArrowLeft", "a", "A"],
  right: ["ArrowRight", "d", "D"],
  fire: ["j", "J", " "],
  pause: ["p", "P", "Escape"],
};

export const DEFAULT_SETTINGS: Settings = {
  volume: 1,
  theme: "neon",
  crt: false,
  reduceMotion: false,
  colorblind: false,
  language: "en",
  keybindings: DEFAULT_KEYBINDINGS,
  gamepadEnabled: true,
  showAchievements: true,
};

export const DEFAULT_PROGRESS: Progress = {
  highestStage: 0,
  totalScore: 0,
  completedLevels: [],
  unlockedLevels: [1],
};

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------

/**
 * Validates raw settings data. Returns parsed settings or falls back to defaults.
 */
export function validateSettings(raw: unknown): Settings {
  const result = SettingsSchema.safeParse(raw);
  if (result.success) return result.data;

  // Merge partial valid data with defaults
  if (typeof raw === "object" && raw !== null) {
    const partial = raw as Record<string, unknown>;
    const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS };

    if (typeof partial.volume === "number") {
      merged.volume = Math.max(0, Math.min(1, partial.volume));
    }
    if (partial.theme === "neon" || partial.theme === "classic") {
      merged.theme = partial.theme;
    }
    if (typeof partial.crt === "boolean") merged.crt = partial.crt;
    if (typeof partial.reduceMotion === "boolean")
      merged.reduceMotion = partial.reduceMotion;
    if (typeof partial.colorblind === "boolean") merged.colorblind = partial.colorblind;
    if (partial.language === "zh" || partial.language === "en") {
      merged.language = partial.language;
    }
    if (typeof partial.keybindings === "object" && partial.keybindings !== null) {
      const kbResult = KeybindingsSchema.safeParse(partial.keybindings);
      if (kbResult.success) merged.keybindings = kbResult.data;
    }
    if (typeof partial.gamepadEnabled === "boolean") merged.gamepadEnabled = partial.gamepadEnabled;
    if (typeof partial.showAchievements === "boolean") merged.showAchievements = partial.showAchievements;

    return SettingsSchema.parse(merged);
  }

  return { ...DEFAULT_SETTINGS };
}

/**
 * Validates raw progress data. Returns parsed progress or falls back to defaults.
 */
export function validateProgress(raw: unknown): Progress {
  const result = ProgressSchema.safeParse(raw);
  if (result.success) return result.data;

  if (typeof raw === "object" && raw !== null) {
    const partial = raw as Record<string, unknown>;
    const merged: Record<string, unknown> = { ...DEFAULT_PROGRESS };

    if (typeof partial.highestStage === "number" && Number.isFinite(partial.highestStage)) {
      merged.highestStage = Math.max(0, Math.floor(partial.highestStage));
    }
    if (typeof partial.totalScore === "number" && Number.isFinite(partial.totalScore)) {
      merged.totalScore = Math.max(0, Math.floor(partial.totalScore));
    }
    if (Array.isArray(partial.completedLevels)) {
      merged.completedLevels = partial.completedLevels.filter(
        (n) => typeof n === "number" && Number.isFinite(n) && n >= 0,
      );
    }
    if (Array.isArray(partial.unlockedLevels)) {
      merged.unlockedLevels = partial.unlockedLevels.filter(
        (n) => typeof n === "number" && Number.isFinite(n) && n >= 0,
      );
    }

    return ProgressSchema.parse(merged);
  }

  return { ...DEFAULT_PROGRESS };
}
