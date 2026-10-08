import * as MediaLibrary from 'expo-media-library/legacy';
import { PermissionStatus } from 'expo';
import { Platform } from 'react-native';
import { Track } from '@/types';
import { parseTrackName } from '@/utils';
import { artworkService } from './artworkService';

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
    folder: 'Music',
    artworkUri: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300&q=80',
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
    folder: 'Download',
    artworkUri: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=300&q=80',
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
    folder: 'Music',
    artworkUri: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=300&q=80',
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
    folder: 'Download',
    artworkUri: 'https://images.unsplash.com/photo-1487180144351-b8472da7d491?w=300&q=80',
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
        first: 500,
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

        // Extract folder name from uri (e.g. file:///storage/emulated/0/Download/song.mp3 -> Download)
        let folderName = 'Music';
        try {
          const rawUri = decodeURIComponent(asset.uri || '');
          const clean = rawUri.replace(/^file:\/\//, '').replace(/\/[^/]+$/, '');
          const parts = clean.split('/').filter(Boolean);
          if (parts.length > 0) {
            folderName = parts[parts.length - 1];
          }
        } catch {}

        tracks.push({
          id: asset.id,
          uri: asset.uri,
          filename: asset.filename,
          title: parsed.title,
          artist: parsed.artist,
          albumId: (asset as any).albumId ? String((asset as any).albumId) : undefined,
          artworkUri: undefined,
          folder: folderName,
          duration: rawDurationSec,
          creationTime: asset.creationTime,
          modificationTime: asset.modificationTime,
          extension: parsed.extension,
        });
      }

      hasNextPage = page.hasNextPage;
      endCursor = page.endCursor;
    }

    // Validate physical existence and extract real embedded artwork via native MuSyXArtwork
    let validTracks = tracks;
    if (artworkService.isAvailable() && tracks.length > 0) {
      try {
        const uris = tracks.map((t) => t.uri);
        const { validUris, artworks } = await artworkService.scanAndValidateTracks(uris);
        const validSet = new Set(validUris);

        validTracks = tracks.filter((t) => validSet.has(t.uri));
        for (const track of validTracks) {
          if (artworks[track.uri]) {
            track.artworkUri = artworks[track.uri];
          }
        }
      } catch (artErr) {
        console.warn('[MuSyX Scanner] Artwork/file validation warning:', artErr);
      }
    }

    return {
      tracks: validTracks,
      count: validTracks.length,
      scanDurationMs: Date.now() - startTime,
    };
  } catch (err) {
    console.error('getAssetsAsync scan failed:', err);
    throw err;
  }
}
