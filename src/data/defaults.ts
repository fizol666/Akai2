import {
  ArpSettings,
  DrumKitId,
  DrumPadConfig,
  FaderMapping,
  FxParams,
  KnobMapping,
  MidiSettings,
  MixerChannelState,
  NoteRepeatSettings,
  PatternData,
  StepCell,
  SynthParams,
  SynthPreset,
  TimeDivision,
} from '../types/studio';

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function midiNoteToName(note: number): string {
  const safe = Math.max(0, Math.min(127, Math.round(note)));
  const octave = Math.floor(safe / 12) - 1;
  return `${NOTE_NAMES[safe % 12]}${octave}`;
}

export function midiNoteToFreq(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

export function divisionToBeats(div: TimeDivision): number {
  switch (div) {
    case '1/4':
      return 1;
    case '1/8':
      return 0.5;
    case '1/8T':
      return 1 / 3;
    case '1/16':
      return 0.25;
    case '1/16T':
      return 1 / 6;
    case '1/32':
      return 0.125;
  }
}

export const SYNTH_PRESETS: SynthPreset[] = [
  {
    id: 'warm_pad',
    name: 'Ciepły Pad Analog',
    category: 'Pad',
    params: {
      osc1Wave: 'sawtooth',
      osc2Wave: 'triangle',
      osc2Mix: 0.55,
      osc2Detune: 11,
      osc2Octave: 0,
      subLevel: 0.22,
      noiseLevel: 0.02,
      filterType: 'lowpass',
      filterCutoff: 1450,
      filterResonance: 2.2,
      filterEnvAmount: 950,
      attack: 0.22,
      decay: 0.55,
      sustain: 0.72,
      release: 0.95,
      lfoRate: 2.8,
      lfoDepth: 0.08,
      lfoTarget: 'filter',
      glide: 0.02,
      gain: 0.72,
    },
  },
  {
    id: 'lead_mono',
    name: 'Lead Akai Retro',
    category: 'Lead',
    params: {
      osc1Wave: 'sawtooth',
      osc2Wave: 'square',
      osc2Mix: 0.42,
      osc2Detune: -7,
      osc2Octave: 1,
      subLevel: 0.18,
      noiseLevel: 0.03,
      filterType: 'lowpass',
      filterCutoff: 3200,
      filterResonance: 4.8,
      filterEnvAmount: 2400,
      attack: 0.012,
      decay: 0.24,
      sustain: 0.62,
      release: 0.22,
      lfoRate: 5.5,
      lfoDepth: 0.04,
      lfoTarget: 'pitch',
      glide: 0.04,
      gain: 0.72,
    },
  },
  {
    id: 'sub_bass_808',
    name: 'Bas Sub 808',
    category: 'Bas',
    params: {
      osc1Wave: 'sine',
      osc2Wave: 'triangle',
      osc2Mix: 0.35,
      osc2Detune: 2,
      osc2Octave: -1,
      subLevel: 0.65,
      noiseLevel: 0.0,
      filterType: 'lowpass',
      filterCutoff: 420,
      filterResonance: 1.8,
      filterEnvAmount: 650,
      attack: 0.006,
      decay: 0.48,
      sustain: 0.32,
      release: 0.36,
      lfoRate: 1.5,
      lfoDepth: 0,
      lfoTarget: 'filter',
      glide: 0.07,
      gain: 0.88,
    },
  },
  {
    id: 'electric_keys',
    name: 'Rhodes Elektryczny',
    category: 'Klawisze',
    params: {
      osc1Wave: 'sine',
      osc2Wave: 'triangle',
      osc2Mix: 0.5,
      osc2Detune: 4,
      osc2Octave: 1,
      subLevel: 0.1,
      noiseLevel: 0.015,
      filterType: 'lowpass',
      filterCutoff: 2400,
      filterResonance: 1.2,
      filterEnvAmount: 1600,
      attack: 0.008,
      decay: 0.78,
      sustain: 0.3,
      release: 0.52,
      lfoRate: 4.2,
      lfoDepth: 0.06,
      lfoTarget: 'amp',
      glide: 0,
      gain: 0.78,
    },
  },
  {
    id: 'synth_pluck',
    name: 'Pluck Melodic',
    category: 'Arp',
    params: {
      osc1Wave: 'sawtooth',
      osc2Wave: 'square',
      osc2Mix: 0.3,
      osc2Detune: 9,
      osc2Octave: 0,
      subLevel: 0.15,
      noiseLevel: 0.04,
      filterType: 'lowpass',
      filterCutoff: 780,
      filterResonance: 3.4,
      filterEnvAmount: 4200,
      attack: 0.004,
      decay: 0.21,
      sustain: 0.08,
      release: 0.28,
      lfoRate: 3.2,
      lfoDepth: 0,
      lfoTarget: 'filter',
      glide: 0,
      gain: 0.76,
    },
  },
  {
    id: 'acid_bass',
    name: 'Kwasowy 303',
    category: 'Bas',
    params: {
      osc1Wave: 'sawtooth',
      osc2Wave: 'square',
      osc2Mix: 0.15,
      osc2Detune: 0,
      osc2Octave: 0,
      subLevel: 0.35,
      noiseLevel: 0,
      filterType: 'lowpass',
      filterCutoff: 520,
      filterResonance: 11.5,
      filterEnvAmount: 3600,
      attack: 0.005,
      decay: 0.22,
      sustain: 0.15,
      release: 0.16,
      lfoRate: 2.0,
      lfoDepth: 0.05,
      lfoTarget: 'filter',
      glide: 0.05,
      gain: 0.72,
    },
  },
  {
    id: 'space_arp',
    name: 'Kosmiczny Arp',
    category: 'Arp',
    params: {
      osc1Wave: 'triangle',
      osc2Wave: 'sawtooth',
      osc2Mix: 0.6,
      osc2Detune: 14,
      osc2Octave: 1,
      subLevel: 0.08,
      noiseLevel: 0.03,
      filterType: 'bandpass',
      filterCutoff: 1900,
      filterResonance: 5.5,
      filterEnvAmount: 2800,
      attack: 0.015,
      decay: 0.32,
      sustain: 0.25,
      release: 0.48,
      lfoRate: 6.4,
      lfoDepth: 0.12,
      lfoTarget: 'filter',
      glide: 0,
      gain: 0.74,
    },
  },
  {
    id: 'dusty_piano',
    name: 'Lo-Fi Klawisz',
    category: 'Klawisze',
    params: {
      osc1Wave: 'triangle',
      osc2Wave: 'sine',
      osc2Mix: 0.48,
      osc2Detune: -10,
      osc2Octave: 0,
      subLevel: 0.12,
      noiseLevel: 0.05,
      filterType: 'lowpass',
      filterCutoff: 1150,
      filterResonance: 1.4,
      filterEnvAmount: 1100,
      attack: 0.01,
      decay: 0.64,
      sustain: 0.22,
      release: 0.6,
      lfoRate: 1.8,
      lfoDepth: 0.06,
      lfoTarget: 'pitch',
      glide: 0,
      gain: 0.8,
    },
  },
];

export const DEFAULT_SYNTH_PARAMS: SynthParams = { ...SYNTH_PRESETS[0].params };

export const DEFAULT_FX_PARAMS: FxParams = {
  drive: 0.12,
  delayTime: '1/8T',
  delayFeedback: 0.34,
  delayMix: 0.22,
  reverbDecay: 2.1,
  reverbMix: 0.28,
  eqLow: 1.5,
  eqMid: 0,
  eqHigh: 1.0,
  compThreshold: -14,
  compRatio: 3.5,
};

export const MIDI_PROFILES: Record<
  'akai_factory' | 'mpc_beats' | 'standard_gm',
  { name: string; description: string; padNotes: number[]; knobCCs: number[] }
> = {
  akai_factory: {
    name: 'MPK Mini Mk3 Fabryczny',
    description: 'Pady Bank A: nuty 36–43, Bank B: 44–51 (Kanał 10) · Pokrętła K1–K8: CC 70–77',
    padNotes: [36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51],
    knobCCs: [70, 71, 72, 73, 74, 75, 76, 77],
  },
  mpc_beats: {
    name: 'MPC Beats / Program 2',
    description: 'Pady Bank A: 36, 38, 42, 46, 49, 39, 41, 43 · Bank B: 45, 47, 48, 50, 51, 37, 56, 54',
    padNotes: [36, 38, 42, 46, 49, 39, 41, 43, 45, 47, 48, 50, 51, 37, 56, 54],
    knobCCs: [70, 71, 72, 73, 74, 75, 76, 77],
  },
  standard_gm: {
    name: 'Standard General MIDI',
    description: 'Klasyczna mapa perkusyjna GM (Stopa 36, Werbel 38, Hi-Hat 42/46) · Pokrętła CC 74, 71, 73, 75, 72, 76, 91, 7',
    padNotes: [36, 38, 42, 46, 39, 37, 45, 48, 41, 43, 47, 50, 49, 51, 56, 54],
    knobCCs: [74, 71, 73, 75, 72, 76, 91, 7],
  },
};

export const DEFAULT_KNOBS: KnobMapping[] = [
  { index: 0, label: 'Cutoff', cc: 70, target: 'filterCutoff', min: 80, max: 14000 },
  { index: 1, label: 'Rezonans', cc: 71, target: 'filterResonance', min: 0.5, max: 16 },
  { index: 2, label: 'Atak', cc: 72, target: 'attack', min: 0.002, max: 1.5 },
  { index: 3, label: 'Zanikanie', cc: 73, target: 'decay', min: 0.02, max: 2.0 },
  { index: 4, label: 'Podtrzym.', cc: 74, target: 'sustain', min: 0, max: 1 },
  { index: 5, label: 'Wybrzm.', cc: 75, target: 'release', min: 0.03, max: 2.5 },
  { index: 6, label: 'Reverb', cc: 76, target: 'reverbMix', min: 0, max: 0.9 },
  { index: 7, label: 'Głośność', cc: 77, target: 'masterVolume', min: 0, max: 1.15 },
];

export const DEFAULT_FADERS: FaderMapping[] = [
  { id: 'ch_synth', label: 'Syntezator', cc: 20, min: 0, max: 1.2 },
  { id: 'ch_kick', label: 'Stopa / 808', cc: 21, min: 0, max: 1.2 },
  { id: 'ch_snare', label: 'Werbel / Clap', cc: 22, min: 0, max: 1.2 },
  { id: 'ch_hats', label: 'Hi-Hat / Tal.', cc: 23, min: 0, max: 1.2 },
  { id: 'ch_perc', label: 'Perc / Tomy', cc: 24, min: 0, max: 1.2 },
  { id: 'fx_reverb', label: 'Efekt Reverb', cc: 91, min: 0, max: 1.0 },
  { id: 'fx_delay', label: 'Efekt Delay', cc: 94, min: 0, max: 0.9 },
  { id: 'fx_drive', label: 'Nasycenie Drive', cc: 16, min: 0, max: 1.0 },
  { id: 'ch_master', label: 'Suma (Master)', cc: 7, min: 0, max: 1.15 },
];

export const DEFAULT_MIDI_SETTINGS: MidiSettings = {
  profileId: 'akai_factory',
  inputId: '',
  outputId: '',
  keysChannel: 1,
  padsChannel: 10,
  useNoteRangeSplit: true,
  knobMode: 'absolute',
  ccSmoothing: 0.35,
  ccPickup: false,
  pitchBendRange: 2,
  velocityCurve: 'linear',
  padMidiNotes: [...MIDI_PROFILES.akai_factory.padNotes],
  knobs: DEFAULT_KNOBS.map((k) => ({ ...k })),
  faders: DEFAULT_FADERS.map((f) => ({ ...f })),
};

export const DEFAULT_ARP_SETTINGS: ArpSettings = {
  enabled: false,
  latch: false,
  mode: 'up',
  division: '1/16',
  octaves: 1,
  gate: 0.65,
};

export const DEFAULT_NOTE_REPEAT: NoteRepeatSettings = {
  enabled: false,
  division: '1/16',
};

export const DRUM_KITS: Record<DrumKitId, { label: string; description: string }> = {
  boombap: { label: 'Boom Bap Classic', description: 'Tłusta stopa, chrupki werbel i klasyczne tomy' },
  trap808: { label: 'Trap 808', description: 'Głębokie suby 808, szybkie hi-haty i ostre clapy' },
  house909: { label: 'House 909', description: 'Klubowy puls 909, otwarty hat i jasny clap' },
  lofi: { label: 'Lo-Fi Tape', description: 'Ciepłe, przytłumione bębny winylowe' },
};

export function createDefaultPads(midiNotes: number[] = MIDI_PROFILES.akai_factory.padNotes): DrumPadConfig[] {
  const defs: Array<{
    name: string;
    shortName: string;
    bus: DrumPadConfig['bus'];
    color: string;
    volume: number;
  }> = [
    // Bank A (0..7) — bottom row first on MPC visual grid (4x2)
    { name: 'Stopa (Kick)', shortName: 'KICK', bus: 'kick', color: '#e02424', volume: 0.96 },
    { name: 'Werbel (Snare)', shortName: 'SNARE', bus: 'snare', color: '#e59a1a', volume: 0.88 },
    { name: 'Klaśnięcie (Clap)', shortName: 'CLAP', bus: 'snare', color: '#f59e0b', volume: 0.78 },
    { name: 'Sub 808 / Bass', shortName: '808', bus: 'kick', color: '#dc2626', volume: 0.85 },
    { name: 'Hi-Hat Zamk.', shortName: 'CHH', bus: 'hats', color: '#38bdf8', volume: 0.65 },
    { name: 'Hi-Hat Otw.', shortName: 'OHH', bus: 'hats', color: '#0ea5e9', volume: 0.6 },
    { name: 'Rimshot', shortName: 'RIM', bus: 'perc', color: '#22c55e', volume: 0.72 },
    { name: 'Shaker', shortName: 'SHAK', bus: 'hats', color: '#14b8a6', volume: 0.55 },
    // Bank B (8..15)
    { name: 'Tom Niski', shortName: 'TOM L', bus: 'perc', color: '#f97316', volume: 0.8 },
    { name: 'Tom Średni', shortName: 'TOM M', bus: 'perc', color: '#fb923c', volume: 0.78 },
    { name: 'Tom Wysoki', shortName: 'TOM H', bus: 'perc', color: '#fdba74', volume: 0.75 },
    { name: 'Crash', shortName: 'CRASH', bus: 'hats', color: '#94a3b8', volume: 0.55 },
    { name: 'Ride', shortName: 'RIDE', bus: 'hats', color: '#cbd5e1', volume: 0.52 },
    { name: 'Cowbell', shortName: 'COWB', bus: 'perc', color: '#eab308', volume: 0.62 },
    { name: 'Konga', shortName: 'CONGA', bus: 'perc', color: '#10b981', volume: 0.74 },
    { name: 'FX Zap', shortName: 'ZAP', bus: 'perc', color: '#f43f5e', volume: 0.64 },
  ];

  return defs.map((d, id) => ({
    id,
    name: d.name,
    shortName: d.shortName,
    bus: d.bus,
    midiNote: midiNotes[id] ?? 36 + id,
    volume: d.volume,
    pitch: 0,
    decay: 1.0,
    pan: 0,
    mute: false,
    solo: false,
    color: d.color,
  }));
}

export const DEFAULT_MIXER_CHANNELS: MixerChannelState[] = [
  { id: 'synth', label: 'Syntezator', volume: 0.82, pan: 0, mute: false, solo: false, sendReverb: 0.35, sendDelay: 0.28 },
  { id: 'kick', label: 'Stopa / 808', volume: 0.95, pan: 0, mute: false, solo: false, sendReverb: 0.04, sendDelay: 0 },
  { id: 'snare', label: 'Werbel / Clap', volume: 0.86, pan: 0, mute: false, solo: false, sendReverb: 0.18, sendDelay: 0.08 },
  { id: 'hats', label: 'Hi-Hat / Tal.', volume: 0.72, pan: 0.08, mute: false, solo: false, sendReverb: 0.1, sendDelay: 0.12 },
  { id: 'perc', label: 'Perc / Tomy', volume: 0.76, pan: -0.06, mute: false, solo: false, sendReverb: 0.22, sendDelay: 0.15 },
  { id: 'master', label: 'Suma (Master)', volume: 0.88, pan: 0, mute: false, solo: false, sendReverb: 0, sendDelay: 0 },
];

export function createEmptyDrums(): Record<number, StepCell[]> {
  const drums: Record<number, StepCell[]> = {};
  for (let p = 0; p < 16; p++) {
    drums[p] = Array.from({ length: 32 }, () => ({ active: false, velocity: 100 }));
  }
  return drums;
}

function setSteps(
  drums: Record<number, StepCell[]>,
  padId: number,
  steps: Array<[number, number] | number>
) {
  for (const s of steps) {
    if (typeof s === 'number') {
      drums[padId][s] = { active: true, velocity: 104 };
    } else {
      drums[padId][s[0]] = { active: true, velocity: s[1] };
    }
  }
}

export function createInitialPatterns(): PatternData[] {
  // Pattern A — Classic Akai Boom Bap groove
  const drumsA = createEmptyDrums();
  setSteps(drumsA, 0, [[0, 120], [7, 88], [10, 114], [14, 72]]);
  setSteps(drumsA, 1, [[4, 118], [12, 122]]);
  setSteps(drumsA, 2, [[12, 92]]);
  setSteps(drumsA, 4, [[0, 86], [2, 68], [4, 90], [6, 70], [8, 88], [10, 66], [12, 92], [14, 76]]);
  setSteps(drumsA, 5, [[14, 84]]);
  setSteps(drumsA, 6, [[3, 62], [15, 74]]);

  // Pattern B — Trap 808 energy
  const drumsB = createEmptyDrums();
  setSteps(drumsB, 0, [[0, 122], [6, 108], [10, 115]]);
  setSteps(drumsB, 3, [[0, 112], [6, 98], [10, 106], [13, 86]]);
  setSteps(drumsB, 2, [[4, 116], [12, 120]]);
  setSteps(drumsB, 1, [[12, 100]]);
  setSteps(drumsB, 4, [
    [0, 96], [2, 74], [3, 62], [4, 98], [6, 72], [8, 92],
    [9, 64], [10, 80], [11, 68], [12, 96], [14, 78], [15, 65],
  ]);

  // Pattern C — Four on the floor House
  const drumsC = createEmptyDrums();
  setSteps(drumsC, 0, [[0, 120], [4, 118], [8, 120], [12, 118]]);
  setSteps(drumsC, 2, [[4, 112], [12, 114]]);
  setSteps(drumsC, 4, [[0, 68], [4, 68], [8, 68], [12, 68]]);
  setSteps(drumsC, 5, [[2, 98], [6, 98], [10, 98], [14, 98]]);
  setSteps(drumsC, 7, [[1, 56], [3, 72], [5, 58], [7, 74], [9, 56], [11, 70], [13, 58], [15, 76]]);

  // Pattern D — Empty canvas for recording
  const drumsD = createEmptyDrums();

  return [
    {
      id: 'A',
      name: 'Wzór A — Boom Bap',
      length: 16,
      drums: drumsA,
      synthNotes: [
        { id: 'n1', midiNote: 60, startStep: 0, lengthSteps: 3.5, velocity: 86 },
        { id: 'n2', midiNote: 63, startStep: 0, lengthSteps: 3.5, velocity: 80 },
        { id: 'n3', midiNote: 67, startStep: 0, lengthSteps: 3.5, velocity: 82 },
        { id: 'n4', midiNote: 58, startStep: 8, lengthSteps: 3.5, velocity: 84 },
        { id: 'n5', midiNote: 62, startStep: 8, lengthSteps: 3.5, velocity: 78 },
        { id: 'n6', midiNote: 65, startStep: 8, lengthSteps: 3.5, velocity: 80 },
        { id: 'n7', midiNote: 70, startStep: 12, lengthSteps: 3, velocity: 76 },
      ],
    },
    {
      id: 'B',
      name: 'Wzór B — Trap 808',
      length: 16,
      drums: drumsB,
      synthNotes: [
        { id: 'b1', midiNote: 60, startStep: 0, lengthSteps: 1.5, velocity: 92 },
        { id: 'b2', midiNote: 67, startStep: 4, lengthSteps: 1.5, velocity: 86 },
        { id: 'b3', midiNote: 63, startStep: 8, lengthSteps: 2, velocity: 90 },
        { id: 'b4', midiNote: 62, startStep: 12, lengthSteps: 2, velocity: 82 },
      ],
    },
    {
      id: 'C',
      name: 'Wzór C — House 909',
      length: 16,
      drums: drumsC,
      synthNotes: [
        { id: 'c1', midiNote: 57, startStep: 0, lengthSteps: 2, velocity: 88 },
        { id: 'c2', midiNote: 60, startStep: 0, lengthSteps: 2, velocity: 82 },
        { id: 'c3', midiNote: 64, startStep: 3, lengthSteps: 1.5, velocity: 85 },
        { id: 'c4', midiNote: 62, startStep: 6, lengthSteps: 2, velocity: 86 },
        { id: 'c5', midiNote: 65, startStep: 10, lengthSteps: 2, velocity: 84 },
        { id: 'c6', midiNote: 69, startStep: 14, lengthSteps: 1.5, velocity: 80 },
      ],
    },
    {
      id: 'D',
      name: 'Wzór D — Pusty',
      length: 16,
      drums: drumsD,
      synthNotes: [],
    },
  ];
}

// Computer keyboard -> MIDI note offset relative to current octave base (C)
export const COMPUTER_KEY_TO_NOTE_OFFSET: Record<string, number> = {
  a: 0, // C
  w: 1, // C#
  s: 2, // D
  e: 3, // D#
  d: 4, // E
  f: 5, // F
  t: 6, // F#
  g: 7, // G
  y: 8, // G#
  h: 9, // A
  u: 10, // A#
  j: 11, // B
  k: 12, // C+1
  o: 13, // C#+1
  l: 14, // D+1
  p: 15, // D#+1
  ';': 16, // E+1
};

// Computer keyboard -> drum pad index inside active bank (0..7)
export const COMPUTER_KEY_TO_PAD_SLOT: Record<string, number> = {
  '1': 0,
  '2': 1,
  '3': 2,
  '4': 3,
  '5': 4,
  '6': 5,
  '7': 6,
  '8': 7,
};
