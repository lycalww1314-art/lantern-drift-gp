// Procedural sound: engine hum that follows your speed, drift squeal,
// item chimes, launch whooshes and a little festival melody loop — all
// synthesised with WebAudio, no audio files, muted with M.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.musicTimer = 0;
    this.noteIndex = 0;
  }

  ensureStarted() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch from speed.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'square';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 900;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter); this.engineOsc2.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  updateEngine(speed, boosting, drifting, racing) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const rpm = 55 + Math.abs(speed) * 0.42 + (boosting ? 55 : 0);
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 0.5 + 2, t, 0.06);
    this.engineGain.gain.setTargetAtTime(racing ? 0.045 + Math.abs(speed) / 9000 : 0, t, 0.1);
    if (drifting && Math.random() < 0.3) this.tone(1250 + Math.random() * 500, 0.07, 'sine', 0.012);
  }

  tone(freq, seconds, type = 'sine', volume = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t); osc.stop(t + seconds + 0.02);
  }

  noise(seconds, volume = 0.14, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * seconds, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource(); src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 1400;
    const gain = this.ctx.createGain(); gain.gain.value = volume;
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t);
  }

  play(event) {
    if (!this.ctx) return;
    switch (event.type) {
      case 'countBeep': this.tone(440, 0.16, 'square', 0.12); break;
      case 'go': this.tone(880, 0.5, 'square', 0.16); this.tone(1320, 0.5, 'sine', 0.1, null, 0.02); break;
      case 'rocket': this.noise(0.6, 0.18); this.tone(392, 0.6, 'sawtooth', 0.09, 1568); break;
      case 'bogged': this.tone(196, 0.55, 'square', 0.12, 98); this.noise(0.3, 0.08); break;
      case 'reset': this.tone(659, 0.22, 'triangle', 0.13, 988); break;
      case 'pickup': this.tone(740, 0.1, 'triangle', 0.14, 1180); break;
      case 'itemReady': this.tone(988, 0.12, 'triangle', 0.15); this.tone(1319, 0.18, 'triangle', 0.15, null, 0.09); break;
      case 'boost': case 'pad': this.noise(0.45, 0.16); this.tone(300, 0.45, 'sawtooth', 0.07, 900); break;
      case 'driftBoost': this.noise(0.35, 0.13); this.tone(event.tier === 2 ? 660 : 520, 0.35, 'triangle', 0.13, event.tier === 2 ? 1560 : 1040); break;
      case 'shield': this.tone(620, 0.3, 'sine', 0.14, 930); break;
      case 'shieldPop': this.tone(930, 0.25, 'sine', 0.16, 380); this.noise(0.2, 0.1); break;
      case 'drop': this.tone(240, 0.22, 'sine', 0.13, 120); break;
      case 'launch': this.tone(500, 0.55, 'triangle', 0.14, 1500); break;
      case 'hit': this.noise(0.4, 0.2); this.tone(180, 0.45, 'square', 0.13, 70); break;
      case 'bump': this.noise(0.12, 0.1); this.tone(120, 0.12, 'sine', 0.12, 70); break;
      case 'lap': this.tone(784, 0.14, 'triangle', 0.15); this.tone(1047, 0.22, 'triangle', 0.15, null, 0.11); break;
      case 'finish':
        [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.16, null, i * 0.15));
        break;
    }
  }

  // A gentle pentatonic festival loop under the race.
  updateMusic(dt, racing) {
    if (!this.ctx || this.muted || !racing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.34;
    const scale = [523, 587, 659, 784, 880, 784, 659, 587, 523, 440, 523, 659];
    const note = scale[this.noteIndex % scale.length];
    this.noteIndex++;
    this.tone(note, 0.3, 'triangle', 0.035);
    if (this.noteIndex % 4 === 0) this.tone(note / 2, 0.6, 'sine', 0.045);
  }
}
