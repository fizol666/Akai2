export type WorkspaceTab = 'sequencer' | 'synth' | 'mixer' | 'midi';

export type OscillatorWave = 'sawtooth' | 'square' | 'triangle' | 'sine';
export type FilterType = 'lowpass' | 'highpass' | 'bandpass';
export type ArpMode = 'up' | 'down' | 'updown' | 'random' | 'order';
export type TimeDivision = '1/4' | '1/8' | '1/8T' | '1/16' | '1/16T' | '1/32';
export type VelocityCurve = 'linear' | 'soft' | 'hard' | 'full';
export type KnobMode = 'absolute' | 'relative_twos' | 'relative_bin';
export type DrumKitId = 'boombap' | 'trap808' | 'house909' | 'lofi';
export type DrumBusId = 'kick' | 'snare' | 'hats' | 'perc';

export interface SynthParams {
  osc1Wave: OscillatorWave;
  osc2Wave: OscillatorWave;
  osc2Mix: number; // 0..1
  osc2Detune: number; // -50..50 cents
  osc2Octave: number; // -2..2
  subLevel: number; // 0..1
  noiseLevel: number; // 0..1
  filterType: FilterType;
  filterCutoff: number; // 60..16000 Hz
  filterResonance: number; // 0.5..18 Q
  filterEnvAmount: number; // 0..8000 Hz
  attack: number; // 0.002..2.0 s
  decay: number; // 0.02..2.5 s
  sustain: number; // 0..1
  release: number; // 0.02..3.0 s
  lfoRate: number; // 0.2..16 Hz
  lfoDepth: number; // base depth 0..1
  lfoTarget: 'pitch' | 'filter' | 'amp';
  glide: number; // 0..0.3 s
  gain: number; // 0..1
}

export interface SynthPreset {
  id: string;
  name: string;
  category: string;
  isCustom?: boolean;
  params: SynthParams;
}

export interface FxParams {
  drive: number; // 0..1
  delayTime: TimeDivision;
  delayFeedback: number; // 0..0.8
  delayMix: number; // 0..1
  reverbDecay: number; // 0.3..4.0 s
  reverbMix: number; // 0..1
  eqLow: number; // -12..12 dB
  eqMid: number; // -12..12 dB
  eqHigh: number; // -12..12 dB
  compThreshold: number; // -36..0 dB
  compRatio: number; // 1..12
}

export interface DrumPadConfig {
  id: number; // 0..15 (Bank A: 0..7, Bank B: 8..15)
  name: string;
  shortName: string;
  bus: DrumBusId;
  midiNote: number;
  volume: number; // 0..1.2
  pitch: number; // -12..12 semitones
  decay: number; // 0.2..2.0 multiplier
  pan: number; // -1..1
  mute: boolean;
  solo: boolean;
  color: string;
  customSampleName?: string;
}

export interface StepCell {
  active: boolean;
  velocity: number; // 1..127
}

export interface SynthNoteEvent {
  id: string;
  midiNote: number;
  startStep: number; // 0..31 (can be fractional if unquantized)
  lengthSteps: number; // > 0
  velocity: number; // 1..127
}

export interface PatternData {
  id: string;
  name: string;
  length: 16 | 32;
  drums: Record<number, StepCell[]>; // padId -> array of 32 StepCells
  synthNotes: SynthNoteEvent[];
}

export interface MixerChannelState {
  id: 'synth' | DrumBusId | 'master';
  label: string;
  volume: number; // 0..1.2
  pan: number; // -1..1
  mute: boolean;
  solo: boolean;
  sendReverb: number; // 0..1
  sendDelay: number; // 0..1
}

export type KnobTargetId =
  | 'filterCutoff'
  | 'filterResonance'
  | 'attack'
  | 'decay'
  | 'sustain'
  | 'release'
  | 'fxMix'
  | 'masterVolume'
  | 'osc2Detune'
  | 'lfoRate'
  | 'drive'
  | 'delayMix'
  | 'reverbMix';

export interface KnobMapping {
  index: number; // 0..7 (K1..K8)
  label: string;
  cc: number;
  target: KnobTargetId;
  min: number;
  max: number;
}

export type FaderTargetId =
  | 'ch_synth'
  | 'ch_kick'
  | 'ch_snare'
  | 'ch_hats'
  | 'ch_perc'
  | 'ch_master'
  | 'fx_reverb'
  | 'fx_delay'
  | 'fx_drive';

export interface FaderMapping {
  id: FaderTargetId;
  label: string;
  cc: number;
  min: number;
  max: number;
}

export interface MidiSettings {
  profileId: 'akai_factory' | 'mpc_beats' | 'standard_gm' | 'custom';
  inputId: string;
  outputId: string;
  keysChannel: number; // 0 = all, 1..16
  padsChannel: number; // 0 = all, 1..16
  useNoteRangeSplit: boolean; // if single channel, route mapped pad notes to drums
  knobMode: KnobMode;
  ccSmoothing: number; // 0..0.9 smoothing factor for incoming CC
  ccPickup: boolean; // soft-takeover pickup mode prevents value jumps
  pitchBendRange: number; // semitones, default 2
  velocityCurve: VelocityCurve;
  padMidiNotes: number[]; // length 16
  knobs: KnobMapping[]; // length 8
  faders: FaderMapping[]; // mixer & FX CC bindings
}

export type MidiLearnTarget =
  | { kind: 'pad'; index: number }
  | { kind: 'knob'; index: number }
  | { kind: 'fader'; id: FaderTargetId }
  | null;

export interface MidiEventLogEntry {
  id: number;
  time: string;
  direction: 'IN' | 'OUT';
  channel: number;
  type: string;
  detail: string;
  raw: string;
}

export interface ArpSettings {
  enabled: boolean;
  latch: boolean;
  mode: ArpMode;
  division: TimeDivision;
  octaves: 1 | 2 | 3;
  gate: number; // 0.15..0.95
}

export interface NoteRepeatSettings {
  enabled: boolean;
  division: TimeDivision;
}

export interface OledMessage {
  line1: string;
  line2: string;
  valueNorm?: number; // 0..1 optional bar
  updatedAt: number;
}
