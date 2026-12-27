// Sound effects synthesized in the browser with Web Audio, so there are no audio files to load.

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;
  private rainGain: GainNode | null = null;

  /** Browsers only allow audio after a tap/click/key press. */
  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, slideTo?: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.muted) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, freq = 800): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.muted) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master);
    src.start();
  }

  /** Chime that climbs the scale toward each cheer. */
  clear(score: number): void {
    const f = 523.25 * Math.pow(2, PENTA[(score - 1) % 10] / 12);
    this.tone(f, 0.18, 'triangle', 0.35);
    this.tone(f * 2, 0.12, 'sine', 0.12, 0.02);
  }

  bump(): void {
    this.tone(420, 0.3, 'triangle', 0.3, 0, 130);
    this.noise(0.15, 0.3, 600);
  }

  cheer(): void {
    [0, 4, 7, 12, 16].forEach((s, i) => this.tone(523.25 * Math.pow(2, s / 12), 0.16, 'triangle', 0.22, i * 0.07));
  }

  jump(): void {
    this.tone(320, 0.22, 'sine', 0.22, 0, 760);
    this.noise(0.12, 0.08, 3000);
  }

  doubleJump(): void {
    this.tone(520, 0.24, 'sine', 0.22, 0, 1180);
    this.tone(1040, 0.16, 'triangle', 0.1, 0.05, 1760);
  }

  /** A soft boing for a bouncing object, louder as it gets close. */
  boing(vol: number): void {
    this.tone(150, 0.16, 'sine', 0.2 * vol, 0, 290);
  }

  /** A heavy step of something large, louder as it gets close. */
  stomp(vol: number): void {
    this.tone(95, 0.18, 'sine', 0.42 * vol, 0, 48);
    this.noise(0.1, 0.3 * vol, 260);
  }

  /** Clearing something large. */
  huge(): void {
    [0, 7, 12, 19].forEach((s, i) => this.tone(392 * Math.pow(2, s / 12), 0.22, 'triangle', 0.22, i * 0.06));
  }

  /** Dirt rustling just before a plant shoots up. */
  rustle(): void {
    this.noise(0.22, 0.3, 420);
  }

  sprout(): void {
    this.tone(180, 0.22, 'triangle', 0.3, 0, 820);
    this.noise(0.12, 0.25, 900);
  }

  /** A cartoon whoops and a soft thud in the snow. */
  slip(): void {
    this.tone(620, 0.26, 'sine', 0.24, 0, 1250);
    this.tone(900, 0.24, 'sine', 0.2, 0.16, 190);
    this.noise(0.25, 0.35, 420);
  }

  /** Something fast is coming. */
  zoom(): void {
    this.tone(300, 0.55, 'sine', 0.14, 0, 1500);
    this.noise(0.5, 0.12, 3200);
  }

  /** A short fanfare for a power-up. */
  power(): void {
    [0, 5, 9, 12, 17, 21, 24].forEach((s, i) => this.tone(440 * Math.pow(2, s / 12), 0.22, 'triangle', 0.24, i * 0.07));
    [12, 17, 21, 29].forEach((s) => this.tone(440 * Math.pow(2, s / 12), 0.7, 'sine', 0.09, 0.52));
    this.noise(0.5, 0.12, 5000);
  }

  heart(): void {
    [0, 7, 12].forEach((s, i) => this.tone(587.33 * Math.pow(2, s / 12), 0.24, 'sine', 0.26, i * 0.1));
  }

  /** Twinkles while the rainbow power lasts. */
  twinkle(i: number): void {
    this.tone(880 * Math.pow(2, [0, 7, 4, 12, 9, 16, 7, 14][i % 8] / 12), 0.12, 'sine', 0.07);
  }

  pop(): void {
    this.tone(500, 0.1, 'sine', 0.3, 0, 1400);
    this.noise(0.08, 0.35, 4000);
  }

  slide(): void {
    this.tone(900, 0.32, 'sine', 0.2, 0, 240);
    this.noise(0.5, 0.22, 2200);
  }

  knock(): void {
    this.tone(240, 0.16, 'square', 0.16, 0, 90);
    this.tone(700, 0.3, 'triangle', 0.24, 0.04, 1500);
    this.noise(0.12, 0.4, 1200);
  }

  /** Steady rain and wind, from 0 (silent) to 1. */
  rain(level: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    if (!this.rainGain) {
      if (level <= 0) return;
      const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1500;
      this.rainGain = ctx.createGain();
      this.rainGain.gain.value = 0;
      src.connect(f).connect(this.rainGain).connect(this.master);
      src.start();
    }
    this.rainGain.gain.setTargetAtTime(level * 0.16, ctx.currentTime, 0.12);
  }

  /** A low, distant rumble. Kept soft so it is not scary. */
  thunder(): void {
    this.noise(1.6, 0.55, 190);
    this.tone(70, 1.1, 'sine', 0.22, 0.05, 38);
  }

  land(): void {
    this.tone(140, 0.12, 'sine', 0.25, 0, 80);
    this.noise(0.08, 0.15, 500);
  }

  gameOver(): void {
    [12, 7, 4, 0].forEach((s, i) => this.tone(392 * Math.pow(2, s / 12), 0.28, 'triangle', 0.25, i * 0.14));
  }
}

export const sfx = new Sfx();
