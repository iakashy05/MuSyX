import React, { memo, useState, useEffect } from 'react';
import { StyleSheet, Text, View, Pressable, Image } from 'react-native';
import { Music, Play, MoreVertical } from 'lucide-react-native';
import { useTrackActions } from '@/hooks';
import { artworkService } from '@/services';
import { Track } from '@/types';
import { theme } from '@/theme';

interface TrackListItemProps {
  track: Track;
  isPlaying?: boolean;
  onPress?: (track: Track) => void;
  onMorePress?: (track: Track) => void;
}

export const TrackListItem = memo(function TrackListItem({
  track,
  isPlaying = false,
  onPress,
  onMorePress,
}: TrackListItemProps) {
  const trackActions = useTrackActions();
  const [artworkUri, setArtworkUri] = useState<string | null>(track.artworkUri || null);
  const [imgError, setImgError] = useState(false);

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
      {/* Artwork Thumbnail */}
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

      {/* Track Info (Title + Artist) */}
      <View style={styles.infoContainer}>
        <Text style={[styles.title, isPlaying && styles.titlePlaying]} numberOfLines={1}>
          {track.title}
        </Text>
        <Text style={styles.artist} numberOfLines={1}>
          {track.artist || 'Unknown Artist'}
        </Text>
      </View>

      {/* Trailing: ONLY 3 dots menu button */}
      <Pressable
        style={({ pressed }) => [styles.moreButton, pressed && styles.moreButtonPressed]}
        onPress={(e) => {
          e.stopPropagation?.();
          if (onMorePress) {
            onMorePress(track);
          } else if (trackActions) {
            trackActions.openMenu(track);
          }
        }}
        hitSlop={14}
        accessibilityRole="button"
        accessibilityLabel={`More options for ${track.title}`}
      >
        <MoreVertical size={20} color={theme.colors.textMuted} />
      </Pressable>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 64,
    paddingHorizontal: 16,
    borderRadius: theme.borderRadius.md,
    marginHorizontal: 10,
    marginVertical: 2,
    backgroundColor: 'transparent',
  },
  pressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  playingContainer: {
    backgroundColor: theme.colors.primaryMuted,
  },
  artworkContainer: {
    width: 48,
    height: 48,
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
    paddingRight: 8,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.1,
    marginBottom: 4,
  },
  titlePlaying: {
    color: theme.colors.primary,
  },
  artist: {
    color: theme.colors.textSecondary,
    fontSize: 13,
  },
  moreButton: {
    padding: 8,
    borderRadius: theme.borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreButtonPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
});
