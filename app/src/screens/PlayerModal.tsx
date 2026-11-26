import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  Platform,
  StatusBar as RNStatusBar,
  useWindowDimensions,
  useAnimatedValue,
  Image,
  PanResponder,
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
import { usePlayer, useFavorites, usePlaybackProgress } from '@/hooks';
import { useTrackArtwork } from '@/hooks/useTrackArtwork';
import { useScreenTransition } from '@/hooks/useScreenTransition';
import { QueuePanel } from '@/components/player/QueuePanel';
import { Slider } from '@/components/ui';
import { formatDuration } from '@/utils';
import { theme } from '@/theme';

export function PlayerModal() {
  const {
    currentTrack,
    isPlaying,
    currentEntryId,
    error,
    playbackMode,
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
  const [queueVisible, setQueueVisible] = useState(false);
  const [presented, setPresented] = useState(false);
  const hasPresented = useRef(false);
  const { width, height } = useWindowDimensions();
  const translateY = useAnimatedValue(height);
  const panelTransition = useScreenTransition(queueVisible ? 'queue' : 'player');
  const open = isModalVisible && !!currentTrack;
  const artworkSize = Math.min(width - 64, height * 0.42, 320);
  const { artwork: modalArtwork, onArtworkError } = useTrackArtwork(open || presented ? currentTrack : null);
  const progress = usePlaybackProgress(open && !queueVisible);
  const position = progress.entryId === currentEntryId ? progress.position : 0;
  const duration = progress.entryId === currentEntryId ? progress.duration : 0;

  useLayoutEffect(() => {
    if (!open && !hasPresented.current) {
      translateY.setValue(height);
      return;
    }
    if (open) {
      hasPresented.current = true;
      setPresented(true);
    }
    const animation = Animated.timing(translateY, {
      toValue: open ? 0 : height,
      duration: open ? 240 : 195,
      easing: Easing.out(Easing.cubic),
      isInteraction: false,
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished && !open) {
        hasPresented.current = false;
        setPresented(false);
        setQueueVisible(false);
      }
    });
    return () => animation.stop();
  }, [height, open, translateY]);
  useEffect(() => { setIsScrubbing(false); }, [currentEntryId]);

  const swipe = useMemo(() => {
    const restore = () => {
      Animated.timing(translateY, {
        toValue: 0, duration: 170, easing: Easing.out(Easing.cubic),
        isInteraction: false, useNativeDriver: true,
      }).start();
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => open && dy > 10 && dy > Math.abs(dx) * 1.4,
      onPanResponderGrant: () => translateY.stopAnimation(),
      onPanResponderMove: (_, { dy }) => translateY.setValue(Math.max(0, dy)),
      onPanResponderRelease: (_, { dy, vy }) => {
        if (dy > 96 || (dy > 38 && vy > 0.65)) closeModal();
        else restore();
      },
      onPanResponderTerminate: restore,
    });
  }, [closeModal, open, translateY]);

  if (!currentTrack) {
    return null;
  }

  const showArtwork = !!modalArtwork;

  const isFav = isFavorite(currentTrack.id);
  const effectiveDuration = duration > 0 ? duration : currentTrack.duration || 0;
  const currentDisplayPosition = isScrubbing ? scrubValue : Math.min(position, effectiveDuration || position);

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
      visible={open || presented}
      animationType="none"
      transparent={true}
      statusBarTranslucent={true}
      onRequestClose={() => queueVisible ? setQueueVisible(false) : closeModal()}
    >
      <Animated.View
        pointerEvents={open ? 'auto' : 'none'}
        style={[styles.modalContainer, { transform: [{ translateY }] }]}
      >
        <Animated.View style={[styles.panel, panelTransition]}>
          {queueVisible ? <QueuePanel onClose={() => setQueueVisible(false)} /> : <>
            <View style={styles.swipeArea} {...swipe.panHandlers}>
              <View style={styles.header}>
                <TouchableOpacity
                  activeOpacity={0.72}
                  style={styles.dismissButton}
                  onPress={closeModal}
                  hitSlop={12}
                  accessibilityRole="button"
                  accessibilityLabel="Close player"
                >
                  <ChevronDown size={28} color={theme.colors.textPrimary} />
                </TouchableOpacity>
              </View>

              {/* Center Artwork Card */}
              <View style={styles.artworkSection}>
                <View style={[styles.artworkCard, { width: artworkSize, height: artworkSize }]}>
                  {showArtwork && modalArtwork ? (
                    <Image
                      source={{ uri: modalArtwork }}
                      style={styles.fullArtworkImage}
                      resizeMode="cover"
                      onError={onArtworkError}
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
                  <TouchableOpacity
                    activeOpacity={0.72}
                    style={styles.favoriteModalButton}
                    onPress={() => { void toggleFavorite(currentTrack.id); }}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={isFav ? 'Remove from favorites' : 'Add to favorites'}
                  >
                    <Heart
                      size={24}
                      color={isFav ? theme.colors.primary : theme.colors.textMuted}
                      fill={isFav ? theme.colors.primary : 'transparent'}
                    />
                  </TouchableOpacity>
                </View>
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

            {/* Playback controls */}
            <View style={styles.controlsSection}>
              <TouchableOpacity
                activeOpacity={0.72}
                style={styles.secondaryControl}
                onPress={() => { void cyclePlaybackMode(); }}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={playbackMode === "one" ? "Repeat one" : playbackMode === "shuffle" ? "Shuffle" : "Loop"}
                accessibilityHint="Change playback mode"
              >
                {playbackMode === "one" ? <Repeat1 size={22} color={theme.colors.textPrimary} />
                  : playbackMode === "shuffle" ? <Shuffle size={22} color={theme.colors.textPrimary} />
                    : <Repeat size={22} color={theme.colors.textPrimary} />}
              </TouchableOpacity>

              {/* Previous Track */}
              <TouchableOpacity
                activeOpacity={0.72}
                style={styles.secondaryControl}
                onPress={() => { void skipPrevious(); }}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Previous song"
              >
                <SkipBack size={28} color={theme.colors.textPrimary} fill={theme.colors.textPrimary} />
              </TouchableOpacity>

              {/* Big Play / Pause Button */}
              <TouchableOpacity
                activeOpacity={0.72}
                style={styles.playPauseButton}
                onPress={() => { void togglePlayPause(); }}
                accessibilityRole="button"
                accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? (
                  <Pause size={32} color="#ffffff" fill="#ffffff" />
                ) : (
                  <Play size={32} color="#ffffff" fill="#ffffff" style={{ marginLeft: 3 }} />
                )}
              </TouchableOpacity>

              {/* Next Track */}
              <TouchableOpacity
                activeOpacity={0.72}
                style={styles.secondaryControl}
                onPress={() => { void skipNext(); }}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Next song"
              >
                <SkipForward size={28} color={theme.colors.textPrimary} fill={theme.colors.textPrimary} />
              </TouchableOpacity>

              {/* Queue */}
              <TouchableOpacity
                activeOpacity={0.72}
                style={styles.secondaryControl}
                onPress={() => setQueueVisible(true)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Current Queue"
              >
                <ListMusic size={22} color={theme.colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {error && <Text accessibilityLiveRegion="polite" numberOfLines={2} style={styles.statusText}>{error}</Text>}
          </>}
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  statusText: { color: theme.colors.textSecondary, fontSize: 12, textAlign: 'center' },
  modalContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
    paddingTop: Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) + 12 : 44,
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  panel: { flex: 1 },
  swipeArea: { flex: 1, justifyContent: 'space-between' },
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
});
