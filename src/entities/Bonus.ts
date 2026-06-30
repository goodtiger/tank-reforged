import { BONUS_EXPIRY_DURATION, BONUS_PICKUP_POINTS } from "@/core/Constants";
import { BonusType } from "@/core/Types";
import { GameEvent, emit } from "@/systems/EventBus";
import Phaser from "phaser";
import type { Tank } from "./Tank";

const BONUS_SIZE = 24;
const BONUS_SCALE = 4;
const FLOAT_AMPLITUDE = 2;
const FLOAT_PERIOD_MS = 1000;

const BONUS_COLORS: Record<BonusType, number> = {
  [BonusType.STAR]: 0xffcc00,
  [BonusType.GRENADE]: 0xff4444,
  [BonusType.CLOCK]: 0x00f2ff,
  [BonusType.HELMET]: 0x00ff88,
  [BonusType.SHOVEL]: 0xff8800,
  [BonusType.TANK]: 0xffffff,
};

function drawStar(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number,
): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  g.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    g.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    g.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  g.lineTo(cx, cy - outerR);
  g.closePath();
  g.fillPath();
}

function drawClock(g: Phaser.GameObjects.Graphics, s: number): void {
  const cx = s / 2;
  const cy = s / 2;
  const r = s / 2 - 2;
  g.fillCircle(cx, cy, r);
  g.fillStyle(0x000000, 1);
  g.fillCircle(cx, cy, r * 0.7);
  g.fillStyle(BONUS_COLORS[BonusType.CLOCK], 1);
  g.fillCircle(cx, cy, r * 0.65);
  g.lineStyle(2, 0x000000, 1);
  g.lineBetween(cx, cy, cx, cy - r * 0.4);
  g.lineBetween(cx, cy, cx + r * 0.3, cy);
}

function drawShield(g: Phaser.GameObjects.Graphics, s: number): void {
  const cx = s / 2;
  const top = 4;
  const bottom = s - 4;
  const mid = s / 2;
  const halfW = s / 2 - 2;
  g.fillPoints(
    [
      new Phaser.Math.Vector2(cx, top),
      new Phaser.Math.Vector2(cx + halfW, mid * 0.6),
      new Phaser.Math.Vector2(cx + halfW, bottom * 0.7),
      new Phaser.Math.Vector2(cx, bottom),
      new Phaser.Math.Vector2(cx - halfW, bottom * 0.7),
      new Phaser.Math.Vector2(cx - halfW, mid * 0.6),
    ],
    true,
  );
}

function drawShovel(g: Phaser.GameObjects.Graphics, s: number): void {
  const cx = s / 2;
  const bladeW = s * 0.6;
  const bladeH = s * 0.35;
  const bladeY = s * 0.15;
  const handleW = s * 0.12;
  const handleH = s * 0.5;
  const handleY = bladeY + bladeH;
  g.fillRect(cx - bladeW / 2, bladeY, bladeW, bladeH);
  g.fillRect(cx - handleW / 2, handleY, handleW, handleH);
  g.fillRect(cx - s * 0.2, handleY, s * 0.4, s * 0.08);
}

function drawTankIcon(g: Phaser.GameObjects.Graphics, s: number): void {
  const cx = s / 2;
  const cy = s / 2;
  const bodyW = s * 0.6;
  const bodyH = s * 0.5;
  const turretW = s * 0.25;
  const barrelW = s * 0.1;
  const barrelH = s * 0.35;
  g.fillRoundedRect(cx - bodyW / 2, cy - bodyH / 2 + s * 0.1, bodyW, bodyH, 3);
  g.fillCircle(cx, cy - s * 0.05, turretW / 2);
  g.fillRect(cx - barrelW / 2, cy - barrelH - s * 0.05, barrelW, barrelH);
}

function drawGrenade(g: Phaser.GameObjects.Graphics, s: number): void {
  const cx = s / 2;
  const cy = s / 2 + 2;
  const bodyR = s / 2 - 4;
  g.fillStyle(BONUS_COLORS[BonusType.GRENADE], 1);
  g.fillCircle(cx, cy, bodyR);
  g.fillStyle(0x444444, 1);
  g.fillRect(cx - 2, cy - bodyR - 2, 4, 8);
  g.fillStyle(0xcc8800, 1);
  g.fillCircle(cx, cy - bodyR - 1, 2);
}

const BONUS_DRAW_FNS: Record<BonusType, (g: Phaser.GameObjects.Graphics, s: number) => void> = {
  [BonusType.STAR]: (g, s) => {
    g.fillStyle(BONUS_COLORS[BonusType.STAR], 1);
    drawStar(g, s / 2, s / 2, 5, s / 2 - 2, s / 4);
  },
  [BonusType.GRENADE]: (g, s) => {
    drawGrenade(g, s);
  },
  [BonusType.CLOCK]: (g, s) => {
    g.fillStyle(BONUS_COLORS[BonusType.CLOCK], 1);
    drawClock(g, s);
  },
  [BonusType.HELMET]: (g, s) => {
    g.fillStyle(BONUS_COLORS[BonusType.HELMET], 1);
    drawShield(g, s);
  },
  [BonusType.SHOVEL]: (g, s) => {
    g.fillStyle(BONUS_COLORS[BonusType.SHOVEL], 1);
    drawShovel(g, s);
  },
  [BonusType.TANK]: (g, s) => {
    g.fillStyle(BONUS_COLORS[BonusType.TANK], 1);
    drawTankIcon(g, s);
  },
};

const generatedTextures = new Set<string>();

function ensureTexture(scene: Phaser.Scene, type: BonusType): string {
  const key = `bonus-${type}`;
  if (generatedTextures.has(key)) return key;

  const g = scene.add.graphics();
  BONUS_DRAW_FNS[type](g, BONUS_SIZE);
  g.generateTexture(key, BONUS_SIZE, BONUS_SIZE);
  g.destroy();
  generatedTextures.add(key);
  return key;
}

export class Bonus {
  private _scene: Phaser.Scene;
  private _sprite: Phaser.GameObjects.Sprite;
  private _type: BonusType;
  private _position: { x: number; y: number };
  private _expiryTimer: number;
  private _isExpired: boolean;
  private _active: boolean;
  private _floatTime: number;

  constructor(scene: Phaser.Scene, x: number, y: number, type: BonusType) {
    this._scene = scene;
    this._type = type;
    this._position = { x, y };
    this._expiryTimer = BONUS_EXPIRY_DURATION;
    this._isExpired = false;
    this._active = true;
    this._floatTime = 0;

    const textureKey = ensureTexture(scene, type);
    this._sprite = scene.add.sprite(x, y, textureKey);
    this._sprite.setScale(BONUS_SCALE);
    this._sprite.setDepth(8);
    this._sprite.setAlpha(0.9);
  }

  get scene(): Phaser.Scene {
    return this._scene;
  }

  get sprite(): Phaser.GameObjects.Sprite {
    return this._sprite;
  }

  get type(): BonusType {
    return this._type;
  }

  get position(): { x: number; y: number } {
    return { ...this._position };
  }

  get isExpired(): boolean {
    return this._isExpired;
  }

  get active(): boolean {
    return this._active;
  }

  collect(tank: Tank): void {
    if (!this._active || this._isExpired) return;

    switch (this._type) {
      case BonusType.STAR:
        if ("upgradeFire" in tank) {
          (tank as { upgradeFire: () => boolean }).upgradeFire();
        }
        break;
      case BonusType.HELMET:
        tank.grantInvincibility();
        break;
      case BonusType.TANK:
        if ("addLife" in tank) {
          (tank as { addLife: () => void }).addLife();
        }
        break;
      case BonusType.GRENADE:
      case BonusType.CLOCK:
      case BonusType.SHOVEL:
        break;
    }

    this._active = false;
    this._sprite.destroy();
    emit(GameEvent.BONUS_COLLECTED, { type: this._type, points: BONUS_PICKUP_POINTS });
  }

  update(deltaTime: number): void {
    if (!this._active || this._isExpired) return;

    this._floatTime += deltaTime;
    const floatOffset =
      Math.sin((this._floatTime / FLOAT_PERIOD_MS) * Math.PI * 2) * FLOAT_AMPLITUDE;
    this._sprite.setY(this._position.y + floatOffset);

    this._expiryTimer -= deltaTime;
    if (this._expiryTimer <= 0) {
      this.expire();
    }
  }

  expire(): void {
    if (this._isExpired) return;
    this._isExpired = true;
    this._active = false;
    this._sprite.destroy();
    emit(GameEvent.BONUS_EXPIRED, { type: this._type });
  }

  destroy(): void {
    this._active = false;
    if (this._sprite) {
      this._sprite.destroy();
    }
  }
}
