import type { Track } from '@/shared/track';
import { storageService } from '@/shared/storageService';
import { nativePlaybackService, type QueueEntry } from './nativePlaybackService';

let nextEntry = 0;

export function queueEntry(track: Track): QueueEntry {
  const { artworkUri, isFavorite, ...metadata } = track;
  return { id: `queue-${Date.now()}-${++nextEntry}`, track: metadata };
}

export async function migratePlayback(isActive: () => boolean) {
  const state = await nativePlaybackService.command({ action: 'snapshot' });
  const legacy = state.initialized ? null : await storageService.getPlaybackSession();
  const recent = await storageService.getRecentlyPlayed();
  if (!isActive()) return;
  if (legacy?.track) {
    const entries = (legacy.queue?.length ? legacy.queue : [legacy.track]).filter((track) => /^(file|content):/.test(track.uri)).map(queueEntry);
    const current = entries[legacy.queueIndex]?.track.id === legacy.track.id
      ? entries[legacy.queueIndex] : entries.find(({ track }) => track.id === legacy.track.id);
    if (entries.length) {
      await nativePlaybackService.command({ action: 'set',
        entries, currentId: current?.id, positionMs: Math.max(0, (legacy.position || 0) * 1000),
        shuffle: legacy.isShuffle, repeat: legacy.repeatMode === 'one' ? 1 : legacy.repeatMode === 'all' ? 2 : 0,
        play: false,
      });
    }
    await storageService.clearPlaybackSession();
  }
  const next = recent.length ? await nativePlaybackService.command({ action: 'migrateHistory', recent }) : await nativePlaybackService.command({ action: 'snapshot' });
  if (recent.length) await storageService.clearRecentlyPlayed();
  return next;
}
