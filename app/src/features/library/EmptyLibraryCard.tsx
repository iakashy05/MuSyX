import { StyleSheet, View } from 'react-native';
import Music from 'lucide-react-native/icons/music';
import Search from 'lucide-react-native/icons/search';
import RotateCw from 'lucide-react-native/icons/rotate-cw';
import { EmptyState } from '@/shared/ui';
import { theme } from '@/shared/theme';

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
      <View style={styles.wrapper}>
        <EmptyState
          icon={<Search size={28} color={theme.colors.textSecondary} />}
          title="No matches found"
          description="No songs matched your search criteria. Check your spelling or try different keywords."
          action={
            onClearSearch
              ? {
                  label: 'Clear Search',
                  onPress: onClearSearch,
                }
              : undefined
          }
        />
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <EmptyState
        icon={<Music size={32} color={theme.colors.primary} />}
        title="No music found"
        description="We couldn't find any audio files on your device. Transfer audio files (.m4a, .mp3, .flac) to your phone's Music or Downloads folder, then rescan."
        action={{
          label: 'Rescan Device',
          onPress: onRescan,
          icon: <RotateCw size={16} color="#000000" />,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginHorizontal: 16,
    marginVertical: 40,
  },
});
