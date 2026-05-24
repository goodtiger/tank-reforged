/**
 * TerrainRenderer — renders a level's grid data as visual graphics
 * and Phaser Arcade Physics bodies for collision.
 *
 * Each grid cell (CELL_SIZE=16px base) is rendered at 4× scale = 64px.
 */

import { CELL_SIZE } from "@/core/Constants";
import { HUD_HEIGHT } from "@/config/phaser";
import { TileType } from "@/core/Types";
import { hexToNumber, NEON } from "@/scenes/shared";
import Phaser from "phaser";

const SCALE = 4;
const RENDERED_CELL = CELL_SIZE * SCALE; // 64px

/** Terrain tile data stored on each physics body for collision callbacks. */
export interface TerrainTileData {
  tileType: TileType;
  col: number;
  row: number;
  damage: number;
}

/** Groups returned by TerrainRenderer for collision setup. */
export interface TerrainGroups {
  brickGroup: Phaser.Physics.Arcade.StaticGroup;
  steelGroup: Phaser.Physics.Arcade.StaticGroup;
  waterGroup: Phaser.Physics.Arcade.StaticGroup;
  grassLayer: Phaser.GameObjects.Container;
  iceTiles: Map<string, { col: number; row: number; x: number; y: number }>;
  baseArea: { x: number; y: number; width: number; height: number };
}

const TILE_COLORS: Record<TileType, string> = {
  [TileType.EMPTY]: NEON.background,
  [TileType.BRICK]: NEON.brick,
  [TileType.STEEL]: NEON.steel,
  [TileType.WATER]: NEON.water,
  [TileType.GRASS]: NEON.grass,
  [TileType.ICE]: NEON.ice,
  [TileType.BASE]: NEON.gold,
};

export class TerrainRenderer {
  private scene: Phaser.Scene;
  private brickGroup: Phaser.Physics.Arcade.StaticGroup;
  private steelGroup: Phaser.Physics.Arcade.StaticGroup;
  private waterGroup: Phaser.Physics.Arcade.StaticGroup;
  private grassLayer: Phaser.GameObjects.Container;
  private iceTiles: Map<string, { col: number; row: number; x: number; y: number }>;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.brickGroup = scene.physics.add.staticGroup();
    this.steelGroup = scene.physics.add.staticGroup();
    this.waterGroup = scene.physics.add.staticGroup();
    this.grassLayer = scene.add.container(0, 0).setDepth(10);
    this.iceTiles = new Map();
  }

  /** Render the entire grid and return terrain groups for collision. */
  render(grid: TileType[][]): TerrainGroups {
    for (let row = 0; row < grid.length; row++) {
      for (let col = 0; col < grid[row].length; col++) {
        const tile = grid[row][col] as TileType;
        if (tile === TileType.EMPTY) continue;
        this.renderTile(tile, col, row);
      }
    }

    return {
      brickGroup: this.brickGroup,
      steelGroup: this.steelGroup,
      waterGroup: this.waterGroup,
      grassLayer: this.grassLayer,
      iceTiles: this.iceTiles,
      baseArea: {
        x: 6 * RENDERED_CELL,
        y: HUD_HEIGHT + 12 * RENDERED_CELL,
        width: 2 * RENDERED_CELL,
        height: 2 * RENDERED_CELL,
      },
    };
  }

  private renderTile(tile: TileType, col: number, row: number): void {
    const x = col * RENDERED_CELL;
    const y = HUD_HEIGHT + row * RENDERED_CELL;
    const color = TILE_COLORS[tile];

    if (tile === TileType.GRASS) {
      this.renderGrassOverlay(x, y, color);
      return;
    }

    if (tile === TileType.ICE) {
      this.renderIceTile(x, y, col, row, color);
      return;
    }

    if (tile === TileType.BRICK || tile === TileType.STEEL || tile === TileType.WATER) {
      this.renderCollidableTile(tile, x, y, col, row, color);
      return;
    }
  }

  private renderGrassOverlay(x: number, y: number, color: string): void {
    const graphics = this.scene.add.graphics();
    graphics.fillStyle(hexToNumber(color), 0.45);
    graphics.fillRect(x + 2, y + 2, RENDERED_CELL - 4, RENDERED_CELL - 4);
    graphics.lineStyle(2, hexToNumber(color), 0.62);
    graphics.strokeRect(x + 2, y + 2, RENDERED_CELL - 4, RENDERED_CELL - 4);
    this.grassLayer.add(graphics);
  }

  private renderIceTile(
    x: number,
    y: number,
    col: number,
    row: number,
    color: string,
  ): void {
    const graphics = this.scene.add.graphics();
    graphics.fillStyle(hexToNumber(color), 0.56);
    graphics.fillRect(x + 2, y + 2, RENDERED_CELL - 4, RENDERED_CELL - 4);
    graphics.lineStyle(1, hexToNumber(NEON.white), 0.15);
    graphics.strokeRect(x + 2, y + 2, RENDERED_CELL - 4, RENDERED_CELL - 4);

    this.iceTiles.set(`${col},${row}`, { col, row, x, y });
  }

  private renderCollidableTile(
    tile: TileType,
    x: number,
    y: number,
    col: number,
    row: number,
    color: string,
  ): void {
    const graphics = this.scene.add.graphics();
    const alpha = 0.84;
    graphics.fillStyle(hexToNumber(color), alpha);
    graphics.fillRect(x + 2, y + 2, RENDERED_CELL - 4, RENDERED_CELL - 4);
    graphics.lineStyle(2, hexToNumber(color), 0.62);
    graphics.strokeRect(x + 2, y + 2, RENDERED_CELL - 4, RENDERED_CELL - 4);

    if (tile === TileType.WATER) {
      graphics.lineStyle(2, hexToNumber(NEON.blue), 0.3);
      graphics.lineBetween(x + 8, y + 22, x + 56, y + 18);
      graphics.lineBetween(x + 8, y + 42, x + 56, y + 38);
    }

    if (tile === TileType.STEEL) {
      graphics.lineStyle(1, hexToNumber(NEON.white), 0.24);
      graphics.lineBetween(x + 10, y + 12, x + 52, y + 52);
    }

    const tileData: TerrainTileData = {
      tileType: tile,
      col,
      row,
      damage: 0,
    };

    const body = this.createStaticBody(tile, x, y, tileData);

    if (tile === TileType.BRICK) {
      this.brickGroup.add(body);
    } else if (tile === TileType.STEEL) {
      this.steelGroup.add(body);
    } else if (tile === TileType.WATER) {
      this.waterGroup.add(body);
    }
  }

  private createStaticBody(
    _tile: TileType,
    x: number,
    y: number,
    tileData: TerrainTileData,
  ): Phaser.Physics.Arcade.Sprite {
    const cx = x + RENDERED_CELL / 2;
    const cy = y + RENDERED_CELL / 2;

    const body = this.scene.physics.add.sprite(cx, cy, "__default");
    body.setVisible(false);
    body.setActive(false);
    body.setImmovable(true);
    body.setDisplaySize(RENDERED_CELL - 4, RENDERED_CELL - 4);
    body.setData("tileData", tileData);

    return body;
  }

  /** Check if a pixel position is on ice. */
  isOnIceAt(px: number, py: number): boolean {
    const gridCol = Math.floor(px / RENDERED_CELL);
    const gridRow = Math.floor((py - HUD_HEIGHT) / RENDERED_CELL);
    return this.iceTiles.has(`${gridCol},${gridRow}`);
  }
}
