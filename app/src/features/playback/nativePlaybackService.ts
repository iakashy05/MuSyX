import { NativeEventEmitter, NativeModules } from 'react-native';
import type { Track } from '@/shared/track';

export interface QueueEntry {
  id: string;
  track: Track;
}

export interface PlaybackSnapshot {
  entries: QueueEntry[];
  currentId?: string;
  isPlaying: boolean;
  isBuffering: boolean;
  isShuffle: boolean;
  repeat: number;
  initialized: boolean;
  error?: string;
  sleepRemaining: number;
  recent: Track[];
}

export interface PlaybackProgress {
  entryId?: string;
  position: number;
  duration: number;
}

type EmptyAction = 'snapshot' | 'clearUpcoming' | 'clearHistory' | 'reset' | 'toggle' |
  'pause' | 'resume' | 'next' | 'previous' | 'cycleMode' | 'checkpoint';

export type PlaybackCommand =
  | { action: EmptyAction }
  | { action: 'set'; entries: QueueEntry[]; currentId?: string; shuffle?: boolean;
      positionMs?: number; repeat?: number; play?: boolean }
  | { action: 'nextUp' | 'append'; entry: QueueEntry }
  | { action: 'appendMany'; entries: QueueEntry[] }
  | { action: 'jump' | 'remove'; id: string }
  | { action: 'move'; id: string; targetId: string }
  | { action: 'sleep'; minutes: number }
  | { action: 'seek'; positionMs: number }
  | { action: 'migrateHistory'; recent: Track[] }
  | { action: 'reconcile'; tracks: Track[] };

const native = NativeModules.MuSyXPlayback as {
  command(payload: string): Promise<string>;
  progress(): Promise<PlaybackProgress>;
  disconnect(): void;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
} | undefined;
const emitter = native && new NativeEventEmitter(native);
let queueVersion = "";
let entries: QueueEntry[] = [];

export const nativePlaybackService = {
  available: !!native,
  async command(command: PlaybackCommand): Promise<PlaybackSnapshot> {
    if (!native) throw new Error('Playback requires the MuSyX Android build.');
    type Response = Omit<PlaybackSnapshot, "entries"> & { queueVersion: string; entries?: QueueEntry[] };
    const response = JSON.parse(await native.command(JSON.stringify({ ...command, queueVersion }))) as Response;
    if (response.entries) entries = response.entries;
    queueVersion = response.queueVersion;
    return { ...response, entries };
  },
  progress: () => native?.progress(),
  disconnect: () => native?.disconnect(),
  subscribe(listener: () => void) {
    return emitter?.addListener('musyxPlaybackChanged', listener);
  },
};
