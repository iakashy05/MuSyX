import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

const NowPlayingContext = createContext<{
  isModalVisible: boolean;
  openModal: () => void;
  closeModal: () => void;
} | null>(null);

export function NowPlayingProvider({ children }: { children: ReactNode }) {
  const [isModalVisible, setModalVisible] = useState(false);
  const openModal = useCallback(() => setModalVisible(true), []);
  const closeModal = useCallback(() => setModalVisible(false), []);
  const value = useMemo(() => ({ isModalVisible, openModal, closeModal }), [isModalVisible, openModal, closeModal]);
  return <NowPlayingContext.Provider value={value}>{children}</NowPlayingContext.Provider>;
}

export function useNowPlaying() {
  const value = useContext(NowPlayingContext);
  if (!value) throw new Error('useNowPlaying must be used within a NowPlayingProvider');
  return value;
}
