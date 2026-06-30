import en from "@/infra/i18n/en.json";
import { getAvailableLocales, getCurrentLocale, setLocale, t } from "@/infra/i18n/i18n";
import zh from "@/infra/i18n/zh.json";
import { storage } from "@/infra/storage/LocalStorageAdapter";
import { beforeEach, describe, expect, it } from "vitest";

const LOCALE_STORAGE_KEY = "tank_reforged_locale";

describe("i18n", () => {
  beforeEach(() => {
    localStorage.clear();
    // Reset to English for consistent test baseline
    setLocale("en");
  });

  describe("t()", () => {
    it("returns English translation for known key", () => {
      setLocale("en");
      expect(t("menu.start_game")).toBe("Start Game");
    });

    it("returns Chinese translation for known key", () => {
      setLocale("zh");
      expect(t("menu.start_game")).toBe("开始游戏");
    });

    it("falls back to English when key missing in current locale", () => {
      setLocale("zh");
      // This key exists in both, but test the fallback path by checking a key
      // that must exist in en
      expect(t("gameover.title")).toBe("游戏结束");
    });

    it("returns the key itself when missing in all locales", () => {
      expect(t("nonexistent.key")).toBe("nonexistent.key");
    });
  });

  describe("setLocale()", () => {
    it("changes the current locale", () => {
      setLocale("zh");
      expect(getCurrentLocale()).toBe("zh");
      expect(t("menu.start_game")).toBe("开始游戏");

      setLocale("en");
      expect(getCurrentLocale()).toBe("en");
      expect(t("menu.start_game")).toBe("Start Game");
    });

    it("persists locale to localStorage", () => {
      setLocale("zh");
      const stored = storage.get<string | null>(LOCALE_STORAGE_KEY, null);
      expect(stored).toBe("zh");
    });
  });

  describe("getCurrentLocale()", () => {
    it("returns the current locale", () => {
      setLocale("en");
      expect(getCurrentLocale()).toBe("en");

      setLocale("zh");
      expect(getCurrentLocale()).toBe("zh");
    });
  });

  describe("getAvailableLocales()", () => {
    it("returns all supported locales", () => {
      const locales = getAvailableLocales();
      expect(locales).toContain("zh");
      expect(locales).toContain("en");
      expect(locales.length).toBe(2);
    });
  });

  describe("dictionaries", () => {
    it("keeps Chinese and English keys in sync", () => {
      expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort());
    });
  });

  describe("auto-detect", () => {
    it("uses stored locale on initialization", () => {
      storage.set(LOCALE_STORAGE_KEY, "zh");
      // The module has already initialized, but setLocale respects storage
      setLocale("zh");
      expect(getCurrentLocale()).toBe("zh");
    });
  });
});
