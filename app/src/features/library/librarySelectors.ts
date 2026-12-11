import type { Track } from '@/shared/track';

export function folderKey(track: Track): string {
  return track.folderPath || track.folder || 'Music';
}

export function groupTracksByFolder(tracks: Track[]) {
  const groups = new Map<string, { id: string; label: string; tracks: Track[] }>();
  for (const track of tracks) {
    const id = folderKey(track);
    const label = track.folder || 'Music';
    const group = groups.get(id);
    if (group) {
      group.label = label;
      group.tracks.push(track);
    } else {
      groups.set(id, { id, label, tracks: [track] });
    }
  }
  return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label));
}

const collectionFields = ['title', 'artist', 'album'] as const;
const libraryFields = [...collectionFields, 'albumArtist', 'filename', 'folderPath'] as const;

export function trackMatches(track: Track, query: string, includeFileDetails = false): boolean {
  const fields = includeFileDetails ? libraryFields : collectionFields;
  return fields.some((field) => track[field]?.toLowerCase().includes(query));
}

export function resolveTrackIds(ids: readonly string[], index: ReadonlyMap<string, Track>): Track[] {
  return ids.flatMap((id) => index.get(id) ?? []);
}
