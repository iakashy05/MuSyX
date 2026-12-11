import { usePlaylists } from './PlaylistsContext';
import { useTrackActions } from '@/shell/TrackActionsContext';
import { CollectionTrackList } from './CollectionTrackList';
import type { PlaylistSong } from './playlistSongs';
import type { Playlist, Track } from '@/shared/track';

function formatTotalTime(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0 min';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return hours > 0 ? `${hours} hr ${minutes} min` : `${minutes} min`;
}

export function PlaylistDetails({ title, songs, playlist, playlistSongs, query, currentTrackId, onBack, onOpenOptions }: {
  title: string;
  songs: Track[];
  playlist?: Playlist;
  playlistSongs: PlaylistSong[];
  query: string;
  currentTrackId?: string | null;
  onBack: () => void;
  onOpenOptions: () => void;
}) {
  const { removeTrackFromPlaylist, moveTrack } = usePlaylists();
  const { openMenu } = useTrackActions();

  const subtitle = songs.length + (songs.length === 1 ? ' song' : ' songs')
    + ' · ' + formatTotalTime(songs.reduce((total, song) => total + (song.duration || 0), 0));
  return (
    <>
      <CollectionTrackList title={title} tracks={songs} subtitle={subtitle} currentTrackId={currentTrackId}
        onBack={onBack} onOpenOptions={onOpenOptions}
        onOpenTrackMenu={playlist ? (track, index) => {
          const { position } = playlistSongs[index];
          const above = query ? undefined : playlistSongs[index - 1];
          const below = query ? undefined : playlistSongs[index + 1];
          openMenu(track, {
            onRemoveFromPlaylist: () => { void removeTrackFromPlaylist(playlist, position).catch(() => {}); },
            onMoveUp: above ? () => { void moveTrack(playlist, position, above.position).catch(() => {}); } : undefined,
            onMoveDown: below ? () => { void moveTrack(playlist, position, below.position).catch(() => {}); } : undefined,
          });
        } : undefined}
      />
    </>
  );
}
