import React, { useState } from 'react';
import { StyleSheet, View, BackHandler } from 'react-native';
import { useAudioLibrary, useFavorites } from '@/hooks';
import { LibrarySubTabs, LibrarySubTab, SearchBar } from '@/components/library';
import { LibraryScreen } from './LibraryScreen';
import { FavoritesScreen } from './FavoritesScreen';
import { PlaylistsScreen } from './PlaylistsScreen';
import { FoldersScreen } from './FoldersScreen';
import { storageService } from '@/services';
import { Track } from '@/types';
import { theme } from '@/theme';

interface MyMusyxScreenProps {
  onSelectTrack: (track: Track, queue?: Track[]) => void;
  currentTrackId?: string | null;
  isPlaying?: boolean;
  hasMiniPlayer?: boolean;
}

export function MyMusyxScreen({
  onSelectTrack,
  currentTrackId,
  isPlaying,
  hasMiniPlayer = false,
}: MyMusyxScreenProps) {
  const [activeSubTab, setActiveSubTab] = useState<LibrarySubTab>('tracks');
  const [subTabHistory, setSubTabHistory] = useState<LibrarySubTab[]>(['tracks']);
  const [isInsideFolder, setIsInsideFolder] = useState(false);
  const { tracks, searchQuery, setSearchQuery } = useAudioLibrary();
  const { favoritesCount } = useFavorites();
  const [playlistsCount, setPlaylistsCount] = useState(0);

  const handleSelectSubTab = React.useCallback((newSubTab: LibrarySubTab) => {
    setActiveSubTab(newSubTab);
    setSubTabHistory((prev) => {
      if (prev[prev.length - 1] === newSubTab) return prev;
      return [...prev, newSubTab];
    });
  }, []);

  // Intercept back button when on a sub-tab (Folders, Favorites, Playlists)
  React.useEffect(() => {
    // If inside a folder detail view, FoldersScreen handles the back press
    if (isInsideFolder) return;

    if (subTabHistory.length > 1) {
      const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
        setSubTabHistory((prev) => {
          if (prev.length <= 1) return prev;
          const next = prev.slice(0, prev.length - 1);
          setActiveSubTab(next[next.length - 1]);
          return next;
        });
        return true;
      });
      return () => backHandler.remove();
    }
  }, [subTabHistory, isInsideFolder]);

  // Compute unique folders count
  const foldersCount = React.useMemo(() => {
    const set = new Set(tracks.map((t) => t.folder || 'Music'));
    return set.size;
  }, [tracks]);

  // Load playlists count
  React.useEffect(() => {
    storageService.getPlaylists().then((p) => setPlaylistsCount(p.length));
  }, [activeSubTab]);

  return (
    <View style={styles.container}>
      {/* Centered Top Search Bar */}
      <View style={styles.searchHeader}>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          onClear={() => setSearchQuery('')}
          placeholder="Search tracks, artists..."
        />
      </View>

      {/* Top Filter Sub-Tabs */}
      <LibrarySubTabs
        activeSubTab={activeSubTab}
        onSelectSubTab={handleSelectSubTab}
        tracksCount={tracks.length}
        favoritesCount={favoritesCount}
        playlistsCount={playlistsCount}
        foldersCount={foldersCount}
      />

      {/* Sub-Tab Viewport (Keep-Alive) */}
      <View style={styles.viewport}>
        {/* Tracks List */}
        <View style={[styles.subScreen, activeSubTab !== 'tracks' && styles.subScreenHidden]}>
          <LibraryScreen
            onSelectTrack={onSelectTrack}
            currentTrackId={currentTrackId}
            isPlaying={isPlaying}
            hasMiniPlayer={hasMiniPlayer}
          />
        </View>

        {/* Favorites List */}
        <View style={[styles.subScreen, activeSubTab !== 'favorites' && styles.subScreenHidden]}>
          <FavoritesScreen
            onSelectTrack={onSelectTrack}
            currentTrackId={currentTrackId}
            isPlaying={isPlaying}
            hasMiniPlayer={hasMiniPlayer}
            onNavigateToLibrary={() => handleSelectSubTab('tracks')}
          />
        </View>

        {/* Playlists List */}
        <View style={[styles.subScreen, activeSubTab !== 'playlists' && styles.subScreenHidden]}>
          <PlaylistsScreen
            onNavigateToFavorites={() => handleSelectSubTab('favorites')}
            hasMiniPlayer={hasMiniPlayer}
          />
        </View>

        {/* Folders List */}
        <View style={[styles.subScreen, activeSubTab !== 'folders' && styles.subScreenHidden]}>
          <FoldersScreen
            onSelectTrack={onSelectTrack}
            currentTrackId={currentTrackId}
            isPlaying={isPlaying}
            hasMiniPlayer={hasMiniPlayer}
            onActiveFolderChange={(folder) => setIsInsideFolder(!!folder)}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  searchHeader: {
    paddingTop: 8,
    paddingBottom: 2,
    backgroundColor: theme.colors.background,
  },
  viewport: {
    flex: 1,
  },
  subScreen: {
    flex: 1,
  },
  subScreenHidden: {
    display: 'none',
  },
});
