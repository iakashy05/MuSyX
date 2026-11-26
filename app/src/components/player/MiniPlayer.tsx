import React from 'react';
import { StyleSheet, View, Text, Pressable, Image } from 'react-native';
import { Play, Pause, SkipForward, Music } from 'lucide-react-native';
import { usePlayer, usePlaybackProgress } from '@/hooks';
import { useTrackArtwork } from '@/hooks/useTrackArtwork';
import { feedback } from '@/services/nativePlaybackService';
import { theme } from '@/theme';

export function MiniPlayer() {
  const {
    currentTrack,
    isPlaying,
    currentEntryId,
    error,
    togglePlayPause,
    skipNext,
    openModal,
  } = usePlayer();

  const { artwork: miniArtwork, onArtworkError } = useTrackArtwork(currentTrack);
  const progress = usePlaybackProgress();
  const position = progress.entryId === currentEntryId ? progress.position : 0;
  const duration = progress.entryId === currentEntryId ? progress.duration : 0;

  if (!currentTrack) {
    return null;
  }

  const progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (position / duration) * 100)) : 0;
  const showArtwork = !!miniArtwork;

  return (
    <View style={styles.outerContainer}>
      <Pressable
        style={({ pressed }) => [styles.container, pressed && styles.containerPressed]}
        onPress={() => { feedback(); openModal(); }}
        accessibilityRole="button"
        accessibilityLabel={`Now playing ${currentTrack.title} by ${error || currentTrack.artist}. Tap to open full player.`}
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
                onError={onArtworkError}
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

          {/* Quick Playback Controls */}
          <View style={styles.controlsRow}>
            {/* Play/Pause Glass Button */}
            <Pressable
              style={({ pressed }) => [styles.playButton, pressed && styles.playButtonPressed]}
              onPress={(e) => {
                e.stopPropagation?.();
                feedback();
                void togglePlayPause();
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause size={20} color="#ffffff" fill="#ffffff" />
              ) : (
                <Play size={20} color="#ffffff" fill="#ffffff" style={{ marginLeft: 2 }} />
              )}
            </Pressable>

            {/* Next Track Button */}
            <Pressable
              style={({ pressed }) => [styles.skipButton, pressed && styles.skipButtonPressed]}
              onPress={(e) => {
                e.stopPropagation?.();
                feedback();
                void skipNext();
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Skip to next track"
            >
              <SkipForward size={22} color="#ffffff" fill="#ffffff" />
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
    paddingBottom: 6,
    backgroundColor: 'transparent',
  },
  container: {
    backgroundColor: 'rgba(28, 35, 51, 0.92)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  containerPressed: {
    backgroundColor: 'rgba(35, 44, 64, 0.96)',
  },
  progressTrack: {
    height: 2,
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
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
    borderRadius: 10,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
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
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.1,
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
    gap: 10,
  },
  playButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButtonPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  skipButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipButtonPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
});
