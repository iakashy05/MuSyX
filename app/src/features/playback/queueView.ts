import type { QueueEntry } from './nativePlaybackService';

export function visibleQueue(entries: QueueEntry[], currentIndex: number): QueueEntry[] {
  return currentIndex > 0 ? entries.slice(currentIndex) : entries;
}
