import { useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { Modal, StatusBar, StyleSheet, Text, View, type ModalProps } from 'react-native';
import CircleAlert from 'lucide-react-native/icons/circle-alert';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import { theme } from '@/shared/theme';
import { useToast } from './ToastProvider';
import { toastText } from './toastModel';

export function ToastHost({ modal = false, statusBarTranslucent = false }: {
  modal?: boolean;
  statusBarTranslucent?: boolean;
}) {
  const store = useToast();
  const [id] = useState(() => Symbol('toast host'));
  useLayoutEffect(() => {
    if (modal) return store.registerModal(id);
  }, [id, modal, store]);
  const active = useSyncExternalStore(store.subscribe, () => store.getToast(modal ? id : undefined), () => null);
  if (!active) return null;

  const error = active.event.type === 'error';
  const Icon = error ? CircleAlert : CircleCheck;
  return (
    <View pointerEvents="none" style={[
      styles.position,
      modal ? { top: 12 + (statusBarTranslucent ? StatusBar.currentHeight ?? 0 : 0) } : styles.bottom,
    ]}>
      <View style={styles.banner}>
        <Icon size={18} color={error ? theme.colors.danger : theme.colors.primary} />
        <Text accessibilityLiveRegion="polite" numberOfLines={2} style={styles.message}>{toastText(active.event)}</Text>
      </View>
    </View>
  );
}

export function ToastModal({ children, visible = true, statusBarTranslucent, ...props }: ModalProps) {
  return (
    <Modal {...props} visible={visible} statusBarTranslucent={statusBarTranslucent}>
      {children}
      {visible && <ToastHost modal statusBarTranslucent={statusBarTranslucent} />}
    </Modal>
  );
}

const styles = StyleSheet.create({
  position: { position: 'absolute', left: 16, right: 16, zIndex: 20, alignItems: 'center' },
  bottom: { bottom: 10 },
  banner: {
    backgroundColor: theme.colors.surfaceElevated, borderRadius: theme.borderRadius.full,
    borderWidth: 1, borderColor: theme.colors.borderLight, paddingHorizontal: 14, paddingVertical: 10,
    maxWidth: 420, flexDirection: 'row', alignItems: 'center', gap: 8, elevation: 7,
  },
  message: { flexShrink: 1, color: theme.colors.textPrimary, fontSize: 13, fontWeight: '600' },
});
