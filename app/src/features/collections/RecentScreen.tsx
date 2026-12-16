import { useMemo } from 'react';
import { resolveTrackIds } from '@/features/library/librarySelectors';
import Clock from 'lucide-react-native/icons/clock';
import { useAudioLibrary } from '@/features/library/AudioLibraryContext';
import { usePlayer } from '@/features/playback/PlayerContext';
import { CollectionTrackList } from './CollectionTrackList';
import { EmptyState } from '@/shared/ui';

export function RecentScreen({ currentTrackId, onNavigateToSongs }: {
  currentTrackId?: string | null;
  onNavigateToSongs: () => void;
}) {
  const { recent } = usePlayer();
  const { visibleById, loading } = useAudioLibrary();
  const recentTracks = useMemo(() => resolveTrackIds(recent.map((track) => track.id), visibleById), [recent, visibleById]);
  return (
    <CollectionTrackList title="Recent" tracks={recentTracks} currentTrackId={currentTrackId}
      marker={<Clock size={17} color="#f59e0b" />}
      subtitle={recentTracks.length + (recentTracks.length === 1 ? ' song played recently' : ' songs played recently')}
      onBack={onNavigateToSongs}
      emptyState={loading ? null : <EmptyState icon={<Clock size={32} color="#f59e0b" />}
        title="No recent songs" action={{ label: 'Browse songs', onPress: onNavigateToSongs }} style={{ margin: 24 }} />}
    />
  );
}
