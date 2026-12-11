import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAudioLibrary } from '@/features/library/AudioLibraryContext';
import { usePlaylists } from './PlaylistsContext';
import { resolveTrackIds, trackMatches } from '@/features/library/librarySelectors';
import { PlaylistBrowse } from './PlaylistBrowse';
import { PlaylistDetails } from './PlaylistDetails';
import type { PlaylistSelection } from '@/shell/routes';

interface PlaylistsScreenProps {
  currentTrackId?: string | null;
  onBack: () => void;
  hasMiniPlayer?: boolean;
  selection: PlaylistSelection | null;
  onSelect: (selection: PlaylistSelection | null) => void;
}

export function PlaylistsScreen({ currentTrackId, onBack, hasMiniPlayer = false, selection, onSelect }: PlaylistsScreenProps) {
  const { visibleById, folders } = useAudioLibrary();
  const { playlists } = usePlaylists();
  const [searchQuery, setSearchQuery] = useState('');
  const folder = selection?.kind === 'folder' ? folders.find(({ id }) => id === selection.id) : undefined;
  const playlist = selection?.kind === 'playlist' ? playlists.find(({ id }) => id === selection.id) : undefined;
  const allSongs = useMemo(() => folder?.tracks ?? (playlist ? resolveTrackIds(playlist.trackIds, visibleById) : []),
    [folder, playlist, visibleById]);
  const query = searchQuery.trim().toLowerCase();
  const songs = useMemo(() => playlist && query && !playlist.name.toLowerCase().includes(query)
    ? allSongs.filter((track) => trackMatches(track, query)) : allSongs, [playlist, query, allSongs]);
  const detail = selection && (folder || playlist);
  const title = folder?.label ?? playlist?.name ?? '';

  return (
    <View style={styles.screen}>
      <View style={detail ? styles.hidden : styles.screen}>
        <PlaylistBrowse searchQuery={searchQuery} setSearchQuery={setSearchQuery}
          onBack={onBack} onSelect={onSelect} hasMiniPlayer={hasMiniPlayer} />
      </View>
      {detail && <PlaylistDetails key={selection.kind + ':' + selection.id}
        title={title} playlist={playlist} songs={songs} allSongs={allSongs} query={query}
        currentTrackId={currentTrackId} onBack={() => onSelect(null)} />}
    </View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1 }, hidden: { display: 'none' } });
