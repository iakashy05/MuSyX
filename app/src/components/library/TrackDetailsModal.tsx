import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Alert,
  Pressable,
} from 'react-native';
import { Dialog, Input } from '@/components/ui';
import { useAudioLibrary } from '@/hooks';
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
  const { updateTrackMetadata } = useAudioLibrary();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [album, setAlbum] = useState("");
  useEffect(() => { if (!visible) setEditing(false); }, [visible]);
  if (!track) return null;

  const save = async (reset = false) => {
    if (busy || (!reset && !title.trim())) return;
    setBusy(true);
    try {
      await updateTrackMetadata(track.id, reset ? undefined : {
        title: title.trim(), artist: artist.trim() || "Unknown Artist", album: album.trim(),
      });
      onClose();
    } catch (failure) {
      Alert.alert("Track details", failure instanceof Error ? failure.message : "Could not save music details.");
    } finally { setBusy(false); }
  };

  if (editing) return (
    <Dialog visible={visible} onClose={onClose} title="Edit library details" confirmText="Save"
      onConfirm={() => void save()} cancelText="Cancel" description="Applies to your MuSyX library.">
      <View style={{ gap: 10 }}>
        <Input value={title} onChangeText={setTitle} placeholder="Title" accessibilityLabel="Title" maxLength={160} />
        <Input value={artist} onChangeText={setArtist} placeholder="Artist" accessibilityLabel="Artist" maxLength={160} />
        <Input value={album} onChangeText={setAlbum} placeholder="Album" accessibilityLabel="Album" maxLength={160} />
        <Pressable onPress={() => void save(true)} disabled={busy} accessibilityRole="button">
          <Text style={styles.valueHighlight}>Use original tags</Text>
        </Pressable>
      </View>
    </Dialog>
  );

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
        <Pressable accessibilityRole="button" style={styles.detailRow} onPress={() => {
          setTitle(track.title); setArtist(track.artist); setAlbum(track.album || ""); setEditing(true);
        }}>
          <Text style={styles.valueHighlight}>Edit library details</Text>
        </Pressable>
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
