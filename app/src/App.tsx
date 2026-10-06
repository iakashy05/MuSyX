import React, { useState } from 'react';
import { StyleSheet, View, Platform, StatusBar as RNStatusBar } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  PlayerProvider,
  FavoritesProvider,
  AudioLibraryProvider,
} from '@/contexts';
import { usePlayer } from '@/hooks';
import {
  HomeScreen,
  MyMusyxScreen,
  DownloadsScreen,
  PlayerModal,
} from '@/screens';
import {
  MiniPlayer,
  BottomTabBar,
  RootTabType,
  TopBar,
  ProfileDrawer,
} from '@/components';
import { Track } from '@/types';
import { theme } from '@/theme';

function AppContent() {
  const [activeTab, setActiveTab] = useState<RootTabType>('home');
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const { currentTrack, isPlaying, playTrack } = usePlayer();

  const handleSelectTrack = (track: Track, queue?: Track[]) => {
    playTrack(track, queue);
  };

  const hasMini = !!currentTrack;

  const screenTitle =
    activeTab === 'home'
      ? 'MuSyX'
      : activeTab === 'myMusyx'
      ? 'My MuSyX'
      : 'Downloads';

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Sticky Top Bar with Profile Avatar & Dynamic Title */}
      <TopBar
        title={screenTitle}
        onOpenProfile={() => setIsProfileOpen(true)}
      />

      {/* Primary Tab Viewport with Keep-Alive State */}
      <View style={styles.screenContainer}>
        {/* Home Tab (Default landing screen) */}
        <View style={[styles.screenWrapper, activeTab !== 'home' && styles.screenHidden]}>
          <HomeScreen
            onNavigateToMyMusyx={() => setActiveTab('myMusyx')}
            onNavigateToFavorites={() => setActiveTab('myMusyx')}
            hasMiniPlayer={hasMini}
          />
        </View>

        {/* My MuSyX Tab (Center - Tracks, Favorites, Playlists) */}
        <View style={[styles.screenWrapper, activeTab !== 'myMusyx' && styles.screenHidden]}>
          <MyMusyxScreen
            onSelectTrack={handleSelectTrack}
            currentTrackId={currentTrack?.id ?? null}
            isPlaying={isPlaying}
            hasMiniPlayer={hasMini}
          />
        </View>

        {/* Downloads Tab (Right - Python downloader backend hub) */}
        <View style={[styles.screenWrapper, activeTab !== 'downloads' && styles.screenHidden]}>
          <DownloadsScreen hasMiniPlayer={hasMini} />
        </View>
      </View>

      {/* Persistent Docked Mini-Player */}
      {hasMini && <MiniPlayer />}

      {/* Persistent 3-Tab Bottom Navigation Bar (Home | My MuSyX | Downloads) */}
      <BottomTabBar activeTab={activeTab} onSelectTab={setActiveTab} />

      {/* Profile Side Drawer with Settings Tab */}
      <ProfileDrawer isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />

      {/* Full-Screen Now Playing Modal */}
      <PlayerModal />
    </View>
  );
}

export default function App() {
  return (
    <AudioLibraryProvider>
      <FavoritesProvider>
        <PlayerProvider>
          <AppContent />
        </PlayerProvider>
      </FavoritesProvider>
    </AudioLibraryProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight : 0,
  },
  screenContainer: {
    flex: 1,
    position: 'relative',
  },
  screenWrapper: {
    flex: 1,
  },
  screenHidden: {
    display: 'none',
  },
});
