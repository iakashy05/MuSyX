import { AppState, NativeModules, Platform } from 'react-native';
import { createArtworkQueue } from './artworkQueue';

const native = Platform.OS === 'android' ? NativeModules.MuSyXArtwork : undefined;
const queue = createArtworkQueue(async (uri, modified) => native?.getArtwork(uri, modified) ?? null);
const listeners = new Set<() => void>();
let revision = 0;
let appStateSubscription: ReturnType<typeof AppState.addEventListener> | undefined;

export const artworkService = {
  request: queue.request,
  evict: queue.evict,

  async clear() {
    await native?.clearArtwork();
    queue.clear();
    revision += 1;
    listeners.forEach(listener => listener());
  },

  revision: () => revision,
  subscribe(listener: () => void) {
    if (!listeners.size) {
      queue.pause(AppState.currentState === 'background');
      appStateSubscription = AppState.addEventListener('change', state => queue.pause(state === 'background'));
    }
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) {
        appStateSubscription?.remove();
        appStateSubscription = undefined;
      }
    };
  },
};
