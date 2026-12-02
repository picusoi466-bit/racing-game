// Cliffside Grand Prix — synthesized sound, no audio files.
// A WebAudio engine hum that rises with speed, a skid hiss, and short blips
// for laps and the countdown. Everything is generated; nothing is fetched.

export function createAudioEngine() {
  const engine = {
    ctx: null,
    muted: false,
    engineOsc: null,
    engineGain: null,
    skidGain: null,
    skidSource: null,
    started: false,
  };

  /** Start the audio context on the first user gesture. */
  engine.ensureStarted = function ensureStarted() {
    if (engine.started) {
      if (engine.ctx && engine.ctx.state === 'suspended') void engine.ctx.resume();
      return;
    }
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      engine.ctx = ctx;
      // Engine hum: two detuned sawtooths through a low-pass filter.
      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      const osc2 = ctx.createOscillator();
      osc2.type = 'square';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const gain = ctx.createGain();
      gain.gain.value = 0.0;
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc1.start();
      osc2.start();
      engine.engineOsc = osc1;
      engine.engineOsc2 = osc2;
      engine.engineFilter = filter;
      engine.engineGain = gain;
      // Skid hiss: looped noise buffer through a band-pass filter.
      const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 900;
      const skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      noise.connect(band);
      band.connect(skidGain);
      skidGain.connect(ctx.destination);
      noise.start();
      engine.skidGain = skidGain;
      engine.started = true;
    } catch {
      // Audio is decoration; a failure must never break the game.
      engine.started = false;
    }
  };

  /** Update the hum and hiss from the player's speed and drift state. */
  engine.update = function update(speedKmh, drifting, racing) {
    if (!engine.started || !engine.ctx || engine.muted) return;
    const t = engine.ctx.currentTime;
    const rpm = 50 + speedKmh * 0.9;
    engine.engineOsc.frequency.setTargetAtTime(rpm, t, 0.05);
    engine.engineOsc2.frequency.setTargetAtTime(rpm * 1.5 + 3, t, 0.05);
    engine.engineFilter.frequency.setTargetAtTime(300 + speedKmh * 4, t, 0.08);
    const targetGain = racing ? 0.045 + Math.min(0.05, speedKmh * 0.00012) : 0.0;
    engine.engineGain.gain.setTargetAtTime(targetGain, t, 0.1);
    engine.skidGain.gain.setTargetAtTime(drifting ? 0.05 : 0, t, 0.06);
  };

  /** Short blip: lap chime, countdown beep, finish fanfare note. */
  engine.blip = function blip(frequency, durationSeconds, type) {
    if (!engine.started || !engine.ctx || engine.muted) return;
    try {
      const ctx = engine.ctx;
      const osc = ctx.createOscillator();
      osc.type = type || 'sine';
      osc.frequency.value = frequency;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSeconds);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + durationSeconds);
    } catch {
      // Ignore audio errors.
    }
  };

  engine.setMuted = function setMuted(muted) {
    engine.muted = muted;
    if (engine.engineGain && engine.ctx) {
      engine.engineGain.gain.setTargetAtTime(0, engine.ctx.currentTime, 0.05);
    }
  };

  return engine;
}
