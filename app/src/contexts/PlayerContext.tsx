import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  ReactNode,
} from 'react';
import { Platform, ToastAndroid } from 'react-native';
import { Track, PlaybackSession } from '@/types';
import { playerService, PlaybackStatus, storageService } from '@/services';

export type RepeatMode = 'off' | 'all' | 'one';

export interface PlayerContextType {
  currentTrack: Track | null;
  isPlaying: boolean;
  isBuffering: boolean;
  position: number;
  duration: number;
  queue: Track[];
  queueIndex: number;
  repeatMode: RepeatMode;
  isShuffle: boolean;
  isModalVisible: boolean;

  playTrack: (track: Track, newQueue?: Track[]) => Promise<void>;
  playNext: (track: Track) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  seekTo: (seconds: number) => Promise<void>;
  skipNext: () => Promise<void>;
  skipPrevious: () => Promise<void>;
  toggleRepeat: () => void;
  toggleShuffle: () => void;
  cyclePlaybackMode: () => void;
  openModal: () => void;
  closeModal: () => void;
}

const PlayerContext = createContext<PlayerContextType | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [queue, setQueue] = useState<Track[]>([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [isShuffle, setIsShuffle] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);

  // Maintain refs for callbacks to avoid stale closures
  const currentTrackRef = useRef<Track | null>(null);
  const queueRef = useRef<Track[]>([]);
  const queueIndexRef = useRef(-1);
  const repeatModeRef = useRef<RepeatMode>('all');
  const isShuffleRef = useRef(false);
  const isPlayingRef = useRef(false);
  const positionRef = useRef(0);
  const isAudioLoadedRef = useRef(false);
  const lastSessionSaveRef = useRef(0);

  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  useEffect(() => {
    queueIndexRef.current = queueIndex;
  }, [queueIndex]);

  useEffect(() => {
    repeatModeRef.current = repeatMode;
  }, [repeatMode]);

  useEffect(() => {
    isShuffleRef.current = isShuffle;
  }, [isShuffle]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    positionRef.current = position;
  }, [position]);

  // Helper to persist the current playback session snapshot
  const saveSession = useCallback((overrides?: Partial<PlaybackSession>) => {
    const track = overrides?.track ?? currentTrackRef.current;
    if (!track) return;

    const session: PlaybackSession = {
      track,
      queue: overrides?.queue ?? queueRef.current,
      queueIndex: overrides?.queueIndex ?? queueIndexRef.current,
      position: overrides?.position ?? positionRef.current,
      repeatMode: overrides?.repeatMode ?? repeatModeRef.current,
      isShuffle: overrides?.isShuffle ?? isShuffleRef.current,
      savedAt: Date.now(),
    };
    storageService.savePlaybackSession(session);
  }, []);

  // Restore persisted session on mount
  useEffect(() => {
    let isMounted = true;
    async function restorePersistedSession() {
      try {
        const session = await storageService.getPlaybackSession();
        if (!isMounted || !session || !session.track) return;

        // Only restore if user has not already started playing a track
        if (!currentTrackRef.current) {
          setCurrentTrack(session.track);
          currentTrackRef.current = session.track;

          const restoredQueue =
            session.queue && session.queue.length > 0 ? session.queue : [session.track];
          setQueue(restoredQueue);
          queueRef.current = restoredQueue;

          const restoredIndex =
            session.queueIndex >= 0 && session.queueIndex < restoredQueue.length
              ? session.queueIndex
              : 0;
          setQueueIndex(restoredIndex);
          queueIndexRef.current = restoredIndex;

          const pos = Math.max(0, session.position || 0);
          setPosition(pos);
          positionRef.current = pos;

          setDuration(session.track.duration || 0);

          if (session.repeatMode) {
            setRepeatMode(session.repeatMode);
            repeatModeRef.current = session.repeatMode;
          }
          if (typeof session.isShuffle === 'boolean') {
            setIsShuffle(session.isShuffle);
            isShuffleRef.current = session.isShuffle;
          }
        }
      } catch (err) {
        console.warn('[MuSyX Player] Failed to restore playback session:', err);
      }
    }

    restorePersistedSession();
    return () => {
      isMounted = false;
    };
  }, []);

  // Internal helper to start playing a track
  const executePlayTrack = useCallback(
    async (track: Track, index: number) => {
      try {
        setCurrentTrack(track);
        currentTrackRef.current = track;
        setQueueIndex(index);
        queueIndexRef.current = index;
        setPosition(0);
        positionRef.current = 0;
        setDuration(track.duration || 0);
        setIsPlaying(true);
        isAudioLoadedRef.current = true;
        await playerService.playTrack(track);
        saveSession({ track, queueIndex: index, position: 0 });
        storageService.addToRecentlyPlayed(track).catch(() => {});
      } catch (err) {
        console.error('[MuSyX Player] Failed to play track:', err);
        setIsPlaying(false);
        isAudioLoadedRef.current = false;
      }
    },
    [saveSession]
  );

  const skipNext = useCallback(async () => {
    const currentQ = queueRef.current;
    const curIdx = queueIndexRef.current;
    const repMode = repeatModeRef.current;
    const shuffle = isShuffleRef.current;

    if (currentQ.length === 0) return;

    if (repMode === 'one' && currentTrackRef.current) {
      // Repeat same track from start
      await playerService.seekTo(0);
      await playerService.resume();
      setPosition(0);
      setIsPlaying(true);
      return;
    }

    if (shuffle && currentQ.length > 1) {
      let nextIdx = curIdx;
      // Pick random distinct index
      let attempts = 0;
      while (nextIdx === curIdx && attempts < 10) {
        nextIdx = Math.floor(Math.random() * currentQ.length);
        attempts++;
      }
      await executePlayTrack(currentQ[nextIdx], nextIdx);
      return;
    }

    const nextIndex = curIdx + 1;
    if (nextIndex < currentQ.length) {
      await executePlayTrack(currentQ[nextIndex], nextIndex);
    } else if (repMode === 'all') {
      // Wrap back to beginning
      await executePlayTrack(currentQ[0], 0);
    } else {
      // End of playlist
      await playerService.stop();
      setIsPlaying(false);
      setPosition(0);
    }
  }, [executePlayTrack]);

  const skipPrevious = useCallback(async () => {
    const currentQ = queueRef.current;
    const curIdx = queueIndexRef.current;
    const repMode = repeatModeRef.current;

    if (currentQ.length === 0) return;

    // If played more than 3 seconds, replay the current song (standard music player UX)
    if (position > 3) {
      await playerService.seekTo(0);
      setPosition(0);
      return;
    }

    const prevIndex = curIdx - 1;
    if (prevIndex >= 0) {
      await executePlayTrack(currentQ[prevIndex], prevIndex);
    } else if (repMode === 'all') {
      // Wrap to last song
      const lastIndex = currentQ.length - 1;
      await executePlayTrack(currentQ[lastIndex], lastIndex);
    } else {
      // Restart current song
      await playerService.seekTo(0);
      setPosition(0);
    }
  }, [executePlayTrack, position]);

  // Subscribe to audio player status updates
  useEffect(() => {
    playerService.initialize();

    const unsubscribe = playerService.subscribe((status: PlaybackStatus) => {
      setPosition(status.position);
      positionRef.current = status.position;
      if (status.duration > 0) {
        setDuration(status.duration);
      }
      setIsPlaying(status.isPlaying);
      setIsBuffering(status.isBuffering);

      // Periodic session position persistence (every 10s while playing)
      if (
        status.isPlaying &&
        currentTrackRef.current &&
        Date.now() - lastSessionSaveRef.current > 10000
      ) {
        lastSessionSaveRef.current = Date.now();
        saveSession({ position: status.position });
      }

      // Auto-advance on track completion
      if (status.didJustFinish) {
        skipNext();
      }
    });

    return () => {
      unsubscribe();
    };
  }, [skipNext, saveSession]);

  const playTrack = useCallback(
    async (track: Track, newQueue?: Track[]) => {
      let targetQueue = newQueue || queueRef.current;

      // If newQueue wasn't provided and current queue is empty, make a single-track queue
      if (targetQueue.length === 0) {
        targetQueue = [track];
      }

      setQueue(targetQueue);
      queueRef.current = targetQueue;

      const foundIndex = targetQueue.findIndex((t) => t.id === track.id);
      const indexToSet = foundIndex !== -1 ? foundIndex : 0;

      await executePlayTrack(track, indexToSet);
    },
    [executePlayTrack]
  );

  const playNext = useCallback(
    async (track: Track) => {
      const curQ = [...queueRef.current];
      const curIdx = queueIndexRef.current;

      if (curQ.length === 0 || curIdx === -1 || !currentTrackRef.current) {
        await playTrack(track);
        return;
      }

      // Splice track directly after the current playing track
      curQ.splice(curIdx + 1, 0, track);
      setQueue(curQ);
      queueRef.current = curQ;
      saveSession({ queue: curQ });

      if (Platform.OS === 'android') {
        ToastAndroid.show(`Playing next: ${track.title}`, ToastAndroid.SHORT);
      }
    },
    [playTrack, saveSession]
  );

  const pause = useCallback(async () => {
    await playerService.pause();
    setIsPlaying(false);
    saveSession({ position: positionRef.current });
  }, [saveSession]);

  const resume = useCallback(async () => {
    try {
      if (!isAudioLoadedRef.current && currentTrackRef.current) {
        await playerService.playTrack(currentTrackRef.current);
        isAudioLoadedRef.current = true;
        if (positionRef.current > 0) {
          await playerService.seekTo(positionRef.current);
        }
        setIsPlaying(true);
      } else if (currentTrackRef.current) {
        await playerService.resume();
        setIsPlaying(true);
      }
    } catch (err) {
      console.error('[MuSyX Player] Failed to resume track:', err);
      setIsPlaying(false);
    }
  }, []);

  const togglePlayPause = useCallback(async () => {
    if (isPlayingRef.current) {
      await pause();
    } else {
      if (currentTrackRef.current) {
        await resume();
      } else if (queueRef.current.length > 0) {
        // Start playing the first track in queue
        await executePlayTrack(queueRef.current[0], 0);
      }
    }
  }, [pause, resume, executePlayTrack]);

  const seekTo = useCallback(
    async (seconds: number) => {
      setPosition(seconds);
      positionRef.current = seconds;
      if (isAudioLoadedRef.current) {
        await playerService.seekTo(seconds);
      }
      saveSession({ position: seconds });
    },
    [saveSession]
  );

  const toggleRepeat = useCallback(() => {
    setRepeatMode((prev) => {
      const next: RepeatMode = prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off';
      repeatModeRef.current = next;
      saveSession({ repeatMode: next });
      return next;
    });
  }, [saveSession]);

  const toggleShuffle = useCallback(() => {
    setIsShuffle((prev) => {
      const next = !prev;
      isShuffleRef.current = next;
      saveSession({ isShuffle: next });
      return next;
    });
  }, [saveSession]);

  const cyclePlaybackMode = useCallback(() => {
    if (isShuffleRef.current) {
      // shuffle -> normal
      setIsShuffle(false);
      isShuffleRef.current = false;
      setRepeatMode('all');
      repeatModeRef.current = 'all';
      saveSession({ isShuffle: false, repeatMode: 'all' });
      if (Platform.OS === 'android') {
        ToastAndroid.show('Normal', ToastAndroid.SHORT);
      }
    } else if (repeatModeRef.current === 'all') {
      // normal -> loop 1 (repeat one)
      setIsShuffle(false);
      isShuffleRef.current = false;
      setRepeatMode('one');
      repeatModeRef.current = 'one';
      saveSession({ isShuffle: false, repeatMode: 'one' });
      if (Platform.OS === 'android') {
        ToastAndroid.show('Loop 1', ToastAndroid.SHORT);
      }
    } else {
      // loop 1 / other -> shuffle
      setIsShuffle(true);
      isShuffleRef.current = true;
      setRepeatMode('all');
      repeatModeRef.current = 'all';
      saveSession({ isShuffle: true, repeatMode: 'all' });
      if (Platform.OS === 'android') {
        ToastAndroid.show('Shuffle', ToastAndroid.SHORT);
      }
    }
  }, [saveSession]);

  const openModal = useCallback(() => {
    setIsModalVisible(true);
  }, []);

  const closeModal = useCallback(() => {
    setIsModalVisible(false);
  }, []);

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        isPlaying,
        isBuffering,
        position,
        duration,
        queue,
        queueIndex,
        repeatMode,
        isShuffle,
        isModalVisible,
        playTrack,
        playNext,
        togglePlayPause,
        pause,
        resume,
        seekTo,
        skipNext,
        skipPrevious,
        toggleRepeat,
        toggleShuffle,
        cyclePlaybackMode,
        openModal,
        closeModal,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerContextType {
  const context = useContext(PlayerContext);
  if (!context) {
    throw new Error('usePlayer must be used within a PlayerProvider');
  }
  return context;
}
