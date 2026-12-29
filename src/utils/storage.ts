import {
  DrumKitId,
  FxParams,
  MidiSettings,
  MixerChannelState,
  PatternData,
  SynthParams,
  SynthPreset,
} from '../types/studio';

const STORAGE_KEYS = {
  midi: 'mpk_studio_midi_v1',
  project: 'mpk_studio_project_v1',
  customPresets: 'mpk_studio_presets_v1',
};

export interface SavedProject {
  bpm: number;
  swing: number;
  drumKit: DrumKitId;
  activePatternIndex: number;
  patterns: PatternData[];
  synthParams: SynthParams;
  activePresetId: string;
  fxParams: FxParams;
  mixerChannels: MixerChannelState[];
  octave: number;
}

export function loadMidiSettings(): Partial<MidiSettings> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.midi);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveMidiSettings(settings: MidiSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.midi, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadProject(): SavedProject | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.project);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveProject(project: SavedProject): void {
  try {
    localStorage.setItem(STORAGE_KEYS.project, JSON.stringify(project));
  } catch {
    // ignore
  }
}

export function loadCustomPresets(): SynthPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.customPresets);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCustomPresets(presets: SynthPreset[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.customPresets, JSON.stringify(presets));
  } catch {
    // ignore
  }
}
