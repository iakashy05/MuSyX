import React, { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { Heart } from 'lucide-react-native';
import { useAudioLibrary, useFavorites, usePlayer } from '@/hooks';
import { PlaylistDetailView } from '@/components/playlists';
import { EmptyState } from '@/components/ui';
import { Track } from '@/types';
import { theme } from '@/theme';

export function FavoritesScreen({ onSelectTrack, currentTrackId, onNavigateToLibrary }: {
  onSelectTrack?: (track: Track, queue?: Track[]) => void;
  currentTrackId?: string | null;
  onNavigateToLibrary: () => void;
}) {
  const { tracks } = useAudioLibrary();
  const { filterFavorites } = useFavorites();
  const { playTrack } = usePlayer();
  const favourites = useMemo(() => filterFavorites(tracks), [filterFavorites, tracks]);
  const selectTrack = onSelectTrack ?? playTrack;
  return (
    <PlaylistDetailView title="Favourites" tracks={favourites} currentTrackId={currentTrackId}
      marker={<Heart size={17} color={theme.colors.danger} fill={theme.colors.danger} />}
      subtitle={favourites.length + (favourites.length === 1 ? ' song saved' : ' songs saved')}
      onBack={onNavigateToLibrary}
      onSelectTrack={selectTrack}
      onPlayAll={() => { if (favourites.length) void selectTrack(favourites[0], favourites); }}
      onShuffleAll={() => { if (favourites.length) void playTrack(favourites[Math.floor(Math.random() * favourites.length)], favourites, true); }}
      emptyState={<EmptyState icon={<Heart size={32} color={theme.colors.danger} />}
        title="No favourites yet"
        action={{ label: 'Browse songs', onPress: onNavigateToLibrary }} style={styles.empty} />}
    />
  );
}

const styles = StyleSheet.create({
  empty: { margin: 24 },
});
