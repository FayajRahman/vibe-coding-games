export type EngineTone = 'v12' | 'v8' | 'race';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  // Engine synth nodes
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private engineActive = false;

  // Tire screech nodes
  private screechSource: AudioBufferSourceNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;

  // Nitro continuous jet nodes
  private nitroSource: AudioBufferSourceNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;
  private nitroGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private musicMuted = false;
  private sfxMuted = false;

  // Music sequencer
  private musicTimerId: number | null = null;
  private nextNoteTime = 0;
  private currentStep = 0;
  private musicPlaying = false;

  public setMuted(musicMuted: boolean, sfxMuted: boolean): void {
    this.musicMuted = musicMuted;
    this.sfxMuted = sfxMuted;
    if (this.ctx && this.musicGain && this.sfxGain) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.setTargetAtTime(musicMuted ? 0 : 0.28, now, 0.05);
      this.sfxGain.gain.setTargetAtTime(sfxMuted ? 0 : 0.72, now, 0.05);
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxMuted ? 0 : 0.72;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicMuted ? 0 : 0.28;
      this.musicGain.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.setupLoops();
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private setupLoops(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;

    // Engine loop
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 260;
    this.engineFilter.Q.value = 2.5;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 55;

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 110;

    this.engineSubOsc = this.ctx.createOscillator();
    this.engineSubOsc.type = 'sine';
    this.engineSubOsc.frequency.value = 27.5;

    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.5;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineSubOsc.connect(subGain);
    subGain.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);

    this.engineOsc1.start();
    this.engineOsc2.start();
    this.engineSubOsc.start();

    // Tire screech loop
    this.screechSource = this.ctx.createBufferSource();
    this.screechSource.buffer = this.noiseBuffer;
    this.screechSource.loop = true;

    this.screechFilter = this.ctx.createBiquadFilter();
    this.screechFilter.type = 'bandpass';
    this.screechFilter.frequency.value = 1450;
    this.screechFilter.Q.value = 6.5;

    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0;

    this.screechSource.connect(this.screechFilter);
    this.screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.sfxGain);
    this.screechSource.start();

    // Nitro continuous loop
    this.nitroSource = this.ctx.createBufferSource();
    this.nitroSource.buffer = this.noiseBuffer;
    this.nitroSource.loop = true;

    this.nitroFilter = this.ctx.createBiquadFilter();
    this.nitroFilter.type = 'bandpass';
    this.nitroFilter.frequency.value = 780;
    this.nitroFilter.Q.value = 1.4;

    this.nitroGain = this.ctx.createGain();
    this.nitroGain.gain.value = 0;

    this.nitroSource.connect(this.nitroFilter);
    this.nitroFilter.connect(this.nitroGain);
    this.nitroGain.connect(this.sfxGain);
    this.nitroSource.start();
  }

  public startDrivingAudio(): void {
    this.unlock();
    this.engineActive = true;
    this.startMusic();
  }

  public stopDrivingAudio(): void {
    this.engineActive = false;
    if (this.ctx && this.engineGain && this.screechGain && this.nitroGain) {
      const now = this.ctx.currentTime;
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0, now, 0.05);
      this.nitroGain.gain.setTargetAtTime(0, now, 0.06);
    }
  }

  public updateDrivingAudio(
    rpmRatio: number,
    speedRatio: number,
    steerAmount: number,
    nitroActive: boolean,
    engineTone: EngineTone,
  ): void {
    if (!this.ctx || !this.engineActive || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (
      this.engineOsc1 &&
      this.engineOsc2 &&
      this.engineSubOsc &&
      this.engineFilter &&
      this.engineGain
    ) {
      const baseHz = engineTone === 'v8' ? 42 : engineTone === 'race' ? 68 : 54;
      const maxHz = engineTone === 'v8' ? 165 : engineTone === 'race' ? 280 : 230;
      const pitch = baseHz + (maxHz - baseHz) * rpmRatio + (nitroActive ? 28 : 0);

      this.engineOsc1.frequency.setTargetAtTime(pitch, now, 0.04);
      this.engineOsc2.frequency.setTargetAtTime(pitch * (engineTone === 'v8' ? 1.5 : 2.02), now, 0.04);
      this.engineSubOsc.frequency.setTargetAtTime(pitch * 0.5, now, 0.04);

      const cutoff = 240 + rpmRatio * 1450 + (nitroActive ? 700 : 0);
      this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.05);

      const targetVol = 0.09 + speedRatio * 0.11 + (nitroActive ? 0.05 : 0);
      this.engineGain.gain.setTargetAtTime(targetVol, now, 0.05);
    }

    if (this.screechGain && this.screechFilter) {
      const turnIntensity = Math.abs(steerAmount);
      const shouldScreech = turnIntensity > 0.42 && speedRatio > 0.35;
      const screechLevel = shouldScreech
        ? Math.min(0.18, (turnIntensity - 0.4) * speedRatio * 0.35)
        : 0;
      this.screechGain.gain.setTargetAtTime(screechLevel, now, 0.04);
      this.screechFilter.frequency.setTargetAtTime(1250 + speedRatio * 650, now, 0.05);
    }

    if (this.nitroGain && this.nitroFilter) {
      this.nitroGain.gain.setTargetAtTime(nitroActive ? 0.24 : 0, now, 0.05);
      this.nitroFilter.frequency.setTargetAtTime(nitroActive ? 1150 : 650, now, 0.08);
    }
  }

  public playNitroBurst(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.24);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playCoinPickup(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const playTone = (freq: number, delay: number, duration: number) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.18, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + duration);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + delay);
      osc.stop(now + delay + duration + 0.02);
    };

    playTone(987.77, 0, 0.09);    // B5
    playTone(1318.51, 0.055, 0.16); // E6
  }

  public playNearMiss(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.22);
    filter.Q.value = 2.0;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.25);
  }

  public playScrape(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1800, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.15);
  }

  public playCrash(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Sub impact boom
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(130, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.45);
    oscGain.gain.setValueAtTime(0.55, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(oscGain);
    oscGain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.52);

    // Metallic crunch burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.55);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.45, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

    src.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.62);
  }

  public startMusic(): void {
    this.unlock();
    if (!this.ctx || this.musicPlaying) return;
    this.musicPlaying = true;
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    this.currentStep = 0;

    const scheduleAheadTime = 0.15;
    const stepDuration = 60 / 128 / 4; // 128 BPM 16th notes

    const scheduler = () => {
      if (!this.ctx || !this.musicPlaying) return;
      while (this.nextNoteTime < this.ctx.currentTime + scheduleAheadTime) {
        this.scheduleMusicStep(this.currentStep, this.nextNoteTime);
        this.nextNoteTime += stepDuration;
        this.currentStep = (this.currentStep + 1) % 32;
      }
      this.musicTimerId = window.setTimeout(scheduler, 40);
    };

    scheduler();
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimerId !== null) {
      window.clearTimeout(this.musicTimerId);
      this.musicTimerId = null;
    }
  }

  private scheduleMusicStep(step: number, time: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    if (this.musicMuted) return;

    // 4-on-the-floor kick
    if (step % 4 === 0) {
      const kick = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(115, time);
      kick.frequency.exponentialRampToValueAtTime(38, time + 0.11);
      gain.gain.setValueAtTime(0.42, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
      kick.connect(gain);
      gain.connect(this.musicGain);
      kick.start(time);
      kick.stop(time + 0.15);
    }

    // Off-beat crisp hi-hat
    if (step % 4 === 2) {
      const hat = this.ctx.createBufferSource();
      hat.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 6500;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.08, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
      hat.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      hat.start(time);
      hat.stop(time + 0.06);
    }

    // Driving synthwave bassline (D minor -> Bb -> C -> A progression)
    const bar = Math.floor(step / 8);
    const bassNotes = [73.42, 58.27, 65.41, 55.0]; // D2, Bb1, C2, A1
    const bassHz = bassNotes[bar % bassNotes.length];
    if (step % 2 === 0) {
      const bass = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      bass.type = 'sawtooth';
      bass.frequency.setValueAtTime(bassHz, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, time);
      filter.frequency.exponentialRampToValueAtTime(150, time + 0.14);
      gain.gain.setValueAtTime(0.2, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
      bass.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      bass.start(time);
      bass.stop(time + 0.16);
    }

    // Lead arpeggio accents
    const arpPattern = [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 329.63, 392.0];
    if (step % 2 === 1) {
      const arp = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      arp.type = 'triangle';
      arp.frequency.setValueAtTime(arpPattern[step % arpPattern.length], time);
      gain.gain.setValueAtTime(0.075, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
      arp.connect(gain);
      gain.connect(this.musicGain);
      arp.start(time);
      arp.stop(time + 0.12);
    }
  }

  public dispose(): void {
    this.stopMusic();
    this.stopDrivingAudio();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
