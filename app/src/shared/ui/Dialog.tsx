import { ToastModal } from '@/shared/toast/ToastHost';
import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  Pressable,
} from 'react-native';
import { Button, ButtonVariant } from './Button';
import { theme } from '@/shared/theme';

export interface DialogProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: React.ReactNode;
  cancelText?: string;
  confirmText?: string;
  confirmVariant?: ButtonVariant;
  onConfirm?: () => void;
}

export function Dialog({
  visible,
  onClose,
  title,
  description,
  children,
  cancelText = 'Cancel',
  confirmText,
  confirmVariant = 'primary',
  onConfirm,
}: DialogProps) {
  return (
    <ToastModal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          {description ? <Text style={styles.description}>{description}</Text> : null}

          {children ? <View style={styles.content}>{children}</View> : null}

          <View style={styles.actions}>
            {cancelText ? (
              <Button variant="ghost" size="sm" onPress={onClose}>
                {cancelText}
              </Button>
            ) : null}

            {confirmText && onConfirm ? (
              <Button variant={confirmVariant} size="sm" onPress={onConfirm}>
                {confirmText}
              </Button>
            ) : null}
          </View>
        </View>
      </View>
    </ToastModal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  card: {
    width: '100%',
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 4,
  },
  description: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    marginBottom: 16,
    lineHeight: 18,
  },
  content: {
    marginBottom: 16,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
});
