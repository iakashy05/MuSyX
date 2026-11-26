import React, { useState, useEffect, useRef } from 'react';
import {
  Animated,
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
  PlaylistsProvider,
  TrackActionsProvider,
} from '@/contexts';
import { usePlayer } from '@/hooks';
import {
  MyMusyxScreen,
  FavoritesScreen,
  PlaylistsScreen,
  RecentScreen,
  DownloadsScreen,
  PlayerModal,
} from '@/screens';
import {
  MiniPlayer,
  BottomTabBar,
  RootTabType,
  ProfileDrawer,
} from '@/components';
import type { CollectionRoute } from '@/screens/MyMusyxScreen';
import { CollectionHeader } from '@/components/navigation/CollectionHeader';
import { useScreenTransition } from '@/hooks/useScreenTransition';
import { Track } from '@/types';
import { theme } from '@/theme';

function AppContent() {
  const [collection, setCollection] = useState<CollectionRoute | null>(null);
  const [playlistId, setPlaylistId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<RootTabType>('myMusyx');
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const screenTransition = useScreenTransition(playlistId ?? collection ?? activeTab);
  const { currentTrack, isPlaying, playTrack, isModalVisible, closeModal } = usePlayer();
  const lastBackPressRef = useRef<number>(0);

  const closeCollection = () => { setPlaylistId(null); setCollection(null); };

  // Layered Android hardware back button handler
  const backAction = useRef<() => boolean>(() => false);
  backAction.current = () => {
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

    if (collection === "playlists" && playlistId) {
      setPlaylistId(null);
      return true;
    }

    if (collection) {
      closeCollection();
      return true;
    }

    // Return from Downloads to My Music.
    if (activeTab !== "myMusyx") {
      setActiveTab("myMusyx");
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
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => backAction.current());
    return () => subscription.remove();
  }, []);

  const handleSelectTrack = (track: Track, queue?: Track[]) => {
    playTrack(track, queue);
  };

  const hasMini = !!currentTrack;
  const collectionProps = { onSelectTrack: handleSelectTrack, currentTrackId: currentTrack?.id, isPlaying, hasMiniPlayer: hasMini };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Primary Tab Viewport with Keep-Alive State (2 Tabs: My Music & Downloads) */}
      <Animated.View style={[styles.screenContainer, screenTransition]}>
        {/* My Music Tab (Core Offline Hub: Songs, Quick Cards, Folders, Playlists, Favorites, Recent) */}
        <View style={[styles.screenWrapper, (activeTab !== 'myMusyx' || collection !== null) && styles.screenHidden]}>
          <MyMusyxScreen
            isVisible={activeTab === "myMusyx" && collection === null}
            onOpenCollection={setCollection}
            onSelectTrack={handleSelectTrack}
            currentTrackId={currentTrack?.id ?? null}
            isPlaying={isPlaying}
            hasMiniPlayer={hasMini}
            onOpenProfile={() => setIsProfileOpen(true)}
          />
        </View>

        {collection === "favorites" && <View style={styles.screenWrapper}>
          <CollectionHeader title="Favourites" onBack={closeCollection} />
          <FavoritesScreen {...collectionProps} onNavigateToLibrary={closeCollection} />
        </View>}
        {collection === "playlists" && <PlaylistsScreen {...collectionProps} onBack={closeCollection}
          selectedPlaylistId={playlistId} onSelectPlaylist={setPlaylistId} />}
        {collection === "recent" && <View style={styles.screenWrapper}>
          <CollectionHeader title="Recent" onBack={closeCollection} />
          <RecentScreen {...collectionProps} onNavigateToSongs={closeCollection} />
        </View>}

        {/* Downloads Tab (Python Downloader Backend Hub) */}
        <View style={[styles.screenWrapper, activeTab !== 'downloads' && styles.screenHidden]}>
          <DownloadsScreen
            hasMiniPlayer={hasMini}
            onOpenProfile={() => setIsProfileOpen(true)}
          />
        </View>
      </Animated.View>

      {/* Persistent Docked Mini-Player */}
      {hasMini && <MiniPlayer />}

      {/* Sleek 2-Tab Bottom Navigation Bar (My Music | Downloads) */}
      {!collection && <BottomTabBar activeTab={activeTab} onSelectTab={setActiveTab} />}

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
        <PlaylistsProvider>
          <PlayerProvider>
            <TrackActionsProvider>
              <AppContent />
            </TrackActionsProvider>
          </PlayerProvider>
        </PlaylistsProvider>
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
