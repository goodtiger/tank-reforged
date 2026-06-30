import { CANVAS_HEIGHT, CANVAS_WIDTH } from "@/config/phaser";
import { t } from "@/infra/i18n/i18n";
import { useSettingsStore } from "@/store/settingsStore";
import Phaser from "phaser";
import {
  FONT,
  NEON,
  addBackgroundGrid,
  addFadeIn,
  addGlassPanel,
  addNeonText,
  createNeonButton,
  formatScore,
  getHighScore,
  getProgress,
  hexToNumber,
  transitionTo,
} from "./shared";

interface ParticleDot {
  shape: Phaser.GameObjects.Arc;
  speed: number;
  drift: number;
}

export class MenuScene extends Phaser.Scene {
  private particles: ParticleDot[] = [];

  constructor() {
    super({ key: "MenuScene" });
  }

  create(): void {
    this.cameras.main.setBackgroundColor(NEON.background);
    addFadeIn(this);
    addBackgroundGrid(this, 0.06);
    this.createParticleBackground();
    this.createMenuCard();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
  }

  update(): void {
    const reduceMotion = useSettingsStore.getState().reduceMotion;
    if (reduceMotion) return;

    for (const particle of this.particles) {
      particle.shape.y -= particle.speed;
      particle.shape.x += Math.sin(this.time.now * 0.001 + particle.drift) * 0.22;

      if (particle.shape.y < -12) {
        particle.shape.y = CANVAS_HEIGHT + 12;
        particle.shape.x = Phaser.Math.Between(0, CANVAS_WIDTH);
      }
    }
  }

  shutdown(): void {
    this.particles = [];
    this.tweens.killAll();
  }

  private showEditorLocked(): void {
    const cardWidth = 360;
    const cardHeight = 140;
    const cardX = (CANVAS_WIDTH - cardWidth) / 2;
    const cardY = (CANVAS_HEIGHT - cardHeight) / 2;

    addGlassPanel(this, cardX, cardY, cardWidth, cardHeight, NEON.orange);

    this.add
      .text(CANVAS_WIDTH / 2, cardY + 46, t("menu.editor_locked"), {
        fontFamily: FONT.body,
        fontSize: "18px",
        color: NEON.gold,
      })
      .setOrigin(0.5);

    createNeonButton(this, {
      x: CANVAS_WIDTH / 2,
      y: cardY + 100,
      width: 120,
      height: 32,
      label: t("common.ok"),
      borderColor: NEON.orange,
      onClick: () => {},
    });
  }

  private createParticleBackground(): void {
    const palette = [NEON.gold, NEON.orange, NEON.blue, NEON.green];

    for (let index = 0; index < 76; index += 1) {
      const color = palette[index % palette.length];
      const dot = this.add.circle(
        Phaser.Math.Between(0, CANVAS_WIDTH),
        Phaser.Math.Between(0, CANVAS_HEIGHT),
        1.2 + Math.random() * (3.2 - 1.2),
        hexToNumber(color),
        0.25 + Math.random() * (0.72 - 0.25),
      );
      this.particles.push({
        shape: dot,
        speed: 0.16 + Math.random() * (0.72 - 0.16),
        drift: 0 + Math.random() * (Math.PI * 2 - 0),
      });
    }
  }

  private createMenuCard(): void {
    const cardWidth = 470;
    const cardHeight = 570;
    const cardX = (CANVAS_WIDTH - cardWidth) / 2;
    const cardY = 130;
    addGlassPanel(this, cardX, cardY, cardWidth, cardHeight, NEON.orange);

    addNeonText(
      this,
      CANVAS_WIDTH / 2,
      cardY + 82,
      t("menu.title"),
      {
        fontFamily: FONT.title,
        fontSize: "38px",
        color: NEON.gold,
        letterSpacing: 3,
      },
      NEON.gold,
    );

    this.add
      .text(CANVAS_WIDTH / 2, cardY + 128, `${t("menu.subtitle")}`, {
        fontFamily: FONT.body,
        fontSize: "16px",
        color: NEON.blue,
      })
      .setOrigin(0.5);

    const progress = getProgress();
    const editorUnlocked = progress.highestStage >= 35;

    const buttonSpecs = [
      {
        label: t("menu.start_game"),
        action: () => transitionTo(this, "GameScene", { levelId: 1, lives: 3 }),
      },
      { label: t("menu.level_select"), action: () => transitionTo(this, "LevelSelectScene") },
      {
        label: t("menu.two_player"),
        action: () => transitionTo(this, "GameScene", { levelId: 1, lives: 3, twoPlayer: true }),
      },
      {
        label: t("menu.level_editor"),
        action: () => {
          if (editorUnlocked) {
            transitionTo(this, "LevelEditorScene");
          } else {
            this.showEditorLocked();
          }
        },
      },
      {
        label: t("menu.settings"),
        action: () => transitionTo(this, "SettingsScene", { from: "MenuScene" }),
      },
    ];

    buttonSpecs.forEach((spec, index) => {
      const isEditor = index === 3;
      const isLocked = isEditor && !editorUnlocked;
      createNeonButton(this, {
        x: CANVAS_WIDTH / 2,
        y: cardY + 194 + index * 68,
        width: 286,
        height: 46,
        label: spec.label,
        borderColor: index === 0 ? NEON.gold : isLocked ? NEON.muted : NEON.orange,
        onClick: spec.action,
      });
    });

    const highScore = formatScore(getHighScore());
    this.add
      .text(CANVAS_WIDTH / 2, CANVAS_HEIGHT - 86, `${t("menu.high_score")}: ${highScore}`, {
        fontFamily: FONT.body,
        fontSize: "22px",
        color: NEON.gold,
      })
      .setOrigin(0.5);
    this.add
      .text(CANVAS_WIDTH / 2, CANVAS_HEIGHT - 48, t("menu.version"), {
        fontFamily: FONT.body,
        fontSize: "14px",
        color: NEON.muted,
      })
      .setOrigin(0.5);
  }
}
