import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  Pressable,
} from 'react-native';
import { Clock, Play, Shuffle } from 'lucide-react-native';
import { usePlayer } from '@/hooks';
import { storageService } from '@/services';
import { TrackListItem } from '@/components/library';
import { EmptyState } from '@/components/ui';
import { Track } from '@/types';
import { theme } from '@/theme';

interface RecentScreenProps {
  onSelectTrack?: (track: Track, queue?: Track[]) => void;
  currentTrackId?: string | null;
  isPlaying?: boolean;
  hasMiniPlayer?: boolean;
  onNavigateToSongs?: () => void;
}

export function RecentScreen({
  onSelectTrack,
  currentTrackId,
  isPlaying = false,
  hasMiniPlayer = false,
  onNavigateToSongs,
}: RecentScreenProps) {
  const { playTrack, toggleShuffle } = usePlayer();
  const [recentTracks, setRecentTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);

  const loadRecent = useCallback(async () => {
    try {
      const items = await storageService.getRecentlyPlayed();
      setRecentTracks(items);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecent();
  }, [currentTrackId, loadRecent]);

  const handlePlayAll = () => {
    if (recentTracks.length === 0) return;
    if (onSelectTrack) {
      onSelectTrack(recentTracks[0], recentTracks);
    } else {
      playTrack(recentTracks[0], recentTracks);
    }
  };

  const handleShuffleAll = () => {
    if (recentTracks.length === 0) return;
    const shuffled = [...recentTracks].sort(() => Math.random() - 0.5);
    toggleShuffle();
    if (onSelectTrack) {
      onSelectTrack(shuffled[0], shuffled);
    } else {
      playTrack(shuffled[0], shuffled);
    }
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={recentTracks}
        keyExtractor={(item, index) => `${item.id}-${index}`}
        renderItem={({ item }) => (
          <TrackListItem
            track={item}
            isPlaying={currentTrackId === item.id && isPlaying}
            onPress={(track) => {
              if (onSelectTrack) {
                onSelectTrack(track, recentTracks);
              } else {
                playTrack(track, recentTracks);
              }
            }}
          />
        )}
        contentContainerStyle={[
          styles.listContent,
          hasMiniPlayer && styles.listContentWithMiniPlayer,
        ]}
        ListHeaderComponent={
          recentTracks.length > 0 ? (
            <View style={styles.header}>
              <View style={styles.actionRow}>
                <Pressable
                  style={({ pressed }) => [styles.playAllButton, pressed && styles.buttonPressed]}
                  onPress={handlePlayAll}
                  accessibilityRole="button"
                  accessibilityLabel="Play all recently played tracks"
                >
                  <Play size={16} color="#000000" fill="#000000" />
                  <Text style={styles.playAllText}>Play All</Text>
                </Pressable>

                <Pressable
                  style={({ pressed }) => [styles.shuffleButton, pressed && styles.buttonPressed]}
                  onPress={handleShuffleAll}
                  accessibilityRole="button"
                  accessibilityLabel="Shuffle recently played tracks"
                >
                  <Shuffle size={16} color={theme.colors.textPrimary} />
                  <Text style={styles.shuffleText}>Shuffle</Text>
                </Pressable>
              </View>

              <Text style={styles.countText}>
                {recentTracks.length} {recentTracks.length === 1 ? 'song' : 'songs'} played recently
              </Text>
            </View>
          ) : null
        }
        ListEmptyComponent={
          !loading ? (
            <EmptyState
              icon={<Clock size={40} color={theme.colors.primary} />}
              title="No Recent Tracks"
              description="Songs you play will automatically appear here for quick offline access."
              action={{
                label: 'Browse Songs',
                onPress: () => onNavigateToSongs?.(),
              }}
              style={styles.emptyState}
            />
          ) : null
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
  listContent: {
    paddingBottom: 24,
  },
  listContentWithMiniPlayer: {
    paddingBottom: 80,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  playAllButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.full,
    paddingVertical: 10,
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
    borderRadius: theme.borderRadius.full,
    paddingVertical: 10,
    gap: 8,
  },
  shuffleText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  buttonPressed: {
    opacity: 0.8,
  },
  countText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  emptyState: {
    margin: 24,
  },
});
