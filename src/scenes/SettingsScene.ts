import { CANVAS_HEIGHT, CANVAS_WIDTH } from "@/config/phaser";
import { getCurrentLocale, t } from "@/infra/i18n/i18n";
import { useSettingsStore } from "@/store/settingsStore";
import { GameEvent, emit } from "@/systems/EventBus";
import Phaser from "phaser";
import { FONT, NEON, createNeonButton, hexToNumber, transitionTo } from "./shared";

interface SettingsData {
  from?: string;
  level?: number;
  score?: number;
}

export class SettingsScene extends Phaser.Scene {
  private level = 1;

  constructor() {
    super({ key: "SettingsScene" });
  }

  init(data: SettingsData): void {
    this.level = data.level ?? 1;
  }

  create(): void {
    this.cameras.main.setBackgroundColor("#000000");
    this.renderDimmedGamePreview();
    this.renderPanel();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
  }

  shutdown(): void {
    this.tweens.killAll();
  }

  private renderDimmedGamePreview(): void {
    const dim = this.add.graphics();
    dim.fillStyle(hexToNumber(NEON.background), 0.85);
    dim.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }

  private renderPanel(): void {
    const panelWidth = Math.floor(CANVAS_WIDTH / 3);
    const panelX = CANVAS_WIDTH - panelWidth;
    const panel = this.add.graphics();
    panel.fillStyle(hexToNumber(NEON.panelDeep), 0.95);
    panel.fillRect(panelX, 0, panelWidth, CANVAS_HEIGHT);
    panel.lineStyle(4, hexToNumber(NEON.blue), 0.72);
    panel.lineBetween(panelX, 0, panelX, CANVAS_HEIGHT);
    panel.lineStyle(1, hexToNumber(NEON.white), 0.1);
    panel.lineBetween(panelX + 10, 0, panelX + 10, CANVAS_HEIGHT);

    this.add.text(panelX + 34, 48, `⏸  ${t("settings.pause")}`, {
      fontFamily: FONT.title,
      fontSize: "30px",
      color: NEON.gold,
    });

    const buttonX = panelX + panelWidth / 2;

    // Resume - stop this scene and emit resume event for GameScene
    createNeonButton(this, {
      x: buttonX,
      y: 134,
      width: 210,
      height: 44,
      label: t("settings.resume"),
      borderColor: NEON.gold,
      onClick: () => this.resumeGame(),
    });

    // Restart current level
    createNeonButton(this, {
      x: buttonX,
      y: 192,
      width: 210,
      height: 44,
      label: t("settings.restart"),
      borderColor: NEON.orange,
      onClick: () => transitionTo(this, "GameScene", { levelId: this.level, lives: 3 }),
    });

    // Return to menu
    createNeonButton(this, {
      x: buttonX,
      y: 250,
      width: 210,
      height: 44,
      label: t("settings.main_menu"),
      borderColor: NEON.blue,
      onClick: () => transitionTo(this, "MenuScene"),
    });

    this.drawDivider(panelX, 304, panelWidth);
    this.renderSettings(panelX);
    this.drawDivider(panelX, 626, panelWidth);
    this.renderControls(panelX, buttonX);
  }

  private resumeGame(): void {
    emit(GameEvent.GAME_RESUMED);
    this.scene.stop("SettingsScene");
  }

  private renderSettings(panelX: number): void {
    const settings = useSettingsStore.getState();

    this.add.text(panelX + 34, 332, t("settings.volume"), {
      fontFamily: FONT.body,
      fontSize: "18px",
      color: NEON.text,
    });
    const volumeWidth = Math.floor(210 * settings.volume);
    const slider = this.add.graphics();
    slider.fillStyle(hexToNumber(NEON.panel), 0.95);
    slider.fillRoundedRect(panelX + 34, 366, 210, 14, 7);
    slider.fillStyle(hexToNumber(NEON.gold), 0.95);
    slider.fillRoundedRect(panelX + 34, 366, volumeWidth, 14, 7);
    slider.lineStyle(2, hexToNumber(NEON.gold), 0.6);
    slider.strokeRoundedRect(panelX + 34, 366, 210, 14, 7);

    const themeLabel = settings.theme === "neon" ? t("settings.neon") : t("settings.classic");
    this.add
      .text(
        panelX + 34,
        410,
        `${t("settings.theme")}     [${settings.theme === "neon" ? "●" : "○"} ${themeLabel}]`,
        {
          fontFamily: FONT.body,
          fontSize: "15px",
          color: NEON.blue,
        },
      )
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.POINTER_UP, () => {
        useSettingsStore.getState().setTheme(settings.theme === "neon" ? "classic" : "neon");
        this.scene.restart();
      });

    this.add
      .text(
        panelX + 34,
        452,
        `${t("settings.crt")}      [${settings.crt ? "●" : "○"} ${settings.crt ? t("settings.crt_on").replace("[● ", "").replace("]", "") : t("settings.crt_off").replace("[○ ", "").replace("]", "")}]`,
        {
          fontFamily: FONT.body,
          fontSize: "15px",
          color: NEON.orange,
        },
      )
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.POINTER_UP, () => {
        useSettingsStore.getState().toggleCrt();
        this.scene.restart();
      });

    this.add
      .text(
        panelX + 34,
        494,
        `${t("settings.reduce_motion")} [${settings.reduceMotion ? "●" : "○"} ${settings.reduceMotion ? t("settings.reduce_motion_on").replace("[● ", "").replace("]", "") : t("settings.reduce_motion_off").replace("[○ ", "").replace("]", "")}]`,
        {
          fontFamily: FONT.body,
          fontSize: "15px",
          color: NEON.green,
        },
      )
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.POINTER_UP, () => {
        useSettingsStore.getState().toggleReduceMotion();
        this.scene.restart();
      });

    this.add
      .text(
        panelX + 34,
        536,
        `${t("settings.colorblind")} [${settings.colorblind ? "●" : "○"} ${settings.colorblind ? t("settings.colorblind_on").replace("[● ", "").replace("]", "") : t("settings.colorblind_off").replace("[○ ", "").replace("]", "")}]`,
        {
          fontFamily: FONT.body,
          fontSize: "15px",
          color: NEON.purple,
        },
      )
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.POINTER_UP, () => {
        useSettingsStore.getState().toggleColorblind();
        this.scene.restart();
      });

    this.add
      .text(
        panelX + 34,
        570,
        `${t("settings.gamepad")} [${settings.gamepadEnabled ? "●" : "○"} ${settings.gamepadEnabled ? t("settings.gamepad_on").replace("[● ", "").replace("]", "") : t("settings.gamepad_off").replace("[○ ", "").replace("]", "")}]`,
        {
          fontFamily: FONT.body,
          fontSize: "15px",
          color: NEON.blue,
        },
      )
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.POINTER_UP, () => {
        useSettingsStore.getState().toggleGamepadEnabled();
        this.scene.restart();
      });

    const langLabel =
      getCurrentLocale() === "zh" ? t("settings.language_zh") : t("settings.language_en");
    this.add
      .text(
        panelX + 34,
        600,
        `${t("settings.language")}     [${getCurrentLocale() === "zh" ? "●" : "○"} ${langLabel}]`,
        {
          fontFamily: FONT.body,
          fontSize: "15px",
          color: NEON.purple,
        },
      )
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.POINTER_UP, () => {
        useSettingsStore.getState().setLanguage(getCurrentLocale() === "zh" ? "en" : "zh");
        this.scene.restart();
      });
  }

  private renderControls(panelX: number, buttonX: number): void {
    this.add.text(panelX + 34, 720, t("settings.controls"), {
      fontFamily: FONT.title,
      fontSize: "20px",
      color: NEON.gold,
    });
    this.add.text(
      panelX + 34,
      762,
      `${t("settings.move")}: WASD / ${t("settings.move")}\n${t("settings.fire")}: J / Space\n${t("settings.pause_key")}: P / Escape`,
      {
        fontFamily: FONT.body,
        fontSize: "15px",
        color: NEON.text,
        lineSpacing: 9,
      },
    );
    createNeonButton(this, {
      x: buttonX,
      y: 854,
      width: 210,
      height: 38,
      label: t("settings.remap"),
      borderColor: NEON.orange,
      onClick: () => undefined,
    });
  }

  private drawDivider(panelX: number, y: number, panelWidth: number): void {
    const divider = this.add.graphics();
    divider.lineStyle(1, hexToNumber(NEON.blue), 0.46);
    divider.lineBetween(panelX + 24, y, panelX + panelWidth - 24, y);
    divider.lineStyle(4, hexToNumber(NEON.blue), 0.08);
    divider.lineBetween(panelX + 24, y + 3, panelX + panelWidth - 24, y + 3);
  }
}
