import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { AppState, Linking } from 'react-native';
import type { Track, TrackSortOption, SortDirection, TrackMetadata } from '@/types';
import { artworkService, checkAudioPermissions, requestAudioPermissions, scanAudioFiles, storageService } from '@/services';
import type { PermissionStatusResult } from '@/services';

const defaultSettings = { sortOption: 'title' as TrackSortOption, sortDirection: 'asc' as SortDirection, excludedFolders: [] as string[], hideShortClips: true };

function libraryMatches(track: Track, query: string) {
  return [track.title, track.artist, track.album, track.albumArtist, track.filename, track.folderPath]
    .some((value) => value?.toLowerCase().includes(query));
}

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
  const lastScan = useRef(0);

  const performScan = useCallback((request = false, initial = false) => {
    if (scan.current) return scan.current;
    if (initial || request) setLoading(true);
    else setRefreshing(true);
    setError(null);
    scan.current = (async () => {
      try {
        const permission = await (request ? requestAudioPermissions() : checkAudioPermissions());
        setPermissionStatus(permission);
        if (!permission.granted) {
          setIndexedTracks([]);
          return;
        }
        if (initial) {
          const cached = await artworkService.readIndex().catch(() => null) ?? await storageService.getCachedTracks();
          if (cached.length) {
            setIndexedTracks(cached);
            setLoading(false);
            setRefreshing(true);
          }
        }
        const result = await scanAudioFiles({ minDurationSeconds: 0 });
        setIndexedTracks(result.tracks);
        setScanStats({ count: result.count, durationMs: result.scanDurationMs });
        lastScan.current = Date.now();
        await artworkService.saveIndex(result.tracks).catch(console.warn);
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : 'Could not scan the music library.');
      } finally {
        scan.current = null;
        setLoading(false);
        setRefreshing(false);
      }
    })();
    return scan.current;
  }, []);

  useEffect(() => {
    let active = true;
    void storageService.getLibrarySettings().then((saved) => {
      if (!active || settingsRef.current !== defaultSettings || !saved) return;
      const validSort = ['title', 'artist', 'duration', 'dateAdded'].includes(saved.sortOption);
      const restored = {
        sortOption: validSort ? saved.sortOption : defaultSettings.sortOption,
        hideShortClips: saved.hideShortClips !== false,
        sortDirection: saved.sortDirection === 'desc' ? 'desc' as const : 'asc' as const,
        excludedFolders: Array.isArray(saved.excludedFolders) ? saved.excludedFolders.filter((path) => typeof path === 'string') : [],
      };
      settingsRef.current = restored;
      setSettings(restored);
    });
    metadataWrites.current = storageService.getTrackMetadata().then((saved) => {
      if (active) { metadataRef.current = saved; setMetadata(saved); }
    });
    void performScan(false, true);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void checkAudioPermissions().then((permission) => {
        if (!active) return;
        setPermissionStatus(permission);
        if (!permission.granted) setIndexedTracks([]);
        else if (Date.now() - lastScan.current > 15_000) void performScan();
      });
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
    return indexedTracks.filter((track) => !excluded.has(track.folderPath || track.folder || "Music") &&
      (!settings.hideShortClips || !track.duration || track.duration >= 15));
  }, [indexedTracks, settings.excludedFolders, settings.hideShortClips]);

  const folders = useMemo(() => {
    const labels = new Map<string, string>();
    indexedTracks.forEach((track) => labels.set(track.folderPath || track.folder || 'Music', track.folder || 'Music'));
    return Array.from(labels, ([id, label]) => ({ id, label })).sort((a, b) => a.label.localeCompare(b.label));
  }, [indexedTracks]);

  const filteredTracks = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    const { sortOption, sortDirection } = settings;
    return tracks.filter((track) => !query || libraryMatches(track, query)).sort((a, b) => {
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
    tracks, indexedTracks, filteredTracks, folders, loading, refreshing, error, permissionStatus, searchQuery, scanStats,
    ...settings,
    updateTrackMetadata,
    setHideShortClips: (hideShortClips: boolean) => updateSettings({ hideShortClips }),
    setSearchQuery,
    setSortOption: (sortOption: TrackSortOption) => updateSettings({ sortOption }),
    toggleSortDirection: () => updateSettings({ sortDirection: settingsRef.current.sortDirection === 'asc' ? 'desc' : 'asc' }),
    toggleExcludedFolder: (id: string) => {
      const selected = settingsRef.current.excludedFolders;
      updateSettings({ excludedFolders: selected.includes(id) ? selected.filter((folder) => folder !== id) : [...selected, id] });
    },
    requestPermissionAndScan: () => performScan(true),
    rescan: () => performScan(),
    openAppSettings: () => Linking.openSettings().catch(console.warn),
  };
}

export type UseAudioLibraryReturn = ReturnType<typeof useAudioLibraryInternal>;
