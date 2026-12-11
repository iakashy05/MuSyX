import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAudioLibrary } from '@/features/library/AudioLibraryContext';
import { usePlaylists } from './PlaylistsContext';
import { trackMatches } from '@/features/library/librarySelectors';
import { PlaylistBrowse } from './PlaylistBrowse';
import { resolvePlaylistSongs } from './playlistSongs';
import { PlaylistOptions } from './PlaylistOptions';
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
  const [optionsTarget, setOptionsTarget] = useState<PlaylistSelection | null>(null);
  const folder = selection?.kind === 'folder' ? folders.find(({ id }) => id === selection.id) : undefined;
  const playlist = selection?.kind === 'playlist' ? playlists.find(({ id }) => id === selection.id) : undefined;
  const playlistSongs = useMemo(() => playlist ? resolvePlaylistSongs(playlist.trackIds, visibleById) : [],
    [playlist, visibleById]);
  const allSongs = useMemo(() => folder?.tracks ?? playlistSongs.map(({ track }) => track), [folder, playlistSongs]);
  const query = searchQuery.trim().toLowerCase();
  const filteredPlaylistSongs = useMemo(() => playlist && query && !playlist.name.toLowerCase().includes(query)
    ? playlistSongs.filter(({ track }) => trackMatches(track, query)) : playlistSongs, [playlist, query, playlistSongs]);
  const songs = useMemo(() => filteredPlaylistSongs === playlistSongs
    ? allSongs : filteredPlaylistSongs.map(({ track }) => track), [allSongs, filteredPlaylistSongs, playlistSongs]);
  const detail = selection && (folder || playlist);
  const title = folder?.label ?? playlist?.name ?? '';

  return (
    <View style={styles.screen}>
      <View style={detail ? styles.hidden : styles.screen}>
        <PlaylistBrowse searchQuery={searchQuery} setSearchQuery={setSearchQuery}
          onBack={onBack} onSelect={onSelect} onOpenOptions={setOptionsTarget} hasMiniPlayer={hasMiniPlayer} />
      </View>
      {detail && <PlaylistDetails key={selection.kind + ':' + selection.id}
        title={title} onOpenOptions={() => setOptionsTarget(selection)}
        playlist={playlist} songs={songs} query={query} playlistSongs={filteredPlaylistSongs}
        currentTrackId={currentTrackId} onBack={() => onSelect(null)} />}
      <PlaylistOptions target={optionsTarget} onClose={() => setOptionsTarget(null)}
        onDelete={(id) => { if (selection?.kind === 'playlist' && selection.id === id) onSelect(null); }} />
    </View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1 }, hidden: { display: 'none' } });
