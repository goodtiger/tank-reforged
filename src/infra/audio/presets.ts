export enum SoundType {
  FIRE = "fire",
  HIT = "hit",
  EXPLOSION = "explosion",
  BONUS = "bonus",
  BONUS_SPAWN = "bonus_spawn",
  STAGE_START = "stage_start",
  STAGE_CLEAR = "stage_clear",
  GAME_OVER = "game_over",
  ENGINE = "engine",
  TANK_HIT = "tank_hit",
}

export interface SoundPreset {
  type: OscillatorType;
  startFrequency: number;
  endFrequency: number;
  durationMs: number;
  peakGain: number;
  noiseLike?: boolean;
}

export const SOUND_PRESETS: Readonly<Record<SoundType, SoundPreset>> = {
  [SoundType.FIRE]: {
    type: "square",
    startFrequency: 800,
    endFrequency: 200,
    durationMs: 80,
    peakGain: 0.28,
  },
  [SoundType.HIT]: {
    type: "square",
    startFrequency: 400,
    endFrequency: 100,
    durationMs: 50,
    peakGain: 0.22,
  },
  [SoundType.EXPLOSION]: {
    type: "sawtooth",
    startFrequency: 150,
    endFrequency: 30,
    durationMs: 300,
    peakGain: 0.38,
  },
  [SoundType.BONUS]: {
    type: "square",
    startFrequency: 523,
    endFrequency: 1047,
    durationMs: 200,
    peakGain: 0.24,
  },
  [SoundType.BONUS_SPAWN]: {
    type: "triangle",
    startFrequency: 600,
    endFrequency: 900,
    durationMs: 150,
    peakGain: 0.2,
  },
  [SoundType.STAGE_START]: {
    type: "square",
    startFrequency: 262,
    endFrequency: 523,
    durationMs: 800,
    peakGain: 0.2,
  },
  [SoundType.STAGE_CLEAR]: {
    type: "square",
    startFrequency: 523,
    endFrequency: 1047,
    durationMs: 500,
    peakGain: 0.22,
  },
  [SoundType.GAME_OVER]: {
    type: "sawtooth",
    startFrequency: 400,
    endFrequency: 100,
    durationMs: 1200,
    peakGain: 0.24,
  },
  [SoundType.ENGINE]: {
    type: "triangle",
    startFrequency: 60,
    endFrequency: 80,
    durationMs: 100,
    peakGain: 0.12,
  },
  [SoundType.TANK_HIT]: {
    type: "sawtooth",
    startFrequency: 200,
    endFrequency: 50,
    durationMs: 100,
    peakGain: 0.3,
    noiseLike: true,
  },
} as const;
