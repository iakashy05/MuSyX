import { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler } from 'react-native';
import { useTrackActions } from '@/shell/TrackActionsContext';
import { usePlayer } from '@/features/playback/PlayerContext';
import { useFavorites } from '@/features/collections/FavoritesContext';
import type { TrackRow } from './trackRows';

export function useTrackSelection(rows: TrackRow[], active = true) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const { openAddToPlaylist } = useTrackActions();
  const { addTracksToQueue } = usePlayer();
  const { addFavorites } = useFavorites();
  const tracks = useMemo(() => selected.size ? rows.filter(({ key }) => selected.has(key)).map(({ track }) => track) : [],
    [rows, selected]);
  const isSelecting = active && tracks.length > 0;

  const clear = useCallback(() => setSelected((previous) => previous.size ? new Set() : previous), []);
  const toggle = useCallback((key: string) => setSelected((previous) => {
    const next = new Set(previous);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  }), []);

  useEffect(() => {
    if (!active) clear();
  }, [active, clear]);

  useEffect(() => {
    if (!isSelecting) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      clear();
      return true;
    });
    return () => back.remove();
  }, [clear, isSelecting]);

  const save = async (destination: 'queue' | 'favourites') => {
    if (!isSelecting || busy) return;
    setBusy(true);
    try {
      if (destination === 'queue') await addTracksToQueue(tracks);
      else await addFavorites(tracks.map((track) => track.id));
      clear();
    } catch {
      // The destination already reports the failure.
    } finally {
      setBusy(false);
    }
  };

  return {
    selected, isSelecting, count: tracks.length, busy, clear, toggle, save,
    addToPlaylist: () => {
      if (!isSelecting || busy) return;
      openAddToPlaylist(tracks);
    },
  };
}
