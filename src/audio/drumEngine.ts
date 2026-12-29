import { DrumBusId, DrumKitId, DrumPadConfig } from '../types/studio';

export class DrumEngine {
  private ctx: AudioContext;
  private busNodes: Record<DrumBusId, GainNode>;
  private noiseBuffer: AudioBuffer;
  private customBuffers: Map<number, AudioBuffer> = new Map();

  constructor(ctx: AudioContext, busNodes: Record<DrumBusId, GainNode>) {
    this.ctx = ctx;
    this.busNodes = busNodes;
    this.noiseBuffer = this.createNoiseBuffer(2.0);
  }

  private createNoiseBuffer(durationSec: number): AudioBuffer {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public async loadCustomSample(padId: number, file: File): Promise<string> {
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await this.ctx.decodeAudioData(arrayBuffer);
    this.customBuffers.set(padId, audioBuffer);
    return file.name;
  }

  public clearCustomSample(padId: number): void {
    this.customBuffers.delete(padId);
  }

  public hasCustomSample(padId: number): boolean {
    return this.customBuffers.has(padId);
  }

  public triggerPad(
    pad: DrumPadConfig,
    kit: DrumKitId,
    velocityNorm: number,
    when?: number
  ): void {
    const t = when ?? this.ctx.currentTime;
    const vel = Math.max(0.05, Math.min(1.0, velocityNorm));
    const gainLevel = pad.volume * vel;
    const bus = this.busNodes[pad.bus] ?? this.busNodes.perc;

    const out = this.ctx.createGain();
    out.gain.setValueAtTime(gainLevel, t);

    const panner = this.ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pad.pan)), t);
    out.connect(panner);
    panner.connect(bus);

    const pitchMult = Math.pow(2, pad.pitch / 12);
    const decayMult = Math.max(0.25, Math.min(2.2, pad.decay));

    const custom = this.customBuffers.get(pad.id);
    if (custom) {
      const src = this.ctx.createBufferSource();
      src.buffer = custom;
      src.playbackRate.setValueAtTime(pitchMult, t);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(1, t);
      const dur = Math.min(custom.duration / pitchMult, 2.5 * decayMult);
      env.gain.setValueAtTime(1, t + Math.max(0.02, dur - 0.04));
      env.gain.linearRampToValueAtTime(0.0001, t + dur);
      src.connect(env);
      env.connect(out);
      src.start(t);
      src.stop(t + dur + 0.05);
      return;
    }

    switch (pad.id) {
      case 0:
        this.synthKick(t, out, kit, pitchMult, decayMult);
        break;
      case 1:
        this.synthSnare(t, out, kit, pitchMult, decayMult);
        break;
      case 2:
        this.synthClap(t, out, kit, pitchMult, decayMult);
        break;
      case 3:
        this.synth808(t, out, kit, pitchMult, decayMult);
        break;
      case 4:
        this.synthHat(t, out, kit, false, pitchMult, decayMult);
        break;
      case 5:
        this.synthHat(t, out, kit, true, pitchMult, decayMult);
        break;
      case 6:
        this.synthRim(t, out, kit, pitchMult, decayMult);
        break;
      case 7:
        this.synthShaker(t, out, kit, pitchMult, decayMult);
        break;
      case 8:
        this.synthTom(t, out, 92 * pitchMult, 0.34 * decayMult, kit);
        break;
      case 9:
        this.synthTom(t, out, 138 * pitchMult, 0.28 * decayMult, kit);
        break;
      case 10:
        this.synthTom(t, out, 198 * pitchMult, 0.24 * decayMult, kit);
        break;
      case 11:
        this.synthCymbal(t, out, true, pitchMult, decayMult, kit);
        break;
      case 12:
        this.synthCymbal(t, out, false, pitchMult, decayMult, kit);
        break;
      case 13:
        this.synthCowbell(t, out, pitchMult, decayMult);
        break;
      case 14:
        this.synthConga(t, out, pitchMult, decayMult, kit);
        break;
      case 15:
        this.synthZap(t, out, pitchMult, decayMult);
        break;
      default:
        this.synthTom(t, out, 160 * pitchMult, 0.2 * decayMult, kit);
    }

    // Clean up temporary panner/out nodes after max envelope time
    setTimeout(() => {
      try {
        out.disconnect();
        panner.disconnect();
      } catch {
        // ignore
      }
    }, Math.ceil((2.8 * decayMult + 0.3) * 1000));
  }

  private synthKick(
    t: number,
    dest: AudioNode,
    kit: DrumKitId,
    pitchMult: number,
    decayMult: number
  ) {
    const startFreq = (kit === 'house909' ? 185 : kit === 'trap808' ? 150 : kit === 'lofi' ? 128 : 165) * pitchMult;
    const endFreq = (kit === 'trap808' ? 38 : kit === 'house909' ? 50 : 44) * pitchMult;
    const dur = (kit === 'trap808' ? 0.56 : kit === 'lofi' ? 0.28 : 0.38) * decayMult;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), t + 0.085);
    osc.frequency.exponentialRampToValueAtTime(Math.max(22, endFreq * 0.88), t + dur);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(1.15, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(kit === 'lofi' ? 420 : 1200, t);

    osc.connect(filter);
    filter.connect(env);
    env.connect(dest);

    osc.start(t);
    osc.stop(t + dur + 0.04);

    // Subtle transient beater click
    if (kit !== 'lofi') {
      const click = this.ctx.createOscillator();
      click.type = 'triangle';
      click.frequency.setValueAtTime(1400 * pitchMult, t);
      click.frequency.exponentialRampToValueAtTime(220 * pitchMult, t + 0.018);
      const clickEnv = this.ctx.createGain();
      clickEnv.gain.setValueAtTime(kit === 'house909' ? 0.42 : 0.28, t);
      clickEnv.gain.exponentialRampToValueAtTime(0.001, t + 0.022);
      click.connect(clickEnv);
      clickEnv.connect(dest);
      click.start(t);
      click.stop(t + 0.03);
    }
  }

  private synth808(
    t: number,
    dest: AudioNode,
    kit: DrumKitId,
    pitchMult: number,
    decayMult: number
  ) {
    const osc = this.ctx.createOscillator();
    osc.type = kit === 'house909' ? 'triangle' : 'sine';
    const base = 46 * pitchMult;
    osc.frequency.setValueAtTime(base * 2.2, t);
    osc.frequency.exponentialRampToValueAtTime(base, t + 0.06);

    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.makeDriveCurve(kit === 'trap808' ? 2.6 : 1.5);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(kit === 'lofi' ? 260 : 380, t);

    const dur = (kit === 'trap808' ? 0.92 : 0.62) * decayMult;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.95, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(shaper);
    shaper.connect(filter);
    filter.connect(env);
    env.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private synthSnare(
    t: number,
    dest: AudioNode,
    kit: DrumKitId,
    pitchMult: number,
    decayMult: number
  ) {
    // Body tone
    const osc = this.ctx.createOscillator();
    osc.type = kit === 'house909' ? 'triangle' : 'sine';
    const f = (kit === 'trap808' ? 195 : kit === 'lofi' ? 155 : 180) * pitchMult;
    osc.frequency.setValueAtTime(f * 1.4, t);
    osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.075);

    const bodyEnv = this.ctx.createGain();
    bodyEnv.gain.setValueAtTime(0.75, t);
    bodyEnv.gain.exponentialRampToValueAtTime(0.001, t + 0.14 * decayMult);

    osc.connect(bodyEnv);
    bodyEnv.connect(dest);
    osc.start(t);
    osc.stop(t + 0.18 * decayMult);

    // Filtered noise burst
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime((kit === 'lofi' ? 1200 : kit === 'trap808' ? 2800 : 1950) * pitchMult, t);
    bp.Q.setValueAtTime(kit === 'trap808' ? 1.2 : 0.85, t);

    const dur = (kit === 'house909' ? 0.22 : kit === 'lofi' ? 0.18 : 0.25) * decayMult;
    const nEnv = this.ctx.createGain();
    nEnv.gain.setValueAtTime(0.85, t);
    nEnv.gain.exponentialRampToValueAtTime(0.001, t + dur);

    noise.connect(bp);
    bp.connect(nEnv);
    nEnv.connect(dest);
    noise.start(t);
    noise.stop(t + dur + 0.03);
  }

  private synthClap(
    t: number,
    dest: AudioNode,
    kit: DrumKitId,
    pitchMult: number,
    decayMult: number
  ) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime((kit === 'lofi' ? 980 : 1450) * pitchMult, t);
    filter.Q.setValueAtTime(1.4, t);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, t);
    // Multi-tap clap transient
    const taps = [0, 0.011, 0.023, 0.035];
    taps.forEach((off, i) => {
      env.gain.setValueAtTime(0.001, t + off);
      env.gain.linearRampToValueAtTime(i === 3 ? 0.92 : 0.65, t + off + 0.003);
      env.gain.exponentialRampToValueAtTime(0.18, t + off + 0.01);
    });
    const tail = 0.22 * decayMult;
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.038 + tail);

    noise.connect(filter);
    filter.connect(env);
    env.connect(dest);
    noise.start(t);
    noise.stop(t + 0.05 + tail + 0.02);
  }

  private synthHat(
    t: number,
    dest: AudioNode,
    kit: DrumKitId,
    open: boolean,
    pitchMult: number,
    decayMult: number
  ) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime((kit === 'lofi' ? 4600 : kit === 'trap808' ? 7400 : 6200) * pitchMult, t);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime((kit === 'lofi' ? 6800 : 9400) * pitchMult, t);
    bp.Q.setValueAtTime(0.9, t);

    const dur = (open ? (kit === 'house909' ? 0.38 : 0.32) : kit === 'trap808' ? 0.055 : 0.075) * decayMult;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(open ? 0.65 : 0.72, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);

    noise.connect(hp);
    hp.connect(bp);
    bp.connect(env);
    env.connect(dest);
    noise.start(t);
    noise.stop(t + dur + 0.03);
  }

  private synthRim(
    t: number,
    dest: AudioNode,
    kit: DrumKitId,
    pitchMult: number,
    decayMult: number
  ) {
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime((kit === 'lofi' ? 420 : 510) * pitchMult, t);
    osc.frequency.exponentialRampToValueAtTime(240 * pitchMult, t + 0.028);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(1650 * pitchMult, t);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1750 * pitchMult, t);
    filter.Q.setValueAtTime(3.2, t);

    const dur = 0.045 * decayMult;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.85, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(env);
    osc2.connect(filter);
    filter.connect(env);
    env.connect(dest);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + dur + 0.02);
    osc2.stop(t + dur + 0.02);
  }

  private synthShaker(
    t: number,
    dest: AudioNode,
    kit: DrumKitId,
    pitchMult: number,
    decayMult: number
  ) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime((kit === 'lofi' ? 4800 : 7200) * pitchMult, t);
    filter.Q.setValueAtTime(1.6, t);

    const dur = 0.095 * decayMult;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.01, t);
    env.gain.linearRampToValueAtTime(0.68, t + 0.02);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);

    noise.connect(filter);
    filter.connect(env);
    env.connect(dest);
    noise.start(t);
    noise.stop(t + dur + 0.02);
  }

  private synthTom(
    t: number,
    dest: AudioNode,
    freq: number,
    dur: number,
    kit: DrumKitId
  ) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.45, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.72), t + dur * 0.65);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(kit === 'lofi' ? 750 : 1800, t);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.92, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(filter);
    filter.connect(env);
    env.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private synthCymbal(
    t: number,
    dest: AudioNode,
    isCrash: boolean,
    pitchMult: number,
    decayMult: number,
    kit: DrumKitId
  ) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime((isCrash ? 3800 : 5600) * pitchMult, t);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'peaking';
    bp.frequency.setValueAtTime((isCrash ? 6200 : 8800) * pitchMult, t);
    bp.gain.setValueAtTime(kit === 'lofi' ? 2 : 5, t);

    const dur = (isCrash ? 1.15 : 0.42) * decayMult;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(isCrash ? 0.58 : 0.48, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);

    noise.connect(hp);
    hp.connect(bp);
    bp.connect(env);
    env.connect(dest);
    noise.start(t);
    noise.stop(t + dur + 0.05);
  }

  private synthCowbell(t: number, dest: AudioNode, pitchMult: number, decayMult: number) {
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    o1.type = 'square';
    o2.type = 'square';
    o1.frequency.setValueAtTime(540 * pitchMult, t);
    o2.frequency.setValueAtTime(800 * pitchMult, t);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(720 * pitchMult, t);
    bp.Q.setValueAtTime(2.8, t);

    const dur = 0.24 * decayMult;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.55, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);

    o1.connect(bp);
    o2.connect(bp);
    bp.connect(env);
    env.connect(dest);
    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.03);
    o2.stop(t + dur + 0.03);
  }

  private synthConga(t: number, dest: AudioNode, pitchMult: number, decayMult: number, kit: DrumKitId) {
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(270 * pitchMult, t);
    osc.frequency.exponentialRampToValueAtTime(195 * pitchMult, t + 0.14);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(kit === 'lofi' ? 620 : 1200, t);

    const dur = 0.26 * decayMult;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.85, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(lp);
    lp.connect(env);
    env.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private synthZap(t: number, dest: AudioNode, pitchMult: number, decayMult: number) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1800 * pitchMult, t);
    osc.frequency.exponentialRampToValueAtTime(110 * pitchMult, t + 0.18 * decayMult);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2600, t);
    filter.Q.setValueAtTime(6, t);

    const dur = 0.2 * decayMult;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.5, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(filter);
    filter.connect(env);
    env.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private makeDriveCurve(amount: number): Float32Array<ArrayBuffer> {
    const n = 256;
    const curve = new Float32Array(new ArrayBuffer(n * 4));
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.tanh(x * amount);
    }
    return curve;
  }
}
