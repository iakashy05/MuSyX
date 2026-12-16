import React, { useCallback, useMemo } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import EllipsisVertical from 'lucide-react-native/icons/ellipsis-vertical';
import Music from 'lucide-react-native/icons/music';
import Play from 'lucide-react-native/icons/play';
import Shuffle from 'lucide-react-native/icons/shuffle';
import { Button, EmptyState, IconButton } from '@/shared/ui';
import { usePlayer } from '@/features/playback/PlayerContext';
import { useTrackActions } from '@/shell/TrackActionsContext';
import { trackRows } from '@/features/library/trackRows';
import { useTrackSelection } from '@/features/library/useTrackSelection';
import { TrackSelectionBar } from '@/features/library/TrackSelectionBar';
import { TrackListItem } from '@/features/library/TrackListItem';
import { Track } from '@/shared/track';
import { theme } from '@/shared/theme';

interface CollectionTrackListProps {
  title: string;
  tracks: Track[];
  subtitle: string;
  marker?: React.ReactNode;
  currentTrackId?: string | null;
  onBack: () => void;
  onOpenOptions?: () => void;
  onOpenTrackMenu?: (track: Track, index: number) => void;
  emptyState?: React.ReactElement | null;
}

export function CollectionTrackList({
  title, tracks, subtitle, marker, currentTrackId, onBack, onOpenOptions,
  onOpenTrackMenu, emptyState,
}: CollectionTrackListProps) {
  const { playTrack, playCollection } = usePlayer();
  const { openMenu } = useTrackActions();
  const rows = useMemo(() => trackRows(tracks), [tracks]);
  const playRow = useCallback((track: Track, index: number) => {
    void playTrack(track, tracks, false, index);
  }, [playTrack, tracks]);
  const openRow = useCallback((track: Track, index: number) => {
    if (onOpenTrackMenu) onOpenTrackMenu(track, index);
    else openMenu(track);
  }, [onOpenTrackMenu, openMenu]);
  const selection = useTrackSelection(rows);
  const { isSelecting, selected, toggle, clear } = selection;
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <IconButton icon={<ArrowLeft size={22} color={theme.colors.textPrimary} />}
          onPress={isSelecting ? clear : onBack} accessibilityLabel="Back" />
        <View style={styles.headerMeta}>
          <View style={styles.heading}>
            {marker}
            <Text accessibilityRole="header" style={styles.headerTitle} numberOfLines={1}>{title}</Text>
          </View>
          <Text style={styles.headerSubtitle} numberOfLines={1}>{subtitle}</Text>
        </View>
        {onOpenOptions && !isSelecting && (
          <IconButton icon={<EllipsisVertical size={21} color={theme.colors.textSecondary} />}
            onPress={onOpenOptions} accessibilityLabel={'Options for ' + title} />
        )}
      </View>
      {isSelecting && <TrackSelectionBar selection={selection} />}
      {!isSelecting && tracks.length > 0 && (
        <View style={styles.actionBar}>
          <Button variant="primary" icon={<Play size={16} color="#000" fill="#000" />}
            onPress={() => void playCollection(tracks)} style={styles.actionButton}>Play All</Button>
          <Button variant="secondary" icon={<Shuffle size={16} color={theme.colors.textPrimary} />}
            onPress={() => void playCollection(tracks, true)} style={styles.actionButton}>Shuffle</Button>
        </View>
      )}
      <FlatList
        data={rows}
        initialNumToRender={12}
        maxToRenderPerBatch={8}
        windowSize={7}
        keyExtractor={(row) => row.key}
        renderItem={({ item, index }) => (
          <TrackListItem track={item.track} isCurrent={currentTrackId === item.track.id}
            selected={isSelecting ? selected.has(item.key) : undefined}
            rowKey={item.key} index={index} onToggle={toggle}
            onPress={playRow} onMorePress={openRow} />
        )}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={emptyState === undefined ? (
          <EmptyState icon={<Music size={32} color={theme.colors.primary} />} title="No songs yet" style={styles.empty} />
        ) : emptyState}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12, gap: 10 },
  headerMeta: { flex: 1 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  headerTitle: { flexShrink: 1, color: theme.colors.textPrimary, fontSize: 19, fontWeight: '800' },
  headerSubtitle: { color: theme.colors.textSecondary, fontSize: 12, marginTop: 2 },
  actionBar: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 10, gap: 12 },
  actionButton: { flex: 1 },
  listContent: { paddingBottom: 20 },
  empty: { margin: 24 },
});
