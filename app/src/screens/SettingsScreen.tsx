import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Alert,
} from 'react-native';
import {
  Settings as SettingsIcon,
  RotateCw,
  HardDrive,
  Volume2,
  Info,
  ShieldCheck,
  Trash2,
} from 'lucide-react-native';
import { useAudioLibrary } from '@/hooks';
import { storageService } from '@/services';
import { theme } from '@/theme';

interface SettingsScreenProps {
  hasMiniPlayer?: boolean;
}

export function SettingsScreen({ hasMiniPlayer = false }: SettingsScreenProps) {
  const { tracks, loading, refreshing, rescan, scanStats } = useAudioLibrary();

  const handleClearSession = () => {
    Alert.alert(
      'Reset Playback Session',
      'This will clear your saved now-playing track and queue. Your favorites and playlists will not be affected.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await storageService.clearPlaybackSession();
            Alert.alert('Session Cleared', 'Playback session has been reset.');
          },
        },
      ]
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
          <Text style={styles.title}>Settings</Text>
          <Text style={styles.subtitle}>
            Device indexing and app information
          </Text>
        </View>

        {/* Section: Library & Indexing */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Library & Indexing</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.iconCircle}>
                <HardDrive size={18} color={theme.colors.primary} />
              </View>
              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>Indexed Tracks</Text>
                <Text style={styles.rowSubtitle}>
                  {tracks.length} songs recognized on storage
                  {scanStats?.durationMs ? ` (${scanStats.durationMs}ms)` : ''}
                </Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.row}>
              <View style={styles.iconCircle}>
                <ShieldCheck size={18} color={theme.colors.primary} />
              </View>
              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>Duration Filter</Text>
                <Text style={styles.rowSubtitle}>
                  Tracks &lt; 15s ignored (hides ringtones & notifications)
                </Text>
              </View>
            </View>

            <View style={styles.divider} />

            <Pressable
              style={({ pressed }) => [styles.actionButton, pressed && styles.actionButtonPressed]}
              onPress={rescan}
              disabled={loading || refreshing}
            >
              <RotateCw size={16} color={theme.colors.primary} />
              <Text style={styles.actionButtonText}>
                {loading || refreshing ? 'Scanning Storage...' : 'Rescan Device Storage'}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Section: Playback */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Playback</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.iconCircle}>
                <Volume2 size={18} color={theme.colors.primary} />
              </View>
              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>Audio Playback</Text>
                <Text style={styles.rowSubtitle}>Native Background Player</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.row}>
              <View style={styles.iconCircle}>
                <ShieldCheck size={18} color={theme.colors.primary} />
              </View>
              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>Silent Mode Override</Text>
                <Text style={styles.rowSubtitle}>
                  Active — plays even when device is on silent/vibrate
                </Text>
              </View>
            </View>

            <View style={styles.divider} />

            <Pressable
              style={({ pressed }) => [styles.actionButton, pressed && styles.actionButtonPressed]}
              onPress={handleClearSession}
            >
              <Trash2 size={16} color={theme.colors.textMuted} />
              <Text style={styles.actionButtonTextDestructive}>
                Reset Playback Session State
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Section: About */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About MuSyX</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.iconCircle}>
                <Info size={18} color={theme.colors.primary} />
              </View>
              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>MuSyX</Text>
                <Text style={styles.rowSubtitle}>Version 0.1.0</Text>
              </View>
            </View>
            <View style={styles.divider} />
            <Text style={styles.aboutText}>
              Designed for true music ownership. Zero analytics, zero trackers.
              Private music playback with an Electric Blue aesthetic.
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
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  section: {
    paddingHorizontal: 16,
    marginTop: 20,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 10,
  },
  card: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  rowContent: {
    flex: 1,
  },
  rowTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  rowSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 16,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginVertical: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.borderRadius.md,
    paddingVertical: 11,
    gap: 8,
  },
  actionButtonPressed: {
    opacity: 0.7,
  },
  actionButtonText: {
    color: theme.colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  actionButtonTextDestructive: {
    color: theme.colors.textMuted,
    fontSize: 14,
    fontWeight: '500',
  },
  aboutText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 4,
  },
});
