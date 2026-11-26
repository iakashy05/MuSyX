import React, { useState, useMemo, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Alert,
  TextInput,
} from 'react-native';
import { Plus, FolderPlus } from 'lucide-react-native';
import {
  usePlayer,
  usePlaylists,
  useAudioLibrary,
  useTrackActions,
} from '@/hooks';
import { Button, EmptyState } from '@/components/ui';
import {
  PlaylistCard,
  PlaylistDetailView,
  CreatePlaylistModal,
} from '@/components/playlists';
import { localDocuments } from '@/services/localDocuments';
import { importPlaylist, exportPlaylist } from '@/utils/musicDocuments';
import { Track } from '@/types';
import { CollectionHeader } from '@/components/navigation/CollectionHeader';
import { theme } from '@/theme';

interface PlaylistsScreenProps {
  onSelectTrack?: (track: Track, queue?: Track[]) => void;
  currentTrackId?: string | null;
  isPlaying?: boolean;
  onBack: () => void;
  hasMiniPlayer?: boolean;
  selectedPlaylistId: string | null;
  onSelectPlaylist: (playlistId: string | null) => void;
}

function formatTotalTime(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0 min';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return hours > 0 ? `${hours} hr ${minutes} min` : `${minutes} min`;
}

export function PlaylistsScreen({
  onSelectTrack,
  currentTrackId,
  isPlaying = false,
  onBack,
  hasMiniPlayer = false,
  selectedPlaylistId,
  onSelectPlaylist: setSelectedPlaylistId,
}: PlaylistsScreenProps) {
  const { tracks, indexedTracks } = useAudioLibrary();
  const [searchQuery, setSearchQuery] = useState("");
  const { playTrack } = usePlayer();
  const trackActions = useTrackActions();
  const {
    playlists,
    createPlaylist,
    deletePlaylist,
    removeTrackFromPlaylist,
    renamePlaylist,
    moveTrack,
  } = usePlaylists();

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [documentBusy, setDocumentBusy] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const query = searchQuery.toLowerCase().trim();
  const matchingTrackIds = useMemo(() => new Set(tracks.filter((track) =>
    [track.title, track.artist, track.album].some((value) => value?.toLowerCase().includes(query))
  ).map((track) => track.id)), [tracks, query]);

  // Map of all tracks for fast lookup
  const tracksMap = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);

  // Active playlist object and tracks
  const activePlaylist = useMemo(() => {
    if (!selectedPlaylistId) return null;
    return playlists.find((p) => p.id === selectedPlaylistId) || null;
  }, [selectedPlaylistId, playlists]);

  const activePlaylistTracks = useMemo<Track[]>(() => {
    if (!activePlaylist) return [];
    const filterSongs = query && !activePlaylist.name.toLowerCase().includes(query);
    return activePlaylist.trackIds
      .map((id) => tracksMap.get(id))
      .filter((t): t is Track => !!t && (!filterSongs || matchingTrackIds.has(t.id)));
  }, [activePlaylist, tracksMap, query, matchingTrackIds]);

  const activePlaylistTotalDuration = useMemo(() => {
    const totalSecs = activePlaylistTracks.reduce((acc, t) => acc + (t.duration || 0), 0);
    return formatTotalTime(totalSecs);
  }, [activePlaylistTracks]);

  const handleDeletePlaylist = useCallback(
    (id: string, name: string) => {
      Alert.alert('Delete Playlist', `Are you sure you want to delete "${name}"?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (selectedPlaylistId === id) setSelectedPlaylistId(null);
            await deletePlaylist(id);
          },
        },
      ]);
    },
    [selectedPlaylistId, deletePlaylist, setSelectedPlaylistId]
  );

  const handlePlayAll = useCallback(() => {
    if (activePlaylistTracks.length === 0) return;
    if (onSelectTrack) {
      onSelectTrack(activePlaylistTracks[0], activePlaylistTracks);
    } else {
      playTrack(activePlaylistTracks[0], activePlaylistTracks);
    }
  }, [activePlaylistTracks, onSelectTrack, playTrack]);

  const handleShuffleAll = () => {
    if (activePlaylistTracks.length) void playTrack(activePlaylistTracks[Math.floor(Math.random() * activePlaylistTracks.length)], activePlaylistTracks, true);
  };

  const importFromFile = async () => {
    setDocumentBusy(true);
    try {
      const file = await localDocuments.read();
      if (!file) return;
      if (!/\.m3u8?$/i.test(file.name)) throw new Error("Choose an M3U or M3U8 playlist.");
      const result = importPlaylist(file.contents, indexedTracks);
      if (!result.ids.length) throw new Error("None of the playlist tracks matched this device library.");
      const playlist = await createPlaylist(file.name.replace(/\.m3u8?$/i, "") || "Imported playlist", undefined, result.ids);
      setSelectedPlaylistId(playlist.id);
      if (result.unmatched) Alert.alert("Playlist imported", result.unmatched + " entries could not be matched.");
    } catch (failure) {
      Alert.alert("Import playlist", failure instanceof Error ? failure.message : "Could not import the playlist.");
    } finally { setDocumentBusy(false); }
  };

  const exportToFile = async () => {
    if (!activePlaylist) return;
    setDocumentBusy(true);
    try {
      const index = new Map(indexedTracks.map((track) => [track.id, track]));
      const available = activePlaylist.trackIds.flatMap((id) => index.get(id) ?? []);
      if (!available.length) throw new Error("This playlist has no available songs to export.");
      const name = activePlaylist.name.replace(/[^\p{L}\p{N} ._-]/gu, "_").trim() || "MuSyX playlist";
      await localDocuments.write(name + ".m3u8", exportPlaylist(available));
    } catch (failure) {
      Alert.alert("Export playlist", failure instanceof Error ? failure.message : "Could not export the playlist.");
    } finally { setDocumentBusy(false); }
  };

  // 1. PLAYLIST DETAIL VIEW
  if (selectedPlaylistId && activePlaylist) {
    return (
      <>
      <PlaylistDetailView
        playlist={activePlaylist}
        tracks={activePlaylistTracks}
        totalDurationLabel={activePlaylistTotalDuration}
        currentTrackId={currentTrackId}
        isPlaying={isPlaying}
        hasMiniPlayer={hasMiniPlayer}
        onBack={() => setSelectedPlaylistId(null)}
        onDeletePlaylist={() => handleDeletePlaylist(activePlaylist.id, activePlaylist.name)}
        onRenamePlaylist={() => setRenameOpen(true)}
        onExportPlaylist={exportToFile}
        documentBusy={documentBusy}
        onMoveTrack={(trackId, targetId) => void moveTrack(activePlaylist.id, trackId, targetId)}
        canReorder={!query}
        onPlayAll={handlePlayAll}
        onShuffleAll={handleShuffleAll}
        onSelectTrack={(track, queue) =>
          onSelectTrack ? onSelectTrack(track, queue) : playTrack(track, queue)
        }
        onOpenTrackMenu={(track) =>
          trackActions?.openMenu(track, {
            onRemoveFromPlaylist: () =>
              removeTrackFromPlaylist(activePlaylist.id, track.id),
          })
        }
      />
      <CreatePlaylistModal visible={renameOpen} initialName={activePlaylist.name}
        onClose={() => setRenameOpen(false)} onCreate={(name) => renamePlaylist(activePlaylist.id, name)} />
      </>
    );
  }

  // 2. PLAYLISTS OVERVIEW (Seamless, borderless dark design)
  return (
    <View style={styles.container}>
      <CollectionHeader title="Playlists" onBack={onBack} />
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          hasMiniPlayer && styles.scrollContentWithMiniPlayer,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.actions}>
            <Button variant="secondary" size="sm" onPress={importFromFile} disabled={documentBusy}>Import</Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus size={16} color="#000000" />}
              onPress={() => setIsCreateModalOpen(true)}
            >
              New
            </Button>
          </View>
          {(playlists.length > 4 || !!searchQuery) && <TextInput value={searchQuery} onChangeText={setSearchQuery}
            placeholder="Search playlists" placeholderTextColor={theme.colors.textMuted}
            accessibilityLabel="Search playlists" style={styles.search} /> }
        </View>

        {/* Custom Playlists (Seamless list without boxed borders) */}
        <View style={styles.section}>
          {playlists.length === 0 ? (
            <EmptyState
              icon={<FolderPlus size={36} color={theme.colors.primary} />}
              title="No Custom Playlists"
              description="Organize your tracks into personal playlists for workouts, road trips, or chill vibes."
              action={{
                label: 'Create Playlist',
                onPress: () => setIsCreateModalOpen(true),
                icon: <Plus size={16} color="#000000" />,
              }}
            />
          ) : (
            <View style={styles.playlistsList}>
              {playlists.filter((playlist) => !query || playlist.name.toLowerCase().includes(query) || playlist.trackIds.some((id) => matchingTrackIds.has(id))).map((playlist) => {
                const durationSecs = playlist.trackIds.reduce((sum, id) => {
                  const t = tracksMap.get(id);
                  return sum + (t?.duration || 0);
                }, 0);
                const durationLabel = formatTotalTime(durationSecs);

                return (
                  <PlaylistCard
                    key={playlist.id}
                    playlist={playlist}
                    durationLabel={durationLabel}
                    onPress={() => setSelectedPlaylistId(playlist.id)}
                    onDelete={() => handleDeletePlaylist(playlist.id, playlist.name)}
                  />
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Create Playlist Modal */}
      <CreatePlaylistModal
        visible={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreate={createPlaylist}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  search: { color: theme.colors.textPrimary, backgroundColor: theme.colors.surfaceElevated, marginTop: 12, padding: 10, borderRadius: theme.borderRadius.md },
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
  section: {
    paddingHorizontal: 16,
    marginTop: 20,
  },
  playlistsList: {
    marginTop: 2,
  },
});
