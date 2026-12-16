import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Heart from 'lucide-react-native/icons/heart';
import { useAudioLibrary } from '@/features/library/AudioLibraryContext';
import { useFavorites } from './FavoritesContext';
import { CollectionTrackList } from './CollectionTrackList';
import { EmptyState } from '@/shared/ui';
import { theme } from '@/shared/theme';

export function FavoritesScreen({ currentTrackId, onNavigateToLibrary }: {
  currentTrackId?: string | null;
  onNavigateToLibrary: () => void;
}) {
  const { tracks } = useAudioLibrary();
  const { filterFavorites } = useFavorites();
  const favourites = useMemo(() => filterFavorites(tracks), [filterFavorites, tracks]);
  return (
    <CollectionTrackList title="Favourites" tracks={favourites} currentTrackId={currentTrackId}
      marker={<Heart size={17} color={theme.colors.danger} fill={theme.colors.danger} />}
      subtitle={favourites.length + (favourites.length === 1 ? ' song saved' : ' songs saved')}
      onBack={onNavigateToLibrary}
      emptyState={<EmptyState icon={<Heart size={32} color={theme.colors.danger} />}
        title="No favourites yet"
        action={{ label: 'Browse songs', onPress: onNavigateToLibrary }} style={styles.empty} />}
    />
  );
}

const styles = StyleSheet.create({
  empty: { margin: 24 },
});
