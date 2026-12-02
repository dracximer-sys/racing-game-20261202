// APEX RUSH — synthesized sound. No audio files: the engine hum,
// beeps, crashes and chimes are all built with WebAudio oscillators
// and filtered noise. Everything is guarded: with no AudioContext
// (or muted) the game is simply silent.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.engineOsc = null;
    this.engineGain = null;
    this.engineFilter = null;
  }

  /** Call from a user gesture; browsers block audio before one. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 420;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
    } catch {
      this.ctx = null;
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.engineGain) this.engineGain.gain.value = 0;
    return this.enabled;
  }

  /** Engine hum follows the player's speed; call once per frame. */
  update(race) {
    if (!this.ctx || !this.enabled || !this.engineGain) return;
    const racing = race.phase === 'racing';
    const speed = Math.abs(race.player.speed);
    const target = racing ? 0.02 + Math.min(0.06, speed * 0.00016) : 0;
    this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    this.engineOsc.frequency.setTargetAtTime(52 + speed * 0.32, this.ctx.currentTime, 0.08);
  }

  beep(freq, dur = 0.12, vol = 0.16) {
    if (!this.ctx || !this.enabled) return;
    try {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'square';
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start();
      o.stop(this.ctx.currentTime + dur);
    } catch { /* silent */ }
  }

  noise(dur = 0.2, vol = 0.22, freq = 900) {
    if (!this.ctx || !this.enabled) return;
    try {
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.value = vol;
      src.connect(f);
      f.connect(g);
      g.connect(this.ctx.destination);
      src.start();
    } catch { /* silent */ }
  }

  /** One race event → its sound. */
  play(event) {
    if (!this.enabled) return;
    switch (event.type) {
      case 'beep':
        this.beep(event.n === 1 ? 880 : 440, 0.14, 0.16);
        break;
      case 'go':
        this.beep(880, 0.35, 0.2);
        break;
      case 'lap':
        this.beep(660, 0.1, 0.14);
        setTimeout(() => this.beep(990, 0.16, 0.14), 110);
        break;
      case 'finish':
        this.beep(523, 0.14, 0.16);
        setTimeout(() => this.beep(659, 0.14, 0.16), 140);
        setTimeout(() => this.beep(784, 0.3, 0.16), 280);
        break;
      case 'crash':
      case 'bump':
      case 'wall':
        if (event.player !== false) this.noise(0.18, 0.2, 700);
        break;
      case 'boost':
        if (event.player) this.noise(0.35, 0.12, 2400);
        break;
      case 'overtake':
        this.beep(740, 0.09, 0.12);
        break;
      case 'nearmiss':
        this.beep(1180, 0.07, 0.12);
        setTimeout(() => this.beep(1560, 0.1, 0.1), 70);
        break;
      case 'oil':
        this.beep(220, 0.2, 0.1);
        break;
      default:
        break;
    }
  }
}
