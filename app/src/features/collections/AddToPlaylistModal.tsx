import { useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  ScrollView,
} from 'react-native';
import Plus from 'lucide-react-native/icons/plus';
import Check from 'lucide-react-native/icons/check';
import FolderPlus from 'lucide-react-native/icons/folder-plus';
import { ModalSheet, Button, Input, EmptyState } from '@/shared/ui';
import { Track } from '@/shared/track';
import { PlaylistIcon } from './PlaylistIcon';
import { usePlaylists } from './PlaylistsContext';
import { theme } from '@/shared/theme';

interface AddToPlaylistModalProps {
  visible: boolean;
  tracks: Track[];
  onClose: () => void;
}

export function AddToPlaylistModal({
  visible,
  tracks,
  onClose,
}: AddToPlaylistModalProps) {
  const { playlists, createPlaylist, toggleTrackInPlaylist, addTracksToPlaylist } = usePlaylists();
  const [isCreating, setIsCreating] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [nameError, setNameError] = useState(false);

  const creating = useRef(false);

  const updating = useRef(false);
  const track = tracks[0];
  const multiple = tracks.length > 1;
  if (!track) return null;
  const trackIds = tracks.map((item) => item.id);

  const handleToggle = async (playlistId: string) => {
    if (updating.current || creating.current) return;
    updating.current = true;
    try {
      if (multiple) await addTracksToPlaylist(playlistId, trackIds);
      else await toggleTrackInPlaylist(playlistId, track.id);
    } catch {
      return; // The playlist provider reports the failure.
    } finally {
      updating.current = false;
    }
  };

  const handleCreateAndAdd = async () => {
    const trimmed = newPlaylistName.trim();
    if (creating.current || updating.current) return;
    if (!trimmed) {
      setNameError(true);
      return;
    }
    creating.current = true;
    try {
      await createPlaylist(trimmed, { trackIds });
      setNewPlaylistName('');
      setIsCreating(false);
    } catch {
      // Keep the input available for a retry.
    } finally {
      creating.current = false;
    }
  };

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title="Add to Playlist"
      subtitle={multiple ? tracks.length + ' songs' : track.title + ' · ' + track.artist}
    >
      {/* Quick Create Section */}
      <View style={styles.createSection}>
        {isCreating ? (
          <View style={styles.createBox}>
            <Input
              placeholder="Playlist name..."
              value={newPlaylistName}
              error={nameError ? 'Enter a playlist name' : undefined}
              onChangeText={(name) => { setNewPlaylistName(name); setNameError(false); }}
              autoFocus={true}
              maxLength={40}
              onSubmitEditing={handleCreateAndAdd}
              returnKeyType="done"
            />
            <View style={styles.createActionsRow}>
              <Button
                variant="ghost"
                size="sm"
                onPress={() => {
                  setNewPlaylistName('');
                  setNameError(false);
                  setIsCreating(false);
                }}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onPress={handleCreateAndAdd}
              >
                Create & Add
              </Button>
            </View>
          </View>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            icon={<Plus size={16} color={theme.colors.primary} />}
            onPress={() => setIsCreating(true)}
            fullWidth={true}
          >
            New Playlist
          </Button>
        )}
      </View>

      <View style={styles.divider} />

      {/* Existing Playlists List */}
      <ScrollView style={styles.playlistList} bounces={false}>
        {playlists.length === 0 ? (
          <EmptyState
            icon={<FolderPlus size={32} color={theme.colors.textMuted} />}
            title="No custom playlists"
            description="Create a playlist to add your selection."
            style={styles.emptyState}
          />
        ) : (
          playlists.map((pl) => {
            const existing = new Set(pl.trackIds);
            const inPl = trackIds.every((id) => existing.has(id));
            return (
              <Pressable
                key={pl.id}
                style={({ pressed }) => [
                  styles.playlistRow,
                  pressed && styles.playlistRowPressed,
                ]}
                disabled={multiple && inPl}
                accessibilityRole="button"
                accessibilityState={{ selected: inPl, disabled: multiple && inPl }}
                onPress={() => handleToggle(pl.id)}
              >
                <View style={styles.playlistIconBox}>
                  <PlaylistIcon size={18} color={theme.colors.primary} />
                </View>

                <View style={styles.playlistMeta}>
                  <Text style={styles.playlistName} numberOfLines={1}>
                    {pl.name}
                  </Text>
                  <Text style={styles.playlistSub}>
                    {pl.trackIds.length} {pl.trackIds.length === 1 ? 'song' : 'songs'}
                  </Text>
                </View>

                <View
                  style={[
                    styles.checkCircle,
                    inPl && styles.checkCircleActive,
                  ]}
                >
                  {inPl ? (
                    <Check size={14} color="#000000" strokeWidth={3} />
                  ) : null}
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      {/* Done Button */}
      <View style={styles.footer}>
        <Button variant="secondary" fullWidth={true} onPress={onClose}>
          Done
        </Button>
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  createSection: {
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  createBox: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.borderRadius.md,
    padding: 10,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    gap: 8,
  },
  createActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginVertical: 4,
  },
  playlistList: {
    maxHeight: 280,
    paddingHorizontal: 16,
    marginVertical: 6,
  },
  emptyState: {
    paddingVertical: 20,
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  playlistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: theme.borderRadius.md,
    gap: 12,
  },
  playlistRowPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  playlistIconBox: {
    width: 38,
    height: 38,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playlistMeta: {
    flex: 1,
  },
  playlistName: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  playlistSub: {
    color: theme.colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: theme.colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
});
