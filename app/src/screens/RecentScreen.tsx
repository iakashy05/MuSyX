import React, { useMemo } from 'react';
import { Clock } from 'lucide-react-native';
import { useAudioLibrary, usePlayer } from '@/hooks';
import { PlaylistDetailView } from '@/components/playlists';
import { EmptyState } from '@/components/ui';
import { Track } from '@/types';

export function RecentScreen({ onSelectTrack, currentTrackId, onNavigateToSongs }: {
  onSelectTrack?: (track: Track, queue?: Track[]) => void;
  currentTrackId?: string | null;
  onNavigateToSongs: () => void;
}) {
  const { playTrack, recent } = usePlayer();
  const { tracks, loading } = useAudioLibrary();
  const recentTracks = useMemo(() => {
    const available = new Map(tracks.map((track) => [track.id, track]));
    return recent.flatMap((saved) => available.get(saved.id) ?? []);
  }, [recent, tracks]);
  const selectTrack = onSelectTrack ?? playTrack;
  return (
    <PlaylistDetailView title="Recent" tracks={recentTracks} currentTrackId={currentTrackId}
      marker={<Clock size={17} color="#f59e0b" />}
      subtitle={recentTracks.length + (recentTracks.length === 1 ? ' song played recently' : ' songs played recently')}
      onBack={onNavigateToSongs}
      onSelectTrack={selectTrack}
      onPlayAll={() => { if (recentTracks.length) void selectTrack(recentTracks[0], recentTracks); }}
      onShuffleAll={() => { if (recentTracks.length) void playTrack(recentTracks[Math.floor(Math.random() * recentTracks.length)], recentTracks, true); }}
      emptyState={loading ? null : <EmptyState icon={<Clock size={32} color="#f59e0b" />}
        title="No recent songs" action={{ label: 'Browse songs', onPress: onNavigateToSongs }} style={{ margin: 24 }} />}
    />
  );
}
