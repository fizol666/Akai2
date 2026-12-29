import { midiNoteToFreq } from '../data/defaults';
import { SynthParams } from '../types/studio';

interface ActiveVoice {
  note: number;
  osc1: OscillatorNode;
  osc2: OscillatorNode;
  subOsc: OscillatorNode;
  noiseSrc: AudioBufferSourceNode;
  filter: BiquadFilterNode;
  ampEnv: GainNode;
  lfoOsc: OscillatorNode;
  lfoGain: GainNode;
  released: boolean;
  startedAt: number;
}

export class SynthEngine {
  private ctx: AudioContext;
  private output: GainNode;
  private params: SynthParams;
  private voices: Map<number, ActiveVoice> = new Map();
  private noiseBuffer: AudioBuffer;
  private pitchBendSemis = 0;
  private modWheel = 0; // 0..1 from Joystick Y / CC1
  private maxVoices = 8;

  constructor(ctx: AudioContext, output: GainNode, initialParams: SynthParams) {
    this.ctx = ctx;
    this.output = output;
    this.params = { ...initialParams };
    this.noiseBuffer = this.createNoiseBuffer();
  }

  private createNoiseBuffer(): AudioBuffer {
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  public setParams(next: SynthParams): void {
    this.params = { ...next };
    const t = this.ctx.currentTime;
    this.voices.forEach((v) => {
      v.osc1.type = next.osc1Wave;
      v.osc2.type = next.osc2Wave;
      v.osc2.detune.setTargetAtTime(next.osc2Detune, t, 0.02);
      v.filter.type = next.filterType;
      v.filter.frequency.setTargetAtTime(this.clampFreq(next.filterCutoff), t, 0.025);
      v.filter.Q.setTargetAtTime(Math.max(0.5, next.filterResonance), t, 0.025);
      v.lfoOsc.frequency.setTargetAtTime(next.lfoRate, t, 0.03);
      this.updateVoiceLfoGain(v, t);
      this.updateVoicePitch(v, t);
    });
  }

  public setPitchBend(normalized: number, rangeSemis: number): void {
    // normalized: -1..1
    this.pitchBendSemis = normalized * rangeSemis;
    const t = this.ctx.currentTime;
    this.voices.forEach((v) => this.updateVoicePitch(v, t));
  }

  public setModWheel(normalized: number): void {
    // normalized: 0..1
    this.modWheel = Math.max(0, Math.min(1, normalized));
    const t = this.ctx.currentTime;
    this.voices.forEach((v) => this.updateVoiceLfoGain(v, t));
  }

  private clampFreq(f: number): number {
    return Math.max(40, Math.min(18000, f));
  }

  private updateVoicePitch(v: ActiveVoice, t: number): void {
    const f1 = midiNoteToFreq(v.note + this.pitchBendSemis);
    const f2 = midiNoteToFreq(v.note + this.params.osc2Octave * 12 + this.pitchBendSemis);
    const fSub = midiNoteToFreq(v.note - 12 + this.pitchBendSemis);
    v.osc1.frequency.setTargetAtTime(f1, t, 0.012);
    v.osc2.frequency.setTargetAtTime(f2, t, 0.012);
    v.subOsc.frequency.setTargetAtTime(fSub, t, 0.012);
  }

  private updateVoiceLfoGain(v: ActiveVoice, t: number): void {
    const depth = Math.min(1, this.params.lfoDepth + this.modWheel * 0.78);
    if (this.params.lfoTarget === 'pitch') {
      v.lfoGain.gain.setTargetAtTime(depth * 65, t, 0.02); // cents
    } else if (this.params.lfoTarget === 'filter') {
      v.lfoGain.gain.setTargetAtTime(depth * 2400, t, 0.02); // Hz
    } else {
      v.lfoGain.gain.setTargetAtTime(depth * 0.35, t, 0.02); // amp
    }
  }

  public noteOn(midiNote: number, velocityNorm = 0.85, when?: number): void {
    const t = when ?? this.ctx.currentTime;
    if (this.voices.has(midiNote)) {
      this.noteOff(midiNote, t);
    }

    // Voice stealing if full
    if (this.voices.size >= this.maxVoices) {
      let oldestNote: number | null = null;
      let oldestTime = Infinity;
      this.voices.forEach((v, k) => {
        if (v.startedAt < oldestTime) {
          oldestTime = v.startedAt;
          oldestNote = k;
        }
      });
      if (oldestNote !== null) {
        this.killVoice(oldestNote);
      }
    }

    const p = this.params;
    const vel = Math.max(0.08, Math.min(1.0, velocityNorm));

    const osc1 = this.ctx.createOscillator();
    osc1.type = p.osc1Wave;
    osc1.frequency.setValueAtTime(midiNoteToFreq(midiNote + this.pitchBendSemis), t);

    const osc2 = this.ctx.createOscillator();
    osc2.type = p.osc2Wave;
    osc2.frequency.setValueAtTime(
      midiNoteToFreq(midiNote + p.osc2Octave * 12 + this.pitchBendSemis),
      t
    );
    osc2.detune.setValueAtTime(p.osc2Detune, t);

    const subOsc = this.ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(midiNoteToFreq(midiNote - 12 + this.pitchBendSemis), t);

    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer;
    noiseSrc.loop = true;

    const osc1Gain = this.ctx.createGain();
    osc1Gain.gain.setValueAtTime(1 - p.osc2Mix * 0.45, t);
    const osc2Gain = this.ctx.createGain();
    osc2Gain.gain.setValueAtTime(p.osc2Mix * 0.85, t);
    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(p.subLevel * 0.65, t);
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(p.noiseLevel * 0.35, t);

    const filter = this.ctx.createBiquadFilter();
    filter.type = p.filterType;
    filter.Q.setValueAtTime(Math.max(0.5, p.filterResonance), t);
    const baseCut = this.clampFreq(p.filterCutoff);
    const peakCut = this.clampFreq(baseCut + p.filterEnvAmount * vel);
    filter.frequency.setValueAtTime(baseCut, t);
    filter.frequency.linearRampToValueAtTime(peakCut, t + Math.max(0.004, p.attack));
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(40, baseCut + (peakCut - baseCut) * p.sustain * 0.5),
      t + Math.max(0.005, p.attack) + Math.max(0.03, p.decay)
    );

    const ampEnv = this.ctx.createGain();
    const peakAmp = 0.28 * p.gain * vel;
    ampEnv.gain.setValueAtTime(0.0001, t);
    ampEnv.gain.linearRampToValueAtTime(peakAmp, t + Math.max(0.003, p.attack));
    ampEnv.gain.exponentialRampToValueAtTime(
      Math.max(0.0001, peakAmp * Math.max(0.01, p.sustain)),
      t + Math.max(0.004, p.attack) + Math.max(0.025, p.decay)
    );

    // LFO modulation
    const lfoOsc = this.ctx.createOscillator();
    lfoOsc.type = 'sine';
    lfoOsc.frequency.setValueAtTime(p.lfoRate, t);
    const lfoGain = this.ctx.createGain();
    const depth = Math.min(1, p.lfoDepth + this.modWheel * 0.78);
    if (p.lfoTarget === 'pitch') {
      lfoGain.gain.setValueAtTime(depth * 65, t);
      lfoGain.connect(osc1.detune);
      lfoGain.connect(osc2.detune);
    } else if (p.lfoTarget === 'filter') {
      lfoGain.gain.setValueAtTime(depth * 2400, t);
      lfoGain.connect(filter.frequency);
    } else {
      lfoGain.gain.setValueAtTime(depth * 0.35, t);
      lfoGain.connect(ampEnv.gain);
    }

    osc1.connect(osc1Gain);
    osc2.connect(osc2Gain);
    subOsc.connect(subGain);
    noiseSrc.connect(noiseGain);

    osc1Gain.connect(filter);
    osc2Gain.connect(filter);
    subGain.connect(filter);
    noiseGain.connect(filter);

    filter.connect(ampEnv);
    ampEnv.connect(this.output);

    osc1.start(t);
    osc2.start(t);
    subOsc.start(t);
    noiseSrc.start(t);
    lfoOsc.start(t);

    this.voices.set(midiNote, {
      note: midiNote,
      osc1,
      osc2,
      subOsc,
      noiseSrc,
      filter,
      ampEnv,
      lfoOsc,
      lfoGain,
      released: false,
      startedAt: t,
    });
  }

  public noteOff(midiNote: number, when?: number): void {
    const v = this.voices.get(midiNote);
    if (!v || v.released) return;
    v.released = true;
    const t = when ?? this.ctx.currentTime;
    const rel = Math.max(0.025, this.params.release);

    v.ampEnv.gain.cancelScheduledValues(t);
    v.ampEnv.gain.setValueAtTime(Math.max(0.0001, v.ampEnv.gain.value), t);
    v.ampEnv.gain.exponentialRampToValueAtTime(0.0001, t + rel);

    const stopAt = t + rel + 0.05;
    try {
      v.osc1.stop(stopAt);
      v.osc2.stop(stopAt);
      v.subOsc.stop(stopAt);
      v.noiseSrc.stop(stopAt);
      v.lfoOsc.stop(stopAt);
    } catch {
      // ignore if already stopped
    }

    this.voices.delete(midiNote);
    setTimeout(() => {
      try {
        v.ampEnv.disconnect();
        v.filter.disconnect();
        v.lfoGain.disconnect();
      } catch {
        // ignore
      }
    }, Math.ceil((rel + 0.2) * 1000));
  }

  public playScheduledNote(
    midiNote: number,
    velocityNorm: number,
    when: number,
    durationSec: number
  ): void {
    this.noteOn(midiNote, velocityNorm, when);
    const v = this.voices.get(midiNote);
    if (!v) return;
    const endAt = when + Math.max(0.04, durationSec);
    const rel = Math.max(0.025, Math.min(this.params.release, 0.8));
    v.ampEnv.gain.setTargetAtTime(0.0001, endAt, rel * 0.28);
    const stopAt = endAt + rel + 0.08;
    try {
      v.osc1.stop(stopAt);
      v.osc2.stop(stopAt);
      v.subOsc.stop(stopAt);
      v.noiseSrc.stop(stopAt);
      v.lfoOsc.stop(stopAt);
    } catch {
      // ignore
    }
    if (this.voices.get(midiNote) === v) {
      this.voices.delete(midiNote);
    }
  }

  private killVoice(midiNote: number): void {
    const v = this.voices.get(midiNote);
    if (!v) return;
    try {
      v.osc1.stop();
      v.osc2.stop();
      v.subOsc.stop();
      v.noiseSrc.stop();
      v.lfoOsc.stop();
      v.ampEnv.disconnect();
      v.filter.disconnect();
    } catch {
      // ignore
    }
    this.voices.delete(midiNote);
  }

  public allNotesOff(): void {
    const keys = Array.from(this.voices.keys());
    keys.forEach((k) => this.noteOff(k));
  }
}
