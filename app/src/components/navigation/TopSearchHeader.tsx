import React from 'react';
import { StyleSheet, View, TextInput, Pressable } from 'react-native';
import { User, Search, X } from 'lucide-react-native';
import { theme } from '@/theme';

interface TopSearchHeaderProps {
  onOpenProfile: () => void;
  value: string;
  onChangeText: (text: string) => void;
  onClear: () => void;
  placeholder?: string;
  onSubmitEditing?: () => void;
  rightAction?: React.ReactNode;
}

export function TopSearchHeader({
  onOpenProfile,
  value,
  onChangeText,
  onClear,
  placeholder = 'Search songs, playlists, artists...',
  onSubmitEditing,
  rightAction,
}: TopSearchHeaderProps) {
  return (
    <View style={styles.container}>
      {/* Profile Avatar (Left) */}
      <Pressable
        style={({ pressed }) => [styles.avatarButton, pressed && styles.avatarPressed]}
        onPress={onOpenProfile}
        accessibilityRole="button"
        accessibilityLabel="Open profile menu"
        hitSlop={6}
      >
        <View style={styles.avatarInner}>
          <User size={18} color={theme.colors.primary} />
        </View>
      </Pressable>

      {/* Pill Search Input (Center) */}
      <View style={styles.inputWrapper}>
        <Search size={16} color={theme.colors.textMuted} style={styles.searchIcon} />
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={onSubmitEditing}
        />
        {value.length > 0 && (
          <Pressable
            onPress={onClear}
            hitSlop={8}
            style={({ pressed }) => [styles.clearButton, pressed && styles.clearButtonPressed]}
            accessibilityRole="button"
            accessibilityLabel="Clear search input"
          >
            <X size={15} color={theme.colors.textMuted} />
          </Pressable>
        )}
      </View>

      {/* Optional Right Action Icon */}
      {rightAction ? (
        <View style={styles.rightActionContainer}>{rightAction}</View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 54,
    backgroundColor: theme.colors.background,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
  avatarButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPressed: {
    opacity: 0.7,
  },
  avatarInner: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputWrapper: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.full,
    paddingHorizontal: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    color: theme.colors.textPrimary,
    fontSize: 13.5,
    paddingVertical: 0,
  },
  clearButton: {
    padding: 4,
    borderRadius: theme.borderRadius.full,
  },
  clearButtonPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  rightActionContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
