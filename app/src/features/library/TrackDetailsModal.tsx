import { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Alert,
  Pressable,
} from 'react-native';
import { Dialog, Input } from '@/shared/ui';
import { useAudioLibrary } from './AudioLibraryContext';
import { Track } from '@/shared/track';
import { formatDuration } from '@/shared/formatters';
import { theme } from '@/shared/theme';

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

  const facts = [formatDuration(track.duration), track.extension?.toUpperCase()].filter(Boolean).join(' · ');
  return (
    <Dialog visible={visible} onClose={onClose} title="Song details"
      cancelText="" confirmText="Close" onConfirm={onClose}>
      <View style={styles.summary}>
        <Text style={styles.songTitle} numberOfLines={2}>{track.title}</Text>
        <Text style={styles.secondary} numberOfLines={2}>{track.artist || 'Unknown artist'}</Text>
        {track.album && track.album !== track.title ? (
          <Text style={styles.secondary} numberOfLines={1}>{track.album}</Text>
        ) : null}
        <Text style={styles.secondary}>{facts}</Text>
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => {
          setTitle(track.title); setArtist(track.artist); setAlbum(track.album || ''); setEditing(true);
        }}>
          <Text style={styles.valueHighlight}>Edit details</Text>
        </Pressable>
      </View>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  summary: { gap: 5, marginTop: 6 },
  songTitle: { color: theme.colors.textPrimary, fontSize: 16, fontWeight: '700' },
  secondary: { color: theme.colors.textSecondary, fontSize: 13 },
  valueHighlight: { color: theme.colors.primary, fontSize: 14, fontWeight: '600', marginTop: 6 },
});
