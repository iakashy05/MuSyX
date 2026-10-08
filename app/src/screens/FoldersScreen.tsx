import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  Pressable,
  BackHandler,
} from 'react-native';
import {
  Folder,
  ArrowLeft,
  Play,
  Shuffle,
  Music,
  FolderOpen,
} from 'lucide-react-native';
import { useAudioLibrary, usePlayer } from '@/hooks';
import { TrackListItem } from '@/components/library';
import { Track } from '@/types';
import { theme } from '@/theme';

interface FoldersScreenProps {
  onSelectTrack?: (track: Track, queue?: Track[]) => void;
  currentTrackId?: string | null;
  isPlaying?: boolean;
  hasMiniPlayer?: boolean;
  onActiveFolderChange?: (folderName: string | null) => void;
}

interface FolderGroup {
  name: string;
  tracks: Track[];
}

export function FoldersScreen({
  onSelectTrack,
  currentTrackId,
  isPlaying,
  hasMiniPlayer = false,
  onActiveFolderChange,
}: FoldersScreenProps) {
  const { tracks, searchQuery } = useAudioLibrary();
  const { playTrack, toggleShuffle } = usePlayer();
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);

  // Notify parent of active folder state (for hardware back press coordination)
  useEffect(() => {
    onActiveFolderChange?.(selectedFolder);
  }, [selectedFolder, onActiveFolderChange]);

  // Intercept hardware back button when inside a specific folder
  useEffect(() => {
    if (!selectedFolder) return;

    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelectedFolder(null);
      return true; // handled
    });

    return () => backHandler.remove();
  }, [selectedFolder]);

  // Group all tracks by their device folder
  const folderGroups = useMemo<FolderGroup[]>(() => {
    const map = new Map<string, Track[]>();

    for (const track of tracks) {
      const folder = track.folder || 'Music';
      const existing = map.get(folder);
      if (existing) {
        existing.push(track);
      } else {
        map.set(folder, [track]);
      }
    }

    return Array.from(map.entries())
      .map(([name, folderTracks]) => ({
        name,
        tracks: folderTracks,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [tracks]);

  // Filter folders by active search query
  const filteredFolders = useMemo(() => {
    if (!searchQuery.trim()) return folderGroups;
    const q = searchQuery.toLowerCase().trim();
    return folderGroups.filter(
      (fg) =>
        fg.name.toLowerCase().includes(q) ||
        fg.tracks.some(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.artist.toLowerCase().includes(q)
        )
    );
  }, [folderGroups, searchQuery]);

  // Get active folder tracks if a folder is selected
  const activeFolderGroup = useMemo(() => {
    if (!selectedFolder) return null;
    return folderGroups.find((fg) => fg.name === selectedFolder) || null;
  }, [selectedFolder, folderGroups]);

  // Filter songs in the currently selected folder by search
  const displayedFolderTracks = useMemo(() => {
    if (!activeFolderGroup) return [];
    if (!searchQuery.trim()) return activeFolderGroup.tracks;
    const q = searchQuery.toLowerCase().trim();
    return activeFolderGroup.tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q)
    );
  }, [activeFolderGroup, searchQuery]);

  const handlePlayAll = useCallback(() => {
    if (!activeFolderGroup || activeFolderGroup.tracks.length === 0) return;
    playTrack(activeFolderGroup.tracks[0], activeFolderGroup.tracks);
  }, [activeFolderGroup, playTrack]);

  const handleShuffle = useCallback(() => {
    if (!activeFolderGroup || activeFolderGroup.tracks.length === 0) return;
    const shuffled = [...activeFolderGroup.tracks].sort(() => Math.random() - 0.5);
    toggleShuffle();
    playTrack(shuffled[0], shuffled);
  }, [activeFolderGroup, toggleShuffle, playTrack]);

  // 1. Specific Folder Track Listing View
  if (selectedFolder && activeFolderGroup) {
    return (
      <View style={styles.container}>
        {/* Folder Header Bar */}
        <View style={styles.folderHeader}>
          <Pressable
            style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}
            onPress={() => setSelectedFolder(null)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Back to all folders"
          >
            <ArrowLeft size={22} color={theme.colors.textPrimary} />
          </Pressable>

          <View style={styles.folderHeaderMeta}>
            <Text style={styles.folderHeaderTitle} numberOfLines={1}>
              {selectedFolder}
            </Text>
            <Text style={styles.folderHeaderSubtitle}>
              {activeFolderGroup.tracks.length} {activeFolderGroup.tracks.length === 1 ? 'song' : 'songs'}
            </Text>
          </View>
        </View>

        {/* Action Controls: Play All & Shuffle */}
        <View style={styles.actionBar}>
          <Pressable
            style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
            onPress={handlePlayAll}
            accessibilityRole="button"
          >
            <Play size={16} color="#000000" fill="#000000" />
            <Text style={styles.primaryButtonText}>Play All</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}
            onPress={handleShuffle}
            accessibilityRole="button"
          >
            <Shuffle size={16} color={theme.colors.textPrimary} />
            <Text style={styles.secondaryButtonText}>Shuffle</Text>
          </Pressable>
        </View>

        {/* Tracks FlatList */}
        <FlatList
          data={displayedFolderTracks}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.listContent,
            hasMiniPlayer && styles.listContentWithMiniPlayer,
          ]}
          renderItem={({ item }) => (
            <TrackListItem
              track={item}
              isPlaying={isPlaying && currentTrackId === item.id}
              onPress={() => onSelectTrack?.(item, activeFolderGroup.tracks)}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No songs found in this folder</Text>
            </View>
          }
        />
      </View>
    );
  }

  // 2. All Folders Grid / Directory View
  return (
    <View style={styles.container}>
      <FlatList
        data={filteredFolders}
        keyExtractor={(item) => item.name}
        contentContainerStyle={[
          styles.folderListContent,
          hasMiniPlayer && styles.listContentWithMiniPlayer,
        ]}
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.folderCard, pressed && styles.folderCardPressed]}
            onPress={() => setSelectedFolder(item.name)}
            accessibilityRole="button"
            accessibilityLabel={`Folder ${item.name}, ${item.tracks.length} songs`}
          >
            <View style={styles.folderIconWrapper}>
              <Folder size={28} color={theme.colors.primary} />
            </View>

            <View style={styles.folderInfo}>
              <Text style={styles.folderName} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.folderMeta}>
                {item.tracks.length} {item.tracks.length === 1 ? 'song' : 'songs'}
              </Text>
            </View>

            <Pressable
              style={styles.quickPlayFolder}
              onPress={(e) => {
                e.stopPropagation?.();
                if (item.tracks.length > 0) {
                  playTrack(item.tracks[0], item.tracks);
                }
              }}
              hitSlop={8}
            >
              <Play size={18} color={theme.colors.textSecondary} />
            </Pressable>
          </Pressable>
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <FolderOpen size={48} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>No Audio Folders Found</Text>
            <Text style={styles.emptySubtitle}>
              Audio files on device storage will appear grouped by folder here.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  folderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  backButton: {
    padding: 6,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.surfaceElevated,
  },
  backButtonPressed: {
    opacity: 0.7,
  },
  folderHeaderMeta: {
    flex: 1,
  },
  folderHeaderTitle: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  folderHeaderSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  actionBar: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  primaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.full,
    paddingVertical: 10,
    gap: 8,
  },
  secondaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.full,
    paddingVertical: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  buttonPressed: {
    opacity: 0.75,
  },
  primaryButtonText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryButtonText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  listContent: {
    paddingBottom: 24,
  },
  folderListContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 8,
  },
  listContentWithMiniPlayer: {
    paddingBottom: 96,
  },
  folderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    padding: 14,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 14,
  },
  folderCardPressed: {
    backgroundColor: theme.colors.surfaceElevated,
  },
  folderIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.md,
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  folderInfo: {
    flex: 1,
  },
  folderName: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  folderMeta: {
    color: theme.colors.textSecondary,
    fontSize: 13,
  },
  quickPlayFolder: {
    padding: 8,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
    gap: 12,
  },
  emptyTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 8,
  },
  emptySubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
  },
  emptyText: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
});
