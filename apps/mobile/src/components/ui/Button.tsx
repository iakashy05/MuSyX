import React from 'react';
import {
  StyleSheet,
  Text,
  Pressable,
  PressableProps,
  ViewStyle,
  TextStyle,
  StyleProp,
} from 'react-native';
import { theme } from '../../theme';

export type ButtonVariant = 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive';
export type ButtonSize = 'sm' | 'default' | 'lg' | 'icon';

export interface ButtonProps extends PressableProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function Button({
  variant = 'default',
  size = 'default',
  children,
  style,
  textStyle,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        sizes[size],
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
      disabled={disabled}
      accessibilityRole="button"
      {...props}
    >
      {typeof children === 'string' ? (
        <Text
          style={[
            styles.textBase,
            textVariants[variant],
            textSizes[size],
            disabled && styles.textDisabled,
            textStyle,
          ]}
        >
          {children}
        </Text>
      ) : (
        children
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.borderRadius.full,
  },
  default: {
    backgroundColor: theme.colors.primary,
  },
  secondary: {
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  destructive: {
    backgroundColor: theme.colors.danger,
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  disabled: {
    opacity: 0.5,
  },
  textBase: {
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  textDisabled: {
    color: theme.colors.textMuted,
  },
});

const sizes = StyleSheet.create({
  sm: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  default: {
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  lg: {
    paddingVertical: 14,
    paddingHorizontal: 28,
  },
  icon: {
    width: 44,
    height: 44,
    padding: 0,
    borderRadius: 22,
  },
});

const textVariants = StyleSheet.create({
  default: {
    color: '#000000',
    fontWeight: '700',
  },
  secondary: {
    color: theme.colors.textPrimary,
  },
  outline: {
    color: theme.colors.textPrimary,
  },
  ghost: {
    color: theme.colors.textSecondary,
  },
  destructive: {
    color: '#ffffff',
    fontWeight: '700',
  },
});

const textSizes = StyleSheet.create({
  sm: {
    fontSize: 12,
  },
  default: {
    fontSize: 14,
  },
  lg: {
    fontSize: 16,
  },
  icon: {
    fontSize: 14,
  },
});
