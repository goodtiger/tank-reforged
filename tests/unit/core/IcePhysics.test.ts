/**
 * Tests for ice physics: deceleration, slide bounds, direction changes.
 *
 * Per PRD §3.2.12 and ARCHITECTURE.md §7.3:
 * - Deceleration: 10% per frame
 * - Minimum slide: 8px
 * - Maximum slide: 24px
 * - Slide follows last movement direction
 */

import { describe, expect, it } from "vitest";
import { ICE_DECELERATION, ICE_MAX_SLIDE, ICE_MIN_SLIDE } from "@/core/Physics";
import { Direction, toVector } from "@/core/Direction";

// ---------------------------------------------------------------------------
// Pure-math simulation of ice slide (mirrors Tank.applyIcePhysics logic)
// ---------------------------------------------------------------------------

function simulateIceDeceleration(initialVelocity: number, frames: number): number {
  let velocity = initialVelocity;
  for (let i = 0; i < frames; i++) {
    velocity *= 1 - ICE_DECELERATION;
  }
  return velocity;
}

function clampSlide(velocity: number): number {
  if (velocity < ICE_MIN_SLIDE) return 0;
  return Math.min(velocity, ICE_MAX_SLIDE);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Ice physics — deceleration", () => {
  it("applies 10% deceleration per frame", () => {
    const initial = 24;
    const after1Frame = initial * (1 - ICE_DECELERATION);
    expect(after1Frame).toBeCloseTo(21.6, 10);

    const after2Frames = initial * (1 - ICE_DECELERATION) * (1 - ICE_DECELERATION);
    expect(after2Frames).toBeCloseTo(19.44, 10);
  });

  it("decelerates from 24px to below 8px in ~12 frames", () => {
    const result = simulateIceDeceleration(24, 12);
    expect(result).toBeLessThan(ICE_MIN_SLIDE);
  });

  it("decelerates from 16px to below 8px in ~7 frames", () => {
    const result = simulateIceDeceleration(16, 7);
    expect(result).toBeLessThan(ICE_MIN_SLIDE);
  });

  it("decelerates from 8px to below threshold in 1 frame", () => {
    const result = simulateIceDeceleration(8, 1);
    expect(result).toBeCloseTo(7.2, 10);
    expect(result).toBeLessThan(ICE_MIN_SLIDE);
  });

  it("ICE_DECELERATION constant equals 0.1", () => {
    expect(ICE_DECELERATION).toBe(0.1);
  });
});

describe("Ice physics — slide bounds", () => {
  it("clamps slide between 8px and 24px", () => {
    expect(clampSlide(24)).toBe(24);
    expect(clampSlide(30)).toBe(24);
    expect(clampSlide(100)).toBe(24);
  });

  it("returns 0 when velocity is below minimum", () => {
    expect(clampSlide(7)).toBe(0);
    expect(clampSlide(5)).toBe(0);
    expect(clampSlide(0)).toBe(0);
  });

  it("allows intermediate values between min and max", () => {
    expect(clampSlide(12)).toBe(12);
    expect(clampSlide(16)).toBe(16);
    expect(clampSlide(20)).toBe(20);
  });

  it("ICE_MIN_SLIDE = 8 and ICE_MAX_SLIDE = 24", () => {
    expect(ICE_MIN_SLIDE).toBe(8);
    expect(ICE_MAX_SLIDE).toBe(24);
  });
});

describe("Ice physics — direction during slide", () => {
  it("slide moves in UP direction (negative Y)", () => {
    const vec = toVector(Direction.UP);
    expect(vec.x).toBe(0);
    expect(vec.y).toBe(-1);

    const slide = 16;
    const dx = vec.x * slide;
    const dy = vec.y * slide;
    expect(dx).toBe(0);
    expect(dy).toBe(-16);
  });

  it("slide moves in DOWN direction (positive Y)", () => {
    const vec = toVector(Direction.DOWN);
    expect(vec.x).toBe(0);
    expect(vec.y).toBe(1);

    const slide = 16;
    const dx = vec.x * slide;
    const dy = vec.y * slide;
    expect(dx).toBe(0);
    expect(dy).toBe(16);
  });

  it("slide moves in LEFT direction (negative X)", () => {
    const vec = toVector(Direction.LEFT);
    expect(vec.x).toBe(-1);
    expect(vec.y).toBe(0);

    const slide = 16;
    const dx = vec.x * slide;
    const dy = vec.y * slide;
    expect(dx).toBe(-16);
    expect(dy).toBe(0);
  });

  it("slide moves in RIGHT direction (positive X)", () => {
    const vec = toVector(Direction.RIGHT);
    expect(vec.x).toBe(1);
    expect(vec.y).toBe(0);

    const slide = 16;
    const dx = vec.x * slide;
    const dy = vec.y * slide;
    expect(dx).toBe(16);
    expect(dy).toBe(0);
  });

  it("direction change during slide uses lastDirection", () => {
    let lastDir = Direction.RIGHT;
    let velocity = 20;

    const vec = toVector(lastDir);
    const dx = vec.x * clampSlide(velocity);
    const dy = vec.y * clampSlide(velocity);
    expect(dx).toBe(20);
    expect(dy).toBe(0);

    lastDir = Direction.UP;
    velocity *= 1 - ICE_DECELERATION;
    const vec2 = toVector(lastDir);
    const dx2 = vec2.x * clampSlide(velocity);
    const dy2 = vec2.y * clampSlide(velocity);
    expect(dx2).toBe(0);
    expect(dy2).toBeCloseTo(-18, 10);
  });
});

describe("Ice physics — full slide lifecycle", () => {
  it("slide starts at 24, decelerates to 0 over frames", () => {
    let velocity = 24;
    let totalDistance = 0;
    let frame = 0;

    while (velocity >= ICE_MIN_SLIDE) {
      const slide = clampSlide(velocity);
      totalDistance += slide;
      velocity *= 1 - ICE_DECELERATION;
      frame++;
    }

    expect(frame).toBeGreaterThan(0);
    expect(totalDistance).toBeGreaterThan(0);
    expect(velocity).toBeLessThan(ICE_MIN_SLIDE);
  });

  it("slide from 12px decelerates to below minimum", () => {
    let velocity = 12;
    let frames = 0;

    while (velocity >= ICE_MIN_SLIDE) {
      velocity *= 1 - ICE_DECELERATION;
      frames++;
    }

    expect(velocity).toBeLessThan(ICE_MIN_SLIDE);
    expect(frames).toBeGreaterThan(0);
  });

  it("slide velocity never exceeds ICE_MAX_SLIDE", () => {
    const velocities = [30, 50, 100];
    for (const v of velocities) {
      const clamped = clampSlide(v);
      expect(clamped).toBeLessThanOrEqual(ICE_MAX_SLIDE);
    }
  });
});
