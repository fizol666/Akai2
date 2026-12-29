import React from 'react';
import {
  Circle,
  Download,
  Minus,
  Play,
  Plus,
  Repeat,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PatternData } from '../types/studio';

interface TransportBarProps {
  isPlaying: boolean;
  isRecordingPattern: boolean;
  isRecordingWav: boolean;
  wavDurationSec: number;
  metronomeEnabled: boolean;
  loopEnabled: boolean;
  bpm: number;
  swing: number;
  currentStep: number;
  patterns: PatternData[];
  activePatternIndex: number;
  masterVolume: number;
  masterMuted: boolean;
  onTogglePlay: () => void;
  onStop: () => void;
  onToggleRecordPattern: () => void;
  onToggleRecordWav: () => void;
  onToggleMetronome: () => void;
  onToggleLoop: () => void;
  onBpmChange: (bpm: number) => void;
  onTapTempo: () => void;
  onSwingChange: (swing: number) => void;
  onSelectPattern: (index: number) => void;
  onTogglePatternLength: () => void;
  onMasterVolumeChange: (vol: number) => void;
  onToggleMasterMute: () => void;
}

export const TransportBar: React.FC<TransportBarProps> = ({
  isPlaying,
  isRecordingPattern,
  isRecordingWav,
  wavDurationSec,
  metronomeEnabled,
  loopEnabled,
  bpm,
  swing,
  currentStep,
  patterns,
  activePatternIndex,
  masterVolume,
  masterMuted,
  onTogglePlay,
  onStop,
  onToggleRecordPattern,
  onToggleRecordWav,
  onToggleMetronome,
  onToggleLoop,
  onBpmChange,
  onTapTempo,
  onSwingChange,
  onSelectPattern,
  onTogglePatternLength,
  onMasterVolumeChange,
  onToggleMasterMute,
}) => {
  const activePattern = patterns[activePatternIndex];
  const bar = Math.floor(currentStep / 16) + 1;
  const beat = Math.floor((currentStep % 16) / 4) + 1;
  const sixteenth = (currentStep % 4) + 1;

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="min-h-[52px] px-5 py-2 bg-[#14171c] border-b border-[#252a32] flex flex-wrap items-center justify-between gap-4 shrink-0">
      {/* Transport Controls */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onStop}
          className="h-9 w-9 flex items-center justify-center rounded-md bg-[#1d2128] border border-[#2d333d] text-[#d0d5dd] hover:bg-[#252a33] hover:text-white transition-colors"
          aria-label="Zatrzymaj"
          title="Zatrzymaj (Esc)"
        >
          <Square className="w-3.5 h-3.5 fill-current" />
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          className={`h-9 px-3.5 flex items-center gap-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            isPlaying
              ? 'bg-[#1ea861] border-[#1ea861] text-[#05140c]'
              : 'bg-[#1d2128] border-[#2d333d] text-[#f2f4f7] hover:bg-[#252a33]'
          }`}
          aria-label={isPlaying ? 'Pauza' : 'Odtwarzaj'}
          title="Odtwarzaj / Pauza (Spacja)"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>{isPlaying ? 'Gra' : 'Start'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleRecordPattern}
          className={`h-9 px-3 flex items-center gap-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            isRecordingPattern
              ? 'bg-[#e02424] border-[#e02424] text-white'
              : 'bg-[#1d2128] border-[#2d333d] text-[#d0d5dd] hover:bg-[#252a33]'
          }`}
          aria-label="Nagrywaj do wzorca"
          title="Nagrywaj nuty i pady bezpośrednio do wzorca (R)"
        >
          <Circle className={`w-3 h-3 ${isRecordingPattern ? 'fill-current' : 'text-[#e02424]'}`} />
          <span>Nagrywaj</span>
        </button>

        <button
          type="button"
          onClick={onToggleLoop}
          className={`h-9 w-9 flex items-center justify-center rounded-md border transition-colors ${
            loopEnabled
              ? 'bg-[#2a2e36] border-[#454d5b] text-white'
              : 'bg-[#1d2128] border-[#2d333d] text-[#7c8594] hover:text-[#d0d5dd]'
          }`}
          aria-label="Pętla"
          title="Zapętlaj wzorzec"
        >
          <Repeat className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleMetronome}
          className={`h-9 px-2.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            metronomeEnabled
              ? 'bg-[#312817] border-[#8c6419] text-[#f4bc4c]'
              : 'bg-[#1d2128] border-[#2d333d] text-[#8a93a2] hover:text-[#d0d5dd]'
          }`}
          title="Metronom"
        >
          Klik
        </button>

        {/* Position display */}
        <div className="ml-2 px-3 py-1.5 rounded-md bg-[#090b0e] border border-[#242931] font-mono tabular-nums text-sm text-[#e9f2f7] flex items-center gap-1.5 shrink-0">
          <span className="text-[10px] text-[#7c8594] font-sans">Takt</span>
          <span>
            {bar}:{beat}:{sixteenth}
          </span>
        </div>
      </div>

      {/* Tempo, Swing & Pattern bank */}
      <div className="flex items-center gap-4">
        {/* BPM */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onBpmChange(Math.max(50, bpm - 1))}
            className="h-7 w-7 flex items-center justify-center rounded bg-[#1d2128] border border-[#2d333d] text-[#c5cbd6] hover:text-white"
            aria-label="Zmniejsz BPM"
          >
            <Minus className="w-3 h-3" />
          </button>
          <div className="px-2.5 py-1 rounded bg-[#090b0e] border border-[#242931] flex items-baseline gap-1">
            <input
              type="number"
              min={50}
              max={200}
              value={bpm}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (!Number.isNaN(v)) onBpmChange(Math.max(50, Math.min(200, v)));
              }}
              className="w-10 bg-transparent text-center font-mono tabular-nums text-sm font-medium text-white focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              aria-label="Tempo BPM"
            />
            <span className="text-[10px] text-[#7c8594] font-mono">BPM</span>
          </div>
          <button
            type="button"
            onClick={() => onBpmChange(Math.min(200, bpm + 1))}
            className="h-7 w-7 flex items-center justify-center rounded bg-[#1d2128] border border-[#2d333d] text-[#c5cbd6] hover:text-white"
            aria-label="Zwiększ BPM"
          >
            <Plus className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onTapTempo}
            className="h-7 px-2 rounded bg-[#1d2128] border border-[#2d333d] text-[11px] font-medium text-[#b5bcc8] hover:text-white whitespace-nowrap shrink-0"
            title="Stukaj, aby ustawić tempo"
          >
            Tap
          </button>
        </div>

        {/* Swing */}
        <div className="hidden lg:flex items-center gap-2">
          <span className="text-[11px] text-[#8a93a2] whitespace-nowrap">Swing</span>
          <input
            type="range"
            min={0}
            max={60}
            value={swing}
            onChange={(e) => onSwingChange(Number(e.target.value))}
            className="studio-slider w-16"
            aria-label="Swing"
          />
          <span className="text-[11px] font-mono tabular-nums text-[#cfd4dc] w-7 text-right">
            {swing}%
          </span>
        </div>

        {/* Pattern switcher */}
        <div className="flex items-center gap-1 bg-[#0f1115] p-1 rounded-md border border-[#242931]">
          {patterns.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPattern(idx)}
              className={`h-7 w-7 rounded text-xs font-mono font-medium transition-colors ${
                idx === activePatternIndex
                  ? 'bg-[#e02424] text-white'
                  : 'text-[#8a93a2] hover:bg-[#1e2229] hover:text-white'
              }`}
              title={p.name}
            >
              {p.id}
            </button>
          ))}
          <button
            type="button"
            onClick={onTogglePatternLength}
            className="h-7 px-2 ml-0.5 rounded text-[11px] font-mono text-[#c5cbd6] hover:bg-[#1e2229] border-l border-[#242931] whitespace-nowrap shrink-0"
            title="Przełącz długość wzorca 16 / 32 kroków"
          >
            {activePattern?.length ?? 16} kr.
          </button>
        </div>
      </div>

      {/* Master volume & WAV recorder */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleRecordWav}
          className={`h-8 px-3 flex items-center gap-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            isRecordingWav
              ? 'bg-[#e02424] border-[#e02424] text-white'
              : 'bg-[#1d2128] border-[#2d333d] text-[#d0d5dd] hover:bg-[#252a33]'
          }`}
          title="Nagraj wyjście stereo do pliku WAV"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="font-mono tabular-nums">
            {isRecordingWav ? `Zapisz WAV (${formatDuration(wavDurationSec)})` : 'Eksport WAV'}
          </span>
        </button>

        <div className="flex items-center gap-2 pl-2 border-l border-[#252a32]">
          <button
            type="button"
            onClick={onToggleMasterMute}
            className={`text-[#98a2b3] hover:text-white ${masterMuted ? 'text-[#e02424]' : ''}`}
            aria-label={masterMuted ? 'Wyłącz wyciszenie' : 'Wycisz'}
          >
            {masterMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1.15}
            step={0.01}
            value={masterMuted ? 0 : masterVolume}
            onChange={(e) => onMasterVolumeChange(Number(e.target.value))}
            className="studio-slider w-20"
            aria-label="Głośność główna"
          />
          <span className="text-[11px] font-mono tabular-nums text-[#98a2b3] w-8 text-right">
            {Math.round((masterMuted ? 0 : masterVolume) * 100)}%
          </span>
        </div>
      </div>
    </div>
  );
};
