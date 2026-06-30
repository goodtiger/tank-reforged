import { CANVAS_HEIGHT, CANVAS_WIDTH } from "@/config/phaser";
import { t } from "@/infra/i18n/i18n";
import Phaser from "phaser";
import {
  FONT,
  NEON,
  addBackgroundGrid,
  addFadeIn,
  addNeonText,
  hexToNumber,
  transitionTo,
} from "./shared";

const PROGRESS_WIDTH = 520;
const PROGRESS_HEIGHT = 28;

export class BootScene extends Phaser.Scene {
  private generatedTextures: string[] = [];

  constructor() {
    super({ key: "BootScene" });
  }

  preload(): void {
    this.cameras.main.setBackgroundColor(NEON.background);
    addFadeIn(this);
    addBackgroundGrid(this, 0.04);

    addNeonText(
      this,
      CANVAS_WIDTH / 2,
      CANVAS_HEIGHT / 2 - 120,
      t("boot.title"),
      {
        fontFamily: FONT.title,
        fontSize: "42px",
        color: NEON.gold,
        letterSpacing: 4,
      },
      NEON.gold,
    );

    const progressX = (CANVAS_WIDTH - PROGRESS_WIDTH) / 2;
    const progressY = CANVAS_HEIGHT / 2;
    const frame = this.add.graphics();
    const bar = this.add.graphics();
    const percentText = this.add
      .text(CANVAS_WIDTH / 2, progressY + 64, `${t("boot.loading")} 0%`, {
        fontFamily: FONT.body,
        fontSize: "20px",
        color: NEON.blue,
      })
      .setOrigin(0.5);

    frame.fillStyle(hexToNumber(NEON.panelDeep), 0.92);
    frame.fillRoundedRect(
      progressX - 8,
      progressY - 8,
      PROGRESS_WIDTH + 16,
      PROGRESS_HEIGHT + 16,
      8,
    );
    frame.lineStyle(2, hexToNumber(NEON.orange), 0.8);
    frame.strokeRoundedRect(
      progressX - 8,
      progressY - 8,
      PROGRESS_WIDTH + 16,
      PROGRESS_HEIGHT + 16,
      8,
    );

    this.load.on(Phaser.Loader.Events.PROGRESS, (value: number) => {
      bar.clear();
      bar.fillStyle(hexToNumber(NEON.gold), 1);
      bar.fillRoundedRect(progressX, progressY, PROGRESS_WIDTH * value, PROGRESS_HEIGHT, 5);
      bar.lineStyle(1, hexToNumber(NEON.white), 0.2);
      bar.strokeRoundedRect(progressX, progressY, PROGRESS_WIDTH, PROGRESS_HEIGHT, 5);
      percentText.setText(`${t("boot.loading")} ${Math.round(value * 100)}%`);
    });

    this.generatePlaceholderTextures();
    this.loadCompleteFallback(bar, progressX, progressY, percentText);
  }

  create(): void {
    this.time.delayedCall(350, () => transitionTo(this, "MenuScene"));
  }

  shutdown(): void {
    this.load.off(Phaser.Loader.Events.PROGRESS);
    this.tweens.killAll();
  }

  private loadCompleteFallback(
    bar: Phaser.GameObjects.Graphics,
    progressX: number,
    progressY: number,
    percentText: Phaser.GameObjects.Text,
  ): void {
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      bar.clear();
      bar.fillStyle(hexToNumber(NEON.gold), 1);
      bar.fillRoundedRect(progressX, progressY, PROGRESS_WIDTH, PROGRESS_HEIGHT, 5);
      percentText.setText(`${t("boot.loading")} 100%`);
    });
  }

  private generatePlaceholderTextures(): void {
    this.createTankTexture("tank-player", NEON.gold);
    this.createTankTexture("tank-enemy-basic", NEON.white);
    this.createTankTexture("tank-enemy-fast", NEON.red);
    this.createTankTexture("tank-enemy-power", NEON.orange);
    this.createTankTexture("tank-enemy-armor", NEON.purple);
    this.createTileTexture("tile-brick", NEON.brick);
    this.createTileTexture("tile-steel", NEON.steel);
    this.createTileTexture("tile-water", NEON.water);
    this.createTileTexture("tile-grass", NEON.grass);
    this.createTileTexture("tile-ice", NEON.ice);
    this.createBaseTexture();
    this.createEffectTexture("effect-bullet", NEON.gold, 8);
    this.createEffectTexture("effect-explosion", NEON.orange, 42);
  }

  private createTankTexture(key: string, color: string): void {
    const graphics = this.make.graphics({ x: 0, y: 0 }, false);
    graphics.fillStyle(hexToNumber(color), 0.7);
    graphics.fillRoundedRect(5, 6, 22, 20, 4);
    graphics.fillRect(13, 1, 6, 14);
    graphics.fillRect(2, 8, 5, 16);
    graphics.fillRect(25, 8, 5, 16);
    graphics.lineStyle(2, hexToNumber(color), 1);
    graphics.strokeRoundedRect(5, 6, 22, 20, 4);
    graphics.generateTexture(key, 32, 32);
    graphics.destroy();
    this.generatedTextures.push(key);
  }

  private createTileTexture(key: string, color: string): void {
    const graphics = this.make.graphics({ x: 0, y: 0 }, false);
    graphics.fillStyle(hexToNumber(color), key === "tile-grass" || key === "tile-ice" ? 0.55 : 0.9);
    graphics.fillRect(0, 0, 32, 32);
    graphics.lineStyle(1, hexToNumber(NEON.white), 0.25);
    graphics.strokeRect(2, 2, 28, 28);

    if (key === "tile-brick") {
      graphics.lineStyle(1, hexToNumber(NEON.panelDeep), 0.55);
      graphics.lineBetween(0, 10, 32, 10);
      graphics.lineBetween(0, 21, 32, 21);
      graphics.lineBetween(16, 0, 16, 10);
      graphics.lineBetween(8, 10, 8, 21);
      graphics.lineBetween(24, 21, 24, 32);
    }

    graphics.generateTexture(key, 32, 32);
    graphics.destroy();
    this.generatedTextures.push(key);
  }

  private createBaseTexture(): void {
    const graphics = this.make.graphics({ x: 0, y: 0 }, false);
    graphics.fillStyle(hexToNumber(NEON.gold), 0.78);
    graphics.fillRoundedRect(2, 8, 60, 48, 8);
    graphics.fillStyle(hexToNumber(NEON.background), 0.95);
    graphics.fillTriangle(16, 44, 32, 14, 48, 44);
    graphics.lineStyle(3, hexToNumber(NEON.gold), 1);
    graphics.strokeRoundedRect(2, 8, 60, 48, 8);
    graphics.generateTexture("base-eagle", 64, 64);
    graphics.destroy();
    this.generatedTextures.push("base-eagle");
  }

  private createEffectTexture(key: string, color: string, size: number): void {
    const graphics = this.make.graphics({ x: 0, y: 0 }, false);
    graphics.fillStyle(hexToNumber(color), 0.9);
    graphics.fillCircle(size / 2, size / 2, size / 2 - 2);
    graphics.lineStyle(2, hexToNumber(NEON.white), 0.45);
    graphics.strokeCircle(size / 2, size / 2, size / 2 - 3);
    graphics.generateTexture(key, size, size);
    graphics.destroy();
    this.generatedTextures.push(key);
  }
}
