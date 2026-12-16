import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { AppState, Linking } from 'react-native';
import type { Track, TrackSortOption, SortDirection, TrackMetadata } from '@/shared/track';
import { scanAudioFiles } from './mediaScannerService';
import { storageService } from '@/shared/storageService';
import { libraryIndexService } from './libraryIndexService';
import { createLibraryRefresh } from './libraryRefresh';
import { folderKey, groupTracksByFolder, trackMatches } from './librarySelectors';
import { checkAudioPermissions, requestAudioPermissions, type PermissionStatusResult } from './audioPermissions';

const defaultSettings = { sortOption: 'title' as TrackSortOption, sortDirection: 'asc' as SortDirection, excludedFolders: [] as string[] };

export function useAudioLibraryInternal() {
  const [scannedTracks, setIndexedTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatusResult | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [settings, setSettings] = useState(defaultSettings);
  const [metadata, setMetadata] = useState<Record<string, TrackMetadata>>({});
  const metadataWrites = useRef<Promise<void>>(Promise.resolve());
  const metadataRef = useRef(metadata);
  const [scanStats, setScanStats] = useState<{ count: number; durationMs: number } | null>(null);
  const settingsRef = useRef(defaultSettings);
  const settingsWrites = useRef<Promise<void>>(Promise.resolve());
  const scan = useRef<Promise<void> | null>(null);
  const [library] = useState(() => createLibraryRefresh(
    libraryIndexService.revision, scanAudioFiles, libraryIndexService.saveIndex,
  ));

  const performScan = useCallback((reason: 'initial' | 'request' | 'manual' | 'resume') => {
    if (scan.current) return scan.current;
    if (reason === 'initial' || reason === 'request') setLoading(true);
    if (reason === 'manual') setRefreshing(true);
    setError(null);
    scan.current = (async () => {
      try {
        const permission = await (reason === 'request' ? requestAudioPermissions() : checkAudioPermissions());
        setPermissionStatus(previous => previous?.status === permission.status &&
          previous.granted === permission.granted && previous.canAskAgain === permission.canAskAgain
          ? previous : permission);
        if (!permission.granted) {
          library.reset();
          setScanStats(null);
          setIndexedTracks([]);
          return;
        }
        if (reason === 'initial') {
          const index = await libraryIndexService.readIndex().catch(() => null);
          library.reset(index ?? undefined);
          const cached = index ?? await storageService.getCachedTracks();
          if (cached.length) {
            setIndexedTracks(cached);
            setLoading(false);
            setRefreshing(true);
          }
        }
        await library.refresh(reason !== 'resume', result => {
          setIndexedTracks(result.tracks);
          setScanStats({ count: result.count, durationMs: result.scanDurationMs });
        });
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : 'Could not scan the music library.');
      } finally {
        scan.current = null;
        setLoading(false);
        setRefreshing(false);
      }
    })();
    return scan.current;
  }, [library]);

  useEffect(() => {
    let active = true;
    void storageService.getLibrarySettings().then((saved) => {
      if (!active || settingsRef.current !== defaultSettings || !saved) return;
      const validSort = ['title', 'artist', 'duration', 'dateAdded'].includes(saved.sortOption);
      const restored = {
        sortOption: validSort ? saved.sortOption : defaultSettings.sortOption,
        sortDirection: saved.sortDirection === 'desc' ? 'desc' as const : 'asc' as const,
        excludedFolders: Array.isArray(saved.excludedFolders) ? saved.excludedFolders.filter((path) => typeof path === 'string') : [],
      };
      settingsRef.current = restored;
      setSettings(restored);
    });
    metadataWrites.current = storageService.getTrackMetadata().then((saved) => {
      if (active) { metadataRef.current = saved; setMetadata(saved); }
    });
    void performScan('initial');
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void performScan('resume');
    });
    return () => { active = false; subscription.remove(); };
  }, [performScan]);

  const updateSettings = useCallback((change: Partial<typeof defaultSettings>) => {
    const next = { ...settingsRef.current, ...change };
    settingsRef.current = next;
    setSettings(next);
    const write = settingsWrites.current.then(() => storageService.saveLibrarySettings(next));
    settingsWrites.current = write.catch(() => setError('Could not save library settings.'));
  }, []);

  const updateTrackMetadata = useCallback((id: string, update?: TrackMetadata) => {
    const write = metadataWrites.current.then(async () => {
      const next = { ...metadataRef.current };
      if (update) next[id] = update;
      else delete next[id];
      await storageService.saveTrackMetadata(next);
      metadataRef.current = next;
      setMetadata(next);
    });
    metadataWrites.current = write.catch(() => {});
    return write;
  }, []);

  const indexedTracks = useMemo(() => scannedTracks.map((track) => {
    const edit = metadata[track.id];
    if (!edit) return track;
    return { ...track, ...edit, albumId: edit.album === track.album ? track.albumId : undefined };
  }), [scannedTracks, metadata]);

  const tracks = useMemo(() => {
    const excluded = new Set(settings.excludedFolders);
    return indexedTracks.filter((track) => !excluded.has(folderKey(track)));
  }, [indexedTracks, settings.excludedFolders]);

  const folders = useMemo(() => groupTracksByFolder(indexedTracks), [indexedTracks]);
  const indexedById = useMemo(() => new Map(indexedTracks.map((track) => [track.id, track])), [indexedTracks]);
  const visibleById = useMemo(() => new Map(tracks.map((track) => [track.id, track])), [tracks]);

  const filteredTracks = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    const { sortOption, sortDirection } = settings;
    return tracks.filter((track) => !query || trackMatches(track, query, true)).sort((a, b) => {
      let difference: number;
      switch (sortOption) {
        case 'artist': difference = a.artist.localeCompare(b.artist); break;
        case 'duration': difference = a.duration - b.duration; break;
        case 'dateAdded': difference = (a.creationTime || 0) - (b.creationTime || 0); break;
        default: difference = a.title.localeCompare(b.title);
      }
      return (sortDirection === 'asc' ? 1 : -1) * (difference || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
    });
  }, [tracks, searchQuery, settings]);

  return {
    tracks, indexedById, visibleById, filteredTracks, folders, loading, refreshing, error, permissionStatus, searchQuery, scanStats,
    ...settings,
    updateTrackMetadata,
    setSearchQuery,
    setSortOption: (sortOption: TrackSortOption) => updateSettings({ sortOption }),
    toggleSortDirection: () => updateSettings({ sortDirection: settingsRef.current.sortDirection === 'asc' ? 'desc' : 'asc' }),
    toggleExcludedFolder: (id: string) => {
      const selected = settingsRef.current.excludedFolders;
      updateSettings({ excludedFolders: selected.includes(id) ? selected.filter((folder) => folder !== id) : [...selected, id] });
    },
    requestPermissionAndScan: () => performScan('request'),
    rescan: () => performScan('manual'),
    openAppSettings: () => Linking.openSettings().catch(console.warn),
  };
}

export type UseAudioLibraryReturn = ReturnType<typeof useAudioLibraryInternal>;
