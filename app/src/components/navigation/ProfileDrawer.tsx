import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  Pressable,
  Dimensions,
  Platform,
  StatusBar as RNStatusBar,
  Alert,
} from 'react-native';
import {
  X,
  User,
  Settings as SettingsIcon,
  RotateCw,
  Trash2,
  HardDrive,
  Info,
} from 'lucide-react-native';
import { useAudioLibrary } from '@/hooks';
import { storageService } from '@/services';
import { theme } from '@/theme';

const { width } = Dimensions.get('window');
const DRAWER_WIDTH = Math.min(width * 0.82, 320);

type ProfileTab = 'settings' | 'about';

interface ProfileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ProfileDrawer({ isOpen, onClose }: ProfileDrawerProps) {
  const [activeTab, setActiveTab] = useState<ProfileTab>('settings');
  const { tracks, loading, refreshing, rescan } = useAudioLibrary();

  const handleClearSession = () => {
    Alert.alert(
      'Reset Playback State',
      'Clear your current now-playing song and queue state? Your favorites and playlists will remain intact.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await storageService.clearPlaybackSession();
            Alert.alert('Done', 'Playback state reset.');
          },
        },
      ]
    );
  };

  return (
    <Modal
      visible={isOpen}
      transparent={true}
      animationType="fade"
      statusBarTranslucent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        {/* Backdrop */}
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close profile menu"
        />

        {/* Side Drawer Content */}
        <View style={styles.drawerContainer}>
          {/* Profile Header */}
          <View style={styles.drawerHeader}>
            <View style={styles.headerLeft}>
              <View style={styles.avatar}>
                <User size={20} color={theme.colors.primary} />
              </View>
              <View>
                <Text style={styles.headerTitle}>Profile</Text>
                <Text style={styles.headerSub}>MuSyX</Text>
              </View>
            </View>

            <Pressable
              style={({ pressed }) => [styles.closeButton, pressed && styles.closeButtonPressed]}
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close profile menu"
            >
              <X size={22} color={theme.colors.textPrimary} />
            </Pressable>
          </View>

          {/* Tabs within the Profile Menu */}
          <View style={styles.tabBar}>
            <Pressable
              style={[styles.tabButton, activeTab === 'settings' && styles.tabButtonActive]}
              onPress={() => setActiveTab('settings')}
            >
              <SettingsIcon
                size={14}
                color={activeTab === 'settings' ? '#000000' : theme.colors.textMuted}
              />
              <Text
                style={[styles.tabButtonText, activeTab === 'settings' && styles.tabButtonTextActive]}
              >
                Settings
              </Text>
            </Pressable>

            <Pressable
              style={[styles.tabButton, activeTab === 'about' && styles.tabButtonActive]}
              onPress={() => setActiveTab('about')}
            >
              <Info
                size={14}
                color={activeTab === 'about' ? '#000000' : theme.colors.textMuted}
              />
              <Text
                style={[styles.tabButtonText, activeTab === 'about' && styles.tabButtonTextActive]}
              >
                About
              </Text>
            </Pressable>
          </View>

          {/* Tab Content Viewport */}
          <View style={styles.drawerBody}>
            {activeTab === 'settings' ? (
              <>
                {/* Library Section */}
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>LIBRARY</Text>
                  <View style={styles.card}>
                    <View style={styles.row}>
                      <HardDrive size={18} color={theme.colors.primary} />
                      <View style={styles.rowInfo}>
                        <Text style={styles.rowTitle}>Tracks Indexed</Text>
                        <Text style={styles.rowSub}>{tracks.length} tracks</Text>
                      </View>
                    </View>

                    <View style={styles.divider} />

                    <Pressable
                      style={({ pressed }) => [styles.actionButton, pressed && styles.actionButtonPressed]}
                      onPress={rescan}
                      disabled={loading || refreshing}
                    >
                      <RotateCw size={15} color={theme.colors.primary} />
                      <Text style={styles.actionButtonText}>
                        {loading || refreshing ? 'Scanning...' : 'Rescan Storage'}
                      </Text>
                    </Pressable>
                  </View>
                </View>

                {/* Storage & Data Section */}
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>STORAGE & DATA</Text>
                  <View style={styles.card}>
                    <Pressable
                      style={({ pressed }) => [styles.destructiveRow, pressed && styles.actionButtonPressed]}
                      onPress={handleClearSession}
                    >
                      <Trash2 size={16} color={theme.colors.textMuted} />
                      <Text style={styles.destructiveText}>Reset Playback State</Text>
                    </Pressable>
                  </View>
                </View>
              </>
            ) : (
              /* About Tab */
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>APPLICATION</Text>
                <View style={styles.card}>
                  <View style={styles.row}>
                    <Info size={18} color={theme.colors.primary} />
                    <View style={styles.rowInfo}>
                      <Text style={styles.rowTitle}>MuSyX</Text>
                      <Text style={styles.rowSub}>Version 0.1.0</Text>
                    </View>
                  </View>
                  <View style={styles.divider} />
                  <Text style={styles.aboutText}>
                    Zero analytics, zero trackers. Private music playback.
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* Footer */}
          <View style={styles.drawerFooter}>
            <Text style={styles.footerText}>MuSyX v0.1.0</Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    flexDirection: 'row',
  },
  backdrop: {
    flex: 1,
  },
  drawerContainer: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: DRAWER_WIDTH,
    backgroundColor: theme.colors.surfaceElevated,
    borderRightWidth: 1,
    borderRightColor: theme.colors.borderLight,
    paddingTop: Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) + 12 : 50,
    display: 'flex',
    flexDirection: 'column',
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 20,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  headerSub: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  closeButton: {
    padding: 6,
    borderRadius: theme.borderRadius.full,
  },
  closeButtonPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  tabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 6,
  },
  tabButtonActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  tabButtonText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  tabButtonTextActive: {
    color: '#000000',
    fontWeight: '800',
  },
  drawerBody: {
    flex: 1,
    padding: 16,
    gap: 16,
  },
  section: {},
  sectionTitle: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.borderRadius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowInfo: {
    flex: 1,
  },
  rowTitle: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  rowSub: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 1,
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
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderRadius: theme.borderRadius.md,
    paddingVertical: 9,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.25)',
  },
  actionButtonPressed: {
    opacity: 0.7,
  },
  actionButtonText: {
    color: theme.colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  destructiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    gap: 8,
  },
  destructiveText: {
    color: theme.colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  aboutText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  drawerFooter: {
    paddingHorizontal: 18,
    paddingBottom: Platform.OS === 'ios' ? 32 : 18,
    paddingTop: 12,
  },
  footerText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
});
