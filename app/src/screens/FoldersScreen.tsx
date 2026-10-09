import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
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
import { Button, IconButton, Card, EmptyState } from '@/components/ui';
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
      return true;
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
          <IconButton
            icon={<ArrowLeft size={22} color={theme.colors.textPrimary} />}
            onPress={() => setSelectedFolder(null)}
            size="sm"
            accessibilityLabel="Back to all folders"
          />

          <View style={styles.folderHeaderMeta}>
            <Text style={styles.folderHeaderTitle} numberOfLines={1}>
              {selectedFolder}
            </Text>
            <Text style={styles.folderHeaderSubtitle}>
              {activeFolderGroup.tracks.length}{' '}
              {activeFolderGroup.tracks.length === 1 ? 'song' : 'songs'}
            </Text>
          </View>
        </View>

        {/* Action Controls: Play All & Shuffle */}
        <View style={styles.actionBar}>
          <Button
            variant="primary"
            icon={<Play size={16} color="#000000" fill="#000000" />}
            onPress={handlePlayAll}
            style={styles.actionButton}
          >
            Play All
          </Button>

          <Button
            variant="secondary"
            icon={<Shuffle size={16} color={theme.colors.textPrimary} />}
            onPress={handleShuffle}
            style={styles.actionButton}
          >
            Shuffle
          </Button>
        </View>

        {/* Track List inside folder */}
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
              isPlaying={currentTrackId === item.id && isPlaying}
              onPress={() => onSelectTrack?.(item, activeFolderGroup.tracks)}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon={<Music size={32} color={theme.colors.primary} />}
              title="No songs found"
              description="No songs found in this folder."
              style={styles.emptyDetailState}
            />
          }
        />
      </View>
    );
  }

  // 2. All Folders Directory View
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
          <Card
            style={styles.folderCard}
            onPress={() => setSelectedFolder(item.name)}
            accessibilityLabel={`Folder ${item.name}, ${item.tracks.length} songs`}
          >
            <View style={styles.folderIconWrapper}>
              <Folder size={26} color={theme.colors.primary} />
            </View>

            <View style={styles.folderInfo}>
              <Text style={styles.folderName} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.folderMeta}>
                {item.tracks.length} {item.tracks.length === 1 ? 'song' : 'songs'}
              </Text>
            </View>

            <IconButton
              icon={<Play size={18} color={theme.colors.textSecondary} />}
              onPress={() => {
                if (item.tracks.length > 0) {
                  playTrack(item.tracks[0], item.tracks);
                }
              }}
              size="sm"
              accessibilityLabel={`Play folder ${item.name}`}
            />
          </Card>
        )}
        ListEmptyComponent={
          <EmptyState
            icon={<FolderOpen size={40} color={theme.colors.textMuted} />}
            title="No Audio Folders Found"
            description="Audio files on device storage will appear grouped by folder here."
            style={styles.emptyRootState}
          />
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
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceElevated,
    gap: 12,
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
    marginTop: 2,
  },
  actionBar: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  actionButton: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 24,
  },
  folderListContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 8,
  },
  listContentWithMiniPlayer: {
    paddingBottom: 16,
  },
  folderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 14,
  },
  folderIconWrapper: {
    width: 44,
    height: 44,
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
    marginBottom: 2,
  },
  folderMeta: {
    color: theme.colors.textSecondary,
    fontSize: 12,
  },
  emptyDetailState: {
    margin: 24,
  },
  emptyRootState: {
    margin: 24,
    marginTop: 40,
  },
});
