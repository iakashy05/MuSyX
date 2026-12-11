import { useCallback, useRef, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Pressable,
} from 'react-native';
import { useAudioLibrary } from './AudioLibraryContext';
import { usePlayer } from '@/features/playback/PlayerContext';
import { TrackListItem } from './TrackListItem';
import { PermissionCard } from './PermissionCard';
import { EmptyLibraryCard } from './EmptyLibraryCard';
import { useTrackActions } from '@/shell/TrackActionsContext';
import { Track } from '@/shared/track';
import { theme } from '@/shared/theme';

const ITEM_HEIGHT = 68;

const getItemLayout = (_: any, index: number) => ({
  length: ITEM_HEIGHT,
  offset: ITEM_HEIGHT * index,
  index,
});

const keyExtractor = (item: Track) => item.id;

interface LibraryTrackListProps {
  currentTrackId?: string | null;
  hasMiniPlayer?: boolean;
}

export function LibraryTrackList({
  currentTrackId,
  hasMiniPlayer = false,
}: LibraryTrackListProps) {
  const { playTrack } = usePlayer();
  const { openMenu } = useTrackActions();
  const {
    tracks,
    filteredTracks,
    loading,
    refreshing,
    error,
    permissionStatus,
    searchQuery,
    setSearchQuery,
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
      void playTrack(track, filteredTracksRef.current);
    },
    [playTrack]
  );

  const renderItem = useCallback(
    ({ item }: { item: Track }) => (
      <TrackListItem
        track={item}
        isCurrent={currentTrackId === item.id}
        onPress={handleTrackPress}
        onMorePress={openMenu}
      />
    ),
    [currentTrackId, handleTrackPress, openMenu]
  );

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
  loadingText: {
    color: theme.colors.textSecondary,
    fontSize: 14,
  },
});
