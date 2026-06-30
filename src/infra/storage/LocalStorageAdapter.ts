/**
 * LocalStorageAdapter — generic wrapper for localStorage with typed read/write.
 *
 * Handles:
 * - JSON serialization/deserialization
 * - Quota and security errors (falls back to defaults)
 * - Corrupt data detection
 */

export class LocalStorageError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = "LocalStorageError";
  }
}

/**
 * Safe localStorage adapter with error handling and typed access.
 */
export class LocalStorageAdapter {
  private available = true;

  constructor() {
    // Test localStorage availability on construction
    try {
      const testKey = "__ls_test__";
      localStorage.setItem(testKey, "1");
      localStorage.removeItem(testKey);
    } catch {
      this.available = false;
    }
  }

  /**
   * Read a typed value from localStorage.
   * Returns defaultValue if key is missing, corrupt, or localStorage is unavailable.
   */
  get<T>(key: string, defaultValue: T): T {
    if (!this.available) return defaultValue;

    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return defaultValue;

      const parsed = JSON.parse(raw) as unknown;
      return parsed as T;
    } catch {
      // Corrupt data or parse error — fall back to default
      return defaultValue;
    }
  }

  /**
   * Write a typed value to localStorage.
   * Silently ignores quota/security errors.
   */
  set<T>(key: string, value: T): void {
    if (!this.available) return;

    try {
      const serialized = JSON.stringify(value);
      localStorage.setItem(key, serialized);
    } catch {
      // Quota exceeded or security error — silently ignore
      this.available = false;
    }
  }

  /**
   * Remove a key from localStorage.
   */
  remove(key: string): void {
    if (!this.available) return;

    try {
      localStorage.removeItem(key);
    } catch {
      this.available = false;
    }
  }

  /**
   * Clear all localStorage data.
   */
  clear(): void {
    if (!this.available) return;

    try {
      localStorage.clear();
    } catch {
      this.available = false;
    }
  }

  /**
   * Check if localStorage is available.
   */
  isAvailable(): boolean {
    return this.available;
  }
}

// Singleton instance
export const storage = new LocalStorageAdapter();
