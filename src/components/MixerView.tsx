import React, { useEffect, useState } from 'react';
import { audioEngine, MeterChannelId } from '../audio/audioEngine';
import {
  FaderMapping,
  FaderTargetId,
  FxParams,
  MidiLearnTarget,
  MixerChannelState,
  TimeDivision,
} from '../types/studio';

interface MixerViewProps {
  channels: MixerChannelState[];
  onUpdateChannel: (id: MixerChannelState['id'], patch: Partial<MixerChannelState>) => void;
  fxParams: FxParams;
  onUpdateFx: (patch: Partial<FxParams>) => void;
  faders: FaderMapping[];
  midiLearnTarget: MidiLearnTarget;
  onSetMidiLearnTarget: (target: MidiLearnTarget) => void;
}

const DELAY_DIVS: TimeDivision[] = ['1/4', '1/8', '1/8T', '1/16', '1/16T', '1/32'];

export const MixerView: React.FC<MixerViewProps> = ({
  channels,
  onUpdateChannel,
  fxParams,
  onUpdateFx,
  faders,
  midiLearnTarget,
  onSetMidiLearnTarget,
}) => {
  const [levels, setLevels] = useState<Record<MeterChannelId, number>>({
    synth: 0,
    kick: 0,
    snare: 0,
    hats: 0,
    perc: 0,
    master: 0,
  });

  useEffect(() => {
    let rafId = 0;
    const ids: MeterChannelId[] = ['synth', 'kick', 'snare', 'hats', 'perc', 'master'];
    const tick = () => {
      const next = {} as Record<MeterChannelId, number>;
      ids.forEach((id) => {
        next[id] = audioEngine.getChannelLevel(id);
      });
      setLevels(next);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const toFaderTarget = (chId: MixerChannelState['id']): FaderTargetId =>
    `ch_${chId}` as FaderTargetId;

  const findFader = (id: FaderTargetId) => faders.find((f) => f.id === id);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
      <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5">
        {/* 6-Channel Mixing Console */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          {channels.map((ch) => {
            const level = levels[ch.id] ?? 0;
            const isMaster = ch.id === 'master';
            const faderTarget = toFaderTarget(ch.id);
            const faderMap = findFader(faderTarget);
            const isLearning =
              midiLearnTarget?.kind === 'fader' && midiLearnTarget.id === faderTarget;

            return (
              <div
                key={ch.id}
                className={`p-3 rounded-md border flex flex-col items-center gap-3 ${
                  isMaster
                    ? 'bg-[#171920] border-[#3d2529]'
                    : 'bg-[#13161b] border-[#242931]'
                }`}
              >
                <div className="text-center w-full">
                  <div className="text-xs font-semibold text-white truncate">{ch.label}</div>
                  <button
                    type="button"
                    onClick={() =>
                      onSetMidiLearnTarget(
                        isLearning ? null : { kind: 'fader', id: faderTarget }
                      )
                    }
                    className={`mt-1 px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors ${
                      isLearning
                        ? 'bg-[#e59a1a] border-[#e59a1a] text-[#170f02]'
                        : 'border-[#2c323c] text-[#8a93a2] hover:text-white'
                    }`}
                    title="Ucz się MIDI CC: kliknij i porusz faderem/pokrętłem na Akai Mk3"
                  >
                    {isLearning ? 'Ucz się...' : `CC ${faderMap?.cc ?? '-'}`}
                  </button>
                </div>

                {/* Vertical Meter + Slider */}
                <div className="flex items-center justify-center gap-3 h-[168px]">
                  <div className="w-3 h-full rounded-sm bg-[#090b0e] border border-[#242931] p-0.5 flex flex-col justify-end overflow-hidden">
                    <div
                      className="w-full rounded-[1px] transition-all duration-75"
                      style={{
                        height: `${Math.round(level * 100)}%`,
                        background:
                          level > 0.85
                            ? '#e02424'
                            : level > 0.65
                            ? '#e59a1a'
                            : '#1ea861',
                      }}
                    />
                  </div>

                  <div className="relative h-full w-8 flex items-center justify-center">
                    <input
                      type="range"
                      min={0}
                      max={1.2}
                      step={0.01}
                      value={ch.volume}
                      onChange={(e) => onUpdateChannel(ch.id, { volume: Number(e.target.value) })}
                      className="studio-slider w-[156px] -rotate-90 origin-center"
                      aria-label={`Głośność kanału ${ch.label}`}
                    />
                  </div>
                </div>

                <div className="font-mono tabular-nums text-xs text-[#e4e7ec]">
                  {Math.round(ch.volume * 100)}%
                </div>

                {!isMaster && (
                  <>
                    <label className="w-full flex flex-col gap-1 text-[10px] text-[#8a93a2]">
                      <div className="flex justify-between">
                        <span>Pan</span>
                        <span className="font-mono tabular-nums">
                          {ch.pan === 0
                            ? 'C'
                            : ch.pan < 0
                            ? `L${Math.round(Math.abs(ch.pan) * 100)}`
                            : `R${Math.round(ch.pan * 100)}`}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-1}
                        max={1}
                        step={0.05}
                        value={ch.pan}
                        onChange={(e) => onUpdateChannel(ch.id, { pan: Number(e.target.value) })}
                        className="studio-slider w-full"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-1.5 w-full">
                      <button
                        type="button"
                        onClick={() => onUpdateChannel(ch.id, { mute: !ch.mute })}
                        className={`h-7 rounded text-[11px] font-medium border transition-colors ${
                          ch.mute
                            ? 'bg-[#e59a1a] border-[#e59a1a] text-[#170f02]'
                            : 'bg-[#1a1e25] border-[#2c323c] text-[#a6afbe] hover:text-white'
                        }`}
                      >
                        Mute
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateChannel(ch.id, { solo: !ch.solo })}
                        className={`h-7 rounded text-[11px] font-medium border transition-colors ${
                          ch.solo
                            ? 'bg-[#e02424] border-[#e02424] text-white'
                            : 'bg-[#1a1e25] border-[#2c323c] text-[#a6afbe] hover:text-white'
                        }`}
                      >
                        Solo
                      </button>
                    </div>
                  </>
                )}

                {isMaster && (
                  <div className="w-full pt-2 mt-auto border-t border-[#2d323b]">
                    <button
                      type="button"
                      onClick={() => onUpdateChannel(ch.id, { mute: !ch.mute })}
                      className={`h-7 w-full rounded text-[11px] font-medium border transition-colors ${
                        ch.mute
                          ? 'bg-[#e02424] border-[#e02424] text-white'
                          : 'bg-[#1a1e25] border-[#2c323c] text-[#c5cbd6] hover:text-white'
                      }`}
                    >
                      {ch.mute ? 'Wyciszono' : 'Wycisz sumę'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Master FX & 3-Band EQ Rack */}
        <div className="p-4 rounded-md bg-[#13161b] border border-[#242931] flex flex-col gap-4">
          <h2 className="text-sm font-semibold text-white">Procesor sumy i wysyłki FX</h2>

          <div className="flex flex-col gap-3 text-xs pb-3 border-b border-[#22262e]">
            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-[#9aa3b2]">
                <span>Niskie (EQ Low 140Hz)</span>
                <span className="font-mono tabular-nums text-white">
                  {fxParams.eqLow > 0 ? `+${fxParams.eqLow.toFixed(1)}` : fxParams.eqLow.toFixed(1)} dB
                </span>
              </div>
              <input
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={fxParams.eqLow}
                onChange={(e) => onUpdateFx({ eqLow: Number(e.target.value) })}
                className="studio-slider"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-[#9aa3b2]">
                <span>Średnie (EQ Mid 1.1kHz)</span>
                <span className="font-mono tabular-nums text-white">
                  {fxParams.eqMid > 0 ? `+${fxParams.eqMid.toFixed(1)}` : fxParams.eqMid.toFixed(1)} dB
                </span>
              </div>
              <input
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={fxParams.eqMid}
                onChange={(e) => onUpdateFx({ eqMid: Number(e.target.value) })}
                className="studio-slider"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-[#9aa3b2]">
                <span>Wysokie (EQ High 4.6kHz)</span>
                <span className="font-mono tabular-nums text-white">
                  {fxParams.eqHigh > 0 ? `+${fxParams.eqHigh.toFixed(1)}` : fxParams.eqHigh.toFixed(1)} dB
                </span>
              </div>
              <input
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={fxParams.eqHigh}
                onChange={(e) => onUpdateFx({ eqHigh: Number(e.target.value) })}
                className="studio-slider"
              />
            </label>
          </div>

          <div className="flex flex-col gap-3 text-xs pb-3 border-b border-[#22262e]">
            <label className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="text-[#9aa3b2]">Reverb Mix</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onSetMidiLearnTarget(
                        midiLearnTarget?.kind === 'fader' && midiLearnTarget.id === 'fx_reverb'
                          ? null
                          : { kind: 'fader', id: 'fx_reverb' }
                      )
                    }
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                      midiLearnTarget?.kind === 'fader' && midiLearnTarget.id === 'fx_reverb'
                        ? 'bg-[#e59a1a] border-[#e59a1a] text-[#170f02]'
                        : 'border-[#2d333d] text-[#8a93a2] hover:text-white'
                    }`}
                  >
                    CC {findFader('fx_reverb')?.cc ?? 91}
                  </button>
                  <span className="font-mono tabular-nums text-white w-8 text-right">
                    {Math.round(fxParams.reverbMix * 100)}%
                  </span>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={fxParams.reverbMix}
                onChange={(e) => onUpdateFx({ reverbMix: Number(e.target.value) })}
                className="studio-slider"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-[#9aa3b2]">
                <span>Długość pogłosu</span>
                <span className="font-mono tabular-nums text-white">
                  {fxParams.reverbDecay.toFixed(1)} s
                </span>
              </div>
              <input
                type="range"
                min={0.3}
                max={4.0}
                step={0.1}
                value={fxParams.reverbDecay}
                onChange={(e) => onUpdateFx({ reverbDecay: Number(e.target.value) })}
                className="studio-slider"
              />
            </label>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[#9aa3b2]">Czas echa (Delay)</span>
              <select
                value={fxParams.delayTime}
                onChange={(e) => onUpdateFx({ delayTime: e.target.value as TimeDivision })}
                className="h-7 px-2 rounded bg-[#181b21] border border-[#2b313c] font-mono text-white text-[11px]"
              >
                {DELAY_DIVS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-3 text-xs">
            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-[#9aa3b2]">
                <span>Próg kompresora</span>
                <span className="font-mono tabular-nums text-white">
                  {fxParams.compThreshold} dB
                </span>
              </div>
              <input
                type="range"
                min={-36}
                max={0}
                step={1}
                value={fxParams.compThreshold}
                onChange={(e) => onUpdateFx({ compThreshold: Number(e.target.value) })}
                className="studio-slider"
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-[#9aa3b2]">
                <span>Kompresja (Ratio)</span>
                <span className="font-mono tabular-nums text-white">
                  {fxParams.compRatio.toFixed(1)}:1
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={12}
                step={0.5}
                value={fxParams.compRatio}
                onChange={(e) => onUpdateFx({ compRatio: Number(e.target.value) })}
                className="studio-slider"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
