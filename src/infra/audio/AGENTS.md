# Audio — Web Audio Infrastructure

**Purpose:** 8-bit sound synthesis via Web Audio API. Zero external audio files.

## Files

| File | Role |
|------|------|
| `AudioContext.ts` | Singleton AudioContext lifecycle (suspend/resume) |
| `Synthesizer.ts` | Oscillator-based sound generation (square/sawtooth/triangle) |
| `presets.ts` | Sound presets: fire, hit, explosion, bonus, engine |
| `Chiptune.ts` | Melody engine for BGM (multi-voice chip music) |

## Sound Pipeline
```
SoundSystem (caller)
  → AudioContext (create/resume)
    → Synthesizer (oscillator + gain envelope)
      → presets.ts (frequency curves per sound type)
```

## Conventions
- `AudioContext` created on user gesture (play policy enforcement)
- Each sound = short-lived oscillator → gain ramp → auto-dispose
- SFX gain and BGM gain use separate channels for independent volume control

## Anti-Patterns
- Loading `.wav`/`.mp3` files (everything is synthesized)
- Blocking AudioContext creation during game loop
- Shared oscillators across sounds (each sound gets its own)
