import React from 'react';
import {
  Animated,
  Easing,
  useAnimatedValue,
  StyleSheet,
  Pressable,
  PressableProps,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { theme } from '@/shared/theme';

export type IconButtonVariant = 'ghost' | 'subtle' | 'primary' | 'danger';
export type IconButtonSize = 'sm' | 'md' | 'lg';

export interface IconButtonProps extends PressableProps {
  icon: React.ReactNode;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({
  icon,
  variant = 'ghost',
  size = 'md',
  style,
  disabled,
  hitSlop = 8,
  onPressIn,
  onPressOut,
  ...props
}: IconButtonProps) {
  const scale = useAnimatedValue(1);
  const animate = (down: boolean) => {
    Animated.timing(scale, {
      toValue: down ? 0.9 : 1,
      duration: down ? 75 : 145,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
      isInteraction: false,
    }).start();
  };
  return (
    <Pressable
      onPressIn={(event) => { animate(true); onPressIn?.(event); }}
      onPressOut={(event) => { animate(false); onPressOut?.(event); }}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        sizes[size],
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole="button"
      {...props}
    >
      <Animated.View pointerEvents="none" style={{ transform: [{ scale }] }}>{icon}</Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.borderRadius.full,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  subtle: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  primary: {
    backgroundColor: theme.colors.primary,
  },
  danger: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.4,
  },
});

const sizes = StyleSheet.create({
  sm: {
    width: 32,
    height: 32,
  },
  md: {
    width: 40,
    height: 40,
  },
  lg: {
    width: 48,
    height: 48,
  },
});
