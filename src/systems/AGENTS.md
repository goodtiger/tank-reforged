# Systems — Game Logic Layer

**Purpose:** Pure game logic systems communicating via EventBus. No Phaser dependencies (except input adapters).

## Systems (15 files)

| File | Role |
|------|------|
| `EventBus.ts` | Type-safe publish-subscribe. ALL cross-system comms go here |
| `CollisionSystem.ts` | Tile/tank/bullet collision matrix (328 lines — complexity hotspot) |
| `AISystem.ts` | Enemy AI state machine + behavior profiles (275 lines) |
| `WaveSystem.ts` | Enemy wave spawning, per-level enemy count |
| `BulletSystem.ts` | Bullet lifecycle, fire rate, active bullet tracking |
| `ScoreSystem.ts` | Scoring, high scores, achievement triggers |
| `AchievementSystem.ts` | Unlock conditions, badge tracking |
| `PowerUpSystem.ts` | Bonus pickup effects (shield, star, timer, etc.) |
| `SoundSystem.ts` | Web Audio playback, volume control |
| `InputSystem.ts` | Keyboard + gamepad input (231 lines) |
| `ThemeSystem.ts` | Neon/classic theme switching |
| `GameStateSystem.ts` | Game state machine (running/paused/over) |
| `SecondLoopSystem.ts` | Fixed-step physics loop |
| `LevelCodec.ts` | Level data encoding/decoding |
| `TerrainRenderer.ts` | Tilemap terrain rendering helpers |

## Conventions
- Systems receive EventBus instance via constructor — NO direct imports of other systems
- No Phaser.GameObjects imports — pure logic only
- Stateful systems expose `update(deltaTime: number)` for tick integration
- Stateless rules systems export pure functions

## Key Patterns
- **Event-driven**: `emit(GameEvent.X)` → listeners react → no direct calls
- **Fixed-step**: SecondLoopSystem runs at 60fps locked, decouples from render
- **Collision matrix**: Rules defined as data, not hardcoded in handlers

## Anti-Patterns
- Direct `CollisionSystem.onSomething()` calls from other systems
- Phaser physics calls inside system logic (belongs in Scene layer)
- Hardcoding scores/points (move to `config/` or `core/Physics.ts`)
