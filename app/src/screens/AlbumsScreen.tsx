import React, { useState, useMemo, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  Pressable,
  BackHandler,
} from 'react-native';
import { Disc, ArrowLeft, Music } from 'lucide-react-native';
import { useAudioLibrary, usePlayer } from '@/hooks';
import { IconButton, EmptyState } from '@/components/ui';
import { TrackListItem } from '@/components/library';
import { Track } from '@/types';
import { theme } from '@/theme';

interface AlbumsScreenProps {
  onSelectTrack?: (track: Track, queue?: Track[]) => void;
  currentTrackId?: string | null;
  isPlaying?: boolean;
  hasMiniPlayer?: boolean;
  isActive?: boolean;
  onActiveAlbumChange?: (albumName: string | null) => void;
}

interface AlbumGroup {
  id: string;
  name: string;
  artist: string;
  tracks: Track[];
}

export function AlbumsScreen({
  onSelectTrack,
  currentTrackId,
  isPlaying,
  hasMiniPlayer = false,
  isActive = true,
  onActiveAlbumChange,
}: AlbumsScreenProps) {
  const { filteredTracks: tracks } = useAudioLibrary();
  const { playTrack } = usePlayer();
  const [selectedAlbum, setSelectedAlbum] = useState<string | null>(null);

  useEffect(() => {
    onActiveAlbumChange?.(selectedAlbum);
  }, [selectedAlbum, onActiveAlbumChange]);

  useEffect(() => {
    if (!isActive || !selectedAlbum) return;
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelectedAlbum(null);
      return true;
    });
    return () => backHandler.remove();
  }, [isActive, selectedAlbum]);

  // Group tracks by album
  const albumGroups = useMemo<AlbumGroup[]>(() => {
    const map = new Map<string, Track[]>();
    for (const track of tracks) {
      const album = track.albumId || [track.albumArtist || track.artist, track.album || 'Unknown Album'].join('\u0000');
      const list = map.get(album) || [];
      list.push(track);
      map.set(album, list);
    }
    return Array.from(map.entries())
      .map(([id, tList]) => ({
        id, name: tList[0].album || 'Unknown Album',
        artist: tList[0].albumArtist || tList[0].artist,
        tracks: tList.sort((a, b) => (a.discNumber || 1) - (b.discNumber || 1) ||
          (a.trackNumber || Number.MAX_SAFE_INTEGER) - (b.trackNumber || Number.MAX_SAFE_INTEGER) || a.title.localeCompare(b.title)),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [tracks]);

  const activeAlbumGroup = useMemo(() => {
    if (!selectedAlbum) return null;
    return albumGroups.find((g) => g.id === selectedAlbum) || null;
  }, [selectedAlbum, albumGroups]);

  // If inside an album's songs
  if (selectedAlbum && activeAlbumGroup) {
    return (
      <View style={styles.container}>
        <View style={styles.detailHeader}>
          <IconButton
            icon={<ArrowLeft size={22} color={theme.colors.textPrimary} />}
            onPress={() => setSelectedAlbum(null)}
            size="sm"
            accessibilityLabel="Back to albums"
          />
          <View style={styles.detailHeaderMeta}>
            <Text style={styles.detailTitle} numberOfLines={1}>
              {activeAlbumGroup.name}
            </Text>
            <Text style={styles.detailSubtitle}>
              {activeAlbumGroup.artist} • {activeAlbumGroup.tracks.length}{' '}
              {activeAlbumGroup.tracks.length === 1 ? 'song' : 'songs'}
            </Text>
          </View>
        </View>

        <FlatList
          data={activeAlbumGroup.tracks}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TrackListItem
              track={item}
              isPlaying={currentTrackId === item.id && isPlaying}
              onPress={(t) =>
                onSelectTrack ? onSelectTrack(t, activeAlbumGroup.tracks) : playTrack(t, activeAlbumGroup.tracks)
              }
            />
          )}
          contentContainerStyle={[
            styles.listContent,
            hasMiniPlayer && styles.listContentWithMiniPlayer,
          ]}
          showsVerticalScrollIndicator={false}
        />
      </View>
    );
  }

  // Albums overview list
  return (
    <View style={styles.container}>
      <FlatList
        data={albumGroups}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.albumRow, pressed && styles.albumRowPressed]}
            onPress={() => setSelectedAlbum(item.id)}
            accessibilityRole="button"
            accessibilityLabel={`Album ${item.name}`}
          >
            <View style={styles.albumIconCircle}>
              <Disc size={20} color={theme.colors.primary} />
            </View>
            <View style={styles.albumMeta}>
              <Text style={styles.albumName} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.albumSub}>
                {item.artist} • {item.tracks.length} {item.tracks.length === 1 ? 'song' : 'songs'}
              </Text>
            </View>
          </Pressable>
        )}
        contentContainerStyle={[
          styles.listContent,
          hasMiniPlayer && styles.listContentWithMiniPlayer,
        ]}
        ListEmptyComponent={
          <EmptyState
            icon={<Music size={32} color={theme.colors.primary} />}
            title="No Albums Found"
            description="Your audio library does not have indexed albums yet."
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
  listContent: {
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  listContentWithMiniPlayer: {
    paddingBottom: 16,
  },
  albumRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: theme.borderRadius.md,
    marginVertical: 2,
  },
  albumRowPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  albumIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  albumMeta: {
    flex: 1,
    justifyContent: 'center',
  },
  albumName: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  albumSub: {
    color: theme.colors.textSecondary,
    fontSize: 12,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  detailHeaderMeta: {
    flex: 1,
  },
  detailTitle: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  detailSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  emptyState: {
    margin: 24,
  },
});
