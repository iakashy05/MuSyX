import React from 'react';
import { StyleSheet, View, Text, Pressable } from 'react-native';
import { ListMusic, Trash2 } from 'lucide-react-native';
import { IconButton } from '@/components/ui';
import { Playlist } from '@/types';
import { theme } from '@/theme';

interface PlaylistCardProps {
  playlist: Playlist;
  durationLabel: string;
  onPress: () => void;
  onDelete: () => void;
}

export function PlaylistCard({
  playlist,
  durationLabel,
  onPress,
  onDelete,
}: PlaylistCardProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open playlist ${playlist.name}`}
    >
      <View style={styles.artwork}>
        <ListMusic size={22} color={theme.colors.primary} />
      </View>

      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {playlist.name}
        </Text>
        <Text style={styles.meta}>
          {playlist.trackIds.length}{' '}
          {playlist.trackIds.length === 1 ? 'song' : 'songs'} • {durationLabel}
        </Text>
      </View>

      <IconButton
        icon={<Trash2 size={16} color={theme.colors.textMuted} />}
        onPress={onDelete}
        size="sm"
        accessibilityLabel={`Delete playlist ${playlist.name}`}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: theme.borderRadius.md,
    backgroundColor: 'transparent',
    marginVertical: 2,
  },
  pressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  artwork: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  info: {
    flex: 1,
    justifyContent: 'center',
  },
  name: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 3,
  },
  meta: {
    color: theme.colors.textSecondary,
    fontSize: 12,
  },
});
