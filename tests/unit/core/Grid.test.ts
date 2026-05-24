import { describe, expect, it } from "vitest";
import { Grid } from "@/core/Grid";
import { CELL_SIZE, GRID_COLS, GRID_ROWS } from "@/core/Constants";

describe("Grid.pixelToGrid", () => {
  it("converts (0, 0) to col=0, row=0", () => {
    expect(Grid.pixelToGrid(0, 0)).toEqual({ col: 0, row: 0 });
  });

  it("converts top-left of cell (16, 16) to col=1, row=1", () => {
    expect(Grid.pixelToGrid(CELL_SIZE, CELL_SIZE)).toEqual({
      col: 1,
      row: 1,
    });
  });

  it("converts middle of cell (8, 8) to col=0, row=0", () => {
    expect(Grid.pixelToGrid(8, 8)).toEqual({ col: 0, row: 0 });
  });

  it("converts bottom-right pixel (15, 15) to col=0, row=0", () => {
    expect(Grid.pixelToGrid(CELL_SIZE - 1, CELL_SIZE - 1)).toEqual({
      col: 0,
      row: 0,
    });
  });

  it("handles arbitrary coordinates (100, 200)", () => {
    expect(Grid.pixelToGrid(100, 200)).toEqual({
      col: Math.floor(100 / CELL_SIZE),
      row: Math.floor(200 / CELL_SIZE),
    });
  });

  it("handles edge case at last column boundary", () => {
    const lastColPx = (GRID_COLS - 1) * CELL_SIZE;
    expect(Grid.pixelToGrid(lastColPx, 0)).toEqual({
      col: GRID_COLS - 1,
      row: 0,
    });
  });
});

describe("Grid.gridToPixel", () => {
  it("converts col=0, row=0 to (0, 0)", () => {
    expect(Grid.gridToPixel(0, 0)).toEqual({ x: 0, y: 0 });
  });

  it("converts col=1, row=1 to (CELL_SIZE, CELL_SIZE)", () => {
    expect(Grid.gridToPixel(1, 1)).toEqual({
      x: CELL_SIZE,
      y: CELL_SIZE,
    });
  });

  it("converts last column to correct pixel", () => {
    expect(Grid.gridToPixel(GRID_COLS - 1, 0)).toEqual({
      x: (GRID_COLS - 1) * CELL_SIZE,
      y: 0,
    });
  });

  it("converts base row (GRID_ROWS) to correct pixel", () => {
    expect(Grid.gridToPixel(0, GRID_ROWS)).toEqual({
      x: 0,
      y: GRID_ROWS * CELL_SIZE,
    });
  });
});

describe("Grid.isValid", () => {
  it("returns true for origin (0, 0)", () => {
    expect(Grid.isValid(0, 0)).toBe(true);
  });

  it("returns true for last valid column", () => {
    expect(Grid.isValid(GRID_COLS - 1, 0)).toBe(true);
  });

  it("returns true for base row (GRID_ROWS = 12)", () => {
    expect(Grid.isValid(0, GRID_ROWS)).toBe(true);
  });

  it("returns true for center of grid", () => {
    expect(Grid.isValid(6, 6)).toBe(true);
  });

  it("returns false for negative column", () => {
    expect(Grid.isValid(-1, 0)).toBe(false);
  });

  it("returns false for negative row", () => {
    expect(Grid.isValid(0, -1)).toBe(false);
  });

  it("returns false for column beyond GRID_COLS", () => {
    expect(Grid.isValid(GRID_COLS, 0)).toBe(false);
  });

  it("returns false for row beyond base row", () => {
    expect(Grid.isValid(0, GRID_ROWS + 1)).toBe(false);
  });

  it("returns false for both coordinates out of bounds", () => {
    expect(Grid.isValid(-1, -1)).toBe(false);
  });
});

describe("Grid roundtrip", () => {
  it("pixelToGrid → gridToPixel returns top-left of the cell", () => {
    const result = Grid.pixelToGrid(20, 25);
    const pixel = Grid.gridToPixel(result.col, result.row);
    expect(pixel.x).toBe(result.col * CELL_SIZE);
    expect(pixel.y).toBe(result.row * CELL_SIZE);
  });
});
