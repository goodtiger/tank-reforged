# Tank Reforged（铁甲重铸）

经典坦克大战（Battle City / FC 坦克 1990）的现代化 Web 复刻。完整还原 35 关、4 种敌军、6 种道具、双人合作，同时拥有霓虹暗色视觉风格和跨平台体验。

> 本作是独立开发的 Clean-room 重制项目，与 Namco / Bandai Namco 无任何关联。所有视觉和音频资产均为原创。

## ✨ 特性

| 特性 | 说明 |
|------|------|
| 🎮 **完整玩法还原** | 35 个关卡、4 种敌军（基础/快速/火力/装甲）、6 种道具、冰面物理、砖墙 8×8 子格级破坏 |
| 🌈 **霓虹视觉主题** | 暗色背景 + 发光效果 + 可选 CRT 滤镜和经典像素模式 |
| 📱 **跨平台** | 桌面端（键盘/手柄）+ 移动端（虚拟摇杆），PWA 可离线安装 |
| 👥 **双人合作** | 同屏协作，WASD + 方向键独立操控 |
| 🔊 **8-bit 音效** | Web Audio API 合成，零外部音频文件 |
| 🏗️ **可扩展架构** | 预设在线多人、关卡编辑器、排行榜接口 |

## 🚀 快速开始

### 环境要求

- Node.js 18+
- pnpm 9+

### 安装与运行

```bash
# 克隆仓库
git clone https://github.com/your-org/tank-reforged.git
cd tank-reforged

# 安装依赖
pnpm install

# 启动开发服务器（localhost:5173）
pnpm dev

# 生产构建
pnpm build

# 预览生产构建
pnpm preview
```

浏览器打开 **http://localhost:5173** 即可开始游戏。

### 操作说明

| 操作 | 按键 |
|------|------|
| 移动 | `WASD` 或 `方向键` |
| 射击 | `J` 或 `Space` |
| 暂停 | `P` 或 `Escape` |
| 确认/开始 | `Enter` |

## 🏗️ 技术栈

| 组件 | 选型 |
|------|------|
| 游戏引擎 | [Phaser 3.87](https://phaser.io/) |
| 语言 | TypeScript 5.5+ |
| 构建工具 | Vite 5.x |
| 包管理器 | pnpm |
| UI 状态管理 | Zustand 4.x |
| 音频 | Web Audio API（合成 8-bit 音效） |
| PWA | vite-plugin-pwa |
| 测试 | Vitest 2.x + jsdom |
| 代码质量 | Biome 1.9 |

## 📁 项目结构

```
tank-reforged/
├── src/
│   ├── main.ts              # Vite 入口 → Phaser.Game 实例化
│   ├── game.ts              # Phaser 配置（8 个场景）
│   ├── scenes/              # 表现层：Boot→Menu→LevelSelect→Game
│   ├── entities/            # 游戏实体：Tank、PlayerTank、EnemyTank、Bullet、Bonus、Base
│   ├── systems/             # 业务系统：Collision、AI、Wave、Score、Sound、Input 等 15 个
│   ├── core/                # 纯类型/常量：Direction、Grid、Physics、ObjectPool、EventBus
│   ├── infra/               # 基础设施适配：audio/、input/、storage/、i18n/
│   ├── store/               # Zustand 状态管理（UI 状态）
│   ├── config/              # 游戏配置：Phaser 尺寸、按键绑定、敌军配置
│   ├── levels/              # 35 个关卡 JSON + Zod 校验 schema
│   └── styles/              # main.css + 霓虹主题 CSS 变量
├── tests/                   # 31 个测试文件，554 个测试用例
├── public/                  # PWA 资源（manifest、图标）
├── docs/                    # ARCHITECTURE.md、PRODUCT_DESIGN.md
└── AGENTS.md                # 项目知识库
```

## 🧪 测试

```bash
# 运行所有测试（监听模式）
pnpm test

# 单次运行
pnpm test --run

# 覆盖率报告
pnpm test:coverage

# 类型检查
pnpm typecheck

# 代码检查
pnpm lint

# 代码格式化
pnpm format
```

测试结果：**31 个测试文件，554 个测试全部通过** ✅

## 📐 架构设计

### 分层架构

```
┌─────────────────────────────────┐   ← 场景管理、UI 渲染、动画
│  Presentation Layer (Phaser)     │   scenes/
├─────────────────────────────────┤   ← 纯游戏逻辑，无 Phaser 依赖
│  Domain Layer (Entities+Systems) │   entities/ + systems/
├─────────────────────────────────┤   ← 外部依赖适配
│  Infrastructure Layer            │   infra/
├─────────────────────────────────┤   ← 引擎 API
│  Framework Layer (Phaser 3)      │
└─────────────────────────────────┘
```

### 通信模式

- **场景 → 系统**：场景持有系统实例，直接调用
- **系统 ↔ 系统**：通过 `EventBus`（发布-订阅）通信，禁止直接相互引用
- **领域层 ↔ 框架**：领域层（core/entities/systems）**不依赖 Phaser**
- **详细架构图**：参见 [ARCHITECTURE.md](./docs/ARCHITECTURE.md)

## 🗺️ 开发路线

- [x] **Phase 1（MVP）**：核心游戏循环 + 5 关 + 霓虹视觉 + 基础音效
- [ ] **Phase 2（完整版）**：全部 35 关 + 双人模式 + PWA + 移动端 + 无障碍 + 双语
- [ ] **Phase 3（扩展）**：关卡编辑器 + 第二轮（36-70 关）+ 在线多人 + 排行榜 + 成就系统

## 📄 许可证

| 内容 | 许可证 |
|------|--------|
| 源代码 | MIT |
| 原创美术/音频资源 | CC BY-SA 4.0 |

> ⚠️ **法律声明**：本作是独立开发的 Clean-room 重制项目，与 Namco / Bandai Namco 没有任何关联。游戏玩法机制的还原基于公开文档（StrategyWiki、The Cutting Room Floor），所有视觉和音频资产均为原创。

## 📚 更多文档

- [产品设计方案](./docs/PRODUCT_DESIGN.md) — 完整玩法还原、视觉设计、里程碑规划
- [技术架构文档](./docs/ARCHITECTURE.md) — 分层架构、系统设计、通信模式
- [项目知识库](./AGENTS.md) — 导航指南、代码地图、开发约定
