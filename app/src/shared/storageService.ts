import AsyncStorage from '@react-native-async-storage/async-storage';
import { LibrarySettings, PlaybackSession, Playlist, Track, TrackMetadata } from '@/shared/track';

const STORAGE_KEYS = {
  FAVORITES: '@musyx_favorite_track_ids',
  PLAYLISTS: '@musyx_custom_playlists',
  PINNED_FOLDERS: '@musyx_pinned_device_folders',
  SESSION: '@musyx_playback_session',
  RECENTLY_PLAYED: '@musyx_recently_played_tracks',
  SETTINGS: '@musyx_user_settings',
  LIBRARY_TRACKS: '@musyx_cached_library_tracks',
} as const;

export class StorageService {
  /**
   * Generic get helper with fallback.
   */
  async getItem<T>(key: string, defaultValue: T): Promise<T> {
    try {
      const data = await AsyncStorage.getItem(key);
      if (data !== null) {
        return JSON.parse(data) as T;
      }
      return defaultValue;
    } catch (err) {
      console.warn(`[MuSyX Storage] Error reading key "${key}":`, err);
      return defaultValue;
    }
  }

  /**
   * Generic set helper with JSON serialization.
   */
  async setItem<T>(key: string, value: T): Promise<void> {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      throw new Error("Could not save local MuSyX data.", { cause: err });
    }
  }

  /**
   * Generic remove helper.
   */
  async removeItem(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key);
    } catch (err) {
      throw new Error("Could not remove local MuSyX data.", { cause: err });
    }
  }

  // --- Favorites Persistence ---

  async getFavoriteIds(): Promise<string[]> {
    return this.getItem<string[]>(STORAGE_KEYS.FAVORITES, []);
  }

  async saveFavoriteIds(ids: string[]): Promise<void> {
    return this.setItem<string[]>(STORAGE_KEYS.FAVORITES, ids);
  }

  // --- Playback Session Persistence ---

  async getPlaybackSession(): Promise<PlaybackSession | null> {
    return this.getItem<PlaybackSession | null>(STORAGE_KEYS.SESSION, null);
  }

  async clearPlaybackSession(): Promise<void> {
    return this.removeItem(STORAGE_KEYS.SESSION);
  }

  // --- Recently Played Persistence ---

  async getRecentlyPlayed(): Promise<Track[]> {
    return this.getItem<Track[]>(STORAGE_KEYS.RECENTLY_PLAYED, []);
  }

  async clearRecentlyPlayed(): Promise<void> {
    await this.removeItem(STORAGE_KEYS.RECENTLY_PLAYED);
  }

  async getLibrarySettings(): Promise<LibrarySettings | null> {
    return this.getItem<LibrarySettings | null>(STORAGE_KEYS.SETTINGS, null);
  }

  async saveLibrarySettings(settings: LibrarySettings): Promise<void> {
    await this.setItem(STORAGE_KEYS.SETTINGS, settings);
  }

  // --- Custom Playlists Persistence ---

  async getPlaylists(): Promise<Playlist[]> {
    return this.getItem<Playlist[]>(STORAGE_KEYS.PLAYLISTS, []);
  }

  async savePlaylists(playlists: Playlist[]): Promise<void> {
    return this.setItem<Playlist[]>(STORAGE_KEYS.PLAYLISTS, playlists);
  }

  async getPinnedFolders(): Promise<string[]> {
    const saved = await this.getItem<unknown>(STORAGE_KEYS.PINNED_FOLDERS, []);
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : [];
  }

  async savePinnedFolders(ids: string[]): Promise<void> {
    await this.setItem(STORAGE_KEYS.PINNED_FOLDERS, ids);
  }

  async getTrackMetadata() {
    return this.getItem<Record<string, TrackMetadata>>("@musyx_track_metadata", {});
  }

  async saveTrackMetadata(metadata: Record<string, TrackMetadata>) {
    await this.setItem("@musyx_track_metadata", metadata);
  }

  // --- Cached Library Tracks Persistence ---

  async getCachedTracks(): Promise<Track[]> {
    return this.getItem<Track[]>(STORAGE_KEYS.LIBRARY_TRACKS, []);
  }

}

export const storageService = new StorageService();
