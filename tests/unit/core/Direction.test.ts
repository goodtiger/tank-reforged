import { describe, expect, it } from "vitest";
import { Direction, toVector, fromAngle, opposite } from "@/core/Direction";

describe("Direction.toVector", () => {
  it("returns {x: 0, y: -1} for UP", () => {
    expect(toVector(Direction.UP)).toEqual({ x: 0, y: -1 });
  });

  it("returns {x: 0, y: 1} for DOWN", () => {
    expect(toVector(Direction.DOWN)).toEqual({ x: 0, y: 1 });
  });

  it("returns {x: -1, y: 0} for LEFT", () => {
    expect(toVector(Direction.LEFT)).toEqual({ x: -1, y: 0 });
  });

  it("returns {x: 1, y: 0} for RIGHT", () => {
    expect(toVector(Direction.RIGHT)).toEqual({ x: 1, y: 0 });
  });
});

describe("Direction.fromAngle", () => {
  it("returns RIGHT for angle 0", () => {
    expect(fromAngle(0)).toBe(Direction.RIGHT);
  });

  it("returns UP for angle π/2", () => {
    expect(fromAngle(Math.PI / 2)).toBe(Direction.UP);
  });

  it("returns LEFT for angle π", () => {
    expect(fromAngle(Math.PI)).toBe(Direction.LEFT);
  });

  it("returns DOWN for angle 3π/2", () => {
    expect(fromAngle((3 * Math.PI) / 2)).toBe(Direction.DOWN);
  });

  it("returns RIGHT for angle 2π (full rotation)", () => {
    expect(fromAngle(2 * Math.PI)).toBe(Direction.RIGHT);
  });

  it("returns RIGHT for small positive angle near 0", () => {
    expect(fromAngle(0.1)).toBe(Direction.RIGHT);
  });

  it("returns UP for angle π/4 (boundary)", () => {
    expect(fromAngle(Math.PI / 4)).toBe(Direction.UP);
  });

  it("returns LEFT for negative angle -π", () => {
    expect(fromAngle(-Math.PI)).toBe(Direction.LEFT);
  });

  it("returns DOWN for angle -π/2", () => {
    expect(fromAngle(-Math.PI / 2)).toBe(Direction.DOWN);
  });

  it("handles large positive angles beyond 2π", () => {
    expect(fromAngle(2 * Math.PI + 0.1)).toBe(Direction.RIGHT);
  });

  it("handles large negative angles", () => {
    expect(fromAngle(-2 * Math.PI + 0.1)).toBe(Direction.RIGHT);
  });

  it("returns UP for angle in UP quadrant (π/3)", () => {
    expect(fromAngle(Math.PI / 3)).toBe(Direction.UP);
  });

  it("returns LEFT for angle in LEFT quadrant (π)", () => {
    expect(fromAngle(Math.PI)).toBe(Direction.LEFT);
  });

  it("returns DOWN for angle in DOWN quadrant (4π/3)", () => {
    expect(fromAngle((4 * Math.PI) / 3)).toBe(Direction.DOWN);
  });
});

describe("Direction.opposite", () => {
  it("returns DOWN for UP", () => {
    expect(opposite(Direction.UP)).toBe(Direction.DOWN);
  });

  it("returns UP for DOWN", () => {
    expect(opposite(Direction.DOWN)).toBe(Direction.UP);
  });

  it("returns RIGHT for LEFT", () => {
    expect(opposite(Direction.LEFT)).toBe(Direction.RIGHT);
  });

  it("returns LEFT for RIGHT", () => {
    expect(opposite(Direction.RIGHT)).toBe(Direction.LEFT);
  });

  it("is symmetric (opposite(opposite(d)) === d)", () => {
    for (const dir of [
      Direction.UP,
      Direction.DOWN,
      Direction.LEFT,
      Direction.RIGHT,
    ]) {
      expect(opposite(opposite(dir))).toBe(dir);
    }
  });
});
