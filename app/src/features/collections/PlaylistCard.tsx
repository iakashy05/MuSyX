import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Pin from 'lucide-react-native/icons/pin';
import { PlaylistIcon } from './PlaylistIcon';
import { theme } from '@/shared/theme';

export function PlaylistCard({ name, kind, pinned, onPress, onOpenOptions }: {
  name: string;
  kind: 'folder' | 'playlist';
  pinned: boolean;
  onPress: () => void;
  onOpenOptions: () => void;
}) {
  return (
    <TouchableOpacity style={styles.row} activeOpacity={0.66} onPress={onPress} onLongPress={onOpenOptions}
      accessibilityRole="button"
      accessibilityLabel={pinned ? name + ', pinned' : name}
      accessibilityActions={[{ name: 'longpress', label: 'Open options' }]}
      onAccessibilityAction={(event) => { if (event.nativeEvent.actionName === 'longpress') onOpenOptions(); }}>
      <PlaylistIcon size={22} color={theme.colors.primary} />
      <View style={styles.label}>
        <Text style={styles.title} numberOfLines={1}>{name}</Text>
        <Text style={styles.source}>{kind === 'folder' ? 'Device' : 'MuSyX'}</Text>
      </View>
      {pinned && <Pin size={16} color={theme.colors.primary} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8, paddingHorizontal: 12 },
  label: { flex: 1, gap: 3 },
  source: { color: theme.colors.textMuted, fontSize: 12 },
  title: { color: theme.colors.textPrimary, fontSize: 15, fontWeight: '600' },
});
