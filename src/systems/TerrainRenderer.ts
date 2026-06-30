/**
 * TerrainRenderer — renders a level's grid data as visual graphics
 * and Phaser Arcade Physics bodies for collision.
 *
 * Each grid cell (CELL_SIZE=16px base) is rendered at 4× scale = 64px.
 */

import { HUD_HEIGHT } from "@/config/phaser";
import { CELL_SIZE } from "@/core/Constants";
import { TileType } from "@/core/Types";
import { NEON, hexToNumber } from "@/scenes/shared";
import type Phaser from "phaser";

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
  /** Track water tween refs for cleanup. */
  private waterTweens: Phaser.Tweens.Tween[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.brickGroup = scene.physics.add.staticGroup();
    this.steelGroup = scene.physics.add.staticGroup();
    this.waterGroup = scene.physics.add.staticGroup();
    this.grassLayer = scene.add.container(0, 0).setDepth(10);
    this.iceTiles = new Map();
  }

  private clear(): void {
    for (const tween of this.waterTweens) {
      tween.stop();
    }
    this.waterTweens = [];
    this.brickGroup.clear(true, true);
    this.steelGroup.clear(true, true);
    this.waterGroup.clear(true, true);
    this.grassLayer.removeAll(true);
    this.iceTiles.clear();
  }

  /** Render the entire grid and return terrain groups for collision. */
  render(grid: TileType[][]): TerrainGroups {
    this.clear();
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
        y: HUD_HEIGHT + 11 * RENDERED_CELL,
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

  private renderGrassOverlay(x: number, y: number, _color: string): void {
    const graphics = this.scene.add.graphics();
    graphics.fillStyle(hexToNumber("#4A3B2C"), 0.7);
    graphics.fillRect(x, y, RENDERED_CELL, RENDERED_CELL);

    const tuftSeeds = [
      [6, 52, -2, 13],
      [12, 18, 1, 10],
      [17, 42, -1, 14],
      [22, 58, 2, 9],
      [27, 25, -2, 12],
      [33, 49, 1, 11],
      [38, 13, -1, 13],
      [43, 37, 2, 10],
      [49, 55, -2, 14],
      [55, 28, 1, 12],
      [60, 44, -1, 9],
      [9, 33, 2, 11],
      [30, 8, -1, 10],
      [51, 9, 1, 13],
      [4, 10, 1, 8],
      [19, 7, -2, 12],
    ];

    for (const [tuftX, tuftY, lean, height] of tuftSeeds) {
      graphics.lineStyle(2, hexToNumber("#2D5A27"), 0.85);
      graphics.lineBetween(x + tuftX, y + tuftY, x + tuftX + lean, y + tuftY - height);
      graphics.lineStyle(1, hexToNumber("#2D5A27"), 0.7);
      graphics.lineBetween(x + tuftX + 2, y + tuftY, x + tuftX + lean + 1, y + tuftY - height + 3);
    }

    const highlightTufts = [
      [12, 18, 1, 9],
      [33, 49, 1, 10],
      [49, 55, -1, 11],
      [55, 28, 1, 9],
    ];

    graphics.lineStyle(1, hexToNumber("#3CC45C"), 0.9);
    for (const [tuftX, tuftY, lean, height] of highlightTufts) {
      graphics.lineBetween(x + tuftX + 1, y + tuftY - 1, x + tuftX + lean, y + tuftY - height);
    }

    graphics.fillStyle(hexToNumber("#2B2119"), 0.5);
    graphics.fillCircle(x + 24, y + 34, 3);
    graphics.fillCircle(x + 46, y + 20, 2);
    graphics.fillEllipse(x + 13, y + 55, 5, 3);

    this.grassLayer.add(graphics);
  }

  private renderIceTile(x: number, y: number, col: number, row: number, _color: string): void {
    const graphics = this.scene.add.graphics();
    graphics.fillGradientStyle(
      hexToNumber("#D6EAF8"),
      hexToNumber("#D6EAF8"),
      hexToNumber("#F0F8FF"),
      hexToNumber("#F0F8FF"),
      0.82,
      0.82,
      0.94,
      0.94,
    );
    graphics.fillRect(x, y, RENDERED_CELL, RENDERED_CELL);

    const centerX = x + RENDERED_CELL / 2;
    const centerY = y + RENDERED_CELL / 2;
    const cracks = [
      [centerX, centerY, x + 8, y + 14, x + 20, y + 24],
      [centerX, centerY, x + 57, y + 12, x + 43, y + 21],
      [centerX, centerY, x + 52, y + 55, x + 44, y + 39],
      [centerX, centerY, x + 13, y + 58, x + 24, y + 44],
      [centerX, centerY, x + 31, y + 5, x + 36, y + 18],
    ];

    graphics.lineStyle(1, hexToNumber("#B0C4DE"), 0.5);
    for (const [startX, startY, endX, endY, bendX, bendY] of cracks) {
      graphics.beginPath();
      graphics.moveTo(startX, startY);
      graphics.lineTo(bendX, bendY);
      graphics.lineTo(endX, endY);
      graphics.strokePath();
    }

    graphics.lineStyle(1, hexToNumber(NEON.white), 0.32);
    graphics.strokeRect(x + 1, y + 1, RENDERED_CELL - 2, RENDERED_CELL - 2);
    graphics.lineStyle(1, hexToNumber(NEON.white), 0.14);
    graphics.strokeRect(x + 4, y + 4, RENDERED_CELL - 8, RENDERED_CELL - 8);

    graphics.fillStyle(hexToNumber(NEON.white), 0.6);
    graphics.fillCircle(x + 18, y + 18, 2);
    graphics.fillCircle(x + 48, y + 28, 1.5);
    graphics.fillCircle(x + 35, y + 51, 1.5);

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

    if (tile === TileType.BRICK) {
      this.drawBrickTile(graphics, x, y);
    } else if (tile === TileType.STEEL) {
      this.drawSteelTile(graphics, x, y);
    } else if (tile === TileType.WATER) {
      this.drawWaterTile(graphics, x, y);
    } else {
      graphics.fillStyle(hexToNumber(color), 0.84);
      graphics.fillRect(x, y, RENDERED_CELL, RENDERED_CELL);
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

  private drawBrickTile(graphics: Phaser.GameObjects.Graphics, x: number, y: number): void {
    graphics.fillStyle(hexToNumber("#8B4513"), 1);
    graphics.fillRect(x, y, RENDERED_CELL, RENDERED_CELL);

    const mortarGap = 2;
    const rowHeight = RENDERED_CELL / 4;
    const brickWidth = RENDERED_CELL / 2;

    for (let rowIndex = 0; rowIndex < 4; rowIndex++) {
      const brickY = y + rowIndex * rowHeight + mortarGap;
      const brickHeight = rowHeight - mortarGap * 2;
      const seamOffset = rowIndex % 2 === 0 ? brickWidth : brickWidth - 8;
      const brickRects = [
        [x + mortarGap, seamOffset - mortarGap * 1.5],
        [x + seamOffset + mortarGap / 2, RENDERED_CELL - seamOffset - mortarGap * 1.5],
      ];

      for (const [brickX, brickWidthInRow] of brickRects) {
        graphics.fillStyle(hexToNumber("#D4654A"), 1);
        graphics.fillRect(brickX, brickY, brickWidthInRow, brickHeight);
        graphics.fillStyle(hexToNumber("#F08367"), 0.28);
        graphics.fillRect(brickX + 2, brickY + 2, Math.max(2, brickWidthInRow - 4), 2);
        graphics.fillStyle(hexToNumber("#7A2E22"), 0.28);
        graphics.fillRect(
          brickX + 2,
          brickY + brickHeight - 3,
          Math.max(2, brickWidthInRow - 4),
          2,
        );
      }
    }
  }

  private drawSteelTile(graphics: Phaser.GameObjects.Graphics, x: number, y: number): void {
    graphics.fillGradientStyle(
      hexToNumber("#6B8FBF"),
      hexToNumber("#6B8FBF"),
      hexToNumber("#3A6F9F"),
      hexToNumber("#3A6F9F"),
      1,
      1,
      1,
      1,
    );
    graphics.fillRect(x, y, RENDERED_CELL, RENDERED_CELL);

    graphics.lineStyle(1, hexToNumber("#8ABADF"), 0.3);
    for (let offset = -RENDERED_CELL; offset <= RENDERED_CELL; offset += 8) {
      graphics.lineBetween(x + offset, y + RENDERED_CELL, x + offset + RENDERED_CELL, y);
    }

    graphics.fillStyle(hexToNumber(NEON.white), 0.4);
    graphics.beginPath();
    graphics.moveTo(x + 14, y + 6);
    graphics.lineTo(x + 22, y + 14);
    graphics.lineTo(x + 14, y + 22);
    graphics.lineTo(x + 6, y + 14);
    graphics.closePath();
    graphics.fillPath();

    graphics.lineStyle(1, hexToNumber(NEON.white), 0.42);
    graphics.lineBetween(x + 1, y + 1, x + RENDERED_CELL - 2, y + 1);
    graphics.lineBetween(x + 1, y + 1, x + 1, y + RENDERED_CELL - 2);
    graphics.lineStyle(1, hexToNumber("#244A70"), 0.42);
    graphics.lineBetween(
      x + 1,
      y + RENDERED_CELL - 2,
      x + RENDERED_CELL - 2,
      y + RENDERED_CELL - 2,
    );
    graphics.lineBetween(
      x + RENDERED_CELL - 2,
      y + 1,
      x + RENDERED_CELL - 2,
      y + RENDERED_CELL - 2,
    );
  }

  private drawWaterTile(graphics: Phaser.GameObjects.Graphics, x: number, y: number): void {
    graphics.fillStyle(hexToNumber("#1A3A5C"), 1);
    graphics.fillRect(x, y, RENDERED_CELL, RENDERED_CELL);

    const shimmer = this.scene.add.graphics();
    shimmer.setDepth(graphics.depth + 0.01);
    const waveRows = [14, 28, 42, 54];

    for (const waveY of waveRows) {
      const target = waveY === 28 ? shimmer : graphics;
      target.lineStyle(2, hexToNumber("#3498DB"), 0.6);
      this.drawWaveLine(target, x + 6, y + waveY, RENDERED_CELL - 12, 4);
    }

    graphics.lineStyle(1, hexToNumber("#5DADE2"), 0.3);
    graphics.strokeCircle(x + 18, y + 20, 4);
    graphics.strokeCircle(x + 47, y + 16, 3);
    graphics.strokeCircle(x + 35, y + 47, 5);
    graphics.lineBetween(x + 8, y + 36, x + 15, y + 34);
    graphics.lineBetween(x + 16, y + 34, x + 22, y + 36);

    const tween = this.scene.tweens.add({
      targets: shimmer,
      alpha: { from: 0.2, to: 0.6 },
      duration: 2000,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    this.waterTweens.push(tween);
  }

  private drawWaveLine(
    graphics: Phaser.GameObjects.Graphics,
    startX: number,
    centerY: number,
    width: number,
    amplitude: number,
  ): void {
    const segmentWidth = 8;
    let previousX = startX;
    let previousY = centerY;

    for (let segment = 1; segment <= width / segmentWidth; segment++) {
      const nextX = startX + segment * segmentWidth;
      const nextY = centerY + Math.sin(segment * Math.PI * 0.75) * amplitude;
      graphics.lineBetween(previousX, previousY, nextX, nextY);
      previousX = nextX;
      previousY = nextY;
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
