/**
 * settingsStore — Zustand store for game settings with localStorage persistence.
 *
 * Manages:
 * - Volume, theme, CRT, reduceMotion, language, keybindings
 * - Persists to localStorage on every change
 * - Initializes from localStorage on load
 */

import { type Locale, getCurrentLocale, setLocale } from "@/infra/i18n/i18n";
import { storage } from "@/infra/storage/LocalStorageAdapter";
import { DEFAULT_SETTINGS, type Keybindings, type Settings } from "@/infra/storage/schemas";
import { create } from "zustand";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SETTINGS_STORAGE_KEY = "tank_reforged_settings";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function loadSettings(): Settings {
  const raw = storage.get<unknown>(SETTINGS_STORAGE_KEY, null);
  if (raw === null) {
    return { ...DEFAULT_SETTINGS, language: getCurrentLocale() };
  }

  // Merge with defaults for safety
  try {
    const parsed = raw as Partial<Settings>;
    const merged: Settings = {
      volume:
        typeof parsed.volume === "number"
          ? Math.max(0, Math.min(1, parsed.volume))
          : DEFAULT_SETTINGS.volume,
      theme: parsed.theme === "classic" ? "classic" : DEFAULT_SETTINGS.theme,
      crt: typeof parsed.crt === "boolean" ? parsed.crt : DEFAULT_SETTINGS.crt,
      reduceMotion:
        typeof parsed.reduceMotion === "boolean"
          ? parsed.reduceMotion
          : DEFAULT_SETTINGS.reduceMotion,
      colorblind:
        typeof parsed.colorblind === "boolean" ? parsed.colorblind : DEFAULT_SETTINGS.colorblind,
      language:
        parsed.language === "zh" ? "zh" : parsed.language === "en" ? "en" : getCurrentLocale(),
      keybindings:
        typeof parsed.keybindings === "object" && parsed.keybindings !== null
          ? (parsed.keybindings as Keybindings)
          : DEFAULT_SETTINGS.keybindings,
      gamepadEnabled:
        typeof parsed.gamepadEnabled === "boolean"
          ? parsed.gamepadEnabled
          : DEFAULT_SETTINGS.gamepadEnabled,
      showAchievements:
        typeof parsed.showAchievements === "boolean"
          ? parsed.showAchievements
          : DEFAULT_SETTINGS.showAchievements,
    };

    // Sync locale
    setLocale(merged.language);
    return merged;
  } catch {
    setLocale(getCurrentLocale());
    return { ...DEFAULT_SETTINGS };
  }
}

function persistSettings(settings: Settings): void {
  storage.set(SETTINGS_STORAGE_KEY, settings);
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export interface SettingsState extends Settings {
  setVolume: (volume: number) => void;
  setTheme: (theme: "neon" | "classic") => void;
  toggleCrt: () => void;
  toggleReduceMotion: () => void;
  toggleColorblind: () => void;
  setLanguage: (language: Locale) => void;
  setKeybindings: (keybindings: Keybindings) => void;
  toggleGamepadEnabled: () => void;
  toggleShowAchievements: () => void;
  resetToDefaults: () => void;
}

const initialSettings = loadSettings();

export const useSettingsStore = create<SettingsState>((set) => ({
  // Initial state (loaded from localStorage)
  volume: initialSettings.volume,
  theme: initialSettings.theme,
  crt: initialSettings.crt,
  reduceMotion: initialSettings.reduceMotion,
  colorblind: initialSettings.colorblind,
  language: initialSettings.language,
  keybindings: initialSettings.keybindings,
  gamepadEnabled: initialSettings.gamepadEnabled,
  showAchievements: initialSettings.showAchievements,

  // Actions
  setVolume: (volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    set((state) => {
      const next = { ...state, volume: clamped };
      persistSettings(next);
      return next;
    });
  },

  setTheme: (theme: "neon" | "classic") => {
    set((state) => {
      const next = { ...state, theme };
      persistSettings(next);
      applyThemeToCSS(theme);
      return next;
    });
  },

  toggleCrt: () => {
    set((state) => {
      const next = { ...state, crt: !state.crt };
      persistSettings(next);
      applyCRT(next.crt);
      return next;
    });
  },

  toggleReduceMotion: () => {
    set((state) => {
      const next = { ...state, reduceMotion: !state.reduceMotion };
      persistSettings(next);
      return next;
    });
  },

  toggleColorblind: () => {
    set((state) => {
      const next = { ...state, colorblind: !state.colorblind };
      persistSettings(next);
      return next;
    });
  },

  setLanguage: (language: Locale) => {
    set((state) => {
      const next = { ...state, language };
      persistSettings(next);
      setLocale(language);
      return next;
    });
  },

  setKeybindings: (keybindings: Keybindings) => {
    set((state) => {
      const next = { ...state, keybindings };
      persistSettings(next);
      return next;
    });
  },

  toggleGamepadEnabled: () => {
    set((state) => {
      const next = { ...state, gamepadEnabled: !state.gamepadEnabled };
      persistSettings(next);
      return next;
    });
  },

  toggleShowAchievements: () => {
    set((state) => {
      const next = { ...state, showAchievements: !state.showAchievements };
      persistSettings(next);
      return next;
    });
  },

  resetToDefaults: () => {
    const next = { ...DEFAULT_SETTINGS };
    persistSettings(next);
    setLocale(next.language);
    applyThemeToCSS(next.theme);
    applyCRT(next.crt);
    return next;
  },
}));

// ---------------------------------------------------------------------------
// CSS integration
// ---------------------------------------------------------------------------

function applyThemeToCSS(theme: "neon" | "classic"): void {
  const root = document.documentElement;
  if (!root) return;

  if (theme === "classic") {
    root.style.setProperty("--tank-bg", "#1a1a2e");
    root.style.setProperty("--tank-panel", "#16213e");
    root.style.setProperty("--tank-accent", "#e94560");
    root.style.setProperty("--tank-text", "#eaeaea");
    root.style.setProperty("--tank-muted", "#888888");
    root.style.setProperty("--tank-gold", "#ffd700");
    root.style.setProperty("--tank-orange", "#ff8c00");
    root.style.setProperty("--tank-blue", "#4a9eff");
    root.style.setProperty("--tank-green", "#33ff66");
    root.style.setProperty("--tank-red", "#ff4444");
    root.style.setProperty("--tank-purple", "#aa44ff");
    root.style.setProperty("--tank-brick", "#b85c3a");
    root.style.setProperty("--tank-steel", "#6a6a6a");
    root.style.setProperty("--tank-water", "#2a5a8c");
    root.style.setProperty("--tank-grass", "#2a8a3a");
    root.style.setProperty("--tank-ice", "#aaccdd");
  } else {
    // Neon theme (defaults)
    root.style.setProperty("--tank-bg", "#0a0a0f");
    root.style.setProperty("--tank-panel", "#111827");
    root.style.setProperty("--tank-accent", "#ff6b00");
    root.style.setProperty("--tank-text", "#e5e7eb");
    root.style.setProperty("--tank-muted", "#7b8497");
    root.style.setProperty("--tank-gold", "#ffcc00");
    root.style.setProperty("--tank-orange", "#ff6b00");
    root.style.setProperty("--tank-blue", "#00f2ff");
    root.style.setProperty("--tank-green", "#33ff66");
    root.style.setProperty("--tank-red", "#ff4444");
    root.style.setProperty("--tank-purple", "#aa44ff");
    root.style.setProperty("--tank-brick", "#d4654a");
    root.style.setProperty("--tank-steel", "#4a9eff");
    root.style.setProperty("--tank-water", "#1a3a5c");
    root.style.setProperty("--tank-grass", "#33ff66");
    root.style.setProperty("--tank-ice", "#88ccff");
  }
}

function applyCRT(enabled: boolean): void {
  const container = document.getElementById("game-container");
  if (!container) return;

  if (enabled) {
    container.classList.add("crt-enabled");
  } else {
    container.classList.remove("crt-enabled");
  }
}

// Apply theme on load
applyThemeToCSS(initialSettings.theme);
applyCRT(initialSettings.crt);
