import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { Alert } from 'react-native';
import { storageService } from '@/services';
import type { Playlist } from '@/types';

export interface PlaylistsContextType {
  playlists: Playlist[];
  playlistsCount: number;
  isLoading: boolean;
  createPlaylist(name: string, description?: string, trackIds?: string[]): Promise<Playlist>;
  deletePlaylist(playlistId: string): Promise<void>;
  renamePlaylist(playlistId: string, name: string): Promise<void>;
  addTrackToPlaylist(playlistId: string, trackId: string): Promise<boolean>;
  removeTrackFromPlaylist(playlistId: string, trackId: string): Promise<void>;
  moveTrack(playlistId: string, trackId: string, targetId: string): Promise<void>;
  toggleTrackInPlaylist(playlistId: string, trackId: string): Promise<boolean>;
  isTrackInPlaylist(playlistId: string, trackId: string): boolean;
  getPlaylist(playlistId: string): Playlist | undefined;
  refreshPlaylists(): Promise<void>;
}

const PlaylistsContext = createContext<PlaylistsContextType | null>(null);

export function PlaylistsProvider({ children }: { children: ReactNode }) {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [isLoading, setLoading] = useState(true);
  const current = useRef<Playlist[]>([]);
  const pending = useRef<Promise<unknown>>(Promise.resolve());

  const refreshPlaylists = useCallback(() => {
    const task = pending.current.then(async () => {
      current.current = await storageService.getPlaylists();
      setPlaylists(current.current);
      setLoading(false);
    });
    pending.current = task.catch(console.warn);
    return task;
  }, []);

  useEffect(() => { void refreshPlaylists(); }, [refreshPlaylists]);

  const change = useCallback((update: (all: Playlist[]) => Playlist[]) => {
    const task = pending.current.then(async () => {
      const data = update(current.current);
      await storageService.savePlaylists(data);
      current.current = data;
      setPlaylists(data);
      return true;
    }).catch((failure) => {
      Alert.alert('Playlists', failure instanceof Error ? failure.message : 'Could not save the playlist.');
      return false;
    });
    pending.current = task;
    return task;
  }, []);

  const updatePlaylist = (id: string, update: (playlist: Playlist) => Playlist) =>
    change((all) => all.map((playlist) => playlist.id === id ? { ...update(playlist), updatedAt: Date.now() } : playlist));

  const getPlaylist = (id: string) => playlists.find((playlist) => playlist.id === id);

  const value: PlaylistsContextType = {
    playlists,
    playlistsCount: playlists.length,
    isLoading,
    refreshPlaylists,
    getPlaylist,
    isTrackInPlaylist: (id, trackId) => getPlaylist(id)?.trackIds.includes(trackId) ?? false,
    async createPlaylist(name, description, trackIds = []) {
      const now = Date.now();
      const playlist: Playlist = {
        id: `playlist-${now}-${Math.random().toString(36).slice(2, 9)}`,
        name: name.trim(), description: description?.trim(), trackIds: Array.from(new Set(trackIds)), createdAt: now, updatedAt: now,
      };
      const saved = playlist.name && await change((all) => [playlist, ...all]);
      if (!saved) throw new Error('Playlist could not be created.');
      return playlist;
    },
    async deletePlaylist(id) {
      await change((all) => all.filter((playlist) => playlist.id !== id));
    },
    async renamePlaylist(id, name) {
      const trimmed = name.trim();
      if (trimmed) await updatePlaylist(id, (playlist) => ({ ...playlist, name: trimmed }));
    },
    async addTrackToPlaylist(id, trackId) {
      let added = false;
      const saved = await updatePlaylist(id, (playlist) => {
        if (playlist.trackIds.includes(trackId)) return playlist;
        added = true;
        return { ...playlist, trackIds: [...playlist.trackIds, trackId] };
      });
      return saved && added;
    },
    async removeTrackFromPlaylist(id, trackId) {
      await updatePlaylist(id, (playlist) => ({ ...playlist, trackIds: playlist.trackIds.filter((track) => track !== trackId) }));
    },
    async moveTrack(id, trackId, targetId) {
      await updatePlaylist(id, (playlist) => {
        const trackIds = [...playlist.trackIds];
        const from = trackIds.indexOf(trackId);
        const to = trackIds.indexOf(targetId);
        if (from === -1 || to === -1) return playlist;
        trackIds.splice(from, 1);
        trackIds.splice(to, 0, trackId);
        return { ...playlist, trackIds };
      });
    },
    async toggleTrackInPlaylist(id, trackId) {
      let added = false;
      const saved = await updatePlaylist(id, (playlist) => {
        added = !playlist.trackIds.includes(trackId);
        return { ...playlist, trackIds: added ? [...playlist.trackIds, trackId] : playlist.trackIds.filter((item) => item !== trackId) };
      });
      return saved && added;
    },
  };

  return <PlaylistsContext.Provider value={value}>{children}</PlaylistsContext.Provider>;
}

export function usePlaylists(): PlaylistsContextType {
  const context = useContext(PlaylistsContext);
  if (!context) throw new Error('usePlaylists must be used within a PlaylistsProvider');
  return context;
}
