import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Alert,
  Modal,
  Pressable,
  TextInput,
} from 'react-native';
import { ArrowUpDown, Check, Plus, FolderPlus, Play, Shuffle, Pencil, Trash2 } from 'lucide-react-native';
import {
  usePlayer,
  usePlaylists,
  useAudioLibrary,
  useTrackActions,
} from '@/hooks';
import { EmptyState, IconButton } from '@/components/ui';
import {
  PlaylistCard,
  PlaylistDetailView,
  CreatePlaylistModal,
} from '@/components/playlists';
import { ActionSheet, SheetAction } from '@/components/ui/ActionSheet';
import { Playlist, Track } from '@/types';
import { CollectionHeader } from '@/components/navigation/CollectionHeader';
import { theme } from '@/theme';

export type PlaylistSelection = { kind: 'playlist' | 'folder'; id: string };

const SOURCE_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'playlist', label: 'MuSyX' },
  { value: 'folder', label: 'Device' },
] as const;

type PlaylistSource = (typeof SOURCE_OPTIONS)[number]['value'];

function MenuOption({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable style={({ pressed }) => [styles.menuOption, pressed && styles.menuOptionPressed]}
      accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={onPress}>
      <Text style={styles.menuLabel}>{label}</Text>
      {selected && <Check size={16} color={theme.colors.primary} />}
    </Pressable>
  );
}

interface PlaylistsScreenProps {
  onSelectTrack?: (track: Track, queue?: Track[]) => void;
  currentTrackId?: string | null;
  onBack: () => void;
  hasMiniPlayer?: boolean;
  selection: PlaylistSelection | null;
  onSelect: (selection: PlaylistSelection | null) => void;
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
  onBack,
  hasMiniPlayer = false,
  selection,
  onSelect,
}: PlaylistsScreenProps) {
  const { tracks, indexedTracks, folders } = useAudioLibrary();
  const selectedPlaylistId = selection?.kind === 'playlist' ? selection.id : null;
  const folderGroups = useMemo(() => {
    const tracksByFolder = new Map<string, Track[]>();
    for (const track of indexedTracks) {
      const id = track.folderPath || track.folder || 'Music';
      const group = tracksByFolder.get(id);
      if (group) group.push(track);
      else tracksByFolder.set(id, [track]);
    }
    return folders.map(({ id, label }) => ({ id, label, tracks: tracksByFolder.get(id) ?? [] }));
  }, [indexedTracks, folders]);
  const activeFolder = selection?.kind === 'folder' ? folderGroups.find(({ id }) => id === selection.id) : undefined;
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
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [source, setSource] = useState<PlaylistSource>('all');
  const [sortMenuTop, setSortMenuTop] = useState<number | null>(null);
  const sortAnchor = useRef<View>(null);
  const [renameTarget, setRenameTarget] = useState<Playlist | null>(null);
  const [menu, setMenu] = useState<PlaylistSelection | null>(null);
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

  const handleDeletePlaylist = useCallback(
    (id: string, name: string) => {
      Alert.alert('Delete Playlist', `Are you sure you want to delete "${name}"?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (selectedPlaylistId === id) onSelect(null);
            await deletePlaylist(id);
          },
        },
      ]);
    },
    [selectedPlaylistId, deletePlaylist, onSelect]
  );

  const selectTrack = onSelectTrack ?? playTrack;
  const playCollection = (songs: Track[], shuffle = false) => {
    if (!songs.length) return;
    if (shuffle) void playTrack(songs[Math.floor(Math.random() * songs.length)], songs, true);
    else void selectTrack(songs[0], songs);
  };

  const menuFolder = menu?.kind === 'folder' ? folderGroups.find(({ id }) => id === menu.id) : undefined;
  const menuPlaylist = menu?.kind === 'playlist' ? playlists.find(({ id }) => id === menu.id) : undefined;
  const menuSongs = menuFolder?.tracks ?? menuPlaylist?.trackIds.flatMap((id) => tracksMap.get(id) ?? []) ?? [];
  const menuActions: SheetAction[] = menuSongs.length ? [
    { label: 'Play all', icon: Play, onPress: () => playCollection(menuSongs) },
    { label: 'Shuffle', icon: Shuffle, onPress: () => playCollection(menuSongs, true) },
  ] : [];
  if (menuPlaylist) {
    menuActions.push({ label: 'Rename playlist', icon: Pencil, onPress: () => setRenameTarget(menuPlaylist) });
    menuActions.push({ label: 'Delete playlist', icon: Trash2,
      onPress: () => handleDeletePlaylist(menuPlaylist.id, menuPlaylist.name), destructive: true });
  }
  const menuTitle = menuFolder?.label ?? menuPlaylist?.name;
  const dialogs = <>
    {menuTitle && <ActionSheet title={menuTitle} actions={menuActions} onClose={() => setMenu(null)} />}
    {renameTarget && <CreatePlaylistModal visible initialName={renameTarget.name}
      onClose={() => setRenameTarget(null)} onCreate={(name) => renamePlaylist(renameTarget.id, name)} />}
  </>;

  if ((activeFolder || activePlaylist) && selection) {
    const songs = activeFolder?.tracks ?? activePlaylistTracks;
    const title = activeFolder?.label ?? activePlaylist?.name ?? '';
    const subtitle = songs.length + (songs.length === 1 ? ' song' : ' songs')
      + ' · ' + formatTotalTime(songs.reduce((total, song) => total + (song.duration || 0), 0));
    return (
      <>
        <PlaylistDetailView title={title} tracks={songs} subtitle={subtitle} currentTrackId={currentTrackId}
          onBack={() => onSelect(null)} onOpenOptions={() => setMenu(selection)}
          onPlayAll={() => playCollection(songs)} onShuffleAll={() => playCollection(songs, true)}
          onSelectTrack={selectTrack}
          onOpenTrackMenu={activePlaylist ? (track) => {
            const index = songs.findIndex(({ id }) => id === track.id);
            const above = query ? undefined : songs[index - 1];
            const below = query ? undefined : songs[index + 1];
            trackActions?.openMenu(track, {
              onRemoveFromPlaylist: () => removeTrackFromPlaylist(activePlaylist.id, track.id),
              onMoveUp: above ? () => { void moveTrack(activePlaylist.id, track.id, above.id); } : undefined,
              onMoveDown: below ? () => { void moveTrack(activePlaylist.id, track.id, below.id); } : undefined,
            });
          } : undefined}
        />
        {dialogs}
      </>
    );
  }

  const rows = [
    ...folderGroups.filter(({ label, tracks: songs }) => !query || label.toLowerCase().includes(query)
      || songs.some(({ title, artist, album }) => [title, artist, album].some((value) => value?.toLowerCase().includes(query))))
      .map(({ id, label }) => ({ kind: 'folder' as const, id, name: label })),
    ...playlists.filter(({ name, trackIds }) => !query || name.toLowerCase().includes(query)
      || trackIds.some((id) => matchingTrackIds.has(id)))
      .map(({ id, name }) => ({ kind: 'playlist' as const, id, name })),
  ].filter(({ kind }) => source === 'all' || kind === source)
    .sort((a, b) => sortDirection === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name));
  const closeSortMenu = () => setSortMenuTop(null);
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
          <View style={styles.toolbar}>
            <View style={styles.heading}>
              <Text style={styles.title} accessibilityRole="header">Your Playlists</Text>
              <Text style={styles.count}>{rows.length} {rows.length === 1 ? 'playlist' : 'playlists'}</Text>
            </View>
            <View ref={sortAnchor} collapsable={false}>
              <IconButton icon={<ArrowUpDown size={21} color={theme.colors.textPrimary} />}
                accessibilityLabel="Sort and filter playlists" accessibilityState={{ expanded: sortMenuTop !== null }}
                onPress={() => sortAnchor.current?.measureInWindow((_, y, __, height) => setSortMenuTop(y + height + 4))} />
            </View>
            <IconButton icon={<Plus size={24} color={theme.colors.textPrimary} />}
              accessibilityLabel="Add playlist" onPress={() => setIsCreateModalOpen(true)} />
          </View>
          {(playlists.length + folderGroups.length > 4 || !!searchQuery) && <TextInput value={searchQuery} onChangeText={setSearchQuery}
            placeholder="Search playlists" placeholderTextColor={theme.colors.textMuted}
            accessibilityLabel="Search playlists" style={styles.search} /> }
        </View>

        <View style={styles.list}>
          {rows.map(({ kind, id, name }) => (
            <PlaylistCard key={kind + ':' + id} kind={kind} name={name}
              onPress={() => onSelect({ kind, id })} />
          ))}
          {rows.length === 0 && (
            <EmptyState icon={<FolderPlus size={32} color={theme.colors.primary} />}
              title={query || source !== 'all' ? 'No matching playlists' : 'No playlists yet'} />
          )}
        </View>
      </ScrollView>

      <Modal visible={sortMenuTop !== null} transparent animationType="fade" onRequestClose={closeSortMenu}>
        <View style={styles.menuOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeSortMenu}
            accessibilityRole="button" accessibilityLabel="Dismiss playlist options" />
          <View style={[styles.menu, { top: sortMenuTop ?? 0 }]} accessibilityViewIsModal>
            <Text style={styles.menuHeading}>Name</Text>
            <MenuOption label="A–Z" selected={sortDirection === 'asc'}
              onPress={() => { setSortDirection('asc'); closeSortMenu(); }} />
            <MenuOption label="Z–A" selected={sortDirection === 'desc'}
              onPress={() => { setSortDirection('desc'); closeSortMenu(); }} />
            <View style={styles.menuDivider} />
            <Text style={styles.menuHeading}>Source</Text>
            {SOURCE_OPTIONS.map(({ value, label }) => (
              <MenuOption key={value} label={label} selected={source === value}
                onPress={() => { setSource(value); closeSortMenu(); }} />
            ))}
          </View>
        </View>
      </Modal>
      {dialogs}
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
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  heading: { flex: 1 },
  title: { color: theme.colors.textPrimary, fontSize: 18, fontWeight: '700' },
  count: { color: theme.colors.textMuted, fontSize: 12, marginTop: 4 },
  menuOverlay: { flex: 1 },
  menu: { position: 'absolute', right: 16, width: 180, padding: 6, borderRadius: 14,
    backgroundColor: theme.colors.surfaceElevated, borderWidth: 1, borderColor: theme.colors.border, elevation: 8 },
  menuHeading: { color: theme.colors.textMuted, fontSize: 12, marginTop: 7, paddingHorizontal: 10 },
  menuOption: { minHeight: 40, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 8 },
  menuOptionPressed: { backgroundColor: theme.colors.surfaceSubtle },
  menuLabel: { flex: 1, color: theme.colors.textPrimary, fontSize: 14 },
  menuDivider: { height: StyleSheet.hairlineWidth, backgroundColor: theme.colors.border, marginVertical: 4 },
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
  list: { paddingHorizontal: 16 },
});
