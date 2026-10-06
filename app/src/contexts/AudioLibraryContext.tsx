import React, { createContext, useContext, ReactNode } from 'react';
import { useAudioLibraryInternal, UseAudioLibraryReturn } from '@/hooks/useAudioLibrary';

const AudioLibraryContext = createContext<UseAudioLibraryReturn | null>(null);

export function AudioLibraryProvider({ children }: { children: ReactNode }) {
  const library = useAudioLibraryInternal();
  return (
    <AudioLibraryContext.Provider value={library}>
      {children}
    </AudioLibraryContext.Provider>
  );
}

export function useAudioLibrary(): UseAudioLibraryReturn {
  const context = useContext(AudioLibraryContext);
  if (!context) {
    throw new Error('useAudioLibrary must be used within an AudioLibraryProvider');
  }
  return context;
}
