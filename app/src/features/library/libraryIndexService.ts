import { NativeModules, Platform } from 'react-native';
import type { Track } from '@/shared/track';

const native = Platform.OS === 'android' ? NativeModules.MuSyXArtwork : undefined;

export const libraryIndexService = {
  async revision(): Promise<string | null> {
    return (await native?.audioRevision?.()) ?? null;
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

};
