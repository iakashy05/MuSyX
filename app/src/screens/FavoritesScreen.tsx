import React, { useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  Pressable,
  TextInput,
} from 'react-native';
import { Heart, Play, Shuffle, Music, Search } from 'lucide-react-native';
import { useAudioLibrary, useFavorites, usePlayer } from '@/hooks';
import { TrackListItem } from '@/components/library';
import { Track } from '@/types';
import { theme } from '@/theme';

interface FavoritesScreenProps {
  onSelectTrack?: (track: Track, queue?: Track[]) => void;
  currentTrackId?: string | null;
  isPlaying?: boolean;
  hasMiniPlayer?: boolean;
  onNavigateToLibrary?: () => void;
}

export function FavoritesScreen({
  onSelectTrack,
  currentTrackId,
  isPlaying,
  hasMiniPlayer = false,
  onNavigateToLibrary,
}: FavoritesScreenProps) {
  const { tracks } = useAudioLibrary();
  const { filterFavorites } = useFavorites();
  const { playTrack } = usePlayer();

  const [searchQuery, setSearchQuery] = useState('');

  // Get all favorited tracks from current library
  const favoriteTracks = useMemo(() => {
    return filterFavorites(tracks);
  }, [tracks, filterFavorites]);

  // Filtered by local search query
  const displayedTracks = useMemo(() => {
    if (!searchQuery.trim()) return favoriteTracks;
    const q = searchQuery.toLowerCase().trim();
    return favoriteTracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q)
    );
  }, [favoriteTracks, searchQuery]);

  const handlePlayAll = () => {
    if (displayedTracks.length === 0) return;
    if (onSelectTrack) {
      onSelectTrack(displayedTracks[0], displayedTracks);
    } else {
      playTrack(displayedTracks[0], displayedTracks);
    }
  };

  const handleShuffleAll = () => {
    if (displayedTracks.length) void playTrack(displayedTracks[Math.floor(Math.random() * displayedTracks.length)], displayedTracks, true);
  };

  const renderHeader = () => {
    return (
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.subtitle}>
              {favoriteTracks.length} {favoriteTracks.length === 1 ? 'song' : 'songs'} saved
            </Text>
          </View>
        </View>

        {/* Hero Actions Row (Play All & Shuffle All) */}
        {favoriteTracks.length > 0 && (
          <View style={styles.heroActionsRow}>
            <Pressable
              style={({ pressed }) => [styles.playAllButton, pressed && styles.buttonPressed]}
              onPress={handlePlayAll}
              accessibilityRole="button"
              accessibilityLabel="Play all favorites"
            >
              <Play size={16} color="#000000" fill="#000000" />
              <Text style={styles.playAllText}>Play All</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.shuffleButton, pressed && styles.buttonPressed]}
              onPress={handleShuffleAll}
              accessibilityRole="button"
              accessibilityLabel="Shuffle all favorites"
            >
              <Shuffle size={16} color={theme.colors.textPrimary} />
              <Text style={styles.shuffleText}>Shuffle</Text>
            </Pressable>
          </View>
        )}

        {/* Search bar inside favorites (if more than 4 songs) */}
        {(favoriteTracks.length > 4 || !!searchQuery) && (
          <View style={styles.searchContainer}>
            <Search size={16} color={theme.colors.textMuted} />
            <TextInput style={styles.searchPlaceholder} value={searchQuery} onChangeText={setSearchQuery}
              placeholder="Search favourites" placeholderTextColor={theme.colors.textMuted}
              accessibilityLabel="Search favourites" autoCorrect={false} />
          </View>
        )}
      </View>
    );
  };

  const renderEmptyComponent = () => {
    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIconContainer}>
          <Heart size={44} color={theme.colors.primary} />
        </View>
        <Text style={styles.emptyTitle}>{searchQuery.trim() ? "No matches" : "No favourites yet"}</Text>
        {!searchQuery.trim() && <Text style={styles.emptyDescription}>
          Tap the heart icon on any song in your library or the now playing screen to build your collection.
        </Text>}
        {!searchQuery.trim() && onNavigateToLibrary && (
          <Pressable
            style={({ pressed }) => [styles.exploreButton, pressed && styles.buttonPressed]}
            onPress={onNavigateToLibrary}
            accessibilityRole="button"
            accessibilityLabel="Explore Library"
          >
            <Music size={16} color="#000000" />
            <Text style={styles.exploreButtonText}>Explore Library</Text>
          </Pressable>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={displayedTracks}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TrackListItem
            track={item}
            isPlaying={currentTrackId === item.id && isPlaying}
            onPress={(track) => onSelectTrack?.(track, displayedTracks)}
          />
        )}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmptyComponent}
        contentContainerStyle={[
          styles.listContent,
          hasMiniPlayer && styles.listContentWithMiniPlayer,
        ]}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={15}
        maxToRenderPerBatch={20}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  listContent: {
    paddingBottom: 24,
  },
  listContentWithMiniPlayer: {
    paddingBottom: 16,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  badgeText: {
    color: theme.colors.primary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  heroActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  playAllButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.full,
    paddingVertical: 12,
    gap: 8,
  },
  playAllText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '700',
  },
  shuffleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.full,
    paddingVertical: 12,
    gap: 8,
  },
  shuffleText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  buttonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginTop: 4,
  },
  searchPlaceholder: {
    color: theme.colors.textMuted,
    fontSize: 13,
    flex: 1,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingVertical: 60,
  },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    color: theme.colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyDescription: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  exploreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: theme.borderRadius.full,
    gap: 8,
  },
  exploreButtonText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '700',
  },
});
