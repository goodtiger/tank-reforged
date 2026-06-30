/**
 * Explosion entity for Tank Reforged.
 * Multi-stage explosion animation: flash → fireball → debris → smoke/fade.
 * Triggers screen shake on the camera for impact feedback.
 */

import Phaser from "phaser";

/** Duration of the full explosion sequence in milliseconds. */
const EXPLOSION_DURATION = 700;

/** Radius of the initial flash burst. */
const FLASH_RADIUS = 12;

/** Radius of the expanding fireball. */
const FIREBALL_MAX_RADIUS = 28;

/** Number of debris particles to scatter. */
const DEBRIS_COUNT = 14;

/** Number of smoke puffs. */
const SMOKE_COUNT = 6;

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
  private _startX: number;
  private _startY: number;
  private _isDestroyed: boolean;
  private _onComplete?: (explosion: Explosion) => void;
  private _graphics = new Map<string, Phaser.GameObjects.Graphics>();
  private _particles: Phaser.GameObjects.Arc[] = [];
  private _smokePuffs: Phaser.GameObjects.Arc[] = [];
  private _flashRadius = 0;
  private _fireballRadius = 0;
  private _elapsed = 0;

  constructor(config: ExplosionConfig) {
    this._scene = config.scene;
    this._startX = config.x;
    this._startY = config.y;
    this._onComplete = config.onComplete;
    this._isDestroyed = false;

    // Flash layer (depth 15 - always on top)
    const flash = this._scene.add.graphics();
    flash.setDepth(15);
    flash.setAlpha(0);
    this._graphics.set("flash", flash);

    // Fireball layer (depth 12)
    const fireball = this._scene.add.graphics();
    fireball.setDepth(12);
    this._graphics.set("fireball", fireball);

    // Debris layer (depth 11)
    const debris = this._scene.add.graphics();
    debris.setDepth(11);
    this._graphics.set("debris", debris);

    // Smoke layer (depth 13, behind debris)
    const smoke = this._scene.add.graphics();
    smoke.setDepth(13);
    this._graphics.set("smoke", smoke);

    // Prepare debris particles with scatter directions
    for (let i = 0; i < DEBRIS_COUNT; i++) {
      const angle = 0 + Math.random() * (Math.PI * 2 - 0);
      const speed = 1.5 + Math.random() * (5 - 1.5);
      const size = 2 + Math.random() * (5 - 2);
      const isEmber = Math.random() > 0.4;
      const arc = this._scene.add.circle(
        this._startX,
        this._startY,
        size,
        isEmber ? 0xffaa33 : 0x444444,
        1,
      );
      arc.setDepth(11);
      arc.setAlpha(0);
      arc.setData("angle", angle);
      arc.setData("speed", speed);
      arc.setData("dx", Math.cos(angle) * speed);
      arc.setData("dy", Math.sin(angle) * speed);
      arc.setData("life", 0);
      arc.setData("maxLife", 200 + Math.random() * (500 - 200));
      arc.setData("size", size);
      arc.setData("isEmber", isEmber);
      this._particles.push(arc);
    }

    // Prepare smoke puffs
    for (let i = 0; i < SMOKE_COUNT; i++) {
      const angle = 0 + Math.random() * (Math.PI * 2 - 0);
      const dist = 4 + Math.random() * (16 - 4);
      const size = 6 + Math.random() * (16 - 6);
      const arc = this._scene.add.circle(
        this._startX + Math.cos(angle) * dist,
        this._startY + Math.sin(angle) * dist,
        size,
        0x333333,
        0,
      );
      arc.setDepth(13);
      arc.setData("targetAlpha", 0.15 + Math.random() * (0.35 - 0.15));
      arc.setData("fadeInAt", 250 + Math.random() * (450 - 250));
      arc.setData("fadeOutAt", 500 + Math.random() * (650 - 500));
      arc.setData("growRate", 0.01 + Math.random() * (0.03 - 0.01));
      this._smokePuffs.push(arc);
    }
  }

  /** Play the explosion animation. */
  play(): void {
    if (this._isDestroyed) return;

    // Trigger camera shake for impact feedback
    const camera = this._scene.cameras.main;
    camera.shake(150, 0.004);

    // Start the frame-by-frame animation
    this._scene.events.on(Phaser.Scenes.Events.UPDATE, this._onUpdate, this);

    // Auto-cleanup after full duration
    this._scene.time.delayedCall(EXPLOSION_DURATION + 200, () => {
      this.destroy();
      if (this._onComplete) {
        this._onComplete(this);
      }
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

    this._scene.events.off(Phaser.Scenes.Events.UPDATE, this._onUpdate, this);

    for (const gfx of this._graphics.values()) {
      gfx.destroy();
    }
    this._graphics.clear();

    for (const p of this._particles) {
      p.destroy();
    }
    this._particles = [];

    for (const s of this._smokePuffs) {
      s.destroy();
    }
    this._smokePuffs = [];
  }

  // -----------------------------------------------------------------------
  // Internal frame-by-frame animation
  // -----------------------------------------------------------------------

  private _onUpdate = (_time: number, delta: number): void => {
    if (this._isDestroyed) return;
    this._elapsed += delta;
    const t = this._elapsed / EXPLOSION_DURATION; // 0 → 1

    // --- Stage 1: Flash (0 → 60ms): instant white-hot burst ---
    if (this._elapsed < 60) {
      const flashT = this._elapsed / 60;
      this._flashRadius = FLASH_RADIUS * (1 + flashT * 0.5);
      const flash = this._graphics.get("flash")!;
      flash.clear();
      flash.fillStyle(0xffffff, 1 - flashT * 0.7);
      flash.fillCircle(this._startX, this._startY, this._flashRadius);
      flash.setAlpha(1);
    } else {
      this._graphics.get("flash")?.setAlpha(0);
    }

    // --- Stage 2: Fireball (40 → 350ms): expanding orange-red burst ---
    if (this._elapsed >= 40 && this._elapsed < 380) {
      const fireT = Math.min(1, (this._elapsed - 40) / 100);
      this._fireballRadius = FIREBALL_MAX_RADIUS * this._easeOutQuad(fireT);
      const fireball = this._graphics.get("fireball")!;
      fireball.clear();

      // Outer glow (deep red, transparent)
      fireball.fillStyle(0xcc2200, 0.35 * (1 - t * 1.2));
      fireball.fillCircle(this._startX, this._startY, this._fireballRadius * 1.3);

      // Core fireball (bright orange-yellow)
      fireball.fillStyle(0xff8800, 0.85 * (1 - t));
      fireball.fillCircle(this._startX, this._startY, this._fireballRadius);

      // Inner bright core
      fireball.fillStyle(0xffdd55, 0.7 * (1 - t * 1.3));
      fireball.fillCircle(this._startX, this._startY, this._fireballRadius * 0.5);

      // Irregular fire shape: add offset circles
      for (let i = 0; i < 4; i++) {
        const ox = Math.sin(this._elapsed * 0.02 + i * 1.7) * this._fireballRadius * 0.3;
        const oy = Math.cos(this._elapsed * 0.015 + i * 2.1) * this._fireballRadius * 0.3;
        const r = this._fireballRadius * (0.4 + Math.random() * (0.7 - 0.4));
        fireball.fillStyle(0xff6600, 0.5 * (1 - t));
        fireball.fillCircle(this._startX + ox, this._startY + oy, r);
      }
    } else if (this._elapsed >= 380) {
      this._graphics.get("fireball")?.clear();
    }

    // --- Stage 3: Debris particles (100 → 500ms): scattered fragments ---
    if (this._elapsed >= 100) {
      for (const p of this._particles) {
        const life = p.getData("life") as number;
        const maxLife = p.getData("maxLife") as number;
        const isEmber = p.getData("isEmber") as boolean;
        const size = p.getData("size") as number;

        if (life < 60) {
          // Fade in
          p.setPosition(this._startX, this._startY);
          p.setAlpha(Phaser.Math.Clamp(life / 60, 0, 1));
        } else {
          // Scatter outward
          const dx = p.getData("dx") as number;
          const dy = p.getData("dy") as number;
          p.x += dx * (delta / 16);
          p.y += dy * (delta / 16) - 0.3 * (delta / 16); // slight upward drift
          p.setData("life", life + delta);

          // Fade out near end
          const fadeStart = maxLife * 0.6;
          const fadeProgress = life > fadeStart ? (life - fadeStart) / (maxLife - fadeStart) : 0;
          p.setAlpha(Phaser.Math.Clamp(1 - fadeProgress, 0, 1));

          // Shrinking
          p.setRadius(size * (1 - fadeProgress * 0.6));

          // Ember color shift: yellow → orange → dark
          if (isEmber) {
            const r = Math.floor(255 - fadeProgress * 120);
            const g = Math.floor(170 - fadeProgress * 150);
            p.setFillStyle(Phaser.Display.Color.GetColor(r, Math.max(g, 0), 0));
          }

          // Gravity arc for non-embers
          if (!isEmber) {
            const gravity = 0.08;
            p.setData("dy", (p.getData("dy") as number) + gravity * (delta / 16));
          }
        }

        // Hide if expired
        if (life > maxLife) {
          p.setAlpha(0);
        }
      }
    }

    // --- Stage 4: Smoke (250 → 700ms): lingering grey clouds ---
    for (const s of this._smokePuffs) {
      const fadeInAt = s.getData("fadeInAt") as number;
      const fadeOutAt = s.getData("fadeOutAt") as number;
      const targetAlpha = s.getData("targetAlpha") as number;
      const growRate = s.getData("growRate") as number;

      if (this._elapsed > fadeInAt && this._elapsed < fadeOutAt) {
        const fadeInT = (this._elapsed - fadeInAt) / (fadeOutAt - fadeInAt);
        s.setAlpha(targetAlpha * (1 - fadeInT * 0.5));
        s.setRadius(s.radius + growRate * (delta / 16));
      } else if (this._elapsed >= fadeOutAt) {
        s.setAlpha(s.alpha * 0.96); // slow fade out
      }
    }
  };

  private _easeOutQuad(t: number): number {
    return t * (2 - t);
  }
}
