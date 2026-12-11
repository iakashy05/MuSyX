import { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo, useSyncExternalStore, ReactNode } from 'react';
import { Alert, AppState } from 'react-native';
import type { Track } from '@/shared/track';
import { useAudioLibrary } from '@/features/library/AudioLibraryContext';
import { storageService } from '@/shared/storageService';
import { nativePlaybackService } from './nativePlaybackService';
import type { PlaybackSnapshot, PlaybackProgress, QueueEntry, PlaybackCommand } from './nativePlaybackService';

import { migratePlayback, queueEntry } from './playbackMigration';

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
  playTrack(track: Track, queue?: Track[], shuffle?: boolean): Promise<void>;
  playCollection(tracks: Track[], shuffle?: boolean): Promise<void>;
  playNext(track: Track): Promise<void>;
  addToQueue(track: Track): Promise<void>;
  jumpToEntry(id: string): Promise<void>;
  removeEntry(id: string): Promise<void>;
  moveEntry(id: string, targetId: string): Promise<void>;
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
  latestSnapshot.current = snapshot;
  const { indexedById, scanStats } = useAudioLibrary();
  const pending = useRef<Promise<unknown>>(Promise.resolve());

  const run = useCallback((request: PlaybackCommand) => {
    const task = pending.current.then(async () => {
      const state = await nativePlaybackService.command(request);
      setSnapshot(state);
      return state;
    });
    pending.current = task.catch(() => {});
    return task;
  }, []);

  const perform = useCallback(async (request: PlaybackCommand) => {
    try {
      await run(request);
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : 'Playback command failed.';
      Alert.alert('MuSyX playback', message);
      throw failure;
    }
  }, [run]);

  const command = useCallback(async (request: PlaybackCommand) => {
    try { await perform(request); } catch { /* The player reports command errors. */ }
  }, [perform]);

  useEffect(() => {
    if (!nativePlaybackService.available) return;
    let mounted = true;
    let reading = false;
    const update = () => {
      if (reading || !mounted || AppState.currentState === 'background') return;
      reading = true;
      run({ action: 'snapshot' }).catch(console.warn).finally(() => { reading = false; });
    };
    const subscription = nativePlaybackService.subscribe(update);
    const initialize = pending.current.then(async () => {
      const next = await migratePlayback(() => mounted);
      if (mounted && next) setSnapshot(next);
    });
    pending.current = initialize.catch(console.warn);
    let readingProgress = false;
    let lastProgressRead = 0;
    const readProgress = async (force = false) => {
      if (!mounted || readingProgress || AppState.currentState !== 'active' || !progressListeners.size) return;
      if (!force && !latestSnapshot.current.isPlaying && Date.now() - lastProgressRead < 1_000) return;
      readingProgress = true;
      lastProgressRead = Date.now();
      try {
        const value = await nativePlaybackService.progress();
        if (mounted && value) setProgress(value);
      } catch { /* The connection is retried on the next foreground update. */ }
      finally { readingProgress = false; }
    };
    const timer = setInterval(() => void readProgress(), 300);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') { update(); void readProgress(true); }
      if (state === 'background') void run({ action: 'checkpoint' }).catch(console.warn).finally(() => {
        if (AppState.currentState === 'background') nativePlaybackService.disconnect();
      });
    });
    return () => {
      mounted = false;
      clearInterval(timer);
      appState.remove();
      subscription?.remove();
    };
  }, [run]);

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
    playTrack: (track: Track, queue: Track[] = [track], shuffle = false) => {
      const items = queue.length ? queue : [track];
      const entries = (items.some((item) => item.id === track.id) ? items : [track, ...items]).map(queueEntry);
      const currentId = entries.find((entry) => entry.track.id === track.id)?.id;
      return command({ action: 'set', entries, currentId, shuffle });
    },
    playNext: (track: Track) => command({ action: 'nextUp', entry: queueEntry(track) }),
    addToQueue: (track: Track) => command({ action: 'append', entry: queueEntry(track) }),
    jumpToEntry: (id: string) => command({ action: 'jump', id }),
    removeEntry: (id: string) => command({ action: 'remove', id }),
    moveEntry: (id: string, targetId: string) => command({ action: 'move', id, targetId }),
    clearUpcoming: () => command({ action: 'clearUpcoming' }),
    clearHistory: () => perform({ action: 'clearHistory' }),
    reset: async () => {
      await perform({ action: 'reset' });
      await storageService.clearPlaybackSession();
      onReset();
    },
    setSleepTimer: (minutes: number) => command({ action: 'sleep', minutes }),
    togglePlayPause: () => command({ action: 'toggle' }),
    pause: () => command({ action: 'pause' }),
    resume: () => command({ action: 'resume' }),
    seekTo: (seconds: number) => command({ action: 'seek', positionMs: Math.round(seconds * 1000) }),
    skipNext: () => command({ action: 'next' }),
    skipPrevious: () => command({ action: 'previous' }),
    cyclePlaybackMode: () => command({ action: 'cycleMode' }),
  }), [command, onReset, perform]);

  const playCollection = useCallback(async (tracks: Track[], shuffle = false) => {
    if (tracks.length === 0) return;
    const start = shuffle ? Math.floor(Math.random() * tracks.length) : 0;
    await actions.playTrack(tracks[start], tracks, shuffle);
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
