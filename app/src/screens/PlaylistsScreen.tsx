import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Alert,
  BackHandler,
  Pressable,
} from 'react-native';
import { Plus, Heart, FolderPlus } from 'lucide-react-native';
import {
  useFavorites,
  usePlayer,
  usePlaylists,
  useAudioLibrary,
  useTrackActions,
} from '@/hooks';
import { Button, EmptyState } from '@/components/ui';
import {
  PlaylistCard,
  PlaylistDetailView,
  CreatePlaylistModal,
} from '@/components/playlists';
import { Track } from '@/types';
import { theme } from '@/theme';

interface PlaylistsScreenProps {
  onSelectTrack?: (track: Track, queue?: Track[]) => void;
  currentTrackId?: string | null;
  isPlaying?: boolean;
  onNavigateToFavorites?: () => void;
  hasMiniPlayer?: boolean;
  onActivePlaylistChange?: (playlistId: string | null) => void;
}

function formatTotalTime(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0 min';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return hours > 0 ? `${hours} hr ${minutes} min` : `${minutes} min`;
}

export function PlaylistsScreen({
  onSelectTrack,
  currentTrackId,
  isPlaying = false,
  onNavigateToFavorites,
  hasMiniPlayer = false,
  onActivePlaylistChange,
}: PlaylistsScreenProps) {
  const { tracks } = useAudioLibrary();
  const { favoritesCount } = useFavorites();
  const { playTrack, toggleShuffle } = usePlayer();
  const trackActions = useTrackActions();
  const {
    playlists,
    createPlaylist,
    deletePlaylist,
    removeTrackFromPlaylist,
  } = usePlaylists();

  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Notify parent of active playlist state for back press coordination
  useEffect(() => {
    onActivePlaylistChange?.(selectedPlaylistId);
  }, [selectedPlaylistId, onActivePlaylistChange]);

  // Intercept hardware back button when inside a specific playlist
  useEffect(() => {
    if (!selectedPlaylistId) return;
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelectedPlaylistId(null);
      return true;
    });
    return () => backHandler.remove();
  }, [selectedPlaylistId]);

  // Map of all tracks for fast lookup
  const tracksMap = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);

  // Active playlist object and tracks
  const activePlaylist = useMemo(() => {
    if (!selectedPlaylistId) return null;
    return playlists.find((p) => p.id === selectedPlaylistId) || null;
  }, [selectedPlaylistId, playlists]);

  const activePlaylistTracks = useMemo<Track[]>(() => {
    if (!activePlaylist) return [];
    return activePlaylist.trackIds
      .map((id) => tracksMap.get(id))
      .filter((t): t is Track => !!t);
  }, [activePlaylist, tracksMap]);

  const activePlaylistTotalDuration = useMemo(() => {
    const totalSecs = activePlaylistTracks.reduce((acc, t) => acc + (t.duration || 0), 0);
    return formatTotalTime(totalSecs);
  }, [activePlaylistTracks]);

  const handleDeletePlaylist = useCallback(
    (id: string, name: string) => {
      Alert.alert('Delete Playlist', `Are you sure you want to delete "${name}"?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (selectedPlaylistId === id) setSelectedPlaylistId(null);
            await deletePlaylist(id);
          },
        },
      ]);
    },
    [selectedPlaylistId, deletePlaylist]
  );

  const handlePlayAll = useCallback(() => {
    if (activePlaylistTracks.length === 0) return;
    if (onSelectTrack) {
      onSelectTrack(activePlaylistTracks[0], activePlaylistTracks);
    } else {
      playTrack(activePlaylistTracks[0], activePlaylistTracks);
    }
  }, [activePlaylistTracks, onSelectTrack, playTrack]);

  const handleShuffleAll = useCallback(() => {
    if (activePlaylistTracks.length === 0) return;
    const shuffled = [...activePlaylistTracks].sort(() => Math.random() - 0.5);
    toggleShuffle();
    if (onSelectTrack) {
      onSelectTrack(shuffled[0], shuffled);
    } else {
      playTrack(shuffled[0], shuffled);
    }
  }, [activePlaylistTracks, toggleShuffle, onSelectTrack, playTrack]);

  // 1. PLAYLIST DETAIL VIEW
  if (selectedPlaylistId && activePlaylist) {
    return (
      <PlaylistDetailView
        playlist={activePlaylist}
        tracks={activePlaylistTracks}
        totalDurationLabel={activePlaylistTotalDuration}
        currentTrackId={currentTrackId}
        isPlaying={isPlaying}
        hasMiniPlayer={hasMiniPlayer}
        onBack={() => setSelectedPlaylistId(null)}
        onDeletePlaylist={() => handleDeletePlaylist(activePlaylist.id, activePlaylist.name)}
        onPlayAll={handlePlayAll}
        onShuffleAll={handleShuffleAll}
        onSelectTrack={(track, queue) =>
          onSelectTrack ? onSelectTrack(track, queue) : playTrack(track, queue)
        }
        onOpenTrackMenu={(track) =>
          trackActions?.openMenu(track, {
            onRemoveFromPlaylist: () =>
              removeTrackFromPlaylist(activePlaylist.id, track.id),
          })
        }
      />
    );
  }

  // 2. PLAYLISTS OVERVIEW (Seamless, borderless dark design)
  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          hasMiniPlayer && styles.scrollContentWithMiniPlayer,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <Text style={styles.title}>Playlists</Text>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus size={16} color="#000000" />}
              onPress={() => setIsCreateModalOpen(true)}
            >
              New
            </Button>
          </View>
          <Text style={styles.subtitle}>Quick collections and personal playlists</Text>
        </View>

        {/* Smart Collections (Seamless row without borders) */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Smart Collections</Text>

          <Pressable
            style={({ pressed }) => [
              styles.collectionRow,
              pressed && styles.collectionRowPressed,
            ]}
            onPress={onNavigateToFavorites}
            accessibilityRole="button"
            accessibilityLabel="Open Favorites playlist"
          >
            <View style={styles.favIconWrapper}>
              <Heart size={22} color={theme.colors.primary} fill={theme.colors.primary} />
            </View>
            <View style={styles.collectionMeta}>
              <Text style={styles.collectionTitle}>Favorites</Text>
              <Text style={styles.collectionSub}>
                {favoritesCount} {favoritesCount === 1 ? 'track' : 'tracks'} loved
              </Text>
            </View>
            <Text style={styles.viewLinkText}>View</Text>
          </Pressable>
        </View>

        {/* Custom Playlists (Seamless list without boxed borders) */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Your Playlists</Text>
            <Text style={styles.playlistCountText}>{playlists.length}</Text>
          </View>

          {playlists.length === 0 ? (
            <EmptyState
              icon={<FolderPlus size={36} color={theme.colors.primary} />}
              title="No Custom Playlists"
              description="Organize your tracks into personal playlists for workouts, road trips, or chill vibes."
              action={{
                label: 'Create Playlist',
                onPress: () => setIsCreateModalOpen(true),
                icon: <Plus size={16} color="#000000" />,
              }}
            />
          ) : (
            <View style={styles.playlistsList}>
              {playlists.map((playlist) => {
                const durationSecs = playlist.trackIds.reduce((sum, id) => {
                  const t = tracksMap.get(id);
                  return sum + (t?.duration || 0);
                }, 0);
                const durationLabel = formatTotalTime(durationSecs);

                return (
                  <PlaylistCard
                    key={playlist.id}
                    playlist={playlist}
                    durationLabel={durationLabel}
                    onPress={() => setSelectedPlaylistId(playlist.id)}
                    onDelete={() => handleDeletePlaylist(playlist.id, playlist.name)}
                  />
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Create Playlist Modal */}
      <CreatePlaylistModal
        visible={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreate={createPlaylist}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  scrollContentWithMiniPlayer: {
    paddingBottom: 16,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  section: {
    paddingHorizontal: 16,
    marginTop: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 8,
  },
  playlistCountText: {
    color: theme.colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  collectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: theme.borderRadius.md,
    backgroundColor: 'transparent',
  },
  collectionRowPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  favIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
  },
  collectionMeta: {
    flex: 1,
  },
  collectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  collectionSub: {
    color: theme.colors.textSecondary,
    fontSize: 12,
  },
  viewLinkText: {
    color: theme.colors.primary,
    fontSize: 13,
    fontWeight: '700',
    paddingRight: 4,
  },
  playlistsList: {
    marginTop: 2,
  },
});
