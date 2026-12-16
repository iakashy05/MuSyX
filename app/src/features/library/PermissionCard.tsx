import { StyleSheet, Text, View, Pressable } from 'react-native';
import FolderOpen from 'lucide-react-native/icons/folder-open';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import Settings from 'lucide-react-native/icons/settings';
import { theme } from '@/shared/theme';

interface PermissionCardProps {
  canAskAgain: boolean;
  onRequestPermission: () => void;
  onOpenSettings: () => void;
}

export function PermissionCard({
  canAskAgain,
  onRequestPermission,
  onOpenSettings,
}: PermissionCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.iconContainer}>
        <FolderOpen size={30} color={theme.colors.primary} />
      </View>

      <Text style={styles.title}>Audio Storage Access</Text>
      <Text style={styles.description}>
        MuSyX needs permission to read audio files on your device so you can browse and play
        your music without an internet connection.
      </Text>

      {canAskAgain ? (
        <Pressable
          style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}
          onPress={onRequestPermission}
          accessibilityRole="button"
          accessibilityLabel="Grant audio permission"
        >
          <Text style={styles.primaryButtonText}>Grant Audio Access</Text>
        </Pressable>
      ) : (
        <View style={styles.blockedContainer}>
          <Text style={styles.blockedNotice}>
            Permission was previously denied. Please enable storage or audio permissions in Android
            settings.
          </Text>
          <Pressable
            style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}
            onPress={onOpenSettings}
            accessibilityRole="button"
            accessibilityLabel="Open device settings"
          >
            <Settings size={16} color={theme.colors.textPrimary} style={{ marginRight: 8 }} />
            <Text style={styles.secondaryButtonText}>Open System Settings</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.privacyRow}>
        <ShieldCheck size={14} color={theme.colors.textMuted} style={{ marginRight: 6 }} />
        <Text style={styles.privacyNote}>
          Your audio files and personal data never leave your device.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.borderRadius.lg,
    padding: 24,
    marginHorizontal: 16,
    marginVertical: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: theme.colors.primaryMuted,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  description: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 20,
  },
  primaryButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: theme.borderRadius.full,
    width: '100%',
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#000',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  blockedContainer: {
    width: '100%',
    alignItems: 'center',
  },
  blockedNotice: {
    color: theme.colors.accentAmber,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 14,
  },
  secondaryButton: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: theme.borderRadius.full,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  buttonPressed: {
    opacity: 0.8,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
  },
  privacyNote: {
    color: theme.colors.textMuted,
    fontSize: 12,
  },
});
