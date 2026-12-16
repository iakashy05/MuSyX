import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, PixelRatio, type FlatList, type GestureResponderEvent, type ViewProps, useAnimatedValue } from 'react-native';
import type { QueueEntry } from './nativePlaybackService';
import { dropIndex, edgeSpeed, rowShift, ROW_HEIGHT } from './queueMotion';

interface Drag {
  entry: QueueEntry;
  from: number;
  to: number;
  initialFingerY: number;
  initialTop: number;
  grabY: number;
  dy: number;
  settling: boolean;
  lastFrame?: number;
  captured: boolean;
  renderedTop: number;
}

interface RowMotion {
  index: number;
  position: Animated.Value;
  target: number;
}

export function slide(value: Animated.Value, toValue: number, duration = 145) {
  return Animated.timing(value, {
    toValue, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false,
  });
}

export function useQueueDrag(entries: QueueEntry[], current: number, currentEntryId: string | undefined,
  moveEntry: (id: string, targetId: string) => Promise<boolean>) {
  const [preview, setPreview] = useState<{ entry: QueueEntry; artwork: string | null } | null>(null);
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
        if (!row.target) continue;
        row.target = 0;
        row.position.setValue(0);
      }
    };
  }, [currentEntryId, entries, lift, position]);

  const updatePosition = (item: Drag) => {
    const min = (current + 1) * ROW_HEIGHT;
    const max = (entries.length - 1) * ROW_HEIGHT;
    const contentTop = Math.max(min, Math.min(max, item.initialTop + item.dy + offset.current));
    const top = PixelRatio.roundToNearestPixel(contentTop - offset.current);
    if (item.renderedTop !== top) {
      item.renderedTop = top;
      position.setValue(top);
    }
    const target = dropIndex(contentTop, item.to);
    if (item.to !== target) {
      item.to = target;
      animateRows(item);
    }
  };

  const start = useCallback((entry: QueueEntry, index: number, event: GestureResponderEvent, artwork: string | null) => {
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
    slide(lift, 1.015, 105).start();
    setPreview({ entry, artwork });
  }, [lift, position]);

  // Only edge scrolling needs frames between touch events.
  const scrollAtEdge = (now: number) => {
    frame.current = null;
    const item = drag.current;
    if (!item || item.settling) return;
    const elapsed = item.lastFrame === undefined ? 0 : Math.min(32, now - item.lastFrame);
    item.lastFrame = now;
    const speed = edgeSpeed(item.initialTop + item.dy + item.grabY, viewport.current);
    const max = Math.max(0, entries.length * ROW_HEIGHT - viewport.current);
    if (!speed || (speed < 0 ? offset.current <= 0 : offset.current >= max)) {
      item.lastFrame = undefined;
      return;
    }
    if (elapsed > 0) {
      const next = Math.max(0, Math.min(max, offset.current + speed * elapsed));
      offset.current = next;
      list.current?.scrollToOffset({ offset: next, animated: false });
      updatePosition(item);
    }
    frame.current = requestAnimationFrame(scrollAtEdge);
  };

  const move = (event: GestureResponderEvent) => {
    const item = drag.current;
    if (!item || item.settling || event.nativeEvent.touches.length > 1) return;
    item.dy = event.nativeEvent.pageY - item.initialFingerY;
    updatePosition(item);
    if (frame.current === null && edgeSpeed(item.initialTop + item.dy + item.grabY, viewport.current)) {
      frame.current = requestAnimationFrame(scrollAtEdge);
    }
  };

  const finish = (commit: boolean) => {
    const item = drag.current;
    if (!item || item.settling) return;
    item.settling = true;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;

    const destination = commit ? item.to : item.from;
    if (!commit) {
      item.to = item.from;
      animateRows(item);
    }
    Animated.parallel([
      slide(position, destination * ROW_HEIGHT - offset.current, 115),
      slide(lift, 1, 115),
    ]).start(async ({ finished }) => {
      if (!finished || drag.current !== item) return;
      const target = entries[destination];
      // Keep the overlay in place until the new entries commit and reset the transforms.
      if (target && destination !== item.from && await moveEntry(item.entry.id, target.id)) return;
      if (drag.current === item) {
        drag.current = null;
        animateRows(null);
        setPreview(null);
      }
    });
  };

  const isDragging = useCallback(() => drag.current !== null, []);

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
    isDragging,
    updateScrollOffset: (value: number) => {
      if (!drag.current) offset.current = Math.max(0, value);
    },
  };
}
