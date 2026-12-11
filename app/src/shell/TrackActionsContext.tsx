import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { TrackActionModal, type TrackActionOptions } from '@/features/library/TrackActionModal';
import { AddToPlaylistModal } from '@/features/collections/AddToPlaylistModal';
import { TrackDetailsModal } from '@/features/library/TrackDetailsModal';
import type { Track } from '@/shared/track';

export interface TrackActionsContextType {
  openAddToPlaylist: (tracks: Track[]) => void;
  openMenu: (track: Track, options?: TrackActionOptions) => void;
}

type TrackOverlay =
  | { kind: 'menu'; track: Track; options?: TrackActionOptions }
  | { kind: 'addToPlaylist'; tracks: Track[] }
  | { kind: 'details'; track: Track };

const TrackActionsContext = createContext<TrackActionsContextType | null>(null);

export function TrackActionsProvider({ children }: { children: ReactNode }) {
  const [overlay, setOverlay] = useState<TrackOverlay | null>(null);
  const close = useCallback(() => setOverlay(null), []);
  const value = useMemo<TrackActionsContextType>(() => ({
    openAddToPlaylist: (tracks) => { if (tracks.length) setOverlay({ kind: 'addToPlaylist', tracks }); },
    openMenu: (track, options) => setOverlay({ kind: 'menu', track, options }),
  }), []);

  return (
    <TrackActionsContext.Provider value={value}>
      {children}
      {overlay?.kind === 'menu' && <TrackActionModal visible track={overlay.track}
        options={overlay.options} onClose={close}
        onOpenAddToPlaylist={(track) => value.openAddToPlaylist([track])}
        onOpenDetails={(track) => setOverlay({ kind: 'details', track })} />}
      {overlay?.kind === 'addToPlaylist' && <AddToPlaylistModal visible tracks={overlay.tracks} onClose={close} />}
      {overlay?.kind === 'details' && <TrackDetailsModal visible track={overlay.track} onClose={close} />}
    </TrackActionsContext.Provider>
  );
}

export function useTrackActions(): TrackActionsContextType {
  const context = useContext(TrackActionsContext);
  if (!context) throw new Error('useTrackActions must be used within a TrackActionsProvider');
  return context;
}
