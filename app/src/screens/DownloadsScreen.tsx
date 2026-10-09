import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  Pressable,
  Alert,
} from 'react-native';
import { Download, FolderDown } from 'lucide-react-native';
import { TopSearchHeader } from '@/components/navigation';
import { theme } from '@/theme';

interface DownloadsScreenProps {
  hasMiniPlayer?: boolean;
  onOpenProfile?: () => void;
}

export function DownloadsScreen({
  hasMiniPlayer = false,
  onOpenProfile = () => {},
}: DownloadsScreenProps) {
  const [inputValue, setInputValue] = useState('');

  const handleDownload = () => {
    const trimmed = inputValue.trim();
    if (!trimmed) {
      Alert.alert('URL Required', 'Please paste a valid media URL or YouTube link to download.');
      return;
    }

    Alert.alert(
      'Download Queued',
      `Queued audio download for:\n${trimmed}\n\nOur Python backend is converting this to 320kbps MP3 / AAC for your local library.`,
      [{ text: 'OK', onPress: () => setInputValue('') }]
    );
  };

  return (
    <View style={styles.container}>
      {/* Reusable Top Search UI Component (Matching My Music visual look) */}
      <TopSearchHeader
        onOpenProfile={onOpenProfile}
        value={inputValue}
        onChangeText={setInputValue}
        onClear={() => setInputValue('')}
        placeholder="Paste audio link or search downloads..."
        onSubmitEditing={handleDownload}
        rightAction={
          <Pressable
            style={({ pressed }) => [
              styles.downloadHeaderButton,
              pressed && styles.buttonPressed,
              !inputValue.trim() && styles.downloadHeaderButtonDisabled,
            ]}
            onPress={handleDownload}
            accessibilityRole="button"
            accessibilityLabel="Download audio from link"
          >
            <Download
              size={17}
              color={inputValue.trim() ? '#000000' : theme.colors.textMuted}
            />
          </Pressable>
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          hasMiniPlayer && styles.scrollContentWithMiniPlayer,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Backend Status Info Banner (Seamless without boxed borders) */}
        <View style={styles.statusSection}>
          <View style={styles.statusHeaderRow}>
            <View style={styles.statusDot} />
            <Text style={styles.statusTitle}>Python Downloader Engine</Text>
            <View style={styles.statusPill}>
              <Text style={styles.statusPillText}>STANDBY</Text>
            </View>
          </View>
          <Text style={styles.statusDescription}>
            Audio fetched is automatically processed, tagged with metadata, and placed into your offline library.
          </Text>
        </View>

        {/* Download Queue / History */}
        <View style={styles.historySection}>
          <Text style={styles.sectionTitle}>Download Queue</Text>
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <FolderDown size={32} color={theme.colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>No Active Downloads</Text>
            <Text style={styles.emptySubtitle}>
              Paste a link in the top bar to fetch tracks directly into your offline collection.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  downloadHeaderButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  downloadHeaderButtonDisabled: {
    backgroundColor: theme.colors.surfaceElevated,
  },
  buttonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.95 }],
  },
  scrollContent: {
    paddingBottom: 24,
  },
  scrollContentWithMiniPlayer: {
    paddingBottom: 80,
  },
  statusSection: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    padding: 14,
    marginHorizontal: 16,
    marginTop: 12,
  },
  statusHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.primary,
  },
  statusTitle: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  statusPill: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusPillText: {
    color: theme.colors.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  statusDescription: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  historySection: {
    marginHorizontal: 16,
    marginTop: 20,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 12,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
  },
  emptyIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: theme.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  emptySubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
});
