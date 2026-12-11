import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  ReactNode,
} from 'react';
import { Alert } from 'react-native';
import { storageService } from '@/shared/storageService';
import { Track } from '@/shared/track';

export interface FavoritesContextType {
  favoriteIds: Set<string>;
  favoritesCount: number;
  isFavorite: (trackId: string) => boolean;
  toggleFavorite: (trackId: string) => Promise<void>;
  filterFavorites: (tracks: Track[]) => Track[];
}

const FavoritesContext = createContext<FavoritesContextType | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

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

  const toggleFavorite = useCallback(async (trackId: string) => {
    const task = pending.current.then(async () => {
      const next = new Set(current.current);
      if (next.has(trackId)) next.delete(trackId);
      else next.add(trackId);
      await storageService.saveFavoriteIds(Array.from(next));
      current.current = next;
      setFavoriteIds(next);
    });
    pending.current = task.catch(() => Alert.alert('Favorites', 'Could not save favorites.'));
    await pending.current;
  }, []);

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
