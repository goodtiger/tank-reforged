import { describe, it, expect, beforeEach, vi } from "vitest";
import { LocalStorageAdapter } from "@/infra/storage/LocalStorageAdapter";
import {
  validateSettings,
  validateProgress,
  DEFAULT_SETTINGS,
  DEFAULT_PROGRESS,
} from "@/infra/storage/schemas";

describe("LocalStorageAdapter", () => {
  let adapter: LocalStorageAdapter;

  beforeEach(() => {
    localStorage.clear();
    adapter = new LocalStorageAdapter();
  });

  describe("get", () => {
    it("returns default value when key is missing", () => {
      expect(adapter.get("nonexistent", 42)).toBe(42);
    });

    it("returns stored value when key exists", () => {
      adapter.set("myKey", { foo: "bar" });
      const result = adapter.get("myKey", {});
      expect(result).toEqual({ foo: "bar" });
    });

    it("returns default for corrupt JSON data", () => {
      localStorage.setItem("corrupt", "not-json{{{");
      expect(adapter.get("corrupt", "fallback")).toBe("fallback");
    });
  });

  describe("set", () => {
    it("stores serializable values", () => {
      adapter.set("num", 123);
      adapter.set("str", "hello");
      adapter.set("arr", [1, 2, 3]);
      adapter.set("obj", { a: 1 });

      expect(localStorage.getItem("num")).toBe("123");
      expect(localStorage.getItem("str")).toBe('"hello"');
      expect(localStorage.getItem("arr")).toBe("[1,2,3]");
      expect(localStorage.getItem("obj")).toBe('{"a":1}');
    });
  });

  describe("remove", () => {
    it("removes a stored key", () => {
      adapter.set("toRemove", "value");
      expect(adapter.get("toRemove", null)).toBe("value");

      adapter.remove("toRemove");
      expect(adapter.get("toRemove", null)).toBe(null);
    });
  });

  describe("clear", () => {
    it("clears all localStorage data", () => {
      adapter.set("key1", "a");
      adapter.set("key2", "b");

      adapter.clear();
      expect(adapter.get("key1", null)).toBe(null);
      expect(adapter.get("key2", null)).toBe(null);
    });
  });

  describe("error handling", () => {
    it("falls back to defaults when localStorage throws on get", () => {
      const brokenAdapter = new LocalStorageAdapter();
      // Simulate by mocking
      vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
        throw new Error("SecurityError");
      });

      expect(brokenAdapter.get("key", "default")).toBe("default");
    });
  });
});

describe("Schema validation", () => {
  describe("validateSettings", () => {
    it("returns valid settings unchanged", () => {
      const valid = {
        volume: 0.5,
        theme: "neon" as const,
        crt: true,
        reduceMotion: false,
        language: "en" as const,
        keybindings: {
          up: ["ArrowUp"],
          down: ["ArrowDown"],
          left: ["ArrowLeft"],
          right: ["ArrowRight"],
          fire: [" "],
          pause: ["Escape"],
        },
      };

      const result = validateSettings(valid);
      expect(result.volume).toBe(0.5);
      expect(result.theme).toBe("neon");
    });

    it("falls back to defaults for invalid input", () => {
      const result = validateSettings(null);
      expect(result).toEqual(DEFAULT_SETTINGS);
    });

    it("clamps volume to valid range", () => {
      const result = validateSettings({ volume: 999 });
      expect(result.volume).toBe(1);

      const result2 = validateSettings({ volume: -5 });
      expect(result2.volume).toBe(0);
    });

    it("accepts partial valid data merged with defaults", () => {
      const result = validateSettings({ theme: "classic" });
      expect(result.theme).toBe("classic");
      expect(result.volume).toBe(1); // default
    });
  });

  describe("validateProgress", () => {
    it("returns valid progress unchanged", () => {
      const valid = {
        highestStage: 5,
        totalScore: 10000,
        completedLevels: [1, 2, 3],
        unlockedLevels: [1, 2, 3, 4],
      };

      const result = validateProgress(valid);
      expect(result.highestStage).toBe(5);
      expect(result.completedLevels).toEqual([1, 2, 3]);
    });

    it("falls back to defaults for invalid input", () => {
      const result = validateProgress(null);
      expect(result).toEqual(DEFAULT_PROGRESS);
    });

    it("filters invalid entries from arrays", () => {
      const result = validateProgress({
        completedLevels: [1, "bad", -3, 5],
      });
      expect(result.completedLevels).toEqual([1, 5]);
    });
  });
});
