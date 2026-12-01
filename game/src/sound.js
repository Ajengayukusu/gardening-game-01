// Small synthesised sounds, made with the Web Audio API and nothing else:
// no audio files, no network. Each effect is a short oscillator or filtered
// noise burst. Sound starts only after the first user gesture, as browsers
// require, and a mute toggle (M) silences it.

export function createSound() {
  let context = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.18;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, endFreq, duration, type, delay) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const start = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), start + duration);
    gain.gain.setValueAtTime(0.9, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function noise(duration, filterFreq, delay) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const start = ctx.currentTime + (delay || 0);
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.7, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  return {
    /** Call from any user gesture so the audio context may start. */
    unlock() {
      const ctx = ensure();
      if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    plant() {
      tone(320, 180, 0.12, 'triangle');
      tone(520, 640, 0.1, 'sine', 0.05);
    },
    water() {
      noise(0.28, 2400);
      tone(420, 260, 0.16, 'sine', 0.05);
    },
    harvest() {
      tone(660, 660, 0.1, 'sine');
      tone(880, 880, 0.12, 'sine', 0.08);
      tone(1320, 1320, 0.16, 'sine', 0.16);
    },
    pest() {
      tone(180, 90, 0.25, 'sawtooth');
    },
    shoo() {
      tone(500, 900, 0.12, 'square');
    },
    denied() {
      tone(160, 120, 0.14, 'square');
    },
    dawn() {
      tone(523, 523, 0.14, 'sine');
      tone(659, 659, 0.14, 'sine', 0.12);
      tone(784, 784, 0.22, 'sine', 0.24);
    },
    wither() {
      tone(300, 140, 0.3, 'triangle');
    },
    click() {
      tone(700, 700, 0.05, 'sine');
    },
  };
}
