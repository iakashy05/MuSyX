import type { Track } from '@/shared/track';
import type { ScanResult } from './mediaScannerService';

function sameTracks(before: Track[], after: Track[]) {
  return before.length === after.length && before.every((track, index) => {
    const next = after[index];
    if (track === next) return true;
    const keys = Object.keys(track) as (keyof Track)[];
    return keys.length === Object.keys(next).length && keys.every(key => track[key] === next[key]);
  });
}

export function createLibraryRefresh(
  readRevision: () => Promise<string | null>,
  scan: () => Promise<ScanResult>,
  save: (tracks: Track[]) => Promise<void>,
) {
  let revision: string | null = null;
  let tracks: Track[] | undefined;
  let saved = false;

  return {
    reset(cached?: Track[]) {
      revision = null;
      tracks = cached;
      saved = cached !== undefined;
    },
    async refresh(force: boolean, publish: (result: ScanResult) => void) {
      // Sample before scanning so a change during the scan invalidates the next check.
      const current = await readRevision().catch(() => null);
      if (!force && saved && current !== null && revision === current) return;
      revision = null;
      const result = await scan();
      if (!tracks || !sameTracks(tracks, result.tracks)) {
        tracks = result.tracks;
        saved = false;
        publish(result);
      } else if (force) {
        publish({ ...result, tracks });
      }
      if (!saved) {
        try {
          await save(tracks);
        } catch (error) {
          // The in-memory library is usable. Retry persistence on the next refresh.
          console.warn('Could not cache the music library.', error);
          return;
        }
        saved = true;
      }
      revision = current;
    },
  };
}
