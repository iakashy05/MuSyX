import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  ViewProps,
  TextProps,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { theme } from '@/theme';

export type CardVariant = 'default' | 'elevated' | 'subtle';

export interface CardProps extends ViewProps {
  variant?: CardVariant;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

export function Card({
  variant = 'default',
  onPress,
  style,
  children,
  ...props
}: CardProps) {
  if (onPress) {
    return (
      <Pressable
        style={({ pressed }) => [
          styles.card,
          styles[variant],
          pressed && styles.cardPressed,
          style,
        ]}
        onPress={onPress}
        accessibilityRole="button"
        {...props}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View style={[styles.card, styles[variant], style]} {...props}>
      {children}
    </View>
  );
}

export function CardHeader({ style, children, ...props }: ViewProps) {
  return (
    <View style={[styles.header, style]} {...props}>
      {children}
    </View>
  );
}

export function CardTitle({ style, children, ...props }: TextProps) {
  return (
    <Text style={[styles.title, style]} {...props}>
      {children}
    </Text>
  );
}

export function CardDescription({ style, children, ...props }: TextProps) {
  return (
    <Text style={[styles.description, style]} {...props}>
      {children}
    </Text>
  );
}

export function CardContent({ style, children, ...props }: ViewProps) {
  return (
    <View style={[styles.content, style]} {...props}>
      {children}
    </View>
  );
}

export function CardFooter({ style, children, ...props }: ViewProps) {
  return (
    <View style={[styles.footer, style]} {...props}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surfaceElevated,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.borderRadius.lg,
    overflow: 'hidden',
  },
  default: {
    backgroundColor: theme.colors.surfaceElevated,
  },
  elevated: {
    backgroundColor: theme.colors.surfaceElevated,
    borderColor: theme.colors.borderLight,
  },
  subtle: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  cardPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
    transform: [{ scale: 0.99 }],
  },
  header: {
    padding: 16,
    gap: 4,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  description: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    paddingTop: 0,
  },
});
