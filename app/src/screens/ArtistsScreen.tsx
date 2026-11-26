import React, { useState, useMemo, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  Pressable,
  BackHandler,
} from 'react-native';
import { Mic2, ArrowLeft, Music } from 'lucide-react-native';
import { useAudioLibrary, usePlayer } from '@/hooks';
import { IconButton, EmptyState } from '@/components/ui';
import { TrackListItem } from '@/components/library';
import { Track } from '@/types';
import { theme } from '@/theme';

interface ArtistsScreenProps {
  onSelectTrack?: (track: Track, queue?: Track[]) => void;
  currentTrackId?: string | null;
  isPlaying?: boolean;
  hasMiniPlayer?: boolean;
  isActive?: boolean;
  onActiveArtistChange?: (artistName: string | null) => void;
}

interface ArtistGroup {
  name: string;
  tracks: Track[];
}

export function ArtistsScreen({
  onSelectTrack,
  currentTrackId,
  isPlaying,
  hasMiniPlayer = false,
  isActive = true,
  onActiveArtistChange,
}: ArtistsScreenProps) {
  const { filteredTracks: tracks } = useAudioLibrary();
  const { playTrack } = usePlayer();
  const [selectedArtist, setSelectedArtist] = useState<string | null>(null);

  useEffect(() => {
    onActiveArtistChange?.(selectedArtist);
  }, [selectedArtist, onActiveArtistChange]);

  useEffect(() => {
    if (!isActive || !selectedArtist) return;
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelectedArtist(null);
      return true;
    });
    return () => backHandler.remove();
  }, [isActive, selectedArtist]);

  // Group tracks by artist
  const artistGroups = useMemo<ArtistGroup[]>(() => {
    const map = new Map<string, Track[]>();
    for (const track of tracks) {
      const artist = (track.artist || 'Unknown Artist').trim();
      const list = map.get(artist) || [];
      list.push(track);
      map.set(artist, list);
    }
    return Array.from(map.entries())
      .map(([name, tList]) => ({ name, tracks: tList }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [tracks]);

  const activeArtistGroup = useMemo(() => {
    if (!selectedArtist) return null;
    return artistGroups.find((g) => g.name === selectedArtist) || null;
  }, [selectedArtist, artistGroups]);

  // If inside an artist's songs
  if (selectedArtist && activeArtistGroup) {
    return (
      <View style={styles.container}>
        <View style={styles.detailHeader}>
          <IconButton
            icon={<ArrowLeft size={22} color={theme.colors.textPrimary} />}
            onPress={() => setSelectedArtist(null)}
            size="sm"
            accessibilityLabel="Back to artists"
          />
          <View style={styles.detailHeaderMeta}>
            <Text style={styles.detailTitle} numberOfLines={1}>
              {activeArtistGroup.name}
            </Text>
            <Text style={styles.detailSubtitle}>
              {activeArtistGroup.tracks.length}{' '}
              {activeArtistGroup.tracks.length === 1 ? 'song' : 'songs'}
            </Text>
          </View>
        </View>

        <FlatList
          data={activeArtistGroup.tracks}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TrackListItem
              track={item}
              isPlaying={currentTrackId === item.id && isPlaying}
              onPress={(t) =>
                onSelectTrack ? onSelectTrack(t, activeArtistGroup.tracks) : playTrack(t, activeArtistGroup.tracks)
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

  // Artists overview list
  return (
    <View style={styles.container}>
      <FlatList
        data={artistGroups}
        keyExtractor={(item) => item.name}
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.artistRow, pressed && styles.artistRowPressed]}
            onPress={() => setSelectedArtist(item.name)}
            accessibilityRole="button"
            accessibilityLabel={`Artist ${item.name}`}
          >
            <View style={styles.artistIconCircle}>
              <Mic2 size={20} color={theme.colors.primary} />
            </View>
            <View style={styles.artistMeta}>
              <Text style={styles.artistName} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.artistCount}>
                {item.tracks.length} {item.tracks.length === 1 ? 'song' : 'songs'}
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
            title="No Artists Found"
            description="Your audio library does not have indexed artists yet."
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
  artistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: theme.borderRadius.md,
    marginVertical: 2,
  },
  artistRowPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  artistIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  artistMeta: {
    flex: 1,
    justifyContent: 'center',
  },
  artistName: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  artistCount: {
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
