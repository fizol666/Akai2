import { midiNoteToName } from '../data/defaults';
import { MidiEventLogEntry, VelocityCurve } from '../types/studio';

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
  state: string;
  isAkaiMpk: boolean;
}

export interface ParsedMidiMessage {
  channel: number; // 1..16
  command: 'noteon' | 'noteoff' | 'cc' | 'pitchbend' | 'aftertouch' | 'program' | 'other';
  data1: number;
  data2: number;
  raw: Uint8Array;
}

export function isAkaiDeviceName(name: string): boolean {
  const low = name.toLowerCase();
  return low.includes('mpk') || low.includes('akai') || low.includes('mpc');
}

export function applyVelocityCurve(velocity127: number, curve: VelocityCurve): number {
  if (curve === 'full') return 127;
  const x = Math.max(0, Math.min(1, velocity127 / 127));
  if (curve === 'soft') return Math.max(1, Math.round(Math.pow(x, 0.62) * 127));
  if (curve === 'hard') return Math.max(1, Math.round(Math.pow(x, 1.6) * 127));
  return Math.max(1, Math.round(x * 127));
}

export function parseMidiPacket(data: Uint8Array): ParsedMidiMessage {
  const status = data[0] ?? 0;
  const hi = status & 0xf0;
  const channel = (status & 0x0f) + 1;
  const data1 = data[1] ?? 0;
  const data2 = data[2] ?? 0;

  if (hi === 0x90 && data2 > 0) {
    return { channel, command: 'noteon', data1, data2, raw: data };
  }
  if (hi === 0x80 || (hi === 0x90 && data2 === 0)) {
    return { channel, command: 'noteoff', data1, data2, raw: data };
  }
  if (hi === 0xb0) {
    return { channel, command: 'cc', data1, data2, raw: data };
  }
  if (hi === 0xe0) {
    return { channel, command: 'pitchbend', data1, data2, raw: data };
  }
  if (hi === 0xd0) {
    return { channel, command: 'aftertouch', data1, data2, raw: data };
  }
  if (hi === 0xc0) {
    return { channel, command: 'program', data1, data2, raw: data };
  }
  return { channel, command: 'other', data1, data2, raw: data };
}

let logSeq = 1;

export function formatMidiLogEntry(msg: ParsedMidiMessage, direction: 'IN' | 'OUT' = 'IN'): MidiEventLogEntry {
  const now = new Date();
  const time = `${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}.${String(now.getMilliseconds()).padStart(3, '0')}`;
  const raw = Array.from(msg.raw)
    .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
    .join(' ');

  let type = 'INNY';
  let detail = `${msg.data1} / ${msg.data2}`;
  switch (msg.command) {
    case 'noteon':
      type = 'NOTE ON';
      detail = `${midiNoteToName(msg.data1)} (#${msg.data1}) · vel ${msg.data2}`;
      break;
    case 'noteoff':
      type = 'NOTE OFF';
      detail = `${midiNoteToName(msg.data1)} (#${msg.data1})`;
      break;
    case 'cc':
      type = 'CC';
      detail = `CC ${msg.data1} · wart. ${msg.data2}`;
      break;
    case 'pitchbend': {
      const val14 = ((msg.data2 << 7) | msg.data1) - 8192;
      type = 'PITCH';
      detail = `${val14 >= 0 ? '+' : ''}${val14}`;
      break;
    }
    case 'aftertouch':
      type = 'AFTERTCH';
      detail = `Nacisk ${msg.data1}`;
      break;
    case 'program':
      type = 'PROGRAM';
      detail = `Program #${msg.data1 + 1}`;
      break;
  }

  return {
    id: logSeq++,
    time,
    direction,
    channel: msg.channel,
    type,
    detail,
    raw,
  };
}

export class MidiController {
  private access: MIDIAccess | null = null;
  private activeInput: MIDIInput | null = null;
  private onMessageCb: ((msg: ParsedMidiMessage) => void) | null = null;
  private onDevicesCb: ((inputs: MidiDeviceInfo[], outputs: MidiDeviceInfo[]) => void) | null = null;

  public static isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  }

  public setCallbacks(
    onMessage: (msg: ParsedMidiMessage) => void,
    onDevices: (inputs: MidiDeviceInfo[], outputs: MidiDeviceInfo[]) => void
  ): void {
    this.onMessageCb = onMessage;
    this.onDevicesCb = onDevices;
  }

  public async connect(): Promise<{
    supported: boolean;
    granted: boolean;
    inputs: MidiDeviceInfo[];
    outputs: MidiDeviceInfo[];
    error?: string;
  }> {
    if (!MidiController.isSupported()) {
      return {
        supported: false,
        granted: false,
        inputs: [],
        outputs: [],
        error: 'Twoja przeglądarka nie obsługuje Web MIDI API. Użyj Google Chrome, Edge lub Opera.',
      };
    }

    try {
      const access = await navigator.requestMIDIAccess({ sysex: false });
      this.access = access;
      access.onstatechange = () => {
        const list = this.listDevices();
        this.onDevicesCb?.(list.inputs, list.outputs);
      };
      const list = this.listDevices();
      this.onDevicesCb?.(list.inputs, list.outputs);
      return { supported: true, granted: true, ...list };
    } catch (err) {
      return {
        supported: true,
        granted: false,
        inputs: [],
        outputs: [],
        error:
          err instanceof Error
            ? `Brak dostępu do Web MIDI (${err.message}). Sprawdź uprawnienia przeglądarki lub otwórz aplikację w nowej karcie.`
            : 'Odmowa dostępu do urządzeń MIDI.',
      };
    }
  }

  public listDevices(): { inputs: MidiDeviceInfo[]; outputs: MidiDeviceInfo[] } {
    const inputs: MidiDeviceInfo[] = [];
    const outputs: MidiDeviceInfo[] = [];
    if (!this.access) return { inputs, outputs };

    this.access.inputs.forEach((input) => {
      const name = input.name || 'Nieznane wejście MIDI';
      inputs.push({
        id: input.id,
        name,
        manufacturer: input.manufacturer || '',
        state: input.state,
        isAkaiMpk: isAkaiDeviceName(name),
      });
    });

    this.access.outputs.forEach((output) => {
      const name = output.name || 'Nieznane wyjście MIDI';
      outputs.push({
        id: output.id,
        name,
        manufacturer: output.manufacturer || '',
        state: output.state,
        isAkaiMpk: isAkaiDeviceName(name),
      });
    });

    return { inputs, outputs };
  }

  public selectInput(deviceId: string): MidiDeviceInfo | null {
    if (this.activeInput) {
      this.activeInput.onmidimessage = null;
      this.activeInput = null;
    }
    if (!this.access || !deviceId) return null;

    const input = this.access.inputs.get(deviceId);
    if (!input) return null;

    input.onmidimessage = (ev: MIDIMessageEvent) => {
      if (!ev.data) return;
      // Ignore active sensing & clock floods in log
      const status = ev.data[0];
      if (status >= 0xf8) return;
      const parsed = parseMidiPacket(ev.data);
      this.onMessageCb?.(parsed);
    };
    this.activeInput = input;

    const name = input.name || 'Wejście MIDI';
    return {
      id: input.id,
      name,
      manufacturer: input.manufacturer || '',
      state: input.state,
      isAkaiMpk: isAkaiDeviceName(name),
    };
  }

  public disconnect(): void {
    if (this.activeInput) {
      this.activeInput.onmidimessage = null;
      this.activeInput = null;
    }
  }
}

export const midiController = new MidiController();
