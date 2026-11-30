import React, { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Animated, Easing, FlatList, Image, Pressable, StyleSheet, Text, TouchableOpacity, View, useAnimatedValue,
} from 'react-native';
import type { GestureResponderEvent } from 'react-native';
import { ChevronDown, EllipsisVertical, Music, Play, Repeat, Repeat1, Shuffle, Trash2 } from 'lucide-react-native';
import { useTrackArtwork } from '@/hooks/useTrackArtwork';
import { usePlayer, useTrackActions } from '@/hooks';
import type { QueueEntry } from '@/services/nativePlaybackService';
import { theme } from '@/theme';

const ROW_HEIGHT = 64;
const TARGET_BUFFER = 5;
const EDGE = 64;

interface Drag {
  entry: QueueEntry;
  from: number;
  to: number;
  initialFingerY: number;
  initialTop: number;
  grabY: number;
  dy: number;
  settling: boolean;
  captured: boolean;
  renderedTop: number;
}

interface RowMotion {
  index: number;
  position: Animated.Value;
  target: number;
}

function rowShift(item: Drag | null, index: number) {
  if (!item) return 0;
  if (index > item.from && index <= item.to) return -ROW_HEIGHT;
  if (index < item.from && index >= item.to) return ROW_HEIGHT;
  return 0;
}

function slide(value: Animated.Value, toValue: number, duration = 145) {
  return Animated.timing(value, {
    toValue, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false,
  });
}

const QueueTrack = memo(function QueueTrack({ entry, playing }: { entry: QueueEntry; playing?: boolean }) {
  const { artwork, onArtworkError } = useTrackArtwork(entry.track);
  return (
    <View pointerEvents="none" style={styles.track}>
      <View style={styles.cover}>
        {artwork ? <Image source={{ uri: artwork }} style={StyleSheet.absoluteFill} onError={onArtworkError} />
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

export function QueuePanel({ onClose }: { onClose: () => void }) {
  const { entries: sessionEntries, currentEntryId, jumpToEntry, removeEntry, moveEntry,
    clearUpcoming, playbackMode, cyclePlaybackMode } = usePlayer();
  const trackActions = useTrackActions();
  const currentIndex = sessionEntries.findIndex((entry) => entry.id === currentEntryId);
  const entries = useMemo(() => currentIndex > 0 ? sessionEntries.slice(currentIndex) : sessionEntries,
    [currentIndex, sessionEntries]);
  const current = currentIndex < 0 ? -1 : 0;
  const ModeIcon = playbackMode === 'one' ? Repeat1 : playbackMode === 'shuffle' ? Shuffle : Repeat;
  const modeLabel = playbackMode === 'one' ? 'Repeat one' : playbackMode === 'shuffle' ? 'Shuffle' : 'Repeat all';
  const [preview, setPreview] = useState<QueueEntry | null>(null);
  const drag = useRef<Drag | null>(null);
  const rows = useRef(new Map<string, RowMotion>());
  const registerRow = useCallback((id: string, index: number, position: Animated.Value) => {
    const target = rowShift(drag.current, index);
    position.setValue(target);
    rows.current.set(id, { index, position, target });
    return () => {
      position.stopAnimation();
      rows.current.delete(id);
    };
  }, []);

  const animateRows = (item: Drag | null) => {
    for (const row of rows.current.values()) {
      const target = rowShift(item, row.index);
      if (target === row.target) continue;
      row.target = target;
      slide(row.position, target, 120).start();
    }
  };

  const list = useRef<FlatList<QueueEntry>>(null);
  const frame = useRef<number | null>(null);
  const viewport = useRef(0);
  const offset = useRef(0);
  const position = useAnimatedValue(0);
  const lift = useAnimatedValue(1);
  const sheetProgress = useAnimatedValue(0);

  useLayoutEffect(() => {
    const animation = slide(sheetProgress, 1, 210);
    animation.start();
    return () => animation.stop();
  }, [sheetProgress]);

  useLayoutEffect(() => {
    offset.current = 0;
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [currentEntryId]);

  useLayoutEffect(() => {
    setPreview(null);
    return () => {
      drag.current = null;
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      position.stopAnimation();
      lift.stopAnimation();
      for (const row of rows.current.values()) {
        row.target = 0;
        row.position.setValue(0);
      }
    };
  }, [currentEntryId, entries, lift, position]);

  const updatePosition = (item: Drag) => {
    const min = (current + 1) * ROW_HEIGHT;
    const max = (entries.length - 1) * ROW_HEIGHT;
    const contentTop = Math.max(min, Math.min(max, item.initialTop + item.dy + offset.current));
    const top = contentTop - offset.current;
    if (item.renderedTop !== top) {
      item.renderedTop = top;
      position.setValue(top);
    }
    const currentTarget = item.to * ROW_HEIGHT;
    const target = Math.abs(contentTop - currentTarget) > ROW_HEIGHT / 2 + TARGET_BUFFER
      ? Math.round(contentTop / ROW_HEIGHT) : item.to;
    if (item.to !== target) {
      item.to = target;
      animateRows(item);
    }
  };

  const start = (entry: QueueEntry, index: number, event: GestureResponderEvent) => {
    if (drag.current || viewport.current === 0) return;
    const { pageY, locationY } = event.nativeEvent;
    const initialTop = index * ROW_HEIGHT - offset.current;
    const item: Drag = {
      entry, from: index, to: index, initialFingerY: pageY,
      initialTop, renderedTop: initialTop, captured: false,
      grabY: Math.max(0, Math.min(ROW_HEIGHT, locationY)), dy: 0, settling: false,
    };
    drag.current = item;
    position.setValue(item.initialTop);
    lift.setValue(1);
    slide(lift, 1.025, 115).start();
    setPreview(entry);

    let lastFrame: number | undefined;
    const autoScroll = (now: number) => {
      if (drag.current !== item || item.settling) return;
      const elapsed = lastFrame === undefined ? 0 : Math.min(now - lastFrame, 32);
      lastFrame = now;
      const finger = item.initialTop + item.dy + item.grabY;
      const edge = Math.min(EDGE, viewport.current / 3);
      const direction = finger < edge ? (finger - edge) / edge
        : finger > viewport.current - edge ? (finger - (viewport.current - edge)) / edge : 0;
      const speed = Math.max(-1, Math.min(1, direction));
      const max = Math.max(0, entries.length * ROW_HEIGHT - viewport.current);
      const next = Math.max(0, Math.min(max, offset.current + speed * elapsed * 0.52));
      if (item.captured && next !== offset.current) {
        offset.current = next;
        list.current?.scrollToOffset({ offset: next, animated: false });
      }
      updatePosition(item);
      frame.current = requestAnimationFrame(autoScroll);
    };
    frame.current = requestAnimationFrame(autoScroll);
  };

  const move = (event: GestureResponderEvent) => {
    const item = drag.current;
    if (!item || item.settling) return;
    item.dy = event.nativeEvent.pageY - item.initialFingerY;
  };

  const finish = (commit: boolean) => {
    const item = drag.current;
    if (!item || item.settling) return;
    if (commit) updatePosition(item);
    item.settling = true;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;

    const destination = commit ? item.to : item.from;
    if (!commit) {
      item.to = item.from;
      animateRows(item);
    }
    Animated.parallel([
      slide(position, destination * ROW_HEIGHT - offset.current),
      slide(lift, 1),
    ]).start(async ({ finished }) => {
      if (!finished || drag.current !== item) return;
      const target = entries[destination];
      try {
        if (target && destination !== item.from) await moveEntry(item.entry.id, target.id);
      } finally {
        if (drag.current === item) {
          drag.current = null;
          animateRows(null);
          setPreview(null);
        }
      }
    });
  };

  return (
    <View style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Dismiss queue" />
      <Animated.View accessibilityViewIsModal style={[styles.container, { opacity: sheetProgress, transform: [{
        translateY: sheetProgress.interpolate({ inputRange: [0, 1], outputRange: [36, 0] }),
      }] }]}>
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
          {current < entries.length - 1 && (
            <TouchableOpacity activeOpacity={0.72} disabled={!!preview} onPress={clearUpcoming}
              style={styles.icon} accessibilityRole="button" accessibilityLabel="Clear upcoming">
              <Trash2 size={20} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
        <View
          style={styles.list}
          onLayout={(event) => { viewport.current = event.nativeEvent.layout.height; }}
          onMoveShouldSetResponderCapture={() => !!drag.current && !drag.current.settling}
          onResponderGrant={(event) => {
            if (drag.current) drag.current.captured = true;
            move(event);
          }}
          onResponderMove={move}
          onResponderRelease={(event) => { move(event); finish(true); }}
          onResponderTerminate={() => finish(false)}
          onResponderTerminationRequest={() => false}
          onTouchEnd={() => { if (!drag.current?.captured) finish(true); }}
          onTouchCancel={() => finish(false)}
        >
          <FlatList
            ref={list}
            data={entries}
            extraData={preview}
            scrollEnabled={!preview}
            removeClippedSubviews={false}
            scrollEventThrottle={16}
            onScroll={(event) => {
              if (!drag.current) offset.current = Math.max(0, event.nativeEvent.contentOffset.y);
            }}
            getItemLayout={(_, index) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index })}
            keyExtractor={(entry) => entry.id}
            renderItem={({ item, index }) => {
              const playing = item.id === currentEntryId;
              const upcoming = index > current;
              const reorderable = upcoming && entries.length - current > 2;
              const accessibilityActions = [
                ...(index > current + 1 ? [{ name: 'moveUp', label: 'Move up' }] : []),
                ...(upcoming && index < entries.length - 1 ? [{ name: 'moveDown', label: 'Move down' }] : []),
              ];
              return (
                <QueueRow id={item.id} index={index} playing={playing} hidden={preview?.id === item.id} register={registerRow}>
                  <Pressable
                    style={({ pressed }) => [styles.meta, pressed && styles.pressed]}
                    onPress={() => { if (!drag.current) void jumpToEntry(item.id); }}
                    onLongPress={reorderable ? (event) => start(item, index, event) : undefined}
                    delayLongPress={240}
                    accessibilityRole="button"
                    accessibilityLabel={(playing ? 'Current song: ' : 'Play: ') + item.track.title}
                    accessibilityHint={reorderable ? 'Hold and drag to reorder' : undefined}
                    accessibilityActions={accessibilityActions}
                    onAccessibilityAction={(event) => {
                      if (!upcoming || drag.current) return;
                      const action = event.nativeEvent.actionName;
                      const targetIndex = index + (action === 'moveUp' ? -1 : 1);
                      const target = entries[targetIndex];
                      if (target && targetIndex > current && (action === 'moveUp' || action === 'moveDown')) {
                        void moveEntry(item.id, target.id);
                      }
                    }}
                  >
                    <QueueTrack entry={item} playing={playing} />
                  </Pressable>
                  <TouchableOpacity activeOpacity={0.72} style={styles.icon} disabled={!!preview} accessibilityRole="button"
                    accessibilityLabel={'Options for ' + item.track.title}
                    onPress={() => trackActions?.openMenu(item.track, {
                      nowPlaying: true,
                      onRemoveFromQueue: upcoming ? () => { void removeEntry(item.id); } : undefined,
                    })}>
                    <EllipsisVertical size={19} color={theme.colors.textSecondary} />
                  </TouchableOpacity>
                </QueueRow>
              );
            }}
          />
          {preview && (
            <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants"
              style={[styles.row, styles.reordering, { transform: [{ translateY: position }, { scale: lift }] }]}>
              <View style={styles.meta}><QueueTrack entry={preview} /></View>
              <View style={styles.icon}><EllipsisVertical size={19} color={theme.colors.textSecondary} /></View>
            </Animated.View>
          )}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.57)' },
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
