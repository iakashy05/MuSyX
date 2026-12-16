import { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo, useSyncExternalStore, ReactNode } from 'react';
import { AppState } from 'react-native';
import type { Track } from '@/shared/track';
import { useAudioLibrary } from '@/features/library/AudioLibraryContext';
import { useToast } from '@/shared/toast/ToastProvider';
import { storageService } from '@/shared/storageService';
import { nativePlaybackService } from './nativePlaybackService';
import type { PlaybackSnapshot, PlaybackProgress, QueueEntry, PlaybackCommand } from './nativePlaybackService';

import { migratePlayback, queueEntry } from './playbackMigration';
import { coalesceReads } from './playbackUpdates';

export type PlaybackMode = 'loop' | 'one' | 'shuffle';

export interface PlayerContextType {
  currentTrack: Track | null;
  currentEntryId?: string;
  isPlaying: boolean;
  isBuffering: boolean;
  isShuffle: boolean;
  playbackMode: PlaybackMode;
  entries: QueueEntry[];
  recent: Track[];
  error?: string;
  sleepRemaining: number;
  playTrack(track: Track, queue?: Track[], shuffle?: boolean, startIndex?: number): Promise<void>;
  playCollection(tracks: Track[], shuffle?: boolean): Promise<void>;
  playNext(track: Track): Promise<void>;
  addToQueue(track: Track): Promise<void>;
  addTracksToQueue(tracks: Track[]): Promise<void>;
  jumpToEntry(id: string): Promise<void>;
  removeEntry(id: string): Promise<void>;
  moveEntry(id: string, targetId: string): Promise<boolean>;
  clearUpcoming(): Promise<void>;
  clearHistory(): Promise<void>;
  reset(): Promise<void>;
  setSleepTimer(minutes: number): Promise<void>;
  togglePlayPause(): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  seekTo(seconds: number): Promise<void>;
  skipNext(): Promise<void>;
  skipPrevious(): Promise<void>;
  cyclePlaybackMode(): Promise<void>;
}

const PlayerContext = createContext<PlayerContextType | null>(null);
const emptySnapshot: PlaybackSnapshot = {
  entries: [], isPlaying: false, isBuffering: false, isShuffle: false, repeat: 0,
  initialized: false, sleepRemaining: 0, recent: [],
};
const emptyProgress: PlaybackProgress = { position: 0, duration: 0 };
let progress = emptyProgress;
const progressListeners = new Set<() => void>();
function setProgress(value: PlaybackProgress) {
  if (value.entryId === progress.entryId && value.position === progress.position && value.duration === progress.duration) return;
  progress = value;
  progressListeners.forEach((listener) => listener());
}

function subscribeProgress(listener: () => void) {
  progressListeners.add(listener);
  return () => { progressListeners.delete(listener); };
}

const ignoreProgress = () => () => {};

export function usePlaybackProgress(active = true) {
  return useSyncExternalStore(active ? subscribeProgress : ignoreProgress, () => active ? progress : emptyProgress, () => emptyProgress);
}

export function PlayerProvider({ children, onReset }: { children: ReactNode; onReset: () => void }) {
  const [snapshot, setSnapshot] = useState(emptySnapshot);
  const latestSnapshot = useRef(snapshot);
  const { run: report } = useToast();
  const { indexedById, scanStats } = useAudioLibrary();
  const pending = useRef<Promise<unknown>>(Promise.resolve());

  const run = useCallback((request: PlaybackCommand) => {
    const task = pending.current.then(async () => {
      const before = latestSnapshot.current;
      const after = await nativePlaybackService.command(request);
      latestSnapshot.current = after;
      setSnapshot(after);
      return { before, after };
    });
    pending.current = task.catch(() => {});
    return task;
  }, []);

  const command = useCallback(async (request: PlaybackCommand) => {
    await report('playback', () => run(request)).catch(() => {});
  }, [report, run]);

  const append = useCallback(async (tracks: Track[]) => {
    if (tracks.length === 0) return;
    const entries = tracks.map(queueEntry);
    await report('queue', () => run({ action: 'appendMany', entries }), ({ after }) => {
      const added = new Set(entries.map(({ id }) => id));
      const count = after.entries.filter(({ id }) => added.has(id)).length;
      return count ? { type: 'tracks', operation: 'added', destination: 'queue', count } : undefined;
    });
  }, [report, run]);

  useEffect(() => {
    if (!nativePlaybackService.available) return;
    let mounted = true;
    const update = coalesceReads(async () => {
      if (!mounted || AppState.currentState === 'background') return;
      await run({ action: 'snapshot' }).catch(console.warn);
    });
    const subscription = nativePlaybackService.subscribe(update);
    const initialize = pending.current.then(async () => {
      const next = await migratePlayback(() => mounted);
      if (mounted && next) {
        latestSnapshot.current = next;
        setSnapshot(next);
      }
    });
    pending.current = initialize.catch(console.warn);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void update();
      if (state === 'background') void run({ action: 'checkpoint' }).catch(console.warn).finally(() => {
        if (AppState.currentState === 'background') nativePlaybackService.disconnect();
      });
    });
    return () => {
      mounted = false;
      appState.remove();
      subscription?.remove();
    };
  }, [run]);

  // A seek or track change produces a fresh snapshot even while paused.
  useEffect(() => {
    if (!nativePlaybackService.available || !snapshot.currentId) {
      setProgress(emptyProgress);
      return;
    }
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      if (disposed || AppState.currentState !== 'active' || !progressListeners.size) return;
      try {
        const value = await nativePlaybackService.progress();
        if (!disposed && value) setProgress(value);
      } catch { /* Retry on the next playing tick or player update. */ }
      if (!disposed && snapshot.isPlaying) timer = setTimeout(poll, 300);
    };
    void poll();
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [snapshot]);

  useEffect(() => {
    if (!nativePlaybackService.available || !scanStats || !snapshot.initialized || !latestSnapshot.current.entries.length) return;
    const tracks = new Map<string, Track>();
    for (const { track } of latestSnapshot.current.entries) {
      const updated = indexedById.get(track.id);
      if (updated) tracks.set(updated.id, updated);
    }
    if (tracks.size) void run({ action: 'reconcile', tracks: [...tracks.values()] }).catch(console.warn);
  }, [indexedById, scanStats, snapshot.initialized, run]);

  const actions = useMemo(() => ({
    playTrack: (track: Track, queue: Track[] = [track], shuffle = false, startIndex?: number) => {
      const items = queue.length ? queue : [track];
      const entries = (items.some((item) => item.id === track.id) ? items : [track, ...items]).map(queueEntry);
      const requested = startIndex === undefined ? undefined : entries[startIndex];
      const currentId = requested?.track.id === track.id ? requested.id : entries.find((entry) => entry.track.id === track.id)?.id;
      return command({ action: 'set', entries, currentId, shuffle });
    },
    playNext: async (track: Track) => {
      const entry = queueEntry(track);
      await report('queue', () => run({ action: 'nextUp', entry }), ({ after }) =>
        after.entries.some(({ id }) => id === entry.id) ? { type: 'success', action: 'playNext' } : undefined).catch(() => {});
    },
    addToQueue: (track: Track) => append([track]).catch(() => {}),
    addTracksToQueue: append,
    jumpToEntry: (id: string) => command({ action: 'jump', id }),
    removeEntry: async (id: string) => {
      await report('queue', () => run({ action: 'remove', id }), ({ before, after }) =>
        before.entries.some((entry) => entry.id === id) && !after.entries.some((entry) => entry.id === id)
          ? { type: 'tracks', operation: 'removed', destination: 'queue', count: 1 } : undefined).catch(() => {});
    },
    moveEntry: async (id: string, targetId: string) => {
      const result = await report('queue', () => run({ action: 'move', id, targetId })).catch(() => null);
      return !!result && result.before.entries !== result.after.entries;
    },
    clearUpcoming: async () => {
      await report('queue', () => run({ action: 'clearUpcoming' }), ({ before, after }) =>
        before.entries.length > after.entries.length ? { type: 'success', action: 'queueCleared' } : undefined).catch(() => {});
    },
    clearHistory: async () => {
      await report('history', () => run({ action: 'clearHistory' }), { type: 'success', action: 'historyCleared' });
    },
    reset: () => report('reset', async () => {
      await run({ action: 'reset' });
      await storageService.clearPlaybackSession();
      onReset();
    }, { type: 'success', action: 'playbackReset' }),
    setSleepTimer: async (minutes: number) => {
      await report('timer', () => run({ action: 'sleep', minutes }), { type: 'timer', minutes }).catch(() => {});
    },
    togglePlayPause: () => command({ action: 'toggle' }),
    pause: () => command({ action: 'pause' }),
    resume: () => command({ action: 'resume' }),
    seekTo: (seconds: number) => command({ action: 'seek', positionMs: Math.round(seconds * 1000) }),
    skipNext: () => command({ action: 'next' }),
    skipPrevious: () => command({ action: 'previous' }),
    cyclePlaybackMode: () => command({ action: 'cycleMode' }),
  }), [append, command, onReset, report, run]);

  const playCollection = useCallback(async (tracks: Track[], shuffle = false) => {
    if (tracks.length === 0) return;
    const start = shuffle ? Math.floor(Math.random() * tracks.length) : 0;
    await actions.playTrack(tracks[start], tracks, shuffle, start);
  }, [actions]);

  const value = useMemo<PlayerContextType>(() => ({
    ...actions,
    playCollection,
    ...snapshot,
    currentEntryId: snapshot.currentId,
    currentTrack: snapshot.entries.find((entry) => entry.id === snapshot.currentId)?.track ?? null,
    playbackMode: snapshot.isShuffle ? 'shuffle' : snapshot.repeat === 1 ? 'one' : 'loop',
  }), [actions, playCollection, snapshot]);

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerContextType {
  const context = useContext(PlayerContext);
  if (!context) throw new Error('usePlayer must be used within a PlayerProvider');
  return context;
}
