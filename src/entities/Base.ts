/**
 * Base (eagle) entity for Tank Reforged.
 * Positioned at the bottom center of the grid (row 12, cols 6-7).
 * 2 cells wide × 2 cells tall (128px × 128px at 4× scale).
 * Destruction triggers GAME_OVER.
 */

import { CELL_SIZE, GRID_ROWS } from "@/core/Constants";
import { GameEvent, emit } from "@/systems/EventBus";
import type Phaser from "phaser";

const SCALE = 4;
const BASE_SIZE = CELL_SIZE * 2 * SCALE; // 128px
const HUD_OFFSET = 48;

export class Base {
  private _graphics: Phaser.GameObjects.Graphics;
  private _sprite: Phaser.Physics.Arcade.Sprite;
  private _isDestroyed: boolean;

  constructor(scene: Phaser.Scene) {
    this._isDestroyed = false;

    const pixelX = 6 * CELL_SIZE * SCALE + BASE_SIZE / 2;
    const pixelY = HUD_OFFSET + (GRID_ROWS - 1) * CELL_SIZE * SCALE + BASE_SIZE / 2;

    this._graphics = scene.add.graphics();
    this._graphics.setPosition(pixelX - BASE_SIZE / 2, pixelY - BASE_SIZE / 2);
    this.drawEagleEmblem();
    this._graphics.setDepth(6);

    this._sprite = scene.physics.add.sprite(pixelX, pixelY, "__default");
    this._sprite.setDisplaySize(BASE_SIZE, BASE_SIZE);
    this._sprite.setImmovable(true);
    this._sprite.setCollideWorldBounds(true);
    this._sprite.setDepth(6);
    this._sprite.setVisible(false);
    this._sprite.setActive(false);

    scene.tweens.add({
      targets: this._graphics,
      scaleX: { from: 1, to: 1.04 },
      scaleY: { from: 1, to: 1.04 },
      alpha: { from: 0.85, to: 1 },
      duration: 1500,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  get sprite(): Phaser.Physics.Arcade.Sprite {
    return this._sprite;
  }

  get graphics(): Phaser.GameObjects.Graphics {
    return this._graphics;
  }

  get isDestroyed(): boolean {
    return this._isDestroyed;
  }

  takeDamage(): void {
    if (this._isDestroyed) return;
    this._isDestroyed = true;
    emit(GameEvent.BASE_HIT);
    this.destroy();
  }

  destroy(): void {
    this._graphics.clear();
    this._graphics.destroy();
    this._sprite.destroy();
    emit(GameEvent.GAME_OVER, { reason: "base-destroyed" });
  }

  private drawEagleEmblem(): void {
    const g = this._graphics;
    const cx = BASE_SIZE / 2;
    const cy = BASE_SIZE / 2;
    const size = BASE_SIZE * 0.35;

    g.fillStyle(0xffcc00, 0.9);
    g.fillCircle(cx, cy, size);

    g.lineStyle(3, 0xffaa00, 0.8);
    g.strokeCircle(cx, cy, size);

    g.lineStyle(2, 0xffdd44, 0.6);
    g.strokeCircle(cx, cy, size * 0.7);

    g.fillStyle(0xffaa00, 0.9);
    g.fillTriangle(
      cx,
      cy - size * 0.6,
      cx - size * 0.5,
      cy + size * 0.3,
      cx + size * 0.5,
      cy + size * 0.3,
    );

    g.lineStyle(4, 0xffcc00, 0.7);
    g.strokeRoundedRect(cx - size * 1.1, cy - size * 1.1, size * 2.2, size * 2.2, 8);
  }
}
