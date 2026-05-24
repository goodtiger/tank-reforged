import { CELL_SIZE, GAME_HEIGHT, HUD_HEIGHT } from "@/core/Constants";
import { CANVAS_WIDTH } from "@/config/phaser";
import { Direction } from "@/core/Direction";
import { TileType, EnemyType, LevelData } from "@/core/Types";
import { PlayerTank, EnemyTank, Bullet, Base, Explosion } from "@/entities";
import { AISystem, AIGameState, BASE_TARGET_POSITION } from "@/systems/AISystem";
import { BulletSystem } from "@/systems/BulletSystem";
import { CollisionSystem } from "@/systems/CollisionSystem";
import { GameEvent, on, off } from "@/systems/EventBus";
import { GameStateSystem, GameState } from "@/systems/GameStateSystem";
import { InputSystem, type InputState } from "@/systems/InputSystem";
import { PowerUpSystem, type PowerUpSystemCallbacks } from "@/systems/PowerUpSystem";
import { ScoreSystem } from "@/systems/ScoreSystem";
import { SoundSystem } from "@/systems/SoundSystem";
import { TerrainRenderer } from "@/systems/TerrainRenderer";
import { WaveSystem } from "@/systems/WaveSystem";
import { loadLevelSync } from "@/levels";
import { loadLevelForStage, isSecondLoop, getSpawnIntervalMultiplier } from "@/systems/SecondLoopSystem";
import { FONT, NEON, addHudGlass, formatScore, hexToNumber, transitionTo } from "./shared";
import { t } from "@/infra/i18n/i18n";
import { useSettingsStore } from "@/store/settingsStore";
import { TouchInput } from "@/infra/input/TouchInput";
import Phaser from "phaser";

// ---------------------------------------------------------------------------
// Coordinate conversion: base (16px cells) → rendered (64px cells + HUD)
// ---------------------------------------------------------------------------

const RENDER_SCALE = 4;
const RENDERED_CELL = CELL_SIZE * RENDER_SCALE; // 64px

function baseToRenderedX(baseX: number): number {
  return baseX * RENDER_SCALE;
}

function baseToRenderedY(baseY: number): number {
  return HUD_HEIGHT + baseY * RENDER_SCALE;
}

// Scaled spawn points for enemy creation.
const RENDERED_SPAWN_POINTS = [
  { x: baseToRenderedX(8), y: baseToRenderedY(8) },     // top-left
  { x: baseToRenderedX(104), y: baseToRenderedY(8) },   // top-center
  { x: baseToRenderedX(200), y: baseToRenderedY(8) },   // top-right
];

// Scaled base target position for AI.
const RENDERED_BASE_TARGET = {
  x: baseToRenderedX(BASE_TARGET_POSITION.x),
  y: baseToRenderedY(BASE_TARGET_POSITION.y),
};

// Player 1 spawn: above-left of base (row 11, col 5 center).
const PLAYER_SPAWN_P1 = {
  x: 5 * RENDERED_CELL + RENDERED_CELL / 2,
  y: HUD_HEIGHT + 11 * RENDERED_CELL + RENDERED_CELL / 2,
};

// Player 2 spawn: above-right of base (row 11, col 7 center).
const PLAYER_SPAWN_P2 = {
  x: 7 * RENDERED_CELL + RENDERED_CELL / 2,
  y: HUD_HEIGHT + 11 * RENDERED_CELL + RENDERED_CELL / 2,
};

// ---------------------------------------------------------------------------
// Scene data passed from MenuScene / StageClearScene
// ---------------------------------------------------------------------------

interface GameSceneData {
  levelId?: number;
  lives?: number;
  score?: number;
  resuming?: boolean;
  twoPlayer?: boolean;
  editorTest?: boolean;
}

// ---------------------------------------------------------------------------
// Texture generation for entities (no pre-loaded images needed)
// ---------------------------------------------------------------------------

const generatedTextures = new Set<string>();

function ensureTankTexture(scene: Phaser.Scene, key: string, color: number): void {
  if (scene.textures.exists(key)) return;
  if (generatedTextures.has(key)) return;

  const size = CELL_SIZE * 2; // 32px
  const g = scene.add.graphics();
  g.fillStyle(color, 1);
  g.fillRoundedRect(2, 4, size - 4, size - 8, 4);
  g.fillRect(size / 2 - 2, 0, 4, 8); // turret barrel
  g.fillRect(0, 6, 4, size - 12);    // left tread
  g.fillRect(size - 4, 6, 4, size - 12); // right tread
  g.lineStyle(1, 0x000000, 0.3);
  g.strokeRoundedRect(2, 4, size - 4, size - 8, 4);
  g.generateTexture(key, size, size);
  g.destroy();
  generatedTextures.add(key);
}

function ensureBulletTexture(scene: Phaser.Scene): void {
  const key = "bullet";
  if (scene.textures.exists(key)) return;
  if (generatedTextures.has(key)) return;

  const size = 8;
  const g = scene.add.graphics();
  g.fillStyle(0xffffff, 1);
  g.fillCircle(size / 2, size / 2, size / 2);
  g.generateTexture(key, size, size);
  g.destroy();
  generatedTextures.add(key);
}

// ---------------------------------------------------------------------------
// GameScene — fully playable game with all systems integrated
// ---------------------------------------------------------------------------

export class GameScene extends Phaser.Scene {
  private levelData!: LevelData;
  private levelId = 1;
  private initialLives = 3;
  private isPaused = false;
  private isGameOver = false;
  private twoPlayer = false;
  private editorTest = false;

  // Systems
  private scoreSystem!: ScoreSystem;
  private waveSystem!: WaveSystem;
  private powerUpSystem!: PowerUpSystem;
  private aiSystem!: AISystem;
  private collisionSystem!: CollisionSystem;
  private bulletSystem!: BulletSystem;
  private soundSystem!: SoundSystem;
  private inputSystem!: InputSystem;
  private gameStateSystem!: GameStateSystem;
  private terrainRenderer!: TerrainRenderer;
  private touchInput: TouchInput | null = null;

  // Entities
  private playerTank!: PlayerTank;
  private player2Tank: PlayerTank | null = null;
  private base!: Base;
  private enemies: Map<string, EnemyTank> = new Map();
  private explosions: Explosion[] = [];

  // Fortification state (for shovel bonus)
  private fortifiedTiles: Phaser.GameObjects.GameObject[] = [];

  // HUD text objects
  private livesText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private stageText!: Phaser.GameObjects.Text;
  private enemyCountText!: Phaser.GameObjects.Text;
  private p1KillsText!: Phaser.GameObjects.Text;
  private p2KillsText: Phaser.GameObjects.Text | null = null;

  // EventBus handler references for cleanup
  private eventHandlers: Array<{ event: GameEvent; handler: (...args: unknown[]) => void }> = [];

  // Fire key tracking to prevent multi-fire (per player)
  private fireJustPressed = false;
  private p2FireJustPressed = false;

  // Visibility change handler reference
  private visibilityChangeHandler: (() => void) | null = null;

  constructor() {
    super({ key: "GameScene" });
  }

  init(data: GameSceneData): void {
    this.levelId = data.levelId ?? 1;
    this.initialLives = data.lives ?? 3;
    this.isPaused = false;
    this.isGameOver = false;
    this.twoPlayer = data.twoPlayer ?? false;
    this.editorTest = data.editorTest ?? false;
    this.enemies.clear();
    this.explosions = [];
    this.fortifiedTiles = [];
    this.fireJustPressed = false;
    this.p2FireJustPressed = false;
    this.player2Tank = null;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(NEON.background);
    this.physics.world.setBounds(0, HUD_HEIGHT, GAME_HEIGHT, GAME_HEIGHT);

    // Load level data
    if (this.editorTest) {
      const editorLevel = (window as unknown as Record<string, LevelData | undefined>).__editorTestLevel;
      if (editorLevel) {
        this.levelData = editorLevel;
      } else {
        this.levelData = loadLevelSync(this.levelId);
      }
    } else if (isSecondLoop(this.levelId)) {
      this.levelData = loadLevelForStage(this.levelId);
    } else {
      this.levelData = loadLevelSync(this.levelId);
    }

    // Initialize systems
    this.scoreSystem = new ScoreSystem(this.initialLives, this.levelId);
    const spawnMs = Math.round(
      this._calcSpawnInterval(this.levelData.difficulty) * getSpawnIntervalMultiplier(this.levelId),
    );
    this.waveSystem = new WaveSystem(this.levelData, { spawnIntervalMs: spawnMs });
    this.aiSystem = new AISystem();
    this.soundSystem = new SoundSystem();
    this.soundSystem.init();
    this.inputSystem = new InputSystem(this, this.twoPlayer);
    this.gameStateSystem = new GameStateSystem(GameState.PLAYING);
    this.gameStateSystem.setScoreSystem(this.scoreSystem);
    this.gameStateSystem.setWaveSystem(this.waveSystem);

    // Initialize touch input for mobile devices
    if (this.game.device?.input?.touch) {
      this.touchInput = new TouchInput(this);
      this.touchInput.create();
    }

    // Apply colorblind high-contrast mode
    if (useSettingsStore.getState().colorblind) {
      this.applyColorblindMode();
    }

    // Generate textures
    ensureTankTexture(this, "player-tank", 0xffcc00);
    ensureTankTexture(this, "player-tank-p2", 0x66ccff);
    ensureBulletTexture(this);

    // Render terrain
    this.terrainRenderer = new TerrainRenderer(this);
    const terrainGroups = this.terrainRenderer.render(this.levelData.grid);

    // BulletSystem and CollisionSystem
    this.bulletSystem = new BulletSystem({ scene: this });
    this.collisionSystem = new CollisionSystem(this, terrainGroups);

    // PowerUpSystem
    const powerUpCallbacks: PowerUpSystemCallbacks = {
      getAllEnemies: () => Array.from(this.enemies.values()),
      fortifyBase: (duration: number) => this.fortifyBase(duration),
    };
    this.powerUpSystem = new PowerUpSystem(this, powerUpCallbacks);

    // Create base
    this.base = new Base(this);
    this.collisionSystem.setBase(this.base);

    // Create player 1 tank
    this.playerTank = new PlayerTank(this, PLAYER_SPAWN_P1.x, PLAYER_SPAWN_P1.y, "player-tank", this.initialLives, 1);
    this.collisionSystem.addTank(this.playerTank);

    // Create player 2 tank (if two-player mode)
    if (this.twoPlayer) {
      this.player2Tank = new PlayerTank(this, PLAYER_SPAWN_P2.x, PLAYER_SPAWN_P2.y, "player-tank-p2", this.initialLives, 2);
      this.collisionSystem.addTank(this.player2Tank);
    }

    // Setup collision system
    this.collisionSystem.setupCollisions();

    // Wire EventBus listeners
    this.wireEventBus();

    // Setup tab visibility auto-pause
    this.setupVisibilityPause();

    // Create HUD
    this.createHud();

    // Start level in GameStateSystem
    this.gameStateSystem.startLevel();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
  }

  update(_time: number, delta: number): void {
    if (this.isPaused || this.isGameOver) return;

    // Clamp delta to avoid spiral of death
    const dt = Math.min(delta, 50);

    // Process input for all players
    const inputStates = this.inputSystem.updateAll();

    // Merge touch input into P1 state (mobile devices)
    if (this.touchInput) {
      const touchState = this.touchInput.update();
      const p1State = inputStates.get(1);
      if (p1State) {
        if (touchState.direction && !p1State.direction) {
          p1State.direction = touchState.direction;
        }
        if (touchState.fire) {
          p1State.fire = true;
        }
      }
    }

    // Handle pause toggle from any player
    for (const input of inputStates.values()) {
      if (input.pauseJustPressed) {
        this.isPaused = true;
        this.gameStateSystem.pause();
        this.scene.launch("SettingsScene", { from: "GameScene", level: this.levelId, score: this.scoreSystem.score });
        return;
      }
    }

    // --- Player 1 input processing ---
    const p1Input = inputStates.get(1);
    if (p1Input) {
      this.processPlayerInput(p1Input, this.playerTank, 1);
    }

    // --- Player 2 input processing (if two-player) ---
    if (this.twoPlayer && this.player2Tank) {
      const p2Input = inputStates.get(2);
      if (p2Input) {
        this.processPlayerInput(p2Input, this.player2Tank, 2);
      }
    }

    // Update player tanks (invincibility timer, friendly fire freeze, etc.)
    this.playerTank.update(dt);
    if (this.player2Tank) {
      this.player2Tank.update(dt);
    }

    // Update AI for all enemies
    const aiGameState = this.buildAIGameState();
    for (const enemy of this.enemies.values()) {
      if (!enemy.isDestroyed) {
        this.aiSystem.update(enemy, dt, aiGameState);

        // Update ice physics for enemies
        enemy.isOnIce = this.terrainRenderer.isOnIceAt(enemy.sprite.x, enemy.sprite.y);
        if (enemy.isOnIce && !enemy.isFrozen) {
          enemy.slideVelocity = Math.max(enemy.slideVelocity, 8);
          enemy.applyIcePhysics();
        } else {
          enemy.slideVelocity = 0;
        }

        enemy.update(dt);
      }
    }

    // Update bullets
    this.bulletSystem.update(dt);

    // Update bonuses
    this.powerUpSystem.update(dt);

    // Update wave spawning
    this.waveSystem.update(dt);

    // Update explosions
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      if (this.explosions[i].update(dt)) {
        this.explosions.splice(i, 1);
      }
    }

    // Update HUD
    this.updateHud();
  }

  /** Process input for a specific player tank. */
  private processPlayerInput(input: InputState, tank: PlayerTank, playerId: number): void {
    // Move player tank based on input
    if (input.direction) {
      const speed = tank.getFireLevelStats().bulletSpeed >= 4 ? 2.0 : 1.5;
      tank.move(input.direction, speed);

      // Update ice physics
      tank.isOnIce = this.terrainRenderer.isOnIceAt(tank.sprite.x, tank.sprite.y);
      if (tank.isOnIce) {
        tank.slideVelocity = Math.max(tank.slideVelocity, 8);
        tank.applyIcePhysics();
      } else {
        tank.slideVelocity = 0;
      }
    } else {
      tank.stop();
    }

    // Fire player bullet (per-player fire tracking)
    if (playerId === 1) {
      if (input.fire && !this.fireJustPressed) {
        this.fireJustPressed = true;
        this.firePlayerBullet(tank);
      }
      if (!input.fire) {
        this.fireJustPressed = false;
      }
    } else {
      if (input.fire && !this.p2FireJustPressed) {
        this.p2FireJustPressed = true;
        this.firePlayerBullet(tank);
      }
      if (!input.fire) {
        this.p2FireJustPressed = false;
      }
    }
  }

  /** Fire a bullet for the given player tank. */
  private firePlayerBullet(tank: PlayerTank): void {
    const fireResult = tank.fire();
    if (fireResult) {
      this.createBullet(fireResult.x, fireResult.y, fireResult.direction, fireResult.speed, "player", fireResult.fireLevel, tank.playerId);
      this.soundSystem.resume(); // Ensure audio context is active
    }
  }

  shutdown(): void {
    // Clean up EventBus listeners
    for (const { event, handler } of this.eventHandlers) {
      off(event, handler);
    }
    this.eventHandlers = [];

    // Remove visibility change listener
    if (this.visibilityChangeHandler) {
      document.removeEventListener("visibilitychange", this.visibilityChangeHandler);
      this.visibilityChangeHandler = null;
    }

    // Clean up systems
    this.soundSystem.destroy();
    this.touchInput?.destroy();
    this.touchInput = null;

    // Destroy all game objects
    this.enemies.forEach((enemy) => enemy.destroy());
    this.enemies.clear();
    this.playerTank.destroy();
    if (this.player2Tank) {
      this.player2Tank.destroy();
      this.player2Tank = null;
    }
    this.base.destroy();

    // Clean up explosions
    for (const explosion of this.explosions) {
      explosion.destroy();
    }
    this.explosions = [];

    // Clean up power-up system
    this.powerUpSystem.clearAllBonuses();

    // Clean up fortified tiles
    for (const tile of this.fortifiedTiles) {
      tile.destroy();
    }
    this.fortifiedTiles = [];

    this.tweens.killAll();
  }

  // ---------------------------------------------------------------------------
  // Tab visibility auto-pause
  // ---------------------------------------------------------------------------

  private setupVisibilityPause(): void {
    this.visibilityChangeHandler = () => {
      if (document.hidden && !this.isGameOver) {
        this.isPaused = true;
        this.gameStateSystem.pause();
        this.scene.pause();
      } else if (!document.hidden && this.isPaused) {
        this.isPaused = false;
        this.gameStateSystem.resume();
        this.scene.resume();
      }
    };

    document.addEventListener("visibilitychange", this.visibilityChangeHandler);
  }

  // ---------------------------------------------------------------------------
  // Colorblind high-contrast mode
  // ---------------------------------------------------------------------------

  private applyColorblindMode(): void {
    // Adjust entity colors for better distinction
    ensureTankTexture(this, "player-tank", 0xffff00);
    ensureTankTexture(this, "player-tank-p2", 0x00ffff);
    ensureTankTexture(this, "enemy-tank", 0xff0000);
  }

  // ---------------------------------------------------------------------------
  // EventBus wiring
  // ---------------------------------------------------------------------------

  private wireEventBus(): void {
    this.registerEvent(GameEvent.ENEMY_SPAWNED, (payload) => {
      this.spawnEnemy(payload as { type: EnemyType; x: number; y: number; isFlashing: boolean; spawnOrder: number });
    });

    this.registerEvent(GameEvent.ENEMY_DESTROYED, (payload) => {
      this.onEnemyDestroyed(payload as { type: EnemyType; isFlashing: boolean; x: number; y: number });
    });

    this.registerEvent(GameEvent.BONUS_COLLECTED, () => {
      this.scoreSystem.onBonusCollected();
    });

    this.registerEvent(GameEvent.BASE_HIT, () => {
      this.onBaseHit();
    });

    this.registerEvent(GameEvent.WAVE_COMPLETE, () => {
      this.onWaveComplete();
    });

    this.registerEvent(GameEvent.PLAYER_DIED, (payload) => {
      const { playerId } = payload as { playerId?: number };
      this.onPlayerDied(playerId ?? 1);
    });

    this.registerEvent(GameEvent.ENEMY_FIRED, (payload) => {
      const bulletData = payload as { x: number; y: number; direction: Direction; speed: number; fireLevel: number };
      this.createBullet(bulletData.x, bulletData.y, bulletData.direction, bulletData.speed, "enemy", bulletData.fireLevel);
    });

    this.registerEvent(GameEvent.COLLISION_BULLET_WALL, () => {
      this.soundSystem.resume();
    });

    this.registerEvent(GameEvent.GAME_OVER, () => {
      this.onGameOver();
    });

    this.registerEvent(GameEvent.GAME_RESUMED, () => {
      this.isPaused = false;
    });
  }

  private registerEvent(event: GameEvent, handler: (...args: unknown[]) => void): void {
    on(event, handler);
    this.eventHandlers.push({ event, handler });
  }

  // ---------------------------------------------------------------------------
  // Event handlers
  // ---------------------------------------------------------------------------

  private onEnemyDestroyed(payload: { type: EnemyType; isFlashing: boolean; x: number; y: number }): void {
    this.scoreSystem.onEnemyKilled(payload.type);
    this.waveSystem.onEnemyDestroyed();

    // Spawn explosion
    const explosion = new Explosion({ x: payload.x, y: payload.y, scene: this });
    explosion.play();
    this.explosions.push(explosion);

    // Spawn bonus if flashing enemy
    if (payload.isFlashing) {
      this.powerUpSystem.spawnRandomBonus();
    }
  }

  private onBaseHit(): void {
    this.gameStateSystem.onGameOver();
    this.isGameOver = true;
  }

  private onWaveComplete(): void {
    this.gameStateSystem.onLevelClear();
    const stats = this.scoreSystem;
    const totalKills = Object.values(stats.killsByType).reduce((sum, n) => sum + n, 0);

    transitionTo(this, "StageClearScene", {
      level: this.levelId,
      score: stats.score,
      kills: totalKills,
      lives: stats.getLives(),
      playerFireLevel: stats.playerFireLevel,
    });
  }

  private onPlayerDied(_playerId: number): void {
    // Shared lives: any player dying costs one shared life
    const livesRemaining = this.playerTank.loseLife();
    const isGameOver = this.scoreSystem.loseLife();

    if (isGameOver || livesRemaining <= 0) {
      this.gameStateSystem.onGameOver();
      this.isGameOver = true;
      return;
    }

    // Respawn the dead player after a delay
    const deadTank = this.playerTank.isDestroyed ? this.playerTank : (this.player2Tank?.isDestroyed ? this.player2Tank : null);
    const spawnPos = deadTank?.playerId === 2 ? PLAYER_SPAWN_P2 : PLAYER_SPAWN_P1;

    this.time.delayedCall(1500, () => {
      if (this.isGameOver || this.isPaused) return;
      if (deadTank && deadTank.isDestroyed) {
        deadTank.respawn(spawnPos.x, spawnPos.y);
      }
    });
  }

  private onGameOver(): void {
    this.isGameOver = true;
    transitionTo(this, "GameOverScene", {
      score: this.scoreSystem.score,
      level: this.levelId,
      kills: Object.values(this.scoreSystem.killsByType).reduce((sum, n) => sum + n, 0),
    });
  }

  // ---------------------------------------------------------------------------
  // Bullet creation (direct, avoids double-firing)
  // ---------------------------------------------------------------------------

  private createBullet(
    x: number,
    y: number,
    direction: Direction,
    speed: number,
    ownerType: "player" | "enemy",
    fireLevel: number,
    ownerPlayerId?: number,
  ): void {
    const bullet = new Bullet(this, x, y, direction, speed, ownerType, fireLevel);
    this.collisionSystem.addBullet(bullet);
    bullet.sprite.setData("fireLevel", fireLevel);
    bullet.sprite.setData("ownerType", ownerType);
    if (ownerPlayerId !== undefined) {
      bullet.sprite.setData("ownerPlayerId", ownerPlayerId);
    }
  }

  // ---------------------------------------------------------------------------
  // Enemy spawning (from WaveSystem)
  // ---------------------------------------------------------------------------

  private spawnEnemy(payload: { type: EnemyType; x: number; y: number; isFlashing: boolean; spawnOrder: number }): void {
    const spawnPoint = RENDERED_SPAWN_POINTS[this.waveSystem.spawnedCount % RENDERED_SPAWN_POINTS.length];
    const enemy = new EnemyTank(this, spawnPoint.x, spawnPoint.y, payload.type, "enemy-tank", payload.isFlashing);
    const enemyId = `enemy-${payload.spawnOrder}`;
    this.enemies.set(enemyId, enemy);
    this.collisionSystem.addTank(enemy);
    enemy.sprite.setData("isPlayer", false);
    enemy.sprite.setData("tankEntity", enemy);
    this.aiSystem.forget(enemy);
  }

  // ---------------------------------------------------------------------------
  // Base fortification (shovel bonus)
  // ---------------------------------------------------------------------------

  private fortifyBase(duration: number): void {
    // Replace brick tiles around base with steel
    const baseCol = 6;
    const baseRow = 11;
    const protectPositions = [
      { col: baseCol - 1, row: baseRow },
      { col: baseCol - 1, row: baseRow + 1 },
      { col: baseCol + 2, row: baseRow },
      { col: baseCol + 2, row: baseRow + 1 },
    ];

    // Draw steel walls around base visually
    const g = this.add.graphics().setDepth(7);
    for (const pos of protectPositions) {
      const x = pos.col * RENDERED_CELL;
      const y = HUD_HEIGHT + pos.row * RENDERED_CELL;
      g.fillStyle(hexToNumber(NEON.steel), 0.84);
      g.fillRect(x + 2, y + 2, RENDERED_CELL - 4, RENDERED_CELL - 4);
      g.lineStyle(2, hexToNumber(NEON.steel), 0.62);
      g.strokeRect(x + 2, y + 2, RENDERED_CELL - 4, RENDERED_CELL - 4);
    }
    this.fortifiedTiles.push(g);

    // Remove after duration
    this.time.delayedCall(duration, () => {
      for (const tile of this.fortifiedTiles) {
        tile.destroy();
      }
      this.fortifiedTiles = [];
    });
  }

  // ---------------------------------------------------------------------------
  // AI game state snapshot
  // ---------------------------------------------------------------------------

  private buildAIGameState(): AIGameState {
    // Build grid snapshot from level data
    const grid: ReadonlyArray<ReadonlyArray<TileType>> = this.levelData.grid.map((row) =>
      row.map((tile) => tile as TileType),
    );

    // Use whichever player is alive for AI targeting
    const activePlayer = !this.playerTank.isDestroyed ? this.playerTank : (this.player2Tank && !this.player2Tank.isDestroyed ? this.player2Tank : null);

    return {
      playerPosition: activePlayer
        ? { x: activePlayer.sprite.x, y: activePlayer.sprite.y }
        : null,
      basePosition: RENDERED_BASE_TARGET,
      grid,
    };
  }

  private _calcSpawnInterval(difficulty: number): number {
    return Math.max(500, 3000 - (difficulty - 1) * 80);
  }

  private createHud(): void {
    addHudGlass(this);

    // Lives
    const livesDisplay = "♥ ".repeat(Math.min(this.scoreSystem.getLives(), 5)).trim();
    this.livesText = this.add.text(26, 14, livesDisplay || "—", {
      fontFamily: FONT.body,
      fontSize: "22px",
      color: NEON.red,
    });

    // Score
    this.scoreText = this.add.text(CANVAS_WIDTH / 2 - 60, 15, `${t("hud.score")} ${formatScore(this.scoreSystem.score)}`, {
      fontFamily: FONT.body,
      fontSize: "18px",
      color: NEON.gold,
    }).setOrigin(0, 0);

    // Stage
    this.stageText = this.add.text(CANVAS_WIDTH / 2 + 20, 15, `${t("hud.stage")} ${this.levelId}`, {
      fontFamily: FONT.body,
      fontSize: "18px",
      color: NEON.blue,
    }).setOrigin(0, 0);

    // Enemy count
    const enemyTotal = this.waveSystem.totalEnemies;
    this.enemyCountText = this.add.text(CANVAS_WIDTH - 126, 15, `${t("hud.enemies")} ${String(enemyTotal).padStart(2, "0")}`, {
      fontFamily: FONT.body,
      fontSize: "18px",
      color: NEON.blue,
    }).setOrigin(0.5, 0);

    // P1 kills
    this.p1KillsText = this.add.text(CANVAS_WIDTH - 50, 40, "P1: 0", {
      fontFamily: FONT.body,
      fontSize: "14px",
      color: NEON.gold,
    }).setOrigin(1, 0);

    // P2 kills (only in two-player mode)
    if (this.twoPlayer) {
      this.p2KillsText = this.add.text(CANVAS_WIDTH - 50, 60, "P2: 0", {
        fontFamily: FONT.body,
        fontSize: "14px",
        color: NEON.blue,
      }).setOrigin(1, 0);
    }
  }

  private updateHud(): void {
    const lives = this.scoreSystem.getLives();
    this.livesText.setText("♥ ".repeat(Math.min(lives, 5)).trim() || "—");
    this.scoreText.setText(`${t("hud.score")} ${formatScore(this.scoreSystem.score)}`);
    this.stageText.setText(`${t("hud.stage")} ${this.levelId}`);

    const spawnInfo = this.waveSystem.getSpawnCount();
    this.enemyCountText.setText(`${t("hud.enemies")} ${String(spawnInfo.remaining).padStart(2, "0")}`);

    // Per-player kill counts
    this.p1KillsText.setText(`P1: ${this.playerTank.kills}`);
    if (this.p2KillsText && this.player2Tank) {
      this.p2KillsText.setText(`P2: ${this.player2Tank.kills}`);
    }
  }
}
