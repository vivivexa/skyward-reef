// WebAudio synth: engine hum tied to speed, drift noise, boost whoosh, checkpoint chime,
// countdown beeps and a finish jingle. Everything is generated — no audio files — and the
// context only starts after the first user gesture, so autoplay policies never error.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let driftGain = null;
  let lastCheckpoint = -1;
  let lastLit = 0;
  let wasBoosting = false;
  let wasFinished = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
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
      // Looping noise for drift, gain driven per frame.
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1100;
      driftGain = ctx.createGain();
      driftGain.gain.value = 0;
      noise.connect(band);
      band.connect(driftGain);
      driftGain.connect(ctx.destination);
      noise.start();
    } catch {
      ctx = null; // audio is decoration; the game must never fail because of it
    }
  }

  function tone(freq, dur, type = 'sine', gain = 0.12, when = 0) {
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const start = ctx.currentTime + when;
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.setValueAtTime(gain, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    } catch { /* ignore */ }
  }

  function update(state) {
    if (!ctx || !state) return;
    try {
      const player = state.player;
      const racing = state.phase === 'racing';
      const ratio = Math.min(1, player.speed / 60);
      const freq = 52 + ratio * 178 + (player.boosting ? 26 : 0);
      engineOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.05);
      engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, ctx.currentTime, 0.05);
      engineGain.gain.setTargetAtTime(racing ? 0.028 + ratio * 0.03 : 0, ctx.currentTime, 0.08);
      driftGain.gain.setTargetAtTime(player.drifting && racing ? 0.09 : 0, ctx.currentTime, 0.05);

      if (player.boosting && !wasBoosting) tone(240, 0.28, 'sawtooth', 0.06);
      wasBoosting = player.boosting;

      if (state.lastCheckpoint !== lastCheckpoint && state.lastCheckpoint >= 0) {
        tone(880, 0.12, 'sine', 0.11);
        tone(1318, 0.16, 'sine', 0.1, 0.07);
      }
      lastCheckpoint = state.lastCheckpoint;

      if (state.phase === 'countdown') {
        const lit = state.countdownT > 2.2 ? 1 : state.countdownT > 1.2 ? 2 : 3;
        if (lit !== lastLit) tone(440, 0.14, 'square', 0.09);
        lastLit = lit;
      } else if (lastLit !== 0 && state.phase === 'racing') {
        tone(880, 0.3, 'square', 0.1);
        lastLit = 0;
      }

      if (state.phase === 'finished' && !wasFinished) {
        [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.12, i * 0.11));
      }
      wasFinished = state.phase === 'finished';
    } catch { /* ignore */ }
  }

  return { ensure, update };
}
