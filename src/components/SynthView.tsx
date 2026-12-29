import React, { useState } from 'react';
import { Save, Trash2 } from 'lucide-react';
import {
  ArpMode,
  ArpSettings,
  FaderMapping,
  FaderTargetId,
  FilterType,
  FxParams,
  KnobMapping,
  MidiLearnTarget,
  NoteRepeatSettings,
  OscillatorWave,
  SynthParams,
  SynthPreset,
  TimeDivision,
} from '../types/studio';
import { RotaryKnob } from './RotaryKnob';

interface SynthViewProps {
  synthParams: SynthParams;
  onUpdateSynth: (patch: Partial<SynthParams>) => void;
  presets: SynthPreset[];
  activePresetId: string;
  onSelectPreset: (preset: SynthPreset) => void;
  onSaveCustomPreset: (name: string) => void;
  onDeleteCustomPreset: (id: string) => void;
  fxParams: FxParams;
  onUpdateFx: (patch: Partial<FxParams>) => void;
  arp: ArpSettings;
  onUpdateArp: (patch: Partial<ArpSettings>) => void;
  noteRepeat: NoteRepeatSettings;
  onUpdateNoteRepeat: (patch: Partial<NoteRepeatSettings>) => void;
  knobs: KnobMapping[];
  faders: FaderMapping[];
  midiLearnTarget: MidiLearnTarget;
  onSetMidiLearnTarget: (target: MidiLearnTarget) => void;
}

const WAVES: Array<{ id: OscillatorWave; label: string }> = [
  { id: 'sawtooth', label: 'Piła' },
  { id: 'square', label: 'Kwadrat' },
  { id: 'triangle', label: 'Trójkąt' },
  { id: 'sine', label: 'Sinus' },
];

const FILTERS: Array<{ id: FilterType; label: string }> = [
  { id: 'lowpass', label: 'Dolnoprzep.' },
  { id: 'highpass', label: 'Górnoprzep.' },
  { id: 'bandpass', label: 'Pasmowy' },
];

const DIVISIONS: TimeDivision[] = ['1/4', '1/8', '1/8T', '1/16', '1/16T', '1/32'];

const ARP_MODES: Array<{ id: ArpMode; label: string }> = [
  { id: 'up', label: 'Góra' },
  { id: 'down', label: 'Dół' },
  { id: 'updown', label: 'Góra-Dół' },
  { id: 'random', label: 'Losowy' },
  { id: 'order', label: 'Kolejność' },
];

export const SynthView: React.FC<SynthViewProps> = ({
  synthParams,
  onUpdateSynth,
  presets,
  activePresetId,
  onSelectPreset,
  onSaveCustomPreset,
  onDeleteCustomPreset,
  fxParams,
  onUpdateFx,
  arp,
  onUpdateArp,
  noteRepeat,
  onUpdateNoteRepeat,
  knobs,
  faders,
  midiLearnTarget,
  onSetMidiLearnTarget,
}) => {
  const [newPresetName, setNewPresetName] = useState('');
  const activePreset = presets.find((p) => p.id === activePresetId);

  const findKnobCc = (target: KnobMapping['target']) =>
    knobs.find((k) => k.target === target)?.cc;

  const findFader = (id: FaderTargetId) => faders.find((f) => f.id === id);

  const isLearningFader = (id: FaderTargetId) =>
    midiLearnTarget?.kind === 'fader' && midiLearnTarget.id === id;

  // ADSR SVG path
  const aW = Math.min(80, (synthParams.attack / 1.5) * 80);
  const dW = Math.min(90, (synthParams.decay / 2.0) * 90);
  const sY = 82 - synthParams.sustain * 66;
  const rW = Math.min(90, (synthParams.release / 2.5) * 90);
  const sX = 16 + aW + dW;
  const rStartX = sX + 64;
  const adsrPath = `M 16 82 L ${(16 + aW).toFixed(1)} 16 L ${sX.toFixed(1)} ${sY.toFixed(1)} L ${rStartX.toFixed(1)} ${sY.toFixed(1)} L ${(rStartX + rW).toFixed(1)} 82`;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
      <div className="max-w-[1440px] mx-auto flex flex-col gap-5">
        {/* Preset Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#242931]">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {presets.map((preset) => {
              const active = preset.id === activePresetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#e02424] border-[#e02424] text-white'
                      : 'bg-[#171a20] border-[#292f38] text-[#c5cbd6] hover:text-white hover:border-[#3e4654]'
                  }`}
                >
                  {preset.name}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={newPresetName}
              onChange={(e) => setNewPresetName(e.target.value)}
              placeholder="Nazwa presetu..."
              className="h-8 w-36 px-2.5 rounded-md bg-[#121418] border border-[#2a2f38] text-xs text-white placeholder:text-[#667080] focus:outline-none focus:ring-2 focus:ring-[#e02424]"
            />
            <button
              type="button"
              onClick={() => {
                const name = newPresetName.trim();
                if (!name) return;
                onSaveCustomPreset(name);
                setNewPresetName('');
              }}
              className="h-8 px-3 flex items-center gap-1.5 rounded-md bg-[#1f242c] border border-[#343c49] text-xs font-medium text-white hover:bg-[#2a313c] whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Zapisz</span>
            </button>
            {activePreset?.isCustom && (
              <button
                type="button"
                onClick={() => onDeleteCustomPreset(activePreset.id)}
                className="h-8 w-8 flex items-center justify-center rounded-md bg-[#1f242c] border border-[#343c49] text-[#a0a8b8] hover:text-[#e02424]"
                title="Usuń własny preset"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Main Synth Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {/* Oscylatory */}
          <div className="p-4 rounded-md bg-[#13161b] border border-[#242931] flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Oscylatory</h2>
              <span className="text-[11px] font-mono text-[#7c8594]">8 głosów</span>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] text-[#9aa3b2]">Fala OSC 1</span>
              <div className="grid grid-cols-4 gap-1">
                {WAVES.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onUpdateSynth({ osc1Wave: w.id })}
                    className={`py-1.5 rounded text-[11px] font-medium border transition-colors ${
                      synthParams.osc1Wave === w.id
                        ? 'bg-[#e02424] border-[#e02424] text-white'
                        : 'bg-[#1a1e25] border-[#2a303a] text-[#a6afbe] hover:text-white'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] text-[#9aa3b2]">Fala OSC 2</span>
              <div className="grid grid-cols-4 gap-1">
                {WAVES.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onUpdateSynth({ osc2Wave: w.id })}
                    className={`py-1.5 rounded text-[11px] font-medium border transition-colors ${
                      synthParams.osc2Wave === w.id
                        ? 'bg-[#e02424] border-[#e02424] text-white'
                        : 'bg-[#1a1e25] border-[#2a303a] text-[#a6afbe] hover:text-white'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <RotaryKnob
                label="Miks OSC2"
                value={synthParams.osc2Mix}
                displayValue={`${Math.round(synthParams.osc2Mix * 100)}%`}
                defaultValue={0.5}
                onChange={(v) => onUpdateSynth({ osc2Mix: v })}
              />
              <RotaryKnob
                label="Detune"
                value={(synthParams.osc2Detune + 50) / 100}
                displayValue={`${Math.round(synthParams.osc2Detune)} ct`}
                defaultValue={0.5}
                onChange={(v) => onUpdateSynth({ osc2Detune: v * 100 - 50 })}
              />
              <RotaryKnob
                label="Sub / Bass"
                value={synthParams.subLevel}
                displayValue={`${Math.round(synthParams.subLevel * 100)}%`}
                defaultValue={0.2}
                onChange={(v) => onUpdateSynth({ subLevel: v })}
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#22262e] text-xs">
              <span className="text-[#9aa3b2]">Oktawa OSC 2</span>
              <div className="flex items-center gap-1">
                {[-1, 0, 1].map((oct) => (
                  <button
                    key={oct}
                    type="button"
                    onClick={() => onUpdateSynth({ osc2Octave: oct })}
                    className={`w-8 h-7 rounded font-mono text-xs border ${
                      synthParams.osc2Octave === oct
                        ? 'bg-[#2a303b] border-[#4c5666] text-white'
                        : 'bg-[#181b21] border-[#262b33] text-[#8a93a2]'
                    }`}
                  >
                    {oct > 0 ? `+${oct}` : oct}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Filtr & LFO */}
          <div className="p-4 rounded-md bg-[#13161b] border border-[#242931] flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Filtr i Modulacja</h2>
              <span className="text-[11px] font-mono text-[#7c8594]">
                CC {findKnobCc('filterCutoff') ?? 70} / {findKnobCc('filterResonance') ?? 71}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onUpdateSynth({ filterType: f.id })}
                  className={`py-1.5 rounded text-[11px] font-medium border transition-colors ${
                    synthParams.filterType === f.id
                      ? 'bg-[#2d333f] border-[#4f596b] text-white'
                      : 'bg-[#1a1e25] border-[#2a303a] text-[#9aa3b2] hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <RotaryKnob
                label="Cutoff"
                subLabel={findKnobCc('filterCutoff') !== undefined ? `CC ${findKnobCc('filterCutoff')}` : undefined}
                value={Math.log(synthParams.filterCutoff / 80) / Math.log(14000 / 80)}
                displayValue={
                  synthParams.filterCutoff >= 1000
                    ? `${(synthParams.filterCutoff / 1000).toFixed(1)}k`
                    : `${Math.round(synthParams.filterCutoff)}`
                }
                defaultValue={0.62}
                onChange={(v) =>
                  onUpdateSynth({
                    filterCutoff: 80 * Math.pow(14000 / 80, Math.max(0, Math.min(1, v))),
                  })
                }
              />
              <RotaryKnob
                label="Rezonans"
                value={(synthParams.filterResonance - 0.5) / 17.5}
                displayValue={synthParams.filterResonance.toFixed(1)}
                defaultValue={0.12}
                onChange={(v) => onUpdateSynth({ filterResonance: 0.5 + v * 17.5 })}
              />
              <RotaryKnob
                label="Obwiednia"
                value={synthParams.filterEnvAmount / 8000}
                displayValue={`${Math.round(synthParams.filterEnvAmount)}`}
                defaultValue={0.2}
                onChange={(v) => onUpdateSynth({ filterEnvAmount: v * 8000 })}
              />
            </div>

            <div className="pt-3 border-t border-[#22262e] flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#9aa3b2]">Cel LFO (Joystick Y)</span>
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'filter', label: 'Filtr' },
                      { id: 'pitch', label: 'Ton' },
                      { id: 'amp', label: 'Amp' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onUpdateSynth({ lfoTarget: t.id })}
                      className={`px-2 py-1 rounded text-[11px] border ${
                        synthParams.lfoTarget === t.id
                          ? 'bg-[#e02424] border-[#e02424] text-white'
                          : 'bg-[#1a1e25] border-[#2a303a] text-[#9aa3b2]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="flex flex-col gap-1">
                  <div className="flex justify-between text-[#9aa3b2]">
                    <span>Tempo LFO</span>
                    <span className="font-mono tabular-nums text-white">
                      {synthParams.lfoRate.toFixed(1)} Hz
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={16}
                    step={0.1}
                    value={synthParams.lfoRate}
                    onChange={(e) => onUpdateSynth({ lfoRate: Number(e.target.value) })}
                    className="studio-slider"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <div className="flex justify-between text-[#9aa3b2]">
                    <span>Głębokość</span>
                    <span className="font-mono tabular-nums text-white">
                      {Math.round(synthParams.lfoDepth * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={synthParams.lfoDepth}
                    onChange={(e) => onUpdateSynth({ lfoDepth: Number(e.target.value) })}
                    className="studio-slider"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Obwiednia ADSR */}
          <div className="p-4 rounded-md bg-[#13161b] border border-[#242931] flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Obwiednia ADSR</h2>
              <span className="text-[11px] font-mono text-[#7c8594]">K3–K6</span>
            </div>

            <svg
              viewBox="0 0 340 96"
              className="w-full h-24 rounded-md bg-[#090b0e] border border-[#232831]"
              aria-label="Wykres obwiedni ADSR"
            >
              <line x1="16" y1="82" x2="324" y2="82" stroke="#222730" strokeWidth="1" />
              <path
                d={`${adsrPath} L ${(rStartX + rW).toFixed(1)} 82 L 16 82 Z`}
                fill="rgba(224,36,36,0.16)"
              />
              <path
                d={adsrPath}
                fill="none"
                stroke="#e02424"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>

            <div className="grid grid-cols-4 gap-1">
              <RotaryKnob
                label="Atak"
                size={40}
                value={synthParams.attack / 1.5}
                displayValue={`${Math.round(synthParams.attack * 1000)}ms`}
                defaultValue={0.02}
                onChange={(v) => onUpdateSynth({ attack: Math.max(0.002, v * 1.5) })}
              />
              <RotaryKnob
                label="Decay"
                size={40}
                value={synthParams.decay / 2.0}
                displayValue={`${Math.round(synthParams.decay * 1000)}ms`}
                defaultValue={0.2}
                onChange={(v) => onUpdateSynth({ decay: Math.max(0.02, v * 2.0) })}
              />
              <RotaryKnob
                label="Sustain"
                size={40}
                value={synthParams.sustain}
                displayValue={`${Math.round(synthParams.sustain * 100)}%`}
                defaultValue={0.65}
                onChange={(v) => onUpdateSynth({ sustain: v })}
              />
              <RotaryKnob
                label="Release"
                size={40}
                value={synthParams.release / 2.5}
                displayValue={`${synthParams.release.toFixed(2)}s`}
                defaultValue={0.2}
                onChange={(v) => onUpdateSynth({ release: Math.max(0.02, v * 2.5) })}
              />
            </div>

            <label className="flex flex-col gap-1 pt-2 border-t border-[#22262e] text-xs">
              <div className="flex justify-between text-[#9aa3b2]">
                <span>Poziom syntezatora</span>
                <span className="font-mono tabular-nums text-white">
                  {Math.round(synthParams.gain * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.01}
                value={synthParams.gain}
                onChange={(e) => onUpdateSynth({ gain: Number(e.target.value) })}
                className="studio-slider"
              />
            </label>
          </div>

          {/* Arpeggiator & FX */}
          <div className="p-4 rounded-md bg-[#13161b] border border-[#242931] flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Arpeggiator i Efekty</h2>
              <button
                type="button"
                onClick={() => onUpdateArp({ enabled: !arp.enabled })}
                className={`px-2.5 py-1 rounded text-[11px] font-medium border ${
                  arp.enabled
                    ? 'bg-[#e02424] border-[#e02424] text-white'
                    : 'bg-[#1a1e25] border-[#2c323d] text-[#a6afbe]'
                }`}
              >
                {arp.enabled ? 'Arp WŁ.' : 'Arp WYŁ.'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="flex flex-col gap-1">
                <span className="text-[#9aa3b2]">Tryb Arp</span>
                <select
                  value={arp.mode}
                  onChange={(e) => onUpdateArp({ mode: e.target.value as ArpMode })}
                  className="h-8 px-2 rounded bg-[#181b21] border border-[#2b313c] text-white focus:outline-none focus:ring-2 focus:ring-[#e02424]"
                >
                  {ARP_MODES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[#9aa3b2]">Podział Arp</span>
                <select
                  value={arp.division}
                  onChange={(e) => onUpdateArp({ division: e.target.value as TimeDivision })}
                  className="h-8 px-2 rounded bg-[#181b21] border border-[#2b313c] text-white font-mono focus:outline-none focus:ring-2 focus:ring-[#e02424]"
                >
                  {DIVISIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between text-xs gap-2">
              <button
                type="button"
                onClick={() => onUpdateArp({ latch: !arp.latch })}
                className={`px-2.5 py-1.5 rounded border text-[11px] font-medium flex-1 ${
                  arp.latch
                    ? 'bg-[#e59a1a] border-[#e59a1a] text-[#170f02]'
                    : 'bg-[#1a1e25] border-[#2a303a] text-[#a6afbe]'
                }`}
              >
                Latch {arp.latch ? 'WŁ.' : 'WYŁ.'}
              </button>
              <select
                value={noteRepeat.division}
                onChange={(e) =>
                  onUpdateNoteRepeat({ division: e.target.value as TimeDivision })
                }
                className="h-8 px-2 rounded bg-[#181b21] border border-[#2b313c] text-[11px] text-white font-mono"
                title="Podział funkcji Note Repeat na padach"
              >
                {DIVISIONS.map((d) => (
                  <option key={d} value={d}>
                    Repeat {d}
                  </option>
                ))}
              </select>
            </div>

            {/* FX Rack with direct MIDI CC Learn */}
            <div className="pt-3 border-t border-[#22262e] flex flex-col gap-2.5 text-xs">
              {(
                [
                  {
                    id: 'fx_reverb' as FaderTargetId,
                    label: 'Reverb (Pogłos)',
                    val: fxParams.reverbMix,
                    max: 1,
                    onChange: (v: number) => onUpdateFx({ reverbMix: v }),
                  },
                  {
                    id: 'fx_delay' as FaderTargetId,
                    label: 'Delay (Echo)',
                    val: fxParams.delayMix,
                    max: 0.9,
                    onChange: (v: number) => onUpdateFx({ delayMix: v }),
                  },
                  {
                    id: 'fx_drive' as FaderTargetId,
                    label: 'Drive (Nasycenie)',
                    val: fxParams.drive,
                    max: 1,
                    onChange: (v: number) => onUpdateFx({ drive: v }),
                  },
                ]
              ).map((fx) => {
                const map = findFader(fx.id);
                const learning = isLearningFader(fx.id);
                return (
                  <div key={fx.id} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#9aa3b2]">{fx.label}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onSetMidiLearnTarget(learning ? null : { kind: 'fader', id: fx.id })
                          }
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded border transition-colors ${
                            learning
                              ? 'bg-[#e59a1a] border-[#e59a1a] text-[#170f02]'
                              : 'border-[#2d333d] text-[#8a93a2] hover:text-white'
                          }`}
                          title="Kliknij i porusz pokrętłem lub faderem na Akai Mk3"
                        >
                          {learning ? 'Czekam CC...' : `CC ${map?.cc ?? '-'}`}
                        </button>
                        <span className="font-mono tabular-nums text-white w-8 text-right">
                          {Math.round(fx.val * 100)}%
                        </span>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={fx.max}
                      step={0.01}
                      value={fx.val}
                      onChange={(e) => fx.onChange(Number(e.target.value))}
                      className="studio-slider"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
