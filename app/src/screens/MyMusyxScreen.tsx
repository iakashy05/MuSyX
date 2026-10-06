import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAudioLibrary, useFavorites } from '@/hooks';
import { LibrarySubTabs, LibrarySubTab, SearchBar } from '@/components/library';
import { LibraryScreen } from './LibraryScreen';
import { FavoritesScreen } from './FavoritesScreen';
import { PlaylistsScreen } from './PlaylistsScreen';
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
  const { tracks, searchQuery, setSearchQuery } = useAudioLibrary();
  const { favoritesCount } = useFavorites();
  const [playlistsCount, setPlaylistsCount] = useState(0);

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
        onSelectSubTab={setActiveSubTab}
        tracksCount={tracks.length}
        favoritesCount={favoritesCount}
        playlistsCount={playlistsCount}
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
            onNavigateToLibrary={() => setActiveSubTab('tracks')}
          />
        </View>

        {/* Playlists List */}
        <View style={[styles.subScreen, activeSubTab !== 'playlists' && styles.subScreenHidden]}>
          <PlaylistsScreen
            onNavigateToFavorites={() => setActiveSubTab('favorites')}
            hasMiniPlayer={hasMiniPlayer}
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
