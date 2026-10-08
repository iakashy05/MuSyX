import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text, Pressable, Image } from 'react-native';
import { Play, Pause, SkipForward, Music, Heart } from 'lucide-react-native';
import { usePlayer, useFavorites } from '@/hooks';
import { artworkService } from '@/services';
import { theme } from '@/theme';

export function MiniPlayer() {
  const {
    currentTrack,
    isPlaying,
    position,
    duration,
    togglePlayPause,
    skipNext,
    openModal,
  } = usePlayer();

  const { isFavorite, toggleFavorite } = useFavorites();
  const [imgError, setImgError] = useState(false);
  const [miniArtwork, setMiniArtwork] = useState<string | null>(currentTrack?.artworkUri || null);

  useEffect(() => {
    setImgError(false);
    setMiniArtwork(currentTrack?.artworkUri || null);

    if (currentTrack?.artworkUri) {
      return;
    }

    let isMounted = true;
    if (artworkService.isAvailable() && currentTrack?.uri) {
      artworkService.getArtwork(currentTrack.uri).then((art) => {
        if (isMounted) {
          setMiniArtwork(art || null);
          if (art && currentTrack) {
            currentTrack.artworkUri = art;
          }
        }
      });
    }
    return () => {
      isMounted = false;
    };
  }, [currentTrack?.id, currentTrack?.artworkUri, currentTrack?.uri]);

  if (!currentTrack) {
    return null;
  }

  const isFav = isFavorite(currentTrack.id);
  const progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (position / duration) * 100)) : 0;
  const showArtwork = !!miniArtwork && !imgError;

  return (
    <View style={styles.outerContainer}>
      <Pressable
        style={({ pressed }) => [styles.container, pressed && styles.containerPressed]}
        onPress={openModal}
        accessibilityRole="button"
        accessibilityLabel={`Now playing ${currentTrack.title} by ${currentTrack.artist}. Tap to open full player.`}
      >
        {/* Top Progress Line */}
        <View style={styles.progressTrack}>
          <View style={[styles.progressBar, { width: `${progressPercent}%` }]} />
        </View>

        <View style={styles.contentRow}>
          {/* Artwork Thumbnail */}
          <View style={styles.artworkContainer}>
            {showArtwork && miniArtwork ? (
              <Image
                source={{ uri: miniArtwork }}
                style={styles.artworkImage}
                resizeMode="cover"
                onError={() => setImgError(true)}
              />
            ) : (
              <Music size={20} color={theme.colors.primary} />
            )}
          </View>

          {/* Track Metadata */}
          <View style={styles.metaContainer}>
            <Text style={styles.title} numberOfLines={1}>
              {currentTrack.title}
            </Text>
            <Text style={styles.artist} numberOfLines={1}>
              {currentTrack.artist}
            </Text>
          </View>

          {/* Quick Playback & Favorite Controls */}
          <View style={styles.controlsRow}>
            <Pressable
              style={({ pressed }) => [styles.controlButton, pressed && styles.controlButtonPressed]}
              onPress={(e) => {
                e.stopPropagation?.();
                toggleFavorite(currentTrack.id);
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={isFav ? 'Remove from favorites' : 'Add to favorites'}
            >
              <Heart
                size={20}
                color={isFav ? theme.colors.primary : theme.colors.textMuted}
                fill={isFav ? theme.colors.primary : 'transparent'}
              />
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.controlButton, pressed && styles.controlButtonPressed]}
              onPress={(e) => {
                e.stopPropagation?.();
                togglePlayPause();
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause size={22} color={theme.colors.textPrimary} />
              ) : (
                <Play size={22} color={theme.colors.textPrimary} fill={theme.colors.textPrimary} />
              )}
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.controlButton, pressed && styles.controlButtonPressed]}
              onPress={(e) => {
                e.stopPropagation?.();
                skipNext();
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Skip to next track"
            >
              <SkipForward size={22} color={theme.colors.textPrimary} />
            </Pressable>
          </View>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    paddingHorizontal: 12,
    paddingBottom: 8,
    backgroundColor: 'transparent',
  },
  container: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
  },
  containerPressed: {
    backgroundColor: '#2b3348',
  },
  progressTrack: {
    height: 2.5,
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  progressBar: {
    height: '100%',
    backgroundColor: theme.colors.primary,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 12,
  },
  artworkContainer: {
    width: 44,
    height: 44,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  artworkImage: {
    width: '100%',
    height: '100%',
  },
  metaContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  artist: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  controlButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlButtonPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
});
