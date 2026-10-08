import React, { memo, useState, useEffect } from 'react';
import { StyleSheet, Text, View, Pressable, Image } from 'react-native';
import { Music, Play, Heart } from 'lucide-react-native';
import { useFavorites } from '@/hooks';
import { artworkService } from '@/services';
import { Track } from '@/types';
import { formatDuration } from '@/utils';
import { theme } from '@/theme';

interface TrackListItemProps {
  track: Track;
  isPlaying?: boolean;
  onPress?: (track: Track) => void;
}

export const TrackListItem = memo(function TrackListItem({
  track,
  isPlaying = false,
  onPress,
}: TrackListItemProps) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const [artworkUri, setArtworkUri] = useState<string | null>(track.artworkUri || null);
  const [imgError, setImgError] = useState(false);
  const isFav = isFavorite(track.id);
  const ext = track.extension ? track.extension.toUpperCase() : 'AUDIO';

  useEffect(() => {
    setImgError(false);
    setArtworkUri(track.artworkUri || null);

    if (track.artworkUri) {
      return;
    }

    let isMounted = true;
    if (artworkService.isAvailable() && track.uri) {
      artworkService.getArtwork(track.uri).then((art) => {
        if (isMounted) {
          setArtworkUri(art || null);
          if (art) {
            track.artworkUri = art;
          }
        }
      });
    }
    return () => {
      isMounted = false;
    };
  }, [track.id, track.uri, track.artworkUri]);

  const showArtwork = !!artworkUri && !imgError;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.container,
        pressed && styles.pressed,
        isPlaying && styles.playingContainer,
      ]}
      onPress={() => onPress?.(track)}
      accessibilityRole="button"
      accessibilityLabel={`Play ${track.title} by ${track.artist}`}
    >
      <View style={[styles.artworkContainer, isPlaying && !showArtwork && styles.artworkPlaying]}>
        {showArtwork && artworkUri ? (
          <>
            <Image
              source={{ uri: artworkUri }}
              style={styles.artworkImage}
              resizeMode="cover"
              onError={() => setImgError(true)}
            />
            {isPlaying && (
              <View style={styles.artworkPlayingOverlay}>
                <Play size={16} color="#ffffff" fill="#ffffff" />
              </View>
            )}
          </>
        ) : isPlaying ? (
          <Play size={18} color="#000000" fill="#000000" />
        ) : (
          <Music size={20} color={theme.colors.textSecondary} />
        )}
      </View>

      <View style={styles.infoContainer}>
        <Text style={[styles.title, isPlaying && styles.titlePlaying]} numberOfLines={1}>
          {track.title}
        </Text>
        <View style={styles.metaRow}>
          <Text style={styles.artist} numberOfLines={1}>
            {track.artist}
          </Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{ext}</Text>
          </View>
        </View>
      </View>

      <View style={styles.trailingContainer}>
        <Pressable
          style={({ pressed }) => [styles.favoriteButton, pressed && styles.favoriteButtonPressed]}
          onPress={(e) => {
            e.stopPropagation?.();
            toggleFavorite(track.id);
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={isFav ? 'Remove from favorites' : 'Add to favorites'}
        >
          <Heart
            size={17}
            color={isFav ? theme.colors.primary : theme.colors.textMuted}
            fill={isFav ? theme.colors.primary : 'transparent'}
          />
        </Pressable>
        <Text style={styles.duration}>{formatDuration(track.duration)}</Text>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: theme.borderRadius.md,
    marginHorizontal: 12,
    marginVertical: 3,
    backgroundColor: 'transparent',
  },
  pressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  playingContainer: {
    backgroundColor: theme.colors.primaryMuted,
  },
  artworkContainer: {
    width: 46,
    height: 46,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    overflow: 'hidden',
  },
  artworkImage: {
    width: '100%',
    height: '100%',
  },
  artworkPlayingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  artworkPlaying: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  infoContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.2,
    marginBottom: 4,
  },
  titlePlaying: {
    color: theme.colors.primary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  artist: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    flexShrink: 1,
  },
  badge: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  badgeText: {
    color: theme.colors.textMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  trailingContainer: {
    marginLeft: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  favoriteButton: {
    padding: 4,
    borderRadius: theme.borderRadius.full,
  },
  favoriteButtonPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  duration: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    minWidth: 32,
    textAlign: 'right',
  },
});
