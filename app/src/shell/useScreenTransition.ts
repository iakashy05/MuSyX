import { useLayoutEffect, useMemo } from 'react';
import { Animated, Easing, useAnimatedValue } from 'react-native';

export function useScreenTransition(route: string) {
  const progress = useAnimatedValue(1);

  useLayoutEffect(() => {
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 175,
      easing: Easing.out(Easing.quad),
      isInteraction: false,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, route]);

  return useMemo(() => ({
    opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1] }),
    transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
  }), [progress]);
}
