import React, { useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Switch, Text, View } from 'react-native';
import { ChevronDown, ChevronRight, FolderOpen, RotateCw, SlidersHorizontal, X } from 'lucide-react-native';
import { useAudioLibrary, usePlayer } from '@/hooks';
import { artworkService } from '@/services';
import { feedback, nativePlaybackService } from '@/services/nativePlaybackService';
import { theme } from '@/theme';

interface ProfileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

function SettingRow({ title, detail, icon, onPress, disabled }: {
  title: string;
  detail?: string;
  icon?: React.ReactNode;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={() => { feedback(); onPress(); }}>
      {icon}
      <View style={styles.label}>
        <Text style={styles.title}>{title}</Text>
        {detail && <Text style={styles.detail}>{detail}</Text>}
      </View>
    </Pressable>
  );
}

export function ProfileDrawer({ isOpen, onClose }: ProfileDrawerProps) {
  const { tracks, folders, excludedFolders, toggleExcludedFolder, hideShortClips, setHideShortClips, loading, refreshing, rescan } = useAudioLibrary();
  const { clearHistory, reset } = usePlayer();
  const [expanded, setExpanded] = useState<'folders' | 'storage' | null>(null);
  const busy = loading || refreshing;
  const accent = { true: theme.colors.primaryMuted, false: theme.colors.surfaceSubtle };
  const toggle = (section: 'folders' | 'storage') => setExpanded((current) => current === section ? null : section);
  const close = () => { setExpanded(null); onClose(); };
  const confirm = (title: string, button: string, action: () => Promise<void>) => {
    Alert.alert(title, undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: button, style: 'destructive', onPress: () => { void action().catch(() => {}); } },
    ]);
  };

  return (
    <Modal visible={isOpen} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Close settings" onPress={close} />
        <View style={styles.drawer} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.heading}>Settings</Text>
            <Pressable style={styles.close} accessibilityRole="button" accessibilityLabel="Close settings"
              onPress={() => { feedback(); close(); }}>
              <X size={22} color={theme.colors.textSecondary} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <Text style={styles.section}>Library</Text>
            <SettingRow title={busy ? 'Scanning music…' : 'Rescan music'} detail={tracks.length + (tracks.length === 1 ? ' track' : ' tracks')}
              icon={<RotateCw size={18} color={theme.colors.textSecondary} />} onPress={rescan} disabled={busy} />
            <SettingRow title="Music folders" icon={expanded === 'folders'
              ? <ChevronDown size={18} color={theme.colors.textSecondary} />
              : <FolderOpen size={18} color={theme.colors.textSecondary} />}
              onPress={() => toggle('folders')} />
            {expanded === 'folders' && <View style={styles.indented}>
              {folders.length ? folders.map(({ id, label }) => {
                const enabled = !excludedFolders.includes(id);
                return <View key={id} style={styles.row}>
                  <View style={styles.label}>
                    <Text style={styles.title} numberOfLines={1}>{label}</Text>
                    <Text style={styles.detail} numberOfLines={2}>{id}</Text>
                  </View>
                  <Switch accessibilityLabel={'Include ' + id} value={enabled} trackColor={accent}
                    thumbColor={enabled ? theme.colors.primary : theme.colors.textMuted}
                    onValueChange={() => { feedback(); toggleExcludedFolder(id); }} />
                </View>;
              }) : <Text style={styles.detail}>No music folders indexed</Text>}
            </View>}
            <View style={styles.row}>
              <Text style={[styles.title, styles.label]}>Hide clips under 15s</Text>
              <Switch accessibilityLabel="Hide clips under 15 seconds" value={hideShortClips} trackColor={accent}
                thumbColor={hideShortClips ? theme.colors.primary : theme.colors.textMuted}
                onValueChange={(value) => { feedback(); setHideShortClips(value); }} />
            </View>
            <Text style={styles.section}>Playback</Text>
            <SettingRow title="Device equalizer" icon={<SlidersHorizontal size={18} color={theme.colors.textSecondary} />}
              onPress={() => { void nativePlaybackService.openEqualizer().catch((error) => Alert.alert('Equalizer', error.message)); }} />
            <View style={styles.divider} />
            <SettingRow title="Storage and history" icon={expanded === 'storage'
              ? <ChevronDown size={18} color={theme.colors.textSecondary} />
              : <ChevronRight size={18} color={theme.colors.textSecondary} />}
              onPress={() => toggle('storage')} />
            {expanded === 'storage' && <View style={styles.indented}>
              <SettingRow title="Clear artwork cache" onPress={() => { void artworkService.clear()
                .catch(() => Alert.alert('Storage', 'Could not clear cached artwork.')); }} />
              <SettingRow title="Clear listening history" onPress={() => confirm('Clear listening history?', 'Clear', clearHistory)} />
              <SettingRow title="Reset playback" onPress={() => confirm('Stop playback and clear the queue?', 'Reset', reset)} />
            </View>}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.60)' },
  drawer: {
    width: '82%', maxWidth: 320, height: '100%', backgroundColor: theme.colors.background,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 8 : 48,
    borderRightColor: theme.colors.border, borderRightWidth: StyleSheet.hairlineWidth,
  },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 10, paddingBottom: 8 },
  heading: { flex: 1, color: theme.colors.textPrimary, fontSize: 23, fontWeight: '700' },
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 16, paddingBottom: 32 },
  section: { color: theme.colors.textMuted, fontSize: 12, fontWeight: '700', marginTop: 16, marginBottom: 4, marginLeft: 4 },
  row: { minHeight: 50, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, gap: 10, paddingVertical: 7 },
  pressed: { backgroundColor: theme.colors.surfaceSubtle },
  title: { color: theme.colors.textPrimary, fontSize: 15, fontWeight: '500' },
  label: { flex: 1 },
  detail: { color: theme.colors.textMuted, fontSize: 12, marginTop: 2 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: theme.colors.border, marginTop: 12 },
  indented: { paddingLeft: 22 },
});
