import { Synthesizer } from "@/infra/audio/Synthesizer";
import { SoundType } from "@/infra/audio/presets";
import { GameEvent, off, on } from "@/systems/EventBus";

const EVENT_SOUND_MAP: ReadonlyMap<GameEvent, SoundType> = new Map([
  [GameEvent.PLAYER_FIRED, SoundType.FIRE],
  [GameEvent.ENEMY_FIRED, SoundType.FIRE],
  [GameEvent.COLLISION_BULLET_WALL, SoundType.HIT],
  [GameEvent.ENEMY_DESTROYED, SoundType.EXPLOSION],
  [GameEvent.BONUS_COLLECTED, SoundType.BONUS],
  [GameEvent.BONUS_SPAWNED, SoundType.BONUS_SPAWN],
  [GameEvent.WAVE_STARTED, SoundType.STAGE_START],
  [GameEvent.WAVE_COMPLETE, SoundType.STAGE_CLEAR],
  [GameEvent.GAME_OVER, SoundType.GAME_OVER],
]);

export class SoundSystem {
  private readonly synthesizer: Synthesizer;
  private readonly handlers: Array<{ event: GameEvent; handler: (...args: unknown[]) => void }>;
  private initialized = false;
  private sfxVolume = 0.7;
  private musicVolume = 0;

  constructor(synthesizer = new Synthesizer()) {
    this.synthesizer = synthesizer;
    this.handlers = [];
  }

  init(): void {
    if (this.initialized) return;

    this.synthesizer.init();
    this.synthesizer.setVolume(this.sfxVolume);

    for (const [event, soundType] of EVENT_SOUND_MAP) {
      const handler = (): void => {
        this.synthesizer.play(soundType);
      };
      on(event, handler);
      this.handlers.push({ event, handler });
    }

    this.initialized = true;
  }

  setSFXVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    this.synthesizer.setVolume(this.sfxVolume);
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, volume));
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }

  async resume(): Promise<void> {
    await this.synthesizer.resume();
  }

  destroy(): void {
    for (const { event, handler } of this.handlers) {
      off(event, handler);
    }

    this.handlers.length = 0;
    this.initialized = false;
  }
}
