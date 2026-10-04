import React from 'react';
import { StyleSheet, Text, View, Pressable } from 'react-native';
import { Music, Search, RotateCw } from 'lucide-react-native';
import { theme } from '../theme';

interface EmptyLibraryCardProps {
  onRescan: () => void;
  isSearching?: boolean;
  onClearSearch?: () => void;
}

export function EmptyLibraryCard({
  onRescan,
  isSearching = false,
  onClearSearch,
}: EmptyLibraryCardProps) {
  if (isSearching) {
    return (
      <View style={styles.card}>
        <View style={styles.iconContainer}>
          <Search size={28} color={theme.colors.textSecondary} />
        </View>
        <Text style={styles.title}>No matches found</Text>
        <Text style={styles.description}>
          No songs matched your search criteria. Check your spelling or try different keywords.
        </Text>
        {onClearSearch && (
          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
            onPress={onClearSearch}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>Clear Search</Text>
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.iconContainer}>
        <Music size={32} color={theme.colors.primary} />
      </View>
      <Text style={styles.title}>No music found</Text>
      <Text style={styles.description}>
        We couldn't find any audio files on your device. Transfer audio files (.m4a, .mp3, .flac) to
        your phone's Music or Downloads folder, then rescan.
      </Text>
      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
        onPress={onRescan}
        accessibilityRole="button"
        accessibilityLabel="Rescan device for music"
      >
        <RotateCw size={16} color={theme.colors.textPrimary} style={{ marginRight: 8 }} />
        <Text style={styles.buttonText}>Rescan Device</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.borderRadius.lg,
    padding: 28,
    marginHorizontal: 16,
    marginVertical: 40,
    alignItems: 'center',
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.colors.surfaceSubtle,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  description: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 20,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceElevated,
    borderColor: theme.colors.borderLight,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 22,
    borderRadius: theme.borderRadius.full,
  },
  buttonText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  buttonPressed: {
    opacity: 0.8,
  },
});
