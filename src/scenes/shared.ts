import { CANVAS_HEIGHT, CANVAS_WIDTH, HUD_HEIGHT, TILE_SIZE } from "@/config/phaser";
import type { EnemyCompositionSchema, LevelDataParsed } from "@/levels/schema";
import { useSettingsStore } from "@/store/settingsStore";
import Phaser from "phaser";
import type { z } from "zod";

export const NEON = {
  background: "#0a0a0f",
  panel: "#111827",
  panelDeep: "#05070c",
  text: "#e5e7eb",
  muted: "#7b8497",
  gold: "#ffcc00",
  orange: "#ff6b00",
  blue: "#00f2ff",
  green: "#33ff66",
  red: "#ff4444",
  purple: "#aa44ff",
  brick: "#d4654a",
  steel: "#4a9eff",
  water: "#1a3a5c",
  grass: "#33ff66",
  ice: "#88ccff",
  playerTwo: "#00ff88",
  white: "#ffffff",
} as const;

export const FONT = {
  title: 'Courier New, "PingFang SC", "Microsoft YaHei", "Noto Sans SC", monospace',
  body: 'Courier New, "PingFang SC", "Microsoft YaHei", "Noto Sans SC", monospace',
} as const;

export const STORAGE_KEYS = {
  highScore: "tank_reforged_highscore",
  progress: "tank_reforged_progress",
} as const;

type EnemyComposition = z.output<typeof EnemyCompositionSchema>;

type TileType = LevelDataParsed["grid"][number][number];

interface ProgressState {
  highestStage: number;
  totalScore: number;
}

interface NeonButtonOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  borderColor?: string;
  fillColor?: string;
  textColor?: string;
  onClick: () => void;
}

export function hexToNumber(color: string): number {
  return Number.parseInt(color.replace("#", ""), 16);
}

export function getHighScore(): number {
  const storedValue = window.localStorage.getItem(STORAGE_KEYS.highScore);
  const highScore = storedValue ? Number.parseInt(storedValue, 10) : 45200;

  return Number.isFinite(highScore) ? highScore : 45200;
}

export function getProgress(): ProgressState {
  const fallback = { highestStage: 8, totalScore: getHighScore() };
  const storedValue = window.localStorage.getItem(STORAGE_KEYS.progress);

  if (!storedValue) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(storedValue) as Partial<ProgressState>;
    return {
      highestStage: Math.max(1, Math.min(70, parsed.highestStage ?? fallback.highestStage)),
      totalScore: parsed.totalScore ?? fallback.totalScore,
    };
  } catch {
    return fallback;
  }
}

export function saveProgress(state: Partial<ProgressState>): void {
  try {
    const current = getProgress();
    const next = { ...current, ...state };
    window.localStorage.setItem(STORAGE_KEYS.progress, JSON.stringify(next));
  } catch {
    // Ignore localStorage errors
  }
}

export function transitionTo(scene: Phaser.Scene, target: string, data?: object): void {
  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
    scene.scene.start(target, data);
  });
  scene.cameras.main.fadeOut(300, 10, 10, 15);
}

export function addBackgroundGrid(scene: Phaser.Scene, alpha = 0.08): Phaser.GameObjects.Graphics {
  const grid = scene.add.graphics();
  grid.lineStyle(1, hexToNumber(NEON.white), alpha);

  for (let x = 0; x <= CANVAS_WIDTH; x += TILE_SIZE) {
    grid.lineBetween(x, 0, x, CANVAS_HEIGHT);
  }

  for (let y = 0; y <= CANVAS_HEIGHT; y += TILE_SIZE) {
    grid.lineBetween(0, y, CANVAS_WIDTH, y);
  }

  return grid;
}

export function addGlassPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  borderColor: string = NEON.blue,
): Phaser.GameObjects.Graphics {
  const panel = scene.add.graphics();
  panel.fillStyle(hexToNumber(NEON.panelDeep), 0.72);
  panel.fillRoundedRect(x, y, width, height, 18);
  panel.lineStyle(6, hexToNumber(borderColor), 0.12);
  panel.strokeRoundedRect(x - 4, y - 4, width + 8, height + 8, 22);
  panel.lineStyle(2, hexToNumber(borderColor), 0.86);
  panel.strokeRoundedRect(x, y, width, height, 18);
  panel.lineStyle(1, hexToNumber(NEON.white), 0.12);
  panel.strokeRoundedRect(x + 8, y + 8, width - 16, height - 16, 12);

  return panel;
}

export function addNeonText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  style: Phaser.Types.GameObjects.Text.TextStyle,
  glowColor = NEON.gold,
): Phaser.GameObjects.Text {
  const shadow = scene.add.text(x + 2, y + 2, text, {
    ...style,
    color: glowColor,
  });
  shadow.setOrigin(0.5).setAlpha(0.38);

  const foreground = scene.add.text(x, y, text, style);
  foreground.setOrigin(0.5);

  const reduceMotion = useSettingsStore.getState().reduceMotion;
  if (!reduceMotion) {
    scene.tweens.add({
      targets: shadow,
      alpha: { from: 0.18, to: 0.52 },
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  return foreground;
}

export function createNeonButton(
  scene: Phaser.Scene,
  options: NeonButtonOptions,
): Phaser.GameObjects.Container {
  const borderColor = options.borderColor ?? NEON.orange;
  const fillColor = options.fillColor ?? NEON.panel;
  const textColor = options.textColor ?? NEON.text;
  const container = scene.add.container(options.x, options.y);
  const graphic = scene.add.graphics();
  const label = scene.add.text(0, 0, options.label, {
    fontFamily: FONT.body,
    fontSize: "22px",
    color: textColor,
  });
  const hitArea = scene.add.zone(0, 0, options.width, options.height);

  const draw = (isHovering: boolean): void => {
    graphic.clear();
    graphic.fillStyle(hexToNumber(fillColor), isHovering ? 0.92 : 0.72);
    graphic.fillRoundedRect(
      -options.width / 2,
      -options.height / 2,
      options.width,
      options.height,
      8,
    );
    graphic.lineStyle(isHovering ? 6 : 3, hexToNumber(borderColor), isHovering ? 0.34 : 0.16);
    graphic.strokeRoundedRect(
      -options.width / 2 - 3,
      -options.height / 2 - 3,
      options.width + 6,
      options.height + 6,
      10,
    );
    graphic.lineStyle(2, hexToNumber(borderColor), isHovering ? 1 : 0.72);
    graphic.strokeRoundedRect(
      -options.width / 2,
      -options.height / 2,
      options.width,
      options.height,
      8,
    );

    const notch = 12;
    graphic.lineStyle(2, hexToNumber(NEON.gold), isHovering ? 0.9 : 0.28);
    graphic.lineBetween(
      -options.width / 2,
      -options.height / 2 + notch,
      -options.width / 2 + notch,
      -options.height / 2,
    );
    graphic.lineBetween(
      options.width / 2 - notch,
      options.height / 2,
      options.width / 2,
      options.height / 2 - notch,
    );
  };

  draw(false);
  label.setOrigin(0.5);
  hitArea.setInteractive({ useHandCursor: true });
  hitArea.on(Phaser.Input.Events.POINTER_OVER, () => {
    draw(true);
    const reduceMotion = useSettingsStore.getState().reduceMotion;
    if (!reduceMotion) {
      scene.tweens.add({ targets: container, scale: 1.035, duration: 120, ease: "Sine.easeOut" });
    }
  });
  hitArea.on(Phaser.Input.Events.POINTER_OUT, () => {
    draw(false);
    const reduceMotion = useSettingsStore.getState().reduceMotion;
    if (!reduceMotion) {
      scene.tweens.add({ targets: container, scale: 1, duration: 120, ease: "Sine.easeOut" });
    }
  });
  hitArea.on(Phaser.Input.Events.POINTER_UP, options.onClick);

  container.add([graphic, label, hitArea]);

  return container;
}

export function generateLevel(levelId: number): LevelDataParsed {
  const safeLevel = Math.max(1, Math.min(35, Math.floor(levelId)));
  const tileTypes: TileType[] = ["empty", "brick", "steel", "water", "grass", "ice"];
  const grid = Array.from({ length: 12 }, (_, row) =>
    Array.from({ length: 13 }, (_, col) => {
      if (row < 2 && (col === 0 || col === 6 || col === 12)) {
        return "empty";
      }

      if (row > 9 && col >= 5 && col <= 7) {
        return "empty";
      }

      const patternIndex = (row * 11 + col * 7 + safeLevel * 3) % 17;

      if (patternIndex < 7) {
        return "empty";
      }

      return tileTypes[(patternIndex + safeLevel) % tileTypes.length];
    }),
  );

  const difficulty = Math.min(4, Math.max(1, Math.ceil(safeLevel / 9)));
  const armorCount = Math.min(6, Math.floor(safeLevel / 7));
  const fastCount = Math.min(7, 2 + Math.floor(safeLevel / 6));
  const powerCount = Math.min(6, 1 + Math.floor(safeLevel / 8));
  const basicCount = Math.max(1, 20 - armorCount - fastCount - powerCount);
  const enemies: EnemyComposition[] = [
    { type: "basic", count: basicCount },
    { type: "fast", count: fastCount },
    { type: "power", count: powerCount },
    { type: "armor", count: armorCount },
  ];

  return {
    id: safeLevel,
    name: `STAGE ${safeLevel.toString().padStart(2, "0")}`,
    difficulty,
    grid,
    enemies,
    music: "neon-shell",
  };
}

export function getEnemyTotal(level: LevelDataParsed): number {
  return level.enemies.reduce((sum, enemy) => sum + enemy.count, 0);
}

export function getLevelBestScore(levelId: number): number {
  return 8200 + levelId * 1170;
}

export function formatScore(score: number): string {
  return score.toLocaleString("en-US");
}

export function addFadeIn(scene: Phaser.Scene): void {
  scene.cameras.main.fadeIn(300, 10, 10, 15);
}

export function addHudGlass(scene: Phaser.Scene): Phaser.GameObjects.Graphics {
  const hud = scene.add.graphics();
  hud.fillStyle(hexToNumber(NEON.panelDeep), 0.86);
  hud.fillRect(0, 0, CANVAS_WIDTH, HUD_HEIGHT);
  hud.fillStyle(hexToNumber(NEON.panel), 0.5);
  hud.fillRoundedRect(18, 8, 146, 32, 8);
  hud.fillRoundedRect(CANVAS_WIDTH / 2 - 122, 8, 244, 32, 8);
  hud.fillRoundedRect(CANVAS_WIDTH - 184, 8, 164, 32, 8);
  hud.lineStyle(2, hexToNumber(NEON.blue), 0.45);
  hud.lineBetween(0, HUD_HEIGHT, CANVAS_WIDTH, HUD_HEIGHT);
  hud.lineStyle(1, hexToNumber(NEON.white), 0.08);
  hud.lineBetween(0, HUD_HEIGHT - 4, CANVAS_WIDTH, HUD_HEIGHT - 4);
  hud.lineStyle(1, hexToNumber(NEON.gold), 0.32);
  hud.strokeRoundedRect(18, 8, 146, 32, 8);
  hud.lineStyle(1, hexToNumber(NEON.blue), 0.28);
  hud.strokeRoundedRect(CANVAS_WIDTH / 2 - 122, 8, 244, 32, 8);
  hud.strokeRoundedRect(CANVAS_WIDTH - 184, 8, 164, 32, 8);

  return hud;
}
