import React, { useCallback, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Upload } from 'lucide-react';
import { midiNoteToName } from '../data/defaults';
import {
  ArpSettings,
  DrumPadConfig,
  KnobMapping,
  MidiLearnTarget,
  NoteRepeatSettings,
  OledMessage,
} from '../types/studio';
import { RotaryKnob } from './RotaryKnob';

interface HardwareDeckProps {
  octave: number;
  onOctaveChange: (oct: number) => void;
  activeBank: 0 | 1;
  onBankChange: (bank: 0 | 1) => void;
  pads: DrumPadConfig[];
  selectedPadId: number;
  onSelectPad: (padId: number) => void;
  activePadLevels: Record<number, number>; // padId -> 0..1 flash intensity
  onPadDown: (padId: number, velocity127: number) => void;
  onPadUp: (padId: number) => void;
  onDropSample: (padId: number, file: File) => void;
  activeNotes: Set<number>;
  onKeyDown: (midiNote: number, velocity127: number) => void;
  onKeyUp: (midiNote: number) => void;
  joystick: { x: number; y: number }; // x: -1..1, y: 0..1
  onJoystickChange: (x: number, y: number) => void;
  knobs: KnobMapping[];
  knobValuesNorm: number[]; // length 8, 0..1
  knobDisplayValues: string[];
  onKnobChange: (index: number, norm: number) => void;
  oled: OledMessage;
  fullLevel: boolean;
  onToggleFullLevel: () => void;
  arp: ArpSettings;
  onToggleArp: () => void;
  noteRepeat: NoteRepeatSettings;
  onToggleNoteRepeat: () => void;
  midiLearnTarget: MidiLearnTarget;
  onSetMidiLearnTarget: (target: MidiLearnTarget) => void;
  midiConnected: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const WHITE_KEY_OFFSETS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24]; // 15 white keys = 25 total keys (C..C)
const BLACK_KEY_DEFS: Array<{ offset: number; afterWhiteIndex: number }> = [
  { offset: 1, afterWhiteIndex: 0 },
  { offset: 3, afterWhiteIndex: 1 },
  { offset: 6, afterWhiteIndex: 3 },
  { offset: 8, afterWhiteIndex: 4 },
  { offset: 10, afterWhiteIndex: 5 },
  { offset: 13, afterWhiteIndex: 7 },
  { offset: 15, afterWhiteIndex: 8 },
  { offset: 18, afterWhiteIndex: 10 },
  { offset: 20, afterWhiteIndex: 11 },
  { offset: 22, afterWhiteIndex: 12 },
];

const OFFSET_TO_PC_KEY: Record<number, string> = {
  0: 'A',
  1: 'W',
  2: 'S',
  3: 'E',
  4: 'D',
  5: 'F',
  6: 'T',
  7: 'G',
  8: 'Y',
  9: 'H',
  10: 'U',
  11: 'J',
  12: 'K',
  13: 'O',
  14: 'L',
  15: 'P',
  16: ';',
};

export const HardwareDeck: React.FC<HardwareDeckProps> = ({
  octave,
  onOctaveChange,
  activeBank,
  onBankChange,
  pads,
  selectedPadId,
  onSelectPad,
  activePadLevels,
  onPadDown,
  onPadUp,
  onDropSample,
  activeNotes,
  onKeyDown,
  onKeyUp,
  joystick,
  onJoystickChange,
  knobs,
  knobValuesNorm,
  knobDisplayValues,
  onKnobChange,
  oled,
  fullLevel,
  onToggleFullLevel,
  arp,
  onToggleArp,
  noteRepeat,
  onToggleNoteRepeat,
  midiLearnTarget,
  onSetMidiLearnTarget,
  midiConnected,
  collapsed,
  onToggleCollapse,
}) => {
  const [showKeyHints, setShowKeyHints] = useState(true);
  const [dragOverPadId, setDragOverPadId] = useState<number | null>(null);
  const joyBoxRef = useRef<HTMLDivElement | null>(null);
  const joyDragging = useRef(false);
  const activePointerNote = useRef<number | null>(null);

  const baseMidiNote = (octave + 1) * 12; // octave=3 -> C3 (48)

  const handleJoyPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = joyBoxRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const nx = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width) * 2 - 1));
      const ny = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
      onJoystickChange(nx, ny);
    },
    [onJoystickChange]
  );

  // Order pads like real Akai MPK Mini Mk3: top row = 4,5,6,7 (Bank A) / 12,13,14,15 (Bank B)
  // bottom row = 0,1,2,3 (Bank A) / 8,9,10,11 (Bank B)
  const bankOffset = activeBank * 8;
  const padVisualOrder = [
    bankOffset + 4,
    bankOffset + 5,
    bankOffset + 6,
    bankOffset + 7,
    bankOffset + 0,
    bankOffset + 1,
    bankOffset + 2,
    bankOffset + 3,
  ];

  const getVelocityFromPointer = (e: React.PointerEvent<HTMLElement>) => {
    if (fullLevel) return 127;
    const rect = e.currentTarget.getBoundingClientRect();
    const relY = Math.max(0.15, Math.min(1, (e.clientY - rect.top) / rect.height));
    return Math.round(48 + relY * 79);
  };

  const triggerPointerNote = (midiNote: number, vel: number) => {
    if (activePointerNote.current === midiNote) return;
    if (activePointerNote.current !== null) {
      onKeyUp(activePointerNote.current);
    }
    activePointerNote.current = midiNote;
    onKeyDown(midiNote, vel);
  };

  const releasePointerNote = () => {
    if (activePointerNote.current !== null) {
      onKeyUp(activePointerNote.current);
      activePointerNote.current = null;
    }
  };

  return (
    <section
      aria-label="Wirtualny kontroler Akai MPK Mini Mk3"
      className="bg-[#111317] border-t-2 border-[#e02424]/70 shrink-0 select-none"
    >
      {/* Slim Hardware Bar */}
      <div className="h-8 px-4 bg-[#15181d] border-b border-[#242931] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-[11px] text-[#9aa3b2] whitespace-nowrap overflow-hidden">
          <span className="font-display font-semibold tracking-wide text-[#e5e7eb]">
            AKAI MPK Mini Mk3
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {midiConnected ? 'Kontroler podłączony' : 'Tryb mysz / klawiatura komputera'}
          </span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span className="hidden sm:inline font-mono tabular-nums text-[#cfd4dc]">
            {midiNoteToName(baseMidiNote)}–{midiNoteToName(baseMidiNote + 24)}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowKeyHints((v) => !v)}
            className="text-[11px] text-[#8a93a2] hover:text-white whitespace-nowrap transition-colors"
          >
            {showKeyHints ? 'Ukryj skróty' : 'Pokaż skróty'}
          </button>
          <button
            type="button"
            onClick={onToggleCollapse}
            className="flex items-center gap-1 text-[11px] text-[#c5cbd6] hover:text-white whitespace-nowrap transition-colors"
          >
            {collapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Pokaż kontroler</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Zwiń</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="px-4 py-3 flex flex-col gap-3 max-w-[1600px] mx-auto">
          {/* Top Chassis: Joystick/Controls + OLED/Pads + 8 Encoders */}
          <div className="grid grid-cols-1 lg:grid-cols-[200px_minmax(320px,1.25fr)_minmax(300px,1fr)] gap-4 items-stretch">
            {/* LEFT: 4-Way Joystick + Hardware Buttons */}
            <div className="flex flex-col justify-between gap-3 pr-2 lg:border-r lg:border-[#242931]">
              <div className="flex items-center gap-3">
                {/* 4-Way Joystick */}
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <div
                    ref={joyBoxRef}
                    role="application"
                    aria-label="Joystick Pitch/Mod"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      joyDragging.current = true;
                      handleJoyPointer(e.clientX, e.clientY);
                    }}
                    onPointerMove={(e) => {
                      if (!joyDragging.current) return;
                      handleJoyPointer(e.clientX, e.clientY);
                    }}
                    onPointerUp={(e) => {
                      if (!joyDragging.current) return;
                      joyDragging.current = false;
                      try {
                        e.currentTarget.releasePointerCapture(e.pointerId);
                      } catch {
                        // ignore
                      }
                      onJoystickChange(0, 0);
                    }}
                    onPointerCancel={() => {
                      joyDragging.current = false;
                      onJoystickChange(0, 0);
                    }}
                    className="w-[74px] h-[74px] rounded-full bg-[#090a0d] border-2 border-[#2e343e] relative cursor-crosshair touch-none flex items-center justify-center"
                    title="Joystick X: Pitch Bend · Y: Modulacja LFO (CC1)"
                  >
                    <div className="absolute inset-x-2 top-1/2 h-px bg-[#1f242c]" />
                    <div className="absolute inset-y-2 left-1/2 w-px bg-[#1f242c]" />
                    <div
                      className="w-8 h-8 rounded-full bg-gradient-to-br from-[#e02424] via-[#b91c1c] to-[#7f1d1d] border border-[#f87171]/60 shadow-lg pointer-events-none"
                      style={{
                        transform: `translate(${joystick.x * 16}px, ${-joystick.y * 16}px)`,
                      }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-[#7c8594]">PITCH / MOD</span>
                </div>

                {/* Octave & Arp/Note Repeat quick toggles */}
                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOctaveChange(Math.max(1, octave - 1))}
                      className="h-8 rounded bg-[#1d2128] border border-[#2f3540] text-[11px] font-medium text-[#d0d5dd] hover:bg-[#272c36] whitespace-nowrap"
                    >
                      Oct −
                    </button>
                    <button
                      type="button"
                      onClick={() => onOctaveChange(Math.min(6, octave + 1))}
                      className="h-8 rounded bg-[#1d2128] border border-[#2f3540] text-[11px] font-medium text-[#d0d5dd] hover:bg-[#272c36] whitespace-nowrap"
                    >
                      Oct +
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={onToggleArp}
                      className={`h-8 rounded border text-[11px] font-medium whitespace-nowrap transition-colors ${
                        arp.enabled
                          ? 'bg-[#e02424] border-[#f87171] text-white'
                          : 'bg-[#1d2128] border-[#2f3540] text-[#b8c0cc] hover:text-white'
                      }`}
                    >
                      Arp
                    </button>
                    <button
                      type="button"
                      onClick={onToggleNoteRepeat}
                      className={`h-8 rounded border text-[11px] font-medium whitespace-nowrap transition-colors ${
                        noteRepeat.enabled
                          ? 'bg-[#e59a1a] border-[#f5c156] text-[#1a1102]'
                          : 'bg-[#1d2128] border-[#2f3540] text-[#b8c0cc] hover:text-white'
                      }`}
                    >
                      Repeat
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={onToggleFullLevel}
                  className={`h-8 rounded border text-[11px] font-medium whitespace-nowrap transition-colors ${
                    fullLevel
                      ? 'bg-[#e59a1a] border-[#f5c156] text-[#1a1102]'
                      : 'bg-[#1d2128] border-[#2f3540] text-[#b8c0cc] hover:text-white'
                  }`}
                >
                  Full Level
                </button>
                <button
                  type="button"
                  onClick={() => onBankChange(activeBank === 0 ? 1 : 0)}
                  className={`h-8 rounded border text-[11px] font-medium whitespace-nowrap transition-colors ${
                    activeBank === 1
                      ? 'bg-[#1ea861] border-[#3dd486] text-[#051a0e]'
                      : 'bg-[#1d2128] border-[#2f3540] text-[#d0d5dd] hover:text-white'
                  }`}
                >
                  Bank {activeBank === 0 ? 'A' : 'B'}
                </button>
              </div>
            </div>

            {/* CENTER: OLED Display + 8 RGB MPC Drum Pads */}
            <div className="flex flex-col sm:flex-row items-stretch gap-3">
              {/* OLED Screen */}
              <div className="sm:w-[138px] shrink-0 rounded-md bg-[#050608] border border-[#2d333d] p-2.5 flex flex-col justify-between min-h-[112px]">
                <div className="flex items-center justify-between text-[9px] font-mono text-[#7c8594]">
                  <span>OLED</span>
                  <span>{activeBank === 0 ? 'BANK A' : 'BANK B'}</span>
                </div>
                <div className="my-1">
                  <div className="font-mono text-xs font-semibold text-[#e9f2f7] truncate">
                    {oled.line1}
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-[#9eb6c7] truncate mt-0.5">
                    {oled.line2}
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#171c22] overflow-hidden">
                  <div
                    className="h-full bg-[#e9f2f7] transition-all duration-75"
                    style={{ width: `${Math.round((oled.valueNorm ?? 0) * 100)}%` }}
                  />
                </div>
              </div>

              {/* 8 MPC Velocity Pads (4x2) */}
              <div className="grid grid-cols-4 gap-2 flex-1">
                {padVisualOrder.map((padId, slotIdx) => {
                  const pad = pads[padId];
                  if (!pad) return null;
                  const flash = activePadLevels[padId] ?? 0;
                  const isSelected = selectedPadId === padId;
                  const isLearning =
                    midiLearnTarget?.kind === 'pad' && midiLearnTarget.index === padId;
                  const isDragOver = dragOverPadId === padId;
                  const keyHint = slotIdx >= 4 ? String(slotIdx - 3) : String(slotIdx + 5);

                  return (
                    <div
                      key={padId}
                      role="button"
                      tabIndex={0}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        if (isLearning) {
                          return;
                        }
                        onSelectPad(padId);
                        const vel = getVelocityFromPointer(e);
                        onPadDown(padId, vel);
                      }}
                      onPointerUp={() => onPadUp(padId)}
                      onPointerLeave={() => onPadUp(padId)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        onSetMidiLearnTarget(isLearning ? null : { kind: 'pad', index: padId });
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverPadId(padId);
                      }}
                      onDragLeave={() => setDragOverPadId(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverPadId(null);
                        const file = e.dataTransfer.files?.[0];
                        if (file) onDropSample(padId, file);
                      }}
                      className={`mpc-pad relative rounded-md min-h-[54px] px-2 py-1.5 flex flex-col justify-between text-left touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424] ${
                        flash > 0.08 ? 'mpc-pad-active' : ''
                      } ${isLearning ? 'ring-2 ring-[#e59a1a] animate-pulse' : ''}`}
                      style={{
                        borderColor: isDragOver
                          ? '#38bdf8'
                          : isLearning
                          ? '#e59a1a'
                          : flash > 0.08
                          ? pad.color
                          : isSelected
                          ? 'rgba(224,36,36,0.75)'
                          : '#2d323b',
                        boxShadow:
                          flash > 0.08
                            ? `0 0 ${12 + flash * 10}px ${pad.color}88, inset 0 0 14px ${pad.color}55`
                            : undefined,
                      }}
                      title={`${pad.name} (Nuta MIDI ${pad.midiNote}) · Upuść plik WAV/MP3, aby podmienić · PPM = Ucz się MIDI`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-mono font-semibold text-[#f2f4f7] truncate">
                          {pad.shortName}
                        </span>
                        {showKeyHints && (
                          <span className="text-[9px] font-mono text-[#6e7787]">{keyHint}</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[9px] font-mono text-[#8a93a2]">
                        <span className="truncate">
                          {pad.customSampleName ? (
                            <span className="inline-flex items-center gap-0.5 text-[#5ce196]">
                              <Upload className="w-2.5 h-2.5" />
                              WAV
                            </span>
                          ) : (
                            midiNoteToName(pad.midiNote)
                          )}
                        </span>
                        {pad.mute && <span className="text-[#e59a1a]">M</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* RIGHT: 8 Rotary Encoders (K1–K8) */}
            <div className="grid grid-cols-4 gap-x-2 gap-y-2 pl-2 lg:border-l lg:border-[#242931] items-center">
              {knobs.map((knob, idx) => {
                const isLearning =
                  midiLearnTarget?.kind === 'knob' && midiLearnTarget.index === idx;
                return (
                  <RotaryKnob
                    key={knob.index}
                    label={`K${idx + 1} ${knob.label}`}
                    value={knobValuesNorm[idx] ?? 0.5}
                    displayValue={isLearning ? 'Czekam CC...' : knobDisplayValues[idx]}
                    defaultValue={0.5}
                    size={42}
                    accentColor={isLearning ? '#e59a1a' : '#e02424'}
                    learning={isLearning}
                    onChange={(v) => onKnobChange(idx, v)}
                    onLearnClick={() => onSetMidiLearnTarget(null)}
                  />
                );
              })}
            </div>
          </div>

          {/* Bottom Row: 25 Velocity-Sensitive Mini Keys */}
          <div
            className="relative h-[108px] w-full flex rounded-md overflow-hidden border border-[#262b33] bg-[#0b0d10] touch-none"
            onPointerUp={releasePointerNote}
            onPointerLeave={releasePointerNote}
            onPointerCancel={releasePointerNote}
          >
            {/* White Keys */}
            {WHITE_KEY_OFFSETS.map((offset, idx) => {
              const midiNote = baseMidiNote + offset;
              const isActive = activeNotes.has(midiNote);
              const isC = offset % 12 === 0;
              const pcHint = OFFSET_TO_PC_KEY[offset];
              return (
                <div
                  key={midiNote}
                  role="button"
                  tabIndex={-1}
                  aria-label={`Klawisz ${midiNoteToName(midiNote)}`}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    triggerPointerNote(midiNote, getVelocityFromPointer(e));
                  }}
                  onPointerEnter={(e) => {
                    if (e.buttons === 1) {
                      triggerPointerNote(midiNote, getVelocityFromPointer(e));
                    }
                  }}
                  className={`piano-white-key flex-1 h-full border-r border-[#9ca3af]/70 last:border-r-0 flex flex-col justify-end items-center pb-1.5 transition-colors ${
                    isActive ? 'piano-white-key-active' : ''
                  }`}
                >
                  {showKeyHints && pcHint && (
                    <span
                      className={`text-[10px] font-mono leading-none mb-0.5 ${
                        isActive ? 'text-white' : 'text-[#5a6270]'
                      }`}
                    >
                      {pcHint}
                    </span>
                  )}
                  {isC && (
                    <span
                      className={`text-[9px] font-mono font-semibold leading-none ${
                        isActive ? 'text-white' : 'text-[#2b313a]'
                      }`}
                    >
                      {midiNoteToName(midiNote)}
                    </span>
                  )}
                </div>
              );
            })}

            {/* Black Keys overlaid */}
            {BLACK_KEY_DEFS.map(({ offset, afterWhiteIndex }) => {
              const midiNote = baseMidiNote + offset;
              const isActive = activeNotes.has(midiNote);
              const leftPct = ((afterWhiteIndex + 1) / WHITE_KEY_OFFSETS.length) * 100;
              const widthPct = (0.62 / WHITE_KEY_OFFSETS.length) * 100;
              const pcHint = OFFSET_TO_PC_KEY[offset];
              return (
                <div
                  key={midiNote}
                  role="button"
                  tabIndex={-1}
                  aria-label={`Klawisz ${midiNoteToName(midiNote)}`}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    triggerPointerNote(midiNote, getVelocityFromPointer(e));
                  }}
                  onPointerEnter={(e) => {
                    if (e.buttons === 1) {
                      e.stopPropagation();
                      triggerPointerNote(midiNote, getVelocityFromPointer(e));
                    }
                  }}
                  className={`piano-black-key absolute top-0 h-[62%] rounded-b-[4px] z-10 flex flex-col justify-end items-center pb-1.5 transition-colors ${
                    isActive ? 'piano-black-key-active' : ''
                  }`}
                  style={{
                    left: `calc(${leftPct}% - ${widthPct / 2}%)`,
                    width: `${widthPct}%`,
                  }}
                >
                  {showKeyHints && pcHint && (
                    <span className="text-[9px] font-mono text-[#c5cbd6]/80 leading-none">
                      {pcHint}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
