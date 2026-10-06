import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  TextInput,
  Modal,
  Alert,
} from 'react-native';
import { ListMusic, Plus, Heart, Clock, Play, Trash2, FolderPlus } from 'lucide-react-native';
import { useFavorites, usePlayer } from '@/hooks';
import { storageService } from '@/services';
import { Playlist } from '@/types';
import { theme } from '@/theme';

interface PlaylistsScreenProps {
  onNavigateToFavorites?: () => void;
  hasMiniPlayer?: boolean;
}

export function PlaylistsScreen({
  onNavigateToFavorites,
  hasMiniPlayer = false,
}: PlaylistsScreenProps) {
  const { favoritesCount } = useFavorites();
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');

  // Load custom playlists from storage
  useEffect(() => {
    let mounted = true;
    storageService.getPlaylists().then((data) => {
      if (mounted) {
        setPlaylists(data);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleCreatePlaylist = async () => {
    const trimmed = newPlaylistName.trim();
    if (!trimmed) {
      Alert.alert('Playlist Name Required', 'Please enter a name for your playlist.');
      return;
    }

    const newPlaylist: Playlist = {
      id: `playlist-${Date.now()}`,
      name: trimmed,
      trackIds: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const updated = [newPlaylist, ...playlists];
    setPlaylists(updated);
    await storageService.savePlaylists(updated);
    setNewPlaylistName('');
    setIsCreateModalOpen(false);
  };

  const handleDeletePlaylist = async (id: string, name: string) => {
    Alert.alert(
      'Delete Playlist',
      `Are you sure you want to delete "${name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const updated = playlists.filter((p) => p.id !== id);
            setPlaylists(updated);
            await storageService.savePlaylists(updated);
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          hasMiniPlayer && styles.scrollContentWithMiniPlayer,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <Text style={styles.title}>Playlists</Text>
            <Pressable
              style={({ pressed }) => [styles.createHeaderButton, pressed && styles.buttonPressed]}
              onPress={() => setIsCreateModalOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Create new playlist"
            >
              <Plus size={16} color="#000000" />
              <Text style={styles.createHeaderButtonText}>New</Text>
            </Pressable>
          </View>
          <Text style={styles.subtitle}>
            Quick collections and your custom playlists
          </Text>
        </View>

        {/* Smart Collections Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Smart Collections</Text>

          <Pressable
            style={({ pressed }) => [styles.collectionCard, pressed && styles.cardPressed]}
            onPress={onNavigateToFavorites}
            accessibilityRole="button"
            accessibilityLabel="Favorites collection"
          >
            <View style={[styles.collectionIconWrapper, styles.favIconWrapper]}>
              <Heart size={22} color={theme.colors.primary} fill={theme.colors.primary} />
            </View>
            <View style={styles.collectionMeta}>
              <Text style={styles.collectionTitle}>Favorites</Text>
              <Text style={styles.collectionSub}>
                {favoritesCount} {favoritesCount === 1 ? 'track' : 'tracks'} loved
              </Text>
            </View>
            <View style={styles.chevronPlaceholder}>
              <Text style={styles.viewLinkText}>View</Text>
            </View>
          </Pressable>
        </View>

        {/* Custom User Playlists Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Your Playlists</Text>
            <Text style={styles.playlistCountText}>{playlists.length}</Text>
          </View>

          {playlists.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconContainer}>
                <FolderPlus size={36} color={theme.colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>No Custom Playlists</Text>
              <Text style={styles.emptySub}>
                Organize your tracks into personal playlists for road trips, workouts, or chill vibes.
              </Text>
              <Pressable
                style={({ pressed }) => [styles.createActionButton, pressed && styles.buttonPressed]}
                onPress={() => setIsCreateModalOpen(true)}
              >
                <Plus size={16} color="#000000" />
                <Text style={styles.createActionButtonText}>Create Your First Playlist</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.playlistList}>
              {playlists.map((playlist) => (
                <View key={playlist.id} style={styles.playlistCard}>
                  <View style={styles.playlistArtwork}>
                    <ListMusic size={22} color={theme.colors.primary} />
                  </View>
                  <View style={styles.playlistInfo}>
                    <Text style={styles.playlistName} numberOfLines={1}>
                      {playlist.name}
                    </Text>
                    <Text style={styles.playlistMeta}>
                      {playlist.trackIds.length} {playlist.trackIds.length === 1 ? 'song' : 'songs'}
                    </Text>
                  </View>
                  <Pressable
                    style={({ pressed }) => [styles.deleteButton, pressed && styles.deleteButtonPressed]}
                    onPress={() => handleDeletePlaylist(playlist.id, playlist.name)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete playlist ${playlist.name}`}
                  >
                    <Trash2 size={16} color={theme.colors.textMuted} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Create Playlist Modal */}
      <Modal
        visible={isCreateModalOpen}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setIsCreateModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>New Playlist</Text>
            <Text style={styles.modalSubtitle}>Give your collection a memorable name</Text>

            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Late Night Drives"
              placeholderTextColor={theme.colors.textMuted}
              value={newPlaylistName}
              onChangeText={setNewPlaylistName}
              autoFocus={true}
              maxLength={40}
            />

            <View style={styles.modalButtonsRow}>
              <Pressable
                style={({ pressed }) => [styles.modalCancelButton, pressed && styles.buttonPressed]}
                onPress={() => {
                  setNewPlaylistName('');
                  setIsCreateModalOpen(false);
                }}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.modalSaveButton, pressed && styles.buttonPressed]}
                onPress={handleCreatePlaylist}
              >
                <Text style={styles.modalSaveText}>Create</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  scrollContentWithMiniPlayer: {
    paddingBottom: 16,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  badgeText: {
    color: theme.colors.primary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  createHeaderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.full,
    paddingHorizontal: 14,
    paddingVertical: 7,
    gap: 4,
  },
  createHeaderButtonText: {
    color: '#000000',
    fontSize: 13,
    fontWeight: '700',
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  section: {
    paddingHorizontal: 16,
    marginTop: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 10,
  },
  playlistCountText: {
    color: theme.colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  collectionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  cardPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  collectionIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  favIconWrapper: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.3)',
  },
  collectionMeta: {
    flex: 1,
  },
  collectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  collectionSub: {
    color: theme.colors.textSecondary,
    fontSize: 13,
  },
  chevronPlaceholder: {
    paddingLeft: 8,
  },
  viewLinkText: {
    color: theme.colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  emptyIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  emptySub: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  createActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: theme.borderRadius.full,
    gap: 6,
  },
  createActionButtonText: {
    color: '#000000',
    fontSize: 13,
    fontWeight: '700',
  },
  playlistList: {
    gap: 8,
  },
  playlistCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  playlistArtwork: {
    width: 44,
    height: 44,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: theme.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  playlistInfo: {
    flex: 1,
  },
  playlistName: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  playlistMeta: {
    color: theme.colors.textSecondary,
    fontSize: 12,
  },
  deleteButton: {
    padding: 8,
  },
  deleteButtonPressed: {
    opacity: 0.5,
  },
  buttonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  modalTitle: {
    color: theme.colors.textPrimary,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 4,
  },
  modalSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    marginBottom: 16,
  },
  modalInput: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: theme.colors.textPrimary,
    fontSize: 15,
    marginBottom: 20,
  },
  modalButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  modalCancelButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: theme.borderRadius.full,
  },
  modalCancelText: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  modalSaveButton: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: theme.borderRadius.full,
  },
  modalSaveText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '700',
  },
});
