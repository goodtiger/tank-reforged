import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("phaser", () => ({
  Events: {
    EventEmitter: class EventEmitter {
      private listeners = new Map<string, Array<(...args: unknown[]) => void>>();

      on(event: string, handler: (...args: unknown[]) => void) {
        if (!this.listeners.has(event)) this.listeners.set(event, []);
        this.listeners.get(event)!.push(handler);
      }

      once(event: string, handler: (...args: unknown[]) => void) {
        const wrapped = (...args: unknown[]) => {
          handler(...args);
          this.off(event, wrapped);
        };
        this.on(event, wrapped);
      }

      emit(event: string, ...args: unknown[]) {
        for (const handler of [...(this.listeners.get(event) ?? [])]) handler(...args);
      }

      off(event: string, handler?: (...args: unknown[]) => void) {
        if (!handler) {
          this.listeners.delete(event);
          return;
        }
        this.listeners.set(event, (this.listeners.get(event) ?? []).filter((current) => current !== handler));
      }

      removeAllListeners() {
        this.listeners.clear();
      }
    },
  },
}));

import { AudioContextManager } from "@/infra/audio/AudioContext";
import { Synthesizer } from "@/infra/audio/Synthesizer";
import { SOUND_PRESETS, SoundType } from "@/infra/audio/presets";
import { GameEvent, emit, eventBus } from "@/systems/EventBus";
import { SoundSystem } from "@/systems/SoundSystem";

class MockAudioParam {
  value: number;
  readonly setValueAtTime = vi.fn((value: number) => {
    this.value = value;
  });
  readonly linearRampToValueAtTime = vi.fn((value: number) => {
    this.value = value;
  });
  readonly exponentialRampToValueAtTime = vi.fn((value: number) => {
    this.value = value;
  });

  constructor(value: number) {
    this.value = value;
  }
}

class MockGainNode {
  readonly gain = new MockAudioParam(1);
  readonly connect = vi.fn();
}

class MockOscillatorNode {
  type: OscillatorType = "sine";
  readonly frequency = new MockAudioParam(440);
  readonly connect = vi.fn();
  readonly start = vi.fn();
  readonly stop = vi.fn();
}

class MockAudioContext {
  static instances: MockAudioContext[] = [];

  currentTime = 10;
  destination = {};
  state: AudioContextState = "suspended";
  readonly resume = vi.fn(async () => {
    this.state = "running";
  });
  readonly createdGains: MockGainNode[] = [];
  readonly createdOscillators: MockOscillatorNode[] = [];

  constructor() {
    MockAudioContext.instances.push(this);
  }

  createGain(): MockGainNode {
    const gain = new MockGainNode();
    this.createdGains.push(gain);
    return gain;
  }

  createOscillator(): MockOscillatorNode {
    const oscillator = new MockOscillatorNode();
    this.createdOscillators.push(oscillator);
    return oscillator;
  }
}

function resetAudioContextSingleton(): void {
  const managerClass = AudioContextManager as unknown as { instance: AudioContextManager | null };
  managerClass.instance = null;
}

describe("SoundSynth", () => {
  beforeEach(() => {
    resetAudioContextSingleton();
    MockAudioContext.instances = [];
    vi.spyOn(window, "addEventListener");
    vi.spyOn(window, "removeEventListener");
    Object.defineProperty(window, "AudioContext", {
      configurable: true,
      writable: true,
      value: MockAudioContext,
    });
    Object.defineProperty(window, "webkitAudioContext", {
      configurable: true,
      writable: true,
      value: MockAudioContext,
    });
  });

  afterEach(() => {
    eventBus.removeAllListeners();
    resetAudioContextSingleton();
    vi.restoreAllMocks();
  });

  it("creates a singleton AudioContext and master gain", () => {
    const first = AudioContextManager.getInstance();
    const second = AudioContextManager.getInstance();
    const context = MockAudioContext.instances[0];

    expect(first).toBe(second);
    expect(MockAudioContext.instances).toHaveLength(1);
    expect(context.createdGains).toHaveLength(1);
    expect(context.createdGains[0].connect).toHaveBeenCalledWith(context.destination);
  });

  it("plays every sound preset with oscillator and gain envelopes", () => {
    const synth = new Synthesizer();
    synth.init();

    for (const soundType of Object.values(SoundType)) {
      synth.play(soundType);
    }

    const context = MockAudioContext.instances[0];
    expect(context.createdOscillators).toHaveLength(Object.values(SoundType).length);

    const fireOscillator = context.createdOscillators[0];
    expect(fireOscillator.type).toBe(SOUND_PRESETS[SoundType.FIRE].type);
    expect(fireOscillator.frequency.setValueAtTime).toHaveBeenCalledWith(800, 10);
    expect(fireOscillator.frequency.exponentialRampToValueAtTime).toHaveBeenCalledWith(200, 10.08);
    expect(fireOscillator.start).toHaveBeenCalledWith(10);
    expect(fireOscillator.stop).toHaveBeenCalledWith(10.098);
  });

  it("sets master volume through Synthesizer", () => {
    const synth = new Synthesizer();
    synth.init();
    synth.setVolume(0.35);

    const context = MockAudioContext.instances[0];
    expect(context.createdGains[0].gain.value).toBe(0.35);

    synth.setVolume(2);
    expect(context.createdGains[0].gain.value).toBe(1);
  });

  it("resumes suspended AudioContext on first user gesture", async () => {
    AudioContextManager.getInstance();
    const context = MockAudioContext.instances[0];
    const pointerHandler = vi.mocked(window.addEventListener).mock.calls.find(([event]) => event === "pointerdown")?.[1];

    expect(pointerHandler).toBeTypeOf("function");
    (pointerHandler as EventListener)(new Event("pointerdown"));
    await Promise.resolve();

    expect(context.resume).toHaveBeenCalled();
    expect(window.removeEventListener).toHaveBeenCalledWith("pointerdown", pointerHandler);
  });

  it("maps game events to synthesized sound effects", () => {
    const synth = {
      init: vi.fn(),
      play: vi.fn(),
      setVolume: vi.fn(),
      resume: vi.fn(),
    } as unknown as Synthesizer;
    const soundSystem = new SoundSystem(synth);

    soundSystem.init();
    emit(GameEvent.PLAYER_FIRED);
    emit(GameEvent.BONUS_SPAWNED);
    emit(GameEvent.GAME_OVER);

    expect(synth.play).toHaveBeenNthCalledWith(1, SoundType.FIRE);
    expect(synth.play).toHaveBeenNthCalledWith(2, SoundType.BONUS_SPAWN);
    expect(synth.play).toHaveBeenNthCalledWith(3, SoundType.GAME_OVER);

    soundSystem.destroy();
    emit(GameEvent.PLAYER_FIRED);
    expect(synth.play).toHaveBeenCalledTimes(3);
  });
});
