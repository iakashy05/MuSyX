import { useLayoutEffect, useMemo, useRef } from 'react';
import { Animated, Easing, useAnimatedValue } from 'react-native';

export function useScreenTransition(route: string) {
  const progress = useAnimatedValue(1);
  const previous = useRef(route);

  useLayoutEffect(() => {
    if (previous.current === route) return;
    previous.current = route;
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 190,
      easing: Easing.out(Easing.cubic),
      isInteraction: false,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, route]);

  return useMemo(() => ({
    opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.84, 1] }),
    transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [5, 0] }) }],
  }), [progress]);
}
