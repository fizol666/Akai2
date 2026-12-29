import { DEFAULT_FX_PARAMS, DEFAULT_SYNTH_PARAMS, divisionToBeats } from '../data/defaults';
import {
  DrumBusId,
  DrumKitId,
  DrumPadConfig,
  FxParams,
  MixerChannelState,
  SynthParams,
} from '../types/studio';
import { DrumEngine } from './drumEngine';
import { SynthEngine } from './synthEngine';
import { encodeWavFromBuffers } from './wavExporter';

export type MeterChannelId = 'synth' | DrumBusId | 'master';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private synth: SynthEngine | null = null;
  private drums: DrumEngine | null = null;

  private channelGains: Partial<Record<MeterChannelId, GainNode>> = {};
  private channelPans: Partial<Record<Exclude<MeterChannelId, 'master'>, StereoPannerNode>> = {};
  private channelReverbSends: Partial<Record<Exclude<MeterChannelId, 'master'>, GainNode>> = {};
  private channelDelaySends: Partial<Record<Exclude<MeterChannelId, 'master'>, GainNode>> = {};
  private analysers: Partial<Record<MeterChannelId, AnalyserNode>> = {};

  private driveNode: WaveShaperNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayMixGain: GainNode | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private reverbMixGain: GainNode | null = null;
  private eqLow: BiquadFilterNode | null = null;
  private eqMid: BiquadFilterNode | null = null;
  private eqHigh: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private masterAnalyser: AnalyserNode | null = null;

  private recorderNode: ScriptProcessorNode | null = null;
  private recLeft: Float32Array[] = [];
  private recRight: Float32Array[] = [];
  private isRecordingWav = false;

  private currentFx: FxParams = { ...DEFAULT_FX_PARAMS };
  private currentSynth: SynthParams = { ...DEFAULT_SYNTH_PARAMS };
  private currentBpm = 120;

  private meterScratch = new Float32Array(256);

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Master chain
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.88;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = this.currentFx.compThreshold;
    compressor.knee.value = 18;
    compressor.ratio.value = this.currentFx.compRatio;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.14;

    const eqLow = ctx.createBiquadFilter();
    eqLow.type = 'lowshelf';
    eqLow.frequency.value = 140;
    eqLow.gain.value = this.currentFx.eqLow;

    const eqMid = ctx.createBiquadFilter();
    eqMid.type = 'peaking';
    eqMid.frequency.value = 1100;
    eqMid.Q.value = 0.9;
    eqMid.gain.value = this.currentFx.eqMid;

    const eqHigh = ctx.createBiquadFilter();
    eqHigh.type = 'highshelf';
    eqHigh.frequency.value = 4600;
    eqHigh.gain.value = this.currentFx.eqHigh;

    const driveNode = ctx.createWaveShaper();
    driveNode.curve = this.createDriveCurve(this.currentFx.drive);
    driveNode.oversample = '2x';

    const masterAnalyser = ctx.createAnalyser();
    masterAnalyser.fftSize = 1024;
    masterAnalyser.smoothingTimeConstant = 0.82;

    // Delay bus
    const delayNode = ctx.createDelay(2.0);
    delayNode.delayTime.value = this.getDelaySeconds(this.currentBpm, this.currentFx.delayTime);
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = this.currentFx.delayFeedback;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 3400;
    const delayMixGain = ctx.createGain();
    delayMixGain.gain.value = this.currentFx.delayMix;

    delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayFilter.connect(delayMixGain);
    delayMixGain.connect(driveNode);

    // Reverb bus
    const reverbConvolver = ctx.createConvolver();
    reverbConvolver.buffer = this.createImpulseResponse(ctx, this.currentFx.reverbDecay);
    const reverbMixGain = ctx.createGain();
    reverbMixGain.gain.value = this.currentFx.reverbMix;
    reverbConvolver.connect(reverbMixGain);
    reverbMixGain.connect(driveNode);

    driveNode.connect(eqLow);
    eqLow.connect(eqMid);
    eqMid.connect(eqHigh);
    eqHigh.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(masterAnalyser);
    masterAnalyser.connect(ctx.destination);

    this.driveNode = driveNode;
    this.delayNode = delayNode;
    this.delayFeedback = delayFeedback;
    this.delayMixGain = delayMixGain;
    this.reverbConvolver = reverbConvolver;
    this.reverbMixGain = reverbMixGain;
    this.eqLow = eqLow;
    this.eqMid = eqMid;
    this.eqHigh = eqHigh;
    this.compressor = compressor;
    this.masterGain = masterGain;
    this.masterAnalyser = masterAnalyser;
    this.analysers.master = masterAnalyser;

    // Create channel strips
    const ids: Array<Exclude<MeterChannelId, 'master'>> = ['synth', 'kick', 'snare', 'hats', 'perc'];
    const drumBusGains = {} as Record<DrumBusId, GainNode>;

    ids.forEach((id) => {
      const inputGain = ctx.createGain();
      inputGain.gain.value = 0.85;
      const panner = ctx.createStereoPanner();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;

      const revSend = ctx.createGain();
      revSend.gain.value = id === 'synth' ? 0.35 : id === 'kick' ? 0.04 : 0.14;
      const delSend = ctx.createGain();
      delSend.gain.value = id === 'synth' ? 0.28 : 0.06;

      inputGain.connect(panner);
      panner.connect(analyser);
      analyser.connect(driveNode);
      panner.connect(revSend);
      revSend.connect(reverbConvolver);
      panner.connect(delSend);
      delSend.connect(delayNode);

      this.channelGains[id] = inputGain;
      this.channelPans[id] = panner;
      this.channelReverbSends[id] = revSend;
      this.channelDelaySends[id] = delSend;
      this.analysers[id] = analyser;

      if (id !== 'synth') {
        drumBusGains[id] = inputGain;
      }
    });

    this.synth = new SynthEngine(ctx, this.channelGains.synth!, this.currentSynth);
    this.drums = new DrumEngine(ctx, drumBusGains);
  }

  public getContext(): AudioContext | null {
    return this.ctx;
  }

  public getCurrentTime(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  public resume(): void {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setSynthParams(params: SynthParams): void {
    this.currentSynth = { ...params };
    this.synth?.setParams(params);
  }

  public setPitchBend(normalized: number, rangeSemis: number): void {
    this.synth?.setPitchBend(normalized, rangeSemis);
  }

  public setModWheel(normalized: number): void {
    this.synth?.setModWheel(normalized);
  }

  public noteOn(midiNote: number, velocityNorm = 0.85, when?: number): void {
    this.init();
    this.synth?.noteOn(midiNote, velocityNorm, when);
  }

  public noteOff(midiNote: number, when?: number): void {
    this.synth?.noteOff(midiNote, when);
  }

  public playScheduledSynthNote(
    midiNote: number,
    velocityNorm: number,
    when: number,
    durationSec: number
  ): void {
    this.synth?.playScheduledNote(midiNote, velocityNorm, when, durationSec);
  }

  public allNotesOff(): void {
    this.synth?.allNotesOff();
  }

  public triggerPad(
    pad: DrumPadConfig,
    kit: DrumKitId,
    velocityNorm: number,
    when?: number
  ): void {
    this.init();
    this.drums?.triggerPad(pad, kit, velocityNorm, when);
  }

  public async loadCustomSample(padId: number, file: File): Promise<string> {
    this.init();
    if (!this.drums) throw new Error('Silnik audio nie jest gotowy');
    return this.drums.loadCustomSample(padId, file);
  }

  public clearCustomSample(padId: number): void {
    this.drums?.clearCustomSample(padId);
  }

  public triggerMetronome(isDownbeat: boolean, when?: number): void {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    const t = when ?? this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isDownbeat ? 1320 : 880, t);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(isDownbeat ? 0.22 : 0.14, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  public setBpm(bpm: number): void {
    this.currentBpm = bpm;
    if (this.delayNode && this.ctx) {
      this.delayNode.delayTime.setTargetAtTime(
        this.getDelaySeconds(bpm, this.currentFx.delayTime),
        this.ctx.currentTime,
        0.04
      );
    }
  }

  public setFxParams(fx: FxParams): void {
    const prevDecay = this.currentFx.reverbDecay;
    this.currentFx = { ...fx };
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.driveNode) this.driveNode.curve = this.createDriveCurve(fx.drive);
    if (this.delayNode) {
      this.delayNode.delayTime.setTargetAtTime(this.getDelaySeconds(this.currentBpm, fx.delayTime), t, 0.04);
    }
    if (this.delayFeedback) this.delayFeedback.gain.setTargetAtTime(Math.min(0.82, fx.delayFeedback), t, 0.03);
    if (this.delayMixGain) this.delayMixGain.gain.setTargetAtTime(fx.delayMix, t, 0.03);
    if (this.reverbMixGain) this.reverbMixGain.gain.setTargetAtTime(fx.reverbMix, t, 0.03);
    if (this.reverbConvolver && Math.abs(prevDecay - fx.reverbDecay) > 0.25) {
      this.reverbConvolver.buffer = this.createImpulseResponse(this.ctx, fx.reverbDecay);
    }
    if (this.eqLow) this.eqLow.gain.setTargetAtTime(fx.eqLow, t, 0.03);
    if (this.eqMid) this.eqMid.gain.setTargetAtTime(fx.eqMid, t, 0.03);
    if (this.eqHigh) this.eqHigh.gain.setTargetAtTime(fx.eqHigh, t, 0.03);
    if (this.compressor) {
      this.compressor.threshold.setTargetAtTime(fx.compThreshold, t, 0.03);
      this.compressor.ratio.setTargetAtTime(fx.compRatio, t, 0.03);
    }
  }

  public applyMixerChannels(channels: MixerChannelState[]): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const anySolo = channels.some((c) => c.id !== 'master' && c.solo);

    channels.forEach((ch) => {
      if (ch.id === 'master') {
        if (this.masterGain) {
          this.masterGain.gain.setTargetAtTime(ch.mute ? 0 : ch.volume, t, 0.02);
        }
        return;
      }
      const audible = !ch.mute && (!anySolo || ch.solo);
      const gainNode = this.channelGains[ch.id];
      const panNode = this.channelPans[ch.id];
      const revSend = this.channelReverbSends[ch.id];
      const delSend = this.channelDelaySends[ch.id];
      if (gainNode) gainNode.gain.setTargetAtTime(audible ? ch.volume : 0, t, 0.02);
      if (panNode) panNode.pan.setTargetAtTime(ch.pan, t, 0.02);
      if (revSend) revSend.gain.setTargetAtTime(ch.sendReverb, t, 0.02);
      if (delSend) delSend.gain.setTargetAtTime(ch.sendDelay, t, 0.02);
    });
  }

  public getWaveformData(target: Uint8Array<ArrayBuffer>): void {
    if (!this.masterAnalyser) {
      target.fill(128);
      return;
    }
    this.masterAnalyser.getByteTimeDomainData(target);
  }

  public getChannelLevel(id: MeterChannelId): number {
    const analyser = this.analysers[id];
    if (!analyser) return 0;
    analyser.getFloatTimeDomainData(this.meterScratch);
    let sumSq = 0;
    let peak = 0;
    const len = this.meterScratch.length;
    for (let i = 0; i < len; i++) {
      const s = Math.abs(this.meterScratch[i]);
      sumSq += s * s;
      if (s > peak) peak = s;
    }
    const rms = Math.sqrt(sumSq / len);
    return Math.min(1, Math.max(rms * 2.1, peak * 0.92));
  }

  public startWavRecording(): void {
    this.init();
    if (!this.ctx || !this.masterGain || this.isRecordingWav) return;
    this.recLeft = [];
    this.recRight = [];
    const node = this.ctx.createScriptProcessor(4096, 2, 2);
    node.onaudioprocess = (ev) => {
      if (!this.isRecordingWav) return;
      const inL = ev.inputBuffer.getChannelData(0);
      const inR = ev.inputBuffer.getChannelData(1);
      this.recLeft.push(new Float32Array(inL));
      this.recRight.push(new Float32Array(inR));
    };
    this.masterGain.connect(node);
    // Keep processor active without doubling audio to speakers
    const silent = this.ctx.createGain();
    silent.gain.value = 0;
    node.connect(silent);
    silent.connect(this.ctx.destination);
    this.recorderNode = node;
    this.isRecordingWav = true;
  }

  public stopWavRecording(): Blob | null {
    if (!this.isRecordingWav || !this.ctx) return null;
    this.isRecordingWav = false;
    try {
      this.recorderNode?.disconnect();
    } catch {
      // ignore
    }
    this.recorderNode = null;
    if (this.recLeft.length === 0) return null;
    const blob = encodeWavFromBuffers(this.recLeft, this.recRight, this.ctx.sampleRate);
    this.recLeft = [];
    this.recRight = [];
    return blob;
  }

  private getDelaySeconds(bpm: number, div: FxParams['delayTime']): number {
    const beats = divisionToBeats(div);
    return Math.max(0.05, Math.min(1.6, (60 / Math.max(40, bpm)) * beats));
  }

  private createDriveCurve(amount: number): Float32Array<ArrayBuffer> {
    const n = 256;
    const curve = new Float32Array(new ArrayBuffer(n * 4));
    const k = 1 + amount * 5.2;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.tanh(x * k) / Math.tanh(k);
    }
    return curve;
  }

  private createImpulseResponse(ctx: AudioContext, decaySec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * Math.max(0.3, Math.min(4.2, decaySec)));
    const impulse = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const n = i / length;
        const env = Math.pow(1 - n, 2.35);
        data[i] = (Math.random() * 2 - 1) * env * 0.65;
      }
    }
    return impulse;
  }
}

export const audioEngine = new AudioEngine();
