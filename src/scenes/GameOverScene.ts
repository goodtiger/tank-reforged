import { CANVAS_HEIGHT, CANVAS_WIDTH } from "@/config/phaser";
import Phaser from "phaser";
import {
  FONT,
  NEON,
  addFadeIn,
  addGlassPanel,
  createNeonButton,
  formatScore,
  getHighScore,
  hexToNumber,
  transitionTo,
} from "./shared";
import { t } from "@/infra/i18n/i18n";
import { useSettingsStore } from "@/store/settingsStore";

interface GameOverData {
  score?: number;
  level?: number;
  kills?: number;
}

export class GameOverScene extends Phaser.Scene {
  private score = 0;
  private level = 1;
  private kills = 0;

  constructor() {
    super({ key: "GameOverScene" });
  }

  init(data: GameOverData): void {
    this.score = data.score ?? 0;
    this.level = data.level ?? 1;
    this.kills = data.kills ?? 0;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(NEON.background);
    addFadeIn(this);
    this.createRedAtmosphere();
    addGlassPanel(this, 196, 132, 440, 612, NEON.red);

    this.add
      .text(CANVAS_WIDTH / 2, 214, t("gameover.title"), {
        fontFamily: FONT.title,
        fontSize: "48px",
        color: NEON.red,
      })
      .setOrigin(0.5);

    this.createScanlines();

    const highestScore = Math.max(getHighScore(), this.score);
    const stats = [
      `${t("gameover.final_score")}   ${formatScore(this.score)}`,
      `${t("gameover.stage_reached")}   ${this.level}`,
      `${t("gameover.enemies_killed")}     ${this.kills}`,
      `${t("gameover.highest_score")}     ${formatScore(highestScore)}`,
    ];

    this.add.text(266, 318, stats.join("\n\n"), {
      fontFamily: FONT.body,
      fontSize: "22px",
      color: NEON.text,
    });

    createNeonButton(this, {
      x: CANVAS_WIDTH / 2,
      y: 602,
      width: 230,
      height: 50,
      label: t("gameover.restart"),
      borderColor: NEON.orange,
      onClick: () => transitionTo(this, "GameScene", { levelId: 1, lives: 3 }),
    });
    createNeonButton(this, {
      x: CANVAS_WIDTH / 2,
      y: 674,
      width: 230,
      height: 50,
      label: t("gameover.main_menu"),
      borderColor: NEON.blue,
      onClick: () => transitionTo(this, "MenuScene"),
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
  }

  shutdown(): void {
    this.tweens.killAll();
  }

  private createRedAtmosphere(): void {
    for (let radius = 360; radius > 40; radius -= 54) {
      const alpha = (360 - radius + 54) / 3600;
      this.add.circle(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, radius, hexToNumber(NEON.red), alpha);
    }
  }

  private createScanlines(): void {
    const reduceMotion = useSettingsStore.getState().reduceMotion;
    const lines = this.add.graphics();
    lines.lineStyle(1, hexToNumber(NEON.red), 0.12);

    for (let y = 0; y < CANVAS_HEIGHT; y += 6) {
      lines.lineBetween(0, y, CANVAS_WIDTH, y);
    }

    if (!reduceMotion) {
      this.tweens.add({
        targets: lines,
        alpha: { from: 0.2, to: 0.55 },
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }
  }
}
