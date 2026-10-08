import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import {
  createAudioPlayer,
  setAudioModeAsync,
  requestNotificationPermissionsAsync,
  AudioPlayer,
  AudioStatus,
} from 'expo-audio';
import { Track } from '@/types';

const isExpoGo =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
  Constants.appOwnership === 'expo';

export interface PlaybackStatus {
  position: number; // in seconds
  duration: number; // in seconds
  isPlaying: boolean;
  isBuffering: boolean;
  isLoaded: boolean;
  didJustFinish: boolean;
  error?: string | null;
}

export type PlaybackStatusListener = (status: PlaybackStatus) => void;

export interface AudioDriver {
  initialize(): Promise<void>;
  playTrack(track: Track): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  seekTo(seconds: number): Promise<void>;
  stop(): Promise<void>;
  subscribe(listener: PlaybackStatusListener): () => void;
  release(): void;
}

class ExpoAudioDriver implements AudioDriver {
  private player: AudioPlayer | null = null;
  private currentTrack: Track | null = null;
  private listeners: Set<PlaybackStatusListener> = new Set();
  private statusSubscription: { remove: () => void } | null = null;
  private isInitialized = false;

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: 'doNotMix',
      });

      // Notification permissions for lock screen controls only in standalone/dev builds
      if (Platform.OS === 'android' && !isExpoGo) {
        try {
          await requestNotificationPermissionsAsync();
        } catch (notifErr) {
          console.warn('[MuSyX Player] Notification permission request error:', notifErr);
        }
      }

      this.isInitialized = true;
    } catch (err) {
      console.warn('[MuSyX Player] Failed to initialize audio mode:', err);
    }
  }

  private notifyListeners(status: PlaybackStatus) {
    for (const listener of this.listeners) {
      try {
        listener(status);
      } catch (e) {
        console.error('[MuSyX Player] Listener error:', e);
      }
    }
  }

  private attachPlayerListeners(player: AudioPlayer) {
    if (this.statusSubscription) {
      this.statusSubscription.remove();
      this.statusSubscription = null;
    }

    this.statusSubscription = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
      this.notifyListeners({
        position: status.currentTime || 0,
        duration: status.duration || 0,
        isPlaying: status.playing ?? false,
        isBuffering: status.isBuffering ?? false,
        isLoaded: status.isLoaded ?? false,
        didJustFinish: status.didJustFinish ?? false,
        error: status.error,
      });
    });
  }

  async playTrack(track: Track): Promise<void> {
    await this.initialize();
    this.currentTrack = track;

    try {
      if (!this.player) {
        this.player = createAudioPlayer({ uri: track.uri }, { updateInterval: 250 });
        this.attachPlayerListeners(this.player);
      } else {
        this.player.replace({ uri: track.uri });
      }

      // Lock screen foreground service is only available in development/standalone builds.
      // Calling this in Expo Go causes native binding errors since Expo Go's manifest
      // cannot declare custom foreground media services.
      if (!isExpoGo) {
        try {
          // expo-audio's native layer parses artworkUrl as a java.net.URL, which only supports
          // http, https, and file protocols. Android MediaStore content:// URIs will throw
          // java.net.MalformedURLException: unknown protocol: content.
          const isUrlSupported =
            track.artworkUri &&
            (track.artworkUri.startsWith('http://') ||
              track.artworkUri.startsWith('https://') ||
              track.artworkUri.startsWith('file://'));

          this.player.setActiveForLockScreen(
            true,
            {
              title: track.title,
              artist: track.artist,
              albumTitle: track.album || 'MuSyX',
              artworkUrl: isUrlSupported ? track.artworkUri : undefined,
            },
            {
              showSeekForward: true,
              showSeekBackward: true,
            }
          );
        } catch (lockErr) {
          console.warn('[MuSyX Player] Lock screen setup error:', lockErr);
        }
      }

      this.player.play();
    } catch (err) {
      console.error('[MuSyX Player] Error playing track:', err);
      throw err;
    }
  }

  async pause(): Promise<void> {
    if (this.player) {
      this.player.pause();
    }
  }

  async resume(): Promise<void> {
    if (this.player) {
      this.player.play();
    }
  }

  async seekTo(seconds: number): Promise<void> {
    if (this.player) {
      await this.player.seekTo(seconds);
    }
  }

  async stop(): Promise<void> {
    if (this.player) {
      this.player.pause();
      await this.player.seekTo(0);
    }
  }

  subscribe(listener: PlaybackStatusListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  release(): void {
    if (this.statusSubscription) {
      this.statusSubscription.remove();
      this.statusSubscription = null;
    }
    if (this.player) {
      try {
        if (!isExpoGo) {
          this.player.clearLockScreenControls();
        }
        this.player.remove();
      } catch {
        // player might already be cleaned up
      }
      this.player = null;
    }
    this.listeners.clear();
    this.currentTrack = null;
    this.isInitialized = false;
  }
}

// Export singleton driver instance.
// In the future, this can be swapped with TrackPlayerDriver without touching UI components.
export const playerService: AudioDriver = new ExpoAudioDriver();
