import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { feedback } from '@/services/nativePlaybackService';
import { theme } from '@/theme';

export function CollectionHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" style={styles.back}
        onPress={() => { feedback(); onBack(); }}>
        <ArrowLeft size={23} color={theme.colors.textPrimary} />
      </Pressable>
      <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>{title}</Text>
      <View style={styles.spacer} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { minHeight: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 },
  back: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  spacer: { width: 48 },
  title: { flex: 1, color: theme.colors.textPrimary, fontSize: 20, fontWeight: '700', textAlign: 'center' },
});
