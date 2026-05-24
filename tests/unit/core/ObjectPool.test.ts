import { describe, expect, it } from "vitest";
import { ObjectPool } from "@/core/ObjectPool";

interface PooledItem {
  id: number;
  active: boolean;
  x: number;
  y: number;
}

function createItem(): PooledItem {
  return { id: 0, active: false, x: 0, y: 0 };
}

function resetItem(item: PooledItem): void {
  item.id = 0;
  item.active = false;
  item.x = 0;
  item.y = 0;
}

describe("ObjectPool.get", () => {
  it("creates a new object when pool is empty", () => {
    const pool = new ObjectPool(createItem, resetItem);
    const item = pool.get();
    expect(item).toBeDefined();
    expect(item).toEqual({ id: 0, active: false, x: 0, y: 0 });
  });

  it("returns different objects on successive gets", () => {
    const pool = new ObjectPool(createItem, resetItem);
    const a = pool.get();
    const b = pool.get();
    expect(a).not.toBe(b);
  });

  it("returns a recycled object after release", () => {
    const pool = new ObjectPool(createItem, resetItem);
    const first = pool.get();
    first.id = 42;
    first.active = true;
    first.x = 10;
    first.y = 20;

    pool.release(first);

    const second = pool.get();
    // Should be the same object reference (recycled)
    expect(second).toBe(first);
    // Should have been reset
    expect(second.id).toBe(0);
    expect(second.active).toBe(false);
    expect(second.x).toBe(0);
    expect(second.y).toBe(0);
  });

  it("reuses objects in LIFO order", () => {
    const pool = new ObjectPool(createItem, resetItem);
    const a = pool.get();
    const b = pool.get();
    a.id = 1;
    b.id = 2;

    pool.release(a);
    pool.release(b);

    // LIFO: b was released last, so it should come out first
    const recycled = pool.get();
    expect(recycled).toBe(b);
  });
});

describe("ObjectPool.release", () => {
  it("calls reset function on released object", () => {
    let resetCallCount = 0;
    const pool = new ObjectPool<PooledItem>(createItem, (item) => {
      resetCallCount++;
      resetItem(item);
    });

    const item = pool.get();
    item.active = true;
    pool.release(item);

    expect(resetCallCount).toBe(1);
  });

  it("reuses the same object across multiple release/get cycles", () => {
    const pool = new ObjectPool(createItem, resetItem);

    const items: PooledItem[] = [];
    for (let i = 0; i < 5; i++) {
      const item = pool.get();
      item.id = i;
      item.active = true;
      items.push(item);
      pool.release(item);
    }

    // All 5 iterations used the same recycled object
    for (let i = 1; i < items.length; i++) {
      expect(items[i]).toBe(items[0]);
    }
    // Only 1 item sits in the pool after all cycles
    expect(pool.size).toBe(1);
  });
});

describe("ObjectPool.size", () => {
  it("starts at 0", () => {
    const pool = new ObjectPool(createItem, resetItem);
    expect(pool.size).toBe(0);
  });

  it("does not increase after get (objects are active, not pooled)", () => {
    const pool = new ObjectPool(createItem, resetItem);
    pool.get();
    pool.get();
    expect(pool.size).toBe(0);
  });

  it("increases after release", () => {
    const pool = new ObjectPool(createItem, resetItem);
    const a = pool.get();
    const b = pool.get();
    pool.release(a);
    expect(pool.size).toBe(1);
    pool.release(b);
    expect(pool.size).toBe(2);
  });

  it("decreases after get when pool has items", () => {
    const pool = new ObjectPool(createItem, resetItem);
    const a = pool.get();
    const b = pool.get();
    pool.release(a);
    pool.release(b);
    expect(pool.size).toBe(2);

    pool.get();
    expect(pool.size).toBe(1);
    pool.get();
    expect(pool.size).toBe(0);
  });
});
