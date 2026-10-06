import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import { storageService } from '@/services';
import { Track } from '@/types';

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

  // Load persisted favorites on mount
  useEffect(() => {
    let mounted = true;
    storageService.getFavoriteIds().then((ids) => {
      if (mounted) {
        setFavoriteIds(new Set(ids));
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
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(trackId)) {
        next.delete(trackId);
      } else {
        next.add(trackId);
      }
      // Asynchronously persist
      storageService.saveFavoriteIds(Array.from(next));
      return next;
    });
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
