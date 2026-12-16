import { ToastModal } from '@/shared/toast/ToastHost';
import { useState } from 'react';
import {
  StyleSheet,
  TouchableOpacity,
  View,
  Text,
  Pressable,
  Image,
  TextInput,
} from 'react-native';
import Settings from 'lucide-react-native/icons/settings';
import Search from 'lucide-react-native/icons/search';
import Heart from 'lucide-react-native/icons/heart';
import Clock from 'lucide-react-native/icons/clock';
import Play from 'lucide-react-native/icons/play';
import Shuffle from 'lucide-react-native/icons/shuffle';
import ArrowUpDown from 'lucide-react-native/icons/arrow-up-down';
import Check from 'lucide-react-native/icons/check';
import { useAudioLibrary } from './AudioLibraryContext';
import { usePlayer } from '@/features/playback/PlayerContext';
import { PlaylistIcon } from '@/features/collections/PlaylistIcon';
import { LibraryTrackList } from './LibraryTrackList';
import { TrackSortOption } from '@/shared/track';
import { theme } from '@/shared/theme';

import type { CollectionRoute } from '@/shell/routes';

interface MyMusyxScreenProps {
  currentTrackId?: string | null;
  songLocation: { trackId: string } | null;
  active: boolean;
  hasMiniPlayer?: boolean;
  onOpenProfile: () => void;
  onOpenCollection: (route: CollectionRoute) => void;
}

const SORT_OPTIONS: { id: TrackSortOption; label: string }[] = [
  { id: 'title', label: 'Title' },
  { id: 'artist', label: 'Artist' },
  { id: 'duration', label: 'Duration' },
  { id: 'dateAdded', label: 'Recently Added' },
];

export function MyMusyxScreen({
  currentTrackId,
  songLocation,
  active,
  hasMiniPlayer = false,
  onOpenProfile,
  onOpenCollection,
}: MyMusyxScreenProps) {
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
  const { playCollection, isShuffle } = usePlayer();

  return (
    <View style={styles.container}>
      <View nativeID="musyx-home-header" style={styles.topBar}>
        <TouchableOpacity activeOpacity={0.72} style={styles.avatarButton}
          onPress={onOpenProfile}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Open settings"
        >
          <Settings size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Image source={require('../../../assets/splash.png')} style={styles.wordmark}
          resizeMode="contain" resizeMethod="resize" accessible accessibilityLabel="MuSyX" />

        <TouchableOpacity
          activeOpacity={0.72}
          style={styles.searchButton}
          onPress={() => {
            if (searchOpen) setSearchQuery("");
            setSearchOpen(!searchOpen);
          }}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={searchOpen ? "Close search" : "Search library"}
        >
          <Search size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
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

      {/* 2. 3 QUICK ACCESS CARDS (Favourites | Playlists | Recent) */}
      <View style={styles.quickCardsRow}>
        {/* Favourites Card */}
        <TouchableOpacity
          activeOpacity={0.72}
          style={styles.quickCard}
          onPress={() => onOpenCollection('favorites')}
          accessibilityRole="button"
          accessibilityLabel="Favourites"
        >
          <View style={styles.cardContent}>
            <Heart size={21} color="#ef4444" fill="#ef4444" />
            <Text style={styles.cardTitle}>Favourites</Text>
          </View>
        </TouchableOpacity>

        {/* Playlists Card */}
        <TouchableOpacity
          activeOpacity={0.72}
          style={styles.quickCard}
          onPress={() => onOpenCollection('playlists')}
          accessibilityRole="button"
          accessibilityLabel="Playlists"
        >
          <View style={styles.cardContent}>
            <PlaylistIcon size={22} color={theme.colors.primary} />
            <Text style={styles.cardTitle}>Playlists</Text>
          </View>
        </TouchableOpacity>

        {/* Recent Card */}
        <TouchableOpacity
          activeOpacity={0.72}
          style={styles.quickCard}
          onPress={() => onOpenCollection('recent')}
          accessibilityRole="button"
          accessibilityLabel="Recent"
        >
          <View style={styles.cardContent}>
            <Clock size={21} color="#f59e0b" />
            <Text style={styles.cardTitle}>Recent</Text>
          </View>
        </TouchableOpacity>
      </View>

      <View style={styles.subBar}>
        <View style={styles.subBarLeft}>
          {/* Play All Button (Enlarged) */}
          <TouchableOpacity
            activeOpacity={0.72}
            style={styles.playIconButton}
            onPress={() => void playCollection(filteredTracks)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Play all songs"
          >
            <Play size={16} color="#000000" fill="#000000" style={styles.playIcon} />
          </TouchableOpacity>

          {/* Shuffle Button (Transparent background, changes to blue when active/clicked) */}
          <TouchableOpacity
            activeOpacity={0.72}
            style={styles.shuffleIconButton}
            onPress={() => void playCollection(filteredTracks, true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Shuffle all songs"
          >
            <Shuffle
              size={18}
              color={isShuffle ? theme.colors.primary : theme.colors.textSecondary}
            />
          </TouchableOpacity>
        </View>

        {/* Right: Sort Icon */}
        <TouchableOpacity
          activeOpacity={0.72}
          style={styles.sortIconButton}
          onPress={() => setIsSortMenuOpen(true)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Sort songs"
        >
          <ArrowUpDown size={17} color={theme.colors.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* 5. MINIMAL SORT CONTEXT MENU MODAL */}
      <ToastModal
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
      </ToastModal>

      <LibraryTrackList
        currentTrackId={currentTrackId}
        songLocation={songLocation}
        active={active}
        hasMiniPlayer={hasMiniPlayer}
      />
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
  avatarButton: { width: 36, height: 40, alignItems: 'center', justifyContent: 'center' },
  wordmark: { width: 86, height: 29 },
  searchButton: {
    width: 36,
    height: 40,
    borderRadius: theme.borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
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
  sortIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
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
});
