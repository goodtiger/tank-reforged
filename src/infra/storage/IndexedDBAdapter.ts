/**
 * IndexedDBAdapter — generic wrapper for IndexedDB with typed read/write.
 *
 * Used for storing custom levels (which can exceed localStorage limits).
 * Database: "tank-reforged-levels", store: "customLevels"
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CustomLevelRecord {
  id: string;
  name: string;
  created: number;
  grid: string[][];
  enemies: Array<{ type: string; count: number }>;
  music: string;
  difficulty: number;
}

type IDBMode = "readonly" | "readwrite";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DB_NAME = "tank-reforged-levels";
const DB_VERSION = 1;
const STORE_NAME = "customLevels";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function withStore<T>(
  mode: IDBMode,
  callback: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    openDB()
      .then((db) => {
        const tx = db.transaction(STORE_NAME, mode);
        const store = tx.objectStore(STORE_NAME);
        const request = callback(store);

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      })
      .catch(reject);
  });
}

// ---------------------------------------------------------------------------
// IndexedDBAdapter
// ---------------------------------------------------------------------------

export class IndexedDBAdapter {
  private available = true;

  constructor() {
    // Test IndexedDB availability
    try {
      const testDb = indexedDB.open("__idb_test__");
      testDb.onerror = () => {
        this.available = false;
      };
      testDb.onsuccess = () => {
        indexedDB.deleteDatabase("__idb_test__");
      };
    } catch {
      this.available = false;
    }
  }

  /**
   * Save a level record to IndexedDB.
   */
  async save(level: CustomLevelRecord): Promise<void> {
    if (!this.available) return;

    await withStore("readwrite", (store) => store.put(level));
  }

  /**
   * Load a single level by ID. Returns null if not found.
   */
  async load(id: string): Promise<CustomLevelRecord | null> {
    if (!this.available) return null;

    try {
      return await withStore("readonly", (store) => store.get(id));
    } catch {
      return null;
    }
  }

  /**
   * Load all custom level records.
   */
  async loadAll(): Promise<CustomLevelRecord[]> {
    if (!this.available) return [];

    try {
      return await withStore("readonly", (store) => store.getAll());
    } catch {
      return [];
    }
  }

  /**
   * Delete a level by ID.
   */
  async delete(id: string): Promise<void> {
    if (!this.available) return;

    await withStore("readwrite", (store) => store.delete(id));
  }

  /**
   * Clear all custom level records.
   */
  async clear(): Promise<void> {
    if (!this.available) return;

    await withStore("readwrite", (store) => store.clear());
  }

  /**
   * Check if IndexedDB is available.
   */
  isAvailable(): boolean {
    return this.available;
  }
}

// Singleton instance
export const customLevelsDB = new IndexedDBAdapter();
