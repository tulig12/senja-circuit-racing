// Senja Circuit — every sound is synthesised in the browser with WebAudio:
// the engine hum that rises with speed, the nitro whoosh, the checkpoint
// chime, the finish cheer. No audio files, nothing loaded from anywhere.

export function createAudio() {
  let ctx = null;
  let engineOsc = null, engineOsc2 = null, engineGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineOsc.connect(filter);
      engineOsc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      engineOsc2.start();
      started = true;
      return true;
    } catch {
      return false;
    }
  }

  function noiseBuffer(seconds) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function blip(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  return {
    // Call on the first user gesture; browsers need one before sound plays.
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    get muted() { return muted; },
    setSpeed(speed, boosting) {
      if (!ctx || muted || !started) return;
      const f = 55 + (speed / 260) * 165 + (boosting ? 45 : 0);
      engineOsc.frequency.setValueAtTime(f, ctx.currentTime);
      engineOsc2.frequency.setValueAtTime(f * 0.5 + 2, ctx.currentTime);
      engineGain.gain.setValueAtTime(0.045 + (speed / 260) * 0.05, ctx.currentTime);
    },
    chime() { blip(880, 0.18, 'sine', 0.18); setTimeout(() => blip(1318, 0.3, 'sine', 0.16), 90); },
    whoosh() {
      if (!ctx || muted) return;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(0.5);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(400, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(3200, ctx.currentTime + 0.4);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.22, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
      src.start();
    },
    thud() { blip(90, 0.16, 'triangle', 0.3, 45); },
    cheer() {
      if (!ctx || muted) return;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(1.4);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.28, ctx.currentTime + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.4);
      src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
      src.start();
      blip(523, 0.25, 'sine', 0.14);
      setTimeout(() => blip(659, 0.25, 'sine', 0.14), 120);
      setTimeout(() => blip(784, 0.5, 'sine', 0.16), 240);
    },
  };
}
