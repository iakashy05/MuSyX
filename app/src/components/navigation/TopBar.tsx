import React from 'react';
import { StyleSheet, View, Text, Pressable } from 'react-native';
import { User } from 'lucide-react-native';
import { theme } from '@/theme';

interface TopBarProps {
  title: string;
  onOpenProfile: () => void;
}

export function TopBar({ title, onOpenProfile }: TopBarProps) {
  return (
    <View style={styles.container}>
      {/* Profile Avatar (Left) */}
      <Pressable
        style={({ pressed }) => [styles.avatarButton, pressed && styles.avatarPressed]}
        onPress={onOpenProfile}
        accessibilityRole="button"
        accessibilityLabel="Open profile menu"
        hitSlop={8}
      >
        <View style={styles.avatarInner}>
          <User size={18} color={theme.colors.primary} />
        </View>
      </Pressable>

      {/* Dynamic Screen Title (Center) */}
      <View style={styles.titleContainer}>
        <Text style={styles.titleText}>{title}</Text>
      </View>

      {/* Right Spacer to ensure Center Title is mathematically centered */}
      <View style={styles.spacer} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 54,
    backgroundColor: theme.colors.background,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  avatarButton: {
    padding: 2,
    width: 40,
    alignItems: 'flex-start',
  },
  avatarPressed: {
    opacity: 0.7,
  },
  avatarInner: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  spacer: {
    width: 40,
  },
});
