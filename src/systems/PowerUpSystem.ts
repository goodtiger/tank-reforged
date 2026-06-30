import { CELL_SIZE, FREEZE_DURATION, SHOVEL_DURATION } from "@/core/Constants";
import { BonusType } from "@/core/Types";
import { Bonus } from "@/entities/Bonus";
import type { EnemyTank } from "@/entities/EnemyTank";
import type { Tank } from "@/entities/Tank";
import { GameEvent, emit } from "@/systems/EventBus";
import type Phaser from "phaser";

const HUD_HEIGHT = 48;
const SCALE = 4;
const RENDERED_CELL = CELL_SIZE * SCALE;

const BONUS_SPAWN_POSITIONS: { x: number; y: number }[] = [
  {
    x: 1 * RENDERED_CELL + RENDERED_CELL / 2,
    y: HUD_HEIGHT + 3 * RENDERED_CELL + RENDERED_CELL / 2,
  },
  {
    x: 3 * RENDERED_CELL + RENDERED_CELL / 2,
    y: HUD_HEIGHT + 3 * RENDERED_CELL + RENDERED_CELL / 2,
  },
  {
    x: 5 * RENDERED_CELL + RENDERED_CELL / 2,
    y: HUD_HEIGHT + 3 * RENDERED_CELL + RENDERED_CELL / 2,
  },
  {
    x: 7 * RENDERED_CELL + RENDERED_CELL / 2,
    y: HUD_HEIGHT + 3 * RENDERED_CELL + RENDERED_CELL / 2,
  },
  {
    x: 9 * RENDERED_CELL + RENDERED_CELL / 2,
    y: HUD_HEIGHT + 3 * RENDERED_CELL + RENDERED_CELL / 2,
  },
  {
    x: 11 * RENDERED_CELL + RENDERED_CELL / 2,
    y: HUD_HEIGHT + 3 * RENDERED_CELL + RENDERED_CELL / 2,
  },
  {
    x: 1 * RENDERED_CELL + RENDERED_CELL / 2,
    y: HUD_HEIGHT + 5 * RENDERED_CELL + RENDERED_CELL / 2,
  },
  {
    x: 5 * RENDERED_CELL + RENDERED_CELL / 2,
    y: HUD_HEIGHT + 5 * RENDERED_CELL + RENDERED_CELL / 2,
  },
  {
    x: 7 * RENDERED_CELL + RENDERED_CELL / 2,
    y: HUD_HEIGHT + 5 * RENDERED_CELL + RENDERED_CELL / 2,
  },
  {
    x: 11 * RENDERED_CELL + RENDERED_CELL / 2,
    y: HUD_HEIGHT + 5 * RENDERED_CELL + RENDERED_CELL / 2,
  },
  {
    x: 1 * RENDERED_CELL + RENDERED_CELL / 2,
    y: HUD_HEIGHT + 7 * RENDERED_CELL + RENDERED_CELL / 2,
  },
  {
    x: 3 * RENDERED_CELL + RENDERED_CELL / 2,
    y: HUD_HEIGHT + 7 * RENDERED_CELL + RENDERED_CELL / 2,
  },
  {
    x: 9 * RENDERED_CELL + RENDERED_CELL / 2,
    y: HUD_HEIGHT + 7 * RENDERED_CELL + RENDERED_CELL / 2,
  },
  {
    x: 11 * RENDERED_CELL + RENDERED_CELL / 2,
    y: HUD_HEIGHT + 7 * RENDERED_CELL + RENDERED_CELL / 2,
  },
  {
    x: 2 * RENDERED_CELL + RENDERED_CELL / 2,
    y: HUD_HEIGHT + 10 * RENDERED_CELL + RENDERED_CELL / 2,
  },
  {
    x: 10 * RENDERED_CELL + RENDERED_CELL / 2,
    y: HUD_HEIGHT + 10 * RENDERED_CELL + RENDERED_CELL / 2,
  },
];

export interface PowerUpSystemCallbacks {
  getAllEnemies: () => EnemyTank[];
  fortifyBase: (duration: number) => void;
}

export class PowerUpSystem {
  private _scene: Phaser.Scene;
  private _bonuses: Bonus[];
  private _callbacks: PowerUpSystemCallbacks;

  constructor(scene: Phaser.Scene, callbacks: PowerUpSystemCallbacks) {
    this._scene = scene;
    this._bonuses = [];
    this._callbacks = callbacks;
  }

  get bonuses(): ReadonlyArray<Bonus> {
    return this._bonuses;
  }

  spawnBonus(position: { x: number; y: number }, type: BonusType): Bonus {
    const bonus = new Bonus(this._scene, position.x, position.y, type);
    this._bonuses.push(bonus);
    emit(GameEvent.BONUS_SPAWNED, { type, x: position.x, y: position.y });
    return bonus;
  }

  spawnRandomBonus(): Bonus {
    const index = Math.floor(Math.random() * BONUS_SPAWN_POSITIONS.length);
    const position = BONUS_SPAWN_POSITIONS[index];
    const types: BonusType[] = [
      BonusType.STAR,
      BonusType.GRENADE,
      BonusType.CLOCK,
      BonusType.HELMET,
      BonusType.SHOVEL,
      BonusType.TANK,
    ];
    const type = types[Math.floor(Math.random() * types.length)];
    return this.spawnBonus(position, type);
  }

  collectBonus(bonus: Bonus, tank: Tank): void {
    const type = bonus.type;

    bonus.collect(tank);

    switch (type) {
      case BonusType.GRENADE: {
        const enemies = this._callbacks.getAllEnemies();
        for (const enemy of enemies) {
          if (!enemy.isDestroyed) {
            enemy.takeDamage(enemy.hp);
            emit(GameEvent.ENEMY_DESTROYED, {
              type: enemy.type,
              points: 0,
              isFlashing: false,
              x: enemy.sprite.x,
              y: enemy.sprite.y,
            });
          }
        }
        break;
      }
      case BonusType.CLOCK: {
        const enemies = this._callbacks.getAllEnemies();
        for (const enemy of enemies) {
          if (!enemy.isDestroyed && !enemy.isFrozen) {
            enemy.freeze();
            emit(GameEvent.ENEMY_FROZEN, { type: enemy.type, duration: FREEZE_DURATION });
            this._scene.time.delayedCall(FREEZE_DURATION, () => {
              if (!enemy.isDestroyed) {
                enemy.thaw();
                emit(GameEvent.ENEMY_THAWED, { type: enemy.type });
              }
            });
          }
        }
        break;
      }
      case BonusType.SHOVEL: {
        this._callbacks.fortifyBase(SHOVEL_DURATION);
        emit(GameEvent.BASE_FORTIFIED, { duration: SHOVEL_DURATION });
        this._scene.time.delayedCall(SHOVEL_DURATION, () => {
          emit(GameEvent.BASE_UNFORTIFIED);
        });
        break;
      }
    }
  }

  update(deltaTime: number): void {
    for (let i = this._bonuses.length - 1; i >= 0; i--) {
      const bonus = this._bonuses[i];
      if (bonus.isExpired || !bonus.active) {
        this._bonuses.splice(i, 1);
        continue;
      }
      bonus.update(deltaTime);
      if (bonus.isExpired) {
        this._bonuses.splice(i, 1);
      }
    }
  }

  clearAllBonuses(): void {
    for (const bonus of this._bonuses) {
      bonus.destroy();
    }
    this._bonuses = [];
  }
}
