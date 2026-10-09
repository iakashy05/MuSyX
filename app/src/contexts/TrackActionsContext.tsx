import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  ReactNode,
} from 'react';
import { Track } from '@/types';
import {
  TrackActionModal,
  TrackActionOptions,
} from '@/components/library/TrackActionModal';
import { AddToPlaylistModal } from '@/components/library/AddToPlaylistModal';
import { TrackDetailsModal } from '@/components/library/TrackDetailsModal';

export interface TrackActionsContextType {
  openMenu: (track: Track, options?: TrackActionOptions) => void;
  closeMenu: () => void;
  openAddToPlaylist: (track: Track) => void;
  closeAddToPlaylist: () => void;
  openDetails: (track: Track) => void;
  closeDetails: () => void;
}

const TrackActionsContext = createContext<TrackActionsContextType | null>(null);

export function TrackActionsProvider({ children }: { children: ReactNode }) {
  const [activeTrack, setActiveTrack] = useState<Track | null>(null);
  const [actionOptions, setActionOptions] = useState<TrackActionOptions | undefined>(undefined);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAddToPlaylistOpen, setIsAddToPlaylistOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  const openMenu = useCallback((track: Track, options?: TrackActionOptions) => {
    setActiveTrack(track);
    setActionOptions(options);
    setIsMenuOpen(true);
  }, []);

  const closeMenu = useCallback(() => {
    setIsMenuOpen(false);
  }, []);

  const openAddToPlaylist = useCallback((track: Track) => {
    setActiveTrack(track);
    setIsAddToPlaylistOpen(true);
  }, []);

  const closeAddToPlaylist = useCallback(() => {
    setIsAddToPlaylistOpen(false);
  }, []);

  const openDetails = useCallback((track: Track) => {
    setActiveTrack(track);
    setIsDetailsOpen(true);
  }, []);

  const closeDetails = useCallback(() => {
    setIsDetailsOpen(false);
  }, []);

  return (
    <TrackActionsContext.Provider
      value={{
        openMenu,
        closeMenu,
        openAddToPlaylist,
        closeAddToPlaylist,
        openDetails,
        closeDetails,
      }}
    >
      {children}

      {/* Shared Track Action Sheet Modal */}
      <TrackActionModal
        visible={isMenuOpen}
        track={activeTrack}
        options={actionOptions}
        onClose={closeMenu}
        onOpenAddToPlaylist={(track) => {
          closeMenu();
          openAddToPlaylist(track);
        }}
        onOpenDetails={(track) => {
          closeMenu();
          openDetails(track);
        }}
      />

      {/* Shared Add to Playlist Modal */}
      <AddToPlaylistModal
        visible={isAddToPlaylistOpen}
        track={activeTrack}
        onClose={closeAddToPlaylist}
      />

      {/* Shared Track Details Modal */}
      <TrackDetailsModal
        visible={isDetailsOpen}
        track={activeTrack}
        onClose={closeDetails}
      />
    </TrackActionsContext.Provider>
  );
}

export function useTrackActions(): TrackActionsContextType | null {
  return useContext(TrackActionsContext);
}
