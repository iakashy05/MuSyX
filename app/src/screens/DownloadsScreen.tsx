import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  Alert,
} from 'react-native';
import { Download, Terminal, CheckCircle2, FolderDown, Sparkles, Music } from 'lucide-react-native';
import { theme } from '@/theme';

interface DownloadsScreenProps {
  hasMiniPlayer?: boolean;
}

export function DownloadsScreen({ hasMiniPlayer = false }: DownloadsScreenProps) {
  const [urlInput, setUrlInput] = useState('');

  const handleDownload = () => {
    if (!urlInput.trim()) {
      Alert.alert('URL Required', 'Please enter a valid media URL to download.');
      return;
    }

    Alert.alert(
      'Python Downloader Ready',
      `Queued download for: ${urlInput.trim()}\n\nOur Python backend integration is being connected to process this directly.`,
      [{ text: 'OK', onPress: () => setUrlInput('') }]
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          hasMiniPlayer && styles.scrollContentWithMiniPlayer,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.subtitle}>
            Fetch high-quality audio directly to your local library
          </Text>
        </View>

        {/* URL Input Box */}
        <View style={styles.inputCard}>
          <Text style={styles.inputLabel}>Download from URL</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="Paste YouTube or audio URL..."
              placeholderTextColor={theme.colors.textMuted}
              value={urlInput}
              onChangeText={setUrlInput}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Pressable
              style={({ pressed }) => [styles.downloadButton, pressed && styles.buttonPressed]}
              onPress={handleDownload}
              accessibilityRole="button"
              accessibilityLabel="Start download"
            >
              <Download size={18} color="#000000" />
            </Pressable>
          </View>
          <Text style={styles.inputHint}>
            Audio is converted to 320kbps MP3 / AAC and automatically added to My MuSyX.
          </Text>
        </View>

        {/* Engine Status Card */}
        <View style={styles.statusCard}>
          <View style={styles.statusHeaderRow}>
            <View style={styles.statusDot} />
            <Text style={styles.statusTitle}>Downloader Backend</Text>
            <View style={styles.statusPill}>
              <Text style={styles.statusPillText}>STANDBY</Text>
            </View>
          </View>
          <Text style={styles.statusDescription}>
            Connected to MuSyX isolated Python service in <Text style={styles.monoText}>tools/downloader/</Text>. Zero dependency collisions.
          </Text>
        </View>

        {/* Empty Downloads History */}
        <View style={styles.historySection}>
          <Text style={styles.sectionTitle}>Download Queue</Text>
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <FolderDown size={36} color={theme.colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>No Active Downloads</Text>
            <Text style={styles.emptySubtitle}>
              Paste a link above to fetch songs directly into your device storage.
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
  scrollContent: {
    paddingBottom: 24,
  },
  scrollContentWithMiniPlayer: {
    paddingBottom: 16,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  badgeText: {
    color: theme.colors.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  inputCard: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  inputLabel: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: {
    flex: 1,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: theme.colors.textPrimary,
    fontSize: 14,
  },
  downloadButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.95 }],
  },
  inputHint: {
    color: theme.colors.textMuted,
    fontSize: 12,
    marginTop: 8,
    lineHeight: 16,
  },
  statusCard: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    padding: 14,
    marginHorizontal: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.25)',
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
  monoText: {
    fontFamily: 'monospace',
    color: theme.colors.textPrimary,
    fontWeight: '600',
  },
  historySection: {
    marginHorizontal: 16,
    marginTop: 24,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 12,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: theme.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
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
