const USER_GESTURE_EVENTS = ["pointerdown", "touchstart", "keydown"] as const;

type AudioContextWindow = Window &
  typeof globalThis & {
    webkitAudioContext?: typeof AudioContext;
  };

function clampVolume(volume: number): number {
  return Math.max(0, Math.min(1, volume));
}

export class AudioContextManager {
  private static instance: AudioContextManager | null = null;

  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private gestureListenersBound = false;
  private masterVolume = 0.7;

  static getManager(): AudioContextManager {
    if (!AudioContextManager.instance) {
      AudioContextManager.instance = new AudioContextManager();
    }

    return AudioContextManager.instance;
  }

  static getInstance(): AudioContext {
    return AudioContextManager.getManager().getInstance();
  }

  private constructor() {}

  getInstance(): AudioContext {
    if (!this.context) {
      const audioWindow = window as AudioContextWindow;
      const ContextCtor = audioWindow.AudioContext ?? audioWindow.webkitAudioContext;

      if (!ContextCtor) {
        throw new Error("Web Audio API is not supported in this browser");
      }

      this.context = new ContextCtor();
      this.masterGain = this.context.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(this.context.destination);
      this.bindGestureResume();
    }

    return this.context;
  }

  getMasterGain(): GainNode {
    this.getInstance();

    if (!this.masterGain) {
      throw new Error("Audio master gain failed to initialize");
    }

    return this.masterGain;
  }

  async resume(): Promise<void> {
    const audioContext = this.getInstance();

    if (audioContext.state === "suspended") {
      await audioContext.resume();
    }
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = clampVolume(volume);

    if (this.masterGain) {
      this.masterGain.gain.value = this.masterVolume;
    }
  }

  private bindGestureResume(): void {
    if (this.gestureListenersBound || typeof window === "undefined") return;

    this.gestureListenersBound = true;
    const resumeOnGesture = (): void => {
      void this.resume();
      for (const eventName of USER_GESTURE_EVENTS) {
        window.removeEventListener(eventName, resumeOnGesture);
      }
    };

    for (const eventName of USER_GESTURE_EVENTS) {
      window.addEventListener(eventName, resumeOnGesture, { once: true, passive: true });
    }
  }
}

export function getInstance(): AudioContext {
  return AudioContextManager.getInstance();
}

export function resume(): Promise<void> {
  return AudioContextManager.getManager().resume();
}

export function setMasterVolume(volume: number): void {
  AudioContextManager.getManager().setMasterVolume(volume);
}
