/**
 * Web Audio synthesized sound effects (PRD §10): arrow release, balloon pop,
 * combo chime, UI click, countdown beep, game-over sting.
 * No audio before first user gesture; failures are silent (game continues).
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  enabled: boolean;

  constructor(enabled: boolean) {
    this.enabled = enabled;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /** Call from any user-gesture handler to unlock audio (autoplay policy). */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => undefined);
      return;
    }
    try {
      const AC = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  private ready(): boolean {
    return this.enabled && !!this.ctx && !!this.master && this.ctx.state !== "closed";
  }

  private tone(freq: number, durationMs: number, type: OscillatorType, gain: number, slideTo?: number, delayMs = 0): void {
    if (!this.ready()) return;
    const ctx = this.ctx as AudioContext;
    const t0 = ctx.currentTime + delayMs / 1000;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + durationMs / 1000);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + durationMs / 1000);
    osc.connect(g).connect(this.master as GainNode);
    osc.start(t0);
    osc.stop(t0 + durationMs / 1000 + 0.02);
  }

  private noiseBurst(durationMs: number, gain: number, filterFreq: number, type: BiquadFilterType): void {
    if (!this.ready()) return;
    const ctx = this.ctx as AudioContext;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor((ctx.sampleRate * durationMs) / 1000));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const decay = Math.pow(1 - i / len, 2.2);
      data[i] = (Math.random() * 2 - 1) * decay;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + durationMs / 1000);
    src.connect(filter).connect(g).connect(this.master as GainNode);
    src.start(t0);
  }

  private noise(durationMs: number, gain: number, filterFreq: number, delayMs = 0): void {
    if (!this.ready()) return;
    const ctx = this.ctx as AudioContext;
    const t0 = ctx.currentTime + delayMs / 1000;
    const len = Math.max(1, Math.floor((ctx.sampleRate * durationMs) / 1000));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + durationMs / 1000);
    src.connect(filter).connect(g).connect(this.master as GainNode);
    src.start(t0);
  }

  click(): void {
    this.tone(660, 60, "sine", 0.1, 520);
  }

  /** Short, subtle bowstring twang (no harsh noise). */
  shoot(): void {
    this.tone(210, 90, "triangle", 0.14, 75);
    this.tone(420, 45, "sine", 0.05, 260);
  }

  /**
   * Dry rubber balloon pop: a 60–100 ms high transient with a tiny pitched
   * tick — no bass boom, no reverb tail. Slight random pitch per pop so
   * rapid pops don't machine-gun at one frequency.
   */
  pop(): void {
    const jitter = 0.92 + Math.random() * 0.16;
    this.noiseBurst(80, 0.4, 2600, "highpass");
    this.tone(820 * jitter, 65, "sine", 0.16, 240 * jitter);
  }

  miss(): void {
    this.tone(170, 120, "triangle", 0.08, 110);
  }

  combo(multiplier: number): void {
    const base = multiplier >= 5 ? 880 : multiplier >= 3 ? 740 : 620;
    this.tone(base, 110, "triangle", 0.2);
    this.tone(base * 1.335, 130, "triangle", 0.2, undefined, 80);
    if (multiplier >= 3) this.tone(base * 1.5, 170, "triangle", 0.18, undefined, 160);
  }

  countdownBeep(final: boolean): void {
    this.tone(final ? 880 : 440, final ? 260 : 130, "square", 0.18);
  }

  gameOver(): void {
    this.tone(523, 160, "triangle", 0.2);
    this.tone(659, 160, "triangle", 0.2, undefined, 140);
    this.tone(784, 300, "triangle", 0.22, undefined, 280);
  }
}
