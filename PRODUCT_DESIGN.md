# Tank Reforged（铁甲重铸）— Product Design Document

> 网页版经典坦克大战（Battle City / 坦克大战）现代化复刻产品方案

---

## 一、项目概述

### 1.1 产品定位
一款基于现代 Web 技术的经典坦克大战复刻游戏。核心目标是 **完整还原 1985 年 Namco《Battle City》（坦克大战/FC 坦克）** 的全部玩法机制，同时在视觉风格、交互体验、部署方式上做现代化升级。

### 1.2 核心诉求
| 维度 | 原则 |
|------|------|
| **玩法还原** | 尽可能 100% 还原原版机制，不做玩法删减 |
| **视觉风格** | 现代化风格（霓虹/暗色主题），保留像素精髓但整体 UI 精致 |
| **技术栈** | 现代 Web 游戏框架，支持桌面 + 移动端，PWA 可离线 |
| **可扩展性** | 为后续功能（在线多人、关卡编辑器、排行榜）预留架构 |

### 1.3 一句话产品描述
> **经典坦克大战的现代化 Web 复刻——完整还原 35 关、4 种敌军、6 种道具、双人合作，同时拥有现代视觉风格和跨平台体验。**

### 1.4 法律与 IP 合规 ⚠️

> **核心原则：Clean-room 重实现，所有视觉/音频资产原创，不使用 Namco 商标或原版素材。**

| 项目 | 策略 |
|------|------|
| **产品名称** | 不使用 "Battle City"、"坦克大战" 等 Namco 注册商标。推荐名称：**"Tank Reforged"**（英文）/ **"铁甲重铸"**（中文） |
| **玩法复刻** | 游戏机制（网格、道具、计分等）不受版权保护，可以复刻。参考 StrategyWiki/TCRF 等公开文档重实现，不逆向工程 ROM |
| **视觉资产** | 所有精灵图、地形贴图、UI 元素必须原创。不直接使用 NES ROM 提取的 sprite。风格可致敬原版但不像素级复制 |
| **音频资产** | 使用 Web Audio API 原创合成 8-bit 风格音效，不采样原版 NES 音频。旋律原创，仅保留节奏感致敬 |
| **关卡数据** | 35 关的布局数据来自公开文档（StrategyWiki、The Cutting Room Floor），属于事实性信息，不受版权保护 |
| **许可证** | 代码 MIT 开源；原创美术资源 CC BY-SA 4.0 |
| **免责声明** | README 中明确标注"本作是独立开发的重制项目，与 Namco/Bandai Namco 无关" |
| **部署风险** | 若公开托管被投诉，需准备好移除流程。个人学习/非商业用途风险极低 |

---

## 二、竞品分析

### 2.1 现有 Web 实现概况

| 项目 | 技术栈 | Stars | 完成度 | 视觉风格 |
|------|--------|-------|--------|----------|
| [feichao93/battle-city](https://github.com/feichao93/battle-city) | React + Redux + TypeScript + SVG | 1,868 | 高（单/双人/编辑器） | 像素完美还原 |
| [newagebegins/BattleCity](https://github.com/newagebegins/BattleCity) | Vanilla JS + Canvas (TDD) | 166 | 中（部分关卡） | 像素完美还原 |
| [FrontHeads/tanchiki](https://github.com/FrontHeads/tanchiki) | React + Canvas + TypeScript + Redux | 40 | 极高（35关/全道具/PWA） | 像素完美还原 |
| [hec9527/BattleCity](https://github.com/hec9527/BattleCity) | Vite + TS + Canvas + Web Audio | 8 | 高（移动端适配） | 像素完美还原 |
| [Alan01252/battlecity-js-remake](https://github.com/Alan01252/battlecity-js-remake) | Vite + Canvas + Socket.IO | 1 | 中（在线多人WIP） | 现代化风格 |

### 2.2 现有方案的核心缺陷
1. **无人做到 100% 还原**：大部分实现缺少完整的 35 关、全部道具、冰面物理
2. **无成功现代化视觉方案**：要么像素完美复刻，要么风格化后显得突兀，无人成功平衡复古与现代感
3. **移动端适配差**：触屏操控几乎都是事后补充
4. **在线多人几乎全烂尾**：每个声称支持多人对战的项目都停留在 WIP 状态
5. **关卡编辑器不完善**：大部分没有，或有但不可分享

### 2.3 本项目的差异化机会
| 机会 | 说明 |
|------|------|
| **现代化视觉** | 霓虹暗色主题 + CRT 滤镜选项，保留像素精度但整体审美升级 |
| **100% 玩法还原** | 35 关全量、4 种敌军、6 种道具、冰面物理、双人合作 |
| **真正可用的移动端** | 虚拟摇杆 + 触屏优化布局 |
| **PWA 离线支持** | Service Worker 缓存，可安装为桌面/移动应用 |
| **可扩展架构** | 预留在线多人、自定义关卡、排行榜接口 |

---

## 三、游戏玩法设计

### 3.1 核心循环

```
关卡开始 → 玩家生成 → 敌军波次生成 → 战斗（移动/射击/拾取道具）
→ 消灭 20 辆敌军坦克 → 关卡通过 → 下一关 / 游戏通关
```

### 3.2 完整还原的原版机制清单

#### 3.2.1 地图系统
| 要素 | 规则 |
|------|------|
| **网格** | 13×13 格子，每格 16×16px（原版 NES）。每格在代码中由 4 个 8×8 子格组成 |
| **砖墙** | 阻挡坦克和子弹。每块砖 8×8px，一个完整 16×16 砖块需 **4 击**（每击摧毁一个 8×8 子格）。满火力（3 星/火力等级 3）时 **2 击**摧毁整个 16×16 块 |
| **钢墙** | 完全阻挡。**仅火力等级 3（3 星）可摧毁**，需 2 击同侧。其他火力等级子弹命中后弹开 |
| **水域** | 坦克不可通过，子弹可飞越 |
| **草地/树丛** | 不阻挡，渲染在坦克上方层，隐藏坦克和子弹 |
| **冰面** | 坦克可通行。停止时坦克会沿最后移动方向继续滑动一段距离后才停止（详见 §3.2.12 冰面物理参数） |
| **基地（鹰）** | 位于底部中央 (row=12, col=6-7)，被任何子弹击中或敌军坦克接触 = 游戏结束 |
| **边界** | 不可破坏的石墙环绕 |

> **来源**：[StrategyWiki: Battle City/Gameplay](https://strategywiki.org/wiki/Battle_City/Gameplay), [The Cutting Room Floor: Battle City](https://tcrf.net/Battle_City_%28NES%29)

#### 3.2.2 玩家坦克
| 属性 | 初始（0 星） | 1 星 | 2 星 | 3 星（满） |
|------|------|------|------|-----------|
| 火力等级 | 0 | 1 | 2 | 3 |
| 移动速度 | 慢 | 中 | 中 | 中 |
| 子弹速度 | 慢 | 中（= 火力坦克子弹速度） | 中 | 快 |
| 同时子弹数 | 1 | 1 | **2** | **2** |
| 可摧毁钢墙 | 否 | 否 | 否 | **是** |
| 砖墙伤害 | 1 子格/击 | 1 子格/击 | 1 子格/击 | **2 子格/击** |

- **玩家 1**：黄色坦克（基地左侧重生）
- **玩家 2**：绿色坦克（基地右侧重生）
- 初始 **3 条命**
- 被击中后在基地附近重生，火力重置为 0 星
- 重生后有约 2 秒无敌护盾（半透明边框闪烁动画）
- 关卡开始时也有短暂无敌护盾

> **来源**：[StrategyWiki: Battle City/Gameplay — Star power-up progression](https://strategywiki.org/wiki/Battle_City/Gameplay)

#### 3.2.3 敌军坦克（4 种）

| 类型 | 分值 | 生命值 | 移动速度 | 子弹速度 | AI 行为 | 颜色标识 |
|------|------|--------|----------|----------|---------|----------|
| **基础坦克** | 100 | 1 | 慢（< 玩家初始） | 慢（= 玩家初始） | 80% 向最近目标，20% 随机转向 | 银色 |
| **快速坦克** | 200 | 1 | **快（≈ 玩家 2 星移动速度）** | 正常（= 玩家 1 星） | 50% 向基地，50% 随机。优先冲向基地 | 银色（有速度标识） |
| **火力坦克** | 300 | 1 | 正常（= 玩家 2 星移动速度） | **快（= 玩家 3 星子弹）** | 50% 向基地，50% 随机。快速穿透砖墙 | 银色 |
| **装甲坦克** | 400 | **4** | 正常 | 正常 | 50% 向最近目标，50% 随机。**仅目标在正前方时射击** | 绿→浅绿→灰→深灰（每中 1 击变色） |

**装甲坦克变色规则**（[StrategyWiki](https://strategywiki.org/wiki/Battle_City/Gameplay)）：
| 剩余 HP | 外观 |
|---------|------|
| 4 | 深绿色 |
| 3 | 浅绿色 |
| 2 | 灰色 |
| 1 | 深灰色 |

#### 3.2.4 敌军波次系统
- 每关 **20 辆敌军**固定数量
- **3 个生成点**（顶部左 col=0, 中 col=6, 右 col=12，均为 row=0）
- 场上同时最多 **4 辆敌军**
- 第 **4、11、18** 辆生成的敌军为闪烁红框坦克，击落后掉落道具
- 生成间隔随关卡递减：第 1 关 ~3 秒 → 第 35 关 <1 秒
- 双人模式下生成速度比单人模式更快

#### 3.2.5 道具系统（6 种）

| 道具 | 图标 | 效果 | 持续时间 |
|------|------|------|----------|
| **星星** ★ | 五角星 | 火力升 1 级（最高 3 星），死亡重置 | 永久 |
| **手雷** 💣 | 爆炸 | 摧毁场上所有敌军（不加分） | 瞬时 |
| **时钟** ⏱ | 钟表 | 冻结所有敌军移动（**仍可射击**） | ~8 秒 |
| **头盔** 🪖 | 头盔 | 临时无敌护盾 | ~10 秒 |
| **铁锹** ⛏ | 铲子 | 基地周围砖墙变为钢墙 + 修复损伤。到期后恢复为砖墙（但已修复的砖块保持完整） | ~15 秒 |
| **坦克** 🎖 | 坦克 | 额外 1 条命 | 永久 |

**道具生成规则**（[StrategyWiki](https://strategywiki.org/wiki/Battle_City/Gameplay)）：
- 3 辆闪烁红框坦克在每关的第 4、11、18 辆敌军生成时出现
- 击中闪烁坦克（装甲坦克命中 1 次也算）→ 掉落道具
- 道具从 **16 个固定位置** 中随机选择一个出现（这 16 个位置分布在地图上可通行的空地）
- 当下一辆闪烁坦克出现时，当前未被拾取的道具自动消失
- 拾取任何道具获得 **500 分**

#### 3.2.6 计分系统

| 行为 | 分值 |
|------|------|
| 消灭基础坦克 | 100 |
| 消灭快速坦克 | 200 |
| 消灭火力坦克 | 300 |
| 消灭装甲坦克 | 400 |
| 拾取道具 | 500 |
| 双人模式杀敌王 | +1,000（每关杀敌最多者） |
| **每 20,000 分** | 额外 1 条命 |

#### 3.2.7 关卡系统
- **35 个独特关卡**，每关有不同的地图布局和敌军组合
- 难度评级：★ → ★★★★
- 通关第 35 关后进入 **第二轮（36-70 关）**：地图同 1-35，但敌军组成全部采用第 35 关的高难度配置，生成速度更快
- 通关第 70 关后游戏结束，显示最终分数
- 玩家火力和分数在关卡间 **继承**

#### 3.2.8 双人合作模式
- **同屏同时操作**
- 玩家 1 黄坦克，玩家 2 绿坦克
- 共享生命池
- 友军伤害：射击对方会短暂冻结其移动（仍可转向和射击）
- 每关杀敌最多者获得 +1,000 分
- 双人模式敌军生成速度更快

#### 3.2.9 胜利/失败条件

| 结果 | 条件 |
|------|------|
| **通过关卡** | 消灭全部 20 辆敌军 |
| **通关游戏** | 完成全部 35 关（或 70 关第二轮） |
| **游戏结束** | 基地被摧毁 / 生命耗尽 |

#### 3.2.10 关卡编辑器
- 通关全部 35 关后解锁
- 13×13 网格编辑器
- 可放置所有地形类型
- 自定义关卡可保存为密码码（字符串编码）

#### 3.2.11 音效系统

| 音效 | 触发条件 |
|------|----------|
| 关卡开始音乐 | 每关开始时播放 |
| 背景音 | 游戏持续播放 |
| 开火音 | 任何坦克发射子弹 |
| 命中音 | 子弹击中墙壁或坦克 |
| 移动音 | 坦克移动时的引擎声 |
| 爆炸音 | 坦克或基地被摧毁 |
| 道具拾取音 | 获得道具时 |
| 道具出现音 | 道具出现在场上 |
| 游戏结束音乐 | Game Over 时 |
| 通关音乐 | 消灭所有敌军时 |

#### 3.2.12 冰面物理参数（量化规格）
| 参数 | 值 | 说明 |
|------|-----|------|
| 减速度 | 每帧减少当前速度的 10% | 停止按键后，坦克不会立即停下 |
| 最小滑动距离 | ~8px（半格） | 保证至少滑动半个格子 |
| 最大滑动距离 | ~24px（1.5 格） | 高速运动时滑动更远 |
| 滑动期间转向 | 可转向但响应延迟 | 转向后滑动方向立即改变 |

> **来源**：原版游戏实测 + [Columbia CS 项目设计文档](https://www.cs.columbia.edu/~sedwards/classes/2011/4840/designs/Battle-City.pdf)

### 3.3 关卡数据规范 ⭐

#### 3.3.1 关卡 JSON Schema
```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "TankBattleLevel",
  "type": "object",
  "required": ["id", "name", "difficulty", "grid", "enemies", "music"],
  "properties": {
    "id": { "type": "integer", "minimum": 1, "maximum": 35 },
    "name": { "type": "string" },
    "difficulty": { "type": "integer", "minimum": 1, "maximum": 4 },
    "grid": {
      "description": "13x12 网格（第 13 行是基地行，固定布局，由引擎硬编码渲染，不存储在 JSON 中）。玩家重生点（P1 左侧、P2 右侧）同样为引擎硬编码常量。",
      "type": "array",
      "minItems": 12,
      "maxItems": 12,
      "items": {
        "type": "array",
        "minItems": 13,
        "maxItems": 13,
        "items": {
          "type": "string",
          "enum": ["empty", "brick", "steel", "water", "grass", "ice"]
        }
      }
    },
    "enemies": {
      "description": "敌军组成，所有 type 的 count 之和必须等于 20（运行时校验）",
      "type": "array",
      "items": {
        "type": "object",
        "required": ["type", "count"],
        "properties": {
          "type": { "enum": ["basic", "fast", "power", "armor"] },
          "count": { "type": "integer", "minimum": 0 }
        }
      }
    },
    "music": {
      "type": "string",
      "description": "背景音乐标识",
      "enum": ["default", "libble_rabble", "mappy", "skull", "falcon", "devil", "galaxian"]
    }
  }
}
```

#### 3.3.2 关卡 1 示例（经典教程关）
```json
{
  "id": 1,
  "name": "Stage 1",
  "difficulty": 1,
  "grid": [
    ["empty","empty","empty","empty","empty","empty","empty","empty","empty","empty","empty","empty","empty"],
    ["empty","brick","brick","empty","empty","brick","brick","brick","empty","empty","brick","brick","empty"],
    ["empty","brick","brick","empty","empty","brick","brick","brick","empty","empty","brick","brick","empty"],
    ["empty","empty","empty","empty","empty","empty","empty","empty","empty","empty","empty","empty","empty"],
    ["empty","empty","empty","brick","brick","empty","empty","empty","brick","brick","empty","empty","empty"],
    ["empty","empty","empty","brick","brick","empty","empty","empty","brick","brick","empty","empty","empty"],
    ["empty","brick","brick","empty","empty","empty","empty","empty","empty","empty","brick","brick","empty"],
    ["empty","brick","brick","empty","empty","empty","empty","empty","empty","empty","brick","brick","empty"],
    ["empty","empty","empty","empty","empty","brick","brick","brick","empty","empty","empty","empty","empty"],
    ["empty","empty","empty","empty","empty","brick","empty","brick","empty","empty","empty","empty","empty"],
    ["empty","brick","brick","empty","empty","brick","empty","brick","empty","empty","brick","brick","empty"],
    ["empty","brick","brick","empty","empty","empty","empty","empty","empty","empty","brick","brick","empty"]
  ],
  "enemies": [
    { "type": "basic", "count": 18 },
    { "type": "fast", "count": 2 }
  ],
  "music": "default"
}
```

> **数据来源**：35 关布局来自 [StrategyWiki Walkthrough](https://strategywiki.org/wiki/Battle_City/Walkthrough) 表格，交叉验证于 [feichao93/battle-city](https://github.com/feichao93/battle-city) 开源代码。基地行（第 13 行）固定布局不存储在 grid 中，由游戏引擎硬编码。

---

## 四、现代化设计

### 4.1 视觉风格方案

#### 4.1.1 双主题模式
| 主题 | 说明 |
|------|------|
| **经典模式** | 原版 NES 像素风格，256×240 分辨率整数倍缩放（`image-rendering: pixelated`） |
| **霓虹模式**（默认） | 暗色背景 + 霓虹光效 + 现代 UI 组件 |

#### 4.1.2 霓虹模式设计要素
- **背景**：深灰/黑色（`#0a0a0f`），带微弱网格纹理（2px 线，`rgba(255,255,255,0.03)`）
- **砖墙**：暖橙色砖块（`#d4654a`），带 4px `blur` 发光效果（`#d4654a`，opacity 0.6）
- **钢墙**：冷蓝色金属质感（`#4a9eff`），6px `blur` 发光（`#4a9eff`，opacity 0.4），金属反光
- **水域**：深蓝（`#1a3a5c`）+ CSS 波纹动画（正弦波，周期 2s）
- **草地**：荧光绿（`#33ff66`），半透明（opacity 0.5），渲染在坦克上方层
- **冰面**：浅蓝（`#88ccff`），半透明冰晶效果（`rgba(136,204,255,0.3)` 叠加层）
- **玩家坦克**：霓虹轮廓（2px stroke），内部半透明填充（opacity 0.7）。P1 `#ffcc00`，P2 `#00ff88`
- **敌军坦克**：轮廓色区分类型（基础=`#ffffff`，快速=`#ff4444`，火力=`#ff8800`，装甲=`#aa44ff`）
- **基地**：金色霓虹鹰标志（`#ffcc00`），带呼吸动画（1.5s ease-in-out 循环，scale 1.0→1.05→1.0）
- **子弹**：彩色光点（直径 4px）+ 拖尾（3 个渐隐点，opacity 0.5→0.3→0.1）
- **爆炸**：3 层粒子系统（见 §7.3）
- **道具**：悬浮动画（0.5s ease-in-out 上下浮动，振幅 2px）+ 光晕（8px blur，`#ffffff`，opacity 0.5）

**发光实现方式**：使用 Phaser 的 `PostFX Pipeline` 实现 additive bloom 效果，而非 CSS filter。参数：
- `blur`：4-8px（取决于元素类型）
- `intensity`：0.3-0.6
- `threshold`：0.5（只对亮度 > 50% 的像素发光）

#### 4.1.3 CRT 滤镜（可选）
- 扫描线效果：`scanline` shader（每条扫描线暗化 20%，线宽 1px，间距 2px）
- 屏幕微弯效果：`barrel distortion` shader（曲率 0.02）
- 可开关，默认关闭
- 实现库：[phaser-post-processing](https://github.com/leafjolt/phaser-post-processing) 或自定义 fragment shader
- 与 `reduce-motion` 模式互斥（开启 reduce-motion 时自动关闭 CRT）

#### 4.1.4 UI 组件
- **主菜单**：全屏背景动画（缓慢移动的几何粒子）+ 玻璃拟态（glassmorphism）卡片
- **关卡选择**：35 关 7×5 网格展示，难度星级标识，已通关关卡高亮
- **HUD**：半透明顶部栏，显示生命、分数、关卡、剩余敌军
- **暂停/设置**：侧边滑出面板
- **Game Over**：全屏遮罩 + 分数统计 + 重新开始

### 4.2 音效升级
- 使用 **Web Audio API** 合成 NES 风格 8-bit 音效（无需外部音频文件）
- 保留原版音效的节奏和感觉，但音质更清晰
- 支持音量调节和静音
- 背景音乐使用 Web Audio API 合成的芯片音乐（chiptune）

### 4.3 交互体验

#### 4.3.1 桌面端
| 操作 | 按键 |
|------|------|
| 移动 | WASD 或 方向键 |
| 射击 | J 或 Space |
| 暂停 | P 或 Escape |
| 开始/确认 | Enter |

#### 4.3.2 移动端
- 左侧虚拟摇杆（D-pad 风格，直径 120px）
- 右侧射击按钮（圆形，直径 80px，半透明）
- 顶部状态栏缩至最小
- 支持横屏和竖屏（横屏推荐）
- 触屏防误触：`touch-action: none`
- 触觉反馈（支持的设备）：射击时触发 `navigator.vibrate(10)`

#### 4.3.3 通用
- Tab 切换自动暂停
- 全屏 API 支持
- PWA 安装提示

### 4.4 资产生产计划 ⭐

#### 4.4.1 精灵规格
| 资产 | 基础尺寸 | 动画帧数 | 说明 |
|------|----------|----------|------|
| 玩家坦克（4 方向） | 32×32（2×2 格） | 每方向 2 帧（移动踏步动画） | P1 黄、P2 绿，霓虹风格 |
| 敌军坦克（4 类型 × 4 方向） | 32×32 | 基础/快速/火力：2 帧；装甲：4 帧（含变色） | 装甲坦克 4 HP × 4 方向 = 16 帧 |
| 子弹 | 8×8 | 1 帧 | 彩色光点，拖尾为运行时生成 |
| 砖墙 | 16×16 | 5 帧（完整 → 3/4 → 1/2 → 1/4 → 摧毁） | 每帧对应不同损坏程度 |
| 钢墙 | 16×16 | 3 帧（完整 → 受损 → 摧毁） | 仅满火力可破坏 |
| 水域 | 16×16 | 4 帧（波纹循环动画） | tilemap 层渲染 |
| 草地 | 16×16 | 1 帧 | 半透明覆盖层 |
| 冰面 | 16×16 | 2 帧（冰晶闪烁） | tilemap 层渲染 |
| 基地（鹰） | 32×32 | 3 帧（正常 → 受击闪烁 → 摧毁） | 金色霓虹风格 |
| 道具（6 种） | 24×24 | 3 帧（悬浮呼吸动画） | 每种道具独立 |
| 爆炸 | 48×48 | 6 帧（粒子扩散序列） | 可用于精灵帧或粒子系统 |
| 闪烁坦克边框 | 32×32 | 4 帧（红框闪烁） | 叠加在敌军坦克上 |

#### 4.4.2 资产清单总计
- **坦克精灵**：玩家 8 帧 + 敌军 (4 类型 × 4 方向 × 2-4 帧) ≈ 80 帧
- **地形精灵**：砖墙 5 + 钢墙 3 + 水域 4 + 草地 1 + 冰面 2 = 15 帧
- **道具精灵**：6 种 × 3 帧 = 18 帧
- **特效精灵**：爆炸 6 + 基地 3 + 闪烁框 4 = 13 帧
- **总计**：约 **116 帧**，打包为 2-3 个纹理图集（atlas）

#### 4.4.3 生产工具
| 工具 | 用途 |
|------|------|
| **Aseprite** | 像素精灵绘制，支持动画预览 |
| **TexturePacker** | 打包为 Phaser atlas（JSON + PNG） |
| **BFXR / ChipTone** | 8-bit 音效原型生成（可选，主要用于 Web Audio 合成参考） |
| **Tiled** | 关卡地图编辑，导出 JSON |

#### 4.4.4 资产来源
- 全部原创绘制（设计师或 AI 辅助 + 人工审核）
- 不直接使用 NES ROM 提取的 sprite
- 风格致敬原版但确保法律合规

### 4.5 UI 线框图 ⭐

#### 4.5.1 主菜单（桌面端）
```
┌────────────────────────────────────────────────────────┐
│                                                        │
│                  ╔══════════════════╗                  │
│                  ║  TANK REFORGED   ║                  │
│                  ║  ─────────────   ║                  │
│                  ║  [ 开始游戏 ]    ║                  │
│                  ║  [ 选择关卡 ]    ║                  │
│                  ║  [ 双人模式 ]    ║                  │
│                  ║  [ 设置    ]    ║                  │
│                  ║  [ 帮助    ]    ║                  │
│                  ╚══════════════════╝                  │
│                                                        │
│         最高分: 45,200     版本: v0.1.0                │
│                                                        │
└────────────────────────────────────────────────────────┘
```

#### 4.5.2 游戏中 HUD
```
┌────────────────────────────────────────────────────────┐
│ ♥♥♥  SCORE: 12,400   STAGE: 7   ENEMIES: ████░░░░ 8  │
├────────────────────────────────────────────────────────┤
│                                                        │
│    ┌───┐  ╔══╗                                         │
│    │ P1│  ║敌║  ╔══╗                                  │
│    └───┘  ╚══╝  ║敌║                                   │
│                  ╚══╝                                   │
│                                         ╔══╗           │
│                    ══════               ║敌║           │
│                    ║ 鹰 ║               ╚══╝           │
│                    ══════                                │
│                                                        │
│                                        [⏸]            │
└────────────────────────────────────────────────────────┘
```

#### 4.5.3 移动端（横屏）
```
┌──────────────────────────────────────────────────────────┐
│ ♥♥ SCORE: 800  STG:3  ENEMIES: ███░░░░░ 12       [⏸]   │
├──────────────────────────────────────────────────────────┤
│                                                          │
│  ╔════╗    游戏区域（缩放适配）    ╔═════╗               │
│  ║ D  ║                             ║ FIRE║               │
│  ║ P  ║                             ║ BTN ║               │
│  ║ A  ║                             ╚═════╝               │
│  ║ D  ║                                                  │
│  ╚════╝                                                  │
│                                                          │
└──────────────────────────────────────────────────────────┘
```

#### 4.5.4 暂停面板（侧边滑出）
```
┌─────────────────────────────┐
│  ⏸  暂停                    │
│─────────────────────────────│
│  [ 继续游戏 ]               │
│  [ 重新开始 ]               │
│  [ 返回菜单 ]               │
│─────────────────────────────│
│  音量: ████████░░ 80%       │
│  主题: [● 霓虹] [○ 经典]    │
│  CRT:  [○ 开启]             │
│  减少动画: [○ 开启]          │
│─────────────────────────────│
│  操作:                      │
│  移动: WASD / 方向键         │
│  射击: J / Space            │
│  [ 修改按键 ]               │
└─────────────────────────────┘
```

#### 4.5.5 Game Over
```
┌────────────────────────────────────────────────────────┐
│                                                        │
│                  ╔══════════════════╗                  │
│                  ║   GAME  OVER     ║                  │
│                  ║  ─────────────   ║                  │
│                  ║  最终分数: 45,200║                  │
│                  ║  通过关卡: 12    ║                  │
│                  ║  杀敌数: 156     ║                  │
│                  ║  最高分: 45,200  ║                  │
│                  ║  ─────────────   ║                  │
│                  ║  [ 重新开始 ]    ║                  │
│                  ║  [ 返回菜单 ]    ║                  │
│                  ╚══════════════════╝                  │
│                                                        │
└────────────────────────────────────────────────────────┘
```

### 4.6 无障碍设计 ⭐

#### 4.6.1 色盲友好调色
| 色盲类型 | 风险 | 对策 |
|----------|------|------|
| 红绿色盲 | 敌军快速（红）vs P2（绿） | 增加形状/纹理区分：快速坦克有速度标识，P2 有玩家标记 |
| 蓝色盲 | 水域（深蓝）vs 钢墙（蓝） | 钢墙有金属反光纹理，水域有波纹动画，视觉差异明显 |
| 全色盲 | 所有彩色元素 | 提供"高对比度"模式：黑白 + 粗边框 |

#### 4.6.2 按键自定义
- 设置面板中可重新绑定所有操作
- 保存至 `localStorage`
- 提供"恢复默认"按钮

#### 4.6.3 减少动画模式
- 设置开关：`reduceMotion: boolean`
- 关闭：CRT 滤镜、背景粒子动画、呼吸动画、爆炸粒子（保留爆炸效果但减少到 1 帧）
- 开启后所有动画改为瞬时切换或简单淡入淡出
- 遵循系统偏好：`prefers-reduced-motion` 自动开启

#### 4.6.4 音频无障碍
- 关键事件（道具拾取、基地受威胁）同时提供视觉提示（屏幕闪烁/图标高亮）
- 支持纯音频模式（关闭视觉特效，通过声音判断游戏状态）

#### 4.6.5 国际化
- 初始版本：中文 + 英文
- 所有 UI 文本使用 i18n key 管理
- 语言切换在设置面板

---

## 五、技术架构

### 5.1 推荐技术栈

| 组件 | 选择 | 理由 |
|------|------|------|
| **游戏引擎** | **Phaser 3.87** ⭐ | 成熟稳定（2024-03 发布），文档完善，社区活跃。Phaser 4（2026-04）作为未来迁移目标 |
| **语言** | **TypeScript** | 类型安全，Phaser 有完善的类型定义 |
| **构建工具** | **Vite** | 极速开发服务器，ES Module 打包 |
| **关卡设计** | **Tiled** + JSON | 行业标准 tilemap 编辑器，Phaser 原生支持 |
| **UI 状态** | **Zustand** | 轻量级状态管理，用于菜单/设置/覆盖层 |
| **音频** | **Web Audio API** | 合成 8-bit 音效，零外部文件 |
| **PWA** | **vite-plugin-pwa** | 自动生成 Service Worker 和 manifest |
| **部署** | **GitHub Pages / Vercel** | 静态托管，CI/CD |

> **为什么选 Phaser 3.87 而非 Phaser 4**：Phaser 4 于 2026 年 4 月发布至今仅约 1 个月，生态系统、第三方插件、Stack Overflow 答案都不完善。Phaser 3.87 是 3.x 最终稳定版，API 文档完整，社区教程丰富。对于 9-13 周的项目，选择成熟引擎可大幅降低开发风险。Phaser 4 可作为 Phase 3 之后的迁移目标。

### 5.2 项目结构

```
tank/
├── index.html                    # 入口 HTML
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   ├── manifest.json             # PWA manifest
│   └── icons/                    # PWA 图标
├── src/
│   ├── main.ts                   # Vite 入口，Phaser 游戏配置
│   ├── scenes/
│   │   ├── BootScene.ts          # 共享资源加载
│   │   ├── MenuScene.ts          # 主菜单、关卡选择
│   │   ├── GameScene.ts          # 核心游戏逻辑
│   │   ├── GameOverScene.ts      # 分数展示、重新开始
│   │   ├── EditorScene.ts        # 关卡编辑器
│   │   └── SettingsScene.ts      # 设置界面
│   ├── entities/
│   │   ├── Tank.ts               # 玩家 + 敌军坦克逻辑
│   │   ├── Bullet.ts             # 子弹管理
│   │   ├── Bonus.ts              # 道具系统
│   │   └── Base.ts               # 基地（鹰）
│   ├── systems/
│   │   ├── WaveSystem.ts         # 敌军波次生成
│   │   ├── ScoreSystem.ts        # 计分系统
│   │   ├── SoundSystem.ts        # Web Audio 合成音效
│   │   └── InputSystem.ts        # 键盘 + 触屏输入
│   ├── levels/
│   │   ├── level-01.json         # 关卡数据（§3.3 Schema）
│   │   ├── ...
│   │   └── level-35.json
│   ├── store/                    # Zustand UI 状态
│   │   └── gameStore.ts
│   ├── i18n/                     # 国际化
│   │   ├── zh.json
│   │   └── en.json
│   ├── config/
│   │   ├── keybindings.ts        # 按键配置（可自定义）
│   │   └── constants.ts          # 游戏常量（速度、伤害等）
│   ├── assets/
│   │   ├── sprites/              # 精灵图（§4.4 规格）
│   │   ├── atlases/              # 纹理打包
│   │   └── audio/                # 音频文件（如有）
│   └── styles/
│       └── main.css              # 视口、Canvas 容器样式
├── tests/
│   ├── entities/
│   └── systems/
└── LICENSE                       # MIT (代码) + CC BY-SA 4.0 (美术资源)
```

### 5.3 核心系统设计

#### 5.3.1 游戏状态机
```
BOOT → MENU → LEVEL_SELECT → GAME → (GAME_OVER / LEVEL_CLEAR) → MENU
                                     ↓
                                  PAUSED → GAME
                                     ↓
                                 SETTINGS → (返回)
```

#### 5.3.2 碰撞检测
- 使用 Phaser Arcade Physics
- 基于 13×13 tilemap 的格子碰撞
- 坦克 ↔ 墙壁（brick/steel/water）
- 子弹 ↔ 墙壁（破坏检测：砖墙 8×8 子格级，钢墙 2 击同侧）
- 子弹 ↔ 子弹（对头碰撞时两弹同时消除）
- 子弹 ↔ 坦克（伤害检测：装甲坦克 4 HP 递减）
- 坦克 ↔ 道具（拾取检测：重叠触发）
- 坦克 ↔ 基地（Game Over 检测）

#### 5.3.3 AI 系统
| 敌军类型 | 目标优先级 | 移动策略 | 射击策略 |
|----------|-----------|---------|---------|
| 基础坦克 | 最近玩家/基地 | 80% 向目标，20% 随机 | 持续开火 |
| 快速坦克 | 基地 | 50% 向目标，50% 随机 | 持续开火 |
| 火力坦克 | 基地 | 50% 向目标，50% 随机 | 持续开火 |
| 装甲坦克 | 最近玩家/基地 | 50% 向目标，50% 随机 | 仅目标在前方时射击 |

#### 5.3.4 性能优化
- **纹理图集**：所有精灵打包为 atlas，减少 draw call
- **对象池**：子弹、爆炸粒子使用对象池，避免 GC 卡顿
- **按需加载**：共享资源在 BootScene 加载，关卡资源按需加载
- **requestAnimationFrame**：60fps 游戏循环
- **Web Workers**（可选）：AI 计算移至 Worker

#### 5.3.5 数据持久化
| 数据 | 存储方式 | Key | 结构 |
|------|----------|-----|------|
| 最高分 | localStorage | `tank_reforged_highscore` | `number` |
| 通关进度 | localStorage | `tank_reforged_progress` | `{ highestStage: number, totalScore: number }` |
| 按键配置 | localStorage | `tank_reforged_keybindings` | `{ up: string, down: string, left: string, right: string, fire: string }` |
| 设置 | localStorage | `tank_reforged_settings` | `{ volume: number, theme: 'neon' \| 'classic', crt: boolean, reduceMotion: boolean, language: string }` |
| 自定义关卡 | IndexedDB | `custom_levels` | `Level[]`（§3.3.1 Schema） |

#### 5.3.6 浏览器/设备兼容性
| 平台 | 最低版本 | 说明 |
|------|----------|------|
| Chrome/Edge | 120+ | WebGL 支持 |
| Firefox | 120+ | WebGL 支持 |
| Safari | 16+ | macOS/iOS |
| iOS Safari | 16+ | 触屏 + PWA |
| Android Chrome | 120+ | 触屏 + PWA |

---

## 六、MVP 范围与里程碑

### Phase 1: 核心游戏（MVP）
- [ ] Phaser 3.87 项目搭建 + TypeScript + Vite
- [ ] BootScene（资源加载）
- [ ] GameScene（核心战斗循环）
- [ ] 玩家坦克（移动/射击/火力升级/重生）
- [ ] 4 种敌军坦克 + AI
- [ ] 6 种地形（砖/钢/水/草/冰/基地）
- [ ] 6 种道具系统
- [ ] 敌军波次生成系统
- [ ] 碰撞检测（坦克/子弹/墙壁/道具）
- [ ] 计分系统
- [ ] 胜利/失败条件
- [ ] 霓虹视觉主题
- [ ] Web Audio 合成音效（开火/爆炸/拾取）
- [ ] 至少 5 个可玩关卡（经典关卡还原）
- [ ] 桌面键盘输入
- [ ] 暂停/设置界面

### Phase 2: 完整版
- [ ] 全部 35 关还原
- [ ] 双人合作模式（同屏，WASD + 方向键）
- [ ] 关卡选择界面
- [ ] 完整音效（所有 10 种音效）
- [ ] CRT 滤镜（可选）
- [ ] 经典/霓虹双主题切换
- [ ] PWA 支持（Service Worker + 安装）
- [ ] 移动端虚拟摇杆
- [ ] 高分记录 + 通关进度（localStorage）
- [ ] Tab 切换自动暂停
- [ ] 色盲友好模式 + 减少动画模式
- [ ] 中英文双语

### Phase 3: 扩展功能
- [ ] 关卡编辑器
- [ ] 自定义关卡保存/分享（IndexedDB + 密码码）
- [ ] 第二轮（36-70 关）
- [ ] 在线多人对战（WebSocket）
- [ ] 排行榜（后端 API）
- [ ] 成就系统
- [ ] 游戏手柄支持（Gamepad API）

---

## 七、视觉参考

### 7.1 色彩方案（霓虹模式）

| 元素 | 色值 | 说明 |
|------|------|------|
| 背景 | `#0a0a0f` | 极深灰蓝 |
| 砖墙 | `#d4654a` | 暖橙红 |
| 钢墙 | `#4a9eff` | 霓虹蓝 |
| 水域 | `#1a3a5c` | 深蓝 |
| 草地 | `#33ff66` | 荧光绿 |
| 冰面 | `#88ccff` | 冰蓝 |
| 玩家 1 | `#ffcc00` | 霓虹黄 |
| 玩家 2 | `#00ff88` | 霓虹绿 |
| 敌军基础 | `#ffffff` | 白 |
| 敌军快速 | `#ff4444` | 红 |
| 敌军火力 | `#ff8800` | 橙 |
| 敌军装甲 | `#aa44ff` | 紫 |
| 基地 | `#ffcc00` | 金色（带呼吸动画） |
| 道具光晕 | `#ffffff` | 白光晕 |
| **高对比度模式** | `#ffffff` 前景 / `#000000` 背景 | 色盲/无障碍 |

### 7.2 字体
- **标题**：`Press Start 2P`（Google Fonts，像素字体，复古感）
- **正文**：`Inter`（Google Fonts，现代无衬线）
- **数字/分数**：`Share Tech Mono`（Google Fonts，科技感等宽）

### 7.3 动效规格

| 动效 | 实现方式 | 参数 | 持续时间 |
|------|----------|------|----------|
| 爆炸（内核） | Phaser particle emitter，白色核心 | 5 粒子，size 8→2，opacity 1→0 | 200ms |
| 爆炸（中层） | Phaser particle emitter，彩色扩散 | 12 粒子，size 6→1，velocity 径向 | 300ms |
| 爆炸（外层） | Phaser particle emitter，淡色消散 | 8 粒子，size 4→0，velocity 径向 ×1.5 | 500ms |
| 道具拾取 | Tween: scale 1→1.5→0, rotation 0→360° | ease: 'Back.easeOut' | 400ms |
| 坦克重生 | 波纹效果：圆形 sprite scale 0→3, opacity 0.8→0 | ease: 'Linear' | 600ms |
| 关卡切换 | Camera fade out (black, 300ms) → fade in (300ms) | — | 600ms |
| 护盾脉冲 | 圆形边框 sprite，alpha 0.3↔0.7 循环 | period: 500ms | 持续（直到护盾消失） |
| 道具悬浮 | Tween: y -2↔+2 循环 | ease: 'Sine.easeInOut', period: 1s | 持续 |
| 基地呼吸 | Tween: scale 1→1.05→1 | ease: 'Sine.easeInOut', period: 1.5s | 持续 |

---

## 八、风险与对策

| 风险 | 影响 | 对策 |
|------|------|------|
| Phaser 4 刚发布，生态不完善 | 找不到现成解决方案 | **默认使用 Phaser 3.87**（已调整），Phaser 4 作为未来迁移目标 |
| Web Audio 合成 NES 音效复杂 | 音效质量不佳 | 备用方案：使用 BFXR 生成原型音效文件作为临时替代 |
| 35 关全部手动还原工作量大 | 开发周期过长 | 使用 Tiled 工具 + 关卡数据 JSON 格式批量导入（§3.3 已定义 Schema） |
| 移动端触屏体验差 | 用户流失 | 早期引入用户测试，反复调优虚拟摇杆手感 |
| 双人模式同屏输入冲突 | 体验不佳 | 支持 WASD + 方向键独立控制 |
| 霓虹风格过于花哨 | 视觉疲劳 | 提供经典模式 + 减少动画模式，用户可切换 |
| 法律风险 | 被投诉下架 | §1.4 完整合规策略，所有资产原创，Clean-room 实现 |

---

## 九、开发计划估算

| 阶段 | 内容 | 预估工时 |
|------|------|----------|
| Phase 1（MVP） | 核心游戏循环 + 5 关 + 霓虹视觉 + 基础音效 | 2-3 周 |
| Phase 2（完整版） | 35 关 + 双人 + PWA + 移动端 + 无障碍 | 3-4 周 |
| Phase 3（扩展） | 编辑器 + 在线多人 + 排行榜 | 4-6 周 |
| **总计** | | **9-13 周** |

---

## 十、成功标准

### 功能指标
- [ ] 35 个关卡均可正常游玩
- [ ] 4 种敌军 AI 行为正确（含装甲坦克瞄准线判断）
- [ ] 6 种道具效果全部实现
- [ ] 6 种地形交互正确（含冰面物理：减速度 10%/帧，滑动 8-24px）
- [ ] 双人合作模式可用（WASD + 方向键独立控制）
- [ ] 桌面键盘输入无冲突
- [ ] 移动端触屏操控流畅（响应延迟 < 100ms）
- [ ] PWA 可安装、可离线游玩
- [ ] 60fps 稳定帧率（桌面端）
- [ ] 中英文双语完整

### 体验指标
- [ ] 霓虹视觉主题美观一致（按 §4.1.2 参数实现）
- [ ] 音效还原原版感觉
- [ ] 关卡加载 < 2 秒
- [ ] 游戏启动 < 3 秒（PWA 缓存后 < 1 秒）
- [ ] 色盲模式下所有游戏元素可区分
- [ ] 减少动画模式关闭所有复杂动画

---

## 附录

### A. 参考资源
- [StrategyWiki: Battle City](https://strategywiki.org/wiki/Battle_City) — 主要机制参考来源
- [The Cutting Room Floor: Battle City](https://tcrf.net/Battle_City_%28NES%29) — ROM 数据分析
- [Hardcore Gaming 101: Tank Battalion & Battle City](https://www.hardcoregaming101.net/tank-battalion-battle-city/) — 历史沿革
- [Columbia CS Project: Battle City Design](https://www.cs.columbia.edu/~sedwards/classes/2011/4840/designs/Battle-City.pdf) — 技术设计文档
- [Phaser 3.87 文档](https://newdocs.phaser.io/) — 游戏引擎 API
- [Tiled Map Editor](https://www.mapeditor.org/) — 关卡编辑器

### B. 竞品 GitHub 仓库
- [feichao93/battle-city](https://github.com/feichao93/battle-city) — 最多人 star 的 Web 实现（1,868⭐）
- [FrontHeads/tanchiki](https://github.com/FrontHeads/tanchiki) — 功能最完整（35关/PWA）
- [hec9527/BattleCity](https://github.com/hec9527/BattleCity) — 最佳移动端适配
- [newagebegins/BattleCity](https://github.com/newagebegins/BattleCity) — TDD 实践参考

### C. 现代复古游戏设计参考
- [jgbrwn/loderunner2099](https://github.com/jgbrwn/loderunner2099) — 霓虹主题 + 关卡生成
- [JamesRandall/ts-thrust](https://github.com/JamesRandall/ts-thrust) — WebGPU CRT 滤镜
- [eszeske08-maker/neon-dash](https://github.com/eszeske08-maker/neon-dash) — 霓虹风格 + Gamepad
