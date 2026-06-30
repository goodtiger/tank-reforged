/**
 * TouchInput — virtual D-pad and fire button for mobile/touch devices.
 *
 * Provides:
 * - Virtual D-pad (left side, 120px diameter) with directional detection
 * - Fire button (right side, 80px diameter)
 * - Dead zone to prevent accidental input
 * - Prevents browser scroll/zoom: touch-action: none
 */

import { Direction } from "@/core/Direction";

export interface TouchInputState {
  direction: Direction | null;
  fire: boolean;
}

const DPAD_RADIUS = 60;
const DPAD_DEAD_ZONE = 12;
const FIRE_BUTTON_RADIUS = 40;

export class TouchInput {
  private canvas: HTMLCanvasElement | null = null;
  private dPadTouchId: number | null = null;
  private fireTouchId: number | null = null;
  private dPadCenterX = 0;
  private dPadCenterY = 0;
  private fireButtonX = 0;
  private fireButtonY = 0;
  private dPadDirection: Direction | null = null;
  private isFireDown = false;
  private isActive = false;
  private dpadGraphics: Phaser.GameObjects.Graphics | null = null;
  private fireGraphics: Phaser.GameObjects.Graphics | null = null;
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /** Create touch controls and attach event listeners. */
  create(): void {
    const canvas = this.scene.game.canvas;
    this.canvas = canvas;

    canvas.style.touchAction = "none";

    const width = canvas.width || 800;
    const height = canvas.height || 600;
    this.dPadCenterX = 80;
    this.dPadCenterY = height - 100;
    this.fireButtonX = width - 80;
    this.fireButtonY = height - 100;

    this.dpadGraphics = this.scene.add.graphics().setDepth(100).setAlpha(0.3);
    this.dpadGraphics.lineStyle(3, 0xffffff, 0.5);
    this.dpadGraphics.strokeCircle(this.dPadCenterX, this.dPadCenterY, DPAD_RADIUS);

    this.dpadGraphics.lineStyle(2, 0xffffff, 0.3);
    this.dpadGraphics.lineBetween(
      this.dPadCenterX,
      this.dPadCenterY - DPAD_RADIUS + 10,
      this.dPadCenterX,
      this.dPadCenterY + DPAD_RADIUS - 10,
    );
    this.dpadGraphics.lineBetween(
      this.dPadCenterX - DPAD_RADIUS + 10,
      this.dPadCenterY,
      this.dPadCenterX + DPAD_RADIUS - 10,
      this.dPadCenterY,
    );

    // Fire button visual
    this.fireGraphics = this.scene.add.graphics().setDepth(100).setAlpha(0.3);
    this.fireGraphics.fillStyle(0xff4444, 0.4);
    this.fireGraphics.fillCircle(this.fireButtonX, this.fireButtonY, FIRE_BUTTON_RADIUS);
    this.fireGraphics.lineStyle(3, 0xff4444, 0.5);
    this.fireGraphics.strokeCircle(this.fireButtonX, this.fireButtonY, FIRE_BUTTON_RADIUS);

    canvas.addEventListener("touchstart", this.handleTouchStart, { passive: false });
    canvas.addEventListener("touchmove", this.handleTouchMove, { passive: false });
    canvas.addEventListener("touchend", this.handleTouchEnd, { passive: false });
    canvas.addEventListener("touchcancel", this.handleTouchEnd, { passive: false });
    this.isActive = true;
  }

  /** Get current touch input state. */
  update(): TouchInputState {
    return {
      direction: this.dPadDirection,
      fire: this.isFireDown,
    };
  }

  /** Handle touch start event. */
  private handleTouchStart = (e: TouchEvent): void => {
    e.preventDefault();

    for (const touch of e.changedTouches) {
      const rect = this.canvas?.getBoundingClientRect();
      if (!rect) continue;

      const x = (touch.clientX - rect.left) * ((this.canvas?.width ?? 800) / rect.width);
      const y = (touch.clientY - rect.top) * ((this.canvas?.height ?? 600) / rect.height);

      if (this.dPadTouchId === null && this.isInDPadZone(x, y)) {
        this.dPadTouchId = touch.identifier;
        this.updateDPadDirection(x, y);
      } else if (this.fireTouchId === null && this.isInFireButtonZone(x, y)) {
        this.fireTouchId = touch.identifier;
        this.isFireDown = true;
        this.updateFireVisual(true);
      }
    }
  };

  /** Handle touch move event. */
  private handleTouchMove = (e: TouchEvent): void => {
    e.preventDefault();

    for (const touch of e.changedTouches) {
      if (touch.identifier === this.dPadTouchId) {
        const rect = this.canvas?.getBoundingClientRect();
        if (!rect) continue;

        const x = (touch.clientX - rect.left) * ((this.canvas?.width ?? 800) / rect.width);
        const y = (touch.clientY - rect.top) * ((this.canvas?.height ?? 600) / rect.height);

        this.updateDPadDirection(x, y);
      }
    }
  };

  /** Handle touch end/cancel event. */
  private handleTouchEnd = (e: TouchEvent): void => {
    e.preventDefault();

    for (const touch of e.changedTouches) {
      if (touch.identifier === this.dPadTouchId) {
        this.dPadTouchId = null;
        this.dPadDirection = null;
        this.updateDPadVisual(null);
      } else if (touch.identifier === this.fireTouchId) {
        this.fireTouchId = null;
        this.isFireDown = false;
        this.updateFireVisual(false);
      }
    }
  };

  /** Check if a touch point is in the D-pad zone. */
  private isInDPadZone(x: number, y: number): boolean {
    const dx = x - this.dPadCenterX;
    const dy = y - this.dPadCenterY;
    return Math.sqrt(dx * dx + dy * dy) < DPAD_RADIUS * 1.5;
  }

  /** Check if a touch point is in the fire button zone. */
  private isInFireButtonZone(x: number, y: number): boolean {
    const dx = x - this.fireButtonX;
    const dy = y - this.fireButtonY;
    return Math.sqrt(dx * dx + dy * dy) < FIRE_BUTTON_RADIUS * 1.5;
  }

  /** Update D-pad direction based on touch position. */
  private updateDPadDirection(touchX: number, touchY: number): void {
    const dx = touchX - this.dPadCenterX;
    const dy = touchY - this.dPadCenterY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < DPAD_DEAD_ZONE) {
      this.dPadDirection = null;
      this.updateDPadVisual(null);
      return;
    }

    const angle = Math.atan2(dy, dx);
    const degrees = (angle * 180) / Math.PI;

    if (degrees > -45 && degrees <= 45) {
      this.dPadDirection = Direction.RIGHT;
    } else if (degrees > 45 && degrees <= 135) {
      this.dPadDirection = Direction.DOWN;
    } else if (degrees > -135 && degrees <= -45) {
      this.dPadDirection = Direction.UP;
    } else {
      this.dPadDirection = Direction.LEFT;
    }

    this.updateDPadVisual(this.dPadDirection);
  }

  /** Update D-pad visual indicator. */
  private updateDPadVisual(direction: Direction | null): void {
    if (!this.dpadGraphics) return;

    this.dpadGraphics.clear();
    this.dpadGraphics.setAlpha(0.3);

    this.dpadGraphics.lineStyle(3, 0xffffff, 0.5);
    this.dpadGraphics.strokeCircle(this.dPadCenterX, this.dPadCenterY, DPAD_RADIUS);

    this.dpadGraphics.lineStyle(2, 0xffffff, 0.3);
    this.dpadGraphics.lineBetween(
      this.dPadCenterX,
      this.dPadCenterY - DPAD_RADIUS + 10,
      this.dPadCenterX,
      this.dPadCenterY + DPAD_RADIUS - 10,
    );
    this.dpadGraphics.lineBetween(
      this.dPadCenterX - DPAD_RADIUS + 10,
      this.dPadCenterY,
      this.dPadCenterX + DPAD_RADIUS - 10,
      this.dPadCenterY,
    );

    if (direction !== null) {
      const indicatorDistance = DPAD_RADIUS * 0.6;
      let ix = this.dPadCenterX;
      let iy = this.dPadCenterY;
      const dir = direction as Direction;

      if (dir === Direction.UP) {
        iy = this.dPadCenterY - indicatorDistance;
      } else if (dir === Direction.DOWN) {
        iy = this.dPadCenterY + indicatorDistance;
      } else if (dir === Direction.LEFT) {
        ix = this.dPadCenterX - indicatorDistance;
      } else {
        ix = this.dPadCenterX + indicatorDistance;
      }

      this.dpadGraphics.fillStyle(0xffffff, 0.6);
      this.dpadGraphics.fillCircle(ix, iy, 10);
    }
  }

  /** Update fire button visual state. */
  private updateFireVisual(pressed: boolean): void {
    if (!this.fireGraphics) return;

    this.fireGraphics.clear();
    this.fireGraphics.setAlpha(0.3);

    const alpha = pressed ? 0.7 : 0.4;
    this.fireGraphics.fillStyle(0xff4444, alpha);
    this.fireGraphics.fillCircle(this.fireButtonX, this.fireButtonY, FIRE_BUTTON_RADIUS);
    this.fireGraphics.lineStyle(3, 0xff4444, pressed ? 0.8 : 0.5);
    this.fireGraphics.strokeCircle(this.fireButtonX, this.fireButtonY, FIRE_BUTTON_RADIUS);
  }

  /** Destroy touch controls and remove event listeners. */
  destroy(): void {
    if (this.canvas) {
      this.canvas.removeEventListener("touchstart", this.handleTouchStart);
      this.canvas.removeEventListener("touchmove", this.handleTouchMove);
      this.canvas.removeEventListener("touchend", this.handleTouchEnd);
      this.canvas.removeEventListener("touchcancel", this.handleTouchEnd);
    }

    this.dpadGraphics?.destroy();
    this.fireGraphics?.destroy();
    this.dpadGraphics = null;
    this.fireGraphics = null;
    this.canvas = null;
    this.isActive = false;
  }

  /** Whether touch input is currently active. */
  get active(): boolean {
    return this.isActive;
  }
}
