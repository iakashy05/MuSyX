import { useState } from 'react';
import { Alert } from 'react-native';
import Pencil from 'lucide-react-native/icons/pencil';
import Pin from 'lucide-react-native/icons/pin';
import PinOff from 'lucide-react-native/icons/pin-off';
import Play from 'lucide-react-native/icons/play';
import Shuffle from 'lucide-react-native/icons/shuffle';
import Trash2 from 'lucide-react-native/icons/trash';
import { useAudioLibrary } from '@/features/library/AudioLibraryContext';
import { resolveTrackIds } from '@/features/library/librarySelectors';
import { usePlayer } from '@/features/playback/PlayerContext';
import { ActionSheet, type SheetAction } from '@/shared/ui/ActionSheet';
import type { PlaylistSelection } from '@/shell/routes';
import { CreatePlaylistModal } from './CreatePlaylistModal';
import { usePlaylists } from './PlaylistsContext';

export function PlaylistOptions({ target, onClose, onDelete }: {
  target: PlaylistSelection | null;
  onClose: () => void;
  onDelete: (id: string) => void;
}) {
  const { visibleById, folders } = useAudioLibrary();
  const { playCollection } = usePlayer();
  const { playlists, pinnedFolders, togglePin, renamePlaylist, deletePlaylist } = usePlaylists();
  const [renameId, setRenameId] = useState<string | null>(null);
  const renameTarget = playlists.find((playlist) => playlist.id === renameId);

  if (renameTarget) {
    return <CreatePlaylistModal visible initialName={renameTarget.name}
      onClose={() => setRenameId(null)} onCreate={(name) => renamePlaylist(renameTarget.id, name)} />;
  }

  if (!target) return null;
  const playlist = target.kind === 'playlist' ? playlists.find(({ id }) => id === target.id) : undefined;
  const folder = target.kind === 'folder' ? folders.find(({ id }) => id === target.id) : undefined;
  if (!playlist && !folder) return null;

  const songs = playlist ? resolveTrackIds(playlist.trackIds, visibleById) : folder?.tracks ?? [];
  const pinned = playlist ? !!playlist.pinned : pinnedFolders.has(target.id);
  const actions: SheetAction[] = songs.length ? [
    { label: 'Play all', icon: Play, onPress: () => void playCollection(songs) },
    { label: 'Shuffle', icon: Shuffle, onPress: () => void playCollection(songs, true) },
  ] : [];
  actions.push({
    label: pinned ? 'Unpin' : 'Pin to top',
    icon: pinned ? PinOff : Pin,
    onPress: () => { void togglePin(target).catch(() => {}); },
  });
  if (playlist) {
    actions.push({ label: 'Rename playlist', icon: Pencil, onPress: () => setRenameId(playlist.id) });
    actions.push({
      label: 'Delete playlist', icon: Trash2, destructive: true, onPress: () => {
        Alert.alert('Delete Playlist', 'Are you sure you want to delete "' + playlist.name + '"?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: async () => {
            try {
              await deletePlaylist(playlist.id);
              onDelete(playlist.id);
            } catch {
              // The playlist provider reports save errors.
            }
          } },
        ]);
      },
    });
  }

  return <ActionSheet title={playlist?.name ?? folder?.label ?? ''} actions={actions} onClose={onClose} />;
}
