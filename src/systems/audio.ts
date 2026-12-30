import type { ShopSettings, WeatherMode } from '../data/types';

/**
 * Retro Hong Kong Lo-Fi Web Audio Engine:
 * - Warm electric-piano / pentatonic nostalgic Cantopop-style chord loop
 * - Dynamic rain / typhoon wind ambience + subtle refrigerator hum
 * - Crisp tactile Foley SFX (shutter, bottle clink, sizzle, register bell, cat purr, coin)
 * - zh-HK Cantonese Web Speech TTS with cute synth blip fallback
 */
export class ShopAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private humGain: GainNode | null = null;
  private bgmTimer: number | null = null;
  private chordStep = 0;

  public enabled = true;
  public voiceMode: 'tts' | 'blip' | 'off' = 'tts';
  public sfxVol = 0.78;
  public bgmVol = 0.32;
  public voiceVol = 0.75;

  public applySettings(settings: ShopSettings): void {
    this.sfxVol = settings.sfxVol;
    this.bgmVol = settings.bgmVol;
    this.voiceVol = settings.voiceVol;
    this.voiceMode = settings.voiceMode;
    this.syncGains();
  }

  public unlock(): void {
    try {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.9 : 0;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVol;
      this.sfxGain.connect(this.masterGain);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmVol;
      this.bgmGain.connect(this.masterGain);

      // Pink noise buffer for rain & typhoon ambience
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.055;
      }
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = noiseBuffer;
      rainSrc.loop = true;

      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1050;
      rainFilter.Q.value = 0.6;

      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0.0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      rainSrc.start();

      // Subtle vintage fridge compressor hum
      const humOsc = this.ctx.createOscillator();
      humOsc.type = 'sine';
      humOsc.frequency.value = 100;
      this.humGain = this.ctx.createGain();
      this.humGain.gain.value = 0.012;
      humOsc.connect(this.humGain);
      this.humGain.connect(this.masterGain);
      humOsc.start();

      this.startLoFiBgmLoop();
      this.syncGains();
    } catch {
      // Gracefully continue without audio in restricted contexts
    }
  }

  private syncGains(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.enabled ? 0.9 : 0, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.05);
    this.bgmGain.gain.setTargetAtTime(this.bgmVol, now, 0.08);
  }

  public setEnabled(on: boolean): void {
    this.enabled = on;
    this.syncGains();
  }

  public setWeatherAmbience(mode: WeatherMode): void {
    if (!this.ctx || !this.rainGain) return;
    const target = mode === 'typhoon' ? 0.42 : mode === 'storm' ? 0.28 : mode === 'rain' ? 0.14 : 0.0;
    this.rainGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
  }

  private startLoFiBgmLoop(): void {
    if (this.bgmTimer !== null) return;
    // Nostalgic warm HK City-Pop / Lo-Fi progression: Fmaj7 -> Em7 -> Dm7 -> Cmaj7 (pentatonic melody)
    const chords = [
      [349.23, 440.0, 523.25, 659.25], // Fmaj7
      [329.63, 392.0, 493.88, 587.33], // Em7
      [293.66, 349.23, 440.0, 523.25], // Dm7
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
    ];
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

    const playBar = () => {
      if (!this.ctx || !this.bgmGain || !this.enabled || this.bgmVol <= 0.01) return;
      if (this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const chord = chords[this.chordStep % chords.length];
      this.chordStep++;

      // Warm Rhodes chord pad
      chord.forEach((freq, idx) => {
        if (!this.ctx || !this.bgmGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.value = freq * 0.5;
        filter.type = 'lowpass';
        filter.frequency.value = 1100;

        gain.gain.setValueAtTime(0.0001, now + idx * 0.04);
        gain.gain.exponentialRampToValueAtTime(0.055, now + idx * 0.04 + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.3);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.bgmGain);
        osc.start(now + idx * 0.04);
        osc.stop(now + 2.45);
      });

      // Gentle pentatonic bell pluck on beat 2 & beat 4
      [0.6, 1.35, 1.95].forEach((offset, i) => {
        if (!this.ctx || !this.bgmGain || Math.random() > 0.72) return;
        const note = pentatonic[(this.chordStep * 2 + i) % pentatonic.length];
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = note;
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.045, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + offset + 0.65);
        osc.connect(gain);
        gain.connect(this.bgmGain);
        osc.start(now + offset);
        osc.stop(now + offset + 0.7);
      });
    };

    playBar();
    this.bgmTimer = window.setInterval(playBar, 2500);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    vol = 0.22,
    delay = 0,
    slideTo?: number,
  ): void {
    if (!this.ctx || !this.sfxGain || !this.enabled) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playPop(): void {
    this.playTone(420, 0.11, 'sine', 0.24, 0, 740);
  }

  public playSuccess(): void {
    this.playTone(523.25, 0.14, 'triangle', 0.22, 0);
    this.playTone(659.25, 0.14, 'triangle', 0.22, 0.08);
    this.playTone(783.99, 0.24, 'triangle', 0.24, 0.16);
  }

  public playError(): void {
    this.playTone(230, 0.14, 'sawtooth', 0.15, 0, 170);
    this.playTone(170, 0.18, 'sawtooth', 0.14, 0.12, 130);
  }

  public playCashRegister(): void {
    // Classic mechanical drawer pop + bright metallic bell cha-ching!
    this.playTone(180, 0.08, 'square', 0.14, 0, 90);
    this.playTone(1318.5, 0.25, 'sine', 0.26, 0.06);
    this.playTone(2093.0, 0.42, 'sine', 0.22, 0.11);
  }

  public playCoin(): void {
    this.playTone(1174.66, 0.12, 'sine', 0.22, 0);
    this.playTone(1567.98, 0.26, 'sine', 0.22, 0.07);
  }

  public playBottleClink(): void {
    this.playTone(1480, 0.09, 'sine', 0.2, 0, 1620);
    this.playTone(1960, 0.12, 'sine', 0.16, 0.05);
  }

  public playSizzle(): void {
    if (!this.ctx || !this.sfxGain || !this.enabled) return;
    const dur = 0.28;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.45)) * 0.35;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2600;
    src.connect(hp);
    hp.connect(this.sfxGain);
    src.start();
  }

  public playShutter(): void {
    for (let i = 0; i < 6; i++) {
      this.playTone(110 + i * 16, 0.08, 'sawtooth', 0.12, i * 0.065, 85 + i * 10);
    }
  }

  public playDoorChime(): void {
    this.playTone(880, 0.18, 'sine', 0.18, 0);
    this.playTone(659.25, 0.32, 'sine', 0.18, 0.14);
  }

  public playCatPurr(): void {
    this.playTone(460, 0.12, 'triangle', 0.2, 0, 620);
    this.playTone(540, 0.18, 'triangle', 0.16, 0.14, 480);
  }

  public playThunder(): void {
    this.playTone(72, 0.75, 'sawtooth', 0.24, 0, 38);
  }

  public speakCantonese(text: string, pitch = 1.0, rate = 1.02): void {
    if (!this.enabled || this.voiceMode === 'off' || this.voiceVol <= 0.02) return;
    // Play cute voice blips immediately for cozy game feel
    for (let i = 0; i < 3; i++) {
      this.playTone(320 * pitch + i * 45, 0.06, 'triangle', 0.12 * this.voiceVol, i * 0.065);
    }
    if (this.voiceMode !== 'tts' || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-HK';
      utter.pitch = pitch;
      utter.rate = rate;
      utter.volume = Math.min(1, this.voiceVol);
      const voices = window.speechSynthesis.getVoices();
      const hkVoice = voices.find((v) => v.lang.toLowerCase().includes('zh-hk') || v.lang.toLowerCase().includes('yue'));
      if (hkVoice) utter.voice = hkVoice;
      window.speechSynthesis.speak(utter);
    } catch {
      // SpeechSynthesis unavailable in headless browser
    }
  }
}
