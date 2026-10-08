import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  Pressable,
  Dimensions,
  Image,
} from 'react-native';
import {
  Play,
  Pause,
  Heart,
  Clock,
  Sparkles,
  Music,
  Disc,
  ArrowRight,
  Shuffle,
} from 'lucide-react-native';
import { usePlayer, useFavorites, useAudioLibrary } from '@/hooks';
import { storageService } from '@/services';
import { Track } from '@/types';
import { formatDuration } from '@/utils';
import { theme } from '@/theme';

const { width } = Dimensions.get('window');
const RECENT_CARD_WIDTH = Math.min((width - 48) / 2.5, 130);

interface HomeScreenProps {
  onNavigateToMyMusyx: () => void;
  onNavigateToFavorites: () => void;
  hasMiniPlayer?: boolean;
}

export function HomeScreen({
  onNavigateToMyMusyx,
  onNavigateToFavorites,
  hasMiniPlayer = false,
}: HomeScreenProps) {
  const { currentTrack, isPlaying, togglePlayPause, playTrack, toggleShuffle, openModal } =
    usePlayer();
  const { tracks } = useAudioLibrary();
  const { favoritesCount, filterFavorites } = useFavorites();

  const [recentlyPlayed, setRecentlyPlayed] = useState<Track[]>([]);

  // Load recently played tracks on mount & whenever currentTrack changes
  useEffect(() => {
    let mounted = true;
    storageService.getRecentlyPlayed().then((items) => {
      if (mounted) {
        setRecentlyPlayed(items);
      }
    });
    return () => {
      mounted = false;
    };
  }, [currentTrack]);

  // Dynamic greeting based on time of day
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }, []);

  // Quick favorite tracks list
  const favoriteTracks = useMemo(() => {
    return filterFavorites(tracks);
  }, [tracks, filterFavorites]);

  // Handle Quick Play from Home
  const handlePlayTrack = (track: Track) => {
    playTrack(track, tracks);
  };

  const handleShuffleFavorites = () => {
    if (favoriteTracks.length === 0) {
      onNavigateToMyMusyx();
      return;
    }
    const shuffled = [...favoriteTracks].sort(() => Math.random() - 0.5);
    toggleShuffle();
    playTrack(shuffled[0], shuffled);
  };

  const handlePlayRecentlyAdded = () => {
    if (tracks.length === 0) return;
    const sorted = [...tracks].sort(
      (a, b) => (b.creationTime || 0) - (a.creationTime || 0)
    );
    playTrack(sorted[0], sorted);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          hasMiniPlayer && styles.scrollContentWithMiniPlayer,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Greeting */}
        <View style={styles.greetingSection}>
          <Text style={styles.greetingTitle}>{greeting}</Text>
        </View>

        {/* Hero "Jump Back In" Card */}
        {currentTrack ? (
          <Pressable
            style={({ pressed }) => [styles.heroCard, pressed && styles.cardPressed]}
            onPress={openModal}
            accessibilityRole="button"
            accessibilityLabel="Resume now playing track"
          >
            <View style={styles.heroArtwork}>
              {currentTrack.artworkUri ? (
                <Image
                  source={{ uri: currentTrack.artworkUri }}
                  style={styles.heroArtworkImg}
                  resizeMode="cover"
                />
              ) : (
                <Disc size={36} color={theme.colors.primary} />
              )}
            </View>

            <View style={styles.heroMeta}>
              <Text style={styles.heroSubtitle}>JUMP BACK IN</Text>
              <Text style={styles.heroTitle} numberOfLines={1}>
                {currentTrack.title}
              </Text>
              <Text style={styles.heroArtist} numberOfLines={1}>
                {currentTrack.artist}
              </Text>
            </View>

            <Pressable
              style={({ pressed }) => [styles.heroPlayButton, pressed && styles.buttonPressed]}
              onPress={(e) => {
                e.stopPropagation?.();
                togglePlayPause();
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause size={22} color="#000000" />
              ) : (
                <Play size={22} color="#000000" fill="#000000" />
              )}
            </Pressable>
          </Pressable>
        ) : tracks.length > 0 ? (
          <Pressable
            style={({ pressed }) => [styles.heroCard, pressed && styles.cardPressed]}
            onPress={() => handlePlayTrack(tracks[0])}
          >
            <View style={styles.heroArtwork}>
              <Music size={32} color={theme.colors.primary} />
            </View>
            <View style={styles.heroMeta}>
              <Text style={styles.heroSubtitle}>READY TO PLAY</Text>
              <Text style={styles.heroTitle}>Library</Text>
              <Text style={styles.heroArtist}>{tracks.length} songs available</Text>
            </View>
            <View style={styles.heroPlayButton}>
              <Play size={22} color="#000000" fill="#000000" />
            </View>
          </Pressable>
        ) : null}

        {/* Recently Played Section */}
        {recentlyPlayed.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Recently Played</Text>
            </View>

            <ScrollView
              horizontal={true}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.recentScrollContent}
            >
              {recentlyPlayed.map((track) => (
                <Pressable
                  key={track.id}
                  style={({ pressed }) => [
                    styles.recentCard,
                    { width: RECENT_CARD_WIDTH },
                    pressed && styles.cardPressed,
                  ]}
                  onPress={() => handlePlayTrack(track)}
                >
                  <View style={styles.recentArtwork}>
                    <Music size={26} color={theme.colors.primary} />
                  </View>
                  <Text style={styles.recentTitle} numberOfLines={1}>
                    {track.title}
                  </Text>
                  <Text style={styles.recentArtist} numberOfLines={1}>
                    {track.artist}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Quick Vibes Cards */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Vibes</Text>

          <View style={styles.quickVibesRow}>
            {/* Favorites Card */}
            <Pressable
              style={({ pressed }) => [styles.vibeCard, styles.vibeCardFav, pressed && styles.cardPressed]}
              onPress={handleShuffleFavorites}
            >
              <View style={styles.vibeIconCircle}>
                <Heart size={20} color={theme.colors.primary} fill={theme.colors.primary} />
              </View>
              <Text style={styles.vibeTitle}>Favorites</Text>
              <Text style={styles.vibeSubtitle}>
                {favoritesCount > 0 ? `${favoritesCount} songs • Shuffle` : 'Collect favorites'}
              </Text>
            </Pressable>

            {/* Recently Added Card */}
            <Pressable
              style={({ pressed }) => [styles.vibeCard, styles.vibeCardNew, pressed && styles.cardPressed]}
              onPress={handlePlayRecentlyAdded}
            >
              <View style={styles.vibeIconCircle}>
                <Clock size={20} color="#a855f7" />
              </View>
              <Text style={styles.vibeTitle}>Newest</Text>
              <Text style={styles.vibeSubtitle}>Freshly added files</Text>
            </Pressable>
          </View>
        </View>

        {/* Storage Quick Glance */}
        <View style={styles.section}>
          <Pressable
            style={({ pressed }) => [styles.browseCard, pressed && styles.cardPressed]}
            onPress={onNavigateToMyMusyx}
          >
            <View style={styles.browseIconCircle}>
              <Disc size={24} color={theme.colors.primary} />
            </View>
            <View style={styles.browseInfo}>
              <Text style={styles.browseTitle}>My MuSyX Library</Text>
              <Text style={styles.browseSub}>
                {tracks.length} tracks available in your library
              </Text>
            </View>
            <ArrowRight size={20} color={theme.colors.textMuted} />
          </Pressable>
        </View>
      </ScrollView>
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
  greetingSection: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  badgeText: {
    color: theme.colors.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  greetingTitle: {
    color: theme.colors.textPrimary,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  greetingSub: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.xl,
    padding: 14,
    marginHorizontal: 16,
    marginTop: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  cardPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  buttonPressed: {
    opacity: 0.7,
    transform: [{ scale: 0.95 }],
  },
  heroArtwork: {
    width: 60,
    height: 60,
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    overflow: 'hidden',
  },
  heroArtworkImg: {
    width: '100%',
    height: '100%',
  },
  heroMeta: {
    flex: 1,
  },
  heroSubtitle: {
    color: theme.colors.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  heroTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  heroArtist: {
    color: theme.colors.textSecondary,
    fontSize: 13,
  },
  heroPlayButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  section: {
    marginTop: 24,
    paddingHorizontal: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 12,
  },
  recentScrollContent: {
    gap: 12,
  },
  recentCard: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.md,
    padding: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  recentArtwork: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: theme.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  recentTitle: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2,
  },
  recentArtist: {
    color: theme.colors.textSecondary,
    fontSize: 11,
  },
  quickVibesRow: {
    flexDirection: 'row',
    gap: 12,
  },
  vibeCard: {
    flex: 1,
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  vibeCardFav: {
    borderColor: 'rgba(59, 130, 246, 0.25)',
  },
  vibeCardNew: {
    borderColor: 'rgba(168, 85, 247, 0.25)',
  },
  vibeIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  vibeTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  vibeSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 12,
  },
  browseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 14,
  },
  browseIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  browseInfo: {
    flex: 1,
  },
  browseTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  browseSub: {
    color: theme.colors.textSecondary,
    fontSize: 12,
  },
});
