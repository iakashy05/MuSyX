import { memo } from 'react';
import { StyleSheet, Text, View, Pressable, Image } from 'react-native';
import Music from 'lucide-react-native/icons/music';
import Play from 'lucide-react-native/icons/play';
import MoreVertical from 'lucide-react-native/icons/ellipsis-vertical';
import Check from 'lucide-react-native/icons/check';
import Circle from 'lucide-react-native/icons/circle';
import { useTrackArtwork } from './useTrackArtwork';
import { Track } from '@/shared/track';
import { theme } from '@/shared/theme';

interface TrackListItemProps {
  track: Track;
  isCurrent?: boolean;
  rowKey: string;
  index: number;
  onPress: (track: Track, index: number) => void;
  onMorePress: (track: Track, index: number) => void;
  onToggle: (key: string) => void;
  selected?: boolean;
}

export const TrackListItem = memo(function TrackListItem({
  track,
  isCurrent = false,
  onPress,
  onMorePress,
  rowKey,
  index,
  onToggle,
  selected,
}: TrackListItemProps) {
  const { artwork: artworkUri, onArtworkError } = useTrackArtwork(track);
  const showArtwork = !!artworkUri;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.container,
        (pressed || selected) && styles.pressed,
      ]}
      onPress={() => selected === undefined ? onPress(track, index) : onToggle(rowKey)}
      onLongPress={() => onToggle(rowKey)}
      accessibilityRole={selected === undefined ? 'button' : 'checkbox'}
      accessibilityState={selected === undefined ? undefined : { checked: selected }}
      accessibilityActions={selected === undefined ? [{ name: 'longpress', label: 'Select song' }] : undefined}
      onAccessibilityAction={(event) => { if (event.nativeEvent.actionName === 'longpress') onToggle(rowKey); }}
      accessibilityLabel={(selected === undefined ? "Play " : "") + track.title + " by " + track.artist}
    >
      {/* Artwork Thumbnail */}
      <View style={[styles.artworkContainer, isCurrent && !showArtwork && styles.artworkPlaying]}>
        {showArtwork && artworkUri ? (
          <>
            <Image
              resizeMethod="resize"
              source={{ uri: artworkUri }}
              style={styles.artworkImage}
              resizeMode="cover"
              onError={onArtworkError}
            />
            {isCurrent && (
              <View style={styles.artworkPlayingOverlay}>
                <Play size={16} color="#ffffff" fill="#ffffff" />
              </View>
            )}
          </>
        ) : isCurrent ? (
          <Play size={18} color="#000000" fill="#000000" />
        ) : (
          <Music size={20} color={theme.colors.textSecondary} />
        )}
      </View>

      {/* Track Info (Title + Artist) */}
      <View style={styles.infoContainer}>
        <Text style={[styles.title, isCurrent && styles.titlePlaying]} numberOfLines={1}>
          {track.title}
        </Text>
        <Text style={styles.artist} numberOfLines={1}>
          {track.artist || 'Unknown Artist'}
        </Text>
      </View>

      {/* Trailing: ONLY 3 dots menu button */}
      {selected !== undefined ? (
        <View style={styles.moreButton} accessible={false}>
          {selected ? <Check size={20} color={theme.colors.primary} /> : <Circle size={20} color={theme.colors.textMuted} />}
        </View>
      ) : <Pressable
        style={({ pressed }) => [styles.moreButton, pressed && styles.moreButtonPressed]}
        onPress={(e) => {
          e.stopPropagation?.();
          onMorePress(track, index);
        }}
        hitSlop={14}
        accessibilityRole="button"
        accessibilityLabel={`More options for ${track.title}`}
      >
        <MoreVertical size={20} color={theme.colors.textMuted} />
      </Pressable>}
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
