import React, { useCallback, useRef, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Pressable,
  Image,
} from 'react-native';
import { Shuffle } from 'lucide-react-native';
import { useAudioLibrary, usePlayer } from '@/hooks';
import {
  TrackListItem,
  PermissionCard,
  EmptyLibraryCard,
  SortBar,
} from '@/components/library';
import { Track } from '@/types';
import { theme } from '@/theme';

const ITEM_HEIGHT = 68;

const getItemLayout = (_: any, index: number) => ({
  length: ITEM_HEIGHT,
  offset: ITEM_HEIGHT * index,
  index,
});

const keyExtractor = (item: Track) => item.id;

interface LibraryScreenProps {
  onSelectTrack?: (track: Track, queue?: Track[]) => void;
  currentTrackId?: string | null;
  isPlaying?: boolean;
  hasMiniPlayer?: boolean;
}

export function LibraryScreen({
  onSelectTrack,
  currentTrackId,
  isPlaying,
  hasMiniPlayer = false,
}: LibraryScreenProps) {
  const { playTrack, toggleShuffle } = usePlayer();
  const {
    tracks,
    filteredTracks,
    loading,
    refreshing,
    error,
    permissionStatus,
    searchQuery,
    sortOption,
    sortDirection,
    setSearchQuery,
    setSortOption,
    toggleSortDirection,
    requestPermissionAndScan,
    rescan,
    openAppSettings,
  } = useAudioLibrary();

  const isPermissionGranted = permissionStatus?.granted === true;
  const canAskAgain = permissionStatus?.canAskAgain !== false;

  const filteredTracksRef = useRef(filteredTracks);
  useEffect(() => {
    filteredTracksRef.current = filteredTracks;
  }, [filteredTracks]);

  const handleTrackPress = useCallback(
    (track: Track) => {
      onSelectTrack?.(track, filteredTracksRef.current);
    },
    [onSelectTrack]
  );

  const renderItem = useCallback(
    ({ item }: { item: Track }) => (
      <TrackListItem
        track={item}
        isPlaying={currentTrackId === item.id && isPlaying}
        onPress={handleTrackPress}
      />
    ),
    [currentTrackId, isPlaying, handleTrackPress]
  );

  const handleShuffleAll = () => {
    if (filteredTracks.length === 0) return;
    const shuffled = [...filteredTracks].sort(() => Math.random() - 0.5);
    toggleShuffle();
    if (onSelectTrack) {
      onSelectTrack(shuffled[0], shuffled);
    } else {
      playTrack(shuffled[0], shuffled);
    }
  };

  const renderHeader = () => {
    if (!error) return null;
    return (
      <View style={styles.header}>
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={rescan} style={styles.errorRetry}>
            <Text style={styles.errorRetryText}>Retry</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  const renderEmptyComponent = () => {
    if (loading && !refreshing) {
      return (
        <View style={styles.loadingContainer}>
          <Image
            source={require('../../assets/logo.png')}
            style={styles.loadingLogo}
            resizeMode="contain"
          />
          <ActivityIndicator size="small" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading library...</Text>
        </View>
      );
    }

    if (!isPermissionGranted) {
      return (
        <PermissionCard
          canAskAgain={canAskAgain}
          onRequestPermission={requestPermissionAndScan}
          onOpenSettings={openAppSettings}
        />
      );
    }

    if (tracks.length === 0) {
      return <EmptyLibraryCard onRescan={rescan} />;
    }

    if (filteredTracks.length === 0 && searchQuery.trim().length > 0) {
      return (
        <EmptyLibraryCard
          onRescan={rescan}
          isSearching={true}
          onClearSearch={() => setSearchQuery('')}
        />
      );
    }

    return null;
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={isPermissionGranted ? filteredTracks : []}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        getItemLayout={getItemLayout}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmptyComponent}
        refreshControl={
          isPermissionGranted ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={rescan}
              tintColor={theme.colors.primary}
              colors={[theme.colors.primary]}
            />
          ) : undefined
        }
        contentContainerStyle={[
          styles.listContent,
          hasMiniPlayer && styles.listContentWithMiniPlayer,
        ]}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={15}
        maxToRenderPerBatch={15}
        windowSize={21}
        updateCellsBatchingPeriod={40}
        removeClippedSubviews={false}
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
    paddingBottom: 16,
    flexGrow: 1,
  },
  listContentWithMiniPlayer: {
    paddingBottom: 16,
  },
  header: {
    paddingTop: 8,
    paddingBottom: 4,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  shuffleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.full,
    paddingVertical: 7,
    paddingHorizontal: 14,
    gap: 6,
  },
  shuffleButtonPressed: {
    opacity: 0.8,
  },
  shuffleButtonText: {
    color: '#000000',
    fontSize: 12.5,
    fontWeight: '700',
  },
  trackCountText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.md,
    padding: 12,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  errorText: {
    color: theme.colors.danger,
    fontSize: 13,
    flex: 1,
  },
  errorRetry: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: theme.colors.surfaceSubtle,
    marginLeft: 10,
  },
  errorRetryText: {
    color: theme.colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
    gap: 12,
  },
  loadingLogo: {
    width: 64,
    height: 64,
    marginBottom: 8,
  },
  loadingText: {
    color: theme.colors.textSecondary,
    fontSize: 14,
  },
});
