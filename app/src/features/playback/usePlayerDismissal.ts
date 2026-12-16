import { useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, useAnimatedValue, type GestureResponderEvent } from 'react-native';

export function usePlayerDismissal({ open, queueVisible, height, closeModal, onHidden }: {
  open: boolean;
  queueVisible: boolean;
  height: number;
  closeModal: () => void;
  onHidden: () => void;
}) {
  const swipeStart = useRef<{ x: number; y: number; time: number; lastY: number; lastTime: number; velocity: number } | null>(null);
  const swipeEngaged = useRef(false);
  const exitingBySwipe = useRef(false);
  const horizontalGesture = useRef(false);
  const ignoreSeek = useRef(false);
  const cancelScrub = useRef<(() => void) | null>(null);

  const [presented, setPresented] = useState(false);
  const hasPresented = useRef(false);
  const translateY = useAnimatedValue(height);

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
        onHidden();
        ignoreSeek.current = false;
      }
    });
    return () => animation.stop();
  }, [height, onHidden, open, translateY]);
  const startSwipe = ({ nativeEvent }: GestureResponderEvent) => {
    if (exitingBySwipe.current) return true;
    if (!open || queueVisible || nativeEvent.touches.length !== 1) {
      if (!swipeEngaged.current) swipeStart.current = null;
      return false;
    }
    horizontalGesture.current = false;
    ignoreSeek.current = false;
    swipeStart.current = {
      x: nativeEvent.pageX, y: nativeEvent.pageY, time: nativeEvent.timestamp,
      lastY: nativeEvent.pageY, lastTime: nativeEvent.timestamp, velocity: 0,
    };
    return false;
  };

  const shouldDrag = ({ nativeEvent }: GestureResponderEvent) => {
    const start = swipeStart.current;
    if (!open || queueVisible || !start || horizontalGesture.current || nativeEvent.touches.length !== 1) return false;
    const dy = nativeEvent.pageY - start.y;
    const dx = Math.abs(nativeEvent.pageX - start.x);
    if (dx > 9 && dx > Math.abs(dy)) {
      horizontalGesture.current = true;
      return false;
    }
    return dy > 8 && dy > dx * 1.25;
  };

  const dragPlayer = (event: GestureResponderEvent) => {
    const { nativeEvent } = event;
    if (!swipeEngaged.current) {
      if (!shouldDrag(event)) return;
      swipeEngaged.current = true;
      ignoreSeek.current = true;
      cancelScrub.current?.();
    }
    const start = swipeStart.current;
    if (start && nativeEvent.touches.length === 1) {
      const elapsed = nativeEvent.timestamp - start.lastTime;
      if (elapsed > 0) {
        const speed = (nativeEvent.pageY - start.lastY) / elapsed;
        start.velocity = elapsed > 60 ? speed : 0.6 * speed + 0.4 * start.velocity;
      }
      start.lastY = nativeEvent.pageY;
      start.lastTime = nativeEvent.timestamp;
      translateY.setValue(Math.max(0, start.lastY - start.y));
    }
  };

  const restorePlayer = () => {
    swipeStart.current = null;
    if (!swipeEngaged.current) return;
    swipeEngaged.current = false;
    Animated.timing(translateY, {
      toValue: 0, duration: 170, easing: Easing.out(Easing.cubic),
      isInteraction: false, useNativeDriver: true,
    }).start();
  };

  const finishSwipe = ({ nativeEvent }: GestureResponderEvent) => {
    if (nativeEvent.touches.length > 0) {
      restorePlayer();
      return;
    }
    const start = swipeStart.current;
    swipeStart.current = null;
    if (start && swipeEngaged.current) {
      const dy = nativeEvent.pageY - start.y;
      const dx = Math.abs(nativeEvent.pageX - start.x);
      const elapsed = nativeEvent.timestamp - start.time;
      if (dy > dx * 1.25 && (dy >= 64 || (dy >= 30 && elapsed > 0 && dy / elapsed >= 0.4))) {
        swipeEngaged.current = false;
        exitingBySwipe.current = true;
        const remaining = Math.max(0, height - Math.max(0, start.lastY - start.y));
        const recentVelocity = nativeEvent.timestamp - start.lastTime < 80 ? start.velocity : 0;
        const exitDuration = Math.max(95, Math.min(235, 2 * remaining / Math.max(height / 145, recentVelocity)));
        // Continue from the last rendered drag position before changing modal visibility.
        Animated.timing(translateY, {
          toValue: height, duration: exitDuration, easing: Easing.out(Easing.quad),
          isInteraction: false, useNativeDriver: true,
        }).start(({ finished }) => {
          exitingBySwipe.current = false;
          if (!finished) return;
          hasPresented.current = false;
          setPresented(false);
          onHidden();
          closeModal();
        });
        return;
      }
    }
    restorePlayer();
  };

  return {
    presented,
    translateY,
    ignoreSeek,
    cancelScrub,
    gestureHandlers: {
      onStartShouldSetResponderCapture: startSwipe,
      onStartShouldSetResponder: () => open && !queueVisible,
      onMoveShouldSetResponderCapture: shouldDrag,
      onTouchMove: dragPlayer,
      onTouchEnd: finishSwipe,
      onTouchCancel: restorePlayer,
      onResponderTerminate: restorePlayer,
      onResponderTerminationRequest: () => false,
    },
  };
}
