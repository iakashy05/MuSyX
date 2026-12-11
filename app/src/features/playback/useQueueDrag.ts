import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, type FlatList, type GestureResponderEvent, type ViewProps, useAnimatedValue } from 'react-native';
import type { QueueEntry } from './nativePlaybackService';

export const ROW_HEIGHT = 64;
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

export function slide(value: Animated.Value, toValue: number, duration = 145) {
  return Animated.timing(value, {
    toValue, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false,
  });
}

export function useQueueDrag(entries: QueueEntry[], current: number, currentEntryId: string | undefined,
  moveEntry: (id: string, targetId: string) => Promise<void>) {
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

  const handlers: ViewProps = {
    onLayout: (event) => { viewport.current = event.nativeEvent.layout.height; },
    onMoveShouldSetResponderCapture: () => !!drag.current && !drag.current.settling,
    onResponderGrant: (event) => {
      if (drag.current) drag.current.captured = true;
      move(event);
    },
    onResponderMove: move,
    onResponderRelease: (event) => { move(event); finish(true); },
    onResponderTerminate: () => finish(false),
    onResponderTerminationRequest: () => false,
    onTouchEnd: () => { if (!drag.current?.captured) finish(true); },
    onTouchCancel: () => finish(false),
  };

  return {
    preview, registerRow, list, position, lift, start, handlers,
    isDragging: () => drag.current !== null,
    updateScrollOffset: (value: number) => {
      if (!drag.current) offset.current = Math.max(0, value);
    },
  };
}
