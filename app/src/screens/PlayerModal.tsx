import React, { useState, useEffect, useMemo } from 'react';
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
  Timer,
} from 'lucide-react-native';
import { usePlayer, useFavorites, usePlaybackProgress } from '@/hooks';
import { useTrackArtwork } from '@/hooks/useTrackArtwork';
import { feedback } from '@/services/nativePlaybackService';
import { QueuePanel } from '@/components/player/QueuePanel';
import { Slider } from '@/components/ui';
import { formatDuration } from '@/utils';
import { theme } from '@/theme';

const { width } = Dimensions.get('window');
const ARTWORK_SIZE = Math.min(width - 64, 320);

export function PlayerModal() {
  const {
    currentTrack,
    isPlaying,
    currentEntryId,
    error,
    sleepRemaining,
    setSleepTimer,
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
  const { artwork: modalArtwork, onArtworkError } = useTrackArtwork(isModalVisible ? currentTrack : null);
  const [panel, setPanel] = useState<'queue' | 'sleep' | null>(null);
  const progress = usePlaybackProgress(isModalVisible);
  const position = progress.entryId === currentEntryId ? progress.position : 0;
  const duration = progress.entryId === currentEntryId ? progress.duration : 0;
  useEffect(() => { if (!isModalVisible) setPanel(null); }, [isModalVisible]);
  useEffect(() => { setIsScrubbing(false); }, [currentEntryId]);

  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => dy > 12 && dy > Math.abs(dx) * 1.4,
    onPanResponderRelease: (_, { dy, vy }) => {
      if (dy > 96 || (dy > 40 && vy > 0.7)) {
        feedback('confirm');
        closeModal();
      }
    },
  }), [closeModal]);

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
      visible={isModalVisible}
      animationType="slide"
      transparent={true}
      statusBarTranslucent={true}
      onRequestClose={() => panel ? setPanel(null) : closeModal()}
    >
      <View style={styles.modalContainer}>
        {panel === 'queue' ? <QueuePanel onClose={() => setPanel(null)} /> : panel === 'sleep' ? (
          <View style={styles.sleepPanel}>
            <Pressable accessibilityRole="button" accessibilityLabel="Close sleep timer" onPress={() => setPanel(null)}>
              <ChevronDown size={28} color={theme.colors.textPrimary} />
            </Pressable>
            <Text style={styles.title}>Sleep timer</Text>
            {sleepRemaining > 0 && <Text style={styles.artist}>Timer active</Text>}
            {[15, 30, 45, 60, 0].map((minutes) => (
              <Pressable key={minutes} accessibilityRole="button" style={styles.sleepOption} onPress={() => {
                feedback("confirm");
                void setSleepTimer(minutes);
                setPanel(null);
              }}>
                <Text style={styles.artist}>{minutes ? minutes + ' minutes' : 'Turn off timer'}</Text>
              </Pressable>
            ))}
          </View>
        ) : <>
        {/* Top Header Bar */}
        <View style={styles.header} {...swipe.panHandlers}>
          <Pressable
            style={({ pressed }) => [styles.dismissButton, pressed && styles.iconButtonPressed]}
            onPress={() => { feedback(); closeModal(); }}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Close player"
          >
            <ChevronDown size={28} color={theme.colors.textPrimary} />
          </Pressable>
        </View>

        {/* Center Artwork Card */}
        <View style={styles.artworkSection} {...swipe.panHandlers}>
          <View style={[styles.artworkCard, { width: ARTWORK_SIZE, height: ARTWORK_SIZE }]}>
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
            <Pressable
              style={({ pressed }) => [styles.favoriteModalButton, pressed && styles.iconButtonPressed]}
              onPress={() => { feedback('confirm'); void toggleFavorite(currentTrack.id); }}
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

        {/* Playback controls */}
        <View style={styles.controlsSection}>
          <Pressable
            style={({ pressed }) => [styles.secondaryControl, pressed && styles.iconButtonPressed]}
            onPress={() => { feedback('confirm'); void cyclePlaybackMode(); }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={playbackMode === "one" ? "Repeat one" : playbackMode === "shuffle" ? "Shuffle" : "Loop"}
            accessibilityHint="Change playback mode"
          >
            {playbackMode === "one" ? <Repeat1 size={22} color={theme.colors.textPrimary} />
              : playbackMode === "shuffle" ? <Shuffle size={22} color={theme.colors.textPrimary} />
                : <Repeat size={22} color={theme.colors.textPrimary} />}
          </Pressable>

          {/* Previous Track */}
          <Pressable
            style={({ pressed }) => [styles.secondaryControl, pressed && styles.iconButtonPressed]}
            onPress={() => { feedback(); void skipPrevious(); }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Previous song"
          >
            <SkipBack size={28} color={theme.colors.textPrimary} fill={theme.colors.textPrimary} />
          </Pressable>

          {/* Big Play / Pause Button */}
          <Pressable
            style={({ pressed }) => [styles.playPauseButton, pressed && styles.playPauseButtonPressed]}
            onPress={() => { feedback(); void togglePlayPause(); }}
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
            onPress={() => { feedback(); void skipNext(); }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Next song"
          >
            <SkipForward size={28} color={theme.colors.textPrimary} fill={theme.colors.textPrimary} />
          </Pressable>

          {/* Queue */}
          <Pressable
            style={({ pressed }) => [styles.secondaryControl, pressed && styles.iconButtonPressed]}
            onPress={() => { feedback(); setPanel('queue'); }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Current Queue"
          >
            <ListMusic size={22} color={theme.colors.textPrimary} />
          </Pressable>
        </View>

        {/* Bottom Audio Info Footer */}
        <View style={styles.footerSection}>
          {error && <Text accessibilityLiveRegion="polite" numberOfLines={2} style={styles.statusText}>{error}</Text>}
          <Pressable accessibilityRole="button" accessibilityLabel="Sleep timer"
            onPress={() => { feedback(); setPanel('sleep'); }} style={styles.footerAction}>
            <Timer size={20} color={sleepRemaining ? theme.colors.primary : theme.colors.textMuted} />
          </Pressable>
        </View>
        </>}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sleepPanel: { flex: 1, gap: 16 },
  sleepOption: { backgroundColor: theme.colors.surfaceElevated, padding: 14, borderRadius: theme.borderRadius.md },
  statusText: { flex: 1, color: theme.colors.textSecondary, fontSize: 12, textAlign: 'center' },
  footerAction: { padding: 8 },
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
  footerSection: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 12 },
});
