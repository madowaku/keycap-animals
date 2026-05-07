const MODES = Object.freeze({
  animal: {
    wave: "triangle",
    scale: [196, 220, 247, 294, 330],
    chirp: 1.5,
    filter: 1200,
    duration: 0.105,
    gain: 0.42,
  },
  mechanical: {
    wave: "square",
    scale: [110, 147, 165, 196, 220],
    chirp: 0.45,
    filter: 2600,
    duration: 0.055,
    gain: 0.36,
  },
  puni: {
    wave: "sine",
    scale: [174, 196, 233, 262, 311],
    chirp: 0.72,
    filter: 900,
    duration: 0.13,
    gain: 0.34,
  },
  cyber: {
    wave: "sawtooth",
    scale: [262, 330, 392, 494, 659],
    chirp: 1.18,
    filter: 3600,
    duration: 0.075,
    gain: 0.3,
  },
  pentatonic: {
    wave: "sine",
    scale: [262, 294, 330, 392, 440],
    chirp: 1,
    filter: 1800,
    duration: 0.12,
    gain: 0.38,
  },
});

const DEFAULT_MODE = "animal";
const DEFAULT_VOLUME = 0.45;
const INPUT_EVENTS = ["pointerdown", "keydown", "touchstart"];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const hashKey = (key = "") => {
  const text = String(key);
  let hash = 0;

  for (let index = 0; index < text.length; index += 1) {
    hash = (hash * 31 + text.charCodeAt(index)) >>> 0;
  }

  return hash;
};

const createNoiseBuffer = (context, duration) => {
  const length = Math.max(1, Math.floor(context.sampleRate * duration));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);

  for (let index = 0; index < length; index += 1) {
    data[index] = Math.random() * 2 - 1;
  }

  return buffer;
};

export function createSoundLab(options = {}) {
  const AudioContextClass =
    globalThis.AudioContext || globalThis.webkitAudioContext;

  let context = null;
  let masterGain = null;
  let mode = MODES[options.mode] ? options.mode : DEFAULT_MODE;
  let volume = clamp(Number(options.volume ?? DEFAULT_VOLUME), 0, 1);
  let muted = Boolean(options.muted);
  let disposed = false;

  const applyVolume = () => {
    if (!masterGain || !context) return;

    const targetVolume = muted ? 0 : volume;
    masterGain.gain.cancelScheduledValues(context.currentTime);
    masterGain.gain.setTargetAtTime(targetVolume, context.currentTime, 0.015);
  };

  const ensureContext = () => {
    if (disposed || !AudioContextClass) return null;

    if (!context) {
      context = new AudioContextClass();
      masterGain = context.createGain();
      masterGain.gain.value = muted ? 0 : volume;
      masterGain.connect(context.destination);
    }

    return context;
  };

  const resume = async () => {
    const audioContext = ensureContext();

    if (!audioContext || audioContext.state !== "suspended") {
      return audioContext;
    }

    try {
      await audioContext.resume();
    } catch {
      return audioContext;
    }

    return audioContext;
  };

  const unlockOnInput = () => {
    void resume();
  };

  INPUT_EVENTS.forEach((eventName) => {
    globalThis.addEventListener?.(eventName, unlockOnInput, {
      passive: true,
    });
  });

  const playTone = (key = "") => {
    const audioContext = ensureContext();

    if (!audioContext || !masterGain || muted || disposed) return;

    if (audioContext.state === "suspended") {
      void audioContext.resume();
    }

    const settings = MODES[mode];
    const hash = hashKey(key);
    const baseFrequency = settings.scale[hash % settings.scale.length];
    const octave = hash % 7 === 0 ? 2 : 1;
    const detune = ((hash % 17) - 8) * 3;
    const now = audioContext.currentTime;
    const duration = settings.duration + (hash % 4) * 0.008;
    const end = now + duration;
    const frequency = baseFrequency * octave;

    const oscillator = audioContext.createOscillator();
    const toneGain = audioContext.createGain();
    const filter = audioContext.createBiquadFilter();

    oscillator.type = settings.wave;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(40, frequency * settings.chirp),
      end,
    );
    oscillator.detune.setValueAtTime(detune, now);

    filter.type = mode === "mechanical" ? "highpass" : "lowpass";
    filter.frequency.setValueAtTime(settings.filter + (hash % 6) * 90, now);
    filter.Q.setValueAtTime(mode === "cyber" ? 5 : 1.5, now);

    toneGain.gain.setValueAtTime(0.0001, now);
    toneGain.gain.exponentialRampToValueAtTime(settings.gain, now + 0.008);
    toneGain.gain.exponentialRampToValueAtTime(0.0001, end);

    oscillator.connect(filter);
    filter.connect(toneGain);
    toneGain.connect(masterGain);

    if (mode === "mechanical" || mode === "cyber") {
      const noise = audioContext.createBufferSource();
      const noiseGain = audioContext.createGain();
      const noiseFilter = audioContext.createBiquadFilter();

      noise.buffer = createNoiseBuffer(audioContext, duration);
      noiseFilter.type = "bandpass";
      noiseFilter.frequency.setValueAtTime(
        mode === "cyber" ? 4200 + (hash % 8) * 140 : 1800 + (hash % 5) * 120,
        now,
      );
      noiseFilter.Q.setValueAtTime(mode === "cyber" ? 7 : 3, now);
      noiseGain.gain.setValueAtTime(mode === "cyber" ? 0.045 : 0.06, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, end);

      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(masterGain);
      noise.start(now);
      noise.stop(end);
    }

    oscillator.start(now);
    oscillator.stop(end);
  };

  return {
    modes: Object.keys(MODES),
    playKey(key) {
      playTone(key);
    },
    resume,
    setMode(nextMode) {
      if (MODES[nextMode]) {
        mode = nextMode;
      }

      return mode;
    },
    getMode() {
      return mode;
    },
    setVolume(nextVolume) {
      volume = clamp(Number(nextVolume), 0, 1);
      applyVolume();

      return volume;
    },
    getVolume() {
      return volume;
    },
    setMuted(nextMuted) {
      muted = Boolean(nextMuted);
      applyVolume();

      return muted;
    },
    toggleMute() {
      muted = !muted;
      applyVolume();

      return muted;
    },
    isMuted() {
      return muted;
    },
    dispose() {
      disposed = true;
      INPUT_EVENTS.forEach((eventName) => {
        globalThis.removeEventListener?.(eventName, unlockOnInput);
      });

      if (context) {
        void context.close();
      }

      context = null;
      masterGain = null;
    },
  };
}
