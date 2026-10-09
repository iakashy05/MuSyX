import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
} from 'react-native';
import { Dialog, Badge } from '@/components/ui';
import { Track } from '@/types';
import { formatDuration } from '@/utils';
import { theme } from '@/theme';

interface TrackDetailsModalProps {
  visible: boolean;
  track: Track | null;
  onClose: () => void;
}

export function TrackDetailsModal({
  visible,
  track,
  onClose,
}: TrackDetailsModalProps) {
  if (!track) return null;

  return (
    <Dialog
      visible={visible}
      onClose={onClose}
      title="Track Details"
      confirmText="Close"
      confirmVariant="primary"
      onConfirm={onClose}
    >
      <ScrollView style={styles.content} bounces={false}>
        {/* Title */}
        <View style={styles.detailRow}>
          <Text style={styles.label}>Title</Text>
          <Text style={styles.value} numberOfLines={2}>
            {track.title}
          </Text>
        </View>

        {/* Artist */}
        <View style={styles.detailRow}>
          <Text style={styles.label}>Artist</Text>
          <Text style={styles.value} numberOfLines={2}>
            {track.artist || 'Unknown Artist'}
          </Text>
        </View>

        {/* Album */}
        <View style={styles.detailRow}>
          <Text style={styles.label}>Album</Text>
          <Text style={styles.value} numberOfLines={2}>
            {track.album || 'Unknown Album'}
          </Text>
        </View>

        {/* Duration & Format */}
        <View style={styles.gridRow}>
          <View style={styles.gridItem}>
            <Text style={styles.label}>Duration</Text>
            <Text style={styles.valueHighlight}>
              {formatDuration(track.duration)}
            </Text>
          </View>
          <View style={styles.gridItem}>
            <Text style={styles.label}>Format</Text>
            <Text style={styles.valueHighlight}>
              {track.extension ? track.extension.toUpperCase() : 'AUDIO'}
            </Text>
          </View>
        </View>

        {/* Folder */}
        <View style={styles.detailRow}>
          <Text style={styles.label}>Folder</Text>
          <Text style={styles.value}>{track.folder || 'Music'}</Text>
        </View>

        {/* File Path */}
        <View style={styles.detailRow}>
          <Text style={styles.label}>File Path</Text>
          <View style={styles.pathBox}>
            <Text style={styles.pathText} selectable={true}>
              {track.uri}
            </Text>
          </View>
        </View>
      </ScrollView>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  content: {
    maxHeight: 380,
    marginBottom: 8,
  },
  detailRow: {
    marginBottom: 12,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  gridItem: {
    flex: 1,
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.borderRadius.md,
    padding: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  label: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  value: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '500',
  },
  valueHighlight: {
    color: theme.colors.primary,
    fontSize: 15,
    fontWeight: '700',
  },
  pathBox: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.borderRadius.sm,
    padding: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginTop: 2,
  },
  pathText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    lineHeight: 16,
  },
});
