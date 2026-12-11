import type { Track } from '@/shared/track';

export function resolvePlaylistSongs(trackIds: readonly string[], library: ReadonlyMap<string, Track>) {
  return trackIds.flatMap((id, position) => {
    const track = library.get(id);
    return track ? [{ track, position }] : [];
  });
}

export type PlaylistSong = ReturnType<typeof resolvePlaylistSongs>[number];
