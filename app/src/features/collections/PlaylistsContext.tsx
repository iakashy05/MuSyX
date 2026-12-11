import { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { useToast } from '@/shared/toast/ToastProvider';
import type { ToastError, ToastEvent } from '@/shared/toast/toastModel';
import { storageService } from '@/shared/storageService';
import type { PlaylistSelection } from '@/shell/routes';
import type { Playlist } from '@/shared/track';

export interface PlaylistsContextType {
  playlists: Playlist[];
  pinnedFolders: ReadonlySet<string>;
  togglePin(selection: PlaylistSelection): Promise<void>;
  createPlaylist(name: string, options?: { trackIds?: string[]; source?: 'queue' }): Promise<Playlist>;
  deletePlaylist(playlistId: string): Promise<void>;
  renamePlaylist(playlistId: string, name: string): Promise<void>;
  removeTrackFromPlaylist(playlist: Playlist, position: number): Promise<void>;
  moveTrack(playlist: Playlist, from: number, to: number): Promise<void>;
  addTracksToPlaylist(playlistId: string, trackIds: string[]): Promise<void>;
  toggleTrackInPlaylist(playlistId: string, trackId: string): Promise<void>;
  isTrackInPlaylist(playlistId: string, trackId: string): boolean;
}

function membershipChange(before: Playlist, after: Playlist): ToastEvent {
  const difference = after.trackIds.length - before.trackIds.length;
  return {
    type: 'tracks', operation: difference < 0 ? 'removed' : 'added', destination: 'playlist',
    count: Math.abs(difference), playlistId: after.id, name: after.name,
  };
}

const PlaylistsContext = createContext<PlaylistsContextType | null>(null);

export function PlaylistsProvider({ children }: { children: ReactNode }) {
  const { run } = useToast();
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const current = useRef<Playlist[]>([]);
  const [pinnedFolders, setPinnedFolders] = useState<ReadonlySet<string>>(() => new Set());
  const folderPins = useRef<ReadonlySet<string>>(pinnedFolders);
  const pending = useRef<Promise<unknown>>(Promise.resolve());

  const refreshPlaylists = useCallback(() => {
    const task = pending.current.then(async () => {
      const [savedPlaylists, savedFolders] = await Promise.all([storageService.getPlaylists(), storageService.getPinnedFolders()]);
      current.current = savedPlaylists;
      folderPins.current = new Set(savedFolders);
      setPlaylists(savedPlaylists);
      setPinnedFolders(folderPins.current);
    });
    pending.current = task.catch(console.warn);
    return task;
  }, []);

  useEffect(() => { void refreshPlaylists(); }, [refreshPlaylists]);

  const write = useCallback((update: () => Promise<ToastEvent | undefined>, error: ToastError = 'playlist') => {
    const task = pending.current.then(async () => {
      await run(error, update, (event) => event);
    });
    pending.current = task.catch(() => {});
    return task;
  }, [run]);

  const persist = async (data: Playlist[]) => {
    await storageService.savePlaylists(data);
    current.current = data;
    setPlaylists(data);
  };

  const updatePlaylist = (
    id: string,
    update: (playlist: Playlist) => Playlist,
    feedback?: (before: Playlist, after: Playlist) => ToastEvent | undefined,
    error?: ToastError,
  ) => write(async () => {
    const before = current.current.find((playlist) => playlist.id === id);
    if (!before) throw new Error('This playlist no longer exists.');
    const after = update(before);
    if (before !== after) {
      await persist(current.current.map((playlist) => playlist.id === id ? { ...after, updatedAt: Date.now() } : playlist));
    }
    return feedback?.(before, after);
  }, error);

  const getPlaylist = (id: string) => playlists.find((playlist) => playlist.id === id);

  const value: PlaylistsContextType = {
    playlists,
    pinnedFolders,
    togglePin(selection) {
      if (selection.kind === 'playlist') {
        return updatePlaylist(selection.id, (playlist) => ({ ...playlist, pinned: !playlist.pinned }),
          (_, after) => ({ type: 'success', action: after.pinned ? 'pinned' : 'unpinned' }), 'pin');
      }
      return write(async () => {
        const next = new Set(folderPins.current);
        if (next.has(selection.id)) next.delete(selection.id);
        else next.add(selection.id);
        await storageService.savePinnedFolders([...next]);
        folderPins.current = next;
        setPinnedFolders(next);
        return { type: 'success', action: next.has(selection.id) ? 'pinned' : 'unpinned' };
      }, 'pin');
    },
    isTrackInPlaylist: (id, trackId) => getPlaylist(id)?.trackIds.includes(trackId) ?? false,
    async createPlaylist(name, { trackIds = [], source } = {}) {
      const now = Date.now();
      const playlist: Playlist = {
        id: `playlist-${now}-${Math.random().toString(36).slice(2, 9)}`,
        name: name.trim(), trackIds: [...trackIds], createdAt: now, updatedAt: now,
      };
      if (!playlist.name) throw new Error('A playlist name is required.');
      await write(async () => {
        await persist([playlist, ...current.current]);
        return source === 'queue'
          ? { type: 'playlist', action: 'savedQueue', name: playlist.name }
          : trackIds.length
            ? membershipChange({ ...playlist, trackIds: [] }, playlist)
            : { type: 'playlist', action: 'created', name: playlist.name };
      });
      return playlist;
    },
    async deletePlaylist(id) {
      await write(async () => {
        const playlist = current.current.find((item) => item.id === id);
        if (!playlist) return;
        await persist(current.current.filter((item) => item.id !== id));
        return { type: 'playlist', action: 'deleted', name: playlist.name };
      });
    },
    async renamePlaylist(id, name) {
      const trimmed = name.trim();
      if (trimmed) await updatePlaylist(id, (playlist) => playlist.name === trimmed ? playlist : { ...playlist, name: trimmed },
        (before, after) => before !== after ? { type: 'playlist', action: 'renamed', name: after.name } : undefined);
    },
    async removeTrackFromPlaylist(playlist, position) {
      await updatePlaylist(playlist.id, (current) => {
        if (current.trackIds !== playlist.trackIds) throw new Error('The playlist changed. Try again.');
        return { ...current, trackIds: current.trackIds.filter((_, index) => index !== position) };
      }, membershipChange);
    },
    async moveTrack(playlist, from, to) {
      await updatePlaylist(playlist.id, (current) => {
        if (current.trackIds !== playlist.trackIds) throw new Error('The playlist changed. Try again.');
        const trackIds = [...current.trackIds];
        trackIds.splice(to, 0, trackIds.splice(from, 1)[0]);
        return { ...current, trackIds };
      });
    },
    async addTracksToPlaylist(id, trackIds) {
      await updatePlaylist(id, (playlist) => {
        const existing = new Set(playlist.trackIds);
        const added = [...new Set(trackIds)].filter((trackId) => !existing.has(trackId));
        return added.length ? { ...playlist, trackIds: [...playlist.trackIds, ...added] } : playlist;
      }, membershipChange);
    },
    async toggleTrackInPlaylist(id, trackId) {
      await updatePlaylist(id, (playlist) => {
        const added = !playlist.trackIds.includes(trackId);
        return { ...playlist, trackIds: added ? [...playlist.trackIds, trackId] : playlist.trackIds.filter((item) => item !== trackId) };
      }, membershipChange);
    },
  };

  return <PlaylistsContext.Provider value={value}>{children}</PlaylistsContext.Provider>;
}

export function usePlaylists(): PlaylistsContextType {
  const context = useContext(PlaylistsContext);
  if (!context) throw new Error('usePlaylists must be used within a PlaylistsProvider');
  return context;
}
