import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  ReactNode,
} from 'react';
import { useToast } from '@/shared/toast/ToastProvider';
import type { ToastEvent } from '@/shared/toast/toastModel';
import { storageService } from '@/shared/storageService';
import { Track } from '@/shared/track';

export interface FavoritesContextType {
  favoriteIds: Set<string>;
  favoritesCount: number;
  isFavorite: (trackId: string) => boolean;
  addFavorites: (trackIds: string[]) => Promise<void>;
  toggleFavorite: (trackId: string, announce?: boolean) => Promise<void>;
  filterFavorites: (tracks: Track[]) => Track[];
}

const FavoritesContext = createContext<FavoritesContextType | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  const { run } = useToast();
  const current = useRef(new Set<string>());
  const pending = useRef<Promise<unknown>>(Promise.resolve());

  // Load persisted favorites on mount
  useEffect(() => {
    let mounted = true;
    pending.current = storageService.getFavoriteIds().then((ids) => {
      if (mounted) {
        current.current = new Set(ids);
        setFavoriteIds(current.current);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const isFavorite = useCallback(
    (trackId: string) => {
      return favoriteIds.has(trackId);
    },
    [favoriteIds]
  );

  const changeFavorites = useCallback((update: (next: Set<string>) => ToastEvent | undefined) => {
    const task = pending.current.then(() => run('favourites', async () => {
      const next = new Set(current.current);
      const event = update(next);
      await storageService.saveFavoriteIds(Array.from(next));
      current.current = next;
      setFavoriteIds(next);
      return event;
    }, (event) => event));
    pending.current = task.catch(() => {});
    return task;
  }, [run]);

  const toggleFavorite = useCallback(async (trackId: string, announce = false) => {
    await changeFavorites((next) => {
      const removed = next.delete(trackId);
      if (!removed) next.add(trackId);
      return announce ? { type: 'tracks', operation: removed ? 'removed' : 'added', destination: 'favourites', count: 1 } : undefined;
    }).catch(() => {});
  }, [changeFavorites]);

  const addFavorites = useCallback(async (trackIds: string[]) => {
    await changeFavorites((next) => {
      const before = next.size;
      trackIds.forEach((id) => next.add(id));
      return { type: 'tracks', operation: 'added', destination: 'favourites', count: next.size - before };
    });
  }, [changeFavorites]);

  const filterFavorites = useCallback(
    (tracks: Track[]) => {
      return tracks.filter((t) => favoriteIds.has(t.id));
    },
    [favoriteIds]
  );

  return (
    <FavoritesContext.Provider
      value={{
        favoriteIds,
        favoritesCount: favoriteIds.size,
        isFavorite,
        toggleFavorite,
        addFavorites,
        filterFavorites,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites(): FavoritesContextType {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error('useFavorites must be used within a FavoritesProvider');
  }
  return context;
}
