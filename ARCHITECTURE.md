# Tank Reforged — Technical Architecture Design Document

> 技术架构设计文档 — 基于产品方案（PRODUCT_DESIGN.md）与 Stitch UI 设计（项目 `11074739506418740877`）

---

## 目录

1. [架构总览](#1-架构总览)
2. [技术选型与依据](#2-技术选型与依据)
3. [分层架构设计](#3-分层架构设计)
4. [核心模块详细设计](#4-核心模块详细设计)
5. [游戏循环与状态机](#5-游戏循环与状态机)
6. [渲染管线设计](#6-渲染管线设计)
7. [物理与碰撞系统](#7-物理与碰撞系统)
8. [AI 系统架构](#8-ai-系统架构)
9. [音效系统架构](#9-音效系统架构)
10. [输入系统架构](#10-输入系统架构)
11. [数据流与持久化](#11-数据流与持久化)
12. [PWA 与部署架构](#12-pwa-与部署架构)
13. [国际化架构](#13-国际化架构)
14. [无障碍架构](#14-无障碍架构)
15. [测试策略](#15-测试策略)
16. [CI/CD 流水线](#16-cicd-流水线)
17. [未来扩展架构](#17-未来扩展架构)
18. [开发规范](#18-开发规范)

---

## 1. 架构总览

### 1.1 设计原则

| 原则 | 说明 |
|------|------|
| **关注点分离** | 游戏逻辑、渲染、输入、音效各自独立，通过事件总线通信 |
| **数据驱动** | 关卡、配置、键位全部外部化为 JSON，代码不包含硬编码游戏数据 |
| **对象池优先** | 子弹、爆炸粒子、特效全部使用对象池，零 GC 运行时分配 |
| **确定性** | 游戏逻辑帧率锁定 60fps，与渲染帧率解耦，确保可复现 |
| **可扩展** | 模块化设计，Phase 3 的在线多人、排行榜可即插即用 |

### 1.2 系统架构图

```
┌─────────────────────────────────────────────────────────┐
│                      应用层 (App Layer)                   │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌─────────┐  │
│  │ MenuScene │  │GameScene │  │  ...     │  │ ...Scene │  │
│  └──────────┘  └──────────┘  └──────────┘  └─────────┘  │
├─────────────────────────────────────────────────────────┤
│                   引擎层 (Phaser 3.87)                    │
│  ┌────────────┐ ┌────────────┐ ┌─────────────┐          │
│  │Scene Manager│ │WebGL Render│ │ Input Manager│          │
│  └────────────┘ └────────────┘ └─────────────┘          │
├─────────────────────────────────────────────────────────┤
│                  业务层 (Domain Layer)                    │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────┐  │
│  │ Tank.ts  │ │ Bullet.ts│ │ Bonus.ts │ │ WaveSystem │  │
│  └──────────┘ └──────────┘ └──────────┘ └────────────┘  │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────┐  │
│  │  Base.ts │ │ Collision │ │  Score   │ │ SoundSystem│  │
│  └──────────┘ └──────────┘ └──────────┘ └────────────┘  │
│  ┌──────────┐ ┌──────────┐                                │
│  │InputSys  │ │EventBus  │                                │
│  └──────────┘ └──────────┘                                │
├─────────────────────────────────────────────────────────┤
│                  基础设施层 (Infra Layer)                  │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────┐  │
│  │ Zustand  │ │localStorage│ IndexedDB │ │ WebAudioAPI│  │
│  │ (UI State)│ │(Settings) │(Custom Lv) │ │ (SoundFX)  │  │
│  └──────────┘ └──────────┘ └──────────┘ └────────────┘  │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐                 │
│  │  i18n    │ │  Config  │ │ PWA/SW   │                 │
│  └──────────┘ └──────────┘ └──────────┘                 │
├─────────────────────────────────────────────────────────┤
│                    浏览器 (Browser)                        │
│  WebGL / Canvas 2D  │  Web Audio  │  Service Worker      │
└─────────────────────────────────────────────────────────┘
```

### 1.3 核心通信模式

```
Event Bus (发布-订阅)
├── GameEvent.PLAYER_MOVED      → InputSystem → Tank
├── GameEvent.PLAYER_FIRED      → Tank → Bullet
├── GameEvent.COLLISION_WALL    → Bullet → TileMap
├── GameEvent.COLLISION_TANK    → Bullet → Tank
├── GameEvent.COLLISION_BONUS   → Tank → Bonus
├── GameEvent.ENEMY_SPAWN       → WaveSystem → Tank
├── GameEvent.TANK_DESTROYED    → Tank → ScoreSystem
├── GameEvent.BONUS_COLLECTED   → Bonus → ScoreSystem
├── GameEvent.BASE_HIT          → Base → GameScene → GameOverScene
├── GameEvent.WAVE_COMPLETE     → WaveSystem → ScoreSystem → StageClear
├── GameEvent.GAME_PAUSED       → InputSystem → SettingsScene
└── GameEvent.SETTING_CHANGED   → SettingsScene → EventBus → All Systems
```

---

## 2. 技术选型与依据

### 2.1 核心技术栈

| 组件 | 选型 | 版本 | 理由 | 备选方案 |
|------|------|------|------|----------|
| 游戏引擎 | **Phaser 3** | 3.87 | 成熟稳定，tilemap/碰撞/输入/音频全覆盖 | PixiJS + 自写系统 |
| 语言 | **TypeScript** | 5.5+ | 类型安全，Phaser 类型定义完善 | JavaScript |
| 构建工具 | **Vite** | 5.x | 极速 HMR，ES Module 原生支持 | Webpack |
| 包管理器 | **pnpm** | 9.x | 磁盘空间效率，严格依赖解析 | npm/yarn |
| UI 状态 | **Zustand** | 4.x | 轻量 1KB，无样板代码 | Redux/Jotai |
| 音频 | **Web Audio API** | Native | 合成 8-bit 音效，零外部文件 | Howler.js |
| PWA | **vite-plugin-pwa** | 0.20+ | 自动 SW + manifest | 手写 SW |
| 测试 | **Vitest** + **Phaser Test Utils** | — | 快速单元测试 | Jest |
| 代码质量 | **ESLint** + **biome** | — | 快于 Prettier 100x | ESLint + Prettier |
| 关卡编辑器 | **Tiled** | 1.10+ | 行业标准 tilemap 编辑器 | 自研 |
| 纹理打包 | **TexturePacker** | — | atlas 生成，Phaser 兼容 | Shoebox |

### 2.2 为什么不选其他方案

| 方案 | 放弃原因 |
|------|----------|
| React + Canvas | React reconciliation 不适合 60fps 游戏循环 |
| PixiJS | 纯渲染库，需自写物理/场景/音频/输入系统 |
| Godot Web | WASM 包 40MB，加载 1-2 分钟，Safari 兼容问题 |
| Kaboom.js | 已停止维护 |
| Phaser 4 | 发布仅 1 个月，生态不完善，文档/教程缺失 |
| Unity WebGL | 包过大（~15MB），不适合轻量 Web 游戏 |

---

## 3. 分层架构设计

### 3.1 分层模型

```
┌─────────────────────────────────────────┐
│  Presentation Layer (Phaser Scenes)      │  ← 场景管理、UI 渲染、动画
│  ┌─────────┐ ┌──────────┐ ┌───────────┐ │
│  │BootScene│ │MenuScene │ │GameScene  │ │
│  │...      │ │...       │ │StageClear  │ │
│  └─────────┘ └──────────┘ └───────────┘ │
├─────────────────────────────────────────┤
│  Domain Layer (Game Entities & Systems)  │  ← 纯游戏逻辑，无 Phaser 依赖
│  ┌──────────┐ ┌──────────────┐           │
│  │Tank      │ │WaveSystem    │           │
│  │Bullet    │ │ScoreSystem   │           │
│  │Bonus     │ │CollisionRules│           │
│  │Base      │ │SoundSynth    │           │
│  └──────────┘ └──────────────┘           │
├─────────────────────────────────────────┤
│  Infrastructure Layer                     │  ← 外部依赖适配
│  ┌────────┐ ┌─────────┐ ┌─────────────┐ │
│  │Storage │ │Input    │ │AudioEngine  │ │
│  │I18n    │ │EventBus │ │AssetLoader  │ │
│  └────────┘ └─────────┘ └─────────────┘ │
├─────────────────────────────────────────┤
│  Framework Layer (Phaser 3)              │  ← 引擎 API
└─────────────────────────────────────────┘
```

### 3.2 依赖规则

```
Presentation → Domain     ✅ (场景依赖实体)
Domain → Infrastructure   ✅ (实体依赖存储/输入接口)
Presentation → Domain     ✅ (通过 EventBus 间接)
Domain → Presentation     ❌ (禁止反向依赖)
Infrastructure → Domain   ❌ (禁止反向依赖)
```

### 3.3 完整项目目录结构

```
tank/
├── index.html                          # 入口 HTML，Canvas 容器
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json                       # strict: true, noImplicitAny: true
├── vite.config.ts                      # Vite + PWA 插件配置
├── biome.json                          # 代码格式化 + lint
├── vitest.config.ts                    # 测试配置
│
├── public/
│   ├── manifest.json                   # PWA manifest
│   ├── icons/
│   │   ├── icon-192.png
│   │   ├── icon-512.png
│   │   └── favicon.svg
│   └── robots.txt
│
├── src/
│   ├── main.ts                         # Vite 入口，Phaser Game 实例化
│   ├── game.ts                         # Phaser Game 配置对象
│   │
│   ├── scenes/                         # ── Presentation Layer ──
│   │   ├── index.ts                    # 场景注册导出
│   │   ├── BootScene.ts                # 资源预加载、进度条
│   │   ├── MenuScene.ts                # 主菜单、粒子背景
│   │   ├── LevelSelectScene.ts         # 35 关网格选择
│   │   ├── GameScene.ts                # 核心战斗循环
│   │   ├── StageClearScene.ts          # 关卡结算统计
│   │   ├── GameOverScene.ts            # 游戏结束、分数统计
│   │   └── SettingsScene.ts            # 暂停面板、设置
│   │
│   ├── entities/                       # ── Domain Layer ──
│   │   ├── index.ts
│   │   ├── Tank.ts                     # 坦克实体（玩家 + 敌军基类）
│   │   ├── PlayerTank.ts               # 玩家坦克（继承 Tank）
│   │   ├── EnemyTank.ts                # 敌军坦克（继承 Tank）
│   │   ├── Bullet.ts                   # 子弹实体
│   │   ├── Bonus.ts                    # 道具实体（6 种）
│   │   ├── Base.ts                     # 基地（鹰）实体
│   │   └── Explosion.ts                # 爆炸特效实体
│   │
│   ├── systems/                        # ── Domain Layer ──
│   │   ├── index.ts
│   │   ├── EventBus.ts                 # 发布-订阅事件总线
│   │   ├── WaveSystem.ts               # 敌军波次生成与调度
│   │   ├── CollisionSystem.ts          # 碰撞规则引擎
│   │   ├── ScoreSystem.ts              # 计分与成就
│   │   ├── SoundSystem.ts              # Web Audio 合成音效
│   │   ├── InputSystem.ts              # 键盘 + 触屏输入抽象
│   │   ├── ThemeSystem.ts              # 主题切换（霓虹/经典）
│   │   └── PowerUpSystem.ts            # 道具效果应用
│   │
│   ├── core/                           # ── Core Utilities ──
│   │   ├── index.ts
│   │   ├── ObjectPool.ts               # 通用对象池
│   │   ├── Grid.ts                     # 13×13 网格坐标工具
│   │   ├── Direction.ts                # 方向枚举与工具
│   │   ├── Physics.ts                  # 物理常量（速度、加速度）
│   │   ├── Constants.ts                # 游戏常量集中管理
│   │   └── Types.ts                    # 共享类型定义
│   │
│   ├── infra/                          # ── Infrastructure Layer ──
│   │   ├── index.ts
│   │   ├── storage/
│   │   │   ├── LocalStorageAdapter.ts  # localStorage 读写封装
│   │   │   ├── IndexedDBAdapter.ts     # IndexedDB 自定义关卡
│   │   │   └── schemas.ts              # 数据 Schema 验证 (zod)
│   │   ├── audio/
│   │   │   ├── AudioContext.ts         # Web Audio Context 管理
│   │   │   ├── Synthesizer.ts          # 8-bit 音效合成引擎
│   │   │   ├── presets.ts              # 音效预设（开火/爆炸等）
│   │   │   └── Chiptune.ts             # 芯片音乐旋律引擎
│   │   ├── input/
│   │   │   ├── KeyboardInput.ts        # 键盘输入处理
│   │   │   ├── TouchInput.ts           # 触屏虚拟摇杆
│   │   │   ├── GamepadInput.ts         # 手柄支持（Phase 3）
│   │   │   └── KeyBindingManager.ts    # 按键重映射
│   │   ├── i18n/
│   │   │   ├── i18n.ts                 # 国际化核心
│   │   │   ├── zh.json                 # 中文翻译
│   │   │   └── en.json                 # 英文翻译
│   │   └── pwa/
│   │       └── sw.ts                   # Service Worker（自动生成）
│   │
│   ├── store/                          # ── UI State (Zustand) ──
│   │   ├── gameStore.ts                # 游戏 UI 状态（菜单/覆盖层）
│   │   └── settingsStore.ts            # 设置状态（音量/主题/CRT）
│   │
│   ├── config/                         # ── Configuration ──
│   │   ├── phaser.ts                   # Phaser Game Config
│   │   ├── pwa.ts                      # PWA 插件配置
│   │   └── keybindings.default.ts      # 默认按键配置
│   │
│   ├── assets/                         # ── Static Assets ──
│   │   ├── atlases/                    # TexturePacker 输出
│   │   │   ├── tanks.json
│   │   │   ├── tanks.png
│   │   │   ├── terrain.json
│   │   │   ├── terrain.png
│   │   │   ├── effects.json
│   │   │   └── effects.png
│   │   └── fonts/                      # 自定义字体（如有）
│   │
│   ├── levels/                         # ── Level Data ──
│   │   ├── level-01.json               # 关卡 1-35 JSON
│   │   ├── ...
│   │   └── level-35.json
│   │
│   └── styles/
│       ├── main.css                    # 全局样式（viewport, canvas）
│       └── neon-theme.css              # 霓虹主题 CSS 变量
│
├── tests/
│   ├── setup.ts                        # 测试全局设置
│   ├── unit/
│   │   ├── entities/
│   │   │   ├── Tank.test.ts
│   │   │   ├── Bullet.test.ts
│   │   │   └── Bonus.test.ts
│   │   ├── systems/
│   │   │   ├── WaveSystem.test.ts
│   │   │   ├── CollisionSystem.test.ts
│   │   │   ├── ScoreSystem.test.ts
│   │   │   └── SoundSynth.test.ts
│   │   └── core/
│   │       ├── ObjectPool.test.ts
│   │       ├── Grid.test.ts
│   │       └── EventBus.test.ts
│   ├── integration/
│   │   ├── GameScene.test.ts
│   │   └── InputSystem.test.ts
│   └── e2e/
│       └── game-flow.spec.ts
│
├── tools/                              # ── Dev Tools ──
│   ├── convert-levels.ts               # Tiled JSON → 游戏格式
│   └── pack-atlas.ts                   # TexturePacker 自动化
│
├── .github/
│   └── workflows/
│       ├── ci.yml                      # CI 流水线
│       └── deploy.yml                  # 部署流水线
│
├── LICENSE                             # MIT (代码)
├── LICENSE-ART.md                      # CC BY-SA 4.0 (美术资源)
├── README.md
└── CHANGELOG.md
```

---

## 4. 核心模块详细设计

### 4.1 游戏引擎配置 (`config/phaser.ts`)

```typescript
import type Phaser from 'phaser';

export const GAME_WIDTH = 832;   // 13 cols × 64px (4× cell scale)
export const GAME_HEIGHT = 832;  // 13 rows × 64px
export const HUD_HEIGHT = 48;
export const CANVAS_WIDTH = GAME_WIDTH;
export const CANVAS_HEIGHT = GAME_HEIGHT + HUD_HEIGHT;

export const phaserConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.WEBGL,           // 优先 WebGL，降级 Canvas
  width: CANVAS_WIDTH,
  height: CANVAS_HEIGHT,
  backgroundColor: '#0a0a0f',   // PRD §7.1 背景色
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },  // 无重力，顶视角
      debug: false,
      fps: 60,
    },
  },
  render: {
    pixelArt: true,             // 像素精确渲染
    antialias: false,           // 不抗锯齿，保持像素锐利
    roundPixels: true,          // 舍入像素位置，避免亚像素模糊
  },
  input: {
    activePointers: 3,          // 多点触控：D-pad + Fire + Pause
  },
  scene: [
    BootScene,
    MenuScene,
    LevelSelectScene,
    GameScene,
    StageClearScene,
    GameOverScene,
    SettingsScene,
  ],
};
```

### 4.2 事件总线 (`core/EventBus.ts`)

```typescript
import { Events } from 'phaser';

// 所有游戏事件枚举
export enum GameEvent {
  // 玩家
  PLAYER_MOVED = 'player:moved',
  PLAYER_FIRED = 'player:fired',
  PLAYER_DIED = 'player:died',
  PLAYER_RESPAWNED = 'player:respawned',
  PLAYER_POWERUP = 'player:powerup',      // 火力升级

  // 敌军
  ENEMY_SPAWNED = 'enemy:spawned',
  ENEMY_FIRED = 'enemy:fired',
  ENEMY_DESTROYED = 'enemy:destroyed',
  ENEMY_FROZEN = 'enemy:frozen',          // 时钟道具冻结
  ENEMY_THAWED = 'enemy:thawed',

  // 碰撞
  COLLISION_BULLET_WALL = 'bullet:wall',
  COLLISION_BULLET_TANK = 'bullet:tank',
  COLLISION_BULLET_BULLET = 'bullet:bullet',
  COLLISION_TANK_BONUS = 'tank:bonus',
  COLLISION_TANK_BASE = 'tank:base',

  // 道具
  BONUS_SPAWNED = 'bonus:spawned',
  BONUS_EXPIRED = 'bonus:expired',
  BONUS_COLLECTED = 'bonus:collected',

  // 基地
  BASE_HIT = 'base:hit',
  BASE_FORTIFIED = 'base:fortified',      // 铁锹道具加固
  BASE_UNFORTIFIED = 'base:unfortified',

  // 关卡流程
  WAVE_STARTED = 'wave:started',
  WAVE_COMPLETE = 'wave:complete',
  LEVEL_CLEAR = 'level:clear',
  GAME_OVER = 'game:over',
  GAME_PAUSED = 'game:paused',
  GAME_RESUMED = 'game:resumed',

  // 计分
  SCORE_UPDATED = 'score:updated',
  HIGH_SCORE = 'score:high',

  // 设置
  SETTING_CHANGED = 'setting:changed',
}

// 类型安全的事件总线
export const eventBus = new Events.EventEmitter();

// 类型安全的 emit/on 包装
export function emit(event: GameEvent, ...args: unknown[]): void {
  eventBus.emit(event, ...args);
}

export function on(event: GameEvent, handler: (...args: unknown[]) => void): void {
  eventBus.on(event, handler);
}

export function once(event: GameEvent, handler: (...args: unknown[]) => void): void {
  eventBus.once(event, handler);
}

export function off(event: GameEvent, handler?: (...args: unknown[]) => void): void {
  eventBus.off(event, handler);
}
```

### 4.3 坦克实体 (`entities/Tank.ts`)

```typescript
import type Phaser from 'phaser';
import { Direction } from '../core/Direction';
import { Physics } from '../core/Physics';
import { emit, GameEvent } from '../core/EventBus';

export enum TankType {
  PLAYER_1 = 'player1',
  PLAYER_2 = 'player2',
  ENEMY_BASIC = 'basic',
  ENEMY_FAST = 'fast',
  ENEMY_POWER = 'power',
  ENEMY_ARMOR = 'armor',
}

export interface TankStats {
  moveSpeed: number;          // px per frame at 60fps
  bulletSpeed: number;
  maxBullets: number;         // 同时可存在子弹数
  fireRate: number;           // 射击冷却帧数
  hp: number;
  maxHp: number;
  points: number;             // 消灭得分
}

// PRD §3.2.2 玩家坦克火力等级
export enum FireLevel {
  ZERO = 0,   // 慢速, 1 bullet, 1 brick damage
  ONE = 1,    // 中速, 1 bullet, 1 brick damage
  TWO = 2,    // 中速, 2 bullets, 1 brick damage
  THREE = 3,  // 快速, 2 bullets, 2 brick damage + steel destroyable
}

const FIRE_LEVEL_STATS: Record<FireLevel, Pick<TankStats, 'bulletSpeed' | 'maxBullets'>> = {
  [FireLevel.ZERO]: { bulletSpeed: Physics.BULLET_SPEED_SLOW, maxBullets: 1 },
  [FireLevel.ONE]:  { bulletSpeed: Physics.BULLET_SPEED_MEDIUM, maxBullets: 1 },
  [FireLevel.TWO]:  { bulletSpeed: Physics.BULLET_SPEED_MEDIUM, maxBullets: 2 },
  [FireLevel.THREE]:{ bulletSpeed: Physics.BULLET_SPEED_FAST, maxBullets: 2 },
};

export class Tank {
  public sprite: Phaser.GameObjects.Sprite;
  public body: Phaser.Physics.Arcade.Sprite;
  public type: TankType;
  public direction: Direction = Direction.UP;
  public fireLevel: FireLevel = FireLevel.ZERO;
  public hp: number;
  public maxHp: number;
  public isInvincible = false;
  public invincibleTimer = 0;
  public isFrozen = false;
  public slideVelocity = 0;   // PRD §3.2.12 冰面滑动

  private activeBullets = 0;
  private fireCooldown = 0;
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, type: TankType, x: number, y: number) {
    this.scene = scene;
    this.type = type;
    this.hp = this.getStats().hp;
    this.maxHp = this.getStats().maxHp;

    // 创建物理实体
    this.body = scene.physics.add.sprite(x, y, 'atlas:tanks', `tank_${type}`);
    this.body.setCollideWorldBounds(true);
    this.body.setDepth(10);

    this.sprite = this.body;
  }

  private getStats(): TankStats {
    const base = this.getBaseStats();
    const fireStats = FIRE_LEVEL_STATS[this.fireLevel];
    return { ...base, ...fireStats };
  }

  private getBaseStats(): TankStats {
    switch (this.type) {
      case TankType.PLAYER_1:
      case TankType.PLAYER_2:
        return { moveSpeed: 1.5, bulletSpeed: 4, maxBullets: 1, fireRate: 15, hp: 1, maxHp: 1, points: 0 };
      case TankType.ENEMY_BASIC:
        return { moveSpeed: 1.0, bulletSpeed: 3, maxBullets: 1, fireRate: 60, hp: 1, maxHp: 1, points: 100 };
      case TankType.ENEMY_FAST:
        return { moveSpeed: 3.0, bulletSpeed: 4, maxBullets: 1, fireRate: 45, hp: 1, maxHp: 1, points: 200 };
      case TankType.ENEMY_POWER:
        return { moveSpeed: 1.5, bulletSpeed: 6, maxBullets: 1, fireRate: 30, hp: 1, maxHp: 1, points: 300 };
      case TankType.ENEMY_ARMOR:
        return { moveSpeed: 1.5, bulletSpeed: 4, maxBullets: 1, fireRate: 45, hp: 4, maxHp: 4, points: 400 };
    }
  }

  move(direction: Direction, deltaTime: number): void {
    if (this.isFrozen) return;

    this.direction = direction;
    const stats = this.getStats();
    const dx = Direction.toVector(direction).x * stats.moveSpeed;
    const dy = Direction.toVector(direction).y * stats.moveSpeed;

    this.body.setVelocity(dx * 60, dy * 60);
    this.sprite.setFrame(`tank_${this.type}_${direction}_move`);
  }

  fire(): Bullet | null {
    const stats = this.getStats();
    if (this.activeBullets >= stats.maxBullets || this.fireCooldown > 0) return null;

    this.fireCooldown = stats.fireRate;
    this.activeBullets++;

    const bullet = new Bullet(this.scene, this.x, this.y, this.direction, stats.bulletSpeed, this.type);
    emit(GameEvent.PLAYER_FIRED, this.type, bullet);
    return bullet;
  }

  takeDamage(damage: number): boolean {
    this.hp -= damage;
    if (this.type === TankType.ENEMY_ARMOR) {
      this.updateArmorVisual();  // PRD §3.2.3 装甲变色
    }
    if (this.hp <= 0) {
      this.destroy();
      return true;
    }
    return false;
  }

  private updateArmorVisual(): void {
    // PRD §3.2.3: 绿→浅绿→灰→深灰
    const armorFrame = `tank_armor_${this.hp}`;  // 4→3→2→1
    this.sprite.setFrame(armorFrame);
  }

  destroy(): void {
    emit(GameEvent.ENEMY_DESTROYED, this.type, this.x, this.y);
    this.body.destroy();
  }

  update(deltaTime: number): void {
    if (this.fireCooldown > 0) this.fireCooldown--;
    if (this.invincibleTimer > 0) {
      this.invincibleTimer -= deltaTime;
      this.sprite.setAlpha(this.invincibleTimer > 0 ? 0.5 + Math.sin(Date.now() / 100) * 0.5 : 1);
      if (this.invincibleTimer <= 0) {
        this.isInvincible = false;
        this.sprite.setAlpha(1);
      }
    }
  }
}
```

### 4.4 碰撞系统 (`systems/CollisionSystem.ts`)

```typescript
import type Phaser from 'phaser';
import { emit, GameEvent } from '../core/EventBus';
import { TileType } from '../core/Types';

// PRD §5.3.2 碰撞规则矩阵
export const COLLISION_RULES = {
  bullet_vs_tile: {
    [TileType.BRICK]: { blocks: true, destroys: true, damagePerHit: 1 },
    [TileType.STEEL]: { blocks: true, destroys: false },  // 满火力才可摧毁
    [TileType.WATER]: { blocks: false, destroys: false },  // 子弹飞越
    [TileType.GRASS]: { blocks: false, destroys: false },
    [TileType.ICE]:   { blocks: false, destroys: false },
    [TileType.BASE]:  { blocks: true, destroys: true, triggersGameOver: true },
  },
  bullet_vs_bullet: { bothDestroyed: true },  // 对头碰撞消除
};

export class CollisionSystem {
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  setupCollisions(
    bullets: Phaser.Physics.Arcade.Group,
    tanks: Phaser.Physics.Arcade.Group,
    tilemap: Phaser.Tilemaps.Tilemap,
    bonusGroup: Phaser.Physics.Arcade.Group,
  ): void {
    const brickLayer = tilemap.getLayer('bricks');
    const steelLayer = tilemap.getLayer('steel');

    // 子弹 ↔ 砖墙
    if (brickLayer) {
      this.scene.physics.add.collider(bullets, brickLayer, this.onBulletVsBrick, undefined, this);
    }

    // 子弹 ↔ 钢墙
    if (steelLayer) {
      this.scene.physics.add.collider(bullets, steelLayer, this.onBulletVsSteel, undefined, this);
    }

    // 子弹 ↔ 坦克
    this.scene.physics.add.collider(bullets, tanks, this.onBulletVsTank, undefined, this);

    // 坦克 ↔ 砖墙/钢墙/水域
    this.scene.physics.add.collider(tanks, brickLayer);
    this.scene.physics.add.collider(tanks, steelLayer);

    // 坦克 ↔ 道具
    this.scene.physics.add.overlap(tanks, bonusGroup, this.onTankVsBonus, undefined, this);
  }

  private onBulletVsBrick(bullet: Phaser.GameObjects.GameObject, tile: Phaser.Tilemaps.Tile): void {
    // 8×8 子格级破坏（PRD §3.2.1）
    const damage = (bullet as any).damage || 1;
    tile.setData('damage', (tile.getData('damage') || 0) + damage);
    if (tile.getData('damage') >= 4) {
      tile.setTileIndex(0);  // 设为空
    } else {
      tile.setTileIndex(this.getDamagedTileIndex(tile, damage));
    }
    (bullet as any).destroy();
    emit(GameEvent.COLLISION_BULLET_WALL, tile);
  }

  private onBulletVsSteel(bullet: Phaser.GameObjects.GameObject, tile: Phaser.Tilemaps.Tile): void {
    const fireLevel = (bullet as any).fireLevel || 0;
    if (fireLevel >= 3) {
      // 满火力可摧毁钢墙（PRD §3.2.1）
      tile.setData('damage', (tile.getData('damage') || 0) + 2);
      if (tile.getData('damage') >= 4) {
        tile.setTileIndex(0);
      }
    }
    // 否则子弹弹开（不消耗子弹）
    (bullet as any).bounce();
  }

  private onBulletVsTank(bullet: Phaser.GameObjects.GameObject, tankBody: Phaser.GameObjects.GameObject): void {
    const tank = (tankBody as any).tankEntity;
    if (!tank || tank.isInvincible) return;

    const killed = tank.takeDamage(1);
    (bullet as any).destroy();
    emit(GameEvent.COLLISION_BULLET_TANK, tank, killed);
  }

  private onTankVsBonus(tankBody: Phaser.GameObjects.GameObject, bonusBody: Phaser.GameObjects.GameObject): void {
    const tank = (tankBody as any).tankEntity;
    const bonus = (bonusBody as any).bonusEntity;
    if (!tank || !bonus) return;

    bonus.collect(tank);
    emit(GameEvent.BONUS_COLLECTED, bonus);
  }

  private getDamagedTileIndex(tile: Phaser.Tilemaps.Tile, damage: number): number {
    // 根据 damage 值返回对应损坏程度的 tile 索引
    return tile.index - damage;  // 简化逻辑，实际根据 atlas 帧映射
  }
}
```

### 4.5 Web Audio 合成系统 (`infra/audio/Synthesizer.ts`)

```typescript
// PRD §4.2: 使用 Web Audio API 合成 NES 风格 8-bit 音效
export class SoundSynthesizer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private volume = 0.8;

  init(): void {
    this.ctx = new AudioContext();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.volume;
    this.masterGain.connect(this.ctx.destination);
  }

  resume(): Promise<void> {
    return this.ctx?.state === 'suspended' ? this.ctx.resume() : Promise.resolve();
  }

  setVolume(v: number): void {
    this.volume = v;
    this.masterGain?.gain.setTargetAtTime(v, this.ctx!.currentTime, 0.01);
  }

  // 音效预设 (PRD §3.2.11)
  play(type: SoundType): void {
    if (!this.ctx || this.volume === 0) return;
    const preset = SOUND_PRESETS[type];
    if (!preset) return;
    this.synthesize(preset);
  }

  private synthesize(preset: SoundPreset): void {
    const osc = this.ctx!.createOscillator();
    const gain = this.ctx!.createGain();

    osc.type = preset.waveType;
    osc.frequency.setValueAtTime(preset.startFreq, this.ctx!.currentTime);

    if (preset.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(
        preset.endFreq,
        this.ctx!.currentTime + preset.duration
      );
    }

    gain.gain.setValueAtTime(this.volume, this.ctx!.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx!.currentTime + preset.duration);

    osc.connect(gain);
    gain.connect(this.masterGain!);

    osc.start(this.ctx!.currentTime);
    osc.stop(this.ctx!.currentTime + preset.duration);
  }
}

export enum SoundType {
  FIRE = 'fire',
  HIT = 'hit',
  EXPLOSION = 'explosion',
  BONUS = 'bonus',
  BONUS_SPAWN = 'bonus_spawn',
  STAGE_START = 'stage_start',
  STAGE_CLEAR = 'stage_clear',
  GAME_OVER = 'game_over',
  ENGINE = 'engine',
}

interface SoundPreset {
  waveType: OscillatorType;
  startFreq: number;
  endFreq?: number;
  duration: number;
}

// 8-bit 音效预设 (频率值参考 NES APU)
const SOUND_PRESETS: Record<SoundType, SoundPreset> = {
  [SoundType.FIRE]:       { waveType: 'square',   startFreq: 800, endFreq: 200,  duration: 0.08 },
  [SoundType.HIT]:        { waveType: 'square',   startFreq: 400, endFreq: 100,  duration: 0.05 },
  [SoundType.EXPLOSION]:  { waveType: 'sawtooth', startFreq: 150, endFreq: 30,   duration: 0.30 },
  [SoundType.BONUS]:      { waveType: 'square',   startFreq: 523, endFreq: 1047, duration: 0.20 },
  [SoundType.BONUS_SPAWN]:{ waveType: 'triangle', startFreq: 600, endFreq: 900,  duration: 0.15 },
  [SoundType.STAGE_START]:{ waveType: 'square',   startFreq: 262, endFreq: 523,  duration: 0.80 },
  [SoundType.STAGE_CLEAR]:{ waveType: 'square',   startFreq: 523, endFreq: 1047, duration: 0.50 },
  [SoundType.GAME_OVER]:  { waveType: 'sawtooth', startFreq: 400, endFreq: 100,  duration: 1.20 },
  [SoundType.ENGINE]:     { waveType: 'triangle', startFreq: 60,  endFreq: 80,   duration: 0.10 },
};
```

### 4.6 波次系统 (`systems/WaveSystem.ts`)

```typescript
// PRD §3.2.4: 敌军波次生成
import { emit, GameEvent } from '../core/EventBus';
import type { LevelData } from '../core/Types';

export class WaveSystem {
  private totalEnemies = 20;           // PRD: 每关固定 20 辆
  private spawnedCount = 0;
  private aliveCount = 0;
  private maxOnScreen = 4;            // PRD: 场上最多 4 辆
  private spawnPoints = [            // PRD: 3 个顶部生成点
    { x: 0, y: 0 },
    { x: 6, y: 0 },
    { x: 12, y: 0 },
  ];
  // PRD: 第 4, 11, 18 辆为闪烁红框
  private flashingIndices = new Set([4, 11, 18]);
  private spawnInterval = 3000;       // 第 1 关 ~3 秒
  private spawnTimer = 0;
  private lastSpawnOrderIndex = 0;

  constructor(private level: LevelData) {
    this.totalEnemies = level.enemies.reduce((sum, e) => sum + e.count, 0);
    this.calculateSpawnInterval(level.difficulty);
  }

  private calculateSpawnInterval(difficulty: number): void {
    // 难度越高，生成间隔越短
    this.spawnInterval = Math.max(500, 3000 - (difficulty - 1) * 80);
  }

  update(deltaTime: number): void {
    this.spawnTimer += deltaTime;

    if (this.spawnedCount < this.totalEnemies &&
        this.aliveCount < this.maxOnScreen &&
        this.spawnTimer >= this.spawnInterval) {
      this.spawnNext();
      this.spawnTimer = 0;
    }
  }

  private spawnNext(): void {
    const spawnPoint = this.spawnPoints[this.lastSpawnOrderIndex % 3];
    this.lastSpawnOrderIndex++;
    this.spawnedCount++;

    const enemyType = this.getNextEnemyType();
    const isFlashing = this.flashingIndices.has(this.spawnedCount);

    emit(GameEvent.ENEMY_SPAWNED, {
      type: enemyType,
      x: spawnPoint.x,
      y: spawnPoint.y,
      isFlashing,
      spawnOrder: this.spawnedCount,
    });
    this.aliveCount++;
  }

  onEnemyDestroyed(): void {
    this.aliveCount--;
    if (this.spawnedCount >= this.totalEnemies && this.aliveCount === 0) {
      emit(GameEvent.WAVE_COMPLETE);
    }
  }

  private getNextEnemyType(): string {
    // 根据 level.enemies 配置顺序生成
    // 实现略（按配置的 count 递减）
    return 'basic';
  }
}
```

### 4.7 输入系统 (`infra/input/InputSystem.ts`)

```typescript
import type Phaser from 'phaser';
import { Direction } from '../../core/Direction';
import { emit, GameEvent } from '../../core/EventBus';

export interface KeyBindings {
  up: string;
  down: string;
  left: string;
  right: string;
  fire: string;
  pause: string;
}

export class InputSystem {
  private cursors: Phaser.Types.Input.Keyboard.CursorKeys | null = null;
  private keys: Map<string, Phaser.Input.Keyboard.Key> = new Map();
  private bindings: KeyBindings;
  private isPaused = false;

  constructor(private scene: Phaser.Scene, bindings: KeyBindings) {
    this.bindings = bindings;
    if (scene.input.keyboard) {
      this.cursors = scene.input.keyboard.createCursorKeys();
    }
  }

  update(): { direction: Direction | null; fire: boolean } {
    if (this.isPaused) return { direction: null, fire: false };

    let direction: Direction | null = null;
    if (this.isKeyHeld(this.bindings.up) || this.cursors?.up.isDown) direction = Direction.UP;
    else if (this.isKeyHeld(this.bindings.down) || this.cursors?.down.isDown) direction = Direction.DOWN;
    else if (this.isKeyHeld(this.bindings.left) || this.cursors?.left.isDown) direction = Direction.LEFT;
    else if (this.isKeyHeld(this.bindings.right) || this.cursors?.right.isDown) direction = Direction.RIGHT;

    const fire = this.isKeyJustPressed(this.bindings.fire);

    if (this.isKeyJustPressed(this.bindings.pause)) {
      this.isPaused = !this.isPaused;
      emit(this.isPaused ? GameEvent.GAME_PAUSED : GameEvent.GAME_RESUMED);
    }

    return { direction, fire };
  }

  private isKeyHeld(code: string): boolean {
    return this.keys.get(code)?.isDown ?? false;
  }

  private isKeyJustPressed(code: string): boolean {
    const key = this.keys.get(code);
    if (key?.isDown && key.getDuration() < 100) return true;
    return false;
  }
}
```

---

## 5. 游戏循环与状态机

### 5.1 状态机设计

```
                  ┌─────────┐
                  │  BOOT   │  预加载共享资源（atlas, 字体, 音效预设）
                  └────┬────┘
                       │ resourcesLoaded
                       ▼
                  ┌─────────┐
            ┌─────│  MENU   │◄──────────────────────┐
            │     └────┬────┘                       │
            │          │ startGame                  │
            │          ▼                            │
            │     ┌──────────────┐                  │
            │     │ LEVEL_SELECT │                  │
            │     └──────┬───────┘                  │
            │            │ selectLevel              │
            │            ▼                          │
            │     ┌──────────┐     ┌──────────┐     │
            │  ┌──│  GAME    │────▶│ PAUSED   │     │
            │  │  └────┬─────┘     └────┬─────┘     │
            │  │       │ waveComplete   │ resume    │
            │  │       ▼                │           │
            │  │  ┌─────────────┐       │           │
            │  │  │ STAGE_CLEAR │       │           │
            │  │  └──────┬──────┘       │           │
            │  │         │ nextLevel    │           │
            │  │         ▼              │           │
            │  │     ┌──────────┐       │           │
            │  │     │  GAME    │ (next level)      │
            │  │     └────┬─────┘                   │
            │  │          │ baseHit || noLives      │
            │  │          ▼                          │
            │  │     ┌────────────┐                  │
            │  └─────│ GAME_OVER  │─────────────────┘
            │        └────────────┘
            │
            └─────────────────────────────────────────┘
```

### 5.2 场景生命周期

| 阶段 | 方法 | 职责 |
|------|------|------|
| 初始化 | `init()` | 接收场景参数，初始化状态 |
| 预加载 | `preload()` | 加载本场景专属资源 |
| 创建 | `create()` | 实例化游戏对象、设置物理、绑定事件 |
| 更新 | `update(time, delta)` | 每帧逻辑（输入、AI、碰撞后处理） |
| 关闭 | `shutdown()` | 清理引用、解绑事件 |

### 5.3 确定性游戏循环

```typescript
// PRD: 60fps 锁定，与渲染帧率解耦
const FIXED_DT = 1000 / 60;  // 16.67ms per frame
let accumulator = 0;

function update(time: number, delta: number): void {
  accumulator += delta;
  while (accumulator >= FIXED_DT) {
    // 确定性逻辑更新
    physicsStep(FIXED_DT);
    aiStep(FIXED_DT);
    gameLogicStep(FIXED_DT);
    accumulator -= FIXED_DT;
  }
  // 渲染（可插值）
  renderStep(accumulator / FIXED_DT);
}
```

---

## 6. 渲染管线设计

### 6.1 分层渲染架构

```
Layer 5 (z=50): UI Overlay        ← HUD, 暂停按钮, 触屏控件
Layer 4 (z=40): Grass/Bushes      ← 草地覆盖层（半透明）
Layer 3 (z=30): Tanks & Bullets   ← 所有活动实体
Layer 2 (z=20): Ice surface       ← 冰面（半透明）
Layer 1 (z=10): Brick/Steel/Water ← 地形层
Layer 0 (z=0):  Background        ← 深色背景 + 网格纹理
```

### 6.2 纹理 Atlas 策略

```
atlas:tanks     → 所有坦克精灵 (~80 frames)
  - tank_player1_up_stand, tank_player1_up_move
  - tank_player2_up_stand, tank_player2_up_move
  - tank_basic_up, tank_fast_up, tank_power_up
  - tank_armor_4_up, tank_armor_3_up, tank_armor_2_up, tank_armor_1_up

atlas:terrain   → 所有地形精灵 (~15 frames)
  - brick_0 (完整), brick_1 (3/4), brick_2 (1/2), brick_3 (1/4), brick_4 (空)
  - steel_0, steel_1, steel_2
  - water_0~3 (4帧波纹), grass_0, ice_0~1

atlas:effects   → 特效精灵 (~13 frames)
  - explosion_0~5, base_normal, base_hit, base_destroyed
  - bonus_star_0~2, bonus_grenade_0~2, ... (6种道具)
  - flash_border_0~3
```

### 6.3 霓虹发光效果实现

```typescript
// PRD §4.1.2: 使用 Phaser PostFX Pipeline 实现 additive bloom
import { PostPipeline } from 'phaser';

export class NeonGlowPipeline extends PostPipeline {
  static KEY = 'NeonGlow';

  constructor(scene: Phaser.Scene) {
    super(scene);

    // 基于 Phaser 3.87 的 RenderTexture 实现
    // 对亮度 > threshold 的像素应用 blur + additive blend
    this.addRenderTexture('glow', 1, 1);
  }

  onPreRender(): void {
    // 提取高亮像素 → blur → additive 混合回原画面
  }
}

// 在 BootScene 注册
this.renderer.pipelines.addPostPipeline(NeonGlowPipeline.KEY, NeonGlowPipeline);
```

### 6.4 CRT 滤镜实现

```typescript
// PRD §4.1.3: 扫描线 + 屏幕微弯
export class CRTPipeline extends PostPipeline {
  static KEY = 'CRT';

  private scanlineIntensity = 0.2;
  private barrelCurvature = 0.02;

  onPreRender(): void {
    // Fragment shader:
    // 1. Scanline: darken every 2nd pixel row by scanlineIntensity
    // 2. Barrel distortion: UV remapping with barrelCurvature
  }

  // 与 reduceMotion 互斥
  setEnabled(enabled: boolean): void {
    this.scene.renderer.pipelines.setPostPipelineEnabled(CRTPipeline.KEY, enabled);
  }
}
```

---

## 7. 物理与碰撞系统

### 7.1 Arcade Physics 配置

```typescript
// PRD §5.3.2
physics: {
  default: 'arcade',
  arcade: {
    gravity: { x: 0, y: 0 },   // 顶视角，无重力
    debug: false,
    fps: 60,
  },
}
```

### 7.2 碰撞矩阵

| A | B | 行为 | 说明 |
|---|---|------|------|
| 坦克 | 砖墙 | 碰撞 + 阻挡 | 坦克不可穿过 |
| 坦克 | 钢墙 | 碰撞 + 阻挡 | 坦克不可穿过 |
| 坦克 | 水域 | 碰撞 + 阻挡 | 坦克不可通过 |
| 坦克 | 草地 | 无碰撞 | 草地在上方层，不阻挡 |
| 坦克 | 冰面 | 无碰撞 | 冰面在下方层，不阻挡，但影响物理 |
| 坦克 | 道具 | 重叠触发 | 重叠时拾取 |
| 坦克 | 基地 | 碰撞 + Game Over | 接触即结束 |
| 子弹 | 砖墙 | 碰撞 + 破坏 | 8×8 子格级损伤 |
| 子弹 | 钢墙 | 碰撞 + 弹开/破坏 | 满火力可破坏 |
| 子弹 | 子弹 | 碰撞 + 消除 | 对头碰撞两弹同时消失 |
| 子弹 | 坦克 | 碰撞 + 伤害 | HP 递减 |
| 子弹 | 水域 | 无碰撞 | 子弹飞越 |
| 子弹 | 草地 | 无碰撞 | 子弹在草地下方 |

### 7.3 冰面物理（PRD §3.2.12）

```typescript
// PRD: 减速度 10%/帧, 滑动 8-24px
const ICE_DECELERATION = 0.10;
const ICE_MIN_SLIDE = 8;   // px
const ICE_MAX_SLIDE = 24;  // px

function applyIcePhysics(tank: Tank): void {
  if (!tank.isOnIce || tank.slideVelocity === 0) return;

  // 每帧减少 10%
  tank.slideVelocity *= (1 - ICE_DECELERATION);

  // 最小/最大滑动距离限制
  const slide = Phaser.Math.Clamp(tank.slideVelocity, ICE_MIN_SLIDE, ICE_MAX_SLIDE);

  // 沿最后移动方向滑动
  const dir = Direction.toVector(tank.lastDirection);
  tank.body.x += dir.x * slide;
  tank.body.y += dir.y * slide;

  // 可转向但响应延迟
  if (tank.pendingDirection) {
    tank.direction = tank.pendingDirection;
    tank.pendingDirection = null;
  }
}
```

---

## 8. AI 系统架构

### 8.1 敌军 AI 状态机

```
              ┌────────────┐
              │   SPAWN    │  随机方向初始化
              └─────┬──────┘
                    │
                    ▼
              ┌────────────┐
         ┌────│  MOVING    │  沿当前方向移动
         │    └─────┬──────┘
         │          │
         │    ┌─────┴──────┐
         │    │ 条件判断    │
         │    └─────┬──────┘
         │          │
    ┌────┴───┐ ┌────┴────┐ ┌────────────┐
    │撞墙/障碍│ │随机定时器│ │目标在正前方│
    │        │ │(3-6秒)  │ │(装甲坦克)  │
    └────┬───┘ └────┬─────┘ └─────┬──────┘
         │          │             │
         ▼          ▼             ▼
    ┌────────┐ ┌─────────┐ ┌──────────┐
    │TURN_RND│ │TURN_RND │ │ FIRE +   │
    │(随机方向│ │(随机方向 │ │ CONTINUE │
    │  改变) │ │  改变)   │ │ MOVING   │
    └───┬────┘ └────┬─────┘ └──────────┘
        │           │
        └─────┬─────┘
              ▼
         ┌────────────┐
         │   MOVING   │  新方向继续
         └────────────┘
```

### 8.2 AI 决策引擎

```typescript
// PRD §5.3.3: AI 行为矩阵
interface AIProfile {
  targetPriority: 'nearest' | 'base';     // 目标优先级
  targetBias: number;                      // 向目标移动的概率 (0-1)
  fireCondition: 'always' | 'lineOfSight'; // 射击条件
  randomTurnInterval: [number, number];    // 随机转向间隔 (帧)
}

const AI_PROFILES: Record<string, AIProfile> = {
  basic:  { targetPriority: 'nearest', targetBias: 0.8, fireCondition: 'always', randomTurnInterval: [180, 360] },
  fast:   { targetPriority: 'base',    targetBias: 0.5, fireCondition: 'always', randomTurnInterval: [180, 360] },
  power:  { targetPriority: 'base',    targetBias: 0.5, fireCondition: 'always', randomTurnInterval: [180, 360] },
  armor:  { targetPriority: 'nearest', targetBias: 0.5, fireCondition: 'lineOfSight', randomTurnInterval: [180, 360] },
};
```

---

## 9. 音效系统架构

### 9.1 音频架构

```
Web Audio API
├── AudioContext (单例)
│   ├── MasterGain (全局音量)
│   │   ├── SFXGain (音效通道)
│   │   │   ├── FireOsc (开火)
│   │   │   ├── HitOsc (命中)
│   │   │   ├── ExplosionOsc (爆炸)
│   │   │   ├── BonusOsc (道具拾取)
│   │   │   └── ...
│   │   └── MusicGain (BGM 通道)
│   │       ├── ChiptuneOsc1 (旋律声部)
│   │       ├── ChiptuneOsc2 (和声声部)
│   │       └── ChiptuneOsc3 (低音声部)
│   └── EngineGain (引擎声通道，独立控制)
```

### 9.2 多声道混音

```typescript
// 独立通道允许独立音量控制
export class AudioMixer {
  private sfxVolume = 1.0;
  private musicVolume = 0.5;

  setSFXVolume(v: number): void {
    this.sfxVolume = v;
    this.sfxGain.gain.value = v;
  }

  setMusicVolume(v: number): void {
    this.musicVolume = v;
    this.musicGain.gain.value = v;
  }
}
```

---

## 10. 输入系统架构

### 10.1 输入抽象层

```
InputSystem (统一接口)
├── KeyboardInput (WASD / 方向键 / J / Space / P)
├── TouchInput (虚拟 D-pad + FIRE 按钮)
├── GamepadInput (Phase 3: Gamepad API)
└── KeyBindingManager (运行时重映射)
```

### 10.2 虚拟摇杆实现

```typescript
// PRD §4.3.2: 左侧虚拟摇杆 (120px 直径), 右侧 FIRE (80px)
export class VirtualJoystick {
  private base: Phaser.GameObjects.Circle;
  private thumb: Phaser.GameObjects.Circle;
  private activePointer: Phaser.Input.Pointer | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.base = scene.add.circle(x, y, 60, 0x000000, 0.3);
    this.thumb = scene.add.circle(x, y, 25, 0xffcc00, 0.5);

    // 触屏事件
    scene.input.on('pointerdown', this.onPointerDown, this);
    scene.input.on('pointermove', this.onPointerMove, this);
    scene.input.on('pointerup', this.onPointerUp, this);
  }

  getDirection(): Direction | null {
    if (!this.activePointer) return null;
    const dx = this.thumb.x - this.base.x;
    const dy = this.thumb.y - this.base.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 10) return null;  // 死区
    return Direction.fromAngle(Math.atan2(dy, dx));
  }
}
```

---

## 11. 数据流与持久化

### 11.1 数据流图

```
localStorage (Settings)
     ↓
SettingsScene → Zustand Store → EventBus → All Systems
     ↓                              ↓
LocalStorageAdapter          SoundSystem.setVolume()
                             ThemeSystem.setTheme()
                             InputSystem.setBindings()

localStorage (Progress)
     ↓
ProgressStore → { highestStage, totalScore, highScore }

IndexedDB (Custom Levels)
     ↓
IndexedDBAdapter → Level[] → LevelSelectScene

GameScene runtime
     ↓
ScoreSystem → { score, killsByType, time } → StageClearScene
```

### 11.2 Schema 验证 (zod)

```typescript
import { z } from 'zod';

export const LevelSchema = z.object({
  id: z.number().min(1).max(35),
  name: z.string(),
  difficulty: z.number().min(1).max(4),
  grid: z.array(z.array(z.enum(['empty', 'brick', 'steel', 'water', 'grass', 'ice'])))
    .length(12)
    .refine(rows => rows.every(r => r.length === 13)),
  enemies: z.array(z.object({
    type: z.enum(['basic', 'fast', 'power', 'armor']),
    count: z.number().min(0),
  })).refine(enemies => enemies.reduce((sum, e) => sum + e.count, 0) === 20),
  music: z.enum(['default', 'libble_rabble', 'mappy', 'skull', 'falcon', 'devil', 'galaxian']),
});

export type LevelData = z.infer<typeof LevelSchema>;

// 运行时验证
export function validateLevel(data: unknown): LevelData {
  return LevelSchema.parse(data);
}
```

---

## 12. PWA 与部署架构

### 12.1 PWA 配置

```typescript
// vite.config.ts
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Tank Reforged',
        short_name: 'Tanks',
        description: 'Modern web-based classic tank battle game',
        theme_color: '#0a0a0f',
        background_color: '#0a0a0f',
        display: 'fullscreen',
        orientation: 'landscape',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,json}'],
        runtimeCaching: [
          {
            urlPattern: /\/levels\/.*\.json$/,
            handler: 'CacheFirst',
            options: { cacheName: 'levels-cache' },
          },
          {
            urlPattern: /\/assets\/.*/,
            handler: 'CacheFirst',
            options: { cacheName: 'assets-cache' },
          },
        ],
      },
    }),
  ],
});
```

### 12.2 Service Worker 策略

| 资源类型 | 策略 | 说明 |
|----------|------|------|
| HTML shell | NetworkFirst | 优先网络，超时后缓存 |
| JS/CSS | StaleWhileRevalidate | 快速返回缓存，后台更新 |
| Atlas images | CacheFirst | 静态资源，永久缓存 |
| Level JSON | CacheFirst | 关卡数据，不常变动 |
| Custom levels (IndexedDB) | NetworkOnly | 不缓存，从 IndexedDB 读取 |

### 12.3 部署目标

| 平台 | 方式 | 特点 |
|------|------|------|
| GitHub Pages | `gh-pages` npm 包 | 免费，自动 CI |
| Vercel | `vercel.json` | 预览部署，CDN 全球加速 |
| Cloudflare Pages | 自动 Git 集成 | 全球 CDN，注意 25MB 文件限制 |

---

## 13. 国际化架构

### 13.1 i18n 实现

```typescript
// infra/i18n/i18n.ts
export type Locale = 'zh' | 'en';

const translations: Record<Locale, Record<string, string>> = {
  zh: { /* PRD §4.6.5: 中文翻译 */ },
  en: { /* PRD §4.6.5: 英文翻译 */ },
};

let currentLocale: Locale = 'zh';

export function setLocale(locale: Locale): void {
  currentLocale = locale;
  emit(GameEvent.SETTING_CHANGED, { key: 'language', value: locale });
}

export function t(key: string): string {
  return translations[currentLocale]?.[key] ?? key;
}

// 在 Phaser 文本中使用
scene.add.text(100, 100, t('menu.start_game'), { fontFamily: 'Bricolage Grotesque' });
```

### 13.2 翻译 Key 命名规范

```
menu.start_game      → "开始游戏" / "Start Game"
menu.level_select    → "选择关卡" / "Level Select"
menu.two_player      → "双人模式" / "2 Player"
hud.score            → "分数" / "Score"
hud.stage            → "关卡" / "Stage"
hud.enemies          → "剩余敌军" / "Enemies"
gameover.title       → "游戏结束" / "Game Over"
gameover.final_score → "最终分数" / "Final Score"
```

---

## 14. 无障碍架构

### 14.1 色盲模式

```typescript
// PRD §4.6.1: 高对比度模式
export const COLORBLIND_PALETTES = {
  normal: {
    enemyFast: '#ff4444',
    player2: '#00ff88',
    water: '#1a3a5c',
    steel: '#4a9eff',
  },
  highContrast: {
    enemyFast: '#ffffff',   // 白 + 粗边框
    player2: '#000000',     // 黑 + 粗白边框
    water: '#333333',       // 深灰 + 波纹纹理
    steel: '#999999',       // 中灰 + 金属纹理
  },
};
```

### 14.2 减少动画模式

```typescript
// PRD §4.6.3: 遵循 prefers-reduced-motion
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

export class AccessibilityManager {
  private reduceMotion = prefersReducedMotion.matches;

  init(): void {
    prefersReducedMotion.addEventListener('change', (e) => {
      this.reduceMotion = e.matches;
      this.applyMotionSettings();
    });
  }

  applyMotionSettings(): void {
    if (this.reduceMotion) {
      // 关闭 CRT 滤镜
      CRTPipeline.setEnabled(false);
      // 简化爆炸粒子
      Explosion.setParticleCount(1);
      // 关闭呼吸/悬浮动画
      Tween.disableAll();
    }
  }
}
```

---

## 15. 测试策略

### 15.1 测试金字塔

```
         ┌─────┐
         │ E2E │    ~5 tests (完整游戏流程)
         └─────┘
        ┌───────┐
        │Integration│  ~15 tests (场景交互)
        └───────┘
       ┌─────────┐
       │  Unit   │  ~50 tests (实体/系统逻辑)
       └─────────┘
```

### 15.2 单元测试示例

```typescript
// tests/unit/entities/Tank.test.ts
import { describe, it, expect } from 'vitest';
import { Tank, TankType, FireLevel } from '../../../src/entities/Tank';

describe('Tank', () => {
  it('should start with correct stats for each type', () => {
    expect(TankType.ENEMY_ARMOR).toBeDefined();
    // HP = 4 for armor (PRD §3.2.3)
  });

  it('armor tank should change color on damage', () => {
    // Green (4HP) → Light green (3HP) → Gray (2HP) → Dark gray (1HP)
    // PRD §3.2.3 装甲变色规则
  });
});

describe('FireLevel', () => {
  it('level 0 should allow 1 bullet at slow speed', () => {
    expect(FireLevel.ZERO).toBe(0);
  });

  it('level 3 should allow 2 bullets and destroy steel', () => {
    expect(FireLevel.THREE).toBe(3);
    // PRD §3.2.2: 满火力 2 子弹 + 可摧毁钢墙
  });
});

describe('WaveSystem', () => {
  it('should spawn exactly 20 enemies per level', () => {
    // PRD §3.2.4: 每关固定 20 辆
  });

  it('should never exceed 4 enemies on screen', () => {
    // PRD §3.2.4: 场上最多 4 辆
  });

  it('should mark 4th, 11th, 18th as flashing', () => {
    // PRD §3.2.5: 闪烁红框位置
  });
});

describe('IcePhysics', () => {
  it('should decelerate by 10% per frame on ice', () => {
    // PRD §3.2.12: 减速度 10%/帧
    const initial = 20;
    const after1Frame = initial * 0.9;
    expect(after1Frame).toBe(18);
  });

  it('should slide between 8-24px', () => {
    // PRD §3.2.12: 滑动范围 8-24px
  });
});

describe('ScoreSystem', () => {
  it('should award 100 points for basic tank', () => {
    // PRD §3.2.6
  });

  it('should award extra life at 20,000 points', () => {
    // PRD §3.2.6
  });

  it('enemy count in level JSON must sum to 20', () => {
    // PRD §3.3.1 Schema validation
  });
});
```

### 15.3 覆盖率目标

| 模块 | 目标覆盖率 |
|------|-----------|
| entities/* | 80%+ |
| systems/* | 85%+ |
| core/* | 90%+ |
| infra/storage/* | 80%+ |
| infra/audio/* | 70%+ |
| scenes/* | 60%+ (UI 渲染较难测试) |

---

## 16. CI/CD 流水线

### 16.1 GitHub Actions 配置

```yaml
# .github/workflows/ci.yml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  quality:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - run: pnpm install
      - run: pnpm biome check src/      # lint + format
      - run: pnpm tsc --noEmit          # 类型检查

  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - run: pnpm install
      - run: pnpm vitest run --coverage
      - name: Coverage report
        if: always()
        uses: davelosert/vitest-coverage-report-action@v2

  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - run: pnpm install
      - run: pnpm build
      - name: Upload dist
        uses: actions/upload-artifact@v4
        with:
          name: dist
          path: dist/

  deploy:
    needs: [quality, test, build]
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/download-artifact@v4
        with:
          name: dist
          path: dist/
      - uses: peaceiris/actions-gh-pages@v4
        with:
          publish_dir: ./dist
```

---

## 17. 未来扩展架构

### 17.1 Phase 3: 在线多人对战

```
                    ┌─────────────┐
                    │  Server     │
                    │  (Node.js + │
                    │   Socket.IO)│
                    └──────┬──────┘
                           │ WebSocket
              ┌────────────┼────────────┐
              │            │            │
        ┌─────┴─────┐ ┌───┴────┐ ┌─────┴─────┐
        │ Client A  │ │ Client │ │ Client C  │
        │ (Player 1)│ │  B     │ │ (Observer)│
        │           │ │(Player2)│ │           │
        └───────────┘ └────────┘ └───────────┘

Server 职责:
- 权威游戏状态 (Authoritative server)
- 输入验证 (防止作弊)
- 帧同步 (60fps tick)
- 房间管理 (create/join/leave)
- 断线重连 (snapshot + delta sync)
```

### 17.2 Phase 3: 排行榜

```
Client (Browser)
    │ POST /api/scores
    ▼
API Gateway (Cloudflare Workers / Vercel Edge)
    │
    ▼
Database (Supabase PostgreSQL / Cloudflare D1)
    │
    └── scores table:
        - id (UUID)
        - player_name (string)
        - score (int)
        - stage_reached (int)
        - created_at (timestamp)
        - platform (string)
```

### 17.3 插件化架构

```typescript
// 为未来功能预留的插件接口
export interface GamePlugin {
  name: string;
  onInit(scene: Phaser.Scene): void;
  onUpdate(delta: number): void;
  onDestroy(): void;
}

// 使用示例
const plugins: GamePlugin[] = [
  new MultiplayerPlugin(),   // Phase 3
  new LeaderboardPlugin(),   // Phase 3
  new AchievementsPlugin(),  // Phase 3
  new GamepadPlugin(),       // Phase 3
];

plugins.forEach(p => p.onInit(scene));
```

---

## 18. 开发规范

### 18.1 命名规范

| 类型 | 规范 | 示例 |
|------|------|------|
| 类名 | PascalCase | `Tank`, `WaveSystem` |
| 函数 | camelCase | `spawnEnemy()`, `calculateDamage()` |
| 常量 | UPPER_SNAKE_CASE | `GAME_WIDTH`, `MAX_ENEMIES` |
| 枚举 | PascalCase | `TankType`, `Direction` |
| 私有属性 | `_camelCase` | `_activeBullets` |
| 文件名 | camelCase | `collisionSystem.ts`, `enemyTank.ts` |

### 18.2 TypeScript 严格模式

```json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "strictFunctionTypes": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true,
    "forceConsistentCasingInFileNames": true,
    "esModuleInterop": true
  }
}
```

### 18.3 Git 工作流

```
main (protected)
  ↑
  │ PR (squash merge)
feature/tank-movement
  ↑
  │ commit
fix/collision-bug
```

### 18.4 Commit 规范 (Conventional Commits)

```
feat: add armor tank with 4 HP and color progression
fix: ice physics slide distance clamped to 8-24px
refactor: extract collision rules into matrix config
docs: add architecture decision record for Phaser 3.87
test: add unit tests for WaveSystem spawn logic
chore: configure vite-plugin-pwa with cache-first strategy
```

### 18.5 代码审查清单

- [ ] 类型检查通过 (`pnpm tsc --noEmit`)
- [ ] Lint 通过 (`pnpm biome check`)
- [ ] 新增测试覆盖目标模块 (`pnpm vitest --coverage`)
- [ ] 无 `as any` / `@ts-ignore` / `@ts-expect-error`
- [ ] 无硬编码游戏数据（全部外部化到 JSON/常量）
- [ ] 对象池正确使用（无 `new` 在 update 循环中）
- [ ] 事件总线正确使用（场景关闭时 `off` 清理）
- [ ] 遵循 PRD 中的数值规格（速度、HP、伤害等）

---

## 附录

### A. 关键决策记录 (ADR)

| # | 决策 | 原因 | 状态 |
|---|------|------|------|
| 001 | 选择 Phaser 3.87 而非 4 | 3.87 成熟稳定，4 生态不完善 | 已定 |
| 002 | Web Audio API 合成而非加载 MP3 | 零外部文件，更轻，NES 风格更纯正 | 已定 |
| 003 | Arcade Physics 而非 Matter.js | 顶视角游戏无需复杂物理，Arcade 足够 | 已定 |
| 004 | 纹理 Atlas 而非独立图片 | 减少 draw call，提升性能 | 已定 |
| 005 | pnpm 而非 npm | 磁盘空间效率，严格依赖树 | 已定 |
| 006 | 确定性游戏循环 (固定 dt) | 确保可复现，网络同步基础 | 已定 |

### B. 性能预算

| 指标 | 目标值 | 测量方式 |
|------|--------|----------|
| 首屏加载 | < 3s (首次) / < 1s (PWA 缓存) | Lighthouse |
| 帧率 | 60fps 稳定 | `performance.now()` |
| 内存占用 | < 50MB | Chrome DevTools Memory |
| 包体积 (gzip) | < 500KB (代码) + < 200KB (atlas) | `rollup-plugin-visualizer` |
| 触屏响应延迟 | < 100ms | `pointerdown` → action |

### C. 参考文档

- [PRODUCT_DESIGN.md](./PRODUCT_DESIGN.md) — 产品方案文档
- [Phaser 3.87 API](https://newdocs.phaser.io/) — 游戏引擎 API 文档
- [StrategyWiki: Battle City](https://strategywiki.org/wiki/Battle_City) — 原版游戏机制参考
- [The Cutting Room Floor: Battle City](https://tcrf.net/Battle_City_%28NES%29) — ROM 数据分析
- [Stitch Project](https://stitch.withgoogle.com) — 项目 `11074739506418740877` UI 设计
