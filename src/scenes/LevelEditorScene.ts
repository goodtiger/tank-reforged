/**
 * LevelEditorScene — 12×13 grid level editor with toolbar.
 *
 * Features:
 * - Tool palette: brick, steel, water, grass, ice, erase (empty)
 * - Click/drag to place tiles
 * - Preview shows tank spawn points and base position
 * - Save: stores to IndexedDB
 * - Export: generates shareable code (base64 encoded level data)
 * - Import: paste code, validates, loads
 * - Play test: launches GameScene with current editor state
 * - Back button → MenuScene
 * - Unlocks after completing level 35
 */

import { CANVAS_HEIGHT, CANVAS_WIDTH, TILE_SIZE } from "@/config/phaser";
import type { LevelData } from "@/core/Types";
import { EnemyType, TileType } from "@/core/Types";
import { t } from "@/infra/i18n/i18n";
import { type CustomLevelRecord, customLevelsDB } from "@/infra/storage/IndexedDBAdapter";
import { decodeLevel, encodeLevel } from "@/systems/LevelCodec";
import Phaser from "phaser";
import {
  FONT,
  NEON,
  addBackgroundGrid,
  addFadeIn,
  addGlassPanel,
  createNeonButton,
  hexToNumber,
  transitionTo,
} from "./shared";
import { getProgress } from "./shared";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const GRID_ROWS = 12;
const GRID_COLS = 13;
const CELL_SIZE = TILE_SIZE; // 32px

// Editor layout
const EDITOR_LEFT = 32;
const EDITOR_TOP = 60;
const EDITOR_WIDTH = GRID_COLS * CELL_SIZE; // 416
const EDITOR_HEIGHT = GRID_ROWS * CELL_SIZE; // 384

// Toolbar on the right
const TOOLBAR_X = EDITOR_LEFT + EDITOR_WIDTH + 24;
const TOOLBAR_Y = 60;
const TOOL_WIDTH = 140;
const TOOL_HEIGHT = 40;
const TOOL_GAP = 8;

// Action buttons below toolbar
const ACTION_Y = TOOLBAR_Y + 7 * (TOOL_HEIGHT + TOOL_GAP) + 20;

// ---------------------------------------------------------------------------
// Tile type definitions
// ---------------------------------------------------------------------------

const TILE_TOOLS: Array<{
  type: TileType;
  color: string;
  label: string;
  labelKey: string;
}> = [
  { type: TileType.BRICK, color: NEON.brick, label: "Brick", labelKey: "level_editor.tool_brick" },
  { type: TileType.STEEL, color: NEON.steel, label: "Steel", labelKey: "level_editor.tool_steel" },
  { type: TileType.WATER, color: NEON.water, label: "Water", labelKey: "level_editor.tool_water" },
  { type: TileType.GRASS, color: NEON.grass, label: "Grass", labelKey: "level_editor.tool_grass" },
  { type: TileType.ICE, color: NEON.ice, label: "Ice", labelKey: "level_editor.tool_ice" },
  { type: TileType.EMPTY, color: "#1a1a2e", label: "Empty", labelKey: "level_editor.tool_erase" },
];

// ---------------------------------------------------------------------------
// Scene data
// ---------------------------------------------------------------------------

interface LevelEditorSceneData {
  /** If set, load an existing level into the editor. */
  loadLevel?: LevelData;
  /** If set, load a saved custom level by ID. */
  loadCustomId?: string;
}

// ---------------------------------------------------------------------------
// LevelEditorScene
// ---------------------------------------------------------------------------

export class LevelEditorScene extends Phaser.Scene {
  private grid: TileType[][] = [];
  private selectedTool: TileType = TileType.BRICK;
  private isDrawing = false;
  private cellGraphics: Phaser.GameObjects.Graphics[][] = [];
  private toolButtons: Phaser.GameObjects.Container[] = [];
  private nameText?: Phaser.GameObjects.Text;
  private levelName = "";
  private notificationText?: Phaser.GameObjects.Text;
  private notificationTimer = 0;

  constructor() {
    super({ key: "LevelEditorScene" });
  }

  create(): void {
    this.cameras.main.setBackgroundColor(NEON.background);
    addFadeIn(this);
    addBackgroundGrid(this, 0.04);

    // Check unlock
    const progress = getProgress();
    if (progress.highestStage < 35) {
      this.showLockedMessage();
      return;
    }

    this.initGrid();
    this.createEditorGrid();
    this.createToolbar();
    this.createActionButtons();
    this.createNotification();

    // Handle scene data for loading existing levels
    const data = this.scene.settings.data as LevelEditorSceneData | undefined;
    if (data?.loadLevel) {
      this.loadLevelData(data.loadLevel);
    } else if (data?.loadCustomId) {
      this.loadCustomLevel(data.loadCustomId);
    }

    if (this.levelName === "") {
      this.levelName = t("level_editor.level_name");
      if (this.nameText) this.nameText.setText(this.levelName);
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
  }

  update(_time: number, delta: number): void {
    if (this.notificationTimer > 0) {
      this.notificationTimer -= delta;
      if (this.notificationText) {
        this.notificationText.setAlpha(Math.min(1, this.notificationTimer / 500));
      }
    }
  }

  shutdown(): void {
    this.tweens.killAll();
  }

  // -----------------------------------------------------------------------
  // Locked message
  // -----------------------------------------------------------------------

  private showLockedMessage(): void {
    addGlassPanel(this, 150, 200, 532, 200, NEON.orange);

    this.add
      .text(CANVAS_WIDTH / 2, 260, t("level_editor.editor_locked"), {
        fontFamily: FONT.body,
        fontSize: "20px",
        color: NEON.gold,
      })
      .setOrigin(0.5);

    createNeonButton(this, {
      x: CANVAS_WIDTH / 2,
      y: 340,
      width: 160,
      height: 40,
      label: t("level_editor.back"),
      borderColor: NEON.orange,
      onClick: () => transitionTo(this, "MenuScene"),
    });
  }

  // -----------------------------------------------------------------------
  // Grid initialization
  // -----------------------------------------------------------------------

  private initGrid(): void {
    this.grid = Array.from({ length: GRID_ROWS }, () =>
      Array.from({ length: GRID_COLS }, () => TileType.EMPTY),
    );
  }

  private loadLevelData(level: LevelData): void {
    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        if (row < level.grid.length && col < level.grid[row].length) {
          this.grid[row][col] = level.grid[row][col] as TileType;
        }
      }
    }
    this.levelName = level.name;
    this.refreshGridDisplay();
  }

  private async loadCustomLevel(id: string): Promise<void> {
    const record = await customLevelsDB.load(id);
    if (record) {
      for (let row = 0; row < GRID_ROWS; row++) {
        for (let col = 0; col < GRID_COLS; col++) {
          if (row < record.grid.length && col < record.grid[row].length) {
            this.grid[row][col] = record.grid[row][col] as TileType;
          }
        }
      }
      this.levelName = record.name;
      this.refreshGridDisplay();
    }
  }

  // -----------------------------------------------------------------------
  // Editor grid rendering
  // -----------------------------------------------------------------------

  private createEditorGrid(): void {
    // Background panel
    addGlassPanel(
      this,
      EDITOR_LEFT - 8,
      EDITOR_TOP - 8,
      EDITOR_WIDTH + 16,
      EDITOR_HEIGHT + 16,
      NEON.blue,
    );

    // Grid cells
    for (let row = 0; row < GRID_ROWS; row++) {
      this.cellGraphics[row] = [];
      for (let col = 0; col < GRID_COLS; col++) {
        const x = EDITOR_LEFT + col * CELL_SIZE;
        const y = EDITOR_TOP + row * CELL_SIZE;

        const g = this.add.graphics();
        this.cellGraphics[row][col] = g;

        // Make interactive
        const zone = this.add.zone(x + CELL_SIZE / 2, y + CELL_SIZE / 2, CELL_SIZE, CELL_SIZE);
        zone.setInteractive({ useHandCursor: true });

        zone.on(Phaser.Input.Events.POINTER_DOWN, () => {
          this.isDrawing = true;
          this.paintCell(row, col);
        });

        zone.on(Phaser.Input.Events.POINTER_MOVE, () => {
          if (this.isDrawing) {
            this.paintCell(row, col);
          }
        });

        // Draw spawn points and base indicators
        this.drawCell(row, col, g);
      }
    }

    // Global pointer up to stop drawing
    this.input.on(Phaser.Input.Events.POINTER_UP, () => {
      this.isDrawing = false;
    });

    // Level name input (simple text display with click to edit)
    this.nameText = this.add
      .text(EDITOR_LEFT + EDITOR_WIDTH / 2, EDITOR_TOP - 32, this.levelName, {
        fontFamily: FONT.body,
        fontSize: "18px",
        color: NEON.text,
      })
      .setOrigin(0.5);

    this.nameText.setInteractive({ useHandCursor: true });
    this.nameText.on(Phaser.Input.Events.POINTER_UP, () => {
      this.promptForName();
    });
  }

  private drawCell(row: number, col: number, g: Phaser.GameObjects.Graphics): void {
    const x = col * CELL_SIZE;
    const y = row * CELL_SIZE;
    const tile = this.grid[row][col];

    g.clear();

    // Draw tile color
    const tileDef = TILE_TOOLS.find((t) => t.type === tile);
    const color = tileDef ? tileDef.color : NEON.background;
    g.fillStyle(hexToNumber(color), 0.86);
    g.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2);

    // Grid border
    g.lineStyle(1, hexToNumber(NEON.white), 0.12);
    g.strokeRect(x, y, CELL_SIZE, CELL_SIZE);

    // Spawn point indicators (top row, cols 0, 6, 12)
    if (row === 0 && (col === 0 || col === 6 || col === 12)) {
      g.lineStyle(2, hexToNumber(NEON.red), 0.6);
      g.strokeCircle(x + CELL_SIZE / 2, y + CELL_SIZE / 2, 6);
    }

    // Base indicator (row 11, cols 6-7)
    if (row === 11 && (col === 6 || col === 7)) {
      g.lineStyle(2, hexToNumber(NEON.gold), 0.8);
      g.strokeCircle(x + CELL_SIZE / 2, y + CELL_SIZE / 2, 8);
    }

    // Player spawn indicators (row 11, cols 5, 7)
    if (row === 11 && (col === 5 || col === 7)) {
      g.lineStyle(1, hexToNumber(NEON.green), 0.4);
      g.strokeRect(x + 4, y + 4, CELL_SIZE - 8, CELL_SIZE - 8);
    }
  }

  private refreshGridDisplay(): void {
    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        if (this.cellGraphics[row]?.[col]) {
          this.drawCell(row, col, this.cellGraphics[row][col]);
        }
      }
    }
    if (this.nameText) {
      this.nameText.setText(this.levelName);
    }
  }

  private paintCell(row: number, col: number): void {
    this.grid[row][col] = this.selectedTool;
    if (this.cellGraphics[row]?.[col]) {
      this.drawCell(row, col, this.cellGraphics[row][col]);
    }
  }

  // -----------------------------------------------------------------------
  // Toolbar
  // -----------------------------------------------------------------------

  private createToolbar(): void {
    // Title
    this.add
      .text(TOOLBAR_X + TOOL_WIDTH / 2, TOOLBAR_Y - 28, t("level_editor.title"), {
        fontFamily: FONT.title,
        fontSize: "18px",
        color: NEON.gold,
      })
      .setOrigin(0.5);

    // Tool buttons
    TILE_TOOLS.forEach((tool, index) => {
      const y = TOOLBAR_Y + index * (TOOL_HEIGHT + TOOL_GAP);
      const btn = this.createToolButton(TOOLBAR_X, y, TOOL_WIDTH, TOOL_HEIGHT, tool, index === 0);
      this.toolButtons.push(btn);
    });
  }

  private createToolButton(
    x: number,
    y: number,
    width: number,
    height: number,
    tool: { type: TileType; color: string; label: string; labelKey: string },
    isSelected: boolean,
  ): Phaser.GameObjects.Container {
    const container = this.add.container(x + width / 2, y + height / 2);
    const g = this.add.graphics();

    // Button background
    const borderColor = isSelected ? NEON.gold : tool.color;
    g.fillStyle(hexToNumber(NEON.panel), 0.72);
    g.fillRoundedRect(-width / 2, -height / 2, width, height, 6);
    g.lineStyle(isSelected ? 3 : 2, hexToNumber(borderColor), isSelected ? 1 : 0.6);
    g.strokeRoundedRect(-width / 2, -height / 2, width, height, 6);

    // Color swatch
    g.fillStyle(hexToNumber(tool.color), 0.9);
    g.fillRect(-width / 2 + 6, -height / 2 + 6, 16, height - 12);

    // Label
    const label = this.add
      .text(-width / 2 + 30, 0, t(tool.labelKey), {
        fontFamily: FONT.body,
        fontSize: "14px",
        color: NEON.text,
      })
      .setOrigin(0, 0.5);

    const zone = this.add.zone(0, 0, width, height);
    zone.setInteractive({ useHandCursor: true });

    zone.on(Phaser.Input.Events.POINTER_UP, () => {
      this.selectedTool = tool.type;
      this.updateToolButtons();
    });

    container.add([g, label, zone]);
    return container;
  }

  private updateToolButtons(): void {
    // Recreate toolbar buttons with updated selection
    for (const btn of this.toolButtons) {
      btn.destroy();
    }
    this.toolButtons = [];

    TILE_TOOLS.forEach((tool, index) => {
      const y = TOOLBAR_Y + index * (TOOL_HEIGHT + TOOL_GAP);
      const isSelected = this.selectedTool === tool.type;
      const btn = this.createToolButton(TOOLBAR_X, y, TOOL_WIDTH, TOOL_HEIGHT, tool, isSelected);
      this.toolButtons.push(btn);
    });
  }

  // -----------------------------------------------------------------------
  // Action buttons
  // -----------------------------------------------------------------------

  private createActionButtons(): void {
    const btnWidth = 140;
    const btnHeight = 36;

    const actions: Array<{
      labelKey: string;
      borderColor: string;
      action: () => void;
    }> = [
      { labelKey: "level_editor.save", borderColor: NEON.green, action: () => this.saveLevel() },
      { labelKey: "level_editor.play", borderColor: NEON.blue, action: () => this.playTest() },
      {
        labelKey: "level_editor.export",
        borderColor: NEON.orange,
        action: () => this.exportLevel(),
      },
      {
        labelKey: "level_editor.import",
        borderColor: NEON.purple,
        action: () => this.importLevel(),
      },
      { labelKey: "level_editor.clear", borderColor: NEON.red, action: () => this.clearGrid() },
      {
        labelKey: "level_editor.back",
        borderColor: NEON.blue,
        action: () => transitionTo(this, "MenuScene"),
      },
    ];

    actions.forEach((action, index) => {
      createNeonButton(this, {
        x: TOOLBAR_X + TOOL_WIDTH / 2,
        y: ACTION_Y + index * (btnHeight + 10),
        width: btnWidth,
        height: btnHeight,
        label: t(action.labelKey),
        borderColor: action.borderColor,
        onClick: action.action,
      });
    });
  }

  // -----------------------------------------------------------------------
  // Actions
  // -----------------------------------------------------------------------

  private async saveLevel(): Promise<void> {
    const id = `custom-${Date.now()}`;
    const record: CustomLevelRecord = {
      id,
      name: this.levelName,
      created: Date.now(),
      grid: this.grid.map((row) => [...row]),
      enemies: [
        { type: EnemyType.BASIC, count: 18 },
        { type: EnemyType.FAST, count: 2 },
      ],
      music: "default",
      difficulty: 1,
    };

    await customLevelsDB.save(record);
    this.showNotification(t("level_editor.saved"));
  }

  private playTest(): void {
    // Build a temporary level from editor state
    const levelData: LevelData = {
      id: 0,
      name: this.levelName,
      difficulty: 1,
      grid: this.grid.map((row) => [...row]),
      enemies: [
        { type: EnemyType.BASIC, count: 18 },
        { type: EnemyType.FAST, count: 2 },
      ],
      music: "default",
    };

    // Store in a global for GameScene to use
    (window as unknown as Record<string, unknown>).__editorTestLevel = levelData;

    // Transition to GameScene with flag to use editor level
    transitionTo(this, "GameScene", { levelId: 1, lives: 3, editorTest: true });
  }

  private exportLevel(): void {
    const levelData: LevelData = {
      id: 0,
      name: this.levelName,
      difficulty: 1,
      grid: this.grid.map((row) => [...row]),
      enemies: [
        { type: EnemyType.BASIC, count: 18 },
        { type: EnemyType.FAST, count: 2 },
      ],
      music: "default",
    };

    const code = encodeLevel(levelData);

    // Copy to clipboard if available
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {
        // Fallback: show in alert
        prompt(t("level_editor.export"), code);
      });
    } else {
      prompt(t("level_editor.export"), code);
    }

    this.showNotification(t("level_editor.code_copied"));
  }

  private importLevel(): void {
    const code = prompt(t("level_editor.import_prompt"), "");
    if (!code) return;

    try {
      const levelData = decodeLevel(code);
      this.loadLevelData(levelData);
      this.showNotification(t("level_editor.import_success"));
    } catch {
      this.showNotification(t("level_editor.import_failed"));
    }
  }

  private clearGrid(): void {
    this.grid = Array.from({ length: GRID_ROWS }, () =>
      Array.from({ length: GRID_COLS }, () => TileType.EMPTY),
    );
    this.refreshGridDisplay();
  }

  private promptForName(): void {
    const newName = prompt(t("level_editor.level_name_prompt"), this.levelName);
    if (newName && newName.trim().length > 0) {
      this.levelName = newName.trim();
      if (this.nameText) {
        this.nameText.setText(this.levelName);
      }
    }
  }

  // -----------------------------------------------------------------------
  // Notification
  // -----------------------------------------------------------------------

  private createNotification(): void {
    this.notificationText = this.add
      .text(CANVAS_WIDTH / 2, CANVAS_HEIGHT - 30, "", {
        fontFamily: FONT.body,
        fontSize: "16px",
        color: NEON.green,
      })
      .setOrigin(0.5)
      .setAlpha(0);
  }

  private showNotification(message: string): void {
    if (this.notificationText) {
      this.notificationText.setText(message).setAlpha(1);
      this.notificationTimer = 2000;
    }
  }
}
