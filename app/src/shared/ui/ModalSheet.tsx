import { usePanelEntrance } from './usePanelEntrance';
import { ToastModal } from '@/shared/toast/ToastHost';
import React from 'react';
import {
  Animated,
  StyleSheet,
  View,
  Text,
  Pressable,
  DimensionValue,
} from 'react-native';
import X from 'lucide-react-native/icons/x';
import { IconButton } from './IconButton';
import { theme } from '@/shared/theme';

export interface ModalSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  showHandle?: boolean;
  showCloseButton?: boolean;
  maxHeight?: DimensionValue;
  children: React.ReactNode;
}

export function ModalSheet({
  visible,
  onClose,
  title,
  subtitle,
  showHandle = true,
  showCloseButton = true,
  maxHeight = '80%',
  children,
}: ModalSheetProps) {
  const entrance = usePanelEntrance(visible, 'bottom');
  return (
    <ToastModal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Dismiss sheet" />

        <Animated.View style={[styles.sheet, { maxHeight }, entrance]}>
          {showHandle && (
            <View style={styles.handleContainer}>
              <View style={styles.handleBar} />
            </View>
          )}

          {(title || showCloseButton) && (
            <View style={styles.header}>
              <View style={styles.headerMeta}>
                {title ? <Text style={styles.title} numberOfLines={1}>{title}</Text> : null}
                {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
              </View>

              {showCloseButton && (
                <IconButton
                  icon={<X size={20} color={theme.colors.textSecondary} />}
                  onPress={onClose}
                  size="sm"
                  accessibilityLabel="Close sheet"
                />
              )}
            </View>
          )}

          {children}
        </Animated.View>
      </View>
    </ToastModal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheet: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: 24,
    overflow: 'hidden',
    paddingBottom: 14,
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  headerMeta: {
    flex: 1,
    marginRight: 10,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
});
