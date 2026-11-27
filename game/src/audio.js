// Skylark Run — synthesised sound only: no audio files, no network.
// One job: an engine hum that follows throttle and speed, a ring chime, a
// crash thud and a landing jingle, all from WebAudio oscillators.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOscA = null;
  let engineOscB = null;
  let engineFilter = null;
  let engineGain = null;
  let windSource = null;
  let windGain = null;
  let windFilter = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);

      // Engine: two detuned saws through a low-pass, pitch follows throttle.
      engineOscA = ctx.createOscillator();
      engineOscA.type = 'sawtooth';
      engineOscA.frequency.value = 52;
      engineOscB = ctx.createOscillator();
      engineOscB.type = 'sawtooth';
      engineOscB.frequency.value = 55;
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOscA.connect(engineFilter);
      engineOscB.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engineOscA.start();
      engineOscB.start();

      // Wind: looped noise through a band-pass, louder the faster you fly.
      const noiseLen = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
      windSource = ctx.createBufferSource();
      windSource.buffer = noiseBuf;
      windSource.loop = true;
      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 700;
      windFilter.Q.value = 0.6;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSource.start();
      started = true;
      return true;
    } catch {
      return false;
    }
  }

  // Call from the first user gesture; browsers block audio before one.
  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume();
  }

  function setEngine(throttle, speed, onGround) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const base = 46 + throttle * 52 + speed * 0.55;
    engineOscA.frequency.setTargetAtTime(base, t, 0.08);
    engineOscB.frequency.setTargetAtTime(base * 1.007 + 2, t, 0.08);
    engineFilter.frequency.setTargetAtTime(320 + throttle * 900, t, 0.1);
    engineGain.gain.setTargetAtTime(onGround ? 0.02 + throttle * 0.05 : 0.05 + throttle * 0.075, t, 0.1);
    windGain.gain.setTargetAtTime(Math.min(0.14, Math.max(0, (speed - 12) * 0.0032)), t, 0.15);
    windFilter.frequency.setTargetAtTime(500 + speed * 22, t, 0.15);
  }

  function blip(freq, startAt, duration, type, volume) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime + startAt);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + startAt + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startAt + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(ctx.currentTime + startAt);
    osc.stop(ctx.currentTime + startAt + duration + 0.05);
  }

  function ringChime() {
    blip(659.25, 0, 0.5, 'sine', 0.32); // E5
    blip(987.77, 0.09, 0.6, 'sine', 0.3); // B5
    blip(1318.5, 0.18, 0.7, 'sine', 0.22); // E6
  }

  function landingJingle() {
    blip(523.25, 0, 0.4, 'triangle', 0.3); // C5
    blip(659.25, 0.12, 0.4, 'triangle', 0.3); // E5
    blip(783.99, 0.24, 0.6, 'triangle', 0.3); // G5
  }

  function crashThud() {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    // Noise burst.
    const len = Math.floor(ctx.sampleRate * 0.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = ctx.createGain();
    gain.gain.value = 0.7;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
    // Low sine dropping away.
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(90, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.5);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.6, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    osc.connect(og);
    og.connect(master);
    osc.start(t);
    osc.stop(t + 0.6);
    if (engineGain) engineGain.gain.setTargetAtTime(0, t, 0.05);
  }

  function setMuted(value) {
    muted = value;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  return { unlock, setEngine, ringChime, landingJingle, crashThud, setMuted, get started() { return started; } };
}
