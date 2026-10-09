import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  Pressable,
  Platform,
  StatusBar as RNStatusBar,
  Dimensions,
  Image,
} from 'react-native';
import {
  ChevronDown,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Shuffle,
  Repeat,
  Repeat1,
  ListMusic,
  Music,
  Heart,
} from 'lucide-react-native';
import { usePlayer, useFavorites } from '@/hooks';
import { artworkService } from '@/services';
import { Slider } from '@/components/ui';
import { formatDuration } from '@/utils';
import { theme } from '@/theme';

const { width } = Dimensions.get('window');
const ARTWORK_SIZE = Math.min(width - 64, 320);

export function PlayerModal() {
  const {
    currentTrack,
    isPlaying,
    position,
    duration,
    repeatMode,
    isShuffle,
    isModalVisible,
    togglePlayPause,
    seekTo,
    skipNext,
    skipPrevious,
    cyclePlaybackMode,
    closeModal,
  } = usePlayer();

  const { isFavorite, toggleFavorite } = useFavorites();

  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubValue, setScrubValue] = useState(0);
  const [imgError, setImgError] = useState(false);
  const [modalArtwork, setModalArtwork] = useState<string | null>(currentTrack?.artworkUri || null);

  useEffect(() => {
    setImgError(false);
    setModalArtwork(currentTrack?.artworkUri || null);

    if (currentTrack?.artworkUri) {
      return;
    }

    let isMounted = true;
    if (artworkService.isAvailable() && currentTrack?.uri) {
      artworkService.getArtwork(currentTrack.uri).then((art) => {
        if (isMounted) {
          setModalArtwork(art || null);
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

  const showArtwork = !!modalArtwork && !imgError;

  const isFav = isFavorite(currentTrack.id);
  const effectiveDuration = duration > 0 ? duration : currentTrack.duration || 0;
  const currentDisplayPosition = isScrubbing ? scrubValue : position;

  const handleValueChange = (val: number) => {
    setIsScrubbing(true);
    setScrubValue(val);
  };

  const handleSlidingComplete = async (val: number) => {
    setIsScrubbing(false);
    await seekTo(val);
  };

  return (
    <Modal
      visible={isModalVisible}
      animationType="slide"
      transparent={true}
      statusBarTranslucent={true}
      onRequestClose={closeModal}
    >
      <View style={styles.modalContainer}>
        {/* Top Header Bar */}
        <View style={styles.header}>
          <Pressable
            style={({ pressed }) => [styles.dismissButton, pressed && styles.iconButtonPressed]}
            onPress={closeModal}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Close player"
          >
            <ChevronDown size={28} color={theme.colors.textPrimary} />
          </Pressable>
        </View>

        {/* Center Artwork Card */}
        <View style={styles.artworkSection}>
          <View style={[styles.artworkCard, { width: ARTWORK_SIZE, height: ARTWORK_SIZE }]}>
            {showArtwork && modalArtwork ? (
              <Image
                source={{ uri: modalArtwork }}
                style={styles.fullArtworkImage}
                resizeMode="cover"
                onError={() => setImgError(true)}
              />
            ) : (
              /* Vinyl aesthetic rings fallback */
              <View style={styles.vinylRingOuter}>
                <View style={styles.vinylRingInner}>
                  <View style={styles.artworkCenterIcon}>
                    <Music size={64} color={theme.colors.primary} />
                  </View>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Track Title, Artist & Actions */}
        <View style={styles.metaSection}>
          <View style={styles.metaTextWrapper}>
            <Text style={styles.title} numberOfLines={2}>
              {currentTrack.title}
            </Text>
            <Text style={styles.artist} numberOfLines={1}>
              {currentTrack.artist}
            </Text>
          </View>
          <View style={styles.metaActionsRow}>
            <Pressable
              style={({ pressed }) => [styles.favoriteModalButton, pressed && styles.iconButtonPressed]}
              onPress={() => toggleFavorite(currentTrack.id)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={isFav ? 'Remove from favorites' : 'Add to favorites'}
            >
              <Heart
                size={24}
                color={isFav ? theme.colors.primary : theme.colors.textMuted}
                fill={isFav ? theme.colors.primary : 'transparent'}
              />
            </Pressable>
          </View>
        </View>

        {/* Seeker / Slider */}
        <View style={styles.seekerSection}>
          <Slider
            value={Math.max(0, Math.min(currentDisplayPosition, effectiveDuration))}
            minimumValue={0}
            maximumValue={effectiveDuration > 0 ? effectiveDuration : 1}
            step={1}
            onValueChange={handleValueChange}
            onSlidingComplete={handleSlidingComplete}
          />
          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{formatDuration(currentDisplayPosition)}</Text>
            <Text style={styles.timeText}>{formatDuration(effectiveDuration)}</Text>
          </View>
        </View>

        {/* Control Buttons (Playback Mode, Previous, Play/Pause, Next, Queue) */}
        <View style={styles.controlsSection}>
          {/* Playback Mode (cycles: shuffle -> loop -> loop 1) */}
          <Pressable
            style={({ pressed }) => [styles.secondaryControl, pressed && styles.iconButtonPressed]}
            onPress={cyclePlaybackMode}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Playback mode: ${isShuffle ? 'Shuffle' : repeatMode === 'one' ? 'Repeat current track' : 'Repeat all'}`}
          >
            {isShuffle ? (
              <Shuffle size={22} color={theme.colors.primary} />
            ) : repeatMode === 'one' ? (
              <Repeat1 size={22} color={theme.colors.primary} />
            ) : (
              <Repeat size={22} color="#ffffff" />
            )}
            {(isShuffle || repeatMode === 'one') && <View style={styles.activeDot} />}
          </Pressable>

          {/* Previous Track */}
          <Pressable
            style={({ pressed }) => [styles.secondaryControl, pressed && styles.iconButtonPressed]}
            onPress={skipPrevious}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Previous song"
          >
            <SkipBack size={28} color={theme.colors.textPrimary} fill={theme.colors.textPrimary} />
          </Pressable>

          {/* Big Play / Pause Button */}
          <Pressable
            style={({ pressed }) => [styles.playPauseButton, pressed && styles.playPauseButtonPressed]}
            onPress={togglePlayPause}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause size={32} color="#ffffff" fill="#ffffff" />
            ) : (
              <Play size={32} color="#ffffff" fill="#ffffff" style={{ marginLeft: 3 }} />
            )}
          </Pressable>

          {/* Next Track */}
          <Pressable
            style={({ pressed }) => [styles.secondaryControl, pressed && styles.iconButtonPressed]}
            onPress={skipNext}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Next song"
          >
            <SkipForward size={28} color={theme.colors.textPrimary} fill={theme.colors.textPrimary} />
          </Pressable>

          {/* Queue Button (Static for now) */}
          <Pressable
            style={({ pressed }) => [styles.secondaryControl, pressed && styles.iconButtonPressed]}
            onPress={() => {}}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Current Queue"
          >
            <ListMusic size={22} color={theme.colors.textPrimary} />
          </Pressable>
        </View>

        {/* Bottom Audio Info Footer */}
        <View style={styles.footerSection}>
          <Text style={styles.footerAppBadge}>MuSyX</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
    paddingTop: Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) + 12 : 44,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginBottom: 16,
  },
  dismissButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  artworkSection: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 12,
  },
  artworkCard: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.xl,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 18,
    elevation: 16,
    overflow: 'hidden',
  },
  fullArtworkImage: {
    width: '100%',
    height: '100%',
  },
  vinylRingOuter: {
    width: '85%',
    height: '85%',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vinylRingInner: {
    width: '70%',
    height: '70%',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  artworkCenterIcon: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 12,
  },
  metaTextWrapper: {
    flex: 1,
    marginRight: 16,
  },
  metaActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  favoriteModalButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  artist: {
    color: theme.colors.textSecondary,
    fontSize: 16,
    fontWeight: '500',
  },
  seekerSection: {
    marginVertical: 4,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginTop: -4,
  },
  timeText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  controlsSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 12,
    paddingHorizontal: 8,
  },
  secondaryControl: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.colors.primary,
    position: 'absolute',
    bottom: 6,
  },
  playPauseButton: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  playPauseButtonPressed: {
    transform: [{ scale: 0.96 }],
    backgroundColor: theme.colors.primaryDark,
  },
  footerSection: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  footerAppBadge: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
  },
});
