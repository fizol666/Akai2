import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audioEngine } from './audio/audioEngine';
import { triggerDownload } from './audio/wavExporter';
import { HardwareDeck } from './components/HardwareDeck';
import { MidiView } from './components/MidiView';
import { PWAInstallControls } from './components/PWAInstallControls';
import { SequencerView } from './components/SequencerView';
import { SynthView } from './components/SynthView';
import { TopBar } from './components/TopBar';
import { TransportBar } from './components/TransportBar';
import { MixerView } from './components/MixerView';
import {
  COMPUTER_KEY_TO_NOTE_OFFSET,
  COMPUTER_KEY_TO_PAD_SLOT,
  createDefaultPads,
  createEmptyDrums,
  createInitialPatterns,
  DEFAULT_ARP_SETTINGS,
  DEFAULT_FADERS,
  DEFAULT_FX_PARAMS,
  DEFAULT_MIDI_SETTINGS,
  DEFAULT_MIXER_CHANNELS,
  DEFAULT_NOTE_REPEAT,
  DEFAULT_SYNTH_PARAMS,
  divisionToBeats,
  MIDI_PROFILES,
  midiNoteToName,
  SYNTH_PRESETS,
} from './data/defaults';
import {
  applyVelocityCurve,
  formatMidiLogEntry,
  MidiController,
  midiController,
  MidiDeviceInfo,
  ParsedMidiMessage,
} from './midi/midiEngine';
import {
  ArpSettings,
  DrumKitId,
  DrumPadConfig,
  FaderTargetId,
  FxParams,
  KnobMapping,
  KnobTargetId,
  MidiEventLogEntry,
  MidiLearnTarget,
  MidiSettings,
  MixerChannelState,
  NoteRepeatSettings,
  OledMessage,
  PatternData,
  SynthParams,
  SynthPreset,
  WorkspaceTab,
} from './types/studio';
import {
  loadCustomPresets,
  loadMidiSettings,
  loadProject,
  saveCustomPresets,
  saveMidiSettings,
  saveProject,
} from './utils/storage';

const KNOB_TARGET_LABELS: Record<KnobTargetId, string> = {
  filterCutoff: 'Cutoff',
  filterResonance: 'Rezonans',
  attack: 'Atak',
  decay: 'Decay',
  sustain: 'Sustain',
  release: 'Release',
  fxMix: 'FX Mix',
  reverbMix: 'Reverb',
  delayMix: 'Delay',
  drive: 'Drive',
  lfoRate: 'LFO Hz',
  osc2Detune: 'Detune',
  masterVolume: 'Głośność',
};

const KNOB_TARGET_RANGES: Record<KnobTargetId, [number, number]> = {
  filterCutoff: [80, 14000],
  filterResonance: [0.5, 16],
  attack: [0.002, 1.5],
  decay: [0.02, 2.0],
  sustain: [0, 1],
  release: [0.03, 2.5],
  fxMix: [0, 0.9],
  reverbMix: [0, 1.0],
  delayMix: [0, 0.9],
  drive: [0, 1.0],
  lfoRate: [0.2, 16],
  osc2Detune: [-50, 50],
  masterVolume: [0, 1.15],
};

function mergeMidiSettings(saved: Partial<MidiSettings> | null): MidiSettings {
  if (!saved) return { ...DEFAULT_MIDI_SETTINGS };
  return {
    ...DEFAULT_MIDI_SETTINGS,
    ...saved,
    padMidiNotes:
      saved.padMidiNotes && saved.padMidiNotes.length === 16
        ? saved.padMidiNotes
        : [...DEFAULT_MIDI_SETTINGS.padMidiNotes],
    knobs:
      saved.knobs && saved.knobs.length === 8
        ? saved.knobs
        : DEFAULT_MIDI_SETTINGS.knobs.map((k) => ({ ...k })),
    faders:
      saved.faders && saved.faders.length > 0
        ? DEFAULT_FADERS.map((def) => {
            const match = saved.faders?.find((sf) => sf.id === def.id);
            return match ? { ...def, cc: match.cc } : { ...def };
          })
        : DEFAULT_FADERS.map((f) => ({ ...f })),
  };
}

export default function App() {
  const initialProject = useMemo(() => loadProject(), []);
  const initialMidi = useMemo(() => mergeMidiSettings(loadMidiSettings()), []);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('sequencer');
  const [deckCollapsed, setDeckCollapsed] = useState(false);

  // Musical transport & pattern state
  const [bpm, setBpm] = useState<number>(initialProject?.bpm ?? 116);
  const [swing, setSwing] = useState<number>(initialProject?.swing ?? 14);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecordingPattern, setIsRecordingPattern] = useState(false);
  const [loopEnabled, setLoopEnabled] = useState(true);
  const [metronomeEnabled, setMetronomeEnabled] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  const [patterns, setPatterns] = useState<PatternData[]>(
    initialProject?.patterns?.length === 4 ? initialProject.patterns : createInitialPatterns()
  );
  const [activePatternIndex, setActivePatternIndex] = useState(
    initialProject?.activePatternIndex ?? 0
  );

  // Instruments & FX
  const [drumKit, setDrumKit] = useState<DrumKitId>(initialProject?.drumKit ?? 'boombap');
  const [pads, setPads] = useState<DrumPadConfig[]>(() =>
    createDefaultPads(initialMidi.padMidiNotes)
  );
  const [activeBank, setActiveBank] = useState<0 | 1>(0);
  const [selectedPadId, setSelectedPadId] = useState(0);

  const [customPresets, setCustomPresets] = useState<SynthPreset[]>(() => loadCustomPresets());
  const allPresets = useMemo(
    () => [...SYNTH_PRESETS, ...customPresets],
    [customPresets]
  );
  const [activePresetId, setActivePresetId] = useState(
    initialProject?.activePresetId ?? SYNTH_PRESETS[0].id
  );
  const [synthParams, setSynthParams] = useState<SynthParams>(
    initialProject?.synthParams ?? { ...DEFAULT_SYNTH_PARAMS }
  );
  const [fxParams, setFxParams] = useState<FxParams>(
    initialProject?.fxParams ?? { ...DEFAULT_FX_PARAMS }
  );
  const [mixerChannels, setMixerChannels] = useState<MixerChannelState[]>(
    initialProject?.mixerChannels?.length === 6
      ? initialProject.mixerChannels
      : DEFAULT_MIXER_CHANNELS.map((c) => ({ ...c }))
  );

  // Hardware Performance State
  const [octave, setOctave] = useState(initialProject?.octave ?? 3);
  const [fullLevel, setFullLevel] = useState(false);
  const [arp, setArp] = useState<ArpSettings>({ ...DEFAULT_ARP_SETTINGS });
  const [noteRepeat, setNoteRepeat] = useState<NoteRepeatSettings>({ ...DEFAULT_NOTE_REPEAT });
  const [joystick, setJoystick] = useState({ x: 0, y: 0 });
  const [activeNotes, setActiveNotes] = useState<Set<number>>(new Set());
  const [activePadLevels, setActivePadLevels] = useState<Record<number, number>>({});
  const [oled, setOled] = useState<OledMessage>({
    line1: 'MPK Studio',
    line2: 'Gotowy do gry',
    valueNorm: 0.65,
    updatedAt: Date.now(),
  });

  // WAV Recording
  const [isRecordingWav, setIsRecordingWav] = useState(false);
  const [wavDurationSec, setWavDurationSec] = useState(0);

  // Web MIDI State
  const [midiSettings, setMidiSettings] = useState<MidiSettings>(initialMidi);
  const [midiInputs, setMidiInputs] = useState<MidiDeviceInfo[]>([]);
  const [midiOutputs, setMidiOutputs] = useState<MidiDeviceInfo[]>([]);
  const [midiConnected, setMidiConnected] = useState(false);
  const [midiDeviceName, setMidiDeviceName] = useState('');
  const [midiError, setMidiError] = useState<string | null>(null);
  const [midiLearnTarget, setMidiLearnTarget] = useState<MidiLearnTarget>(null);
  const [midiLog, setMidiLog] = useState<MidiEventLogEntry[]>([]);

  // Refs for real-time audio/MIDI callbacks without stale closures
  const stateRef = useRef({
    bpm,
    swing,
    isPlaying,
    isRecordingPattern,
    loopEnabled,
    metronomeEnabled,
    patterns,
    activePatternIndex,
    pads,
    drumKit,
    synthParams,
    fxParams,
    mixerChannels,
    octave,
    fullLevel,
    arp,
    noteRepeat,
    midiSettings,
    midiLearnTarget,
  });
  stateRef.current = {
    bpm,
    swing,
    isPlaying,
    isRecordingPattern,
    loopEnabled,
    metronomeEnabled,
    patterns,
    activePatternIndex,
    pads,
    drumKit,
    synthParams,
    fxParams,
    mixerChannels,
    octave,
    fullLevel,
    arp,
    noteRepeat,
    midiSettings,
    midiLearnTarget,
  };

  // Smooth CC filter & Soft-Takeover pickup tracking
  const ccSmoothRef = useRef<Map<string, number>>(new Map());
  const ccPickupLockedRef = useRef<Set<string>>(new Set());
  const lastStepTimeRef = useRef<number>(0);
  const currentStepRef = useRef<number>(0);
  const tapTimesRef = useRef<number[]>([]);
  const heldNotesRef = useRef<number[]>([]); // in order pressed (for Arp)
  const heldPadsRef = useRef<Map<number, number>>(new Map()); // padId -> velocity127 (for Note Repeat)
  const arpIndexRef = useRef(0);
  const arpDirRef = useRef(1);
  const pcHeldKeysRef = useRef<Map<string, number>>(new Map());
  const pcHeldPadsRef = useRef<Map<string, number>>(new Map());

  // Sync engine parameters
  useEffect(() => {
    audioEngine.setSynthParams(synthParams);
  }, [synthParams]);

  useEffect(() => {
    audioEngine.setFxParams(fxParams);
  }, [fxParams]);

  useEffect(() => {
    audioEngine.setBpm(bpm);
  }, [bpm]);

  useEffect(() => {
    audioEngine.applyMixerChannels(mixerChannels);
  }, [mixerChannels]);

  // Persist project & settings
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveProject({
        bpm,
        swing,
        drumKit,
        activePatternIndex,
        patterns,
        synthParams,
        activePresetId,
        fxParams,
        mixerChannels,
        octave,
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [
    bpm,
    swing,
    drumKit,
    activePatternIndex,
    patterns,
    synthParams,
    activePresetId,
    fxParams,
    mixerChannels,
    octave,
  ]);

  useEffect(() => {
    saveMidiSettings(midiSettings);
  }, [midiSettings]);

  useEffect(() => {
    saveCustomPresets(customPresets);
  }, [customPresets]);

  // WAV recording timer
  useEffect(() => {
    if (!isRecordingWav) {
      setWavDurationSec(0);
      return;
    }
    const start = Date.now();
    const id = window.setInterval(() => {
      setWavDurationSec((Date.now() - start) / 1000);
    }, 250);
    return () => clearInterval(id);
  }, [isRecordingWav]);

  // Pad flash fadeout helper
  const flashPad = useCallback((padId: number, velNorm: number) => {
    setActivePadLevels((prev) => ({ ...prev, [padId]: Math.max(0.4, velNorm) }));
    window.setTimeout(() => {
      setActivePadLevels((prev) => {
        if (!prev[padId]) return prev;
        const next = { ...prev };
        delete next[padId];
        return next;
      });
    }, 150);
  }, []);

  const showOled = useCallback((line1: string, line2: string, valueNorm?: number) => {
    setOled({ line1, line2, valueNorm, updatedAt: Date.now() });
  }, []);

  // Value normalization helpers for knobs K1–K8
  const getKnobNorm = useCallback(
    (k: KnobMapping): number => {
      const master = mixerChannels.find((c) => c.id === 'master')?.volume ?? 0.88;
      switch (k.target) {
        case 'filterCutoff':
          return Math.max(
            0,
            Math.min(1, Math.log(Math.max(80, synthParams.filterCutoff) / 80) / Math.log(14000 / 80))
          );
        case 'filterResonance':
          return Math.max(0, Math.min(1, (synthParams.filterResonance - 0.5) / 15.5));
        case 'attack':
          return Math.max(0, Math.min(1, synthParams.attack / 1.5));
        case 'decay':
          return Math.max(0, Math.min(1, synthParams.decay / 2.0));
        case 'sustain':
          return Math.max(0, Math.min(1, synthParams.sustain));
        case 'release':
          return Math.max(0, Math.min(1, synthParams.release / 2.5));
        case 'fxMix':
        case 'reverbMix':
          return Math.max(0, Math.min(1, fxParams.reverbMix));
        case 'delayMix':
          return Math.max(0, Math.min(1, fxParams.delayMix / 0.9));
        case 'drive':
          return Math.max(0, Math.min(1, fxParams.drive));
        case 'lfoRate':
          return Math.max(0, Math.min(1, (synthParams.lfoRate - 0.2) / 15.8));
        case 'osc2Detune':
          return Math.max(0, Math.min(1, (synthParams.osc2Detune + 50) / 100));
        case 'masterVolume':
          return Math.max(0, Math.min(1, master / 1.15));
      }
    },
    [synthParams, fxParams, mixerChannels]
  );

  const getKnobDisplay = useCallback(
    (k: KnobMapping): string => {
      const master = mixerChannels.find((c) => c.id === 'master')?.volume ?? 0.88;
      switch (k.target) {
        case 'filterCutoff':
          return synthParams.filterCutoff >= 1000
            ? `${(synthParams.filterCutoff / 1000).toFixed(1)}kHz`
            : `${Math.round(synthParams.filterCutoff)}Hz`;
        case 'filterResonance':
          return synthParams.filterResonance.toFixed(1);
        case 'attack':
          return `${Math.round(synthParams.attack * 1000)}ms`;
        case 'decay':
          return `${Math.round(synthParams.decay * 1000)}ms`;
        case 'sustain':
          return `${Math.round(synthParams.sustain * 100)}%`;
        case 'release':
          return `${synthParams.release.toFixed(2)}s`;
        case 'fxMix':
        case 'reverbMix':
          return `${Math.round(fxParams.reverbMix * 100)}%`;
        case 'delayMix':
          return `${Math.round(fxParams.delayMix * 100)}%`;
        case 'drive':
          return `${Math.round(fxParams.drive * 100)}%`;
        case 'lfoRate':
          return `${synthParams.lfoRate.toFixed(1)}Hz`;
        case 'osc2Detune':
          return `${Math.round(synthParams.osc2Detune)}ct`;
        case 'masterVolume':
          return `${Math.round(master * 100)}%`;
      }
    },
    [synthParams, fxParams, mixerChannels]
  );

  const applyKnobTargetValue = useCallback(
    (target: KnobTargetId, norm: number, oledPrefix?: string) => {
      const n = Math.max(0, Math.min(1, norm));
      let display = '';
      switch (target) {
        case 'filterCutoff': {
          const hz = 80 * Math.pow(14000 / 80, n);
          setSynthParams((p) => ({ ...p, filterCutoff: hz }));
          display = hz >= 1000 ? `${(hz / 1000).toFixed(1)} kHz` : `${Math.round(hz)} Hz`;
          break;
        }
        case 'filterResonance': {
          const q = 0.5 + n * 15.5;
          setSynthParams((p) => ({ ...p, filterResonance: q }));
          display = `Q ${q.toFixed(1)}`;
          break;
        }
        case 'attack': {
          const a = Math.max(0.002, n * 1.5);
          setSynthParams((p) => ({ ...p, attack: a }));
          display = `${Math.round(a * 1000)} ms`;
          break;
        }
        case 'decay': {
          const d = Math.max(0.02, n * 2.0);
          setSynthParams((p) => ({ ...p, decay: d }));
          display = `${Math.round(d * 1000)} ms`;
          break;
        }
        case 'sustain': {
          setSynthParams((p) => ({ ...p, sustain: n }));
          display = `${Math.round(n * 100)}%`;
          break;
        }
        case 'release': {
          const r = Math.max(0.03, n * 2.5);
          setSynthParams((p) => ({ ...p, release: r }));
          display = `${r.toFixed(2)} s`;
          break;
        }
        case 'fxMix': {
          const mix = n * 0.9;
          setFxParams((p) => ({ ...p, reverbMix: mix, delayMix: mix * 0.85 }));
          display = `${Math.round(mix * 100)}%`;
          break;
        }
        case 'reverbMix': {
          setFxParams((p) => ({ ...p, reverbMix: n }));
          display = `${Math.round(n * 100)}%`;
          break;
        }
        case 'delayMix': {
          const d = n * 0.9;
          setFxParams((p) => ({ ...p, delayMix: d }));
          display = `${Math.round(d * 100)}%`;
          break;
        }
        case 'drive': {
          setFxParams((p) => ({ ...p, drive: n }));
          display = `${Math.round(n * 100)}%`;
          break;
        }
        case 'lfoRate': {
          const hz = 0.2 + n * 15.8;
          setSynthParams((p) => ({ ...p, lfoRate: hz }));
          display = `${hz.toFixed(1)} Hz`;
          break;
        }
        case 'osc2Detune': {
          const ct = n * 100 - 50;
          setSynthParams((p) => ({ ...p, osc2Detune: ct }));
          display = `${Math.round(ct)} ct`;
          break;
        }
        case 'masterVolume': {
          const vol = n * 1.15;
          setMixerChannels((prev) =>
            prev.map((c) => (c.id === 'master' ? { ...c, volume: vol, mute: false } : c))
          );
          display = `${Math.round(vol * 100)}%`;
          break;
        }
      }
      showOled(oledPrefix ?? KNOB_TARGET_LABELS[target], display, n);
    },
    [showOled]
  );

  const applyFaderTargetValue = useCallback(
    (id: FaderTargetId, norm: number, label: string, ccNum?: number) => {
      const n = Math.max(0, Math.min(1, norm));
      const tag = ccNum !== undefined ? `${label} (CC${ccNum})` : label;
      if (id === 'fx_reverb') {
        setFxParams((p) => ({ ...p, reverbMix: n }));
        showOled(tag, `${Math.round(n * 100)}%`, n);
        return;
      }
      if (id === 'fx_delay') {
        setFxParams((p) => ({ ...p, delayMix: n * 0.9 }));
        showOled(tag, `${Math.round(n * 90)}%`, n);
        return;
      }
      if (id === 'fx_drive') {
        setFxParams((p) => ({ ...p, drive: n }));
        showOled(tag, `${Math.round(n * 100)}%`, n);
        return;
      }
      const chId = id.replace('ch_', '') as MixerChannelState['id'];
      const maxVol = chId === 'master' ? 1.15 : 1.2;
      const vol = n * maxVol;
      setMixerChannels((prev) =>
        prev.map((c) => (c.id === chId ? { ...c, volume: vol, mute: false } : c))
      );
      showOled(tag, `${Math.round(vol * 100)}%`, n);
    },
    [showOled]
  );

  const getCurrentFaderNorm = useCallback((id: FaderTargetId): number => {
    const st = stateRef.current;
    if (id === 'fx_reverb') return st.fxParams.reverbMix;
    if (id === 'fx_delay') return st.fxParams.delayMix / 0.9;
    if (id === 'fx_drive') return st.fxParams.drive;
    const chId = id.replace('ch_', '') as MixerChannelState['id'];
    const maxVol = chId === 'master' ? 1.15 : 1.2;
    return (st.mixerChannels.find((c) => c.id === chId)?.volume ?? 0.8) / maxVol;
  }, []);

  const getCurrentKnobNormFromRef = useCallback((k: KnobMapping): number => {
    const st = stateRef.current;
    const master = st.mixerChannels.find((c) => c.id === 'master')?.volume ?? 0.88;
    switch (k.target) {
      case 'filterCutoff':
        return Math.log(Math.max(80, st.synthParams.filterCutoff) / 80) / Math.log(14000 / 80);
      case 'filterResonance':
        return (st.synthParams.filterResonance - 0.5) / 15.5;
      case 'attack':
        return st.synthParams.attack / 1.5;
      case 'decay':
        return st.synthParams.decay / 2.0;
      case 'sustain':
        return st.synthParams.sustain;
      case 'release':
        return st.synthParams.release / 2.5;
      case 'fxMix':
      case 'reverbMix':
        return st.fxParams.reverbMix;
      case 'delayMix':
        return st.fxParams.delayMix / 0.9;
      case 'drive':
        return st.fxParams.drive;
      case 'lfoRate':
        return (st.synthParams.lfoRate - 0.2) / 15.8;
      case 'osc2Detune':
        return (st.synthParams.osc2Detune + 50) / 100;
      case 'masterVolume':
        return master / 1.15;
    }
  }, []);

  // Trigger drum pad & optionally live-record to active pattern
  const triggerPadSound = useCallback(
    (padId: number, velocity127: number, recordIfArmed = true) => {
      const st = stateRef.current;
      const pad = st.pads[padId];
      if (!pad) return;
      const vel = st.fullLevel ? 127 : Math.max(1, Math.min(127, velocity127));
      const anySolo = st.pads.some((p) => p.solo);
      if (!pad.mute && (!anySolo || pad.solo)) {
        audioEngine.triggerPad(pad, st.drumKit, vel / 127);
      }
      flashPad(padId, vel / 127);
      showOled(pad.shortName, `VEL ${vel}`, vel / 127);

      if (recordIfArmed && st.isRecordingPattern && st.isPlaying) {
        const stepIdx = currentStepRef.current;
        setPatterns((prev) =>
          prev.map((pat, i) => {
            if (i !== st.activePatternIndex) return pat;
            const nextRow = [...(pat.drums[padId] ?? [])];
            nextRow[stepIdx] = { active: true, velocity: vel };
            return { ...pat, drums: { ...pat.drums, [padId]: nextRow } };
          })
        );
      }
    },
    [flashPad, showOled]
  );

  const handlePadDown = useCallback(
    (padId: number, velocity127: number) => {
      audioEngine.resume();
      const vel = stateRef.current.fullLevel ? 127 : velocity127;
      heldPadsRef.current.set(padId, vel);
      triggerPadSound(padId, vel, true);
    },
    [triggerPadSound]
  );

  const handlePadUp = useCallback((padId: number) => {
    heldPadsRef.current.delete(padId);
  }, []);

  // Synth note handlers
  const handleNoteDown = useCallback(
    (midiNote: number, velocity127: number) => {
      audioEngine.resume();
      const st = stateRef.current;
      const vel = st.fullLevel ? 127 : Math.max(1, Math.min(127, velocity127));
      if (!heldNotesRef.current.includes(midiNote)) {
        heldNotesRef.current.push(midiNote);
      }
      setActiveNotes((prev) => {
        const next = new Set(prev);
        next.add(midiNote);
        return next;
      });

      if (!st.arp.enabled) {
        audioEngine.noteOn(midiNote, vel / 127);
      }

      showOled(midiNoteToName(midiNote), `Nuta #${midiNote} · v${vel}`, vel / 127);

      if (st.isRecordingPattern && st.isPlaying && !st.arp.enabled) {
        const stepIdx = currentStepRef.current;
        setPatterns((prev) =>
          prev.map((pat, i) => {
            if (i !== st.activePatternIndex) return pat;
            const exists = pat.synthNotes.some(
              (n) => n.midiNote === midiNote && Math.floor(n.startStep) === stepIdx
            );
            if (exists) return pat;
            return {
              ...pat,
              synthNotes: [
                ...pat.synthNotes,
                {
                  id: `rec_${Date.now()}_${midiNote}`,
                  midiNote,
                  startStep: stepIdx,
                  lengthSteps: 1.5,
                  velocity: vel,
                },
              ],
            };
          })
        );
      }
    },
    [showOled]
  );

  const handleNoteUp = useCallback((midiNote: number) => {
    const st = stateRef.current;
    if (!st.arp.latch) {
      heldNotesRef.current = heldNotesRef.current.filter((n) => n !== midiNote);
    }
    setActiveNotes((prev) => {
      if (!prev.has(midiNote)) return prev;
      const next = new Set(prev);
      next.delete(midiNote);
      return next;
    });
    if (!st.arp.enabled) {
      audioEngine.noteOff(midiNote);
    }
  }, []);

  const handleJoystickChange = useCallback(
    (x: number, y: number) => {
      setJoystick({ x, y });
      audioEngine.setPitchBend(x, stateRef.current.midiSettings.pitchBendRange);
      audioEngine.setModWheel(y);
      if (Math.abs(x) > 0.05 || y > 0.05) {
        showOled(
          'JOYSTICK',
          `PB ${x >= 0 ? '+' : ''}${Math.round(x * 100)}% · M ${Math.round(y * 100)}%`,
          Math.max(Math.abs(x), y)
        );
      }
    },
    [showOled]
  );

  // Incoming Web MIDI message handler
  const handleMidiMessage = useCallback(
    (msg: ParsedMidiMessage) => {
      const entry = formatMidiLogEntry(msg, 'IN');
      setMidiLog((prev) => [entry, ...prev.slice(0, 79)]);

      const st = stateRef.current;
      const ms = st.midiSettings;

      // MIDI Learn interception
      if (st.midiLearnTarget) {
        if (st.midiLearnTarget.kind === 'pad' && msg.command === 'noteon') {
          const padIdx = st.midiLearnTarget.index;
          setMidiSettings((prev) => {
            const nextNotes = [...prev.padMidiNotes];
            nextNotes[padIdx] = msg.data1;
            return { ...prev, profileId: 'custom', padMidiNotes: nextNotes };
          });
          setPads((prev) =>
            prev.map((p) => (p.id === padIdx ? { ...p, midiNote: msg.data1 } : p))
          );
          setMidiLearnTarget(null);
          showOled('MIDI LEARN', `Pad ${padIdx + 1} → #${msg.data1}`, 1);
          return;
        }
        if (st.midiLearnTarget.kind === 'knob' && msg.command === 'cc') {
          const knobIdx = st.midiLearnTarget.index;
          setMidiSettings((prev) => ({
            ...prev,
            profileId: 'custom',
            knobs: prev.knobs.map((k, i) => (i === knobIdx ? { ...k, cc: msg.data1 } : k)),
          }));
          setMidiLearnTarget(null);
          showOled('MIDI LEARN', `K${knobIdx + 1} → CC ${msg.data1}`, 1);
          return;
        }
        if (st.midiLearnTarget.kind === 'fader' && msg.command === 'cc') {
          const faderId = st.midiLearnTarget.id;
          setMidiSettings((prev) => ({
            ...prev,
            profileId: 'custom',
            faders: prev.faders.map((f) =>
              f.id === faderId ? { ...f, cc: msg.data1 } : f
            ),
          }));
          setMidiLearnTarget(null);
          showOled('MIDI LEARN', `Fader → CC ${msg.data1}`, 1);
          return;
        }
      }

      if (msg.command === 'pitchbend') {
        const raw14 = (msg.data2 << 7) | msg.data1;
        const normX = (raw14 - 8192) / 8192;
        setJoystick((prev) => ({ ...prev, x: normX }));
        audioEngine.setPitchBend(normX, ms.pitchBendRange);
        showOled('PITCH BEND', `${normX >= 0 ? '+' : ''}${Math.round(normX * 100)}%`, (normX + 1) / 2);
        return;
      }

      if (msg.command === 'cc') {
        const ccNum = msg.data1;
        const ccVal = msg.data2;

        // Standard Mod Wheel (Joystick Y on Akai MPK Mini Mk3)
        if (ccNum === 1) {
          const mod = ccVal / 127;
          setJoystick((prev) => ({ ...prev, y: mod }));
          audioEngine.setModWheel(mod);
          showOled('MOD WHEEL', `CC1 · ${Math.round(mod * 100)}%`, mod);
          return;
        }

        // Standard Sustain Pedal (CC64) -> Arp Latch helper
        if (ccNum === 64 && ccVal >= 64) {
          setArp((prev) => ({ ...prev, latch: !prev.latch }));
          return;
        }

        // Helper to compute smoothed / pickup normalized value
        const computeSmoothedNorm = (
          key: string,
          currentNorm: number
        ): number | null => {
          let rawTarget: number;
          if (ms.knobMode === 'relative_twos') {
            const delta = ccVal < 64 ? ccVal : ccVal - 128;
            rawTarget = Math.max(0, Math.min(1, currentNorm + delta * 0.014));
          } else if (ms.knobMode === 'relative_bin') {
            const delta = ccVal - 64;
            rawTarget = Math.max(0, Math.min(1, currentNorm + delta * 0.014));
          } else {
            rawTarget = ccVal / 127;
            // Soft-takeover pickup prevents abrupt parameter jumps
            if (ms.ccPickup && Math.abs(rawTarget - currentNorm) > 0.08) {
              if (!ccPickupLockedRef.current.has(key)) {
                ccPickupLockedRef.current.add(key);
                showOled('PICKUP', `Cel ${Math.round(currentNorm * 100)}%`, currentNorm);
                return null;
              }
            } else {
              ccPickupLockedRef.current.delete(key);
            }
          }

          const prevSmooth = ccSmoothRef.current.get(key) ?? currentNorm;
          const alpha = 1 - Math.max(0, Math.min(0.85, ms.ccSmoothing));
          const next = ms.knobMode === 'absolute' ? prevSmooth + (rawTarget - prevSmooth) * alpha : rawTarget;
          ccSmoothRef.current.set(key, next);
          return Math.max(0, Math.min(1, next));
        };

        // Match Akai K1–K8 encoders
        const matchedKnob = ms.knobs.find((k) => k.cc === ccNum);
        if (matchedKnob) {
          const cur = getCurrentKnobNormFromRef(matchedKnob);
          const nextNorm = computeSmoothedNorm(`k_${matchedKnob.index}`, cur);
          if (nextNorm !== null) {
            applyKnobTargetValue(
              matchedKnob.target,
              nextNorm,
              `K${matchedKnob.index + 1} ${matchedKnob.label}`
            );
          }
          return;
        }

        // Match Mixer Faders & FX CC controls
        const matchedFader = ms.faders.find((f) => f.cc === ccNum);
        if (matchedFader) {
          const cur = getCurrentFaderNorm(matchedFader.id);
          const nextNorm = computeSmoothedNorm(`f_${matchedFader.id}`, cur);
          if (nextNorm !== null) {
            applyFaderTargetValue(matchedFader.id, nextNorm, matchedFader.label, ccNum);
          }
          return;
        }

        return;
      }

      if (msg.command === 'noteon' || msg.command === 'noteoff') {
        const isPadChannel = ms.padsChannel !== 0 && msg.channel === ms.padsChannel;
        const padIdx = ms.padMidiNotes.indexOf(msg.data1);
        const isMappedPad =
          isPadChannel || (ms.useNoteRangeSplit && padIdx !== -1 && (ms.padsChannel === 0 || msg.channel !== ms.keysChannel));

        if (isMappedPad && padIdx !== -1) {
          if (msg.command === 'noteon') {
            const vel = applyVelocityCurve(msg.data2, ms.velocityCurve);
            setSelectedPadId(padIdx);
            setActiveBank(padIdx >= 8 ? 1 : 0);
            handlePadDown(padIdx, vel);
          } else {
            handlePadUp(padIdx);
          }
          return;
        }

        // Route to synth keyboard
        if (ms.keysChannel === 0 || msg.channel === ms.keysChannel || !isPadChannel) {
          if (msg.command === 'noteon') {
            const vel = applyVelocityCurve(msg.data2, ms.velocityCurve);
            handleNoteDown(msg.data1, vel);
          } else {
            handleNoteUp(msg.data1);
          }
        }
      }
    },
    [
      applyFaderTargetValue,
      applyKnobTargetValue,
      getCurrentFaderNorm,
      getCurrentKnobNormFromRef,
      handleNoteDown,
      handleNoteUp,
      handlePadDown,
      handlePadUp,
      showOled,
    ]
  );

  const selectMidiInputById = useCallback(
    (id: string) => {
      const dev = midiController.selectInput(id);
      setMidiSettings((prev) => ({ ...prev, inputId: id }));
      if (dev) {
        setMidiConnected(true);
        setMidiDeviceName(dev.name);
        showOled('MIDI AKTYWNE', dev.name, 1);
      } else {
        setMidiConnected(false);
        setMidiDeviceName('');
      }
    },
    [showOled]
  );

  const connectMidi = useCallback(async () => {
    setMidiError(null);
    const res = await midiController.connect();
    setMidiInputs(res.inputs);
    setMidiOutputs(res.outputs);
    if (!res.supported || !res.granted) {
      setMidiError(res.error ?? 'Nie udało się połączyć MIDI.');
      return;
    }
    const akai = res.inputs.find((d) => d.isAkaiMpk);
    const preferred =
      akai ??
      res.inputs.find((d) => d.id === stateRef.current.midiSettings.inputId) ??
      res.inputs[0];
    if (preferred) {
      selectMidiInputById(preferred.id);
    } else {
      setMidiConnected(false);
      setMidiDeviceName('');
      showOled('BRAK URZĄDZEŃ', 'Podłącz Akai USB', 0);
    }
  }, [selectMidiInputById, showOled]);

  // Set MIDI callbacks & auto-probe on mount
  useEffect(() => {
    midiController.setCallbacks(handleMidiMessage, (inputs, outputs) => {
      setMidiInputs(inputs);
      setMidiOutputs(outputs);
      if (inputs.length === 0) {
        setMidiConnected(false);
        setMidiDeviceName('');
      }
    });
    if (MidiController.isSupported()) {
      void connectMidi();
    }
    return () => {
      midiController.disconnect();
    };
  }, [handleMidiMessage, connectMidi]);

  // High-precision Lookahead Sequencer Scheduler
  useEffect(() => {
    if (!isPlaying) return;
    audioEngine.resume();

    let nextNoteTime = audioEngine.getCurrentTime() + 0.04;
    let step = currentStepRef.current;

    const timer = window.setInterval(() => {
      const st = stateRef.current;
      const now = audioEngine.getCurrentTime();
      const pat = st.patterns[st.activePatternIndex];
      if (!pat) return;
      const baseStepDur = 60 / Math.max(40, st.bpm) / 4; // 16th note

      while (nextNoteTime < now + 0.1) {
        const swingOffset = step % 2 === 1 ? baseStepDur * (st.swing / 100) * 0.66 : 0;
        const when = nextNoteTime + swingOffset;

        // Metronome
        if (st.metronomeEnabled && step % 4 === 0) {
          audioEngine.triggerMetronome(step % 16 === 0, when);
        }

        // Drums
        const anySolo = st.pads.some((p) => p.solo);
        st.pads.forEach((pad) => {
          const cell = pat.drums[pad.id]?.[step];
          if (cell?.active && !pad.mute && (!anySolo || pad.solo)) {
            audioEngine.triggerPad(pad, st.drumKit, cell.velocity / 127, when);
            const delayMs = Math.max(0, (when - now) * 1000);
            window.setTimeout(() => flashPad(pad.id, cell.velocity / 127), delayMs);
          }
        });

        // Synth Piano Roll notes starting on this step
        pat.synthNotes.forEach((ev) => {
          if (Math.floor(ev.startStep) === step) {
            const durSec = Math.max(0.08, ev.lengthSteps * baseStepDur * 0.92);
            audioEngine.playScheduledSynthNote(ev.midiNote, ev.velocity / 127, when, durSec);
          }
        });

        const uiStep = step;
        const uiDelay = Math.max(0, (when - now) * 1000);
        window.setTimeout(() => setCurrentStep(uiStep), uiDelay);
        currentStepRef.current = step;
        lastStepTimeRef.current = when;

        step += 1;
        if (step >= pat.length) {
          if (st.loopEnabled) {
            step = 0;
          } else {
            setIsPlaying(false);
            return;
          }
        }
        nextNoteTime += baseStepDur;
      }
    }, 24);

    return () => clearInterval(timer);
  }, [isPlaying, flashPad]);

  // Built-in Arpeggiator clock
  useEffect(() => {
    if (!arp.enabled) return;
    const ms = Math.max(45, (60 / Math.max(40, bpm)) * divisionToBeats(arp.division) * 1000);
    const id = window.setInterval(() => {
      const held = heldNotesRef.current;
      if (held.length === 0) return;

      const st = stateRef.current;
      const expanded: number[] = [];
      const sorted = st.arp.mode === 'order' ? [...held] : [...held].sort((a, b) => a - b);
      for (let o = 0; o < st.arp.octaves; o++) {
        sorted.forEach((n) => expanded.push(n + o * 12));
      }
      if (expanded.length === 0) return;

      let note = expanded[0];
      if (st.arp.mode === 'random') {
        note = expanded[Math.floor(Math.random() * expanded.length)];
      } else if (st.arp.mode === 'down') {
        const rev = [...expanded].reverse();
        note = rev[arpIndexRef.current % rev.length];
        arpIndexRef.current = (arpIndexRef.current + 1) % rev.length;
      } else if (st.arp.mode === 'updown') {
        note = expanded[Math.max(0, Math.min(expanded.length - 1, arpIndexRef.current))];
        arpIndexRef.current += arpDirRef.current;
        if (arpIndexRef.current >= expanded.length - 1) arpDirRef.current = -1;
        if (arpIndexRef.current <= 0) arpDirRef.current = 1;
      } else {
        note = expanded[arpIndexRef.current % expanded.length];
        arpIndexRef.current = (arpIndexRef.current + 1) % expanded.length;
      }

      const when = audioEngine.getCurrentTime();
      audioEngine.playScheduledSynthNote(note, 0.85, when, (ms / 1000) * st.arp.gate);
    }, ms);
    return () => clearInterval(id);
  }, [arp.enabled, arp.division, bpm]);

  // Note Repeat clock for held pads
  useEffect(() => {
    if (!noteRepeat.enabled) return;
    const ms = Math.max(45, (60 / Math.max(40, bpm)) * divisionToBeats(noteRepeat.division) * 1000);
    const id = window.setInterval(() => {
      if (heldPadsRef.current.size === 0) return;
      heldPadsRef.current.forEach((vel, padId) => {
        triggerPadSound(padId, vel, true);
      });
    }, ms);
    return () => clearInterval(id);
  }, [noteRepeat.enabled, noteRepeat.division, bpm, triggerPadSound]);

  // Global Computer Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.repeat) return;

      if (e.code === 'Space') {
        e.preventDefault();
        audioEngine.resume();
        setIsPlaying((p) => !p);
        return;
      }
      if (e.code === 'Escape') {
        setIsPlaying(false);
        setIsRecordingPattern(false);
        setCurrentStep(0);
        currentStepRef.current = 0;
        audioEngine.allNotesOff();
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'r' && !e.metaKey && !e.ctrlKey) {
        setIsRecordingPattern((r) => !r);
        return;
      }
      if (key === 'z') {
        setOctave((o) => Math.max(1, o - 1));
        return;
      }
      if (key === 'x') {
        setOctave((o) => Math.min(6, o + 1));
        return;
      }
      const padSlot = COMPUTER_KEY_TO_PAD_SLOT[key];
      if (padSlot !== undefined) {
        const padId = activeBank * 8 + padSlot;
        pcHeldPadsRef.current.set(key, padId);
        setSelectedPadId(padId);
        handlePadDown(padId, 112);
        return;
      }
      const noteOffset = COMPUTER_KEY_TO_NOTE_OFFSET[key];
      if (noteOffset !== undefined) {
        const midiNote = (stateRef.current.octave + 1) * 12 + noteOffset;
        pcHeldKeysRef.current.set(key, midiNote);
        handleNoteDown(midiNote, 102);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const heldPad = pcHeldPadsRef.current.get(key);
      if (heldPad !== undefined) {
        pcHeldPadsRef.current.delete(key);
        handlePadUp(heldPad);
      }
      const heldNote = pcHeldKeysRef.current.get(key);
      if (heldNote !== undefined) {
        pcHeldKeysRef.current.delete(key);
        handleNoteUp(heldNote);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activeBank, handleNoteDown, handleNoteUp, handlePadDown, handlePadUp]);

  // Actions
  const handleTapTempo = () => {
    const now = performance.now();
    const list = tapTimesRef.current.filter((t) => now - t < 2400);
    list.push(now);
    tapTimesRef.current = list;
    if (list.length >= 2) {
      let sum = 0;
      for (let i = 1; i < list.length; i++) sum += list[i] - list[i - 1];
      const avg = sum / (list.length - 1);
      const nextBpm = Math.max(50, Math.min(200, Math.round(60000 / avg)));
      setBpm(nextBpm);
      showOled('TEMPO TAP', `${nextBpm} BPM`, (nextBpm - 50) / 150);
    }
  };

  const handleToggleWavRecord = () => {
    if (!isRecordingWav) {
      audioEngine.resume();
      audioEngine.startWavRecording();
      setIsRecordingWav(true);
      showOled('NAGRYWANIE WAV', 'Zapis stereo...', 1);
    } else {
      const blob = audioEngine.stopWavRecording();
      setIsRecordingWav(false);
      if (blob) {
        const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, '-');
        triggerDownload(blob, `mpk-studio-${stamp}.wav`);
        showOled('ZAPISANO WAV', `mpk-studio-${stamp}.wav`, 1);
      }
    }
  };

  const handleLoadSample = async (padId: number, file: File) => {
    try {
      const name = await audioEngine.loadCustomSample(padId, file);
      setPads((prev) =>
        prev.map((p) => (p.id === padId ? { ...p, customSampleName: name } : p))
      );
      showOled(`PAD ${padId + 1} WAV`, name.slice(0, 18), 1);
      triggerPadSound(padId, 118, false);
    } catch {
      showOled('BŁĄD PLIKU', 'Nieobsługiwany format', 0);
    }
  };

  const handleClearSample = (padId: number) => {
    audioEngine.clearCustomSample(padId);
    setPads((prev) =>
      prev.map((p) => (p.id === padId ? { ...p, customSampleName: undefined } : p))
    );
  };

  const handleApplyProfile = (profileId: 'akai_factory' | 'mpc_beats' | 'standard_gm') => {
    const prof = MIDI_PROFILES[profileId];
    setMidiSettings((prev) => ({
      ...prev,
      profileId,
      padMidiNotes: [...prof.padNotes],
      knobs: prev.knobs.map((k, i) => ({ ...k, cc: prof.knobCCs[i] ?? k.cc })),
    }));
    setPads((prev) => prev.map((p, i) => ({ ...p, midiNote: prof.padNotes[i] ?? p.midiNote })));
    showOled('PROFIL MIDI', prof.name.slice(0, 18), 1);
  };

  const masterChannel = mixerChannels.find((c) => c.id === 'master') ?? DEFAULT_MIXER_CHANNELS[5];
  const activePattern = patterns[activePatternIndex] ?? patterns[0];

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0d0e10] text-[#f2f4f7]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        midiConnected={midiConnected}
        midiDeviceName={midiDeviceName}
        onConnectMidi={() => {
          void connectMidi();
          if (midiConnected) setActiveTab('midi');
        }}
      />

      <TransportBar
        isPlaying={isPlaying}
        isRecordingPattern={isRecordingPattern}
        isRecordingWav={isRecordingWav}
        wavDurationSec={wavDurationSec}
        metronomeEnabled={metronomeEnabled}
        loopEnabled={loopEnabled}
        bpm={bpm}
        swing={swing}
        currentStep={currentStep}
        patterns={patterns}
        activePatternIndex={activePatternIndex}
        masterVolume={masterChannel.volume}
        masterMuted={masterChannel.mute}
        onTogglePlay={() => {
          audioEngine.resume();
          setIsPlaying((p) => !p);
        }}
        onStop={() => {
          setIsPlaying(false);
          setIsRecordingPattern(false);
          setCurrentStep(0);
          currentStepRef.current = 0;
          audioEngine.allNotesOff();
        }}
        onToggleRecordPattern={() => {
          audioEngine.resume();
          setIsRecordingPattern((r) => !r);
        }}
        onToggleRecordWav={handleToggleWavRecord}
        onToggleMetronome={() => setMetronomeEnabled((m) => !m)}
        onToggleLoop={() => setLoopEnabled((l) => !l)}
        onBpmChange={setBpm}
        onTapTempo={handleTapTempo}
        onSwingChange={setSwing}
        onSelectPattern={(idx) => {
          setActivePatternIndex(idx);
          setCurrentStep(0);
          currentStepRef.current = 0;
        }}
        onTogglePatternLength={() => {
          setPatterns((prev) =>
            prev.map((p, i) =>
              i === activePatternIndex ? { ...p, length: p.length === 16 ? 32 : 16 } : p
            )
          );
        }}
        onMasterVolumeChange={(vol) =>
          setMixerChannels((prev) =>
            prev.map((c) => (c.id === 'master' ? { ...c, volume: vol, mute: false } : c))
          )
        }
        onToggleMasterMute={() =>
          setMixerChannels((prev) =>
            prev.map((c) => (c.id === 'master' ? { ...c, mute: !c.mute } : c))
          )
        }
      />

      {/* Main Dynamic Workspace */}
      <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {activeTab === 'sequencer' && (
          <SequencerView
            pattern={activePattern}
            currentStep={currentStep}
            isPlaying={isPlaying}
            pads={pads}
            activeBank={activeBank}
            onBankChange={setActiveBank}
            selectedPadId={selectedPadId}
            onSelectPad={setSelectedPadId}
            onUpdatePad={(padId, patch) =>
              setPads((prev) => prev.map((p) => (p.id === padId ? { ...p, ...patch } : p)))
            }
            onLoadSample={handleLoadSample}
            onClearSample={handleClearSample}
            onToggleStep={(padId, stepIdx) => {
              setPatterns((prev) =>
                prev.map((pat, i) => {
                  if (i !== activePatternIndex) return pat;
                  const row = [...(pat.drums[padId] ?? [])];
                  const cur = row[stepIdx] ?? { active: false, velocity: 102 };
                  row[stepIdx] = { ...cur, active: !cur.active };
                  return { ...pat, drums: { ...pat.drums, [padId]: row } };
                })
              );
            }}
            onSetStepVelocity={(padId, stepIdx, velocity) => {
              setPatterns((prev) =>
                prev.map((pat, i) => {
                  if (i !== activePatternIndex) return pat;
                  const row = [...(pat.drums[padId] ?? [])];
                  const cur = row[stepIdx] ?? { active: true, velocity: 100 };
                  row[stepIdx] = { ...cur, velocity };
                  return { ...pat, drums: { ...pat.drums, [padId]: row } };
                })
              );
            }}
            onClearPatternDrums={() => {
              setPatterns((prev) =>
                prev.map((pat, i) =>
                  i === activePatternIndex ? { ...pat, drums: createEmptyDrums() } : pat
                )
              );
            }}
            onClearPatternSynth={() => {
              setPatterns((prev) =>
                prev.map((pat, i) =>
                  i === activePatternIndex ? { ...pat, synthNotes: [] } : pat
                )
              );
            }}
            onToggleSynthNote={(midiNote, stepIdx) => {
              setPatterns((prev) =>
                prev.map((pat, i) => {
                  if (i !== activePatternIndex) return pat;
                  const existing = pat.synthNotes.findIndex(
                    (n) => n.midiNote === midiNote && Math.floor(n.startStep) === stepIdx
                  );
                  if (existing >= 0) {
                    const copy = [...pat.synthNotes];
                    copy.splice(existing, 1);
                    return { ...pat, synthNotes: copy };
                  }
                  audioEngine.playScheduledSynthNote(midiNote, 0.85, audioEngine.getCurrentTime(), 0.22);
                  return {
                    ...pat,
                    synthNotes: [
                      ...pat.synthNotes,
                      {
                        id: `s_${Date.now()}_${midiNote}_${stepIdx}`,
                        midiNote,
                        startStep: stepIdx,
                        lengthSteps: 1.5,
                        velocity: 92,
                      },
                    ],
                  };
                })
              );
            }}
            drumKit={drumKit}
            onDrumKitChange={setDrumKit}
            presets={allPresets}
            activePresetId={activePresetId}
            onSelectPreset={(preset) => {
              setActivePresetId(preset.id);
              setSynthParams({ ...preset.params });
              showOled('PRESET', preset.name.slice(0, 18), 0.75);
            }}
            onPreviewPad={(padId) => triggerPadSound(padId, 112, false)}
            onPreviewNote={(midiNote) => {
              audioEngine.resume();
              audioEngine.playScheduledSynthNote(midiNote, 0.86, audioEngine.getCurrentTime(), 0.28);
            }}
          />
        )}

        {activeTab === 'synth' && (
          <SynthView
            synthParams={synthParams}
            onUpdateSynth={(patch) => setSynthParams((p) => ({ ...p, ...patch }))}
            presets={allPresets}
            activePresetId={activePresetId}
            onSelectPreset={(preset) => {
              setActivePresetId(preset.id);
              setSynthParams({ ...preset.params });
              showOled('PRESET', preset.name.slice(0, 18), 0.75);
            }}
            onSaveCustomPreset={(name) => {
              const id = `custom_${Date.now()}`;
              setCustomPresets((prev) => [
                ...prev,
                { id, name, category: 'Własny', isCustom: true, params: { ...synthParams } },
              ]);
              setActivePresetId(id);
              showOled('ZAPISANO PRESET', name.slice(0, 18), 1);
            }}
            onDeleteCustomPreset={(id) => {
              setCustomPresets((prev) => prev.filter((p) => p.id !== id));
              setActivePresetId(SYNTH_PRESETS[0].id);
              setSynthParams({ ...SYNTH_PRESETS[0].params });
            }}
            fxParams={fxParams}
            onUpdateFx={(patch) => setFxParams((p) => ({ ...p, ...patch }))}
            arp={arp}
            onUpdateArp={(patch) => setArp((p) => ({ ...p, ...patch }))}
            noteRepeat={noteRepeat}
            onUpdateNoteRepeat={(patch) => setNoteRepeat((p) => ({ ...p, ...patch }))}
            knobs={midiSettings.knobs}
            faders={midiSettings.faders}
            midiLearnTarget={midiLearnTarget}
            onSetMidiLearnTarget={setMidiLearnTarget}
          />
        )}

        {activeTab === 'mixer' && (
          <MixerView
            channels={mixerChannels}
            onUpdateChannel={(id, patch) =>
              setMixerChannels((prev) =>
                prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
              )
            }
            fxParams={fxParams}
            onUpdateFx={(patch) => setFxParams((p) => ({ ...p, ...patch }))}
            faders={midiSettings.faders}
            midiLearnTarget={midiLearnTarget}
            onSetMidiLearnTarget={setMidiLearnTarget}
          />
        )}

        {activeTab === 'midi' && (
          <MidiView
            supported={MidiController.isSupported()}
            connected={midiConnected}
            errorMsg={midiError}
            inputs={midiInputs}
            outputs={midiOutputs}
            settings={midiSettings}
            pads={pads}
            midiLearnTarget={midiLearnTarget}
            logEntries={midiLog}
            onConnect={() => void connectMidi()}
            onSelectInput={selectMidiInputById}
            onUpdateSettings={(patch) => setMidiSettings((prev) => ({ ...prev, ...patch }))}
            onApplyProfile={handleApplyProfile}
            onSetLearnTarget={setMidiLearnTarget}
            onUpdateKnobTarget={(index, target) => {
              const [min, max] = KNOB_TARGET_RANGES[target];
              setMidiSettings((prev) => ({
                ...prev,
                profileId: 'custom',
                knobs: prev.knobs.map((k, i) =>
                  i === index
                    ? { ...k, target, label: KNOB_TARGET_LABELS[target], min, max }
                    : k
                ),
              }));
            }}
            onUpdateKnobCc={(index, cc) => {
              setMidiSettings((prev) => ({
                ...prev,
                profileId: 'custom',
                knobs: prev.knobs.map((k, i) => (i === index ? { ...k, cc } : k)),
              }));
            }}
            onUpdateFaderCc={(id, cc) => {
              setMidiSettings((prev) => ({
                ...prev,
                profileId: 'custom',
                faders: prev.faders.map((f) => (f.id === id ? { ...f, cc } : f)),
              }));
            }}
            onClearLog={() => setMidiLog([])}
          />
        )}
      </main>

      {/* Persistent Virtual Akai MPK Mini Mk3 Chassis */}
      <HardwareDeck
        octave={octave}
        onOctaveChange={(oct) => {
          setOctave(oct);
          showOled('OKTAWA', `C${oct}–C${oct + 2}`, (oct - 1) / 5);
        }}
        activeBank={activeBank}
        onBankChange={(b) => {
          setActiveBank(b);
          showOled('BANK PADÓW', b === 0 ? 'Bank A (1–8)' : 'Bank B (9–16)', b === 0 ? 0.25 : 0.75);
        }}
        pads={pads}
        selectedPadId={selectedPadId}
        onSelectPad={setSelectedPadId}
        activePadLevels={activePadLevels}
        onPadDown={handlePadDown}
        onPadUp={handlePadUp}
        onDropSample={handleLoadSample}
        activeNotes={activeNotes}
        onKeyDown={handleNoteDown}
        onKeyUp={handleNoteUp}
        joystick={joystick}
        onJoystickChange={handleJoystickChange}
        knobs={midiSettings.knobs}
        knobValuesNorm={midiSettings.knobs.map((k) => getKnobNorm(k))}
        knobDisplayValues={midiSettings.knobs.map((k) => getKnobDisplay(k))}
        onKnobChange={(idx, norm) => {
          const knob = midiSettings.knobs[idx];
          if (!knob) return;
          applyKnobTargetValue(knob.target, norm, `K${idx + 1} ${knob.label}`);
        }}
        oled={oled}
        fullLevel={fullLevel}
        onToggleFullLevel={() => setFullLevel((v) => !v)}
        arp={arp}
        onToggleArp={() => {
          setArp((prev) => {
            const next = !prev.enabled;
            if (!next) {
              heldNotesRef.current = [];
              audioEngine.allNotesOff();
            }
            showOled('ARPEGGIATOR', next ? `Aktywny (${prev.division})` : 'Wyłączony', next ? 1 : 0);
            return { ...prev, enabled: next };
          });
        }}
        noteRepeat={noteRepeat}
        onToggleNoteRepeat={() => {
          setNoteRepeat((prev) => {
            const next = !prev.enabled;
            showOled('NOTE REPEAT', next ? `Aktywny (${prev.division})` : 'Wyłączony', next ? 1 : 0);
            return { ...prev, enabled: next };
          });
        }}
        midiLearnTarget={midiLearnTarget}
        onSetMidiLearnTarget={setMidiLearnTarget}
        midiConnected={midiConnected}
        collapsed={deckCollapsed}
        onToggleCollapse={() => setDeckCollapsed((v) => !v)}
      />

      <PWAInstallControls />
    </div>
  );
}
