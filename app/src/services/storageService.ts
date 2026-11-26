import AsyncStorage from '@react-native-async-storage/async-storage';
import { LibrarySettings, PlaybackSession, Playlist, Track, TrackMetadata } from '@/types';

const STORAGE_KEYS = {
  FAVORITES: '@musyx_favorite_track_ids',
  PLAYLISTS: '@musyx_custom_playlists',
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

  async toggleFavoriteId(id: string): Promise<string[]> {
    const current = await this.getFavoriteIds();
    const set = new Set(current);
    if (set.has(id)) {
      set.delete(id);
    } else {
      set.add(id);
    }
    const updated = Array.from(set);
    await this.saveFavoriteIds(updated);
    return updated;
  }

  // --- Playback Session Persistence ---

  async getPlaybackSession(): Promise<PlaybackSession | null> {
    return this.getItem<PlaybackSession | null>(STORAGE_KEYS.SESSION, null);
  }

  async savePlaybackSession(session: PlaybackSession): Promise<void> {
    return this.setItem<PlaybackSession>(STORAGE_KEYS.SESSION, session);
  }

  async clearPlaybackSession(): Promise<void> {
    return this.removeItem(STORAGE_KEYS.SESSION);
  }

  // --- Recently Played Persistence ---

  async getRecentlyPlayed(): Promise<Track[]> {
    return this.getItem<Track[]>(STORAGE_KEYS.RECENTLY_PLAYED, []);
  }

  async addToRecentlyPlayed(track: Track): Promise<Track[]> {
    const current = await this.getRecentlyPlayed();
    // Prepend and deduplicate by track ID, keeping max 20 tracks
    const filtered = current.filter((t) => t.id !== track.id);
    const updated = [track, ...filtered].slice(0, 20);
    await this.setItem<Track[]>(STORAGE_KEYS.RECENTLY_PLAYED, updated);
    return updated;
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

  async saveCachedTracks(tracks: Track[]): Promise<void> {
    return this.setItem<Track[]>(STORAGE_KEYS.LIBRARY_TRACKS, tracks);
  }
}

export const storageService = new StorageService();
