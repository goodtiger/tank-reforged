import { AudioContextManager } from "@/infra/audio/AudioContext";
import { SOUND_PRESETS } from "@/infra/audio/presets";
import type { SoundPreset, SoundType } from "@/infra/audio/presets";

const RELEASE_SECONDS = 0.018;
const FREQUENCY_JITTER_HZ = 18;

function secondsFromMs(durationMs: number): number {
  return durationMs / 1000;
}

function clampVolume(volume: number): number {
  return Math.max(0, Math.min(1, volume));
}

export class Synthesizer {
  private readonly audioManager: AudioContextManager;
  private audioContext: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private initialized = false;

  constructor(audioManager = AudioContextManager.getManager()) {
    this.audioManager = audioManager;
  }

  init(): void {
    this.audioContext = this.audioManager.getInstance();
    this.masterGain = this.audioManager.getMasterGain();
    this.initialized = true;
  }

  play(type: SoundType): void {
    if (!this.initialized) {
      this.init();
    }

    if (!this.audioContext || !this.masterGain) return;

    const preset = SOUND_PRESETS[type];
    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();
    const now = this.audioContext.currentTime;
    const durationSeconds = secondsFromMs(preset.durationMs);
    const stopAt = now + durationSeconds + RELEASE_SECONDS;

    oscillator.type = preset.type;
    oscillator.frequency.setValueAtTime(preset.startFrequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(1, preset.endFrequency),
      now + durationSeconds,
    );

    gainNode.gain.setValueAtTime(0.001, now);
    gainNode.gain.linearRampToValueAtTime(preset.peakGain, now + 0.006);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + durationSeconds);

    oscillator.connect(gainNode);
    gainNode.connect(this.masterGain);

    if (preset.noiseLike) {
      this.applyNoiseLikeModulation(oscillator, preset, now, durationSeconds);
    }

    oscillator.start(now);
    oscillator.stop(stopAt);
  }

  setVolume(volume: number): void {
    this.audioManager.setMasterVolume(clampVolume(volume));
  }

  async resume(): Promise<void> {
    await this.audioManager.resume();
  }

  private applyNoiseLikeModulation(
    oscillator: OscillatorNode,
    preset: SoundPreset,
    startTime: number,
    durationSeconds: number,
  ): void {
    const midpoint = startTime + durationSeconds / 2;
    oscillator.frequency.linearRampToValueAtTime(
      Math.max(1, preset.startFrequency + FREQUENCY_JITTER_HZ),
      midpoint,
    );
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(1, preset.endFrequency),
      startTime + durationSeconds,
    );
  }
}
