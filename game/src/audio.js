// Tiny WebAudio synth: engine hum, scan pings, a discovery chord, and a
// hull-warning buzz. No audio files, nothing to load.

export function makeAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    return ctx;
  }

  function blip(freq, seconds, type, gain, slideTo) {
    const c = ensure();
    if (!c) return;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + seconds);
    g.gain.setValueAtTime(gain || 0.08, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + seconds);
    osc.connect(g).connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + seconds + 0.02);
  }

  return {
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume();
    },
    engine(on, boosting) {
      if (!ctx || !engineGain) return;
      const target = on ? (boosting ? 0.05 : 0.028) : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(boosting ? 82 : 58, ctx.currentTime, 0.1);
    },
    scanTick(progress) {
      blip(520 + progress * 420, 0.07, 'sine', 0.045);
    },
    discovery() {
      blip(660, 0.22, 'sine', 0.09);
      setTimeout(() => blip(880, 0.26, 'sine', 0.09), 90);
      setTimeout(() => blip(1320, 0.34, 'triangle', 0.07), 190);
    },
    hazard() {
      blip(140, 0.12, 'square', 0.03, 90);
    },
    depot() {
      blip(440, 0.18, 'triangle', 0.06, 660);
    },
    fanfare() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.4, 'triangle', 0.09), i * 140));
    },
    lose() {
      blip(320, 0.7, 'sawtooth', 0.06, 60);
    },
  };
}
