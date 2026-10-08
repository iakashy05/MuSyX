import { useState, useEffect, useCallback, useMemo } from 'react';
import { Linking, Platform } from 'react-native';
import { Track, TrackSortOption, SortDirection } from '@/types';
import {
  checkAudioPermissions,
  requestAudioPermissions,
  scanAudioFiles,
  PermissionStatusResult,
  storageService,
} from '@/services';

export interface UseAudioLibraryReturn {
  tracks: Track[];
  filteredTracks: Track[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  permissionStatus: PermissionStatusResult | null;
  searchQuery: string;
  sortOption: TrackSortOption;
  sortDirection: SortDirection;
  scanStats: { count: number; durationMs: number } | null;
  setSearchQuery: (query: string) => void;
  setSortOption: (option: TrackSortOption) => void;
  toggleSortDirection: () => void;
  requestPermissionAndScan: () => Promise<void>;
  rescan: () => Promise<void>;
  openAppSettings: () => Promise<void>;
}

export function useAudioLibraryInternal(): UseAudioLibraryReturn {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatusResult | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortOption, setSortOption] = useState<TrackSortOption>('title');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [scanStats, setScanStats] = useState<{ count: number; durationMs: number } | null>(null);

  const performScan = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const result = await scanAudioFiles({ minDurationSeconds: 15 });
      setTracks(result.tracks);
      setScanStats({ count: result.count, durationMs: result.scanDurationMs });
      // Persist to cache for instant sub-10ms startup next time
      await storageService.saveCachedTracks(result.tracks);
    } catch (err: any) {
      console.error('Scan failed:', err);
      setError(err?.message || 'Failed to scan audio files on this device.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const requestPermissionAndScan = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const perm = await requestAudioPermissions();
      setPermissionStatus(perm);

      if (perm.granted) {
        await performScan();
      } else {
        setLoading(false);
      }
    } catch (err: any) {
      setError(err?.message || 'Permission request failed.');
      setLoading(false);
    }
  }, [performScan]);

  const rescan = useCallback(async () => {
    // Invalidate stale cache so rescan is 100% fresh from physical storage
    await storageService.saveCachedTracks([]);
    await performScan(true);
  }, [performScan]);

  const openAppSettings = useCallback(async () => {
    if (Platform.OS !== 'web') {
      try {
        await Linking.openSettings();
      } catch (e) {
        console.warn('Unable to open app settings:', e);
      }
    }
  }, []);

  const toggleSortDirection = useCallback(() => {
    setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
  }, []);

  // Instant cache load & initial permission check on mount
  useEffect(() => {
    let isMounted = true;

    async function init() {
      // 1. Instant cache load so UI renders in < 10ms with zero loading delay
      let hasCachedData = false;
      try {
        const cached = await storageService.getCachedTracks();
        if (isMounted && cached.length > 0) {
          setTracks(cached);
          setLoading(false);
          hasCachedData = !!cached[0]?.folder && cached.some((t) => !!t.artworkUri);
        }
      } catch {
        // Non-blocking fallback
      }

      // 2. Check permissions and run silent background scan if cached, or initial scan if fresh
      try {
        const perm = await checkAudioPermissions();
        if (!isMounted) return;
        setPermissionStatus(perm);

        if (perm.granted) {
          // If we already loaded cache, scan silently in background without blocking UI
          await performScan(hasCachedData);
        } else {
          setLoading(false);
        }
      } catch (err: any) {
        if (!isMounted) return;
        setError(err?.message || 'Initial permission check failed.');
        setLoading(false);
      }
    }

    init();

    return () => {
      isMounted = false;
    };
  }, [performScan]);

  // Filter and sort tracks
  const filteredTracks = useMemo(() => {
    let result = tracks;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.filename.toLowerCase().includes(q)
      );
    }

    const sorted = [...result].sort((a, b) => {
      let comparison = 0;
      switch (sortOption) {
        case 'title':
          comparison = a.title.localeCompare(b.title);
          break;
        case 'artist':
          comparison = a.artist.localeCompare(b.artist);
          break;
        case 'duration':
          comparison = a.duration - b.duration;
          break;
        case 'dateAdded':
          comparison = (a.creationTime || 0) - (b.creationTime || 0);
          break;
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });

    return sorted;
  }, [tracks, searchQuery, sortOption, sortDirection]);

  return {
    tracks,
    filteredTracks,
    loading,
    refreshing,
    error,
    permissionStatus,
    searchQuery,
    sortOption,
    sortDirection,
    scanStats,
    setSearchQuery,
    setSortOption,
    toggleSortDirection,
    requestPermissionAndScan,
    rescan,
    openAppSettings,
  };
}
