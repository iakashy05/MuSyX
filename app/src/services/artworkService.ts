import { NativeModules, Platform } from 'react-native';
import type { Track } from '@/types';

const native = Platform.OS === 'android' ? NativeModules.MuSyXArtwork : undefined;
const requests = new Map<string, Promise<string | null>>();
const listeners = new Set<() => void>();
let revision = 0;

export const artworkService = {
  getArtwork(uri: string, modified = 0): Promise<string | null> {
    if (!native || !uri) return Promise.resolve(null);
    const key = `${uri}:${modified}`;
    const pending = requests.get(key);
    if (pending) return pending;
    const request: Promise<string | null> = native.getArtwork(uri, modified)
      .catch(() => null)
      .finally(() => requests.delete(key));
    requests.set(key, request);
    return request;
  },

  async scanLocalAudio(): Promise<Track[] | null> {
    return native?.scanLocalAudio ? JSON.parse(await native.scanLocalAudio()) as Track[] : null;
  },

  async readIndex(): Promise<Track[] | null> {
    const data: string | null = await native?.readIndex();
    return data ? JSON.parse(data) as Track[] : null;
  },

  async saveIndex(tracks: Track[]) {
    await native?.saveIndex(JSON.stringify(tracks));
  },

  async clear() {
    await native?.clearArtwork();
    requests.clear();
    revision += 1;
    listeners.forEach((listener) => listener());
  },

  revision: () => revision,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
};
