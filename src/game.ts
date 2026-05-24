import { BACKGROUND_COLOR, CANVAS_HEIGHT, CANVAS_WIDTH } from "@/config/phaser";
import {
  BootScene,
  GameOverScene,
  GameScene,
  LevelEditorScene,
  LevelSelectScene,
  MenuScene,
  SettingsScene,
  StageClearScene,
} from "@/scenes";
import Phaser from "phaser";

export const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.WEBGL,
  parent: "game-container",
  width: CANVAS_WIDTH,
  height: CANVAS_HEIGHT,
  backgroundColor: BACKGROUND_COLOR,
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: "arcade",
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scene: [
    BootScene,
    MenuScene,
    LevelSelectScene,
    LevelEditorScene,
    GameScene,
    StageClearScene,
    GameOverScene,
    SettingsScene,
  ],
};
