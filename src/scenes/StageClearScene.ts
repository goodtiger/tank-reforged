import { CANVAS_WIDTH } from "@/config/phaser";
import { t } from "@/infra/i18n/i18n";
import { useSettingsStore } from "@/store/settingsStore";
import { isSecondLoop } from "@/systems/SecondLoopSystem";
import Phaser from "phaser";
import {
  FONT,
  NEON,
  addBackgroundGrid,
  addFadeIn,
  addGlassPanel,
  createNeonButton,
  formatScore,
  getProgress,
  hexToNumber,
  saveProgress,
  transitionTo,
} from "./shared";

interface StageClearData {
  level?: number;
  time?: string;
  kills?: number;
  score?: number;
  lives?: number;
  playerFireLevel?: number;
}

export class StageClearScene extends Phaser.Scene {
  private level = 1;
  private score = 0;
  private kills = 0;
  private lives = 3;

  constructor() {
    super({ key: "StageClearScene" });
  }

  init(data: StageClearData): void {
    this.level = data.level ?? 1;
    this.score = data.score ?? 0;
    this.kills = data.kills ?? 0;
    this.lives = data.lives ?? 3;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(NEON.background);
    addFadeIn(this);
    addBackgroundGrid(this, 0.04);
    this.createGlow();
    addGlassPanel(this, 170, 116, 492, 638, NEON.gold);

    const progress = getProgress();
    const newHighest = Math.max(progress.highestStage, this.level);
    saveProgress({ highestStage: newHighest, totalScore: progress.totalScore + this.score });

    this.add
      .text(CANVAS_WIDTH / 2, 190, `✓  ${t("stageclear.title")}`, {
        fontFamily: FONT.title,
        fontSize: "38px",
        color: NEON.green,
      })
      .setOrigin(0.5);

    const isSecond = isSecondLoop(this.level);
    const maxStage = isSecond ? 70 : 35;
    const nextLevel = Math.min(maxStage, this.level + 1);
    const hasNextLevel = this.level < maxStage;
    const isAll35Complete = this.level >= 35 && !isSecond;
    const isAll70Complete = this.level >= 70;

    const stats = [
      `${t("stageclear.stage")}        ${this.level.toString().padStart(2, "0")}`,
      `${t("stageclear.enemies_killed")}       ${this.kills}`,
      `${t("stageclear.score")}         ${formatScore(this.score)}`,
      `${t("stageclear.fire_level")}     ${"★".repeat(this.score > 0 ? 1 : 0)}`,
      "",
      `${t("stageclear.lives_remaining")}     ${this.lives}`,
      `${t("stageclear.life_bonus")}     +${formatScore(this.lives * 1000)}`,
    ];

    this.add.text(236, 262, stats.join("\n"), {
      fontFamily: FONT.body,
      fontSize: "20px",
      color: NEON.text,
      lineSpacing: 10,
    });

    if (hasNextLevel) {
      createNeonButton(this, {
        x: CANVAS_WIDTH / 2,
        y: 642,
        width: 230,
        height: 48,
        label: t("stageclear.next"),
        borderColor: NEON.gold,
        onClick: () =>
          transitionTo(this, "GameScene", {
            levelId: nextLevel,
            lives: this.lives,
            score: this.score,
          }),
      });
    } else if (isAll35Complete) {
      this.add
        .text(CANVAS_WIDTH / 2, 666, t("stageclear.congratulations"), {
          fontFamily: FONT.title,
          fontSize: "28px",
          color: NEON.gold,
        })
        .setOrigin(0.5);
    } else if (isAll70Complete) {
      this.add
        .text(CANVAS_WIDTH / 2, 666, t("stageclear.all_70"), {
          fontFamily: FONT.title,
          fontSize: "28px",
          color: NEON.purple,
        })
        .setOrigin(0.5);
    }

    createNeonButton(this, {
      x: CANVAS_WIDTH / 2,
      y: hasNextLevel ? 706 : 730,
      width: 230,
      height: 48,
      label: t("stageclear.main_menu"),
      borderColor: NEON.blue,
      onClick: () => transitionTo(this, "MenuScene"),
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
  }

  shutdown(): void {
    this.tweens.killAll();
  }

  private createGlow(): void {
    const reduceMotion = useSettingsStore.getState().reduceMotion;
    const glow = this.add.circle(CANVAS_WIDTH / 2, 230, 250, hexToNumber(NEON.gold), 0.08);
    if (!reduceMotion) {
      this.tweens.add({
        targets: glow,
        scale: { from: 0.9, to: 1.08 },
        alpha: { from: 0.05, to: 0.14 },
        duration: 1600,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }
  }
}
