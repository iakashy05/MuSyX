import { ToastModal } from '@/shared/toast/ToastHost';
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import ArrowUpDown from 'lucide-react-native/icons/arrow-up-down';
import Check from 'lucide-react-native/icons/check';
import FolderPlus from 'lucide-react-native/icons/folder-plus';
import Plus from 'lucide-react-native/icons/plus';
import { useAudioLibrary } from '@/features/library/AudioLibraryContext';
import { usePlaylists } from './PlaylistsContext';
import { trackMatches } from '@/features/library/librarySelectors';
import { EmptyState, IconButton } from '@/shared/ui';
import { CollectionHeader } from '@/shared/ui/CollectionHeader';
import { CreatePlaylistModal } from './CreatePlaylistModal';
import { sortPlaylistRows } from './playlistSort';
import { PlaylistCard } from './PlaylistCard';
import type { PlaylistSelection } from '@/shell/routes';
import { theme } from '@/shared/theme';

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

export function PlaylistBrowse({ searchQuery, setSearchQuery, onBack, onSelect, onOpenOptions, hasMiniPlayer }: {
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  onBack: () => void;
  onSelect: (selection: PlaylistSelection) => void;
  onOpenOptions: (selection: PlaylistSelection) => void;
  hasMiniPlayer: boolean;
}) {
  const { tracks, folders: folderGroups } = useAudioLibrary();
  const { playlists, pinnedFolders, createPlaylist } = usePlaylists();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [source, setSource] = useState<PlaylistSource>('all');
  const [sortMenuTop, setSortMenuTop] = useState<number | null>(null);
  const sortAnchor = useRef<View>(null);
  const query = searchQuery.toLowerCase().trim();
  const matchingTrackIds = useMemo(() => new Set(tracks.filter((track) =>
    trackMatches(track, query)
  ).map((track) => track.id)), [tracks, query]);

  const rows = useMemo(() => sortPlaylistRows([
    ...folderGroups.filter(({ label, tracks: songs }) => !query || label.toLowerCase().includes(query)
      || songs.some((track) => trackMatches(track, query)))
      .map(({ id, label }) => ({ kind: 'folder' as const, id, name: label, pinned: pinnedFolders.has(id) })),
    ...playlists.filter(({ name, trackIds }) => !query || name.toLowerCase().includes(query)
      || trackIds.some((id) => matchingTrackIds.has(id)))
      .map(({ id, name, pinned }) => ({ kind: 'playlist' as const, id, name, pinned: !!pinned })),
  ].filter(({ kind }) => source === 'all' || kind === source), sortDirection),
  [folderGroups, matchingTrackIds, pinnedFolders, playlists, query, sortDirection, source]);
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
          {rows.map(({ kind, id, name, pinned }) => (
            <PlaylistCard key={kind + ':' + id} kind={kind} name={name} pinned={pinned}
              onOpenOptions={() => onOpenOptions({ kind, id })}
              onPress={() => onSelect({ kind, id })} />
          ))}
          {rows.length === 0 && (
            <EmptyState icon={<FolderPlus size={32} color={theme.colors.primary} />}
              title={query || source !== 'all' ? 'No matching playlists' : 'No playlists yet'} />
          )}
        </View>
      </ScrollView>

      <ToastModal visible={sortMenuTop !== null} transparent animationType="fade" onRequestClose={closeSortMenu}>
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
      </ToastModal>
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
