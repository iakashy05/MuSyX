import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Pressable,
} from 'react-native';
import { RotateCw } from 'lucide-react-native';
import { useAudioLibrary } from '../features/library/useAudioLibrary';
import { TrackListItem } from '../components/TrackListItem';
import { PermissionCard } from '../components/PermissionCard';
import { EmptyLibraryCard } from '../components/EmptyLibraryCard';
import { SearchBar } from '../components/SearchBar';
import { SortBar } from '../components/SortBar';
import { Track } from '../types/track';
import { theme } from '../theme';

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
    scanStats,
    setSearchQuery,
    setSortOption,
    toggleSortDirection,
    requestPermissionAndScan,
    rescan,
    openAppSettings,
  } = useAudioLibrary();

  const isPermissionGranted = permissionStatus?.granted === true;
  const canAskAgain = permissionStatus?.canAskAgain !== false;

  const renderHeader = () => {
    return (
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <View style={styles.badgeRow}>
              <View style={styles.statusDot} />
              <Text style={styles.badgeText}>MuSyX • OFFLINE</Text>
            </View>
            <Text style={styles.title}>Your Library</Text>
          </View>

          {isPermissionGranted && (
            <Pressable
              style={({ pressed }) => [styles.rescanButton, pressed && styles.rescanButtonPressed]}
              onPress={rescan}
              disabled={loading || refreshing}
              accessibilityRole="button"
              accessibilityLabel="Rescan library"
            >
              <RotateCw size={14} color={theme.colors.primary} />
              <Text style={styles.rescanButtonText}>Rescan</Text>
            </Pressable>
          )}
        </View>

        {error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={rescan} style={styles.errorRetry}>
              <Text style={styles.errorRetryText}>Retry</Text>
            </Pressable>
          </View>
        )}

        {isPermissionGranted && tracks.length > 0 && (
          <>
            <SearchBar
              value={searchQuery}
              onChangeText={setSearchQuery}
              onClear={() => setSearchQuery('')}
              count={filteredTracks.length}
            />
            <SortBar
              currentSort={sortOption}
              sortDirection={sortDirection}
              onSelectSort={setSortOption}
              onToggleDirection={toggleSortDirection}
            />
          </>
        )}
      </View>
    );
  };

  const renderFooter = () => {
    if (!isPermissionGranted || tracks.length === 0) return null;

    return (
      <View style={styles.footer}>
        {scanStats && (
          <Text style={styles.footerStats}>
            {tracks.length} {tracks.length === 1 ? 'song' : 'songs'} indexed
            {scanStats.durationMs > 0 ? ` • scanned in ${scanStats.durationMs}ms` : ''}
          </Text>
        )}
      </View>
    );
  };

  const renderEmptyComponent = () => {
    if (loading && !refreshing) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Scanning device for audio files...</Text>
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
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TrackListItem
            track={item}
            isPlaying={currentTrackId === item.id && isPlaying}
            onPress={(track) => onSelectTrack?.(track, filteredTracks)}
          />
        )}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={renderFooter}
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
        maxToRenderPerBatch={20}
        windowSize={10}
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
    paddingBottom: 40,
    flexGrow: 1,
  },
  listContentWithMiniPlayer: {
    paddingBottom: 110,
  },
  header: {
    paddingTop: 16,
    paddingBottom: 8,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.primary,
  },
  badgeText: {
    color: theme.colors.primary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  rescanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: theme.borderRadius.full,
  },
  rescanButtonPressed: {
    backgroundColor: theme.colors.surfaceElevated,
  },
  rescanButtonIcon: {
    color: theme.colors.primary,
    fontSize: 16,
    fontWeight: 'bold',
  },
  rescanButtonText: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  errorBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: theme.colors.dangerMuted,
    borderColor: theme.colors.danger,
    borderWidth: 1,
    borderRadius: theme.borderRadius.md,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 12,
  },
  errorText: {
    color: '#fca5a5',
    fontSize: 13,
    flex: 1,
    marginRight: 8,
  },
  errorRetry: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: theme.colors.surface,
    borderRadius: 4,
  },
  errorRetryText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  loadingContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  loadingText: {
    color: theme.colors.textSecondary,
    fontSize: 14,
  },
  footer: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  footerStats: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
});
