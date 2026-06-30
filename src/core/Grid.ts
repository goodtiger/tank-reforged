/**
 * Grid coordinate conversion utilities for Tank Reforged.
 * No Phaser dependency — pure math.
 */

import { CELL_SIZE, GRID_COLS, GRID_ROWS } from "./Constants";

export interface GridCoord {
  col: number;
  row: number;
}

export interface PixelCoord {
  x: number;
  y: number;
}

/**
 * Convert pixel coordinates to grid coordinates.
 * Uses floor division by CELL_SIZE.
 */
export function pixelToGrid(px: number, py: number): GridCoord {
  return {
    col: Math.floor(px / CELL_SIZE),
    row: Math.floor(py / CELL_SIZE),
  };
}

/**
 * Convert grid coordinates to pixel coordinates (top-left of the cell).
 */
export function gridToPixel(col: number, row: number): PixelCoord {
  return {
    x: col * CELL_SIZE,
    y: row * CELL_SIZE,
  };
}

/**
 * Check whether a grid coordinate is within the valid game grid.
 * Valid range: col ∈ [0, GRID_COLS), row ∈ [0, GRID_ROWS] (inclusive of base row 12).
 */
export function isValid(col: number, row: number): boolean {
  return col >= 0 && col < GRID_COLS && row >= 0 && row <= GRID_ROWS;
}

/**
 * @deprecated Use gridToPixel instead. Kept for backwards compatibility.
 */
export const Grid = {
  pixelToGrid,
  gridToPixel,
  isValid,
};
