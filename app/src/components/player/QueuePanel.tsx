import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronDown, GripVertical, Play, X } from 'lucide-react-native';
import { usePlayer } from '@/hooks';
import { feedback } from '@/services/nativePlaybackService';
import type { QueueEntry } from '@/services/nativePlaybackService';
import { theme } from '@/theme';

const ROW_HEIGHT = 58;
const EDGE = 72;

interface Drag {
  entry: QueueEntry;
  from: number;
  to: number;
  startOffset: number;
  grabY: number;
  dy: number;
  top: number;
}

function QueueGrip({ start, move, end }: {
  start(grabY: number): void;
  move(dy: number): void;
  end(commit: boolean): void;
}) {
  const callbacks = useRef({ start, move, end });
  callbacks.current = { start, move, end };
  const gesture = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: (event) => callbacks.current.start(event.nativeEvent.locationY),
    onPanResponderMove: (_, state) => callbacks.current.move(state.dy),
    onPanResponderRelease: () => callbacks.current.end(true),
    onPanResponderTerminate: () => callbacks.current.end(false),
    onPanResponderTerminationRequest: () => false,
  }), []);
  return (
    <View style={styles.icon} {...gesture.panHandlers} accessible={false}>
      <GripVertical size={20} color={theme.colors.textSecondary} pointerEvents="none" />
    </View>
  );
}

function TrackText({ entry }: { entry: QueueEntry }) {
  return <>
    <Text style={styles.song} numberOfLines={1}>{entry.track.title}</Text>
    <Text style={styles.artist} numberOfLines={1}>{entry.track.artist}</Text>
  </>;
}

export function QueuePanel({ onClose }: { onClose: () => void }) {
  const { entries, currentEntryId, jumpToEntry, removeEntry, moveEntry, clearUpcoming } = usePlayer();
  const current = entries.findIndex((entry) => entry.id === currentEntryId);
  const [preview, setPreview] = useState<Drag | null>(null);
  const drag = useRef<Drag | null>(null);
  const list = useRef<FlatList<QueueEntry>>(null);
  const frame = useRef<ReturnType<typeof setInterval> | null>(null);
  const viewport = useRef(0);
  const offset = useRef(0);

  const end = (commit: boolean) => {
    const item = drag.current;
    drag.current = null;
    setPreview(null);
    if (frame.current) clearInterval(frame.current);
    frame.current = null;
    const target = item && entries[item.to];
    if (commit && item && target && item.from !== item.to && item.to > current) {
      feedback('confirm');
      void moveEntry(item.entry.id, target.id);
    }
  };

  useEffect(() => {
    if (drag.current) end(false);
    return () => { if (frame.current) clearInterval(frame.current); };
  }, [currentEntryId, entries]);

  const update = (dy: number) => {
    const item = drag.current;
    if (!item) return;
    const delta = offset.current - item.startOffset + dy;
    let top = item.from * ROW_HEIGHT + delta - offset.current;
    top = Math.max((current + 1) * ROW_HEIGHT - offset.current, top);
    top = Math.min((entries.length - 1) * ROW_HEIGHT - offset.current, top);
    const to = Math.round((top + offset.current) / ROW_HEIGHT);
    const next = { ...item, dy, to, top };
    drag.current = next;
    setPreview(next);
  };

  const start = (entry: QueueEntry, index: number, grabY: number) => {
    const item = { entry, from: index, to: index, startOffset: offset.current, grabY, dy: 0, top: index * ROW_HEIGHT - offset.current };
    drag.current = item;
    setPreview(item);
    feedback('hold');
    frame.current = setInterval(() => {
      const active = drag.current;
      if (!active || !viewport.current) return;
      const finger = active.top + active.grabY;
      const direction = finger < EDGE ? -1 : finger > viewport.current - EDGE ? 1 : 0;
      if (!direction) return;
      const max = Math.max(0, entries.length * ROW_HEIGHT - viewport.current);
      const next = Math.max(0, Math.min(max, offset.current + direction * 9));
      if (next !== offset.current) {
        offset.current = next;
        list.current?.scrollToOffset({ offset: next, animated: false });
        update(active.dy);
      }
    }, 24);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close queue" hitSlop={8}>
          <ChevronDown color={theme.colors.textPrimary} size={26} />
        </Pressable>
        <Text style={styles.title}>Queue</Text>
        {current < entries.length - 1 && (
          <Pressable onPress={() => { feedback('tap'); void clearUpcoming(); }} accessibilityRole="button">
            <Text style={styles.action}>Clear upcoming</Text>
          </Pressable>
        )}
      </View>
      <View style={styles.list} onLayout={(event) => { viewport.current = event.nativeEvent.layout.height; }}>
        <FlatList
          ref={list}
          data={entries}
          extraData={preview}
          scrollEnabled={!preview}
          removeClippedSubviews={false}
          scrollEventThrottle={16}
          onScroll={(event) => {
            if (!drag.current) offset.current = event.nativeEvent.contentOffset.y;
          }}
          getItemLayout={(_, index) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index })}
          keyExtractor={(entry) => entry.id}
          renderItem={({ item, index }) => {
            const playing = item.id === currentEntryId;
            const upcoming = index > current;
            const shift = !preview ? 0
              : index > preview.from && index <= preview.to ? -ROW_HEIGHT
              : index < preview.from && index >= preview.to ? ROW_HEIGHT : 0;
            const accessibilityActions = [
              ...(index > current + 1 ? [{ name: 'moveUp', label: 'Move up' }] : []),
              ...(upcoming && index < entries.length - 1 ? [{ name: 'moveDown', label: 'Move down' }] : []),
            ];
            return (
              <View style={[styles.row, playing && styles.active,
                preview?.from === index && styles.hidden, { transform: [{ translateY: shift }] }]}>
                <Pressable style={styles.meta} onPress={() => jumpToEntry(item.id)} accessibilityRole="button"
                  accessibilityLabel={(playing ? 'Current song: ' : 'Play: ') + item.track.title}
                  accessibilityActions={accessibilityActions}
                  onAccessibilityAction={(event) => {
                    const action = event.nativeEvent.actionName;
                    const target = entries[index + (action === 'moveUp' ? -1 : 1)];
                    if (upcoming && target && (action === 'moveDown' || (action === 'moveUp' && index > current + 1))) {
                      feedback('confirm');
                      void moveEntry(item.id, target.id);
                    }
                  }}>
                  <TrackText entry={item} />
                </Pressable>
                {playing && <Play size={18} color={theme.colors.primary} />}
                {upcoming && <>
                  <QueueGrip start={(grabY) => start(item, index, grabY)} move={update} end={end} />
                  <Pressable style={styles.icon} accessibilityRole="button"
                    accessibilityLabel={'Remove ' + item.track.title + ' from queue'}
                    onPress={() => { feedback('tap'); void removeEntry(item.id); }}>
                    <X size={18} color={theme.colors.textSecondary} />
                  </Pressable>
                </>}
              </View>
            );
          }}
        />
        {preview && <View pointerEvents="none" style={[styles.row, styles.reordering, { top: preview.top }]}>
          <View style={styles.meta}><TrackText entry={preview.entry} /></View>
          <View style={styles.icon}><GripVertical size={20} color={theme.colors.textSecondary} /></View>
          <View style={styles.icon}><X size={18} color={theme.colors.textSecondary} /></View>
        </View>}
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
  reordering: { position: 'absolute', left: 0, right: 0, backgroundColor: theme.colors.surfaceElevated, elevation: 6 },
  meta: { flex: 1, paddingVertical: 8 },
  song: { color: theme.colors.textPrimary, fontWeight: '600' },
  artist: { color: theme.colors.textSecondary, fontSize: 12, marginTop: 4 },
  icon: { width: 42, height: ROW_HEIGHT, alignItems: 'center', justifyContent: 'center' },
});
