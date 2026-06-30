/**
 * Direction utilities for Tank Reforged.
 * No Phaser dependency — pure math.
 */

export enum Direction {
  UP = 0,
  DOWN = 1,
  LEFT = 2,
  RIGHT = 3,
}

interface Vec2 {
  x: number;
  y: number;
}

/**
 * Convert a direction to a unit vector.
 * UP → {x: 0, y: -1}, DOWN → {x: 0, y: 1},
 * LEFT → {x: -1, y: 0}, RIGHT → {x: 1, y: 0}
 */
export function toVector(dir: Direction): Vec2 {
  switch (dir) {
    case Direction.UP:
      return { x: 0, y: -1 };
    case Direction.DOWN:
      return { x: 0, y: 1 };
    case Direction.LEFT:
      return { x: -1, y: 0 };
    case Direction.RIGHT:
      return { x: 1, y: 0 };
  }
}

/**
 * Convert an angle in radians to the nearest cardinal Direction.
 * Angle 0 points RIGHT (standard math convention).
 * Angles increase counter-clockwise.
 *
 * Ranges:
 *   -π/4 ..  π/4  → RIGHT
 *    π/4 .. 3π/4  → UP
 *  3π/4 ..  π     → LEFT
 *   -π   .. -3π/4 → LEFT
 *  -3π/4 .. -π/4  → DOWN
 */
export function fromAngle(angle: number): Direction {
  // Normalize to [0, 2π)
  const normalized = ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

  // RIGHT:  [0, π/4) ∪ [7π/4, 2π)
  // UP:     [π/4, 3π/4)
  // LEFT:   [3π/4, 5π/4)
  // DOWN:   [5π/4, 7π/4)
  if (normalized < Math.PI / 4 || normalized >= (7 * Math.PI) / 4) {
    return Direction.RIGHT;
  }
  if (normalized < (3 * Math.PI) / 4) {
    return Direction.UP;
  }
  if (normalized < (5 * Math.PI) / 4) {
    return Direction.LEFT;
  }
  return Direction.DOWN;
}

/** Return the opposite direction. */
export function opposite(dir: Direction): Direction {
  switch (dir) {
    case Direction.UP:
      return Direction.DOWN;
    case Direction.DOWN:
      return Direction.UP;
    case Direction.LEFT:
      return Direction.RIGHT;
    case Direction.RIGHT:
      return Direction.LEFT;
  }
}
