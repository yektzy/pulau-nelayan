// Pulau Nelayan — procedural sounds, all synthesized with WebAudio.
// No audio files: waves, splashes, bites and jingles are built from
// oscillators and filtered noise, and stay silent until the player
// interacts (browsers block audio before a gesture).
export function createAudio() {
  const audio = { ctx: null, muted: false, waveGain: null };

  audio.unlock = () => {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audio.ctx = new Ctx();
      // Gentle looping waves: brown noise through a low-pass filter,
      // its gain breathing slowly like surf.
      const len = audio.ctx.sampleRate * 2;
      const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
      const source = audio.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      audio.waveGain = audio.ctx.createGain();
      audio.waveGain.gain.value = 0.05;
      const lfo = audio.ctx.createOscillator();
      lfo.frequency.value = 0.11;
      const lfoGain = audio.ctx.createGain();
      lfoGain.gain.value = 0.025;
      lfo.connect(lfoGain);
      lfoGain.connect(audio.waveGain.gain);
      source.connect(filter);
      filter.connect(audio.waveGain);
      audio.waveGain.connect(audio.ctx.destination);
      source.start();
      lfo.start();
    } catch {
      audio.ctx = null;
    }
  };

  audio.tone = (freq, dur, type = 'sine', vol = 0.12, when = 0) => {
    if (!audio.ctx || audio.muted) return;
    try {
      const t0 = audio.ctx.currentTime + when;
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(audio.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Sound is garnish; a failure never breaks the game.
    }
  };

  audio.splash = () => {
    if (!audio.ctx || audio.muted) return;
    try {
      const len = Math.floor(audio.ctx.sampleRate * 0.25);
      const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const source = audio.ctx.createBufferSource();
      source.buffer = buffer;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      const gain = audio.ctx.createGain();
      gain.gain.value = 0.16;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(audio.ctx.destination);
      source.start();
    } catch {
      // See above.
    }
  };

  audio.bite = () => {
    audio.tone(880, 0.09, 'sine', 0.14);
    audio.tone(1318, 0.12, 'sine', 0.12, 0.08);
  };
  audio.caught = () => {
    audio.tone(523, 0.12, 'triangle', 0.14);
    audio.tone(659, 0.12, 'triangle', 0.14, 0.1);
    audio.tone(784, 0.2, 'triangle', 0.14, 0.2);
  };
  audio.board = () => audio.splash();
  audio.win = () => {
    [523, 659, 784, 1047].forEach((f, i) => audio.tone(f, 0.22, 'triangle', 0.15, i * 0.13));
  };
  return audio;
}
