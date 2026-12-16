import { StyleSheet, Text, View } from 'react-native';
import FolderPlus from 'lucide-react-native/icons/folder-plus';
import Heart from 'lucide-react-native/icons/heart';
import ListPlus from 'lucide-react-native/icons/list-plus';
import X from 'lucide-react-native/icons/x';
import { IconButton } from '@/shared/ui';
import { theme } from '@/shared/theme';
import type { useTrackSelection } from './useTrackSelection';

export function TrackSelectionBar({ selection }: { selection: ReturnType<typeof useTrackSelection> }) {
  const color = theme.colors.textPrimary;
  return (
    <View style={styles.bar}>
      <IconButton icon={<X size={20} color={color} />} accessibilityLabel="Clear selection"
        onPress={selection.clear} />
      <Text style={styles.count} accessibilityLiveRegion="polite">{selection.count} selected</Text>
      <IconButton icon={<FolderPlus size={20} color={color} />} accessibilityLabel="Add selected songs to playlist"
        disabled={selection.busy} onPress={selection.addToPlaylist} />
      <IconButton icon={<ListPlus size={20} color={color} />} accessibilityLabel="Add selected songs to queue"
        disabled={selection.busy} onPress={() => { void selection.save('queue'); }} />
      <IconButton icon={<Heart size={20} color={color} />} accessibilityLabel="Add selected songs to favourites"
        disabled={selection.busy} onPress={() => { void selection.save('favourites'); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 3 },
  count: { flex: 1, color: theme.colors.textPrimary, fontSize: 14, fontWeight: '700' },
});
