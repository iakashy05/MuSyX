import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  BackHandler,
  TextInput,
  Modal,
} from 'react-native';
import {
  User,
  Search,
  Heart,
  ListMusic,
  Clock,
  Play,
  Shuffle,
  ArrowUpDown,
  Check,
} from 'lucide-react-native';
import { useAudioLibrary, usePlayer } from '@/hooks';
import { LibraryScreen } from './LibraryScreen';
import { FoldersScreen } from './FoldersScreen';
import { ArtistsScreen } from './ArtistsScreen';
import { AlbumsScreen } from './AlbumsScreen';
import { Track, TrackSortOption } from '@/types';
import { theme } from '@/theme';

export type CategoryTab = 'songs' | 'artists' | 'albums' | 'folders';
export type CollectionRoute = 'favorites' | 'playlists' | 'recent';

interface MyMusyxScreenProps {
  onSelectTrack: (track: Track, queue?: Track[]) => void;
  currentTrackId?: string | null;
  isPlaying?: boolean;
  hasMiniPlayer?: boolean;
  onOpenProfile: () => void;
  onOpenCollection: (route: CollectionRoute) => void;
  isVisible: boolean;
}

const CATEGORY_TABS: { id: CategoryTab; label: string }[] = [
  { id: 'songs', label: 'Songs' },
  { id: 'artists', label: 'Artists' },
  { id: 'albums', label: 'Albums' },
  { id: 'folders', label: 'Folders' },
];

const SORT_OPTIONS: { id: TrackSortOption; label: string }[] = [
  { id: 'title', label: 'Title' },
  { id: 'artist', label: 'Artist' },
  { id: 'duration', label: 'Duration' },
  { id: 'dateAdded', label: 'Recently Added' },
];

export function MyMusyxScreen({
  onSelectTrack,
  currentTrackId,
  isPlaying,
  hasMiniPlayer = false,
  onOpenProfile,
  onOpenCollection,
  isVisible,
}: MyMusyxScreenProps) {
  const [activeView, setActiveView] = useState<CategoryTab>('songs');
  const [viewHistory, setViewHistory] = useState<CategoryTab[]>(['songs']);
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Audio library & player controls
  const {
    filteredTracks,
    searchQuery,
    setSearchQuery,
    sortOption,
    sortDirection,
    setSortOption,
    toggleSortDirection,
  } = useAudioLibrary();
  const { playTrack, isShuffle } = usePlayer();

  // Detail view flags to prevent stealing back button
  const [isInsideFolder, setIsInsideFolder] = useState(false);
  const [isInsideArtist, setIsInsideArtist] = useState(false);
  const [isInsideAlbum, setIsInsideAlbum] = useState(false);

  const handleSelectView = useCallback((newView: CategoryTab) => {
    setActiveView(newView);
    setViewHistory((prev) => {
      if (prev[prev.length - 1] === newView) return prev;
      return [...prev.filter((view) => view !== newView), newView];
    });
  }, []);

  const insideDetail = (activeView === "folders" && isInsideFolder) ||
    (activeView === "artists" && isInsideArtist) || (activeView === "albums" && isInsideAlbum);

  // Back button handling
  useEffect(() => {
    if (!isVisible || insideDetail) {
      return;
    }

    if (viewHistory.length > 1) {
      const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
        setViewHistory((prev) => {
          if (prev.length <= 1) return prev;
          const next = prev.slice(0, prev.length - 1);
          setActiveView(next[next.length - 1]);
          return next;
        });
        return true;
      });
      return () => backHandler.remove();
    }
  }, [viewHistory, insideDetail, isVisible]);

  const handlePlayAll = useCallback(() => {
    if (filteredTracks.length === 0) return;
    if (onSelectTrack) {
      onSelectTrack(filteredTracks[0], filteredTracks);
    } else {
      playTrack(filteredTracks[0], filteredTracks);
    }
  }, [filteredTracks, onSelectTrack, playTrack]);

  const handleShufflePress = () => {
    if (filteredTracks.length) void playTrack(filteredTracks[Math.floor(Math.random() * filteredTracks.length)], filteredTracks, true);
  };

  return (
    <View style={styles.container}>
      {/* 1. TOP BAR: Avatar + MuSyX (Left) & Search Icon (Right) */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <Pressable
            style={({ pressed }) => [styles.avatarButton, pressed && styles.avatarPressed]}
            onPress={onOpenProfile}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Open profile"
          >
            <View style={styles.avatarInner}>
              <User size={18} color={theme.colors.primary} />
            </View>
          </Pressable>
          <Text style={styles.appTitle}>MuSyX</Text>
        </View>

        <Pressable
          style={({ pressed }) => [styles.searchButton, pressed && styles.searchButtonPressed]}
          onPress={() => {
            if (searchOpen) setSearchQuery("");
            setSearchOpen(!searchOpen);
          }}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={searchOpen ? "Close search" : "Search library"}
        >
          <Search size={22} color={theme.colors.textPrimary} />
        </Pressable>
      </View>

      {searchOpen && <TextInput
        style={styles.librarySearch}
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder="Search library"
        placeholderTextColor={theme.colors.textMuted}
        accessibilityLabel="Search music library"
        autoFocus
        autoCorrect={false}
      />}

      {/* 2. 3 QUICK ACCESS CARDS (Favourites | Playlists | Recent) - Increased height & icons, ListMusic icon */}
      <View style={styles.quickCardsRow}>
        {/* Favourites Card */}
        <Pressable
          style={({ pressed }) => [
            styles.quickCard,

            pressed && styles.quickCardPressed,
          ]}
          onPress={() => onOpenCollection('favorites')}
          accessibilityRole="button"
          accessibilityLabel="Favourites"
        >
          <View style={styles.cardContent}>
            <Heart size={21} color="#ef4444" fill="#ef4444" />
            <Text style={styles.cardTitle}>Favourites</Text>
          </View>
        </Pressable>

        {/* Playlists Card (Proper ListMusic icon) */}
        <Pressable
          style={({ pressed }) => [
            styles.quickCard,

            pressed && styles.quickCardPressed,
          ]}
          onPress={() => onOpenCollection('playlists')}
          accessibilityRole="button"
          accessibilityLabel="Playlists"
        >
          <View style={styles.cardContent}>
            <ListMusic size={22} color="#06b6d4" />
            <Text style={styles.cardTitle}>Playlists</Text>
          </View>
        </Pressable>

        {/* Recent Card */}
        <Pressable
          style={({ pressed }) => [
            styles.quickCard,

            pressed && styles.quickCardPressed,
          ]}
          onPress={() => onOpenCollection('recent')}
          accessibilityRole="button"
          accessibilityLabel="Recent"
        >
          <View style={styles.cardContent}>
            <Clock size={21} color="#f59e0b" />
            <Text style={styles.cardTitle}>Recent</Text>
          </View>
        </Pressable>
      </View>

      {/* 3. CATEGORY TABS (Songs | Artists | Albums | Folders) - Space-Between, Full Width */}
      <View style={styles.tabsContainer}>
        {CATEGORY_TABS.map((tab) => {
          const isActive = activeView === tab.id;
          return (
            <Pressable
              key={tab.id}
              style={styles.tabItem}
              onPress={() => handleSelectView(tab.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
            >
              <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* 4. SUB-BAR (Play & Shuffle on Left, Sort Icon on Right) */}
      {activeView === 'songs' && (
        <View style={styles.subBar}>
          <View style={styles.subBarLeft}>
            {/* Play All Button (Enlarged) */}
            <Pressable
              style={({ pressed }) => [
                styles.playIconButton,
                pressed && styles.playIconButtonPressed,
              ]}
              onPress={handlePlayAll}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Play all songs"
            >
              <Play size={16} color="#000000" fill="#000000" style={styles.playIcon} />
            </Pressable>

            {/* Shuffle Button (Transparent background, changes to blue when active/clicked) */}
            <Pressable
              style={({ pressed }) => [
                styles.shuffleIconButton,
                pressed && styles.shuffleIconButtonPressed,
              ]}
              onPress={handleShufflePress}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Shuffle all songs"
            >
              <Shuffle
                size={18}
                color={isShuffle ? theme.colors.primary : theme.colors.textSecondary}
              />
            </Pressable>
          </View>

          {/* Right: Sort Icon */}
          <Pressable
            style={({ pressed }) => [
              styles.sortIconButton,
              pressed && styles.iconButtonPressed,
            ]}
            onPress={() => setIsSortMenuOpen(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Sort songs"
          >
            <ArrowUpDown size={17} color={theme.colors.textPrimary} />
          </Pressable>
        </View>
      )}

      {/* 5. MINIMAL SORT CONTEXT MENU MODAL */}
      <Modal
        visible={isSortMenuOpen}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsSortMenuOpen(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setIsSortMenuOpen(false)}
        >
          <Pressable
            style={styles.sortMenuCard}
            onPress={(e) => e.stopPropagation?.()}
          >
            <View style={styles.sortMenuHeader}>
              <Text style={styles.sortMenuTitle}>SORT BY</Text>
              <Pressable
                onPress={toggleSortDirection}
                style={({ pressed }) => [
                  styles.directionBtn,
                  pressed && styles.directionBtnPressed,
                ]}
              >
                <Text style={styles.directionBtnText}>
                  {sortDirection === 'asc' ? 'Ascending ↑' : 'Descending ↓'}
                </Text>
              </Pressable>
            </View>

            {SORT_OPTIONS.map((opt) => {
              const isSelected = sortOption === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  style={({ pressed }) => [
                    styles.sortMenuItem,
                    isSelected && styles.sortMenuItemSelected,
                    pressed && styles.sortMenuItemPressed,
                  ]}
                  onPress={() => {
                    setSortOption(opt.id);
                    setIsSortMenuOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.sortMenuText,
                      isSelected && styles.sortMenuTextSelected,
                    ]}
                  >
                    {opt.label}
                  </Text>
                  {isSelected && (
                    <Check size={16} color={theme.colors.primary} />
                  )}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      {/* 6. PRIMARY CONTENT VIEWPORT (Keep-Alive) */}
      <View style={styles.viewport}>
        {/* Songs List */}
        <View style={[styles.subScreen, activeView !== 'songs' && styles.subScreenHidden]}>
          <LibraryScreen
            onSelectTrack={onSelectTrack}
            currentTrackId={currentTrackId}
            isPlaying={isPlaying}
            hasMiniPlayer={hasMiniPlayer}
          />
        </View>

        {/* Artists List */}
        <View style={[styles.subScreen, activeView !== 'artists' && styles.subScreenHidden]}>
          <ArtistsScreen
            isActive={isVisible && activeView === "artists"}
            onSelectTrack={onSelectTrack}
            currentTrackId={currentTrackId}
            isPlaying={isPlaying}
            hasMiniPlayer={hasMiniPlayer}
            onActiveArtistChange={(artist) => setIsInsideArtist(!!artist)}
          />
        </View>

        {/* Albums List */}
        <View style={[styles.subScreen, activeView !== 'albums' && styles.subScreenHidden]}>
          <AlbumsScreen
            isActive={isVisible && activeView === "albums"}
            onSelectTrack={onSelectTrack}
            currentTrackId={currentTrackId}
            isPlaying={isPlaying}
            hasMiniPlayer={hasMiniPlayer}
            onActiveAlbumChange={(album) => setIsInsideAlbum(!!album)}
          />
        </View>

        {/* Folders List */}
        <View style={[styles.subScreen, activeView !== 'folders' && styles.subScreenHidden]}>
          <FoldersScreen
            isActive={isVisible && activeView === "folders"}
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
  librarySearch: { marginHorizontal: 16, marginBottom: 8, padding: 10, borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.surfaceElevated, color: theme.colors.textPrimary },
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  topBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPressed: {
    opacity: 0.7,
  },
  avatarInner: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appTitle: {
    color: theme.colors.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  searchButton: {
    padding: 6,
    borderRadius: theme.borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchButtonPressed: {
    opacity: 0.7,
  },
  quickCardsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 10,
  },
  quickCard: {
    flex: 1,
    height: 64,
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  quickCardActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.surfaceSubtle,
  },
  quickCardPressed: {
    opacity: 0.8,
  },
  cardContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  cardTitle: {
    color: theme.colors.textPrimary,
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  tabsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  tabItem: {
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  tabTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  subBar: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    backgroundColor: 'transparent',
  },
  subBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  playIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIconButtonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.95 }],
  },
  playIcon: {
    marginLeft: 2,
  },
  shuffleIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shuffleIconButtonPressed: {
    opacity: 0.6,
  },
  sortIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonPressed: {
    opacity: 0.7,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 195,
    paddingRight: 18,
  },
  sortMenuCard: {
    width: 210,
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: 16,
    padding: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
  sortMenuHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
    marginBottom: 4,
  },
  sortMenuTitle: {
    color: theme.colors.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  directionBtn: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  directionBtnPressed: {
    opacity: 0.7,
  },
  directionBtnText: {
    color: theme.colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  sortMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  sortMenuItemSelected: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
  },
  sortMenuItemPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  sortMenuText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  sortMenuTextSelected: {
    color: theme.colors.primary,
    fontWeight: '700',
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
