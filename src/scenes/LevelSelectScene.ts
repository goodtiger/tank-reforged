import { CANVAS_HEIGHT, CANVAS_WIDTH } from "@/config/phaser";
import type { LevelData } from "@/core/Types";
import { t } from "@/infra/i18n/i18n";
import { loadLevelSync } from "@/levels";
import { useSettingsStore } from "@/store/settingsStore";
import { isSecondLoop, isSecondLoopUnlocked, loadLevelForStage } from "@/systems/SecondLoopSystem";
import Phaser from "phaser";
import {
  FONT,
  NEON,
  addBackgroundGrid,
  addFadeIn,
  addGlassPanel,
  createNeonButton,
  formatScore,
  getEnemyTotal,
  getLevelBestScore,
  getProgress,
  hexToNumber,
  transitionTo,
} from "./shared";

const TOTAL_LEVELS_FIRST_LOOP = 35;
const TOTAL_LEVELS_SECOND_LOOP = 70;
const CARD_WIDTH = 64;
const CARD_HEIGHT = 78;
const GRID_LEFT = 48;
const GRID_TOP = 172;
const GRID_GAP_X = 10;
const GRID_GAP_Y = 12;

export class LevelSelectScene extends Phaser.Scene {
  private detailText?: Phaser.GameObjects.Text;
  private selectedLevel = 1;

  constructor() {
    super({ key: "LevelSelectScene" });
  }

  create(): void {
    this.cameras.main.setBackgroundColor(NEON.background);
    addFadeIn(this);
    addBackgroundGrid(this, 0.05);

    this.add
      .text(96, 72, "‹", {
        fontFamily: FONT.title,
        fontSize: "56px",
        color: NEON.blue,
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.POINTER_UP, () => transitionTo(this, "MenuScene"));

    this.add
      .text(CANVAS_WIDTH / 2, 72, t("level_select.title"), {
        fontFamily: FONT.title,
        fontSize: "42px",
        color: NEON.gold,
      })
      .setOrigin(0.5);

    addGlassPanel(this, 612, 158, 178, 512, NEON.blue);
    this.detailText = this.add.text(636, 194, "", {
      fontFamily: FONT.body,
      fontSize: "17px",
      color: NEON.text,
      lineSpacing: 12,
    });

    this.renderLevelCards();
    this.updateDetails(loadLevelSync(this.selectedLevel), false);
    createNeonButton(this, {
      x: 704,
      y: CANVAS_HEIGHT - 80,
      width: 170,
      height: 46,
      label: t("level_select.back"),
      borderColor: NEON.blue,
      onClick: () => transitionTo(this, "MenuScene"),
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
  }

  shutdown(): void {
    this.tweens.killAll();
  }

  private renderLevelCards(): void {
    const progress = getProgress();
    const secondLoopUnlocked = isSecondLoopUnlocked(progress.highestStage);
    const totalLevels = secondLoopUnlocked ? TOTAL_LEVELS_SECOND_LOOP : TOTAL_LEVELS_FIRST_LOOP;

    for (let levelId = 1; levelId <= totalLevels; levelId += 1) {
      const col = (levelId - 1) % 7;
      const row = Math.floor((levelId - 1) / 7);
      const x = GRID_LEFT + col * (CARD_WIDTH + GRID_GAP_X);
      const y = GRID_TOP + row * (CARD_HEIGHT + GRID_GAP_Y);

      const isSecond = isSecondLoop(levelId);
      const level = isSecond ? loadLevelForStage(levelId) : loadLevelSync(levelId);
      const isCompleted = levelId < progress.highestStage;
      const isCurrent = levelId === progress.highestStage;
      const isLocked = levelId > progress.highestStage + 2;

      this.createLevelCard(x, y, level, isCompleted, isCurrent, isLocked, isSecond);
    }
  }

  private createLevelCard(
    x: number,
    y: number,
    level: LevelData,
    isCompleted: boolean,
    isCurrent: boolean,
    isLocked: boolean,
    isSecondLoop = false,
  ): void {
    const card = this.add.container(x, y);
    const graphics = this.add.graphics();
    const borderColor = isCompleted
      ? NEON.green
      : isCurrent
        ? NEON.gold
        : isSecondLoop
          ? NEON.purple
          : NEON.blue;
    const alpha = isLocked ? 0.28 : 0.76;

    graphics.fillStyle(hexToNumber(NEON.panelDeep), alpha);
    graphics.fillRoundedRect(0, 0, CARD_WIDTH, CARD_HEIGHT, 10);
    graphics.lineStyle(isCurrent ? 4 : 2, hexToNumber(borderColor), isLocked ? 0.3 : 0.82);
    graphics.strokeRoundedRect(0, 0, CARD_WIDTH, CARD_HEIGHT, 10);
    graphics.lineStyle(4, hexToNumber(borderColor), isCurrent ? 0.22 : 0.08);
    graphics.strokeRoundedRect(-3, -3, CARD_WIDTH + 6, CARD_HEIGHT + 6, 12);

    const levelNumber = this.add
      .text(CARD_WIDTH / 2, 21, level.id.toString().padStart(2, "0"), {
        fontFamily: FONT.title,
        fontSize: "18px",
        color: isLocked ? NEON.muted : isSecondLoop ? NEON.purple : NEON.text,
      })
      .setOrigin(0.5);

    if (isSecondLoop && !isLocked) {
      this.add
        .text(CARD_WIDTH / 2, 10, t("level_select.second_loop"), {
          fontFamily: FONT.body,
          fontSize: "8px",
          color: NEON.purple,
        })
        .setOrigin(0.5);
    }

    const stars = this.add
      .text(CARD_WIDTH / 2, isSecondLoop ? 40 : 48, "★".repeat(level.difficulty), {
        fontFamily: FONT.body,
        fontSize: "12px",
        color: isLocked ? NEON.muted : NEON.gold,
      })
      .setOrigin(0.5);
    const status = this.add
      .text(
        CARD_WIDTH / 2,
        isSecondLoop ? 62 : 66,
        isCompleted
          ? t("level_select.completed")
          : isLocked
            ? t("level_select.locked")
            : t("level_select.play"),
        {
          fontFamily: FONT.body,
          fontSize: isCompleted ? "16px" : "9px",
          color: isCompleted ? NEON.green : isLocked ? NEON.muted : NEON.blue,
        },
      )
      .setOrigin(0.5);
    const hit = this.add
      .zone(CARD_WIDTH / 2, CARD_HEIGHT / 2, CARD_WIDTH, CARD_HEIGHT)
      .setInteractive({ useHandCursor: true });

    hit.on(Phaser.Input.Events.POINTER_OVER, () => {
      this.selectedLevel = level.id;
      this.updateDetails(level, isSecondLoop);
      if (!isLocked) {
        const reduceMotion = useSettingsStore.getState().reduceMotion;
        if (!reduceMotion) {
          this.tweens.add({ targets: card, scale: 1.06, duration: 120, ease: "Sine.easeOut" });
        }
      }
    });
    hit.on(Phaser.Input.Events.POINTER_OUT, () => {
      const reduceMotion = useSettingsStore.getState().reduceMotion;
      if (!reduceMotion) {
        this.tweens.add({ targets: card, scale: 1, duration: 120, ease: "Sine.easeOut" });
      }
    });
    hit.on(Phaser.Input.Events.POINTER_UP, () => {
      this.selectedLevel = level.id;
      this.updateDetails(level, isSecondLoop);
      if (!isLocked) {
        transitionTo(this, "GameScene", { level: level.id });
      }
    });

    card.add([graphics, levelNumber, stars, status, hit]);
  }

  private updateDetails(level: LevelData, isSecond: boolean): void {
    const enemies = level.enemies
      .map((enemy) => `${t(`enemy.${enemy.type}`)} × ${enemy.count}`)
      .join("\n");
    const spawnMult = isSecond ? ` (${t("level_select.spawn_mult")})` : "";
    this.detailText?.setText(
      [
        `${t("level_select.title").split(" ")[0]} ${level.id.toString().padStart(2, "0")}`,
        "",
        `${t("level_select.difficulty")}: ${"★".repeat(level.difficulty)}`,
        `${t("level_select.enemies")}: ${getEnemyTotal(level)}${spawnMult}`,
        "",
        enemies,
        "",
        `${t("level_select.best_score")}:\n${formatScore(getLevelBestScore(level.id))}`,
      ].join("\n"),
    );
  }
}
