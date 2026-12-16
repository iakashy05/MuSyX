import React, { memo, useLayoutEffect, useMemo, useState } from 'react';
import {
  Animated, FlatList, Image, Pressable, StyleSheet, Text, TouchableOpacity, View, useAnimatedValue,
} from 'react-native';
import { playbackModes } from './playbackModes';
import { ROW_HEIGHT } from './queueMotion';
import { slide, useQueueDrag } from './useQueueDrag';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import EllipsisVertical from 'lucide-react-native/icons/ellipsis-vertical';
import ListPlus from 'lucide-react-native/icons/list-plus';
import Music from 'lucide-react-native/icons/music';
import Play from 'lucide-react-native/icons/play';
import Trash2 from 'lucide-react-native/icons/trash';
import { useTrackArtwork } from '@/features/library/useTrackArtwork';
import { usePlayer, type PlayerContextType } from './PlayerContext';
import { useTrackActions } from '@/shell/TrackActionsContext';
import { CreatePlaylistModal } from '@/features/collections/CreatePlaylistModal';
import { usePlaylists } from '@/features/collections/PlaylistsContext';
import { visibleQueue } from './queueView';
import type { QueueEntry } from './nativePlaybackService';
import { theme } from '@/shared/theme';

const QueueTrack = memo(function QueueTrack({ entry, playing, artwork, onArtworkError }: {
  entry: QueueEntry;
  playing?: boolean;
  artwork: string | null;
  onArtworkError?: () => void;
}) {
  return (
    <View pointerEvents="none" style={styles.track}>
      <View style={styles.cover}>
        {artwork ? <Image resizeMethod="resize" fadeDuration={0} source={{ uri: artwork }} style={StyleSheet.absoluteFill} onError={onArtworkError} />
          : <Music size={17} color={theme.colors.textMuted} />}
        {playing && <View style={styles.coverIndicator}><Play size={13} color="#fff" fill="#fff" /></View>}
      </View>
      <View style={styles.trackText}>
        <Text style={[styles.song, playing && styles.currentSong]} numberOfLines={1}>{entry.track.title}</Text>
        <Text style={styles.artist} numberOfLines={1}>{entry.track.artist}</Text>
      </View>
    </View>
  );
});

function QueueRow({ children, id, index, hidden, playing, register }: {
  children: React.ReactNode;
  id: string;
  index: number;
  hidden: boolean;
  playing: boolean;
  register: (id: string, index: number, position: Animated.Value) => () => void;
}) {
  const translateY = useAnimatedValue(0);
  useLayoutEffect(() => register(id, index, translateY), [id, index, register, translateY]);

  return (
    <Animated.View
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      style={[styles.row, playing && styles.active, hidden && styles.hidden, { transform: [{ translateY }] }]}
    >
      {children}
    </Animated.View>
  );
}

type QueueItemProps = Pick<PlayerContextType, 'jumpToEntry' | 'moveEntry' | 'removeEntry'> &
  Pick<ReturnType<typeof useQueueDrag>, 'start' | 'isDragging' | 'registerRow'> & {
  item: QueueEntry;
  index: number;
  entries: QueueEntry[];
  current: number;
  currentEntryId?: string;
  hidden: boolean;
};

const QueueItem = memo(function QueueItem({ item, index, current, entries, currentEntryId,
  hidden, registerRow, start, isDragging, jumpToEntry, moveEntry, removeEntry }: QueueItemProps) {
  const trackActions = useTrackActions();
  const { artwork, onArtworkError } = useTrackArtwork(item.track);
  const playing = item.id === currentEntryId;
  const upcoming = index > current;
  const reorderable = upcoming && entries.length - current > 2;
  const accessibilityActions = [
    ...(index > current + 1 ? [{ name: 'moveUp', label: 'Move up' }] : []),
    ...(upcoming && index < entries.length - 1 ? [{ name: 'moveDown', label: 'Move down' }] : []),
  ];
  return (
    <QueueRow id={item.id} index={index} playing={playing} hidden={hidden} register={registerRow}>
      <Pressable
        style={({ pressed }) => [styles.meta, pressed && styles.pressed]}
        onPress={() => { if (!isDragging()) void jumpToEntry(item.id); }}
        onLongPress={reorderable ? (event) => start(item, index, event, artwork) : undefined}
        delayLongPress={240}
        accessibilityRole="button"
        accessibilityLabel={(playing ? 'Current song: ' : 'Play: ') + item.track.title}
        accessibilityHint={reorderable ? 'Hold and drag to reorder' : undefined}
        accessibilityActions={accessibilityActions}
        onAccessibilityAction={(event) => {
          if (!upcoming || isDragging()) return;
          const action = event.nativeEvent.actionName;
          const targetIndex = index + (action === 'moveUp' ? -1 : 1);
          const target = entries[targetIndex];
          if (target && targetIndex > current && (action === 'moveUp' || action === 'moveDown')) {
            void moveEntry(item.id, target.id);
          }
        }}
      >
        <QueueTrack entry={item} playing={playing} artwork={artwork} onArtworkError={onArtworkError} />
      </Pressable>
      <TouchableOpacity activeOpacity={0.72} style={styles.icon} accessibilityRole="button"
        accessibilityLabel={'Options for ' + item.track.title}
        onPress={() => !isDragging() && trackActions.openMenu(item.track, {
          nowPlaying: true,
          onRemoveFromQueue: upcoming ? () => { void removeEntry(item.id); } : undefined,
        })}>
        <EllipsisVertical size={19} color={theme.colors.textSecondary} />
      </TouchableOpacity>
    </QueueRow>
  );
});

export function QueuePanel({ closing, onClose, onHidden }: {
  closing: boolean;
  onClose: () => void;
  onHidden: () => void;
}) {
  const { entries: sessionEntries, currentEntryId, jumpToEntry, removeEntry, moveEntry,
    clearUpcoming, playbackMode, cyclePlaybackMode } = usePlayer();
  const { createPlaylist } = usePlaylists();
  const [toSave, setToSave] = useState<string[] | null>(null);
  const currentIndex = useMemo(() => sessionEntries.findIndex((entry) => entry.id === currentEntryId),
    [sessionEntries, currentEntryId]);
  const entries = useMemo(() => visibleQueue(sessionEntries, currentIndex),
    [currentIndex, sessionEntries]);
  const current = currentIndex < 0 ? -1 : 0;
  const { Icon: ModeIcon, label: modeLabel } = playbackModes[playbackMode];
  const { preview, registerRow, list, position, lift, start, handlers, isDragging, updateScrollOffset } =
    useQueueDrag(entries, current, currentEntryId, moveEntry);
  const sheetProgress = useAnimatedValue(0);

  useLayoutEffect(() => {
    const animation = slide(sheetProgress, closing ? 0 : 1, closing ? 145 : 205);
    animation.start(({ finished }) => {
      if (finished && closing) onHidden();
    });
    return () => animation.stop();
  }, [closing, onHidden, sheetProgress]);

  const motion = useMemo(() => ({
    opacity: sheetProgress,
    transform: [{ translateY: sheetProgress.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }],
  }), [sheetProgress]);

  return (
    <View style={styles.overlay} onStartShouldSetResponderCapture={() => closing}>
      <Animated.View pointerEvents="none" style={[styles.backdrop, { opacity: sheetProgress }]} />
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Dismiss queue" />
      <Animated.View accessibilityViewIsModal style={[styles.container, motion]}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>Queue</Text>
          <TouchableOpacity activeOpacity={0.72} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close queue" hitSlop={8}>
            <ChevronDown color={theme.colors.textSecondary} size={22} />
          </TouchableOpacity>
        </View>
        <View style={styles.toolbar}>
          <TouchableOpacity activeOpacity={0.72} style={styles.mode} onPress={cyclePlaybackMode}
            accessibilityRole="button" accessibilityLabel={modeLabel + ', change playback mode'}>
            <ModeIcon size={22} color={theme.colors.primary} />
            <Text style={styles.modeLabel}>{modeLabel}</Text>
          </TouchableOpacity>
          {entries.length > 0 && (
            <TouchableOpacity activeOpacity={0.72} disabled={!!preview}
              onPress={() => setToSave(entries.map(({ track }) => track.id))}
              style={styles.icon} accessibilityRole="button" accessibilityLabel="Save queue as playlist">
              <ListPlus size={20} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          )}
          {current < entries.length - 1 && (
            <TouchableOpacity activeOpacity={0.72} disabled={!!preview} onPress={clearUpcoming}
              style={styles.icon} accessibilityRole="button" accessibilityLabel="Clear upcoming">
              <Trash2 size={20} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
        <View
          style={styles.list}
          {...handlers}
        >
          <FlatList
            ref={list}
            data={entries}
            initialNumToRender={8}
            maxToRenderPerBatch={6}
            windowSize={7}
            extraData={preview}
            scrollEnabled={!preview}
            removeClippedSubviews={false}
            scrollEventThrottle={16}
            onScroll={(event) => updateScrollOffset(event.nativeEvent.contentOffset.y)}
            getItemLayout={(_, index) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index })}
            keyExtractor={(entry) => entry.id}
            renderItem={({ item, index }) => (
              <QueueItem item={item} index={index} current={current} entries={entries}
                currentEntryId={currentEntryId} hidden={preview?.entry.id === item.id}
                jumpToEntry={jumpToEntry} removeEntry={removeEntry} moveEntry={moveEntry}
                registerRow={registerRow} start={start} isDragging={isDragging} />
            )}
          />
          {preview && (
            <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants"
              style={[styles.row, styles.reordering, { transform: [{ translateY: position }, { scale: lift }] }]}>
              <View style={styles.meta}><QueueTrack entry={preview.entry} artwork={preview.artwork} /></View>
              <View style={styles.icon}><EllipsisVertical size={19} color={theme.colors.textSecondary} /></View>
            </Animated.View>
          )}
        </View>
      </Animated.View>
      {toSave && <CreatePlaylistModal visible title="Save queue as playlist"
        description={toSave.length + (toSave.length === 1 ? ' song' : ' songs')}
        onClose={() => setToSave(null)} onCreate={(name) => createPlaylist(name, { trackIds: toSave, source: 'queue' })} />}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.57)' },
  container: { height: '57%', backgroundColor: theme.colors.surfaceSubtle,
    borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingBottom: 10, overflow: 'hidden' },
  handle: { width: 32, height: 4, borderRadius: 2, backgroundColor: theme.colors.textMuted,
    alignSelf: 'center', marginTop: 9, marginBottom: 5 },
  list: { flex: 1, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 5 },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 41,
    paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border },
  mode: { flexDirection: 'row', alignItems: 'center', padding: 6, gap: 9 },
  modeLabel: { fontSize: 13, color: theme.colors.textSecondary, fontWeight: '600' },
  title: { flex: 1, fontSize: 22, fontWeight: '700', color: theme.colors.textPrimary },
  row: { height: ROW_HEIGHT, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', borderRadius: theme.borderRadius.md },
  active: { backgroundColor: theme.colors.primaryMuted },
  track: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cover: { width: 43, height: 43, borderRadius: 7, alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden', backgroundColor: theme.colors.surfaceElevated },
  coverIndicator: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.46)',
    alignItems: 'center', justifyContent: 'center' },
  trackText: { flex: 1 },
  currentSong: { color: theme.colors.primary },
  hidden: { opacity: 0 },
  reordering: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: theme.colors.surfaceElevated, elevation: 6 },
  meta: { flex: 1, height: ROW_HEIGHT, justifyContent: 'center' },
  pressed: { opacity: 0.72 },
  song: { color: theme.colors.textPrimary, fontWeight: '600' },
  artist: { color: theme.colors.textSecondary, fontSize: 12, marginTop: 4 },
  icon: { width: 42, height: 40, alignItems: 'center', justifyContent: 'center' },
});
