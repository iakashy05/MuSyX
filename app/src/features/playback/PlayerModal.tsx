import { ToastModal } from '@/shared/toast/ToastHost';
import { useCallback, useState } from 'react';
import {
  Animated,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Platform,
  StatusBar as RNStatusBar,
  useWindowDimensions,
  Image,
} from 'react-native';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import Play from 'lucide-react-native/icons/play';
import Pause from 'lucide-react-native/icons/pause';
import SkipForward from 'lucide-react-native/icons/skip-forward';
import SkipBack from 'lucide-react-native/icons/skip-back';
import ListMusic from 'lucide-react-native/icons/list-music';
import Music from 'lucide-react-native/icons/music';
import Heart from 'lucide-react-native/icons/heart';
import EllipsisVertical from 'lucide-react-native/icons/ellipsis-vertical';
import { usePlayer } from './PlayerContext';
import { useFavorites } from '@/features/collections/FavoritesContext';
import { useTrackActions } from '@/shell/TrackActionsContext';
import { useTrackArtwork } from '@/features/library/useTrackArtwork';
import { QueuePanel } from './QueuePanel';
import { playbackModes } from './playbackModes';
import { SeekBar } from './SeekBar';
import { useNowPlaying } from './NowPlayingVisibility';
import { usePlayerDismissal } from './usePlayerDismissal';
import { theme } from '@/shared/theme';

export function PlayerModal({ onGoToSong }: { onGoToSong: (id: string) => void }) {
  const {
    currentTrack,
    isPlaying,
    currentEntryId,
    error,
    playbackMode,
    togglePlayPause,
    seekTo,
    skipNext,
    skipPrevious,
    cyclePlaybackMode,
  } = usePlayer();

  const { Icon: ModeIcon, label: modeLabel } = playbackModes[playbackMode];
  const { isModalVisible, closeModal } = useNowPlaying();
  const { isFavorite, toggleFavorite } = useFavorites();
  const trackActions = useTrackActions();
  const [queue, setQueue] = useState<'open' | 'closing' | null>(null);
  const queueVisible = queue !== null;
  const { width, height } = useWindowDimensions();
  const open = isModalVisible && !!currentTrack;
  const closeQueue = useCallback(() => setQueue('closing'), []);
  const hideQueue = useCallback(() => setQueue(null), []);
  const { presented, translateY, ignoreSeek, cancelScrub, gestureHandlers } = usePlayerDismissal({
    open, queueVisible, height, closeModal, onHidden: hideQueue,
  });
  const artworkSize = Math.max(100, Math.min(width - 48, height - 366, 360));
  const { artwork: modalArtwork, onArtworkError } = useTrackArtwork(open || presented ? currentTrack : null, true);
  if (!currentTrack || (!open && !presented)) {
    return null;
  }

  const showArtwork = !!modalArtwork;

  const isFav = isFavorite(currentTrack.id);
  return (
    <ToastModal
      visible={open || presented}
      hardwareAccelerated
      animationType="none"
      transparent={true}
      statusBarTranslucent={true}
      onRequestClose={() => queueVisible ? closeQueue() : closeModal()}
    >
      {/* Observe touch events even when a child such as the slider keeps responder ownership. */}
      <View
        collapsable={false}
        style={styles.gestureRoot}
        {...gestureHandlers}
      >
        <Animated.View
          pointerEvents={open ? 'auto' : 'none'}
          style={[styles.modalContainer, { transform: [{ translateY }] }]}
        >
          <View style={styles.panel} accessibilityElementsHidden={queueVisible}
            importantForAccessibility={queueVisible ? "no-hide-descendants" : "auto"}>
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
              <TouchableOpacity
                activeOpacity={0.72}
                style={styles.dismissButton}
                accessibilityRole="button"
                accessibilityLabel="More song options"
                onPress={() => trackActions?.openMenu(currentTrack, { nowPlaying: true, onGoToSong: () => onGoToSong(currentTrack.id) })}
              >
                <EllipsisVertical size={24} color={theme.colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={styles.trackBody}>
              <View style={styles.artworkSection} pointerEvents="none">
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

            <View>
              {/* Seeker / Slider */}
              <SeekBar active={open && !queueVisible} currentEntryId={currentEntryId}
                trackDuration={currentTrack.duration || 0} ignoreSeek={ignoreSeek} cancelScrub={cancelScrub} seekTo={seekTo} />
              {/* Playback controls */}
              <View style={styles.controlsSection}>
                <TouchableOpacity
                  activeOpacity={0.72}
                  style={styles.secondaryControl}
                  onPress={() => { void cyclePlaybackMode(); }}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={modeLabel}
                  accessibilityHint="Change playback mode"
                >
                  <ModeIcon size={22} color={theme.colors.textPrimary} />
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
                  onPress={() => setQueue('open')}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Current Queue"
                >
                  <ListMusic size={22} color={theme.colors.textPrimary} />
                </TouchableOpacity>
              </View>

              {error && <Text accessibilityLiveRegion="polite" numberOfLines={2} style={styles.statusText}>{error}</Text>}
            </View>
          </View>
        </Animated.View>
        {open && queueVisible && <QueuePanel closing={queue === 'closing'} onClose={closeQueue} onHidden={hideQueue} />}
      </View>
    </ToastModal>
  );
}

const styles = StyleSheet.create({
  statusText: { color: theme.colors.textSecondary, fontSize: 12, textAlign: 'center' },
  modalContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
    paddingTop: Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) + 12 : 44,
    paddingHorizontal: 24,
    paddingBottom: 22,
  },
  gestureRoot: { flex: 1 },
  panel: { flex: 1 },
  trackBody: { flex: 1, justifyContent: 'flex-end', paddingBottom: 55 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    marginTop: 20,
    marginBottom: 2,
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
  controlsSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 12,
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
    width: 76,
    height: 76,
    borderRadius: 38,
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
