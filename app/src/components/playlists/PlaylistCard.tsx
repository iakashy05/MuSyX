import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ListMusic } from 'lucide-react-native';
import { theme } from '@/theme';

export function PlaylistCard({ name, kind, onPress }: {
  name: string;
  kind: 'folder' | 'playlist';
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.row} activeOpacity={0.66} onPress={onPress} accessibilityRole="button">
      <ListMusic size={22} color={theme.colors.primary} />
      <View style={styles.label}>
        <Text style={styles.title} numberOfLines={1}>{name}</Text>
        <Text style={styles.source}>{kind === 'folder' ? 'Device' : 'MuSyX'}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8, paddingHorizontal: 12 },
  label: { flex: 1, gap: 3 },
  source: { color: theme.colors.textMuted, fontSize: 12 },
  title: { color: theme.colors.textPrimary, fontSize: 15, fontWeight: '600' },
});
