import React from 'react';
import { Usb } from 'lucide-react';
import { WorkspaceTab } from '../types/studio';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  midiConnected: boolean;
  midiDeviceName: string;
  onConnectMidi: () => void;
}

const TABS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'sequencer', label: 'Sekwencer' },
  { id: 'synth', label: 'Syntezator' },
  { id: 'mixer', label: 'Mikser' },
  { id: 'midi', label: 'MIDI' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  midiConnected,
  midiDeviceName,
  onConnectMidi,
}) => {
  return (
    <header className="h-14 px-5 bg-[#111317] border-b border-[#252a32] flex items-center justify-between gap-8 shrink-0">
      {/* Zone 1: Single wordmark */}
      <span className="font-display text-lg font-semibold tracking-tight text-[#f2f4f7] whitespace-nowrap shrink-0">
        MPK Studio
      </span>

      {/* Zone 2: Clean single-line navigation tabs */}
      <nav className="flex items-center gap-6 h-full" aria-label="Widoki studia">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`relative h-full px-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424] focus-visible:ring-inset ${
                isActive ? 'text-white' : 'text-[#929aa8] hover:text-[#e4e7ec]'
              }`}
            >
              {tab.label}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#e02424]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onConnectMidi}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424] ${
            midiConnected
              ? 'bg-[#1a2b22] text-[#5ce196] border border-[#24593c] hover:bg-[#1f3428]'
              : 'bg-[#e02424] text-white hover:bg-[#c81e1e]'
          }`}
          title={midiConnected ? `Połączono: ${midiDeviceName}` : 'Wyszukaj i połącz kontroler Akai MPK Mini Mk3'}
        >
          <Usb className="w-3.5 h-3.5 shrink-0" />
          <span className="max-w-[160px] truncate">
            {midiConnected ? midiDeviceName || 'Akai połączony' : 'Połącz Akai'}
          </span>
        </button>
      </div>
    </header>
  );
};
