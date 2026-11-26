import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo, useSyncExternalStore, ReactNode } from 'react';
import { Alert, AppState } from 'react-native';
import type { Track } from '@/types';
import { useAudioLibrary } from './AudioLibraryContext';
import { storageService } from '@/services';
import { nativePlaybackService } from '@/services/nativePlaybackService';
import type { PlaybackSnapshot, PlaybackProgress, QueueEntry } from '@/services/nativePlaybackService';

type PlaybackMode = 'loop' | 'one' | 'shuffle';

export interface PlayerContextType {
  currentTrack: Track | null;
  currentEntryId?: string;
  isPlaying: boolean;
  isBuffering: boolean;
  isShuffle: boolean;
  isModalVisible: boolean;
  playbackMode: PlaybackMode;
  entries: QueueEntry[];
  recent: Track[];
  error?: string;
  sleepRemaining: number;
  playTrack(track: Track, queue?: Track[], shuffle?: boolean): Promise<void>;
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
  openModal(): void;
  closeModal(): void;
}

const PlayerContext = createContext<PlayerContextType | null>(null);
const emptySnapshot: PlaybackSnapshot = {
  entries: [], isPlaying: false, isBuffering: false, isShuffle: false, repeat: 0,
  initialized: false, sleepRemaining: 0, recent: [],
};
const emptyProgress: PlaybackProgress = { position: 0, duration: 0 };
let progress = emptyProgress;
const progressListeners = new Set<() => void>();
let nextEntry = 0;

function queueEntry(track: Track): QueueEntry {
  const { artworkUri, isFavorite, ...metadata } = track;
  return { id: `queue-${Date.now()}-${++nextEntry}`, track: metadata };
}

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

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState(emptySnapshot);
  const latestSnapshot = useRef(snapshot);
  latestSnapshot.current = snapshot;
  const { indexedTracks, scanStats } = useAudioLibrary();
  const [isModalVisible, setModalVisible] = useState(false);
  const pending = useRef<Promise<unknown>>(Promise.resolve());

  const run = useCallback((action: string, fields?: Record<string, unknown>) => {
    const task = pending.current.then(async () => {
      const state = await nativePlaybackService.command(action, fields);
      setSnapshot(state);
      return state;
    });
    pending.current = task.catch(() => {});
    return task;
  }, []);

  const perform = useCallback(async (action: string, fields?: Record<string, unknown>) => {
    try {
      await run(action, fields);
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : 'Playback command failed.';
      Alert.alert('MuSyX playback', message);
      throw failure;
    }
  }, [run]);

  const command = useCallback(async (action: string, fields?: Record<string, unknown>) => {
    try { await perform(action, fields); } catch { /* The player reports command errors. */ }
  }, [perform]);

  useEffect(() => {
    if (!nativePlaybackService.available) return;
    let mounted = true;
    let reading = false;
    const update = () => {
      if (reading || !mounted || AppState.currentState === 'background') return;
      reading = true;
      run('snapshot').catch(console.warn).finally(() => { reading = false; });
    };
    const subscription = nativePlaybackService.subscribe(update);
    const initialize = pending.current.then(async () => {
      const state = await nativePlaybackService.command('snapshot');
      const legacy = state.initialized ? null : await storageService.getPlaybackSession();
      const recent = await storageService.getRecentlyPlayed();
      if (!mounted) return;
      if (legacy?.track) {
        const entries = (legacy.queue?.length ? legacy.queue : [legacy.track]).filter((track) => /^(file|content):/.test(track.uri)).map(queueEntry);
        const current = entries[legacy.queueIndex]?.track.id === legacy.track.id
          ? entries[legacy.queueIndex] : entries.find(({ track }) => track.id === legacy.track.id);
        if (entries.length) {
          await nativePlaybackService.command('set', {
            entries, currentId: current?.id, positionMs: Math.max(0, (legacy.position || 0) * 1000),
            shuffle: legacy.isShuffle, repeat: legacy.repeatMode === 'one' ? 1 : legacy.repeatMode === 'all' ? 2 : 0,
            play: false,
          });
        }
        await storageService.clearPlaybackSession();
      }
      const next = recent.length ? await nativePlaybackService.command('migrateHistory', { recent }) : await nativePlaybackService.command('snapshot');
      if (recent.length) await storageService.clearRecentlyPlayed();
      if (mounted) setSnapshot(next);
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
      if (state === 'background') void run('checkpoint').catch(console.warn).finally(() => {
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
    const index = new Map(indexedTracks.map((track) => [track.id, track]));
    const tracks = new Map<string, Track>();
    for (const { track } of latestSnapshot.current.entries) {
      const updated = index.get(track.id);
      if (updated) tracks.set(updated.id, updated);
    }
    if (tracks.size) void run("reconcile", { tracks: [...tracks.values()] }).catch(console.warn);
  }, [indexedTracks, scanStats, snapshot.initialized, run]);

  const actions = useMemo(() => ({
    playTrack: (track: Track, queue: Track[] = [track], shuffle = false) => {
      const items = queue.length ? queue : [track];
      const entries = (items.some((item) => item.id === track.id) ? items : [track, ...items]).map(queueEntry);
      const currentId = entries.find((entry) => entry.track.id === track.id)?.id;
      return command('set', { entries, currentId, shuffle });
    },
    playNext: (track: Track) => command('nextUp', { entry: queueEntry(track) }),
    addToQueue: (track: Track) => command('append', { entry: queueEntry(track) }),
    jumpToEntry: (id: string) => command('jump', { id }),
    removeEntry: (id: string) => command('remove', { id }),
    moveEntry: (id: string, targetId: string) => command('move', { id, beforeId: targetId }),
    clearUpcoming: () => command('clearUpcoming'),
    clearHistory: () => perform('clearHistory'),
    reset: async () => {
      await perform('reset');
      await storageService.clearPlaybackSession();
      setModalVisible(false);
    },
    setSleepTimer: (minutes: number) => command('sleep', { minutes }),
    togglePlayPause: () => command('toggle'),
    pause: () => command('pause'),
    resume: () => command('resume'),
    seekTo: (seconds: number) => command('seek', { positionMs: Math.round(seconds * 1000) }),
    skipNext: () => command('next'),
    skipPrevious: () => command('previous'),
    cyclePlaybackMode: () => command('cycleMode'),
    openModal: () => setModalVisible(true),
    closeModal: () => setModalVisible(false),
  }), [command, perform]);

  const value = useMemo<PlayerContextType>(() => ({
    ...actions,
    ...snapshot,
    currentEntryId: snapshot.currentId,
    currentTrack: snapshot.entries.find((entry) => entry.id === snapshot.currentId)?.track ?? null,
    playbackMode: snapshot.isShuffle ? 'shuffle' : snapshot.repeat === 1 ? 'one' : 'loop',
    isModalVisible,
  }), [actions, snapshot, isModalVisible]);

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerContextType {
  const context = useContext(PlayerContext);
  if (!context) throw new Error('usePlayer must be used within a PlayerProvider');
  return context;
}
