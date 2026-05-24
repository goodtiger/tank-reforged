/**
 * Generic object pool for Tank Reforged.
 * Reduces GC pressure by reusing objects instead of allocating/freed each frame.
 * No Phaser dependency.
 */

export class ObjectPool<T> {
  private pool: T[] = [];
  private create: () => T;
  private reset: (obj: T) => void;

  /**
   * @param create - Factory function to create a new pool object.
   * @param reset  - Function to reset a returned object to its initial state.
   */
  constructor(create: () => T, reset: (obj: T) => void) {
    this.create = create;
    this.reset = reset;
  }

  /**
   * Acquire an object from the pool.
   * Returns a recycled object if available, otherwise creates a new one.
   */
  get(): T {
    if (this.pool.length > 0) {
      return this.pool.pop()!;
    }
    return this.create();
  }

  /**
   * Return an object to the pool after resetting it.
   */
  release(obj: T): void {
    this.reset(obj);
    this.pool.push(obj);
  }

  /** Current total number of objects ever created (active + pooled). */
  get size(): number {
    return this.pool.length;
  }
}
