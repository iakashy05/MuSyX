import { useLayoutEffect, useMemo } from 'react';
import { Animated, Easing, useAnimatedValue } from 'react-native';

// The modal window handles fading. Only move the panel, keeping its backdrop still.
export function usePanelEntrance(visible: boolean, edge: 'left' | 'bottom') {
  const offset = useAnimatedValue(0);
  useLayoutEffect(() => {
    if (!visible) return;
    offset.setValue(edge === 'left' ? -28 : 22);
    const animation = Animated.timing(offset, {
      toValue: 0,
      duration: 215,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
      isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [visible, edge, offset]);

  return useMemo(() => ({
    transform: edge === 'left' ? [{ translateX: offset }] : [{ translateY: offset }],
  }), [offset, edge]);
}
