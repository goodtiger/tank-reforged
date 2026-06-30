# Scenes — Presentation Layer (Phaser)

**Purpose:** Phaser Scene implementations. ONLY layer permitted to import Phaser directly.

## Scenes (8 + shared.ts)

| File | Role | Complexity |
|------|------|------------|
| `BootScene.ts` | Asset preload, progress bar | Low |
| `MenuScene.ts` | Main menu, particle background | Med |
| `LevelSelectScene.ts` | 35-level grid selector | Med (209 lines) |
| `GameScene.ts` | Core battle loop — ALL systems wired here | **HIGH** (788 lines) |
| `StageClearScene.ts` | Per-level statistics | Low |
| `GameOverScene.ts` | Final score, restart | Low |
| `SettingsScene.ts` | Pause overlay, settings panel | Med |
| `LevelEditorScene.ts` | Custom level editor | **HIGH** (563 lines) |
| `shared.ts` | Shared scene utilities | 297 lines |

## Dependencies
- **GameScene** wires: CollisionSystem, AISystem, WaveSystem, BulletSystem, ScoreSystem, InputSystem, SoundSystem, PowerUpSystem, SecondLoopSystem
- **shared.ts** contains: tank spawning helpers, HUD layout, common Phaser object factories

## Conventions
- Scene lifecycle: `init()` → `preload()` → `create()` → `update(time, delta)` → `shutdown()`
- System instances passed via `GameSceneData` interface (not singletons)
- `shared.ts` extracted to avoid duplication between Game/LevelEditor scenes

## Anti-Patterns
- Game logic in scene `update()` — belongs in Systems layer
- Direct cross-scene references (use EventBus or Phaser's `scene.start()`)
- Hardcoded positions/colors — use `config/` or `shared.ts`
