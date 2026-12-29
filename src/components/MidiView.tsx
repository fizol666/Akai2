import React from 'react';
import { RefreshCw, Trash2, Usb } from 'lucide-react';
import { MIDI_PROFILES, midiNoteToName } from '../data/defaults';
import { MidiDeviceInfo } from '../midi/midiEngine';
import {
  DrumPadConfig,
  KnobMode,
  KnobTargetId,
  MidiEventLogEntry,
  MidiLearnTarget,
  MidiSettings,
  VelocityCurve,
} from '../types/studio';

interface MidiViewProps {
  supported: boolean;
  connected: boolean;
  errorMsg: string | null;
  inputs: MidiDeviceInfo[];
  outputs: MidiDeviceInfo[];
  settings: MidiSettings;
  pads: DrumPadConfig[];
  midiLearnTarget: MidiLearnTarget;
  logEntries: MidiEventLogEntry[];
  onConnect: () => void;
  onSelectInput: (id: string) => void;
  onUpdateSettings: (patch: Partial<MidiSettings>) => void;
  onApplyProfile: (profileId: 'akai_factory' | 'mpc_beats' | 'standard_gm') => void;
  onSetLearnTarget: (target: MidiLearnTarget) => void;
  onUpdateKnobTarget: (index: number, target: KnobTargetId) => void;
  onUpdateKnobCc: (index: number, cc: number) => void;
  onUpdateFaderCc: (id: MidiSettings['faders'][number]['id'], cc: number) => void;
  onClearLog: () => void;
}

const KNOB_TARGETS: Array<{ id: KnobTargetId; label: string }> = [
  { id: 'filterCutoff', label: 'Filtr Cutoff (Hz)' },
  { id: 'filterResonance', label: 'Filtr Rezonans (Q)' },
  { id: 'attack', label: 'Atak ADSR' },
  { id: 'decay', label: 'Decay ADSR' },
  { id: 'sustain', label: 'Sustain ADSR' },
  { id: 'release', label: 'Release ADSR' },
  { id: 'reverbMix', label: 'Efekt Reverb Mix' },
  { id: 'delayMix', label: 'Efekt Delay Mix' },
  { id: 'fxMix', label: 'Reverb + Delay Mix' },
  { id: 'drive', label: 'Nasycenie Drive' },
  { id: 'lfoRate', label: 'Tempo LFO' },
  { id: 'osc2Detune', label: 'Detune OSC 2' },
  { id: 'masterVolume', label: 'Głośność Główna' },
];

export const MidiView: React.FC<MidiViewProps> = ({
  supported,
  connected,
  errorMsg,
  inputs,
  outputs,
  settings,
  pads,
  midiLearnTarget,
  logEntries,
  onConnect,
  onSelectInput,
  onUpdateSettings,
  onApplyProfile,
  onSetLearnTarget,
  onUpdateKnobTarget,
  onUpdateKnobCc,
  onUpdateFaderCc,
  onClearLog,
}) => {
  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
      <div className="max-w-[1440px] mx-auto flex flex-col gap-5">
        {/* Connection & Hardware Settings */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-5">
          <div className="p-4 rounded-md bg-[#13161b] border border-[#242931] flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Połączenie Akai MPK Mini Mk3
                </h2>
                <p className="text-xs text-[#8a93a2] mt-0.5">
                  {supported
                    ? connected
                      ? 'Web MIDI aktywne. Kontroler Akai jest wykrywany automatycznie po podłączeniu USB.'
                      : 'Podłącz Akai MPK Mini Mk3 przez USB i kliknij Połącz.'
                    : 'Ta przeglądarka nie wspiera Web MIDI API (zalecany Chrome lub Edge).'}
                </p>
              </div>
              <button
                type="button"
                onClick={onConnect}
                className="h-9 px-3.5 flex items-center gap-2 rounded-md bg-[#e02424] text-white text-xs font-medium hover:bg-[#c81e1e] whitespace-nowrap shrink-0"
              >
                {connected ? (
                  <RefreshCw className="w-3.5 h-3.5" />
                ) : (
                  <Usb className="w-3.5 h-3.5" />
                )}
                <span>{connected ? 'Odśwież MIDI' : 'Połącz MIDI'}</span>
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-md bg-[#2a1719] border border-[#6e2a30] text-xs text-[#f5b7bd]">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="flex flex-col gap-1">
                <span className="text-[#9aa3b2]">Wejście MIDI (Kontroler)</span>
                <select
                  value={settings.inputId}
                  onChange={(e) => onSelectInput(e.target.value)}
                  className="h-9 px-2.5 rounded-md bg-[#181b21] border border-[#2c323c] text-white focus:outline-none focus:ring-2 focus:ring-[#e02424]"
                >
                  <option value="">Brak wybranego urządzenia</option>
                  {inputs.map((dev) => (
                    <option key={dev.id} value={dev.id}>
                      {dev.name} {dev.isAkaiMpk ? '(Wykryto Akai)' : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[#9aa3b2]">Wyjście MIDI (opcjonalne)</span>
                <select
                  value={settings.outputId}
                  onChange={(e) => onUpdateSettings({ outputId: e.target.value })}
                  className="h-9 px-2.5 rounded-md bg-[#181b21] border border-[#2c323c] text-white focus:outline-none focus:ring-2 focus:ring-[#e02424]"
                >
                  <option value="">Wewnętrzny silnik audio</option>
                  {outputs.map((dev) => (
                    <option key={dev.id} value={dev.id}>
                      {dev.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Mapping Profile Selector */}
            <div className="pt-3 border-t border-[#22262e] flex flex-col gap-2">
              <span className="text-xs font-medium text-[#cfd4dc]">Profil mapowania sprzętu</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(Object.keys(MIDI_PROFILES) as Array<keyof typeof MIDI_PROFILES>).map(
                  (profId) => {
                    const prof = MIDI_PROFILES[profId];
                    const active = settings.profileId === profId;
                    return (
                      <button
                        key={profId}
                        type="button"
                        onClick={() => onApplyProfile(profId)}
                        className={`p-2.5 rounded-md border text-left transition-colors ${
                          active
                            ? 'bg-[#2a1719] border-[#e02424] text-white'
                            : 'bg-[#171a20] border-[#282e37] text-[#b4bcc9] hover:border-[#3e4654]'
                        }`}
                      >
                        <div className="text-xs font-semibold truncate">{prof.name}</div>
                        <div className="text-[11px] text-[#8a93a2] mt-0.5 line-clamp-2">
                          {prof.description}
                        </div>
                      </button>
                    );
                  }
                )}
              </div>
            </div>
          </div>

          {/* CC Smoothing & Routing */}
          <div className="p-4 rounded-md bg-[#13161b] border border-[#242931] flex flex-col gap-4 text-xs">
            <h2 className="text-sm font-semibold text-white">
              Regulacja MIDI CC, pokrętła i routing
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[#9aa3b2]">Kanał klawiatury</span>
                <select
                  value={settings.keysChannel}
                  onChange={(e) =>
                    onUpdateSettings({ keysChannel: Number(e.target.value) })
                  }
                  className="h-8 px-2 rounded bg-[#181b21] border border-[#2b313c] text-white font-mono"
                >
                  <option value={0}>Wszystkie (Omni)</option>
                  {Array.from({ length: 16 }).map((_, i) => (
                    <option key={i + 1} value={i + 1}>
                      Kanał {i + 1}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[#9aa3b2]">Kanał padów MPC</span>
                <select
                  value={settings.padsChannel}
                  onChange={(e) =>
                    onUpdateSettings({ padsChannel: Number(e.target.value) })
                  }
                  className="h-8 px-2 rounded bg-[#181b21] border border-[#2b313c] text-white font-mono"
                >
                  <option value={0}>Wszystkie (Omni)</option>
                  {Array.from({ length: 16 }).map((_, i) => (
                    <option key={i + 1} value={i + 1}>
                      Kanał {i + 1}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[#9aa3b2]">Tryb pokręteł CC</span>
                <select
                  value={settings.knobMode}
                  onChange={(e) =>
                    onUpdateSettings({ knobMode: e.target.value as KnobMode })
                  }
                  className="h-8 px-2 rounded bg-[#181b21] border border-[#2b313c] text-white"
                >
                  <option value="absolute">Absolutny (0–127)</option>
                  <option value="relative_twos">Relatywny (U2 / Two's Comp)</option>
                  <option value="relative_bin">Relatywny (Offset 64)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[#9aa3b2]">Krzywa dynamiki (Velocity)</span>
                <select
                  value={settings.velocityCurve}
                  onChange={(e) =>
                    onUpdateSettings({ velocityCurve: e.target.value as VelocityCurve })
                  }
                  className="h-8 px-2 rounded bg-[#181b21] border border-[#2b313c] text-white"
                >
                  <option value="linear">Liniowa</option>
                  <option value="soft">Miękka</option>
                  <option value="hard">Twarda</option>
                  <option value="full">Pełna (127)</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#22262e]">
              <label className="flex flex-col gap-1">
                <div className="flex justify-between text-[#9aa3b2]">
                  <span>Wygładzanie MIDI CC</span>
                  <span className="font-mono tabular-nums text-white">
                    {Math.round(settings.ccSmoothing * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.85}
                  step={0.05}
                  value={settings.ccSmoothing}
                  onChange={(e) =>
                    onUpdateSettings({ ccSmoothing: Number(e.target.value) })
                  }
                  className="studio-slider"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between text-[#9aa3b2]">
                  <span>Zakres Pitch Bend</span>
                  <span className="font-mono tabular-nums text-white">
                    ±{settings.pitchBendRange} st
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={12}
                  step={1}
                  value={settings.pitchBendRange}
                  onChange={(e) =>
                    onUpdateSettings({ pitchBendRange: Number(e.target.value) })
                  }
                  className="studio-slider"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-[#d0d5dd]">
                <input
                  type="checkbox"
                  checked={settings.ccPickup}
                  onChange={(e) => onUpdateSettings({ ccPickup: e.target.checked })}
                  className="accent-[#e02424] w-4 h-4"
                />
                <span>Tryb Soft-Takeover (bez skoków CC)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-[#d0d5dd]">
                <input
                  type="checkbox"
                  checked={settings.useNoteRangeSplit}
                  onChange={(e) =>
                    onUpdateSettings({ useNoteRangeSplit: e.target.checked })
                  }
                  className="accent-[#e02424] w-4 h-4"
                />
                <span>Rozpoznawaj pady po nucie</span>
              </label>
            </div>
          </div>
        </div>

        {/* Mapping Matrix: Knobs + Faders + Pads */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Knobs K1–K8 CC Map */}
          <div className="p-4 rounded-md bg-[#13161b] border border-[#242931] flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Pokrętła K1–K8 (MIDI CC)</h3>
              <span className="text-[11px] text-[#7c8594]">Kliknij Ucz się</span>
            </div>
            <div className="flex flex-col divide-y divide-[#20242c] text-xs">
              {settings.knobs.map((k, idx) => {
                const learning =
                  midiLearnTarget?.kind === 'knob' && midiLearnTarget.index === idx;
                return (
                  <div key={k.index} className="py-2 flex items-center gap-2">
                    <span className="w-7 font-mono text-[#9aa3b2] shrink-0">K{idx + 1}</span>
                    <select
                      value={k.target}
                      onChange={(e) => onUpdateKnobTarget(idx, e.target.value as KnobTargetId)}
                      className="h-7 flex-1 min-w-0 px-2 rounded bg-[#181b21] border border-[#2b313c] text-[#e4e7ec] text-[11px]"
                    >
                      {KNOB_TARGETS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={127}
                      value={k.cc}
                      onChange={(e) =>
                        onUpdateKnobCc(idx, Math.max(0, Math.min(127, Number(e.target.value))))
                      }
                      className="h-7 w-12 px-1 rounded bg-[#0c0e11] border border-[#2b313c] text-center font-mono tabular-nums text-[11px] text-white"
                      aria-label={`CC dla pokrętła K${idx + 1}`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onSetLearnTarget(learning ? null : { kind: 'knob', index: idx })
                      }
                      className={`h-7 px-2 rounded text-[11px] border whitespace-nowrap ${
                        learning
                          ? 'bg-[#e59a1a] border-[#e59a1a] text-[#170f02]'
                          : 'bg-[#1a1e25] border-[#2e3440] text-[#b4bcc9] hover:text-white'
                      }`}
                    >
                      {learning ? 'Czekam...' : 'Ucz się'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Faders & FX CC Map */}
          <div className="p-4 rounded-md bg-[#13161b] border border-[#242931] flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Fadery i Efekty (MIDI CC)</h3>
              <span className="text-[11px] text-[#7c8594]">Płynna kontrola</span>
            </div>
            <div className="flex flex-col divide-y divide-[#20242c] text-xs">
              {settings.faders.map((f) => {
                const learning =
                  midiLearnTarget?.kind === 'fader' && midiLearnTarget.id === f.id;
                return (
                  <div key={f.id} className="py-2 flex items-center justify-between gap-2">
                    <span className="text-[#e4e7ec] truncate flex-1">{f.label}</span>
                    <input
                      type="number"
                      min={0}
                      max={127}
                      value={f.cc}
                      onChange={(e) =>
                        onUpdateFaderCc(f.id, Math.max(0, Math.min(127, Number(e.target.value))))
                      }
                      className="h-7 w-12 px-1 rounded bg-[#0c0e11] border border-[#2b313c] text-center font-mono tabular-nums text-[11px] text-white"
                      aria-label={`CC dla fadera ${f.label}`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onSetLearnTarget(learning ? null : { kind: 'fader', id: f.id })
                      }
                      className={`h-7 px-2 rounded text-[11px] border whitespace-nowrap ${
                        learning
                          ? 'bg-[#e59a1a] border-[#e59a1a] text-[#170f02]'
                          : 'bg-[#1a1e25] border-[#2e3440] text-[#b4bcc9] hover:text-white'
                      }`}
                    >
                      {learning ? 'Czekam...' : 'Ucz się'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pads MIDI Note Map */}
          <div className="p-4 rounded-md bg-[#13161b] border border-[#242931] flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Pady MPC (Bank A i B)</h3>
              <span className="text-[11px] text-[#7c8594]">16 nut MIDI</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-xs max-h-[330px] overflow-y-auto pr-1">
              {pads.map((pad) => {
                const learning =
                  midiLearnTarget?.kind === 'pad' && midiLearnTarget.index === pad.id;
                return (
                  <button
                    key={pad.id}
                    type="button"
                    onClick={() =>
                      onSetLearnTarget(learning ? null : { kind: 'pad', index: pad.id })
                    }
                    className={`p-2 rounded border flex items-center justify-between gap-2 text-left transition-colors ${
                      learning
                        ? 'bg-[#36280d] border-[#e59a1a] text-[#f5c156]'
                        : 'bg-[#181b21] border-[#282e37] hover:border-[#414957]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[11px] text-[#e4e7ec] truncate">
                        {pad.id + 1}. {pad.shortName}
                      </div>
                      <div className="font-mono text-[10px] text-[#8a93a2]">
                        {learning
                          ? 'Uderz w pad...'
                          : `${midiNoteToName(pad.midiNote)} (#${pad.midiNote})`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live MIDI Event Monitor */}
        <div className="p-4 rounded-md bg-[#13161b] border border-[#242931] flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              Monitor zdarzeń MIDI ({logEntries.length})
            </h3>
            <button
              type="button"
              onClick={onClearLog}
              className="h-7 px-2.5 flex items-center gap-1 rounded bg-[#1a1e25] border border-[#2e3440] text-[11px] text-[#a6afbe] hover:text-white"
            >
              <Trash2 className="w-3 h-3" />
              <span>Wyczyść</span>
            </button>
          </div>
          {logEntries.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#7c8594]">
              Brak zarejestrowanych komunikatów. Porusz pokrętłem, faderem lub naciśnij klawisz/pad na Akai MPK Mini Mk3.
            </div>
          ) : (
            <div className="max-h-[180px] overflow-y-auto rounded border border-[#21262e] bg-[#0a0c0f]">
              <table className="w-full text-left text-[11px] font-mono tabular-nums">
                <thead className="sticky top-0 bg-[#14171c] text-[#8a93a2] border-b border-[#21262e]">
                  <tr>
                    <th className="py-1.5 px-3 font-medium">Czas</th>
                    <th className="py-1.5 px-3 font-medium">Kanał</th>
                    <th className="py-1.5 px-3 font-medium">Typ</th>
                    <th className="py-1.5 px-3 font-medium">Szczegóły</th>
                    <th className="py-1.5 px-3 font-medium text-right">Bajty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#171b21] text-[#cfd4dc]">
                  {logEntries.map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-1 px-3 text-[#7c8594]">{entry.time}</td>
                      <td className="py-1 px-3">Ch {entry.channel}</td>
                      <td className="py-1 px-3 text-[#f2f4f7]">{entry.type}</td>
                      <td className="py-1 px-3">{entry.detail}</td>
                      <td className="py-1 px-3 text-right text-[#7c8594]">{entry.raw}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
