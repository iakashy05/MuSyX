import React from 'react';
import { StyleSheet, View, Text, ViewProps, StyleProp, ViewStyle, TextStyle } from 'react-native';
import { theme } from '../../theme';

export type BadgeVariant = 'default' | 'secondary' | 'outline' | 'accent';

export interface BadgeProps extends ViewProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  textStyle?: StyleProp<TextStyle>;
}

export function Badge({
  variant = 'default',
  children,
  style,
  textStyle,
  ...props
}: BadgeProps) {
  return (
    <View style={[styles.base, styles[variant], style]} {...props}>
      {typeof children === 'string' ? (
        <Text style={[styles.textBase, textVariants[variant], textStyle]}>{children}</Text>
      ) : (
        children
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.full,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  default: {
    backgroundColor: theme.colors.primaryMuted,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  secondary: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  accent: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
  },
  textBase: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});

const textVariants = StyleSheet.create({
  default: {
    color: theme.colors.primaryText,
  },
  secondary: {
    color: theme.colors.textMuted,
  },
  outline: {
    color: theme.colors.textSecondary,
  },
  accent: {
    color: theme.colors.accentBlue,
  },
});
