# Tank Reforged — Project Knowledge Base

**Generated:** 2026-05-24T14:48:18Z
**Commit:** 0c5af8f
**Branch:** main

## OVERVIEW
Phaser 3 tank battle game (Battle City / Tank 1990 remake). TypeScript + Vite + pnpm.
832×880 canvas, 15 scene/entity/system modules, 554 tests.

## STRUCTURE
```
tank-reforged/
├── src/
│   ├── main.ts              # Vite entry → new Phaser.Game(config)
│   ├── game.ts              # Scene list + Phaser config (8 scenes)
│   ├── scenes/              # Presentation: Boot→Menu→LevelSelect→Game
│   ├── entities/            # Tank, PlayerTank, EnemyTank, Bullet, Bonus, Base, Explosion
│   ├── systems/             # 15 domain: Collision, AI, Wave, Score, Sound, Input, etc.
│   ├── core/                # Pure types/consts: Direction, Grid, Physics, ObjectPool, EventBus
│   ├── infra/               # Adapters: audio/, input/, storage/, i18n/
│   ├── store/               # Zustand: gameStore, settingsStore
│   ├── config/              # Phaser dims, keybindings, enemy configs
│   ├── levels/              # 35 level JSONs + Zod schema + codec
│   └── styles/              # main.css, neon-theme.css
├── tests/                   # 31 files, 554 tests (unit + integration)
├── public/                  # PWA assets, manifest, robots.txt
└── docs/                    # ARCHITECTURE.md, PRODUCT_DESIGN.md
```

## WHERE TO LOOK
| Task | Location | Notes |
|------|----------|-------|
| Add new scene | `src/scenes/` + register in `game.ts` scene list | Extend `Phaser.Scene` |
| Add entity type | `src/entities/` | Inherits from `Tank` base or standalone |
| Add game logic system | `src/systems/` | Communicate via `EventBus` (publish-subscribe) |
| Change physics/speeds | `src/core/Physics.ts` | Centralized constants |
| Add tile/terrain type | `src/core/Types.ts` (TileType enum) + level JSON |
| Modify level data | `src/levels/level-XX.json` | Validate with `src/levels/schema.ts` |
| Add audio preset | `src/infra/audio/` | Web Audio oscillator-based, zero external files |
| Change UI settings | `src/store/settingsStore.ts` (Zustand) + `localStorage` |
| Add keyboard shortcut | `src/config/keybindings.default.ts` |
| Add i18n string | `src/infra/i18n/` (zh.json, en.json) |
| Modify theme/colors | `src/styles/neon-theme.css` (CSS vars) |

## CODE MAP
| Symbol | Type | Location | Role |
|--------|------|----------|------|
| `Tank` | class | `entities/Tank.ts` | Base tank (HP, direction, fire, movement) |
| `PlayerTank` | class | `entities/PlayerTank.ts` | Player-controlled tank (extends Tank) |
| `EnemyTank` | class | `entities/EnemyTank.ts` | AI-controlled tank (extends Tank, 4 types) |
| `EventBus` | module | `systems/EventBus.ts` | Type-safe publish-subscribe event bus |
| `GameEvent` | enum | `systems/EventBus.ts` | All game events (move/fire/collision/etc.) |
| `CollisionSystem` | class | `systems/CollisionSystem.ts` | Collision rules engine |
| `WaveSystem` | class | `systems/WaveSystem.ts` | Enemy wave spawning (per-level) |
| `AISystem` | class | `systems/AISystem.ts` | Enemy AI decision engine |
| `SoundSystem` | class | `systems/SoundSystem.ts` | Web Audio 8-bit sound synthesis |
| `InputSystem` | class | `systems/InputSystem.ts` | Keyboard + gamepad input abstraction |
| `Grid` | module | `core/Grid.ts` | 13×13 grid coordinate math |
| `ObjectPool` | class | `core/ObjectPool.ts` | Generic object pool (bullets, explosions) |

## CONVENTIONS
- **`@/` path alias** → `src/*` (tsconfig + vite + vitest)
- **Barrel exports**: `index.ts` in scenes/, entities/, core/, levels/ — but NOT systems/, store/, infra/
- **Strict TypeScript**: `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`, `noFallthroughCasesInSwitch`
- **Formatting**: Biome, 2-space indent, double quotes, trailing commas, lineWidth 100
- **Biome overrides**: `noNonNullAssertion: "off"`, `noForEach: "off"`, `noExplicitAny: "warn"`
- **Domain layer MUST NOT depend on Phaser** — only Presentation layer imports Phaser directly
- **Systems communicate via EventBus** — no direct cross-system calls

## ANTI-PATTERNS (THIS PROJECT)
- `console.log` in production code
- `as any` / `@ts-ignore` (lint warn, but avoid)
- Hardcoding game data (tank stats, tile properties) — use `src/config/` or `src/core/Physics.ts`
- Direct system-to-system calls — use `EventBus` instead
- Adding Phaser dependencies to `core/`, `entities/`, or `systems/` (except EventBus)

## COMMANDS
```bash
pnpm dev              # Vite dev server (localhost:5173)
pnpm build            # tsc --noEmit + vite build
pnpm preview          # Preview production build
pnpm test             # vitest (watch mode)
pnpm test --run       # vitest single run
pnpm test:coverage    # Coverage report
pnpm typecheck        # tsc --noEmit
pnpm lint             # biome check
pnpm format           # biome format --write
```

## NOTES
- 35 levels as JSON in `src/levels/`, validated by Zod schema
- Web Audio API synthesizes all 8-bit sounds — zero external audio files
- GameScene passes system instances to `SecondLoopSystem` for fixed-step physics
- Zustand manages UI-only state (settings, game overlays)
- PWA auto-register with vite-plugin-pwa (offline support)
- Tests mirror `src/` structure: `tests/unit/entities/Tank.test.ts` ↔ `src/entities/Tank.ts`
