import { lazy, Suspense, useState, useEffect, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  View,
  Platform,
  StatusBar as RNStatusBar,
  BackHandler,
  Keyboard,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { PlayerProvider } from '@/features/playback/PlayerContext';
import { FavoritesProvider } from '@/features/collections/FavoritesContext';
import { AudioLibraryProvider, useAudioLibrary } from '@/features/library/AudioLibraryContext';
import { PlaylistsProvider } from '@/features/collections/PlaylistsContext';
import { TrackActionsProvider } from './TrackActionsContext';
import { usePlayer } from '@/features/playback/PlayerContext';
import { MyMusyxScreen } from '@/features/library/MyMusyxScreen';
import { FavoritesScreen } from '@/features/collections/FavoritesScreen';
import { PlaylistsScreen } from '@/features/collections/PlaylistsScreen';
import { RecentScreen } from '@/features/collections/RecentScreen';
import { PlayerModal } from '@/features/playback/PlayerModal';
import { MiniPlayer } from '@/features/playback/MiniPlayer';
import { BottomTabBar } from './BottomTabBar';
import { parentRoute, type AppRoute, type CollectionRoute, type PlaylistSelection } from './routes';
import { NowPlayingProvider, useNowPlaying } from '@/features/playback/NowPlayingVisibility';
import { useScreenTransition } from './useScreenTransition';
import { ToastHost } from '@/shared/toast/ToastHost';
import { ToastProvider, useToast } from '@/shared/toast/ToastProvider';
import { theme } from '@/shared/theme';

const DownloadsScreen = lazy(() => import('@/features/downloads/DownloadsScreen')
  .then(module => ({ default: module.DownloadsScreen })));
const ProfileDrawer = lazy(() => import('@/features/settings/ProfileDrawer')
  .then(module => ({ default: module.ProfileDrawer })));

function AppContent() {
  const { notify } = useToast();
  const [route, setRoute] = useState<AppRoute>({ screen: 'myMusyx' });
  const playlistSelection = route.screen === 'playlists' ? route.selection : null;
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [downloadsVisited, setDownloadsVisited] = useState(false);
  const screenTransition = useScreenTransition(playlistSelection ? playlistSelection.kind + ":" + playlistSelection.id : route.screen);
  const { currentTrack } = usePlayer();
  const { visibleById, filteredTracks, setSearchQuery } = useAudioLibrary();
  const [songLocation, setSongLocation] = useState<{ trackId: string } | null>(null);
  const { isModalVisible, closeModal } = useNowPlaying();

  const goToSong = (trackId: string) => {
    if (!visibleById.has(trackId)) {
      notify({ type: 'error', action: 'songUnavailable' });
      return;
    }
    if (!filteredTracks.some((track) => track.id === trackId)) setSearchQuery('');
    Keyboard.dismiss();
    setRoute({ screen: 'myMusyx' });
    setSongLocation({ trackId });
    closeModal();
  };

  const closeCollection = () => setRoute({ screen: 'myMusyx' });
  const openCollection = (screen: CollectionRoute) => setRoute(screen === 'playlists'
    ? { screen, selection: null } : { screen });
  const selectPlaylist = (selection: PlaylistSelection | null) => setRoute((current) =>
    current.screen === 'playlists' ? { screen: 'playlists', selection } : current);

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

    const parent = parentRoute(route);
    if (!parent) return false;
    setRoute(parent);
    return true;
  };
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => backAction.current());
    return () => subscription.remove();
  }, []);

  const hasMini = !!currentTrack;
  const collectionProps = { currentTrackId: currentTrack?.id, hasMiniPlayer: hasMini };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Primary Tab Viewport with Keep-Alive State (2 Tabs: My Music & Downloads) */}
      <View style={styles.screenContainer}>
        <Animated.View style={[styles.screenContainer, screenTransition]}>
          {/* My Music Tab (Core Offline Hub: Songs, Quick Cards, Folders, Playlists, Favorites, Recent) */}
          <View style={[styles.screenWrapper, route.screen !== 'myMusyx' && styles.screenHidden]}>
            <MyMusyxScreen
              onOpenCollection={openCollection}
              songLocation={songLocation}
              active={route.screen === 'myMusyx'}
              currentTrackId={currentTrack?.id ?? null}
              hasMiniPlayer={hasMini}
              onOpenProfile={() => setIsProfileOpen(true)}
            />
          </View>

          {route.screen === "favorites" && <FavoritesScreen {...collectionProps} onNavigateToLibrary={closeCollection} />}
          {route.screen === "playlists" && <PlaylistsScreen {...collectionProps} onBack={closeCollection}
            selection={playlistSelection} onSelect={selectPlaylist} />}
          {route.screen === "recent" && <RecentScreen {...collectionProps} onNavigateToSongs={closeCollection} />}

          {/* Preserve the search field after the first visit without mounting it at launch. */}
          {downloadsVisited && (
            <View style={[styles.screenWrapper, route.screen !== 'downloads' && styles.screenHidden]}>
              <Suspense fallback={null}>
                <DownloadsScreen hasMiniPlayer={hasMini} onOpenProfile={() => setIsProfileOpen(true)} />
              </Suspense>
            </View>
          )}
        </Animated.View>
        <ToastHost />
      </View>

      {/* Persistent Docked Mini-Player */}
      {hasMini && <MiniPlayer />}

      {/* Sleek 2-Tab Bottom Navigation Bar (My Music | Downloads) */}
      {(route.screen === 'myMusyx' || route.screen === 'downloads') &&
        <BottomTabBar activeTab={route.screen} onSelectTab={(screen) => {
          if (screen === 'downloads') setDownloadsVisited(true);
          setRoute({ screen });
        }} />}

      {/* Profile Side Drawer with Settings Tab */}
      {isProfileOpen && (
        <Suspense fallback={null}>
          <ProfileDrawer isOpen onClose={() => setIsProfileOpen(false)} />
        </Suspense>
      )}

      {/* Full-Screen Now Playing Modal */}
      <PlayerModal onGoToSong={goToSong} />
    </View>
  );
}

function PlaybackTree() {
  const { closeModal } = useNowPlaying();
  return (
    <PlayerProvider onReset={closeModal}>
      <TrackActionsProvider>
        <AppContent />
      </TrackActionsProvider>
    </PlayerProvider>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AudioLibraryProvider>
        <FavoritesProvider>
          <PlaylistsProvider>
            <NowPlayingProvider>
              <PlaybackTree />
            </NowPlayingProvider>
          </PlaylistsProvider>
        </FavoritesProvider>
      </AudioLibraryProvider>
    </ToastProvider>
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
