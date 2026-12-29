import React, { useRef, useState } from 'react';
import { Trash2, Upload, Volume2, VolumeX } from 'lucide-react';
import { DRUM_KITS, midiNoteToName } from '../data/defaults';
import {
  DrumKitId,
  DrumPadConfig,
  PatternData,
  SynthNoteEvent,
  SynthPreset,
} from '../types/studio';
import { Oscilloscope } from './Oscilloscope';

interface SequencerViewProps {
  pattern: PatternData;
  currentStep: number;
  isPlaying: boolean;
  pads: DrumPadConfig[];
  activeBank: 0 | 1;
  onBankChange: (bank: 0 | 1) => void;
  selectedPadId: number;
  onSelectPad: (padId: number) => void;
  onUpdatePad: (padId: number, patch: Partial<DrumPadConfig>) => void;
  onLoadSample: (padId: number, file: File) => void;
  onClearSample: (padId: number) => void;
  onToggleStep: (padId: number, stepIndex: number) => void;
  onSetStepVelocity: (padId: number, stepIndex: number, velocity: number) => void;
  onClearPatternDrums: () => void;
  onClearPatternSynth: () => void;
  onToggleSynthNote: (midiNote: number, stepIndex: number) => void;
  drumKit: DrumKitId;
  onDrumKitChange: (kit: DrumKitId) => void;
  presets: SynthPreset[];
  activePresetId: string;
  onSelectPreset: (preset: SynthPreset) => void;
  onPreviewPad: (padId: number) => void;
  onPreviewNote: (midiNote: number) => void;
}

const PIANO_ROLL_NOTES = [72, 71, 69, 67, 65, 64, 62, 60, 59, 57, 55, 53, 52, 50, 48];

export const SequencerView: React.FC<SequencerViewProps> = ({
  pattern,
  currentStep,
  isPlaying,
  pads,
  activeBank,
  onBankChange,
  selectedPadId,
  onSelectPad,
  onUpdatePad,
  onLoadSample,
  onClearSample,
  onToggleStep,
  onSetStepVelocity,
  onClearPatternDrums,
  onClearPatternSynth,
  onToggleSynthNote,
  drumKit,
  onDrumKitChange,
  presets,
  activePresetId,
  onSelectPreset,
  onPreviewPad,
  onPreviewNote,
}) => {
  const [subMode, setSubMode] = useState<'drums' | 'piano'>('drums');
  const [showAll16, setShowAll16] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedPad = pads[selectedPadId] ?? pads[0];
  const visiblePads = showAll16
    ? pads
    : pads.slice(activeBank * 8, activeBank * 8 + 8);
  const stepsCount = pattern.length;

  const hasSynthNoteAt = (midiNote: number, stepIdx: number): SynthNoteEvent | undefined => {
    return pattern.synthNotes.find(
      (n) => n.midiNote === midiNote && Math.floor(n.startStep) === stepIdx
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
      {/* Main Grid Area */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden px-5 py-4 gap-3">
        {/* Compact Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            {/* Mode Switch */}
            <div className="flex items-center p-0.5 rounded-md bg-[#16191f] border border-[#262b33]">
              <button
                type="button"
                onClick={() => setSubMode('drums')}
                className={`px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                  subMode === 'drums'
                    ? 'bg-[#282e38] text-white'
                    : 'text-[#8a93a2] hover:text-white'
                }`}
              >
                Bębny (16 padów)
              </button>
              <button
                type="button"
                onClick={() => setSubMode('piano')}
                className={`px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                  subMode === 'piano'
                    ? 'bg-[#282e38] text-white'
                    : 'text-[#8a93a2] hover:text-white'
                }`}
              >
                Melodia ({pattern.synthNotes.length})
              </button>
            </div>

            {subMode === 'drums' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowAll16(false);
                    onBankChange(0);
                  }}
                  className={`px-2.5 py-1.5 rounded text-xs font-medium border transition-colors whitespace-nowrap ${
                    !showAll16 && activeBank === 0
                      ? 'bg-[#1f242c] border-[#404856] text-white'
                      : 'border-transparent text-[#8a93a2] hover:text-white'
                  }`}
                >
                  Bank A
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAll16(false);
                    onBankChange(1);
                  }}
                  className={`px-2.5 py-1.5 rounded text-xs font-medium border transition-colors whitespace-nowrap ${
                    !showAll16 && activeBank === 1
                      ? 'bg-[#1f242c] border-[#404856] text-white'
                      : 'border-transparent text-[#8a93a2] hover:text-white'
                  }`}
                >
                  Bank B
                </button>
                <button
                  type="button"
                  onClick={() => setShowAll16((v) => !v)}
                  className={`px-2.5 py-1.5 rounded text-xs font-medium border transition-colors whitespace-nowrap ${
                    showAll16
                      ? 'bg-[#1f242c] border-[#404856] text-white'
                      : 'border-transparent text-[#8a93a2] hover:text-white'
                  }`}
                >
                  Wszystkie 16
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {subMode === 'drums' ? (
              <>
                <select
                  value={drumKit}
                  onChange={(e) => onDrumKitChange(e.target.value as DrumKitId)}
                  className="h-8 px-2.5 rounded-md bg-[#16191f] border border-[#2a2f38] text-xs text-[#e4e7ec] focus:outline-none focus:ring-2 focus:ring-[#e02424]"
                  aria-label="Zestaw perkusyjny"
                >
                  {Object.entries(DRUM_KITS).map(([id, kit]) => (
                    <option key={id} value={id}>
                      {kit.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={onClearPatternDrums}
                  className="h-8 px-2.5 flex items-center gap-1.5 rounded-md bg-[#16191f] border border-[#2a2f38] text-xs text-[#a0a8b8] hover:text-white hover:border-[#3d4452] transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Wyczyść</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onClearPatternSynth}
                className="h-8 px-2.5 flex items-center gap-1.5 rounded-md bg-[#16191f] border border-[#2a2f38] text-xs text-[#a0a8b8] hover:text-white hover:border-[#3d4452] transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Wyczyść melodię</span>
              </button>
            )}
          </div>
        </div>

        {/* Drum Step Matrix */}
        {subMode === 'drums' ? (
          <div className="flex-1 min-h-0 overflow-auto rounded-md border border-[#242931] bg-[#121418]">
            <div className="min-w-[680px] p-3 flex flex-col gap-1.5">
              {/* Step ruler */}
              <div className="grid grid-cols-[152px_1fr] gap-2 items-center pb-1">
                <div className="text-[11px] font-medium text-[#7c8594] pl-1">
                  Pad · {pattern.name}
                </div>
                <div
                  className="grid gap-1"
                  style={{ gridTemplateColumns: `repeat(${stepsCount}, minmax(0, 1fr))` }}
                >
                  {Array.from({ length: stepsCount }).map((_, s) => {
                    const isCurrent = isPlaying && currentStep === s;
                    const isBeat = s % 4 === 0;
                    return (
                      <div
                        key={s}
                        className={`text-center font-mono tabular-nums text-[10px] leading-4 ${
                          isCurrent
                            ? 'text-[#e02424] font-semibold'
                            : isBeat
                            ? 'text-[#cfd4dc]'
                            : 'text-[#5c6473]'
                        }`}
                      >
                        {s + 1}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Pad Rows */}
              {visiblePads.map((pad) => {
                const row = pattern.drums[pad.id] ?? [];
                const isSelected = pad.id === selectedPadId;
                return (
                  <div
                    key={pad.id}
                    className={`grid grid-cols-[152px_1fr] gap-2 items-center rounded px-1 py-0.5 ${
                      isSelected ? 'bg-[#1b1f26]' : 'hover:bg-[#171a20]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectPad(pad.id);
                          onPreviewPad(pad.id);
                        }}
                        className="flex items-center gap-2 min-w-0 text-left group"
                      >
                        <span
                          className="w-1.5 h-5 rounded-full shrink-0"
                          style={{ backgroundColor: pad.mute ? '#3e4450' : pad.color }}
                        />
                        <span className="text-xs font-medium text-[#e4e7ec] group-hover:text-white truncate">
                          {pad.name}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdatePad(pad.id, { mute: !pad.mute })}
                        className={`p-1 rounded transition-colors shrink-0 ${
                          pad.mute
                            ? 'text-[#e59a1a] bg-[#2e2412]'
                            : 'text-[#6c7585] hover:text-white'
                        }`}
                        title={pad.mute ? 'Włącz dźwięk padu' : 'Wycisz pad'}
                      >
                        {pad.mute ? (
                          <VolumeX className="w-3 h-3" />
                        ) : (
                          <Volume2 className="w-3 h-3" />
                        )}
                      </button>
                    </div>

                    <div
                      className="grid gap-1"
                      style={{ gridTemplateColumns: `repeat(${stepsCount}, minmax(0, 1fr))` }}
                    >
                      {Array.from({ length: stepsCount }).map((_, s) => {
                        const cell = row[s] ?? { active: false, velocity: 100 };
                        const isBeat = Math.floor(s / 4) % 2 === 0;
                        const isCurrent = isPlaying && currentStep === s;
                        const velAlpha = cell.active ? 0.35 + (cell.velocity / 127) * 0.65 : 0;
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => onToggleStep(pad.id, s)}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              onSelectPad(pad.id);
                              if (!cell.active) {
                                onToggleStep(pad.id, s);
                              } else {
                                const nextVel = cell.velocity >= 115 ? 58 : cell.velocity + 28;
                                onSetStepVelocity(pad.id, s, Math.min(127, nextVel));
                              }
                            }}
                            className={`h-7 rounded-[3px] border relative overflow-hidden transition-transform active:scale-95 ${
                              isCurrent
                                ? 'border-[#e02424] ring-1 ring-[#e02424]/70'
                                : cell.active
                                ? 'border-white/25'
                                : isBeat
                                ? 'border-[#252a33] bg-[#191d23] hover:bg-[#222730]'
                                : 'border-[#20242c] bg-[#14171c] hover:bg-[#1e222a]'
                            }`}
                            style={
                              cell.active
                                ? {
                                    backgroundColor: pad.color,
                                    opacity: velAlpha,
                                  }
                                : undefined
                            }
                            aria-label={`${pad.name}, krok ${s + 1}${cell.active ? ', aktywny' : ''}`}
                            title={`Krok ${s + 1} · Siła: ${cell.velocity} (PPM zmienia dynamikę)`}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Compact Velocity Lane for Selected Pad */}
              <div className="mt-2 pt-2 border-t border-[#242931] grid grid-cols-[152px_1fr] gap-2 items-end">
                <div className="text-[11px] text-[#8a93a2] truncate pl-1">
                  Dynamika: <span className="text-[#e4e7ec]">{selectedPad.shortName}</span>
                </div>
                <div
                  className="grid gap-1 h-12 items-end"
                  style={{ gridTemplateColumns: `repeat(${stepsCount}, minmax(0, 1fr))` }}
                >
                  {Array.from({ length: stepsCount }).map((_, s) => {
                    const cell = pattern.drums[selectedPad.id]?.[s];
                    const active = cell?.active ?? false;
                    const vel = cell?.velocity ?? 100;
                    return (
                      <div
                        key={s}
                        onClick={(e) => {
                          if (!active) return;
                          const rect = e.currentTarget.getBoundingClientRect();
                          const pct = Math.max(0.2, Math.min(1, (rect.bottom - e.clientY) / rect.height));
                          onSetStepVelocity(selectedPad.id, s, Math.round(pct * 127));
                        }}
                        className={`h-full rounded-[2px] flex items-end bg-[#0c0e11] ${
                          active ? 'cursor-ns-resize' : ''
                        }`}
                        title={active ? `Kliknij, aby ustawić głośność kroku ${s + 1} (${vel})` : ''}
                      >
                        {active && (
                          <div
                            className="w-full rounded-[2px]"
                            style={{
                              height: `${Math.max(12, Math.round((vel / 127) * 100))}%`,
                              backgroundColor: selectedPad.color,
                              opacity: 0.85,
                            }}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Piano Roll Mode */
          <div className="flex-1 min-h-0 overflow-auto rounded-md border border-[#242931] bg-[#121418]">
            <div className="min-w-[680px] p-3 flex flex-col gap-0.5">
              <div className="grid grid-cols-[64px_1fr] gap-2 pb-1">
                <span className="text-[11px] text-[#7c8594]">Nuta</span>
                <div
                  className="grid gap-1"
                  style={{ gridTemplateColumns: `repeat(${stepsCount}, minmax(0, 1fr))` }}
                >
                  {Array.from({ length: stepsCount }).map((_, s) => (
                    <div
                      key={s}
                      className={`text-center font-mono tabular-nums text-[10px] ${
                        isPlaying && currentStep === s
                          ? 'text-[#e02424] font-semibold'
                          : s % 4 === 0
                          ? 'text-[#cfd4dc]'
                          : 'text-[#5c6473]'
                      }`}
                    >
                      {s + 1}
                    </div>
                  ))}
                </div>
              </div>
              {PIANO_ROLL_NOTES.map((midiNote) => {
                const name = midiNoteToName(midiNote);
                const isSharp = name.includes('#');
                return (
                  <div
                    key={midiNote}
                    className="grid grid-cols-[64px_1fr] gap-2 items-center"
                  >
                    <button
                      type="button"
                      onClick={() => onPreviewNote(midiNote)}
                      className={`h-5 px-2 rounded-sm text-left font-mono text-[10px] transition-colors ${
                        isSharp
                          ? 'bg-[#191c22] text-[#98a2b3] hover:text-white'
                          : 'bg-[#232730] text-[#e5e7eb] hover:bg-[#2f3542]'
                      }`}
                    >
                      {name}
                    </button>
                    <div
                      className="grid gap-1"
                      style={{ gridTemplateColumns: `repeat(${stepsCount}, minmax(0, 1fr))` }}
                    >
                      {Array.from({ length: stepsCount }).map((_, s) => {
                        const hit = hasSynthNoteAt(midiNote, s);
                        const isBeat = Math.floor(s / 4) % 2 === 0;
                        const isCurrent = isPlaying && currentStep === s;
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => onToggleSynthNote(midiNote, s)}
                            className={`h-5 rounded-[2px] border transition-colors ${
                              isCurrent
                                ? 'border-[#e02424]'
                                : hit
                                ? 'bg-[#e02424] border-[#f87171]'
                                : isSharp
                                ? 'bg-[#101216] border-[#1d2129] hover:bg-[#1e222a]'
                                : isBeat
                                ? 'bg-[#181b22] border-[#232831] hover:bg-[#232833]'
                                : 'bg-[#14171d] border-[#1f242c] hover:bg-[#1e222a]'
                            }`}
                            aria-label={`Nuta ${name}, krok ${s + 1}`}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Right Side Inspector: Selected Pad Controls + Oscilloscope + Synth Preset */}
      <aside className="w-full lg:w-[272px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#252a32] bg-[#121418] px-4 py-4 flex flex-col gap-5 overflow-y-auto">
        {/* Live Output Scope */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#e4e7ec]">Podgląd sygnału</h2>
            <span className="text-[11px] font-mono text-[#7c8594]">Stereo</span>
          </div>
          <Oscilloscope height={68} />
        </div>

        {/* Active Synth Preset Quick Switcher */}
        <div className="flex flex-col gap-2 pt-3 border-t border-[#22262e]">
          <label htmlFor="quick-preset" className="text-xs font-semibold text-[#e4e7ec]">
            Brzmienie syntezatora
          </label>
          <select
            id="quick-preset"
            value={activePresetId}
            onChange={(e) => {
              const found = presets.find((p) => p.id === e.target.value);
              if (found) onSelectPreset(found);
            }}
            className="h-9 px-2.5 rounded-md bg-[#181b21] border border-[#2c323c] text-xs text-[#f2f4f7] focus:outline-none focus:ring-2 focus:ring-[#e02424]"
          >
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.category})
              </option>
            ))}
          </select>
        </div>

        {/* Selected Pad Inspector */}
        <div className="flex flex-col gap-3 pt-3 border-t border-[#22262e]">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#e4e7ec]">
              Pad {selectedPad.id + 1}: {selectedPad.shortName}
            </h2>
            <span className="text-[11px] font-mono text-[#8a93a2]">
              MIDI {selectedPad.midiNote}
            </span>
          </div>

          <div className="flex flex-col gap-2.5 text-xs">
            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-[#9aa3b2]">
                <span>Głośność</span>
                <span className="font-mono tabular-nums text-[#e4e7ec]">
                  {Math.round(selectedPad.volume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1.2}
                step={0.01}
                value={selectedPad.volume}
                onChange={(e) =>
                  onUpdatePad(selectedPad.id, { volume: Number(e.target.value) })
                }
                className="studio-slider w-full"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-[#9aa3b2]">
                <span>Strój (Pitch)</span>
                <span className="font-mono tabular-nums text-[#e4e7ec]">
                  {selectedPad.pitch > 0 ? `+${selectedPad.pitch}` : selectedPad.pitch} st
                </span>
              </div>
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={selectedPad.pitch}
                onChange={(e) =>
                  onUpdatePad(selectedPad.id, { pitch: Number(e.target.value) })
                }
                className="studio-slider w-full"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-[#9aa3b2]">
                <span>Wybrzmienie</span>
                <span className="font-mono tabular-nums text-[#e4e7ec]">
                  {Math.round(selectedPad.decay * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.25}
                max={2.0}
                step={0.05}
                value={selectedPad.decay}
                onChange={(e) =>
                  onUpdatePad(selectedPad.id, { decay: Number(e.target.value) })
                }
                className="studio-slider w-full"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-[#9aa3b2]">
                <span>Panorama (L/R)</span>
                <span className="font-mono tabular-nums text-[#e4e7ec]">
                  {selectedPad.pan === 0
                    ? 'C'
                    : selectedPad.pan < 0
                    ? `L${Math.round(Math.abs(selectedPad.pan) * 100)}`
                    : `R${Math.round(selectedPad.pan * 100)}`}
                </span>
              </div>
              <input
                type="range"
                min={-1}
                max={1}
                step={0.05}
                value={selectedPad.pan}
                onChange={(e) =>
                  onUpdatePad(selectedPad.id, { pan: Number(e.target.value) })
                }
                className="studio-slider w-full"
              />
            </label>
          </div>

          {/* Custom WAV/MP3 Sample Loader */}
          <div className="flex flex-col gap-1.5 pt-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onLoadSample(selectedPad.id, file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-8 w-full px-3 flex items-center justify-center gap-1.5 rounded-md bg-[#1a1e25] border border-[#2f3642] text-xs font-medium text-[#e4e7ec] hover:bg-[#232833] transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="truncate">
                {selectedPad.customSampleName
                  ? selectedPad.customSampleName
                  : 'Załaduj własny sampel'}
              </span>
            </button>
            {selectedPad.customSampleName && (
              <button
                type="button"
                onClick={() => onClearSample(selectedPad.id)}
                className="text-[11px] text-[#98a2b3] hover:text-[#e02424] transition-colors text-center"
              >
                Przywróć syntezowany dźwięk
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
