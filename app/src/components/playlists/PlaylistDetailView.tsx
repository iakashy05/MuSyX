import React from 'react';
import { StyleSheet, View, Text, FlatList } from 'react-native';
import { ArrowLeft, Trash2, Play, Shuffle, Music } from 'lucide-react-native';
import { Button, IconButton, EmptyState } from '@/components/ui';
import { TrackListItem } from '@/components/library';
import { Track, Playlist } from '@/types';
import { theme } from '@/theme';

interface PlaylistDetailViewProps {
  playlist: Playlist;
  tracks: Track[];
  totalDurationLabel: string;
  currentTrackId?: string | null;
  isPlaying?: boolean;
  hasMiniPlayer?: boolean;
  onBack: () => void;
  onDeletePlaylist: () => void;
  onPlayAll: () => void;
  onShuffleAll: () => void;
  onSelectTrack: (track: Track, queue: Track[]) => void;
  onOpenTrackMenu: (track: Track) => void;
}

export function PlaylistDetailView({
  playlist,
  tracks,
  totalDurationLabel,
  currentTrackId,
  isPlaying = false,
  hasMiniPlayer = false,
  onBack,
  onDeletePlaylist,
  onPlayAll,
  onShuffleAll,
  onSelectTrack,
  onOpenTrackMenu,
}: PlaylistDetailViewProps) {
  return (
    <View style={styles.container}>
      {/* Header Bar */}
      <View style={styles.header}>
        <IconButton
          icon={<ArrowLeft size={22} color={theme.colors.textPrimary} />}
          onPress={onBack}
          size="sm"
          accessibilityLabel="Back to playlists"
        />

        <View style={styles.headerMeta}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {playlist.name}
          </Text>
          <Text style={styles.headerSubtitle}>
            {tracks.length} {tracks.length === 1 ? 'song' : 'songs'} • {totalDurationLabel}
          </Text>
        </View>

        <IconButton
          icon={<Trash2 size={18} color={theme.colors.textMuted} />}
          onPress={onDeletePlaylist}
          size="sm"
          accessibilityLabel="Delete playlist"
        />
      </View>

      {/* Action Controls: Play All & Shuffle All */}
      {tracks.length > 0 && (
        <View style={styles.actionBar}>
          <Button
            variant="primary"
            icon={<Play size={16} color="#000000" fill="#000000" />}
            onPress={onPlayAll}
            style={styles.actionButton}
          >
            Play All
          </Button>

          <Button
            variant="secondary"
            icon={<Shuffle size={16} color={theme.colors.textPrimary} />}
            onPress={onShuffleAll}
            style={styles.actionButton}
          >
            Shuffle
          </Button>
        </View>
      )}

      {/* Song List */}
      <FlatList
        data={tracks}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TrackListItem
            track={item}
            isPlaying={currentTrackId === item.id && isPlaying}
            onPress={(t) => onSelectTrack(t, tracks)}
            onMorePress={onOpenTrackMenu}
          />
        )}
        contentContainerStyle={[
          styles.listContent,
          hasMiniPlayer && styles.listContentWithMiniPlayer,
        ]}
        ListEmptyComponent={
          <EmptyState
            icon={<Music size={32} color={theme.colors.primary} />}
            title="This Playlist is Empty"
            description="Add tracks from your Library, Favorites, or Folders using the three-dots (⋮) menu on any song."
            style={styles.emptyState}
          />
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'transparent',
    gap: 12,
  },
  headerMeta: {
    flex: 1,
  },
  headerTitle: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  actionBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  actionButton: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 24,
  },
  listContentWithMiniPlayer: {
    paddingBottom: 80,
  },
  emptyState: {
    margin: 24,
  },
});
