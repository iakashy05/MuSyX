import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { Settings } from 'lucide-react-native';
import { theme } from '@/theme';

interface TopBarProps {
  title: string;
  onOpenProfile: () => void;
}

export function TopBar({ title, onOpenProfile }: TopBarProps) {
  return (
    <View style={styles.container}>
      <TouchableOpacity activeOpacity={0.72} style={styles.avatarButton}
        onPress={onOpenProfile}
        accessibilityRole="button"
        accessibilityLabel="Open settings"
        hitSlop={8}
      >
        <View style={styles.avatarInner}>
          <Settings size={18} color={theme.colors.primary} />
        </View>
      </TouchableOpacity>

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
