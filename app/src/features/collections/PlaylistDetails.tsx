import { useState } from 'react';
import { Alert } from 'react-native';
import { Pencil, Play, Shuffle, Trash2 } from 'lucide-react-native';
import { usePlayer } from '@/features/playback/PlayerContext';
import { usePlaylists } from './PlaylistsContext';
import { useTrackActions } from '@/shell/TrackActionsContext';
import { ActionSheet, type SheetAction } from '@/shared/ui/ActionSheet';
import { CollectionTrackList } from './CollectionTrackList';
import { CreatePlaylistModal } from './CreatePlaylistModal';
import type { Playlist, Track } from '@/shared/track';

function formatTotalTime(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0 min';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return hours > 0 ? `${hours} hr ${minutes} min` : `${minutes} min`;
}

export function PlaylistDetails({ title, songs, allSongs, playlist, query, currentTrackId, onBack }: {
  title: string;
  songs: Track[];
  allSongs: Track[];
  playlist?: Playlist;
  query: string;
  currentTrackId?: string | null;
  onBack: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const { playCollection } = usePlayer();
  const { deletePlaylist, renamePlaylist, removeTrackFromPlaylist, moveTrack } = usePlaylists();
  const { openMenu } = useTrackActions();

  const menuActions: SheetAction[] = allSongs.length ? [
    { label: 'Play all', icon: Play, onPress: () => void playCollection(allSongs) },
    { label: 'Shuffle', icon: Shuffle, onPress: () => void playCollection(allSongs, true) },
  ] : [];
  if (playlist) {
    menuActions.push({ label: 'Rename playlist', icon: Pencil, onPress: () => setRenameOpen(true) });
    menuActions.push({
      label: 'Delete playlist', icon: Trash2, destructive: true, onPress: () => {
        Alert.alert('Delete Playlist', 'Are you sure you want to delete "' + playlist.name + '"?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: async () => {
            try {
              await deletePlaylist(playlist.id);
              onBack();
            } catch {
              // The playlist provider reports save errors.
            }
          } },
        ]);
      },
    });
  }

  const subtitle = songs.length + (songs.length === 1 ? ' song' : ' songs')
    + ' · ' + formatTotalTime(songs.reduce((total, song) => total + (song.duration || 0), 0));
  return (
    <>
      <CollectionTrackList title={title} tracks={songs} subtitle={subtitle} currentTrackId={currentTrackId}
        onBack={onBack} onOpenOptions={() => setMenuOpen(true)}
        onOpenTrackMenu={playlist ? (track) => {
          const index = songs.findIndex(({ id }) => id === track.id);
          const above = query ? undefined : songs[index - 1];
          const below = query ? undefined : songs[index + 1];
          openMenu(track, {
            onRemoveFromPlaylist: () => { void removeTrackFromPlaylist(playlist.id, track.id).catch(() => {}); },
            onMoveUp: above ? () => { void moveTrack(playlist.id, track.id, above.id).catch(() => {}); } : undefined,
            onMoveDown: below ? () => { void moveTrack(playlist.id, track.id, below.id).catch(() => {}); } : undefined,
          });
        } : undefined}
      />
      {menuOpen && <ActionSheet title={title} actions={menuActions} onClose={() => setMenuOpen(false)} />}
      {playlist && renameOpen && <CreatePlaylistModal visible initialName={playlist.name}
        onClose={() => setRenameOpen(false)} onCreate={(name) => renamePlaylist(playlist.id, name)} />}
    </>
  );
}
