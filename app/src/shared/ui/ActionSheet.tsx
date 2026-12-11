import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { ModalSheet } from './ModalSheet';
import { theme } from '@/shared/theme';

export interface SheetAction {
  label: string;
  icon: React.ComponentType<{ size: number; color: string }>;
  onPress: () => void;
  destructive?: boolean;
}

export function ActionSheet({ title, actions, onClose }: {
  title: string;
  actions: SheetAction[];
  onClose: () => void;
}) {
  return (
    <ModalSheet visible onClose={onClose} showHandle={false} showCloseButton={false}>
      <Text accessibilityRole="header" numberOfLines={2} style={styles.title}>{title}</Text>
      <ScrollView bounces={false} contentContainerStyle={styles.actions}>
        {actions.map(({ label, icon: Icon, onPress, destructive }) => (
          <TouchableOpacity key={label} style={styles.action} activeOpacity={0.62} accessibilityRole="button"
            onPress={() => { onClose(); onPress(); }}>
            <Icon size={21} color={destructive ? theme.colors.danger : theme.colors.textSecondary} />
            <Text style={[styles.label, destructive && styles.destructive]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  title: {
    color: theme.colors.textPrimary, textAlign: 'center', fontSize: 17, fontWeight: '700',
    marginHorizontal: 24, marginTop: 20, marginBottom: 12,
  },
  actions: { paddingHorizontal: 16 },
  action: { minHeight: 50, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 14 },
  label: { flex: 1, color: theme.colors.textPrimary, fontSize: 15, fontWeight: '500' },
  destructive: { color: theme.colors.danger },
});
