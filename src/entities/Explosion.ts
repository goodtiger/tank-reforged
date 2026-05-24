/**
 * Explosion entity for Tank Reforged.
 * Plays a scale + fade tween animation and auto-destroys when complete.
 */

import Phaser from "phaser";

/** Duration of explosion animation in milliseconds. */
const EXPLOSION_DURATION = 500;

/** Final scale of the explosion. */
const EXPLOSION_MAX_SCALE = 3;

export interface ExplosionConfig {
  /** X position in world coordinates. */
  x: number;
  /** Y position in world coordinates. */
  y: number;
  /** Scene to create the explosion in. */
  scene: Phaser.Scene;
  /** Optional callback when the explosion animation completes. */
  onComplete?: (explosion: Explosion) => void;
}

export class Explosion {
  private _scene: Phaser.Scene;
  private _graphics: Phaser.GameObjects.Graphics;
  private _isDestroyed: boolean;
  private _onComplete?: (explosion: Explosion) => void;

  constructor(config: ExplosionConfig) {
    this._scene = config.scene;
    this._onComplete = config.onComplete;
    this._isDestroyed = false;

    this._graphics = this._scene.add.graphics();
    this._graphics.fillStyle(0xff6600, 1);
    this._graphics.fillCircle(config.x, config.y, 8);
    this._graphics.setDepth(10);
    this._graphics.setScale(0);
  }

  /** Play the explosion animation. */
  play(): void {
    if (this._isDestroyed) return;

    this._scene.tweens.add({
      targets: this._graphics,
      scaleX: { from: 0, to: EXPLOSION_MAX_SCALE },
      scaleY: { from: 0, to: EXPLOSION_MAX_SCALE },
      alpha: { from: 1, to: 0 },
      duration: EXPLOSION_DURATION,
      ease: "Power2",
      onComplete: () => {
        this.destroy();
        if (this._onComplete) {
          this._onComplete(this);
        }
      },
    });
  }

  /** Whether the explosion has been destroyed. */
  get isDestroyed(): boolean {
    return this._isDestroyed;
  }

  /** Update called each frame. Returns true if destroyed. */
  update(_deltaTime: number): boolean {
    return this._isDestroyed;
  }

  /** Destroy the explosion and clean up resources. */
  destroy(): void {
    if (this._isDestroyed) return;
    this._isDestroyed = true;
    this._graphics.destroy();
  }
}
