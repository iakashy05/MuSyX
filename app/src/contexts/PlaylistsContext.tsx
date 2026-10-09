import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import { storageService } from '@/services';
import { Playlist } from '@/types';

export interface PlaylistsContextType {
  playlists: Playlist[];
  playlistsCount: number;
  isLoading: boolean;
  createPlaylist: (name: string, description?: string) => Promise<Playlist>;
  deletePlaylist: (playlistId: string) => Promise<void>;
  renamePlaylist: (playlistId: string, newName: string) => Promise<void>;
  addTrackToPlaylist: (playlistId: string, trackId: string) => Promise<boolean>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  toggleTrackInPlaylist: (playlistId: string, trackId: string) => Promise<boolean>;
  isTrackInPlaylist: (playlistId: string, trackId: string) => boolean;
  getPlaylist: (playlistId: string) => Playlist | undefined;
  refreshPlaylists: () => Promise<void>;
}

const PlaylistsContext = createContext<PlaylistsContextType | null>(null);

export function PlaylistsProvider({ children }: { children: ReactNode }) {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refreshPlaylists = useCallback(async () => {
    try {
      const data = await storageService.getPlaylists();
      setPlaylists(data || []);
    } catch (err) {
      console.warn('[MuSyX Playlists] Failed to load playlists:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshPlaylists();
  }, [refreshPlaylists]);

  const createPlaylist = useCallback(
    async (name: string, description?: string): Promise<Playlist> => {
      const trimmed = name.trim();
      const newPlaylist: Playlist = {
        id: `playlist-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        name: trimmed,
        description: description?.trim() || undefined,
        trackIds: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      const updated = [newPlaylist, ...playlists];
      setPlaylists(updated);
      await storageService.savePlaylists(updated);
      return newPlaylist;
    },
    [playlists]
  );

  const deletePlaylist = useCallback(
    async (playlistId: string): Promise<void> => {
      const updated = playlists.filter((p) => p.id !== playlistId);
      setPlaylists(updated);
      await storageService.savePlaylists(updated);
    },
    [playlists]
  );

  const renamePlaylist = useCallback(
    async (playlistId: string, newName: string): Promise<void> => {
      const trimmed = newName.trim();
      if (!trimmed) return;
      const updated = playlists.map((p) => {
        if (p.id === playlistId) {
          return {
            ...p,
            name: trimmed,
            updatedAt: Date.now(),
          };
        }
        return p;
      });
      setPlaylists(updated);
      await storageService.savePlaylists(updated);
    },
    [playlists]
  );

  const addTrackToPlaylist = useCallback(
    async (playlistId: string, trackId: string): Promise<boolean> => {
      let added = false;
      const updated = playlists.map((p) => {
        if (p.id === playlistId) {
          if (!p.trackIds.includes(trackId)) {
            added = true;
            return {
              ...p,
              trackIds: [...p.trackIds, trackId],
              updatedAt: Date.now(),
            };
          }
        }
        return p;
      });

      if (added) {
        setPlaylists(updated);
        await storageService.savePlaylists(updated);
      }
      return added;
    },
    [playlists]
  );

  const removeTrackFromPlaylist = useCallback(
    async (playlistId: string, trackId: string): Promise<void> => {
      const updated = playlists.map((p) => {
        if (p.id === playlistId) {
          return {
            ...p,
            trackIds: p.trackIds.filter((id) => id !== trackId),
            updatedAt: Date.now(),
          };
        }
        return p;
      });
      setPlaylists(updated);
      await storageService.savePlaylists(updated);
    },
    [playlists]
  );

  const toggleTrackInPlaylist = useCallback(
    async (playlistId: string, trackId: string): Promise<boolean> => {
      let isNowIn = false;
      const updated = playlists.map((p) => {
        if (p.id === playlistId) {
          const exists = p.trackIds.includes(trackId);
          isNowIn = !exists;
          return {
            ...p,
            trackIds: exists
              ? p.trackIds.filter((id) => id !== trackId)
              : [...p.trackIds, trackId],
            updatedAt: Date.now(),
          };
        }
        return p;
      });

      setPlaylists(updated);
      await storageService.savePlaylists(updated);
      return isNowIn;
    },
    [playlists]
  );

  const isTrackInPlaylist = useCallback(
    (playlistId: string, trackId: string): boolean => {
      const p = playlists.find((pl) => pl.id === playlistId);
      return p ? p.trackIds.includes(trackId) : false;
    },
    [playlists]
  );

  const getPlaylist = useCallback(
    (playlistId: string): Playlist | undefined => {
      return playlists.find((p) => p.id === playlistId);
    },
    [playlists]
  );

  return (
    <PlaylistsContext.Provider
      value={{
        playlists,
        playlistsCount: playlists.length,
        isLoading,
        createPlaylist,
        deletePlaylist,
        renamePlaylist,
        addTrackToPlaylist,
        removeTrackFromPlaylist,
        toggleTrackInPlaylist,
        isTrackInPlaylist,
        getPlaylist,
        refreshPlaylists,
      }}
    >
      {children}
    </PlaylistsContext.Provider>
  );
}

export function usePlaylists(): PlaylistsContextType {
  const context = useContext(PlaylistsContext);
  if (!context) {
    throw new Error('usePlaylists must be used within a PlaylistsProvider');
  }
  return context;
}
