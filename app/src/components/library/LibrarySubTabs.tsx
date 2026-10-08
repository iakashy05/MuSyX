import React from 'react';
import { StyleSheet, View, Text, Pressable, ScrollView } from 'react-native';
import { Music, Heart, ListMusic, Folder } from 'lucide-react-native';
import { theme } from '@/theme';

export type LibrarySubTab = 'tracks' | 'favorites' | 'playlists' | 'folders';

interface SubTabConfig {
  id: LibrarySubTab;
  label: string;
  icon: React.ComponentType<{ size: number; color: string; fill?: string }>;
  count?: number;
}

interface LibrarySubTabsProps {
  activeSubTab: LibrarySubTab;
  onSelectSubTab: (tab: LibrarySubTab) => void;
  tracksCount: number;
  favoritesCount: number;
  playlistsCount: number;
  foldersCount?: number;
}

export function LibrarySubTabs({
  activeSubTab,
  onSelectSubTab,
  tracksCount,
  favoritesCount,
  playlistsCount,
  foldersCount = 0,
}: LibrarySubTabsProps) {
  const tabs: SubTabConfig[] = [
    { id: 'tracks', label: 'Tracks', icon: Music, count: tracksCount },
    { id: 'favorites', label: 'Favorites', icon: Heart, count: favoritesCount },
    { id: 'playlists', label: 'Playlists', icon: ListMusic, count: playlistsCount },
    { id: 'folders', label: 'Folders', icon: Folder, count: foldersCount },
  ];

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal={true}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {tabs.map((tab) => {
          const isActive = activeSubTab === tab.id;
          const Icon = tab.icon;

          return (
            <Pressable
              key={tab.id}
              style={({ pressed }) => [
                styles.chip,
                isActive && styles.chipActive,
                pressed && styles.chipPressed,
              ]}
              onPress={() => onSelectSubTab(tab.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
            >
              <Icon
                size={14}
                color={isActive ? '#000000' : theme.colors.textSecondary}
                fill={isActive && tab.id === 'favorites' ? '#000000' : 'transparent'}
              />
              <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                {tab.label}
              </Text>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <View style={[styles.countBadge, isActive && styles.countBadgeActive]}>
                  <Text style={[styles.countText, isActive && styles.countTextActive]}>
                    {tab.count}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 8,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.full,
    paddingVertical: 7,
    paddingHorizontal: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  chipPressed: {
    opacity: 0.8,
  },
  chipText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#000000',
    fontWeight: '800',
  },
  countBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  countBadgeActive: {
    backgroundColor: 'rgba(0, 0, 0, 0.15)',
  },
  countText: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  countTextActive: {
    color: '#000000',
    fontWeight: '800',
  },
});
