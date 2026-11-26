import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  Animated, Easing, FlatList, Pressable, StyleSheet, Text, TouchableOpacity, View, useAnimatedValue,
} from 'react-native';
import type { GestureResponderEvent } from 'react-native';
import { ChevronDown, Play, X } from 'lucide-react-native';
import { usePlayer } from '@/hooks';
import type { QueueEntry } from '@/services/nativePlaybackService';
import { theme } from '@/theme';

const ROW_HEIGHT = 58;
const EDGE = 64;

interface Preview {
  entry: QueueEntry;
  from: number;
  to: number;
}

interface Drag extends Preview {
  initialFingerY: number;
  initialTop: number;
  grabY: number;
  dy: number;
  settling: boolean;
}

function slide(value: Animated.Value, toValue: number, duration = 145) {
  return Animated.timing(value, {
    toValue, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false,
  });
}

function TrackText({ entry }: { entry: QueueEntry }) {
  return (
    <>
      <Text style={styles.song} numberOfLines={1}>{entry.track.title}</Text>
      <Text style={styles.artist} numberOfLines={1}>{entry.track.artist}</Text>
    </>
  );
}

function QueueRow({ children, shift, hidden, playing, dragging }: {
  children: React.ReactNode;
  shift: number;
  hidden: boolean;
  playing: boolean;
  dragging: boolean;
}) {
  const translateY = useAnimatedValue(shift);
  const previousShift = useRef(shift);

  useLayoutEffect(() => {
    if (previousShift.current === shift) return;
    previousShift.current = shift;
    if (!dragging) {
      translateY.setValue(0);
      return;
    }
    const animation = slide(translateY, shift);
    animation.start();
    return () => animation.stop();
  }, [dragging, shift, translateY]);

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
  const { entries, currentEntryId, jumpToEntry, removeEntry, moveEntry, clearUpcoming } = usePlayer();
  const current = entries.findIndex((entry) => entry.id === currentEntryId);
  const [preview, setPreview] = useState<Preview | null>(null);
  const drag = useRef<Drag | null>(null);
  const list = useRef<FlatList<QueueEntry>>(null);
  const frame = useRef<number | null>(null);
  const viewport = useRef(0);
  const offset = useRef(0);
  const position = useAnimatedValue(0);
  const lift = useAnimatedValue(1);

  useLayoutEffect(() => {
    setPreview(null);
    return () => {
      drag.current = null;
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      position.stopAnimation();
      lift.stopAnimation();
    };
  }, [currentEntryId, entries, lift, position]);

  const updatePosition = (item: Drag) => {
    const min = (current + 1) * ROW_HEIGHT;
    const max = (entries.length - 1) * ROW_HEIGHT;
    const contentTop = Math.max(min, Math.min(max, item.initialTop + item.dy + offset.current));
    position.setValue(contentTop - offset.current);
    const target = Math.round(contentTop / ROW_HEIGHT);
    if (item.to !== target) {
      item.to = target;
      setPreview({ entry: item.entry, from: item.from, to: target });
    }
  };

  const start = (entry: QueueEntry, index: number, event: GestureResponderEvent) => {
    if (drag.current || viewport.current === 0) return;
    const { pageY, locationY } = event.nativeEvent;
    const item: Drag = {
      entry, from: index, to: index, initialFingerY: pageY,
      initialTop: index * ROW_HEIGHT - offset.current,
      grabY: Math.max(0, Math.min(ROW_HEIGHT, locationY)), dy: 0, settling: false,
    };
    drag.current = item;
    position.setValue(item.initialTop);
    lift.setValue(1);
    slide(lift, 1.025, 115).start();
    setPreview({ entry, from: index, to: index });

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
      if (next !== offset.current) {
        offset.current = next;
        list.current?.scrollToOffset({ offset: next, animated: false });
        updatePosition(item);
      }
      frame.current = requestAnimationFrame(autoScroll);
    };
    frame.current = requestAnimationFrame(autoScroll);
  };

  const move = (event: GestureResponderEvent) => {
    const item = drag.current;
    if (!item || item.settling) return;
    item.dy = event.nativeEvent.pageY - item.initialFingerY;
    updatePosition(item);
  };

  const finish = (commit: boolean) => {
    const item = drag.current;
    if (!item || item.settling) return;
    item.settling = true;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;

    const destination = commit ? item.to : item.from;
    if (!commit && item.from !== item.to) {
      setPreview({ entry: item.entry, from: item.from, to: item.from });
    }
    Animated.parallel([
      slide(position, destination * ROW_HEIGHT - offset.current),
      slide(lift, 1),
    ]).start(async ({ finished }) => {
      if (!finished || drag.current !== item) return;
      const target = entries[destination];
      if (target && destination !== item.from) await moveEntry(item.entry.id, target.id);
      if (drag.current === item) {
        drag.current = null;
        setPreview(null);
      }
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity activeOpacity={0.72} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close queue" hitSlop={8}>
          <ChevronDown color={theme.colors.textPrimary} size={26} />
        </TouchableOpacity>
        <Text style={styles.title}>Queue</Text>
        {current < entries.length - 1 && (
          <TouchableOpacity activeOpacity={0.72} disabled={!!preview} onPress={clearUpcoming} accessibilityRole="button">
            <Text style={styles.action}>Clear upcoming</Text>
          </TouchableOpacity>
        )}
      </View>
      <View
        style={styles.list}
        onLayout={(event) => { viewport.current = event.nativeEvent.layout.height; }}
        onMoveShouldSetResponderCapture={() => !!drag.current && !drag.current.settling}
        onResponderGrant={move}
        onResponderMove={move}
        onResponderRelease={() => finish(true)}
        onResponderTerminate={() => finish(false)}
        onResponderTerminationRequest={() => false}
        onTouchEnd={() => finish(true)}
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
            const shift = !preview ? 0
              : index > preview.from && index <= preview.to ? -ROW_HEIGHT
              : index < preview.from && index >= preview.to ? ROW_HEIGHT : 0;
            const accessibilityActions = [
              ...(index > current + 1 ? [{ name: 'moveUp', label: 'Move up' }] : []),
              ...(upcoming && index < entries.length - 1 ? [{ name: 'moveDown', label: 'Move down' }] : []),
            ];
            return (
              <QueueRow playing={playing} hidden={preview?.from === index} shift={shift} dragging={!!preview}>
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
                  <View pointerEvents="none"><TrackText entry={item} /></View>
                </Pressable>
                {playing && <Play size={18} color={theme.colors.primary} />}
                {upcoming && (
                  <TouchableOpacity activeOpacity={0.72} style={styles.icon} disabled={!!preview} accessibilityRole="button"
                    accessibilityLabel={'Remove ' + item.track.title + ' from queue'}
                    onPress={() => removeEntry(item.id)}>
                    <X size={18} color={theme.colors.textSecondary} />
                  </TouchableOpacity>
                )}
              </QueueRow>
            );
          }}
        />
        {preview && (
          <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants"
            style={[styles.row, styles.reordering, { transform: [{ translateY: position }, { scale: lift }] }]}>
            <View style={styles.meta}><TrackText entry={preview.entry} /></View>
            <View style={styles.icon}><X size={18} color={theme.colors.textSecondary} /></View>
          </Animated.View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { flex: 1, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  title: { flex: 1, fontSize: 22, fontWeight: '700', color: theme.colors.textPrimary },
  action: { fontSize: 13, color: theme.colors.primary },
  row: { height: ROW_HEIGHT, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', borderRadius: theme.borderRadius.md },
  active: { backgroundColor: theme.colors.primaryMuted },
  hidden: { opacity: 0 },
  reordering: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: theme.colors.surfaceElevated, elevation: 6 },
  meta: { flex: 1, height: ROW_HEIGHT, justifyContent: 'center' },
  pressed: { opacity: 0.72 },
  song: { color: theme.colors.textPrimary, fontWeight: '600' },
  artist: { color: theme.colors.textSecondary, fontSize: 12, marginTop: 4 },
  icon: { width: 42, height: ROW_HEIGHT, alignItems: 'center', justifyContent: 'center' },
});
