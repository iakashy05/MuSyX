import * as MediaLibrary from 'expo-media-library/legacy';
import { PermissionStatus } from 'expo';
import { Platform } from 'react-native';
import { Track } from '../types/track';
import { parseTrackName } from '../utils/formatters';

export interface ScanResult {
  tracks: Track[];
  count: number;
  scanDurationMs: number;
}

export interface PermissionStatusResult {
  granted: boolean;
  canAskAgain: boolean;
  status: PermissionStatus;
}

// Sample mock tracks for web development or fallback preview
const MOCK_TRACKS: Track[] = [
  {
    id: 'mock-1',
    uri: 'https://example.com/audio/track1.m4a',
    filename: 'Midnight City - M83.m4a',
    title: 'Midnight City',
    artist: 'M83',
    album: 'Hurry Up, We\'re Dreaming',
    duration: 243,
    extension: 'm4a',
    creationTime: Date.now() - 86400000 * 2,
    modificationTime: Date.now() - 86400000 * 2,
    isFavorite: false,
  },
  {
    id: 'mock-2',
    uri: 'https://example.com/audio/track2.m4a',
    filename: 'Starboy - The Weeknd.m4a',
    title: 'Starboy',
    artist: 'The Weeknd',
    album: 'Starboy',
    duration: 230,
    extension: 'm4a',
    creationTime: Date.now() - 86400000 * 5,
    modificationTime: Date.now() - 86400000 * 5,
    isFavorite: true,
  },
  {
    id: 'mock-3',
    uri: 'https://example.com/audio/track3.mp3',
    filename: 'Get Lucky - Daft Punk.mp3',
    title: 'Get Lucky',
    artist: 'Daft Punk',
    album: 'Random Access Memories',
    duration: 248,
    extension: 'mp3',
    creationTime: Date.now() - 86400000 * 10,
    modificationTime: Date.now() - 86400000 * 10,
    isFavorite: false,
  },
  {
    id: 'mock-4',
    uri: 'https://example.com/audio/track4.m4a',
    filename: 'Blinding Lights - The Weeknd.m4a',
    title: 'Blinding Lights',
    artist: 'The Weeknd',
    album: 'After Hours',
    duration: 200,
    extension: 'm4a',
    creationTime: Date.now() - 86400000 * 15,
    modificationTime: Date.now() - 86400000 * 15,
    isFavorite: false,
  },
];

/**
 * Checks current audio media permission status.
 * Uses expo-media-library/legacy which is bundled in Expo Go and native builds.
 */
export async function checkAudioPermissions(): Promise<PermissionStatusResult> {
  if (Platform.OS === 'web') {
    return {
      granted: true,
      canAskAgain: true,
      status: PermissionStatus.GRANTED,
    };
  }

  try {
    const res = await MediaLibrary.getPermissionsAsync(false, ['audio']);
    return {
      granted: res.granted,
      canAskAgain: res.canAskAgain,
      status: res.status,
    };
  } catch (err) {
    console.warn('Error checking media permissions:', err);
    return {
      granted: false,
      canAskAgain: true,
      status: PermissionStatus.UNDETERMINED,
    };
  }
}

/**
 * Requests audio media permissions from the user.
 */
export async function requestAudioPermissions(): Promise<PermissionStatusResult> {
  if (Platform.OS === 'web') {
    return {
      granted: true,
      canAskAgain: true,
      status: PermissionStatus.GRANTED,
    };
  }

  try {
    const res = await MediaLibrary.requestPermissionsAsync(false, ['audio']);
    return {
      granted: res.granted,
      canAskAgain: res.canAskAgain,
      status: res.status,
    };
  } catch (err) {
    console.warn('Error requesting media permissions:', err);
    return {
      granted: false,
      canAskAgain: false,
      status: PermissionStatus.DENIED,
    };
  }
}

/**
 * Scans local storage for audio files.
 * Uses expo-media-library/legacy for full compatibility with Expo Go and custom dev builds.
 * Ignores audio files shorter than minDurationSeconds (default: 15s) to skip notification sounds.
 */
export async function scanAudioFiles(options?: {
  minDurationSeconds?: number;
  useMockOnWeb?: boolean;
}): Promise<ScanResult> {
  const startTime = Date.now();
  const minDuration = options?.minDurationSeconds ?? 15;
  const useMockOnWeb = options?.useMockOnWeb ?? true;

  if (Platform.OS === 'web' && useMockOnWeb) {
    await new Promise((r) => setTimeout(r, 600));
    return {
      tracks: MOCK_TRACKS,
      count: MOCK_TRACKS.length,
      scanDurationMs: Date.now() - startTime,
    };
  }

  const tracks: Track[] = [];

  try {
    let hasNextPage = true;
    let endCursor: string | undefined = undefined;

    while (hasNextPage && tracks.length < 3000) {
      const page = await MediaLibrary.getAssetsAsync({
        mediaType: 'audio',
        first: 200,
        after: endCursor,
        sortBy: [[MediaLibrary.SortBy.creationTime, false]],
      });

      for (const asset of page.assets) {
        // duration is in seconds in the legacy API, but guard against ms values
        const rawDurationSec =
          asset.duration > 1000 ? Math.round(asset.duration / 1000) : Math.round(asset.duration || 0);

        if (rawDurationSec > 0 && rawDurationSec < minDuration) {
          continue; // Skip short notification / ringtone clips
        }

        const parsed = parseTrackName(asset.filename);
        tracks.push({
          id: asset.id,
          uri: asset.uri,
          filename: asset.filename,
          title: parsed.title,
          artist: parsed.artist,
          duration: rawDurationSec,
          creationTime: asset.creationTime,
          modificationTime: asset.modificationTime,
          extension: parsed.extension,
        });
      }

      hasNextPage = page.hasNextPage;
      endCursor = page.endCursor;
    }
  } catch (err) {
    console.error('getAssetsAsync scan failed:', err);
    throw err;
  }

  return {
    tracks,
    count: tracks.length,
    scanDurationMs: Date.now() - startTime,
  };
}
