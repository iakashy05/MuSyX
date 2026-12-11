import type { Track } from '@/shared/track';

export function trackRows(tracks: Track[]) {
  const occurrences = new Map<string, number>();
  return tracks.map((track) => {
    const occurrence = occurrences.get(track.id) ?? 0;
    occurrences.set(track.id, occurrence + 1);
    return { key: track.id + ':' + occurrence, track };
  });
}

export type TrackRow = ReturnType<typeof trackRows>[number];
