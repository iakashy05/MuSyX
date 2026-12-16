import { useCallback, useRef, useEffect, useState, useMemo } from 'react';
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
import { trackRows, type TrackRow } from './trackRows';
import { useTrackSelection } from './useTrackSelection';
import { TrackSelectionBar } from './TrackSelectionBar';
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

const keyExtractor = (item: TrackRow) => item.key;

interface LibraryTrackListProps {
  currentTrackId?: string | null;
  songLocation: { trackId: string } | null;
  active: boolean;
  hasMiniPlayer?: boolean;
}

export function LibraryTrackList({
  currentTrackId,
  songLocation,
  active,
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

  const rows = useMemo(() => trackRows(filteredTracks), [filteredTracks]);
  const selection = useTrackSelection(rows, active && isPermissionGranted);
  const { clear, isSelecting, selected, toggle } = selection;
  useEffect(() => { if (songLocation) clear(); }, [clear, songLocation]);

  const list = useRef<FlatList<TrackRow>>(null);
  const handledLocation = useRef<typeof songLocation>(null);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [headerHeight, setHeaderHeight] = useState(0);

  useEffect(() => {
    if (!active || !songLocation || handledLocation.current === songLocation || !isPermissionGranted || !viewportHeight) return;
    const index = filteredTracks.findIndex((track) => track.id === songLocation.trackId);
    if (index === -1) return;
    const frame = requestAnimationFrame(() => {
      if (!list.current) return;
      const offset = headerHeight + index * ITEM_HEIGHT - (viewportHeight - ITEM_HEIGHT) / 2;
      list.current.scrollToOffset({ offset: Math.max(0, offset), animated: false });
      handledLocation.current = songLocation;
    });
    return () => cancelAnimationFrame(frame);
  }, [active, filteredTracks, headerHeight, isPermissionGranted, songLocation, viewportHeight]);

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

  const handleMorePress = useCallback((track: Track) => openMenu(track), [openMenu]);

  const renderItem = useCallback(
    ({ item, index }: { item: TrackRow; index: number }) => (
      <TrackListItem
        track={item.track}
        isCurrent={currentTrackId === item.track.id}
        selected={isSelecting ? selected.has(item.key) : undefined}
        rowKey={item.key}
        index={index}
        onToggle={toggle}
        onPress={handleTrackPress}
        onMorePress={handleMorePress}
      />
    ),
    [currentTrackId, handleTrackPress, isSelecting, handleMorePress, selected, toggle]
  );

  useEffect(() => { if (!error) setHeaderHeight(0); }, [error]);

  const renderHeader = () => {
    if (!error) return null;
    return (
      <View style={styles.header} onLayout={({ nativeEvent }) => setHeaderHeight(nativeEvent.layout.height)}>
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
      {isSelecting && <TrackSelectionBar selection={selection} />}
      <FlatList
        ref={list}
        onLayout={({ nativeEvent }) => setViewportHeight(nativeEvent.layout.height)}
        data={isPermissionGranted ? rows : []}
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
        initialNumToRender={12}
        maxToRenderPerBatch={8}
        windowSize={7}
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
