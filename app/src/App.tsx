import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Platform,
  StatusBar as RNStatusBar,
  BackHandler,
  ToastAndroid,
} from 'react-native';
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
  const [tabHistory, setTabHistory] = useState<RootTabType[]>(['home']);
  const activeTab = tabHistory[tabHistory.length - 1];
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const { currentTrack, isPlaying, playTrack, isModalVisible, closeModal } = usePlayer();
  const lastBackPressRef = useRef<number>(0);

  const handleSelectTab = useCallback((newTab: RootTabType) => {
    setTabHistory((prev) => {
      if (prev[prev.length - 1] === newTab) return prev;
      return [...prev, newTab];
    });
  }, []);

  // Layered Android hardware back button handler
  useEffect(() => {
    const onBackPress = () => {
      // 1. If full player modal is open, dismiss it
      if (isModalVisible) {
        closeModal();
        return true;
      }

      // 2. If profile drawer is open, close it
      if (isProfileOpen) {
        setIsProfileOpen(false);
        return true;
      }

      // 3. If on secondary tab in history (e.g. Home -> My MuSyX -> Downloads), go back to previous tab
      if (tabHistory.length > 1) {
        setTabHistory((prev) => prev.slice(0, prev.length - 1));
        return true;
      }

      // 4. On root screen, require double-tap back within 2 seconds to exit
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        BackHandler.exitApp();
        return true;
      }

      lastBackPressRef.current = now;
      if (Platform.OS === 'android') {
        ToastAndroid.show('Press back again to exit', ToastAndroid.SHORT);
      }
      return true;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => subscription.remove();
  }, [isModalVisible, closeModal, isProfileOpen, tabHistory]);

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
            onNavigateToMyMusyx={() => handleSelectTab('myMusyx')}
            onNavigateToFavorites={() => handleSelectTab('myMusyx')}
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
      <BottomTabBar activeTab={activeTab} onSelectTab={handleSelectTab} />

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
