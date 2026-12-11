const messages = {
  error: {
    playback: 'Playback action failed',
    queue: 'Could not update the queue',
    playlist: 'Could not update the playlist',
    pin: 'Could not update the pin',
    favourites: 'Could not update favourites',
    metadata: 'Could not save song details',
    timer: 'Could not update the sleep timer',
    artwork: 'Could not clear the artwork cache',
    history: 'Could not clear listening history',
    reset: 'Could not reset playback',
    songUnavailable: 'This song is outside your visible library',
  },
  success: {
    playNext: 'Added to Play Next',
    queueCleared: 'Upcoming queue cleared',
    pinned: 'Pinned to top',
    unpinned: 'Unpinned',
    metadataSaved: 'Song details saved',
    metadataRestored: 'Original tags restored',
    artworkCleared: 'Artwork cache cleared',
    historyCleared: 'Listening history cleared',
    playbackReset: 'Playback reset',
  },
} as const;

export type ToastError = keyof typeof messages.error;
export type ToastEvent =
  | { type: 'error'; action: ToastError }
  | { type: 'success'; action: keyof typeof messages.success }
  | { type: 'tracks'; operation: 'added' | 'removed'; destination: 'queue' | 'favourites'; count: number }
  | { type: 'tracks'; operation: 'added' | 'removed'; destination: 'playlist'; playlistId: string; name: string; count: number }
  | { type: 'playlist'; action: 'created' | 'renamed' | 'deleted' | 'savedQueue'; name: string }
  | { type: 'timer'; minutes: number };

export function toastText(event: ToastEvent): string {
  switch (event.type) {
    case 'error': return messages.error[event.action];
    case 'success': return messages.success[event.action];
    case 'timer': return event.minutes ? 'Sleep timer set for ' + event.minutes + ' minutes' : 'Sleep timer off';
    case 'playlist': {
      const title = event.name;
      switch (event.action) {
        case 'created': return 'Created ' + title;
        case 'renamed': return 'Renamed to ' + title;
        case 'deleted': return 'Deleted ' + title;
        case 'savedQueue': return 'Queue saved as ' + title;
      }
    }
    case 'tracks': {
      const destination = event.destination === 'playlist' ? event.name : event.destination;
      if (event.count === 0) return 'Already in ' + destination;
      const songs = event.count === 1 ? 'Song' : event.count + ' songs';
      return songs + (event.operation === 'added' ? ' added to ' : ' removed from ') + destination;
    }
  }
}

export async function runToastAction<T>(
  notify: (event: ToastEvent) => void,
  error: ToastError,
  work: () => Promise<T>,
  success?: ToastEvent | ((result: T) => ToastEvent | undefined),
): Promise<T> {
  let result: T;
  try {
    result = await work();
  } catch (failure) {
    notify({ type: 'error', action: error });
    throw failure;
  }
  const event = typeof success === 'function' ? success(result) : success;
  if (event) notify(event);
  return result;
}

type TrackToast = Extract<ToastEvent, { type: 'tracks' }>;

function sameDestination(first: TrackToast, second: TrackToast): boolean {
  return first.destination === second.destination &&
    (first.destination !== 'playlist' || (second.destination === 'playlist' && first.playlistId === second.playlistId));
}

export interface ActiveToast {
  event: ToastEvent;
  lastUpdate: number;
  expiresAt: number;
}

const MERGE_WINDOW = 700;

export function nextToast(active: ActiveToast | null, event: ToastEvent, time: number): ActiveToast {
  if (active && active.expiresAt > time) {
    const previous = active.event;
    if (previous.type === 'error' && event.type !== 'error') return active;
    if (time - active.lastUpdate <= MERGE_WINDOW) {
      if (previous.type === 'tracks' && event.type === 'tracks') {
        if (sameDestination(previous, event) && previous.operation === event.operation) {
          if (event.count === 0) return active;
          if (previous.operation === 'added' && previous.count > 0) {
            return { event: { ...event, count: previous.count + event.count }, lastUpdate: time, expiresAt: time + 2600 };
          }
          if (previous.count === event.count && toastText(previous) === toastText(event)) return active;
        }
      } else if (toastText(previous) === toastText(event)) return active;
    }
  }
  return { event, lastUpdate: time, expiresAt: time + (event.type === 'error' ? 4000 : 2600) };
}
