/**
 * i18n — Simple internationalization system with zh/en support.
 *
 * Features:
 * - setLocale(locale): switch language
 * - t(key): get translated string
 * - getCurrentLocale(): get current locale
 * - Auto-detect browser language on first load
 * - Persist locale to localStorage
 */

import { storage } from "@/infra/storage/LocalStorageAdapter";

import zh from "./zh.json";
import en from "./en.json";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type Locale = "zh" | "en";

type TranslationMap = Record<string, string>;

// ---------------------------------------------------------------------------
// Translation dictionaries
// ---------------------------------------------------------------------------

const dictionaries: Record<Locale, TranslationMap> = {
  zh: zh as TranslationMap,
  en: en as TranslationMap,
};

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const LOCALE_STORAGE_KEY = "tank_reforged_locale";
const DEFAULT_LOCALE: Locale = "en";

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

let currentLocale: Locale = detectInitialLocale();

// ---------------------------------------------------------------------------
// Detection
// ---------------------------------------------------------------------------

function detectInitialLocale(): Locale {
  // Try stored locale first
  const stored = storage.get<string | null>(LOCALE_STORAGE_KEY, null);
  if (stored === "zh" || stored === "en") return stored;

  // Auto-detect from browser
  if (typeof navigator !== "undefined") {
    const lang = navigator.language.toLowerCase();
    if (lang.startsWith("zh")) return "zh";
  }

  return DEFAULT_LOCALE;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Set the current locale and persist to localStorage.
 */
export function setLocale(locale: Locale): void {
  currentLocale = locale;
  storage.set(LOCALE_STORAGE_KEY, locale);
}

/**
 * Get translated string for a key.
 * Falls back to English if key is missing in current locale.
 * Falls back to key itself if missing in both.
 */
export function t(key: string): string {
  const dict = dictionaries[currentLocale];
  if (dict && key in dict) return dict[key];

  // Fallback to English
  const enDict = dictionaries.en;
  if (key in enDict) return enDict[key];

  // Last resort: return the key
  return key;
}

/**
 * Get the current locale.
 */
export function getCurrentLocale(): Locale {
  return currentLocale;
}

/**
 * Get all available locales.
 */
export function getAvailableLocales(): Locale[] {
  return ["zh", "en"];
}
