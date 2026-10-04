import React from 'react';
import { StyleSheet, View, Platform, StatusBar as RNStatusBar } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { PlayerProvider, usePlayer } from './features/player/PlayerContext';
import { LibraryScreen } from './screens/LibraryScreen';
import { MiniPlayer } from './components/MiniPlayer';
import { PlayerModal } from './screens/PlayerModal';
import { Track } from './types/track';
import { theme } from './theme';

function AppContent() {
  const { currentTrack, isPlaying, playTrack } = usePlayer();

  const handleSelectTrack = (track: Track, queue?: Track[]) => {
    playTrack(track, queue);
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <LibraryScreen
        onSelectTrack={handleSelectTrack}
        currentTrackId={currentTrack?.id ?? null}
        isPlaying={isPlaying}
        hasMiniPlayer={!!currentTrack}
      />
      {currentTrack && <MiniPlayer />}
      <PlayerModal />
    </View>
  );
}

export default function App() {
  return (
    <PlayerProvider>
      <AppContent />
    </PlayerProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight : 0,
  },
});
