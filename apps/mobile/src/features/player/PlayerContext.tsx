import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  ReactNode,
} from 'react';
import { Track } from '../../types/track';
import { playerService, PlaybackStatus } from '../../services/playerService';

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
  togglePlayPause: () => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  seekTo: (seconds: number) => Promise<void>;
  skipNext: () => Promise<void>;
  skipPrevious: () => Promise<void>;
  toggleRepeat: () => void;
  toggleShuffle: () => void;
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

  // Internal helper to start playing a track
  const executePlayTrack = useCallback(async (track: Track, index: number) => {
    try {
      setCurrentTrack(track);
      setQueueIndex(index);
      setPosition(0);
      setDuration(track.duration || 0);
      setIsPlaying(true);
      await playerService.playTrack(track);
    } catch (err) {
      console.error('[MuSyX Player] Failed to play track:', err);
      setIsPlaying(false);
    }
  }, []);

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
      if (status.duration > 0) {
        setDuration(status.duration);
      }
      setIsPlaying(status.isPlaying);
      setIsBuffering(status.isBuffering);

      // Auto-advance on track completion
      if (status.didJustFinish) {
        skipNext();
      }
    });

    return () => {
      unsubscribe();
    };
  }, [skipNext]);

  const playTrack = useCallback(
    async (track: Track, newQueue?: Track[]) => {
      let targetQueue = newQueue || queueRef.current;

      // If newQueue wasn't provided and current queue is empty, make a single-track queue
      if (targetQueue.length === 0) {
        targetQueue = [track];
      }

      setQueue(targetQueue);

      const foundIndex = targetQueue.findIndex((t) => t.id === track.id);
      const indexToSet = foundIndex !== -1 ? foundIndex : 0;

      await executePlayTrack(track, indexToSet);
    },
    [executePlayTrack]
  );

  const togglePlayPause = useCallback(async () => {
    if (isPlayingRef.current) {
      await playerService.pause();
      setIsPlaying(false);
    } else {
      if (currentTrackRef.current) {
        await playerService.resume();
        setIsPlaying(true);
      } else if (queueRef.current.length > 0) {
        // Start playing the first track in queue
        await executePlayTrack(queueRef.current[0], 0);
      }
    }
  }, [executePlayTrack]);

  const pause = useCallback(async () => {
    await playerService.pause();
    setIsPlaying(false);
  }, []);

  const resume = useCallback(async () => {
    if (currentTrackRef.current) {
      await playerService.resume();
      setIsPlaying(true);
    }
  }, []);

  const seekTo = useCallback(async (seconds: number) => {
    setPosition(seconds);
    await playerService.seekTo(seconds);
  }, []);

  const toggleRepeat = useCallback(() => {
    setRepeatMode((prev) => {
      if (prev === 'off') return 'all';
      if (prev === 'all') return 'one';
      return 'off';
    });
  }, []);

  const toggleShuffle = useCallback(() => {
    setIsShuffle((prev) => !prev);
  }, []);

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
        togglePlayPause,
        pause,
        resume,
        seekTo,
        skipNext,
        skipPrevious,
        toggleRepeat,
        toggleShuffle,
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
